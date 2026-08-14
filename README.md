# Cipher

**Private AI for Sensitive Documents.**

Cipher is a confidential AI document analysis application powered by [Flare Confidential Compute (FCC)](https://dev.flare.network/fcc/overview). Built for the **Flare Summer Signal Hackathon**.

Users upload sensitive documents (contracts, financial reports, research, HR files). Documents are encrypted and analyzed inside Flare TEEs. Results come back with confidential execution evidence — without exposing plaintext to the Cipher API or third-party AI providers.

This is **not** a generic chatbot, storage product, or protocol. It is a focused demo-ready application that shows why FCC matters.

## Demo flow (judges)

```text
Connect Wallet (Coston2)
  → Create Vault
  → Upload Contract (PDF / DOCX / TXT)
  → Encrypt
  → Send to Flare Confidential Compute
  → AI analyzes document
  → Receive confidential result
  → Display success + attestation
```

## MVP features

| Feature | Status |
|---------|--------|
| Landing page | ✅ Milestone 4 |
| Wallet auth (Coston2) | ✅ Milestone 2 |
| Dashboard / Vault | ✅ Milestone 2 |
| Encrypted upload | ✅ Milestone 2 |
| **FCC integration** | ✅ Milestone 1 |
| AI summarize / Q&A / action items / compare | ✅ Milestone 3 |
| Results + attestation UI | ✅ Milestone 3–4 |

## Milestones

| Milestone | Focus | Gate |
|-----------|-------|------|
| **0** | Project foundation | ✅ |
| **1** | FCC integration | ✅ |
| **2** | Vault + encryption | ✅ |
| **3** | AI document analysis | ✅ |
| **4** | Polish, deploy, demo | ✅ |

See `docs/product/milestones.md` and the timed judge script in `docs/product/demo-script.md`.

## Quick start

### Track A — Use a hosted Cipher (end users)

Open the operator’s web URL → Connect Coston2 wallet → vault → analyze.  
No Foundry, Docker, or FCC scripts required on the user machine.

### Track B — Self-host (~30 minutes)

See **[`docs/runbooks/self-host.md`](docs/runbooks/self-host.md)**.

```bash
cp .env.example .env
# set AUTH_SESSION_SECRET; optional FCC_* later
pnpm docker:app
# Web http://localhost:3000  ·  Status http://localhost:3000/status  ·  API :3001
```

### Local develop (hackathon / contributors)

#### Prerequisites

- Node.js 20.11+ (see `.nvmrc`)
- [pnpm](https://pnpm.io/) 9+
- Docker (Postgres + Redis via `pnpm docker:up`)
- Foundry / Go / ngrok only if you run the **advanced** FCC operator path

#### Install & run

```bash
pnpm install
cp .env.example .env
pnpm docker:up
pnpm db:generate
pnpm db:migrate:dev
pnpm dev
```

- Web: http://localhost:3000  
- Status: http://localhost:3000/status  
- API health: http://localhost:3001/health  

### Quality gates

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

FCC extension operator (advanced): [`docs/runbooks/fcc-coston2-deploy.md`](docs/runbooks/fcc-coston2-deploy.md).

## Repository layout

```text
apps/web              Next.js frontend
apps/api              Fastify API
apps/cli              CLI (thin; roadmap for hackathon)
packages/             Shared libs + MVP modules + roadmap stubs
contracts/            Foundry (Flare / Coston2)
extensions/cipher-ai  Official FCC scaffold (vendored)
docs/adr/             Architecture Decision Records
docs/architecture/    System overview, env, database
docs/product/         Product scope, demo, roadmap
```

## MVP vs roadmap packages

**MVP path (implement in milestones 1–4):**

- `@cipher/web`, `@cipher/api`
- `@cipher/auth`, `@cipher/vault`, `@cipher/crypto`, `@cipher/jobs`
- `@cipher/fcc-integration`, `@cipher/ai-runtime`
- `@cipher/db`, `@cipher/shared`, `@cipher/platform-contracts`
- `contracts/`, `extensions/cipher-ai`

**Roadmap only (compile, no business logic for hackathon):**

- agent-runtime, billing, model-registry, plugins, vector, webhooks, workflow-engine, sdk, cli, notifications

## Documentation

| Doc | Purpose |
|-----|---------|
| [docs/product](docs/product/README.md) | Product, users, demo, judging fit |
| [docs/architecture](docs/architecture/README.md) | System overview |
| [docs/adr](docs/adr/README.md) | Architecture decisions |
| [docs/runbooks](docs/runbooks/README.md) | Self-host, backup, production checklist, FCC deploy |
| [docs/architecture/environment.md](docs/architecture/environment.md) | Environment variables |
| [docs/architecture/database.md](docs/architecture/database.md) | Database tables |
| Package READMEs | Module responsibilities |

## Flare references (authoritative)

- [llms.txt](https://dev.flare.network/llms.txt)
- [Developer Hub](https://dev.flare.network/)
- [FCC overview](https://dev.flare.network/fcc/overview)
- [Build your first extension](https://dev.flare.network/fcc/guides/getting-started)
- [fce-extension-scaffold](https://github.com/flare-foundation/fce-extension-scaffold)
- Flare AI Skills (installed under `.agents/skills/`)
- MCP: `https://dev.flare.network/mcp`

## Why Flare (one sentence)

Without FCC, document AI requires trusting Cipher’s servers or a cloud LLM with plaintext. With FCC, analysis runs in an attested TEE wired through Flare’s instruction + data-provider consensus model — verifiable confidentiality judges can point to on Coston2.

## Milestone 0 success criteria

- Monorepo installs and **builds**
- Product scope documented for the hackathon
- Placeholder modules compile with **no business logic**
- FCC scaffold present under `extensions/cipher-ai`
- ADRs and READMEs orient a new engineer quickly
