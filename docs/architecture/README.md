# Cipher architecture

Cipher is a **confidential AI document analysis** application on **Flare Confidential Compute**.

Optimize every layer for a clear live demo: wallet → vault → encrypt → FCC → AI result → attestation.

## Layers

1. **Apps** — `web` (Next.js + wagmi/viem), `api` (Fastify)
2. **MVP domain packages** — auth, vault, crypto, jobs, fcc-integration, ai-runtime
3. **Data** — PostgreSQL (Prisma) + Redis (BullMQ later)
4. **Chain / TEE** — Foundry `contracts/` + official FCC scaffold in `extensions/cipher-ai`
5. **Roadmap packages** — stubs only (agents, plugins, vector, billing, …)

## Request path (target MVP)

```text
Browser
  → encrypt document (client or API boundary — decided in Milestone 2 ADR)
  → API stores ciphertext ref + metadata
  → CipherInstructionSender.send*(…) on Coston2
  → TeeExtensionRegistry → data providers → ext-proxy → cipher-ai TEE
  → AI analysis inside TEE
  → signed ActionResult
  → API/UI shows result + attestation evidence
```

## Trust model

| Surface | Holds plaintext? |
|---------|------------------|
| Browser (user session) | Yes (user’s document) |
| Cipher API / DB / object store | **No** — ciphertext + commitments only (ADR 0010) |
| FCC TEE extension | Yes — unseals `sealedPayloadB64` inside enclave, then analyzes (ADR 0011) |
| On-chain instruction | **No plaintext** — blobRef + commitment + opaque sealed envelope (+ question for ASK) |

## Why not pure Web2

A normal backend that calls OpenAI with the uploaded file **cannot** honestly claim confidentiality from the operator. FCC adds hardware isolation + code-hash attestation + Flare data-provider relay consensus. Cipher’s product story depends on that path being real (official scaffold), not mocked.

## Milestone ownership

| Milestone | Architecture focus |
|-----------|-------------------|
| 0 | Monorepo foundation, docs, placeholders |
| 1 | FCC extension OPTypes, InstructionSender, Coston2 round-trip |
| 2 | Vault, upload, encryption, blob refs |
| 3 | AI providers behind `ai-runtime`, analysis jobs |
| 4 | Landing polish, demo UX, deploy |

See `docs/adr/` and `docs/product/`.
