# @cipher/ai-runtime

## Responsibility

Single AI provider adapter for document operations (summarize / ask / actions / compare). Falls back to local heuristics when `AI_API_KEY` is unset.

## Status

**Milestone 3 — implemented.**

## Flare value

In production, provider keys and plaintext should execute inside the attested FCC TEE. The control plane can prepare FCC instructions and store only commitments + opaque result metadata.
