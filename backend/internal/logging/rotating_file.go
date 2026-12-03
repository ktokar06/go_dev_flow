package logging

import (
	"errors"
	"fmt"
	"os"
	"sync"
)

const logFileLimit = 10 << 20
const logBackupCount = 3

type rotatingFile struct {
	mu     sync.Mutex
	file   *os.File
	path   string
	size   int64
	closed bool
}

func (w *rotatingFile) Write(data []byte) (int, error) {
	w.mu.Lock()
	defer w.mu.Unlock()

	if w.closed {
		return 0, os.ErrClosed
	}

	if w.file == nil {
		if err := w.reopen(); err != nil {
			return 0, err
		}
	}

	if w.size+int64(len(data)) > logFileLimit {
		if err := w.rotate(); err != nil {
			return 0, err
		}
	}

	n, err := w.file.Write(data)
	w.size += int64(n)
	return n, err
}

func (w *rotatingFile) rotate() error {
	if err := w.file.Close(); err != nil {
		w.file = nil
		return err
	}

	w.file = nil

	for i := logBackupCount - 1; i >= 0; i-- {
		source := w.path

		if i > 0 {
			source = fmt.Sprintf("%s.%d", w.path, i)
		}

		if err := os.Rename(source, fmt.Sprintf("%s.%d", w.path, i+1)); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}

	return w.reopen()
}

func (w *rotatingFile) reopen() error {
	file, err := os.OpenFile(w.path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)

	if err != nil {
		return err
	}

	info, err := file.Stat()

	if err != nil {
		return errors.Join(err, file.Close())
	}

	w.file, w.size = file, info.Size()
	return nil
}

func (w *rotatingFile) Close() error {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.closed = true

	if w.file == nil {
		return nil
	}

	err := w.file.Close()
	w.file = nil
	return err
}