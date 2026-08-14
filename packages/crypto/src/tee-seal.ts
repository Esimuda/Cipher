import {
  createCipheriv,
  createDecipheriv,
  createPublicKey,
  generateKeyPairSync,
  privateDecrypt,
  publicEncrypt,
  randomBytes,
  constants,
  type KeyObject,
} from 'node:crypto';

export const TEE_SEAL_ALG = 'aes-256-gcm+rsa-oaep-sha256' as const;
export const TEE_SEAL_ALG_INLINE_DEV = 'aes-256-gcm+inline-dek' as const;

const AES_KEY_BYTES = 32;
const IV_BYTES = 12;

export interface TeeSealedPayloadV1 {
  v: 1;
  alg: typeof TEE_SEAL_ALG | typeof TEE_SEAL_ALG_INLINE_DEV;
  ivHex: string;
  ciphertextHex: string;
  wrappedDekB64: string;
}

export interface TeeSealKeypair {
  publicKeySpkiDer: Buffer;
  publicKeySpkiB64: string;
  privateKeyPem: string;
}

/** Generate an RSA-2048 seal keypair for TEE decrypt / browser encrypt. */
export function generateTeeSealKeypair(): TeeSealKeypair {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return {
    publicKeySpkiDer: publicKey,
    publicKeySpkiB64: publicKey.toString('base64'),
    privateKeyPem: privateKey,
  };
}

function toHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('hex');
}

function fromHex(hex: string): Uint8Array {
  const normalized = hex.startsWith('0x') ? hex.slice(2) : hex;
  if (normalized.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(normalized)) {
    throw new Error('invalid hex');
  }
  return new Uint8Array(Buffer.from(normalized, 'hex'));
}

function aesGcmEncrypt(plaintext: Uint8Array, key: Uint8Array): { iv: Uint8Array; ciphertext: Uint8Array } {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(key), iv);
  const encrypted = Buffer.concat([cipher.update(Buffer.from(plaintext)), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { iv: new Uint8Array(iv), ciphertext: new Uint8Array(Buffer.concat([encrypted, tag])) };
}

function aesGcmDecrypt(ciphertext: Uint8Array, key: Uint8Array, iv: Uint8Array): Uint8Array {
  if (ciphertext.byteLength < 17) throw new Error('ciphertext too short');
  const data = Buffer.from(ciphertext);
  const tag = data.subarray(data.length - 16);
  const body = data.subarray(0, data.length - 16);
  const decipher = createDecipheriv('aes-256-gcm', Buffer.from(key), Buffer.from(iv));
  decipher.setAuthTag(tag);
  return new Uint8Array(Buffer.concat([decipher.update(body), decipher.final()]));
}

/** Seal UTF-8 document text for TEE analysis (RSA-OAEP wrap of AES DEK). */
export function sealTextForTee(plaintextUtf8: string, publicKeySpkiB64: string): TeeSealedPayloadV1 {
  const plaintext = new TextEncoder().encode(plaintextUtf8);
  if (plaintext.byteLength === 0) throw new Error('plaintext must not be empty');
  if (plaintext.byteLength > 48_000) throw new Error('sealed plaintext exceeds 48KB limit');

  const dek = randomBytes(AES_KEY_BYTES);
  const { iv, ciphertext } = aesGcmEncrypt(plaintext, new Uint8Array(dek));
  const pubKey = createPublicKey({
    key: Buffer.from(publicKeySpkiB64, 'base64'),
    format: 'der',
    type: 'spki',
  });
  const wrapped = publicEncrypt(
    {
      key: pubKey,
      padding: constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    dek,
  );

  return {
    v: 1,
    alg: TEE_SEAL_ALG,
    ivHex: toHex(iv),
    ciphertextHex: toHex(ciphertext),
    wrappedDekB64: wrapped.toString('base64'),
  };
}

/** Encode sealed payload as base64 JSON for FCC OriginalMessage. */
export function encodeSealedPayloadB64(payload: TeeSealedPayloadV1): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
}

export function decodeSealedPayloadB64(sealedPayloadB64: string): TeeSealedPayloadV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(sealedPayloadB64, 'base64').toString('utf8'));
  } catch {
    throw new Error('invalid sealedPayloadB64');
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('invalid sealed payload');
  const p = parsed as Record<string, unknown>;
  if (p.v !== 1) throw new Error('unsupported sealed payload version');
  if (p.alg !== TEE_SEAL_ALG && p.alg !== TEE_SEAL_ALG_INLINE_DEV) {
    throw new Error(`unsupported seal alg: ${String(p.alg)}`);
  }
  if (typeof p.ivHex !== 'string' || typeof p.ciphertextHex !== 'string' || typeof p.wrappedDekB64 !== 'string') {
    throw new Error('sealed payload missing fields');
  }
  return {
    v: 1,
    alg: p.alg,
    ivHex: p.ivHex,
    ciphertextHex: p.ciphertextHex,
    wrappedDekB64: p.wrappedDekB64,
  };
}

/**
 * Unseal inside TEE / trusted runtime.
 * inline-dek requires allowInlineDev=true (unit tests / local TEE only).
 */
export function unsealTextFromTee(
  sealedPayloadB64: string,
  privateKeyPem: string | null,
  options: { allowInlineDev?: boolean } = {},
): string {
  const payload = decodeSealedPayloadB64(sealedPayloadB64);
  let dek: Buffer;

  if (payload.alg === TEE_SEAL_ALG_INLINE_DEV) {
    if (!options.allowInlineDev) {
      throw new Error('inline-dek seal rejected (CIPHER_TEE_DEV_UNSEAL is not enabled)');
    }
    dek = Buffer.from(payload.wrappedDekB64, 'base64');
  } else {
    if (!privateKeyPem?.includes('PRIVATE KEY')) {
      throw new Error('CIPHER_TEE_SEAL_PRIVATE_KEY_PEM is required to unseal');
    }
    dek = privateDecrypt(
      {
        key: privateKeyPem,
        padding: constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256',
      },
      Buffer.from(payload.wrappedDekB64, 'base64'),
    );
  }

  if (dek.byteLength !== AES_KEY_BYTES) {
    throw new Error('unwrapped DEK has invalid length');
  }
  const plaintext = aesGcmDecrypt(fromHex(payload.ciphertextHex), new Uint8Array(dek), fromHex(payload.ivHex));
  return new TextDecoder().decode(plaintext);
}

/** Test helper: seal with inline DEK (never for production). */
export function sealTextForTeeInlineDev(plaintextUtf8: string): TeeSealedPayloadV1 {
  const plaintext = new TextEncoder().encode(plaintextUtf8);
  const dek = randomBytes(AES_KEY_BYTES);
  const { iv, ciphertext } = aesGcmEncrypt(plaintext, new Uint8Array(dek));
  return {
    v: 1,
    alg: TEE_SEAL_ALG_INLINE_DEV,
    ivHex: toHex(iv),
    ciphertextHex: toHex(ciphertext),
    wrappedDekB64: Buffer.from(dek).toString('base64'),
  };
}

export type { KeyObject };
