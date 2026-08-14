# @cipher/crypto

## Responsibility

AES-256-GCM helpers, DEK wrap/unwrap, and SHA-256 input commitments that bind vault ciphertext to FCC jobs.

## Status

**Milestone 2 — implemented.**

## Flare value

Commitments let judges see “this encrypted object → that confidential instruction” without putting plaintext on Cipher’s API disk or relying on on-chain secrecy of the message body.
