# ADR 0013 — Operator packaging: compose, CORS, status (P3)

## Status

Accepted (Production readiness P3)

## Context

After P0–P2, Cipher can keep plaintext off the API and run sealed TEE analysis with durable vaults. “Easy to use” still failed if operators had to invent Docker wiring, left CORS wide open (`origin: true`), or buried health/FCC readiness in curl-only docs.

## Decision

1. **Two tracks (documented, not separate products)**  
   - **Track A — Hosted Cipher:** end users only open the web app (operator runs web/API/FCC).  
   - **Track B — Self-host:** one Docker Compose stack (Postgres + API + Web; optional MinIO) plus a 30-minute runbook. FCC extension deploy remains an **advanced** runbook.

2. **Compose profiles** — default `docker compose up` stays infra-only (Postgres/Redis) for `pnpm dev`. Profile `app` adds API+Web images; profile `minio` adds optional S3-compatible blobs.

3. **CORS** — allowlist only via `CORS_ORIGINS` or `CIPHER_WEB_URL`. Never reflect arbitrary `Origin`.

4. **Secrets** — in `NODE_ENV=production`, `AUTH_SESSION_SECRET` must be set and must not equal the documented demo default.

5. **Status page** — `/status` in the web app surfaces `/health`, `/ready`, and `/v1/fcc/status` (plus a combined `/v1/ops/status` for one-shot checks).

## Consequences

- Fresh machine: copy env → `docker compose --profile app up` → migrate → open web → Status page green (FCC may stay “unconfigured” until advanced runbook).  
- Local hackathon `pnpm dev` workflow unchanged (infra profile default).  
- P4 can add rate limits/metrics on top of this packaging without redoing compose.
