import assert from 'node:assert/strict';
import { test } from 'node:test';
import { err, ok } from './index.js';

test('ok creates a success result', () => {
  const result = ok(42);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value, 42);
  }
});

test('err creates a failure result', () => {
  const result = err(new Error('fail'));
  assert.equal(result.ok, false);
});
