import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AuthLockout } from './auth-lockout.js';

describe('AuthLockout', () => {
  it('locks after threshold failures within window', () => {
    const lockout = new AuthLockout({
      threshold: 3,
      windowMs: 60_000,
      lockoutMs: 120_000,
    });
    const address = '0xabc';
    assert.equal(lockout.isLocked(address).locked, false);
    assert.equal(lockout.recordFailure(address).locked, false);
    assert.equal(lockout.recordFailure(address).locked, false);
    const third = lockout.recordFailure(address);
    assert.equal(third.locked, true);
    assert.ok((third.retryAfterSec ?? 0) > 0);
    assert.equal(lockout.isLocked(address).locked, true);
  });

  it('clears on success', () => {
    const lockout = new AuthLockout({
      threshold: 2,
      windowMs: 60_000,
      lockoutMs: 120_000,
    });
    lockout.recordFailure('0x1');
    lockout.recordSuccess('0x1');
    assert.equal(lockout.isLocked('0x1').locked, false);
  });
});
