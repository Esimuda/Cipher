# Cipher product

## Name and tagline

**Cipher** — Private AI for Sensitive Documents.

## Problem

People want AI on confidential documents (contracts, financial reports, research, HR, internal files) without exposing those documents to AI providers or untrusted servers.

## Solution

1. User connects a wallet on **Flare Coston2**.
2. User creates a **vault** and uploads PDF / DOCX / TXT.
3. Cipher **encrypts** the document before confidential processing.
4. An instruction is sent through **Flare Confidential Compute**.
5. AI inside the TEE **summarizes, answers questions, extracts action items, or compares** documents.
6. Results return with **processing status** and **attestation / confidential execution confirmation**.

## Target users

Startups, businesses, researchers, legal teams, HR teams, Web3 organizations, DAOs.

## Judging alignment (Flare Summer Signal)

| Criterion | How Cipher addresses it |
|-----------|-------------------------|
| Product usefulness | Real pain: AI on sensitive docs without leakage |
| Meaningful Flare integration | FCC extension + InstructionSender + TEE attestation on Coston2 |
| Technical execution | Clean monorepo, typed stack, official FCC scaffold |
| Evidence of new work | Custom document-analysis extension + product UX |
| Clear future potential | Roadmap: multi-provider AI, Smart Accounts, enterprise vaults |

## Explicit non-goals (hackathon)

- Generic AI chat product
- Decentralized storage protocol
- Full platform (agents, plugin marketplace, billing)
- Features that do not improve the two-minute demo

## Demo script (≤ 2 minutes)

Timed judge script + sample contract: **[demo-script.md](./demo-script.md)**.

## Flare value (must be visible in UI)

Traditional Web2: plaintext hits your API or OpenAI.

Cipher + FCC: ciphertext in, attested TEE compute, Flare-consensus-relayed instructions, verifiable result signature — plaintext never required on Cipher’s control plane.
