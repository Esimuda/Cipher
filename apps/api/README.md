# @cipher/api

## Responsibility

Public HTTP control plane for Cipher (Fastify): health, ops status, FCC orchestration, auth/vault/jobs.

## Documented endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Liveness probe |
| `GET` | `/ready` | Readiness probe (503 if DB down) |
| `GET` | `/v1/ops/status` | Operator aggregate (health/DB/FCC/quotas) |
| `GET` | `/v1/ops/metrics` | Process metrics (counts only; ADR 0014) |
| `GET` | `/v1/fcc/status` | FCC config + proxy `/info` |
| `GET` | `/v1/fcc/seal-info` | TEE seal mode / public key |
| `POST` | `/v1/fcc/instructions/prepare` | Encode DOC instruction (sealed payloads only) |
| `GET` | `/v1/fcc/results/:instructionId` | Proxy ActionResult |
| `*` | `/v1/auth/*`, `/v1/vaults/*`, `/v1/vault-key`, `/v1/jobs` | Product routes (require `DATABASE_URL`) |

CORS is allowlisted via `CORS_ORIGINS` or `CIPHER_WEB_URL` (ADR 0013).  
Hardening: rate limits, auth lockout, `x-request-id`, job `Idempotency-Key` (ADR 0014).

## Scripts

```bash
pnpm --filter @cipher/api dev
pnpm --filter @cipher/api build
pnpm --filter @cipher/api start
pnpm --filter @cipher/api test
```
