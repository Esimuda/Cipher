/**
 * TEE seal unseal — mirrors packages/crypto tee-seal (ADR 0011).
 * Runs only inside the extension; never on the Cipher API.
 */

import { createDecipheriv, privateDecrypt, constants } from "node:crypto";

export const ALG_RSA = "aes-256-gcm+rsa-oaep-sha256";
export const ALG_INLINE = "aes-256-gcm+inline-dek";

export interface SealedPayloadV1 {
  v: 1;
  alg: typeof ALG_RSA | typeof ALG_INLINE;
  ivHex: string;
  ciphertextHex: string;
  wrappedDekB64: string;
}

function fromHex(hex: string): Buffer {
  const normalized = hex.startsWith("0x") ? hex.slice(2) : hex;
  return Buffer.from(normalized, "hex");
}

function aesGcmDecrypt(ciphertext: Buffer, key: Buffer, iv: Buffer): Buffer {
  if (ciphertext.length < 17) throw new Error("ciphertext too short");
  const tag = ciphertext.subarray(ciphertext.length - 16);
  const body = ciphertext.subarray(0, ciphertext.length - 16);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]);
}

export function decodeSealedPayloadB64(sealedPayloadB64: string): SealedPayloadV1 {
  const parsed = JSON.parse(Buffer.from(sealedPayloadB64, "base64").toString("utf8")) as Record<
    string,
    unknown
  >;
  if (parsed.v !== 1) throw new Error("unsupported sealed payload version");
  if (parsed.alg !== ALG_RSA && parsed.alg !== ALG_INLINE) {
    throw new Error(`unsupported seal alg: ${String(parsed.alg)}`);
  }
  return {
    v: 1,
    alg: parsed.alg,
    ivHex: String(parsed.ivHex),
    ciphertextHex: String(parsed.ciphertextHex),
    wrappedDekB64: String(parsed.wrappedDekB64),
  };
}

export function unsealText(sealedPayloadB64: string): string {
  const payload = decodeSealedPayloadB64(sealedPayloadB64);
  let dek: Buffer;

  if (payload.alg === ALG_INLINE) {
    const allow =
      process.env.CIPHER_TEE_DEV_UNSEAL === "1" || process.env.CIPHER_TEE_DEV_UNSEAL === "true";
    if (!allow) {
      throw new Error("inline-dek seal rejected (CIPHER_TEE_DEV_UNSEAL is not enabled)");
    }
    dek = Buffer.from(payload.wrappedDekB64, "base64");
  } else {
    let pem = process.env.CIPHER_TEE_SEAL_PRIVATE_KEY_PEM ?? "";
    pem = pem.replace(/\\n/g, "\n");
    if (!pem.includes("PRIVATE KEY")) {
      throw new Error("CIPHER_TEE_SEAL_PRIVATE_KEY_PEM is required to unseal");
    }
    dek = privateDecrypt(
      {
        key: pem,
        padding: constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: "sha256",
      },
      Buffer.from(payload.wrappedDekB64, "base64"),
    );
  }

  if (dek.length !== 32) throw new Error("unwrapped DEK has invalid length");
  const plain = aesGcmDecrypt(fromHex(payload.ciphertextHex), dek, fromHex(payload.ivHex));
  return plain.toString("utf8");
}
