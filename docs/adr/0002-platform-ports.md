# ADR 0002: Platform ports in `@cipher/platform-contracts`

## Status

Accepted (Sprint 0)

## Context

Platform capabilities (jobs, models, vectors, plugins, workflows, FCC) must be addable without rewriting the core.

## Decision

Define **ports and DTOs** in `@cipher/platform-contracts`. Feature packages implement adapters. Apps wire implementations at the composition root.

## Consequences

- MVP can ship no-op / NotImplemented adapters.
- Swapping pgvector for Qdrant or adding Agent Runtime does not require API redesign.
- Circular domain imports are discouraged; depend inward on contracts.
