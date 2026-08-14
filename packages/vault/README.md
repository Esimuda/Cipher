# @cipher/vault

## Responsibility

Confidential **document vaults**: create vaults, track encrypted document metadata and blob references for a wallet/user. Does not store plaintext document bodies.

## Status

**P2 — implemented**: `VaultService` quotas, `VaultKeyService` (opaque backup), `LocalBlobStore` / `S3BlobStore` via `createBlobStore` (ADR 0012).

## Flare value

Vault metadata binds documents to FCC job commitments so judges can see “this file → that confidential instruction” without exposing content on-chain.

## Public API

See `src/index.ts` and `src/blob-store.ts`.
