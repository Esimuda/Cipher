# Milestones

Stop after each milestone. Produce a progress report. Wait for approval.

## Milestone 0 — Project foundation ✅

- Monorepo, tooling, Docker, Prisma, Foundry layout
- FCC scaffold vendored
- Placeholders compile; no business logic
- Product docs + ADRs for hackathon scope

## Milestone 1 — FCC integration ✅

- Official cipher-ai extension OPTypes for document analysis (`DOC/*`)
- `CipherInstructionSender` + Foundry unit tests (requires `forge`)
- TEE stub handlers + Go unit tests (requires `go`)
- `@cipher/fcc-integration` prepare, ABI, proxy status/results
- API `/v1/fcc/status`, `/instructions/prepare`, `/results/:id`
- Runbook: `docs/runbooks/fcc-coston2-deploy.md`
- Flare value documented in README + landing copy

**Operator note:** full on-chain round-trip needs Foundry + Go + Docker + Coston2 faucet on the workstation (see runbook).

## Milestone 2 — Vault and encryption ✅

- Wallet auth (Coston2 SIWE-style session) via `@cipher/auth` + `/v1/auth/*`
- Create vault, upload PDF/DOCX/TXT ciphertext via `@cipher/vault` + `/v1/vaults/*`
- Browser AES-GCM encrypt before upload (`apps/web` crypto helpers + `@cipher/crypto` commitments)
- Ciphertext on local blob store + Prisma metadata (`Vault`, `Document`, commitments)

## Milestone 3 — AI document analysis ✅

- Summarize, Q&A, action items, compare via `/v1/jobs` + dashboard/results UI
- Single AI provider adapter `@cipher/ai-runtime` (OpenAI-compatible; local heuristics fallback)
- Job state machine `@cipher/jobs` + FCC prepare / instruction attach / proxy sync
- Results page shows analysis + commitment / attestation binding
- TEE TypeScript handlers use shared local analysis (`mode: local`); provider path on control plane

## Milestone 4 — Polish, deployment, demo ✅

- Landing hero (brand-first Cipher), Why Flare, demo CTA
- Dashboard / vault / results polish
- Deploy docs: `docs/runbooks/web-api-deploy.md` (+ existing FCC runbook)
- Timed judge script: `docs/product/demo-script.md` + sample contract

## Production readiness — P0 Trust model ✅

- ADR 0010: API and FCC prepare reject document plaintext
- Jobs accept `documentId` + command (+ question / documentIdB); FCC messages use `blobRef` + commitment
- `DEMO_LOCAL_ANALYSIS` defaults to `false`; web banner when enabled
- TEE handlers acknowledge refs (`mode: refs_only`) until P1 decrypt+analyze

## Production readiness — P1 TEE decrypt + analyze ✅

- ADR 0011: client seals analysis text for TEE (RSA-OAEP + AES-GCM; dev-inline optional)
- TEE Go/TS: unseal → analyze (`mode: tee` | `tee-provider`)
- Jobs: sealedPayloadB64; lifecycle prepared → awaiting_tee → succeeded/failed
- Web: ciphertext download, seal, broadcast InstructionSender, sync proxy result
- Seal key helper: `scripts/generate-tee-seal-keys.mjs`

## Production readiness — P2 Durable vault + blobs + quotas ✅

- ADR 0012: vault unlock across sessions; opaque vault-key backup; S3-compatible blob port; soft quotas
- PDF/DOCX text extraction **in browser only** before TEE seal
- API: `GET/PUT /v1/vault-key`, quota-aware vault/docs/jobs, `createBlobStore` (local or S3)

## Production readiness — P3 Easy to run (operator UX) ✅

- ADR 0013: compose profiles (infra / app / minio), CORS allowlist, production session secret rule
- Dockerfiles for API + Web; `pnpm docker:app`; Status page + `GET /v1/ops/status`
- Runbooks: `docs/runbooks/self-host.md` (30 min) vs `fcc-coston2-deploy.md` (advanced)
- README Quick start: Track A (hosted users) vs Track B (self-host) vs local `pnpm dev`

## Production readiness — P4 Hardening (small scale) ✅

- ADR 0014: rate limits, auth lockout, request IDs, structured errors, job idempotency, metrics
- `GET /v1/ops/metrics`; FCC maturity + optional `FCC_TEE_CODE_HASH` in UI
- Runbooks: `backup.md`, `production-checklist.md`

**Production readiness track complete (P0–P4).** Further work is roadmap / ops polish.
