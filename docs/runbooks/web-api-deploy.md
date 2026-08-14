# Deploy web + API

Canonical self-host path: **[`self-host.md`](./self-host.md)** (Track B, ~30 minutes).

FCC TEE / InstructionSender (advanced): **[`fcc-coston2-deploy.md`](./fcc-coston2-deploy.md)**.

## Tracks (ADR 0013)

| Track | Who | What they run |
|-------|-----|----------------|
| **A. Hosted Cipher** | End users | Browser only — you operate web/API/FCC |
| **B. Self-host** | Indie / small team | `docker compose --profile app` (+ optional MinIO) |

## Quick commands

```bash
cp .env.example .env
# edit AUTH_SESSION_SECRET / CORS / optional FCC_*

pnpm docker:app          # postgres + redis + api + web
# open http://localhost:3000/status
```

Dev without app containers:

```bash
pnpm docker:up           # postgres + redis
pnpm install && pnpm db:migrate:dev && pnpm dev
```

## Smoke checks

```bash
curl -s localhost:3001/health
curl -s localhost:3001/ready
curl -s localhost:3001/v1/ops/status
curl -s localhost:3001/v1/fcc/status
```

Or use the in-app **Status** page.

## CORS & secrets

- CORS allowlist: `CORS_ORIGINS` or `CIPHER_WEB_URL` (never open `origin: true`)
- `NODE_ENV=production` requires a non-demo `AUTH_SESSION_SECRET`

## Flare value

App packaging alone is not the product story. Pair Track B with the FCC runbook (or a hosted Track A extension) so analysis is attested on Coston2.
