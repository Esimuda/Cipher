/**
 * Generate Cipher TEE seal keys into .data/tee-seal/ (gitignored).
 * Usage: node scripts/generate-tee-seal-keys.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateTeeSealKeypair } from '../packages/crypto/src/tee-seal.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, '.data', 'tee-seal');
mkdirSync(outDir, { recursive: true });

const keys = generateTeeSealKeypair();
writeFileSync(join(outDir, 'private.pem'), keys.privateKeyPem, { mode: 0o600 });
writeFileSync(join(outDir, 'public.spki.b64'), keys.publicKeySpkiB64 + '\n', { mode: 0o644 });
writeFileSync(
  join(outDir, 'env.snippet'),
  [
    '# Paste into API .env (public) and TEE extension env (private)',
    `FCC_SEAL_PUBLIC_KEY_SPKI_B64=${keys.publicKeySpkiB64}`,
    '# CIPHER_TEE_SEAL_PRIVATE_KEY_PEM=<<contents of private.pem>>',
    '',
  ].join('\n'),
  { mode: 0o600 },
);

console.log(`Wrote seal keys to ${outDir}`);
console.log('Set FCC_SEAL_PUBLIC_KEY_SPKI_B64 from public.spki.b64');
console.log('Set CIPHER_TEE_SEAL_PRIVATE_KEY_PEM from private.pem (TEE only)');
