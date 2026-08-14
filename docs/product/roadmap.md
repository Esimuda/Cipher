# Roadmap

Cipher is a **private document workspace** with wallet login and pay-per-analysis on Flare Confidential Compute (Coston2).

This file is the source of truth for the in-app **Roadmap** page (`/roadmap`).

## Shipped (Summer Signal MVP)

| Capability | Notes |
|------------|--------|
| Landing + wallet auth (Coston2) | Sign-in / vault unlock via wallet |
| Encrypted vault (PDF / DOCX / TXT) | Client-side encrypt; API stores ciphertext only |
| Ask Cipher (free-form + short prompts) | Summarize, analyze, action items, compare |
| Pay-per-request UX | Wallet confirms Flare instruction fee before answer |
| FCC extension + InstructionSender on Coston2 | Deployed sender + registered extension id |
| **Live TEE operator on Coston2** | Extension TEE + proxy running on a public endpoint |
| **Publicly hosted app** | Hosted web + API wired to the live InstructionSender |
| No outbound LLM by default | Document text is not sent to OpenAI / public model APIs |
| Delete documents & vaults | User can clean up after analysis |
| Self-host / status / Flare proof UI | Operators + optional proof panel on results |

## Next

| # | Item | Why it matters |
|---|------|----------------|
| 1 | Stronger in-TEE analysis | Better quality without leaking docs to external LLMs |
| 2 | Optional app fee on each job | Monetization on top of the network FCC fee |
| 3 | Usage receipts / history | Users see exactly what each Flare payment bought |
| 4 | Hardened operator uptime | Monitoring + stable named endpoint under real traffic |
| 5 | Mainnet path | When FCC production maturity and ops are ready |

## Later

| Item | Why deferred |
|------|----------------|
| Vector / RAG over large corpora | Summarize / ask / compare first |
| Agent runtime & multi-step workflows | Single analysis job until the ask loop is excellent |
| Billing subscriptions / credits UI | MVP uses wallet pay-per-job |
| Team workspaces / enterprise SSO | After product–market fit |
| Plugin marketplace | Focus > extensibility theater |
| Python SDK / MCP server | REST + web first |
| Flare Smart Accounts | Only if wallet UX blocks XRPL users |
| Confidential GPU LLMs | After private pay-per-ask is reliable at scale |

## Network

Demo and production target **Flare Coston2** (testnet). Mainnet is an explicit next-step gate, not a current claim.

When promoting an item into active scope, add an ADR and update this file and `/roadmap`.
