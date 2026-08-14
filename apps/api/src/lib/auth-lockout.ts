/** In-memory auth verify lockout (single-node; ADR 0014). */

export interface AuthLockoutConfig {
  threshold: number;
  windowMs: number;
  lockoutMs: number;
}

interface Bucket {
  fails: number[];
  lockedUntil: number;
}

export class AuthLockout {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly config: AuthLockoutConfig) {}

  private key(address: string): string {
    return address.toLowerCase();
  }

  private prune(bucket: Bucket, now: number): void {
    const cutoff = now - this.config.windowMs;
    bucket.fails = bucket.fails.filter((t) => t >= cutoff);
  }

  isLocked(address: string): { locked: boolean; retryAfterSec?: number } {
    const now = Date.now();
    const bucket = this.buckets.get(this.key(address));
    if (!bucket) return { locked: false };
    if (bucket.lockedUntil > now) {
      return { locked: true, retryAfterSec: Math.ceil((bucket.lockedUntil - now) / 1000) };
    }
    return { locked: false };
  }

  recordFailure(address: string): { locked: boolean; retryAfterSec?: number } {
    const now = Date.now();
    const k = this.key(address);
    const bucket = this.buckets.get(k) ?? { fails: [], lockedUntil: 0 };
    this.prune(bucket, now);
    bucket.fails.push(now);
    if (bucket.fails.length >= this.config.threshold) {
      bucket.lockedUntil = now + this.config.lockoutMs;
      bucket.fails = [];
    }
    this.buckets.set(k, bucket);
    if (bucket.lockedUntil > now) {
      return { locked: true, retryAfterSec: Math.ceil((bucket.lockedUntil - now) / 1000) };
    }
    return { locked: false };
  }

  recordSuccess(address: string): void {
    this.buckets.delete(this.key(address));
  }
}
