import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadEnv, DEMO_AUTH_SESSION_SECRET } from './env.js';
import { resolveCorsOrigin } from './cors.js';

test('loadEnv applies defaults', () => {
  const env = loadEnv({});
  assert.equal(env.CIPHER_API_PORT, 3001);
  assert.equal(env.LOG_LEVEL, 'info');
  assert.equal(env.DEMO_LOCAL_ANALYSIS, false);
  assert.equal(env.CIPHER_WEB_URL, 'http://localhost:3000');
});

test('loadEnv accepts DEMO_LOCAL_ANALYSIS=true', () => {
  const env = loadEnv({ DEMO_LOCAL_ANALYSIS: 'true' });
  assert.equal(env.DEMO_LOCAL_ANALYSIS, true);
});

test('resolveCorsOrigin uses CIPHER_WEB_URL by default', () => {
  const env = loadEnv({ CIPHER_WEB_URL: 'https://cipher.example' });
  assert.equal(resolveCorsOrigin(env), 'https://cipher.example');
});

test('resolveCorsOrigin parses CORS_ORIGINS list', () => {
  const env = loadEnv({
    CIPHER_WEB_URL: 'https://cipher.example',
    CORS_ORIGINS: 'https://a.example, https://b.example',
  });
  assert.deepEqual(resolveCorsOrigin(env), ['https://a.example', 'https://b.example']);
});

test('production rejects demo AUTH_SESSION_SECRET', () => {
  assert.throws(
    () =>
      loadEnv({
        NODE_ENV: 'production',
        AUTH_SESSION_SECRET: DEMO_AUTH_SESSION_SECRET,
      }),
    /AUTH_SESSION_SECRET/,
  );
});

test('production accepts strong AUTH_SESSION_SECRET', () => {
  const env = loadEnv({
    NODE_ENV: 'production',
    AUTH_SESSION_SECRET: 'production-grade-session-secret-32b',
  });
  assert.equal(env.AUTH_SESSION_SECRET, 'production-grade-session-secret-32b');
});
