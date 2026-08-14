# @cipher/web

## Responsibility

Next.js application for Cipher: landing, wallet connect, dashboard, vault, upload, and confidential analysis results.

## Milestone status

| Milestone | Scope |
|-----------|-------|
| 0–4 | Landing, wallet session, vault encrypt/upload, analysis jobs, results + attestation UI |

## Stack

Next.js, React, TypeScript, wagmi, viem, TanStack Query.

## Scripts

```bash
pnpm --filter @cipher/web dev
pnpm --filter @cipher/web build
```

## Environment

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_CIPHER_API_URL` | API base URL (default `http://localhost:3001`) |
| `NEXT_PUBLIC_FLARE_CHAIN_ID` | Coston2 = `114` |
| `NEXT_PUBLIC_FLARE_RPC_URL` | Flare Coston2 RPC |
