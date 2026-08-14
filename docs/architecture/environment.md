# Environment variables

Source of truth for local development: root `.env.example`.

| Variable | Used by | Description |
|----------|---------|-------------|
| `CIPHER_WEB_URL` | api (CORS) / docs | Browser origin; default CORS allowlist target |
| `CORS_ORIGINS` | api | Optional comma-separated CORS allowlist (overrides `CIPHER_WEB_URL`) |
| `CIPHER_API_URL` | web/sdk/cli | API base URL |
| `CIPHER_API_PORT` | api | API listen port |
| `NEXT_PUBLIC_CIPHER_API_URL` | web | Browser API origin (bake into web build) |
| `NEXT_PUBLIC_FLARE_CHAIN_ID` / `NEXT_PUBLIC_FLARE_RPC_URL` | web | Wallet network |
| `DATABASE_URL` | db/api | PostgreSQL URL |
| `REDIS_URL` | api (later) | Redis URL |
| `FLARE_NETWORK` | fcc/contracts | Network name |
| `FLARE_RPC_URL` | fcc/contracts | JSON-RPC endpoint |
| `FLARE_CHAIN_ID` | fcc/contracts | Chain id (Coston2=`114`) |
| `FCC_EXTENSION_ID` | fcc | Registered extension id (optional until FCC wired) |
| `FCC_INSTRUCTION_SENDER` | fcc | InstructionSender address (optional until FCC wired) |
| `FCC_EXT_PROXY_URL` | fcc | Extension proxy URL (optional until FCC wired) |
| `BLOB_STORAGE_DIR` | api/vault | Local ciphertext directory when S3 creds unset (default `.data/blobs`) |
| `BLOB_STORAGE_BUCKET` / `ENDPOINT` / `REGION` / `ACCESS_KEY` / `SECRET_KEY` / `FORCE_PATH_STYLE` / `PREFIX` | vault | S3-compatible store when bucket + access + secret are set (ADR 0012) |
| `VAULT_MAX_VAULTS_PER_USER` | api/vault | Soft quota (default 10) |
| `VAULT_MAX_DOCUMENTS_PER_VAULT` | api/vault | Soft quota (default 50) |
| `VAULT_MAX_DOCUMENT_BYTES` | api/vault | Max ciphertext bytes per document (default 5 MiB) |
| `JOBS_MAX_PER_DAY` | api/jobs | Soft analysis job quota per user per UTC day (default 100) |
| `BODY_LIMIT_BYTES` | api | Max request body size (default 10 MiB) |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MS` | api | Global HTTP rate limit |
| `AUTH_RATE_LIMIT_MAX` | api | Stricter limit for `/v1/auth/nonce` + `/verify` |
| `AUTH_LOCKOUT_THRESHOLD` / `AUTH_LOCKOUT_WINDOW_MS` / `AUTH_LOCKOUT_MS` | api | Failed verify lockout |
| `FCC_TEE_CODE_HASH` | api/web | Optional TEE code-hash / build digest for UI attestation evidence |
| `AUTH_SESSION_SECRET` | auth | HMAC secret for wallet sessions (≥16). Production forbids the demo default. |
| `AI_PROVIDER` | ai-runtime | MVP provider id (e.g. `openai`) |
| `AI_API_KEY` | ai-runtime | Provider API key (secret) |
| `AI_MODEL` | ai-runtime | Model name for analysis |
| `AI_BASE_URL` | ai-runtime | Optional OpenAI-compatible base URL |
| `DEMO_LOCAL_ANALYSIS` | api/jobs | Demo banner only when true; **never** re-enables plaintext-to-API (ADR 0010). Default `false`. |
| `WEBHOOK_SIGNING_SECRET` | webhooks (roadmap) | HMAC secret for outbound webhooks |
| `LOG_LEVEL` | api | Pino level |

Never commit real secrets. Use `.env` locally (gitignored).

Compose: `pnpm docker:up` (Postgres/Redis), `pnpm docker:app` (add API+Web), `pnpm docker:minio` (optional S3).
