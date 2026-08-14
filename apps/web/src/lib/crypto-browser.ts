function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const normalized = hex.startsWith('0x') ? hex.slice(2) : hex;
  const out = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function sha256(data: Uint8Array): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', data.slice().buffer as ArrayBuffer);
  return new Uint8Array(digest);
}

export async function createCommitment(ciphertext: Uint8Array, salt: Uint8Array): Promise<string> {
  const joined = new Uint8Array(ciphertext.length + salt.length);
  joined.set(ciphertext, 0);
  joined.set(salt, ciphertext.length);
  return toHex(await sha256(joined));
}

export async function deriveWrapSecret(signatureHex: string): Promise<Uint8Array> {
  return sha256(new TextEncoder().encode(signatureHex.toLowerCase()));
}

/** Fixed wallet message for DEK wrap continuity (Milestone 2 / ADR 0012). */
export function vaultWrapMessage(address: string): string {
  return `Cipher vault key wrap\nAddress: ${address.toLowerCase()}\nPurpose: document-dek-wrap`;
}

async function deriveVaultBackupKey(unlockSignature: string, salt: Uint8Array): Promise<Uint8Array> {
  const label = new TextEncoder().encode(
    `${unlockSignature.toLowerCase()}|cipher-vault-backup-v1`,
  );
  const buf = new Uint8Array(label.length + salt.length);
  buf.set(label, 0);
  buf.set(salt, label.length);
  return sha256(buf);
}

export interface VaultKeyBackupPayload {
  wrappedHex: string;
  ivHex: string;
  saltHex: string;
  version: number;
}

/** Seal wrap secret for opaque API backup (server never unwraps). */
export async function sealVaultKeyBackup(
  wrapSecret: Uint8Array,
  unlockSignature: string,
): Promise<VaultKeyBackupPayload> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const keyRaw = await deriveVaultBackupKey(unlockSignature, salt);
  const key = await importAesKey(keyRaw);
  const wrapped = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: asBufferSource(iv) },
      key,
      asBufferSource(wrapSecret),
    ),
  );
  return {
    wrappedHex: toHex(wrapped),
    ivHex: toHex(iv),
    saltHex: toHex(salt),
    version: 1,
  };
}

export async function unsealVaultKeyBackup(
  backup: { wrappedHex: string; ivHex: string; saltHex: string },
  unlockSignature: string,
): Promise<Uint8Array> {
  const salt = fromHex(backup.saltHex);
  const iv = fromHex(backup.ivHex);
  const wrapped = fromHex(backup.wrappedHex);
  const keyRaw = await deriveVaultBackupKey(unlockSignature, salt);
  const key = await importAesKey(keyRaw);
  return new Uint8Array(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: asBufferSource(iv) },
      key,
      asBufferSource(wrapped),
    ),
  );
}

async function importAesKey(raw: Uint8Array): Promise<CryptoKey> {
  const keyBytes = new Uint8Array(raw);
  return crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function asBufferSource(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return new Uint8Array(bytes);
}

export interface BrowserEncryptedDocument {
  ciphertext: Uint8Array;
  ivHex: string;
  saltHex: string;
  commitment: string;
  wrappedKeyHex: string;
  dek: Uint8Array;
}

export async function encryptDocument(
  plaintext: Uint8Array,
  wrapSecret: Uint8Array,
): Promise<BrowserEncryptedDocument> {
  const dek = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await importAesKey(dek);
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: asBufferSource(iv) },
      key,
      asBufferSource(plaintext),
    ),
  );
  const commitment = await createCommitment(encrypted, salt);

  const wrapKeyRaw = await sha256(
    (() => {
      const buf = new Uint8Array(wrapSecret.length + salt.length);
      buf.set(wrapSecret, 0);
      buf.set(salt, wrapSecret.length);
      return buf;
    })(),
  );
  const wrapIv = crypto.getRandomValues(new Uint8Array(12));
  const wrapKey = await importAesKey(wrapKeyRaw);
  const wrapped = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: asBufferSource(wrapIv) },
      wrapKey,
      asBufferSource(dek),
    ),
  );
  const wrappedPacked = new Uint8Array(wrapIv.length + wrapped.length);
  wrappedPacked.set(wrapIv, 0);
  wrappedPacked.set(wrapped, wrapIv.length);

  return {
    ciphertext: encrypted,
    ivHex: toHex(iv),
    saltHex: toHex(salt),
    commitment,
    wrappedKeyHex: toHex(wrappedPacked),
    dek,
  };
}

