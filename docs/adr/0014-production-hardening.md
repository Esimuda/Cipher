# ADR 0014 — Small-scale production hardening (P4)

## Status

Accepted (Production readiness P4)

## Context

P0–P3 made Cipher confidentiality-honest and operable. Remaining gaps for 5–20 real users: abuse controls, debuggable failures without leaking document content, recoverable jobs, backup guidance, and honest FCC maturity / attestation evidence in the UI.

## Decision

1. **Abuse controls** — global + auth-route rate limits; auth verify lockout after repeated failures; configurable body size limit.
2. **Observability** — every response carries `x-request-id`; structured `{ error, message, requestId }`; in-memory request/job metrics at `/v1/ops/metrics` (counts only — never sealed payloads, ciphertext, or plaintext).
3. **Jobs** — optional `Idempotency-Key` on `POST /v1/jobs` (unique per owner); sync remains the retry path for awaiting/failed TEE polls; attach-instruction is idempotent for the same id.
4. **Operator docs** — `docs/runbooks/backup.md` (Postgres + blobs) and `docs/runbooks/production-checklist.md`.
5. **Trust UX** — FCC maturity disclaimer (Coston2/testnet vs future mainnet); optional `FCC_TEE_CODE_HASH` shown as attestation evidence on Status/Results.

## Consequences

- Operators can onboard a small user set without manual DB surgery when quotas + checklist are followed.
- Logs/metrics stay free of document content by construction.
- FCC is never marketed as finished mainnet product while network maturity is still evolving.
