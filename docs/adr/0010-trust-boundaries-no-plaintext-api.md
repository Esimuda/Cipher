# ADR 0010 — Trust boundaries: no document plaintext on Cipher control plane

## Status

Accepted (Production readiness P0)

## Context

Hackathon MVP completed jobs by accepting client-decrypted document `text` on `POST /v1/jobs` and (optionally) running local/provider AI on the API when `DEMO_LOCAL_ANALYSIS=true`. That path contradicted Cipher’s product claim: ciphertext in vault, analysis inside an attested Flare TEE, API never needs document bodies.

FCC `OriginalMessage` bodies similarly carried plaintext `text` / `textA` / `textB` for Milestone 1 stubs.

## Decision

1. **API analyze paths reject document plaintext.** `POST /v1/jobs` and `POST /v1/fcc/instructions/prepare` accept only identifiers and non-content fields (`documentId`, `command`, `question`, `maxWords`, `blobRef`, commitments). Requests that include `text`, `textA`, `textB`, `plaintext`, `content`, `documentText`, or `bodyText` return `400 plaintext_forbidden`.

2. **FCC DOC OriginalMessage is refs-only.** Payloads use `blobRef` (+ commitments). Ask may include `question` (user intent, not document body). TEE handlers acknowledge refs with `mode: "refs_only"` until P1 implements decrypt+analyze inside the enclave.

3. **`DEMO_LOCAL_ANALYSIS` defaults to `false`.** When `true`, the web UI shows a hard demo banner. The flag does **not** re-enable plaintext-to-API analysis.

## Trust surfaces

| Surface | May hold document plaintext? |
|---------|------------------------------|
| User browser (session) | Yes (user’s own files) |
| Cipher API / DB / blob store | **No** — ciphertext + commitments + metadata only |
| On-chain instruction message | **No** — blobRef + commitment (+ question for ASK) |
| FCC TEE extension | Yes, only after P1 decrypt inside enclave |

## Consequences

- Judge “instant local preview” without a live TEE is removed.
- Job create returns prepared FCC calldata; results require broadcast + sync (P1 improves analysis quality).
- Operators must not set `DEMO_LOCAL_ANALYSIS=true` for real sensitive documents.
