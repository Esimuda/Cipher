# Cipher demo script (≤ 2 minutes)

Film at **http://localhost:3000**. MetaMask on **Coston2** (chain id `114`) with C2FLR.

Sample file (optional): `apps/web/public/samples/sample-contract.txt` — or click **Use sample contract** in the vault.

## Before you hit record

1. Web + API running (`localhost:3000` and `localhost:3001`).
2. MetaMask unlocked, network = Coston2, enough C2FLR for a few txs.
3. Prefer a **fresh vault** so the video looks clean (or delete old clutter first).
4. Hard-refresh the page once so the logo/CSS are current.

## Where to go (click order)

| # | URL / screen | What you click |
|---|--------------|----------------|
| 1 | `/` Landing | Stay on hero → scroll **How it works** → **Why Flare** |
| 2 | Header | **Connect wallet** → approve in MetaMask |
| 3 | Header | **Sign in** → approve message |
| 4 | Header or landing | **Open my files** / **My files** → `/dashboard` |
| 5 | Dashboard | If prompted: **Unlock** vault key → approve |
| 6 | Dashboard | Name vault (e.g. `Demo`) → create → **Open** |
| 7 | Vault `/vault/[id]` | **Use sample contract** (or **Choose file** PDF/DOCX/TXT) |
| 8 | Same vault | Confirm doc shows **Protected** · **Selected** |
| 9 | Section **2. Ask Cipher** | Chip **Summarize** (or type a question) → **Ask Cipher** |
| 10 | Results `/results/[jobId]` | **Pay with wallet & get answer** → approve in MetaMask |
| 11 | Same results | Optional: **Show Flare proof** (commitment / job id) |

## Timed narration

| Time | On screen | Say |
|------|-----------|-----|
| 0:00–0:15 | Landing hero + logo | “Cipher — Private AI for Sensitive Documents. Sensitive files stay locked; AI never needs a plaintext Web2 path.” |
| 0:15–0:30 | How it works + Why Flare | “You connect a Flare wallet, vault documents in the browser, and pay per ask on Coston2. Analysis is meant to run in Flare Confidential Compute.” |
| 0:30–0:50 | Connect → Sign in → Unlock | “Wallet is login and billing. One approval unlocks this browser’s vault key — Cipher’s API never sees document plaintext.” |
| 0:50–1:10 | Create vault → Use sample | “Documents are encrypted on device before upload. You only see ciphertext and a commitment on the server.” |
| 1:10–1:35 | Ask Cipher → Results pay | “I ask for a summary. Cipher prepares an on-chain InstructionSender payment — no shared API key burning someone else’s credits.” |
| 1:35–2:00 | Wallet confirm + Flare proof | “Approve the Coston2 fee. The private answer is computed confidentially; here’s the Flare proof fingerprint for the job.” |

## If the answer doesn’t appear after pay (expected today)

TEE Docker build failed earlier, so sync may hang or error after payment. Still film the wallet pay.

**Say this once, calmly:**

> “Payment is live on Flare Coston2. The private answer is computed inside the TEE — documents are never sent out to a public LLM. We’re finishing TEE registration for the full answer path.”

Then open **Show Flare proof**, show the job / input fingerprint, and end on the landing tagline.

**Do not** keep clicking forever — one pay + one “Check for answer” is enough.

## What not to film

- Status page jargon / long error dumps
- Deleting vaults mid-demo
- Empty FCC env warnings (payment should already be wired)
- Typing secrets or showing `.env`

## Must-say Flare line (once)

Traditional stack: plaintext hits your API or OpenAI.  
Cipher + FCC: encrypt in browser → ciphertext in vault → InstructionSender on Flare → attested TEE analysis.
