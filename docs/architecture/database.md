# Database

See `@cipher/db` README for table documentation.

## MVP tables

| Table | Purpose |
|-------|---------|
| `users` | Wallet subject identity + opaque vault-key backup columns (P2) |
| `auth_nonces` | SIWE-style login nonces |
| `vaults` | Document vaults |
| `documents` | Ciphertext metadata + commitments |
| `models` | Model Registry catalog |
| `jobs` | Job metadata + commitments + opaque results + optional idempotency key (P4) |

## Extensions

`pgvector` is enabled in the Prisma schema for a future Vector Search adapter.
