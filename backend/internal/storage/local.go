package storage

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime/multipart"
	"os"
	"path/filepath"
	"strings"

	"github.com/google/uuid"
	"godevflow/backend/internal/closer"
)

const MaxUploadBytes = 25 << 20

var allowedExtensions = map[string]bool{".png": true, ".jpg": true, ".jpeg": true, ".pdf": true, ".txt": true, ".zip": true}

type Local struct {
	Root string
}

func NewLocal(root string) (*Local, error) {
	if err := os.MkdirAll(root, 0750); err != nil {
		return nil, fmt.Errorf("create upload directory: %w", err)
	}

	return &Local{Root: root}, nil
}

func (s *Local) SavePart(ctx context.Context, file multipart.File, header *multipart.FileHeader) (map[string]any, error) {

	if err := ctx.Err(); err != nil {
		return nil, err
	}

	id := uuid.NewString()
	extension := strings.ToLower(filepath.Ext(filepath.Base(header.Filename)))

	if !allowedExtensions[extension] {
		return nil, errors.New("unsupported file extension")
	}

	fileURI := id + extension
	path := filepath.Join(s.Root, fileURI)
	target, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)

	if err != nil {
		return nil, err
	}

	saved := false
	defer func() {
		if !saved {
			closer.Close("upload target", target)

			if err := os.Remove(path); err != nil {
				slog.Warn("partial upload cleanup failed", "error", err)
			}
		}
	}()
	size, err := io.Copy(target, io.LimitReader(file, MaxUploadBytes+1))

	if err != nil {
		return nil, err
	}

	if size > MaxUploadBytes {
		return nil, errors.New("file is too large")
	}

	if err := ctx.Err(); err != nil {
		return nil, err
	}

	if err := target.Sync(); err != nil {
		return nil, err
	}

	if err := target.Close(); err != nil {
		return nil, err
	}

	saved = true

	return map[string]any{"file_uri": fileURI, "name": filepath.Base(header.Filename), "size": size, "mime": header.Header.Get("Content-Type")}, nil
}