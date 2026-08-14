# @cipher/fcc-integration

## Responsibility

TypeScript integration for Flare Confidential Compute:

- Encode `DOC/*` instruction payloads
- Prepare wallet calldata for `CipherInstructionSender`
- Query extension proxy `/info` and `/action/result/{id}`
- Export minimal InstructionSender ABI for viem/wagmi

## Status

**Milestone 1 — implemented** (no private keys in this package; wallet/relayer broadcasts).

## Flare value

Without FCC, analysis would run on Cipher’s servers with operator access to plaintext. With FCC, instructions go through Flare’s TEE registry and attested extension path ([docs](https://dev.flare.network/fcc/overview)).

## Public API

| Export | Purpose |
|--------|---------|
| `encodeDocInstruction` | Validate + JSON-encode OriginalMessage (blobRef + commitment; no plaintext) |
| `assertNoPlaintextFields` | Reject legacy plaintext keys (ADR 0010) |
| `FccService.prepare` | Build payable tx description + ABI |
| `FccService.getProxyStatus` | Proxy reachability |
| `FccService.getActionResult` | Fetch TEE ActionResult |
| `cipherInstructionSenderAbi` | Contract ABI fragment |
| `FCC_OP_TYPE_DOC` / `FCC_OP_COMMANDS` | Shared identifiers |

## Environment

| Variable | Description |
|----------|-------------|
| `FLARE_RPC_URL` | Coston2/mainnet RPC |
| `FLARE_CHAIN_ID` | `114` for Coston2 |
| `FCC_INSTRUCTION_SENDER` | Deployed sender address |
| `FCC_EXTENSION_ID` | Registered extension id |
| `FCC_EXT_PROXY_URL` | Public ext-proxy URL |

## Boundary

| Layer | Location |
|-------|----------|
| This package | TS ports used by `apps/api` |
| On-chain sender | `contracts/` + `extensions/cipher-ai/contracts` |
| TEE workload | `extensions/cipher-ai/go` |
