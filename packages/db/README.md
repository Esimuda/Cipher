# @cipher/db

## Responsibility

Owns the Prisma schema, migrations, and typed database client for Cipher.

## Tables (MVP)

| Table | Purpose |
|-------|---------|
| `users` | Wallet subject identity + opaque vault-key backup (P2) |
| `auth_nonces` | SIWE-style login nonces |
| `vaults` | Per-user document vaults |
| `documents` | Ciphertext metadata + commitments (no plaintext) |
| `models` | Model Registry catalog rows |
| `jobs` | Job metadata, commitments, opaque result JSON |

## Environment

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string (see root `.env.example`) |

## Scripts

```bash
pnpm --filter @cipher/db generate
pnpm --filter @cipher/db migrate:dev
pnpm --filter @cipher/db studio
```

## Notes

- Image `pgvector/pgvector:pg16` enables the `vector` extension for a later Vector Search adapter.
- Migrations live in `prisma/migrations/`.
