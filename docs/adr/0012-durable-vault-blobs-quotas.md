# ADR 0012 — Durable vault keys, blob ports, and soft quotas (P2)

## Status

Accepted (Production readiness P2)

## Context

After P0/P1, analysis works only when the browser still holds a vault wrap secret (localStorage) and can load TXT plaintext. Clearing storage, opening a new browser, or using PDF/DOCX blocked small-scale real use. Blob storage was filesystem-only.

## Decision

1. **Vault unlock** — Fixed wallet message derives the wrap secret (same message as Milestone 2 DEK wrap for continuity). Explicit `unlockVault()` re-signs when the session exists but local wrap secret is missing. Optional opaque **vault-key backup** is stored on the user row (ciphertext only) so a signed unlock can restore the wrap secret from the API when localStorage is empty.

2. **BlobStore port** — `LocalBlobStore` (default) or `S3BlobStore` (S3-compatible: MinIO/R2/AWS) selected by env. API never sees plaintext.

3. **Soft quotas** (config, not billing): max vaults/user, docs/vault, ciphertext bytes/doc, analysis jobs/user/day.

4. **PDF/DOCX** — Text extraction runs **only in the browser** (`pdfjs` / `mammoth`) before TEE seal. API still receives ciphertext upload + sealed envelopes only.

## Consequences

- New browser: connect wallet → sign in → unlock vault (one signature) → analyze existing docs.
- Operators can point `BLOB_STORAGE_*` at durable object storage for single-node deploys.
- Non-deterministic wallet signatures remain a risk for wrap recovery; MetaMask-style deterministic `personal_sign` is assumed and documented in UX copy.
