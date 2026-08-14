# packages/

Shared libraries and domain modules. Prefer `@cipher/platform-contracts` for cross-package types.

## MVP (milestones 1–4)

| Package | Responsibility | Status |
|---------|----------------|--------|
| `platform-contracts` | Ports and DTOs | Foundation |
| `shared` | Pure helpers / errors | Foundation |
| `db` | Prisma schema + client | Foundation |
| `crypto` | Document encryption helpers | Placeholder → M2 |
| `auth` | Wallet session auth | Placeholder → M2 |
| `vault` | Vault + document metadata | Placeholder → M2 |
| `jobs` | Analysis job state machine | Placeholder → M1–3 |
| `fcc-integration` | FCC encode / prepare / proxy | **M1 implemented** |
| `ai-runtime` | Single AI provider adapter | Placeholder → M3 |
| `typescript-config` | TSConfig presets | Foundation |
| `eslint-config` | ESLint presets | Foundation |

## Roadmap stubs (compile only for hackathon)

| Package | Responsibility |
|---------|----------------|
| `sdk` | TypeScript SDK |
| `model-registry` | Model catalog |
| `plugins` | Plugin host |
| `workflow-engine` | Multi-step workflows |
| `agent-runtime` | Agent loops |
| `vector` | Vector search |
| `webhooks` | Outbound webhooks |
| `billing` | Credits / payments |
| `notifications` | User notifications |

See [ADR 0008](../docs/adr/0008-mvp-package-boundaries.md).
