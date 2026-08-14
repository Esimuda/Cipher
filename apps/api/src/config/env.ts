import { z } from 'zod';

const DEMO_SESSION_SECRET = 'cipher-dev-session-secret-change-me';

const optionalAddress = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? undefined : value),
  z
    .string()
    .regex(/^0x[a-fA-F0-9]{40}$/, 'must be a 20-byte hex address')
    .optional(),
);

const optionalUrl = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? undefined : value),
  z.string().url().optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CIPHER_API_PORT: z.coerce.number().int().positive().default(3001),
  /** Browser origin allowed for CORS when CORS_ORIGINS unset (ADR 0013). */
  CIPHER_WEB_URL: z.string().url().default('http://localhost:3000'),
  /** Comma-separated CORS allowlist. Overrides CIPHER_WEB_URL when set. */
  CORS_ORIGINS: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.string().min(1).optional(),
  ),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  DATABASE_URL: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.string().min(1).optional(),
  ),
  REDIS_URL: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.string().min(1).optional(),
  ),
  FLARE_NETWORK: z.enum(['coston2', 'flare', 'songbird', 'coston']).default('coston2'),
  FLARE_RPC_URL: z.string().url().default('https://coston2-api.flare.network/ext/C/rpc'),
  FLARE_CHAIN_ID: z.coerce.number().int().positive().default(114),
  FCC_EXTENSION_ID: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.string().min(1).optional(),
  ),
  FCC_INSTRUCTION_SENDER: optionalAddress,
  FCC_EXT_PROXY_URL: optionalUrl,
  AUTH_SESSION_SECRET: z
    .string()
    .min(16)
    .default(DEMO_SESSION_SECRET),
  BLOB_STORAGE_DIR: z.string().min(1).default('.data/blobs'),
  BLOB_STORAGE_BUCKET: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.string().min(1).optional(),
  ),
  BLOB_STORAGE_ENDPOINT: optionalUrl,
  BLOB_STORAGE_REGION: z.string().default('auto'),
  BLOB_STORAGE_ACCESS_KEY: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.string().min(1).optional(),
  ),
  BLOB_STORAGE_SECRET_KEY: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.string().min(1).optional(),
  ),
  BLOB_STORAGE_FORCE_PATH_STYLE: z
    .preprocess((value) => {
      if (value === undefined || value === null || value === '') return undefined;
      if (value === '1' || value === 'true') return true;
      if (value === '0' || value === 'false') return false;
      return value;
    }, z.boolean().optional())
    .default(true),
  BLOB_STORAGE_PREFIX: z.string().default('cipher'),
  VAULT_MAX_VAULTS_PER_USER: z.coerce.number().int().positive().default(10),
  VAULT_MAX_DOCUMENTS_PER_VAULT: z.coerce.number().int().positive().default(50),
  VAULT_MAX_DOCUMENT_BYTES: z.coerce.number().int().positive().default(5_242_880),
  JOBS_MAX_PER_DAY: z.coerce.number().int().positive().default(100),
  /** Max JSON/body bytes (ciphertext uploads). */
  BODY_LIMIT_BYTES: z.coerce.number().int().positive().default(10_485_760),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  AUTH_LOCKOUT_THRESHOLD: z.coerce.number().int().positive().default(8),
  AUTH_LOCKOUT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60_000),
  AUTH_LOCKOUT_MS: z.coerce.number().int().positive().default(15 * 60_000),
  /** Optional TEE code-hash / build digest shown as attestation evidence in UI. */
  FCC_TEE_CODE_HASH: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.string().min(8).optional(),
  ),
  AI_PROVIDER: z.string().default('openai'),
  AI_API_KEY: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.string().min(1).optional(),
  ),
  AI_MODEL: z.string().default('gpt-4o-mini'),
  AI_BASE_URL: optionalUrl,
  /** SPKI DER public key (base64) for browser RSA-OAEP seal of analysis payloads (ADR 0011). */
  FCC_SEAL_PUBLIC_KEY_SPKI_B64: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.string().min(32).optional(),
  ),
  /** Allow browser/TEE inline-dek seal for local development only. */
  ALLOW_DEV_INLINE_SEAL: z
    .preprocess((value) => {
      if (value === undefined || value === null || value === '') return undefined;
      if (value === '1' || value === 'true') return true;
      if (value === '0' || value === 'false') return false;
      return value;
    }, z.boolean().optional())
    .default(false),
  /** When true, UI shows a demo-mode banner. Does NOT re-enable plaintext-to-API preview (ADR 0010). */
  DEMO_LOCAL_ANALYSIS: z
    .preprocess((value) => {
      if (value === undefined || value === null || value === '') return undefined;
      if (value === '1' || value === 'true') return true;
      if (value === '0' || value === 'false') return false;
      return value;
    }, z.boolean().optional())
    .default(false),
});

export type ApiEnv = z.infer<typeof envSchema>;

export const DEMO_AUTH_SESSION_SECRET = DEMO_SESSION_SECRET;

/** Validates process environment for the API process. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): ApiEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid API environment:\n${details.join('\n')}`);
  }
  const env = parsed.data;
  if (env.NODE_ENV === 'production') {
    const provided = source.AUTH_SESSION_SECRET?.trim();
    if (!provided || provided === DEMO_SESSION_SECRET) {
      throw new Error(
        'Invalid API environment:\nAUTH_SESSION_SECRET: must be set to a unique value in production (not the demo default)',
      );
    }
  }
  return env;
}
