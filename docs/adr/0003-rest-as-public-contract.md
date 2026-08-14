# ADR 0003: Public REST as the external contract

## Status

Accepted (Sprint 0)

## Context

TypeScript SDK, Python SDK, CLI, and a future MCP server must not invent parallel APIs.

## Decision

The **versioned Public REST API** (`/v1/...`, OpenAPI later) is the only external business contract. SDK, CLI, and MCP are clients of that contract.

## Consequences

- OpenAPI becomes source of truth for endpoint docs.
- Breaking changes require `/v2` or coordinated SDK releases.
- Sprint 0 only exposes health routes; `/v1` arrives with the first features.
