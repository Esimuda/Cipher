# contracts

## Purpose

Foundry package for Cipher’s on-chain FCC surface.

### `CipherInstructionSender`

Sole address allowed to call `TeeExtensionRegistry.sendInstructions` for the Cipher extension after registration. Exposes document-analysis commands:

| Method | OPType | OPCommand |
|--------|--------|-----------|
| `sendPing` | `DOC` | `PING` |
| `sendSummarize` | `DOC` | `SUMMARIZE` |
| `sendAsk` | `DOC` | `ASK` |
| `sendActions` | `DOC` | `ACTIONS` |
| `sendCompare` | `DOC` | `COMPARE` |

These constants **must** match `extensions/cipher-ai` Go/TS config.

A deployable twin lives at `extensions/cipher-ai/contracts/InstructionSender.sol` for official scaffold tooling.

## Scripts

```bash
pnpm contracts:build
pnpm contracts:test
# or with Foundry installed:
forge test -vv
```

## Flare value

Without this contract, Cipher cannot issue consensus-relayed TEE instructions on Flare. A Web2 API call alone cannot produce FCC attestation.
