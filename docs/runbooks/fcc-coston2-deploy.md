# Runbook — Deploy Cipher FCC extension on Coston2

Follows the official Flare guide: [Build Your First Extension](https://dev.flare.network/fcc/guides/getting-started).

## Prerequisites

- Docker Desktop
- Foundry (`forge`, `cast`)
- Go 1.22+
- Funded Coston2 wallet ([faucet](https://faucet.flare.network/coston2))
- HTTPS tunnel to proxy port `6674` (ngrok or cloudflared)
- Indexer DB credentials for `ext-proxy` (from Flare support / docs)

**Never commit** `.env`, `config/extension.env`, or proxy TOML credentials.

## Steps

```bash
cd extensions/cipher-ai
cp .env.example .env
# Set DEPLOYMENT_PRIVATE_KEY / INITIAL_OWNER in the local env file (not committed)

./scripts/use-chain.sh local coston2
# Set EXT_PROXY_URL to your public HTTPS URL first

./scripts/generate-bindings.sh   # after Foundry is installed
./scripts/pre-build.sh           # deploy CipherInstructionSender + register extension
# Configure proxy TOML indexer DB (see Flare getting-started)

./scripts/start-services.sh
./scripts/post-build.sh          # allow-tee-version, governance, register-tee
./scripts/test.sh                # DOC/PING + DOC/SUMMARIZE round-trip
```

## Wire the monorepo API

Copy into root `.env`:

```bash
FLARE_NETWORK=coston2
FLARE_RPC_URL=https://coston2-api.flare.network/ext/C/rpc
FLARE_CHAIN_ID=114
FCC_EXTENSION_ID=<from config/extension.env>
FCC_INSTRUCTION_SENDER=<from config/extension.env>
FCC_EXT_PROXY_URL=<same as EXT_PROXY_URL>
```

Verify:

```bash
curl -s http://localhost:3001/v1/fcc/status | jq
```

Prepare a ping (wallet submits on-chain):

```bash
curl -s -X POST http://localhost:3001/v1/fcc/instructions/prepare \
  -H 'content-type: application/json' \
  -d '{"command":"PING","nonce":"demo-1"}' | jq
```

After the wallet tx, poll:

```bash
curl -s http://localhost:3001/v1/fcc/results/0x<instructionId> | jq
```

## Flare value for judges

This path uses the real FCC stack: InstructionSender → TeeExtensionRegistry → data-provider relay → TEE extension → signed ActionResult via the official proxy. Stub AI (`mode: "stub"`) proves the confidential compute path before Milestone 3 model quality.

## Common failures

| Symptom | Fix |
|---------|-----|
| `forge` / `go` missing | Install Foundry + Go; regenerate bindings |
| Proxy `/info` unreachable | Start tunnel to `6674`, restart services |
| `Extension ID not found` | Complete `pre-build.sh` registration before `setExtensionId` |
| `code hashes do not match` | Align `SIMULATED_TEE` / `MODE` per Flare docs |
| `MachineManager.TooMany()` | Avoid `pre-build --force` with stale TEE registrations |

## References

- https://dev.flare.network/fcc/overview
- https://dev.flare.network/fcc/guides/getting-started
- ADR 0009 — FCC DOC operations
