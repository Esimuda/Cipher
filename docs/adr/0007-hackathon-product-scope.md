# ADR 0007 — Hackathon product scope: confidential document analysis

## Status

Accepted (Milestone 0)

## Context

Earlier planning described Cipher as a broad AI infrastructure platform. The Flare Summer Signal Hackathon rewards a **useful, demoable product** with **meaningful FCC integration**, not platform surface area.

## Decision

Cipher’s hackathon MVP is a **confidential AI document analysis application**:

- Wallet on Coston2
- Vault + encrypted PDF/DOCX/TXT
- Official Flare FCC extension for analysis
- Summarize / Q&A / action items / compare
- Results with confidential execution / attestation cues

Platform modules (agents, plugins, vector, billing, workflow engine, SDK, CLI, MCP) remain **roadmap stubs** that compile but carry no business logic.

## Consequences

- Faster path to a two-minute judge demo
- FCC work is prioritized (Milestone 1)
- Fewer moving parts in the critical path
- Future platform expansion still possible via existing package boundaries

## Flare note

FCC is mandatory and must use official docs/scaffold. Smart Accounts are out of MVP unless wallet UX on Coston2 proves insufficient for the target demo audience.
