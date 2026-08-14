import type { ApiEnv } from './env.js';

/** Resolve CORS allowlist — never reflect arbitrary Origin (ADR 0013). */
export function resolveCorsOrigin(env: ApiEnv): string | string[] {
  const raw = env.CORS_ORIGINS?.trim();
  if (raw) {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 1) return parts[0]!;
    if (parts.length > 1) return parts;
  }
  return env.CIPHER_WEB_URL;
}
