# ADR 0006: Sprint 0 placeholder modules without business logic

## Status

Accepted (Sprint 0)

## Context

We need package boundaries for Auth, Vault, Jobs, AI Runtime, Model Registry, Workflow, Plugins, Billing, Notifications, and FCC before implementing features.

## Decision

Create packages that **compile and export stubs** throwing `NotImplementedError`. No authentication, chat, uploads, or dashboards in Sprint 0.

## Consequences

- Import graph and docs exist for future sprints.
- Accidental use of stubs fails loudly at runtime.
- Success criterion is a green monorepo build with zero product logic.
