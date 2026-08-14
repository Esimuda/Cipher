import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createInputCommitment,
  decryptAesGcm,
  encodeSealedPayloadB64,
  encryptAesGcm,
  fromHex,
  generateDataKey,
  generateTeeSealKeypair,
  sealTextForTee,
  sealTextForTeeInlineDev,
  toHex,
  unsealTextFromTee,
  unwrapDataKey,
  wrapDataKey,
} from './index.js';

describe('crypto', () => {
  it('encrypts and decrypts round-trip', () => {
    const key = generateDataKey();
    const plaintext = new TextEncoder().encode('confidential contract clause');
    const enc = encryptAesGcm(plaintext, key);
    const dec = decryptAesGcm(enc.ciphertext, key, enc.iv);
    assert.equal(new TextDecoder().decode(dec), 'confidential contract clause');
    assert.equal(enc.commitment.length, 64);
  });

  it('commitment binds ciphertext and salt', () => {
    const ciphertext = new Uint8Array([1, 2, 3]);
    const salt = new Uint8Array([4, 5, 6]);
    const a = createInputCommitment({ ciphertext, salt });
    const b = createInputCommitment({ ciphertext, salt });
    assert.equal(a, b);
    const c = createInputCommitment({ ciphertext, salt: new Uint8Array([9]) });
    assert.notEqual(a, c);
  });

  it('wraps and unwraps DEK', () => {
    const dek = generateDataKey();
    const secret = fromHex(toHex(generateDataKey()));
    const salt = new Uint8Array(16).fill(7);
    const wrapped = wrapDataKey(dek, secret, salt);
    const unwrapped = unwrapDataKey(wrapped, secret, salt);
    assert.deepEqual(Buffer.from(unwrapped), Buffer.from(dek));
  });

  it('seals and unseals for TEE with RSA-OAEP', () => {
    const keys = generateTeeSealKeypair();
    const sealed = sealTextForTee('Party A shall pay within 30 days.', keys.publicKeySpkiB64);
    const b64 = encodeSealedPayloadB64(sealed);
    const text = unsealTextFromTee(b64, keys.privateKeyPem);
    assert.equal(text, 'Party A shall pay within 30 days.');
  });

  it('supports inline-dek only when explicitly allowed', () => {
    const sealed = sealTextForTeeInlineDev('dev only');
    const b64 = encodeSealedPayloadB64(sealed);
    assert.throws(() => unsealTextFromTee(b64, null), /inline-dek/);
    assert.equal(unsealTextFromTee(b64, null, { allowInlineDev: true }), 'dev only');
  });
});
