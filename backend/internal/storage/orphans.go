package storage

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"time"

	"github.com/google/uuid"
	"godevflow/backend/internal/closer"
	"godevflow/backend/internal/store"
)

func (s *Local) CleanOrphans(ctx context.Context, p *store.Postgres, apply bool) (int, error) {
	dir, err := os.Open(s.Root)

	if err != nil {
		return 0, err
	}

	defer closer.Close("orphan directory", dir)
	root, err := os.OpenRoot(s.Root)

	if err != nil {
		return 0, err
	}

	defer closer.Close("orphan root", root)
	count := 0
	var unrestricted bool

	if err := p.Pool.GetContext(ctx, &unrestricted, `select not row_security_active('uploaded_files') and not row_security_active('file_attachments') and not row_security_active('projects') and not row_security_active('documents') and not row_security_active('defects')`); err != nil {
		return 0, err
	}

	if !unrestricted {
		return 0, errors.New("orphan cleanup requires unrestricted visibility across workspaces")
	}

	for {
		entries, readErr := dir.ReadDir(100)

		if readErr != nil && !errors.Is(readErr, io.EOF) {
			return count, readErr
		}

		for _, entry := range entries {
			if err := ctx.Err(); err != nil {
				return count, err
			}

			name := entry.Name()
			ext := filepath.Ext(name)

			if !allowedExtensions[ext] || entry.Type()&os.ModeSymlink != 0 {
				continue
			}

			if _, err := uuid.Parse(name[:len(name)-len(ext)]); err != nil {
				continue
			}

			info, err := entry.Info()

			if err != nil {
				return count, err
			}

			if !info.Mode().IsRegular() || time.Since(info.ModTime()) < 24*time.Hour {
				continue
			}

			var registered bool

			if err := p.Pool.GetContext(ctx, &registered, `select exists(select 1 from uploaded_files where file_uri=$1)
			or exists(select 1 from file_attachments where file_uri=$1)
			or exists(select 1 from documents where attachments @> jsonb_build_array(jsonb_build_object('file_uri',$1::text)))
			or exists(select 1 from projects where attachments @> jsonb_build_array(jsonb_build_object('file_uri',$1::text)))
			or exists(select 1 from defects where attachments @> jsonb_build_array(jsonb_build_object('file_uri',$1::text)))`, name); err != nil {
				return count, err
			}

			if registered {
				continue
			}

			if apply {
				if err := root.Remove(name); err != nil {
					return count, err
				}
			}

			count++
		}

		if errors.Is(readErr, io.EOF) {
			return count, nil
		}
	}
}