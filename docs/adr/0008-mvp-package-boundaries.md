# ADR 0008 — MVP package boundaries

## Status

Accepted (Milestone 0)

## Context

The monorepo contains many packages from the earlier platform design. Implementing all of them would dilute hackathon execution.

## Decision

**Implement for MVP (milestones 1–4):**

| Package / path | Role |
|----------------|------|
| `apps/web` | Landing, wallet, dashboard, vault, results |
| `apps/api` | REST control plane |
| `@cipher/auth` | Wallet session (SIWE-style) |
| `@cipher/vault` | Vault + document metadata |
| `@cipher/crypto` | Encryption helpers |
| `@cipher/jobs` | Analysis job state machine |
| `@cipher/fcc-integration` | TS ports to FCC / proxy / chain |
| `@cipher/ai-runtime` | Single AI provider adapter (interface now) |
| `@cipher/db` | Prisma schema |
| `@cipher/shared` | Shared types/errors |
| `@cipher/platform-contracts` | Stable ports/DTOs |
| `contracts/` | InstructionSender + app contracts |
| `extensions/cipher-ai` | Official FCC scaffold workload |

**Roadmap stubs only:** `@cipher/agent-runtime`, `billing`, `model-registry`, `plugins`, `vector`, `webhooks`, `workflow-engine`, `sdk`, `notifications`, `apps/cli`.

## Consequences

- Clear ownership for each milestone
- Stubs keep import paths stable without forcing feature work
- Judges see depth on FCC + product, not unfinished platform chrome
