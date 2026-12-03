package secrets

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"strings"
)

type Cipher struct {
	aead   cipher.AEAD
	active string
	keys   map[string]cipher.AEAD
}

func New(key string) (*Cipher, error) {
	raw, err := hex.DecodeString(key)

	if err != nil || len(raw) != 32 {
		return nil, errors.New("INTEGRATION_SECRET_KEY must contain 64 hexadecimal characters")
	}

	block, err := aes.NewCipher(raw)

	if err != nil {
		return nil, err
	}

	aead, err := cipher.NewGCM(block)

	if err != nil {
		return nil, err
	}

	return &Cipher{aead: aead}, nil
}

func (c *Cipher) Encrypt(value, context string) (string, error) {
	if value == "" {
		return "", nil
	}

	if c == nil {
		return "", errors.New("integration encryption is not configured")
	}

	nonce := make([]byte, c.aead.NonceSize())

	if _, err := rand.Read(nonce); err != nil {
		return "", err
	}

	sealed := c.aead.Seal(nonce, nonce, []byte(value), []byte(context))
	prefix := "enc:v1:"

	if c.active != "" {
		prefix = "enc:v2:" + c.active + ":"
	}

	return prefix + base64.RawStdEncoding.EncodeToString(sealed), nil
}

func (c *Cipher) Decrypt(value, context string) (string, error) {
	if value == "" {
		return "", nil
	}

	if c == nil {
		return "", errors.New("integration encryption is not configured")
	}

	aead := c.aead
	encoded := strings.TrimPrefix(value, "enc:v1:")

	if strings.HasPrefix(value, "enc:v2:") {
		parts := strings.SplitN(value, ":", 4)

		if len(parts) != 4 {
			return "", errors.New("invalid encrypted secret")
		}

		aead = c.keys[parts[2]]
		encoded = parts[3]

		if aead == nil {
			return "", errors.New("secret key ID unavailable")
		}
	} else if !strings.HasPrefix(value, "enc:v1:") {
		return "", errors.New("integration secrets require migration")
	} else if c.keys != nil {
		aead = c.keys["legacy"]

		if aead == nil {
			return "", errors.New("legacy secret key unavailable")
		}
	}

	raw, err := base64.RawStdEncoding.DecodeString(encoded)

	if err != nil || len(raw) < aead.NonceSize()+aead.Overhead() {
		return "", errors.New("invalid encrypted secret")
	}

	plain, err := aead.Open(nil, raw[:aead.NonceSize()], raw[aead.NonceSize():], []byte(context))

	if err != nil {
		return "", errors.New("secret authentication failed")
	}

	return string(plain), nil
}

func NewKeyring(legacy, active, entries string) (*Cipher, error) {
	if entries == "" && active == "" {
		return New(legacy)
	}

	keys := map[string]cipher.AEAD{}

	if legacy != "" {
		c, err := New(legacy)

		if err != nil {
			return nil, err
		}

		keys["legacy"] = c.aead
	}

	for _, entry := range strings.Split(entries, ",") {
		id, key, ok := strings.Cut(strings.TrimSpace(entry), "=")

		if !ok || id == "" || id == "legacy" || strings.ContainsAny(id, ": /\\") || keys[id] != nil {
			return nil, errors.New("invalid integration keyring")
		}

		c, err := New(key)

		if err != nil {
			return nil, err
		}

		keys[id] = c.aead
	}

	if keys[active] == nil || active == "legacy" {
		return nil, errors.New("active integration key unavailable")
	}

	return &Cipher{aead: keys[active], keys: keys, active: active}, nil
}