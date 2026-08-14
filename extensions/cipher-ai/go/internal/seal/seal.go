package seal

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"os"
	"strings"

	"crypto/x509"
)

const (
	AlgRSAOAEP = "aes-256-gcm+rsa-oaep-sha256"
	AlgInline  = "aes-256-gcm+inline-dek"
)

type PayloadV1 struct {
	V              int    `json:"v"`
	Alg            string `json:"alg"`
	IvHex          string `json:"ivHex"`
	CiphertextHex  string `json:"ciphertextHex"`
	WrappedDekB64  string `json:"wrappedDekB64"`
}

func Unseal(sealedPayloadB64 string) (string, error) {
	raw, err := base64.StdEncoding.DecodeString(sealedPayloadB64)
	if err != nil {
		return "", fmt.Errorf("decode sealedPayloadB64: %w", err)
	}
	var p PayloadV1
	if err := json.Unmarshal(raw, &p); err != nil {
		return "", fmt.Errorf("parse sealed payload: %w", err)
	}
	if p.V != 1 {
		return "", fmt.Errorf("unsupported sealed payload version %d", p.V)
	}

	dek, err := unwrapDEK(p)
	if err != nil {
		return "", err
	}
	if len(dek) != 32 {
		return "", fmt.Errorf("unwrapped DEK has invalid length %d", len(dek))
	}

	iv, err := hex.DecodeString(strings.TrimPrefix(p.IvHex, "0x"))
	if err != nil {
		return "", fmt.Errorf("ivHex: %w", err)
	}
	ct, err := hex.DecodeString(strings.TrimPrefix(p.CiphertextHex, "0x"))
	if err != nil {
		return "", fmt.Errorf("ciphertextHex: %w", err)
	}
	if len(ct) < 17 {
		return "", fmt.Errorf("ciphertext too short")
	}
	block, err := aes.NewCipher(dek)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	if len(iv) != gcm.NonceSize() {
		return "", fmt.Errorf("invalid iv length")
	}
	plain, err := gcm.Open(nil, iv, ct, nil)
	if err != nil {
		return "", fmt.Errorf("aes-gcm open: %w", err)
	}
	return string(plain), nil
}

func unwrapDEK(p PayloadV1) ([]byte, error) {
	wrapped, err := base64.StdEncoding.DecodeString(p.WrappedDekB64)
	if err != nil {
		return nil, fmt.Errorf("wrappedDekB64: %w", err)
	}

	switch p.Alg {
	case AlgInline:
		if os.Getenv("CIPHER_TEE_DEV_UNSEAL") != "1" && os.Getenv("CIPHER_TEE_DEV_UNSEAL") != "true" {
			return nil, fmt.Errorf("inline-dek seal rejected (CIPHER_TEE_DEV_UNSEAL is not enabled)")
		}
		return wrapped, nil
	case AlgRSAOAEP:
		pemStr := os.Getenv("CIPHER_TEE_SEAL_PRIVATE_KEY_PEM")
		if strings.TrimSpace(pemStr) == "" {
			return nil, fmt.Errorf("CIPHER_TEE_SEAL_PRIVATE_KEY_PEM is required to unseal")
		}
		// Allow \n escapes from env files.
		pemStr = strings.ReplaceAll(pemStr, `\n`, "\n")
		block, _ := pem.Decode([]byte(pemStr))
		if block == nil {
			return nil, fmt.Errorf("invalid CIPHER_TEE_SEAL_PRIVATE_KEY_PEM")
		}
		keyAny, err := x509.ParsePKCS8PrivateKey(block.Bytes)
		if err != nil {
			// Try PKCS1
			key, err2 := x509.ParsePKCS1PrivateKey(block.Bytes)
			if err2 != nil {
				return nil, fmt.Errorf("parse private key: %v / %v", err, err2)
			}
			return rsa.DecryptOAEP(sha256.New(), nil, key, wrapped, nil)
		}
		priv, ok := keyAny.(*rsa.PrivateKey)
		if !ok {
			return nil, fmt.Errorf("seal key is not RSA")
		}
		return rsa.DecryptOAEP(sha256.New(), nil, priv, wrapped, nil)
	default:
		return nil, fmt.Errorf("unsupported seal alg: %s", p.Alg)
	}
}
