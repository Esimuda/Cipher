# Self-host Cipher in ~30 minutes (Track B)

Bring up **web + API + Postgres** on one machine. End users only need a Coston2 wallet in the browser.

FCC TEE / InstructionSender deploy is **optional for app bring-up** and documented separately in [`fcc-coston2-deploy.md`](./fcc-coston2-deploy.md) (advanced).

## Prerequisites

- Docker Desktop (Compose v2)
- Git
- A copy of this repo
- (Optional) MetaMask + Coston2 faucet for the product flow

## 1. Env template

```bash
cp .env.example .env
```

**Required for compose app profile**

| Variable | Notes |
|----------|--------|
| `AUTH_SESSION_SECRET` | ≥16 chars. For real deploy set `NODE_ENV=production` and **do not** use the demo default |
| `CIPHER_WEB_URL` / `CORS_ORIGINS` | Browser origin(s), e.g. `http://localhost:3000` |

**Optional FCC (attested analysis)**

| Variable | Notes |
|----------|--------|
| `FCC_INSTRUCTION_SENDER` | After contract deploy |
| `FCC_EXTENSION_ID` | After registration |
| `FCC_EXT_PROXY_URL` | Public HTTPS proxy |
| `FCC_SEAL_PUBLIC_KEY_SPKI_B64` | TEE seal public key (or `ALLOW_DEV_INLINE_SEAL=true` for local only) |

**Optional blobs**

| Variable | Notes |
|----------|--------|
| `BLOB_STORAGE_DIR` | Default local dir inside API container (`/data/blobs`) |
| `BLOB_STORAGE_BUCKET` + keys | S3/MinIO/R2 — enable MinIO with `--profile minio` |

## 2. Start the stack

```bash
# Infra + API + Web (builds images on first run)
pnpm docker:app
# equivalent: docker compose --profile app up -d --build
```

Optional MinIO:

```bash
pnpm docker:minio
# then set BLOB_STORAGE_* in .env and recreate api
```

API runs `prisma migrate deploy` on start.

## 3. Verify

Open **http://localhost:3000/status** — probes should show API health/ready.

Or:

```bash
curl -s localhost:3001/health
curl -s localhost:3001/ready
curl -s localhost:3001/v1/ops/status
curl -s localhost:3001/v1/fcc/status
```

- Web: http://localhost:3000  
- API: http://localhost:3001  

## 4. Product smoke

1. Connect wallet (Coston2) → Sign in → Unlock vault  
2. Create vault → upload TXT/PDF/DOCX (encrypted in-browser)  
3. Seal & analyze (needs FCC wired for attested path; without FCC, prepare/status show unconfigured)

## Local hackathon alternate (no app containers)

```bash
pnpm install
pnpm docker:up          # Postgres + Redis only
pnpm db:generate && pnpm db:migrate:dev
pnpm dev
```

## Production tips (still small-scale)

- Set `NODE_ENV=production` and a unique `AUTH_SESSION_SECRET`
- Point `CORS_ORIGINS` at your real HTTPS web origin only (ADR 0013)
- Persist volumes: `cipher_pg_data`, `cipher_blob_data` (or S3)
- Keep `DEMO_LOCAL_ANALYSIS=false`

## Advanced FCC

See [`fcc-coston2-deploy.md`](./fcc-coston2-deploy.md). Track A (hosted Cipher) means **you** operate that stack once; end users never run Foundry.
