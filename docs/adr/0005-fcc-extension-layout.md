# ADR 0005: FCC extension lives under `extensions/`

## Status

Accepted (Sprint 0)

## Context

Flare Confidential Compute extensions follow the official scaffold (`fce-extension-scaffold`) with Go handlers, Docker services, and registration scripts.

## Decision

Keep the FCC extension in **`extensions/cipher-ai`**, vendored from the Flare `fce-extension-scaffold`, separate from Node apps. TypeScript FCC ports live in `@cipher/fcc-integration`. Sprint 0 vendors the scaffold without Cipher-specific business handlers.

## Consequences

- Reproducible TEE builds stay isolated.
- Node monorepo tooling does not need to compile Go.
- CI can treat extension builds as an independent job later.
- Scaffold contracts and monorepo `contracts/` coexist until a later sprint unifies InstructionSender deployment.