export async function unwrapDek(
  wrappedKeyHex: string,
  wrapSecret: Uint8Array,
  saltHex: string,
): Promise<Uint8Array> {
  const salt = fromHex(saltHex);
  const packed = fromHex(wrappedKeyHex);
  const wrapIv = packed.slice(0, 12);
  const wrapped = packed.slice(12);
  const wrapKeyRaw = await sha256(
    (() => {
      const buf = new Uint8Array(wrapSecret.length + salt.length);
      buf.set(wrapSecret, 0);
      buf.set(salt, wrapSecret.length);
      return buf;
    })(),
  );
  const wrapKey = await importAesKey(wrapKeyRaw);
  const dek = new Uint8Array(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: asBufferSource(wrapIv) },
      wrapKey,
      asBufferSource(wrapped),
    ),
  );
  return dek;
}

export async function decryptDocument(
  ciphertext: Uint8Array,
  dek: Uint8Array,
  ivHex: string,
): Promise<Uint8Array> {
  const key = await importAesKey(dek);
  const iv = fromHex(ivHex);
  return new Uint8Array(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: asBufferSource(iv) },
      key,
      asBufferSource(ciphertext),
    ),
  );
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function utf8ToBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

export type SealMode = 'rsa-oaep-sha256' | 'dev-inline';

export interface BrowserSealedPayload {
  sealedPayloadB64: string;
  alg: string;
}

/** Seal UTF-8 text for TEE analysis (never send plaintext to API). */
export async function sealTextForTeeBrowser(
  plaintextUtf8: string,
  seal: { mode: SealMode; publicKeySpkiB64?: string },
): Promise<BrowserSealedPayload> {
  const plaintext = utf8ToBytes(plaintextUtf8);
  if (plaintext.byteLength === 0) throw new Error('document text is empty');
  if (plaintext.byteLength > 48_000) throw new Error('document text exceeds 48KB seal limit (use TXT excerpt)');

  const dek = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await importAesKey(dek);
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext.slice().buffer as ArrayBuffer),
  );

  let wrappedDekB64: string;
  let alg: string;

  if (seal.mode === 'rsa-oaep-sha256') {
    if (!seal.publicKeySpkiB64) throw new Error('missing TEE seal public key');
    const spki = base64ToBytes(seal.publicKeySpkiB64);
    const pub = await crypto.subtle.importKey(
      'spki',
      spki.slice().buffer as ArrayBuffer,
      { name: 'RSA-OAEP', hash: 'SHA-256' },
      false,
      ['encrypt'],
    );
    const wrapped = new Uint8Array(
      await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, dek.slice().buffer as ArrayBuffer),
    );
    wrappedDekB64 = bytesToBase64(wrapped);
    alg = 'aes-256-gcm+rsa-oaep-sha256';
  } else {
    wrappedDekB64 = bytesToBase64(dek);
    alg = 'aes-256-gcm+inline-dek';
  }

  const payload = {
    v: 1,
    alg,
    ivHex: toHex(iv),
    ciphertextHex: toHex(encrypted),
    wrappedDekB64,
  };
  return {
    sealedPayloadB64: bytesToBase64(utf8ToBytes(JSON.stringify(payload))),
    alg,
  };
}

export { toHex, fromHex };
