# ADR 0001: Monorepo with pnpm and Turborepo

## Status

Accepted (Sprint 0)

## Context

Cipher spans web, API, SDKs, domain packages, Foundry contracts, and an FCC extension. We need consistent tooling and a single CI pipeline without publishing internal packages prematurely.

## Decision

Use a **pnpm workspaces** monorepo orchestrated by **Turborepo**.

## Consequences

- Shared TypeScript/ESLint/Prettier configs apply everywhere.
- `pnpm build` / `typecheck` / `test` are the canonical quality gates.
- Apps and packages version together in early life; independent publish can come later.
