# Backup — Postgres + ciphertext blobs

Small-scale backup for Cipher (ADR 0014). Restore is offline; practice once before you need it.

## What to back up

| Asset | Contains | Does **not** contain |
|-------|----------|----------------------|
| Postgres | Users, vaults, document metadata, job metadata, opaque vault-key backup | Document plaintext |
| Blob store | Encrypted document ciphertext | Vault wrap secrets / DEKs (client-held) |

## Postgres

```bash
# Dump
docker exec cipher-postgres pg_dump -U cipher -d cipher -Fc -f /tmp/cipher.dump
docker cp cipher-postgres:/tmp/cipher.dump ./backups/cipher-$(date +%Y%m%d).dump

# Restore (destructive to target DB)
docker exec -i cipher-postgres pg_restore -U cipher -d cipher --clean --if-exists < ./backups/cipher-YYYYMMDD.dump
```

Managed Postgres: use the provider’s PITR / snapshot tools and keep migration history (`packages/db/prisma/migrations`) with the app version you restore.

## Blobs

**Local volume** (`BLOB_STORAGE_DIR` / compose `cipher_blob_data`):

```bash
docker run --rm -v cipher_cipher_blob_data:/data -v "$PWD/backups:/backups" alpine \
  tar czf /backups/blobs-$(date +%Y%m%d).tgz -C /data .
```

**S3 / MinIO / R2:** enable bucket versioning + lifecycle; copy with `aws s3 sync` (or vendor equivalent) to a second bucket/region.

## Cadence (suggested for 5–20 users)

- Daily Postgres dump retained 14 days
- Blob sync/snapshot daily
- Weekly restore drill to a scratch DB + empty blob dir

## After restore

1. Start API (`prisma migrate deploy` is idempotent)
2. Confirm `/ready` and `/v1/ops/status`
3. Users **Unlock vault** (wallet signature) — wrap secrets are not in the DB plaintext
