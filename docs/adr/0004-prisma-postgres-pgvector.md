# ADR 0004: PostgreSQL + Prisma + pgvector-ready image

## Status

Accepted (Sprint 0)

## Context

Cipher needs relational metadata for users, models, and jobs, plus a path to vector search without a second database on day one.

## Decision

- **PostgreSQL 16** via Docker image `pgvector/pgvector:pg16`
- **Prisma** as the schema and client layer (`@cipher/db`)
- Enable `vector` extension in schema for a future adapter; do not implement RAG in Sprint 0

## Consequences

- One operational database for MVP metadata + later embeddings.
- Qdrant remains an adapter option if scale demands it (see architecture).
- Migrations are mandatory before production use of new tables.
