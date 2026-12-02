package jobs

import (
	"context"
	"encoding/json"
	"errors"
	"net"
	"time"

	amqp "github.com/rabbitmq/amqp091-go"
	"godevflow/backend/internal/closer"
)

type Broker struct {
	transport  net.Conn
	Connection *amqp.Connection
	Channel    *amqp.Channel
	returns    chan amqp.Return
}

func OpenBroker(ctx context.Context, address string) (*Broker, error) {
	var transport net.Conn
	connection, err := amqp.DialConfig(address, amqp.Config{
		Heartbeat: 10 * time.Second,
		Dial: func(network, address string) (net.Conn, error) {
			dialer := net.Dialer{Timeout: 5 * time.Second}
			conn, err := dialer.DialContext(ctx, network, address)

			if err != nil {
				return nil, err
			}

			if err := conn.SetDeadline(time.Now().Add(10 * time.Second)); err != nil {
				closer.Close("amqp tcp", conn)
				return nil, err
			}
			transport = conn

			return conn, nil
		},
	})

	if err != nil {
		if transport != nil {
			closer.Close("amqp tcp", transport)
		}
		return nil, err
	}
	if err := transport.SetDeadline(time.Now().Add(10 * time.Second)); err != nil {
		closer.Close("amqp tcp", transport)
		return nil, err
	}
	channel, err := connection.Channel()

	if err != nil {
		closer.Close("amqp connection", connection)
		return nil, err
	}
	b := &Broker{Connection: connection, Channel: channel, transport: transport}

	if err := channel.ExchangeDeclare(Exchange, "direct", true, false, false, false, nil); err != nil {
		b.Close()
		return nil, err
	}

	for _, name := range []string{"light", "heavy", "dead"} {
		_, err := channel.QueueDeclare(QueuePrefix+name, true, false, false, false, amqp.Table{
			"x-queue-type":     "quorum",
			"x-max-length":     int64(MaxActiveJobs),
			"x-overflow":       "reject-publish",
			"x-delivery-limit": int32(-1),
		})

		if err != nil {
			b.Close()
			return nil, err
		}

		if err := channel.QueueBind(QueuePrefix+name, name, Exchange, false, nil); err != nil {
			b.Close()
			return nil, err
		}
	}

	if err := channel.Confirm(false); err != nil {
		b.Close()
		return nil, err
	}
	b.returns = channel.NotifyReturn(make(chan amqp.Return, 1))
	if err := transport.SetDeadline(time.Time{}); err != nil {
		b.Close()
		return nil, err
	}

	return b, nil
}

func (b *Broker) Close() {
	if err := b.Connection.CloseDeadline(time.Now().Add(3 * time.Second)); err != nil {
		closer.Close("amqp tcp", b.transport)
	}
}

func (b *Broker) Publish(ctx context.Context, destination string, message Message) error {
	if err := b.transport.SetDeadline(time.Now().Add(10 * time.Second)); err != nil {
		return err
	}
	defer func() {
		if err := b.transport.SetDeadline(time.Time{}); err != nil {
			b.Close()
		}
	}()
	body, err := json.Marshal(message)

	if err != nil {
		return err
	}
	confirmation, err := b.Channel.PublishWithDeferredConfirmWithContext(ctx, Exchange, destination, true, false, amqp.Publishing{
		ContentType:  "application/json",
		DeliveryMode: amqp.Persistent,
		MessageId:    message.ID,
		Body:         body,
	})

	if err != nil {
		return err
	}
	acked, err := confirmation.WaitContext(ctx)

	if err != nil {
		return err
	}

	if !acked {
		return errors.New("broker rejected publication")
	}

	select {
	case <-b.returns:
		return errors.New("job message was not routed")
	default:
		return nil
	}
}