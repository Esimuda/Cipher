import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runCli } from './run.js';

test('runCli help does not throw', () => {
  assert.doesNotThrow(() => runCli(['help']));
});
