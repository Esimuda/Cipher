# ADR 0009 — FCC document-analysis OPTypes (Milestone 1)

## Status

Accepted

## Context

Cipher must demonstrate meaningful Flare Confidential Compute integration for the Summer Signal hackathon. The official FCC pattern requires an InstructionSender contract and a TEE extension that share `OPType` / `OPCommand` identifiers.

## Decision

Use a single operation group:

- `OPType = DOC`
- Commands: `PING`, `SUMMARIZE`, `ASK`, `ACTIONS`, `COMPARE`

Milestone 1 TEE handlers performed **stub** analysis with plaintext `text` for demos. **Superseded for production trust by ADR 0010 (P0):** OriginalMessage uses `blobRef` + commitment only; TEE returns `mode: "refs_only"` until P1 decrypt+analyze.

On-chain submission uses official `TeeExtensionRegistry.sendInstructions` via `CipherInstructionSender`. The API prepares calldata and never holds deployer private keys.

## Consequences

- Clear demo of Flare value even before full AI quality
- Scaffold tooling updated (`generate-bindings.sh` → `CipherInstructionSender`)
- Requires regenerating Go bindings with Foundry before Coston2 deploy
