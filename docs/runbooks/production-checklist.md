# Production checklist (small scale)

Single-tenant or small multi-tenant (≈5–20 users). Mark each item before calling a deploy “production-ready.”

## Trust (P0–P2)

- [ ] `DEMO_LOCAL_ANALYSIS=false`
- [ ] Jobs/FCC reject document plaintext (`text` / `textA` / `textB`)
- [ ] TEE seal configured (`FCC_SEAL_PUBLIC_KEY_SPKI_B64`) **or** documented temporary `ALLOW_DEV_INLINE_SEAL` only for lab
- [ ] Vault unlock works on a fresh browser; opaque `/v1/vault-key` backup used as designed
- [ ] Soft quotas set appropriately (`VAULT_MAX_*`, `JOBS_MAX_PER_DAY`)

## Packaging (P3)

- [ ] `CORS_ORIGINS` / `CIPHER_WEB_URL` allowlist only (no open CORS)
- [ ] `NODE_ENV=production` with unique `AUTH_SESSION_SECRET` (not demo default)
- [ ] Compose or equivalent: Postgres + API + Web healthy; Status page green
- [ ] Blob durability: persistent volume **or** S3-compatible store

## Hardening (P4)

- [ ] Rate limits active (`RATE_LIMIT_*`, `AUTH_RATE_LIMIT_MAX`)
- [ ] Auth lockout verified (failed verify → eventual `auth_locked`)
- [ ] `BODY_LIMIT_BYTES` fits ciphertext uploads without allowing multi‑GB posts
- [ ] `/v1/ops/metrics` returns counts only (spot-check logs: no sealed payloads / ciphertext)
- [ ] Job `Idempotency-Key` honored; sync retry path works
- [ ] `FCC_TEE_CODE_HASH` published when you have a reproducible TEE build digest
- [ ] FCC maturity disclaimer visible on landing / status / results
- [ ] Backup drill completed per [`backup.md`](./backup.md)

## Onboarding 5–20 users (no manual DB surgery)

- [ ] Users can self-serve: connect → sign in → unlock → create vault → upload → analyze
- [ ] Quotas prevent runaway storage/jobs without operator SQL
- [ ] Operator can diagnose with Status + metrics + `x-request-id` on errors

## FCC network honesty

- [ ] UI/docs state Coston2/testnet maturity clearly (or Flare mainnet caveats if applicable)
- [ ] Do **not** claim finished mainnet FCC product maturity unless Flare’s published status matches

## Sign-off

| Role | Name | Date |
|------|------|------|
| Operator | | |
| Security review (optional) | | |
