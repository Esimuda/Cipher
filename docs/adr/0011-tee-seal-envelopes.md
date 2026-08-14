# ADR 0011 — TEE seal envelopes for document analysis (P1)

## Status

Accepted (Production readiness P1)

## Context

ADR 0010 removed document plaintext from the Cipher API and FCC OriginalMessage. TEE handlers then only acknowledged `blobRef` (`mode: refs_only`) and could not analyze content. Vault DEKs are wrapped with a user wallet secret the TEE does not hold, so fetching vault ciphertext alone is insufficient.

## Decision

1. **Client seals analysis plaintext for the TEE** after local vault decrypt:
   - AES-256-GCM encrypt UTF-8 document text with a random DEK
   - Wrap DEK with **RSA-OAEP-SHA256** using `FCC_SEAL_PUBLIC_KEY_SPKI_B64`
   - Encode `{ v, alg, ivHex, ciphertextHex, wrappedDekB64 }` as `sealedPayloadB64`

2. **FCC DOC messages** carry `blobRef` + `documentCommitment` + `sealedPayloadB64` (and `sealedPayloadB64B` for compare). Ask may include `question` (intent, not document body).

3. **TEE unseals** with `CIPHER_TEE_SEAL_PRIVATE_KEY_PEM`, then analyzes:
   - Default: local heuristics (`mode: "tee"`)
   - Optional: OpenAI-compatible provider via `AI_API_KEY` inside TEE env (`mode: "tee-provider"`)

4. **Dev-only inline seal** (`aes-256-gcm+inline-dek`) when `ALLOW_DEV_INLINE_SEAL` / development and TEE `CIPHER_TEE_DEV_UNSEAL=true`. Never for real documents.

5. **Job lifecycle**: `prepared → awaiting_tee → succeeded|failed` with wallet broadcast + `/sync`.

## Consequences

- API still never sees document plaintext (opaque sealed blobs only).
- Sealed envelopes ride on-chain instructions — keep payloads small (TXT / ≤48KB).
- Operators must provision matching RSA seal keys (`scripts/generate-tee-seal-keys.mjs`).
- Future: migrate wrap to tee-node identity encrypt when Flare publishes a stable client encrypt SDK.
