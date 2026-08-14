# cipher-ai (FCC extension)

## Responsibility

Flare Confidential Compute extension for Cipher AI execution. This directory vendors the official [fce-extension-scaffold](https://github.com/flare-foundation/fce-extension-scaffold) as the Sprint 0 starting point.

## Status

| Milestone | Scope |
|-----------|-------|
| **0** | Official scaffold vendored |
| **1** | `CipherInstructionSender` + `DOC/*` handlers (stub AI) |

### OPType / OPCommand

| OPType | OPCommand | Purpose |
|--------|-----------|---------|
| `DOC` | `PING` | Connectivity smoke test |
| `DOC` | `SUMMARIZE` | Stub summary |
| `DOC` | `ASK` | Stub Q&A |
| `DOC` | `ACTIONS` | Stub action items |
| `DOC` | `COMPARE` | Stub compare |

Before Coston2 deploy: install Foundry + Go, then run `./scripts/generate-bindings.sh`.

- Ready for local simulated TEE work on Coston2 per Flare docs
- Do not commit secrets (`.env`, `config/extension.env`, proxy TOML credentials)

## Integration boundary

| Layer | Package / path |
|-------|----------------|
| TypeScript ports | `@cipher/fcc-integration` |
| On-chain sender (monorepo) | `contracts/src/CipherInstructionSender.sol` |
| TEE workload | `extensions/cipher-ai` (this tree) |

## Bootstrap (local)

Follow Flare docs: https://dev.flare.network/fcc/guides/getting-started

```bash
# from extensions/cipher-ai
cp .env.example .env
# configure deployer keys locally — never commit them
./scripts/use-chain.sh local coston2
```

## Layout

```text
extensions/cipher-ai/
  contracts/            # CipherInstructionSender (DOC/*) for scaffold tooling
  go/                   # TEE extension handlers (DOC/PING…COMPARE)
  scripts/              # pre-build, post-build, test
  docker-compose*.yaml  # redis, ext-proxy, extension-tee
  tools/cmd/run-test    # E2E PING + SUMMARIZE against Coston2
```

Keep OPType/OPCommand strings identical with `contracts/src/CipherInstructionSender.sol` in the monorepo. See [FCC Coston2 runbook](../../docs/runbooks/fcc-coston2-deploy.md).
