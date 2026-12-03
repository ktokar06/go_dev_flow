package usecase

import (
	"context"
	"errors"
	"strings"
)

type Invite struct {
	ProjectID   string
	Email       string
	ProjectRole string
}

type InviteTransaction interface {
	PendingInvite(context.Context, string) (Invite, error)

	EnsureMember(context.Context, string, string) (string, error)

	AddMember(context.Context, Invite, string) error

	ConsumeInvite(context.Context, string, string) error
}

type InviteStore interface {
	WithInviteTransaction(context.Context, func(InviteTransaction) error) error
}

var (
	ErrInviteNotFound  = errors.New("invitation is expired or already used")
	ErrInviteRecipient = errors.New("invitation belongs to another email")
)

type Invitations struct{ store InviteStore }

func NewInvitations(store InviteStore) *Invitations { return &Invitations{store: store} }

func (u *Invitations) Accept(ctx context.Context, token, userID, email string) (string, error) {
	var projectID string
	err := u.store.WithInviteTransaction(ctx, func(tx InviteTransaction) error {
		invite, err := tx.PendingInvite(ctx, token)

		if err != nil {
			return err
		}

		if invite.Email != "" && !strings.EqualFold(invite.Email, email) {
			return ErrInviteRecipient
		}

		memberID, err := tx.EnsureMember(ctx, userID, email)

		if err != nil {
			return err
		}

		if err = tx.AddMember(ctx, invite, memberID); err != nil {
			return err
		}

		if err = tx.ConsumeInvite(ctx, token, email); err != nil {
			return err
		}

		projectID = invite.ProjectID
		return nil
	})

	return projectID, err
}