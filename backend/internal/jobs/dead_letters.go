package jobs

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"time"
)

func ArchiveDeadLetters(ctx context.Context, store Store, broker *Broker) error {
	acks := &acknowledger{broker: broker}
	for i := 0; i < 100; i++ {
		if err := broker.transport.SetDeadline(time.Now().Add(5 * time.Second)); err != nil {
			return err
		}
		delivery, ok, err := broker.Channel.Get(QueuePrefix+"dead", false)
		if err != nil {
			return err
		}
		if !ok {
			return broker.transport.SetDeadline(time.Time{})
		}
		var message Message
		body := delivery.Body
		if len(body) > 1024 || json.Unmarshal(body, &message) != nil || message.ID == "" {
			digest := sha256.Sum256(body)
			message.ID = hex.EncodeToString(digest[:])
			message.Generation = -1
			body, _ = json.Marshal(map[string]any{"invalid": true, "sha256": message.ID, "bytes": len(body)})
		}
		if _, err := store.DB.ExecContext(ctx, `insert into job_dead_letters(message_id,generation,body) values($1,$2,$3) on conflict do nothing`, message.ID, message.Generation, string(body)); err != nil {
			return err
		}
		if err := acks.Ack(delivery.DeliveryTag, false); err != nil {
			return err
		}
	}
	return broker.transport.SetDeadline(time.Time{})
}