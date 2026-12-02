package jobs

import (
	"sync"
	"time"
)

type acknowledger struct {
	broker *Broker
	mu     sync.Mutex
}

func (a *acknowledger) write(run func() error) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if err := a.broker.transport.SetWriteDeadline(time.Now().Add(3 * time.Second)); err != nil {
		return err
	}
	err := run()
	if resetErr := a.broker.transport.SetWriteDeadline(time.Time{}); err == nil {
		err = resetErr
	}
	if err != nil {
		a.broker.Close()
	}
	return err
}

func (a *acknowledger) Ack(tag uint64, multiple bool) error {
	return a.write(func() error { return a.broker.Channel.Ack(tag, multiple) })
}

func (a *acknowledger) Nack(tag uint64, multiple, requeue bool) error {
	return a.write(func() error { return a.broker.Channel.Nack(tag, multiple, requeue) })
}

func (a *acknowledger) Reject(tag uint64, requeue bool) error {
	return a.write(func() error { return a.broker.Channel.Reject(tag, requeue) })
}