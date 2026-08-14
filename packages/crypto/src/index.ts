import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export interface CommitmentInput {
  ciphertext: Uint8Array;
  salt: Uint8Array;
}

export interface EncryptedPayload {
  ciphertext: Uint8Array;
  iv: Uint8Array;
  salt: Uint8Array;
  commitment: string;
}

const AES_KEY_BYTES = 32;
const IV_BYTES = 12;
const SALT_BYTES = 16;

/** SHA-256 hex commitment over ciphertext || salt (binds vault object to FCC job). */
export function createInputCommitment(input: CommitmentInput): string {
  return createHash('sha256')
    .update(Buffer.from(input.ciphertext))
    .update(Buffer.from(input.salt))
    .digest('hex');
}

export function generateDataKey(): Uint8Array {
  return randomBytes(AES_KEY_BYTES);
}

export function generateSalt(): Uint8Array {
  return randomBytes(SALT_BYTES);
}

/** AES-256-GCM encrypt. Returns ciphertext including auth tag appended. */
export function encryptAesGcm(plaintext: Uint8Array, key: Uint8Array): EncryptedPayload {
  if (key.byteLength !== AES_KEY_BYTES) {
    throw new Error(`AES key must be ${AES_KEY_BYTES} bytes`);
  }
  const iv = randomBytes(IV_BYTES);
  const salt = generateSalt();
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(key), iv);
  const encrypted = Buffer.concat([cipher.update(Buffer.from(plaintext)), cipher.final()]);
  const tag = cipher.getAuthTag();
  const ciphertext = new Uint8Array(Buffer.concat([encrypted, tag]));
  return {
    ciphertext,
    iv: new Uint8Array(iv),
    salt: new Uint8Array(salt),
    commitment: createInputCommitment({ ciphertext, salt: new Uint8Array(salt) }),
  };
}

/** Decrypt AES-256-GCM payload (ciphertext || authTag). */
export function decryptAesGcm(ciphertext: Uint8Array, key: Uint8Array, iv: Uint8Array): Uint8Array {
  if (key.byteLength !== AES_KEY_BYTES) {
    throw new Error(`AES key must be ${AES_KEY_BYTES} bytes`);
  }
  if (ciphertext.byteLength < 17) {
    throw new Error('ciphertext too short');
  }
  const data = Buffer.from(ciphertext);
  const tag = data.subarray(data.length - 16);
  const body = data.subarray(0, data.length - 16);
  const decipher = createDecipheriv('aes-256-gcm', Buffer.from(key), Buffer.from(iv));
  decipher.setAuthTag(tag);
  return new Uint8Array(Buffer.concat([decipher.update(body), decipher.final()]));
}

export function toHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('hex');
}

export function fromHex(hex: string): Uint8Array {
  const normalized = hex.startsWith('0x') ? hex.slice(2) : hex;
  if (normalized.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(normalized)) {
    throw new Error('invalid hex');
  }
  return new Uint8Array(Buffer.from(normalized, 'hex'));
}

export {
  TEE_SEAL_ALG,
  TEE_SEAL_ALG_INLINE_DEV,
  generateTeeSealKeypair,
  sealTextForTee,
  encodeSealedPayloadB64,
  decodeSealedPayloadB64,
  unsealTextFromTee,
  sealTextForTeeInlineDev,
  type TeeSealedPayloadV1,
  type TeeSealKeypair,
} from './tee-seal.js';

/**
 * Wrap a DEK with a wallet-bound secret (demo: SHA-256(walletSecret || salt)).
 * Production would use WebCrypto / TEE wrap; this keeps DEK opaque at rest on the API.
 */
export function wrapDataKey(dataKey: Uint8Array, walletSecret: Uint8Array, salt: Uint8Array): string {
  const wrapKey = createHash('sha256').update(Buffer.from(walletSecret)).update(Buffer.from(salt)).digest();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', wrapKey, iv);
  const encrypted = Buffer.concat([cipher.update(Buffer.from(dataKey)), cipher.final()]);
  const tag = cipher.getAuthTag();
  return toHex(new Uint8Array(Buffer.concat([iv, encrypted, tag])));
}

export function unwrapDataKey(wrappedHex: string, walletSecret: Uint8Array, salt: Uint8Array): Uint8Array {
  const packed = Buffer.from(fromHex(wrappedHex));
  if (packed.length < IV_BYTES + 16 + AES_KEY_BYTES) {
    throw new Error('wrapped key too short');
  }
  const iv = packed.subarray(0, IV_BYTES);
  const tag = packed.subarray(packed.length - 16);
  const body = packed.subarray(IV_BYTES, packed.length - 16);
  const wrapKey = createHash('sha256').update(Buffer.from(walletSecret)).update(Buffer.from(salt)).digest();
  const decipher = createDecipheriv('aes-256-gcm', wrapKey, iv);
  decipher.setAuthTag(tag);
  return new Uint8Array(Buffer.concat([decipher.update(body), decipher.final()]));
}
