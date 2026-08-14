/** Process-local metrics — counts only, never document content (ADR 0014). */

export class MetricsRegistry {
  private readonly startedAt = Date.now();
  private requestsTotal = 0;
  private requestsByStatus = new Map<number, number>();
  private authFailures = 0;
  private authLockouts = 0;
  private rateLimited = 0;
  private jobsCreated = 0;
  private jobsIdempotentHits = 0;
  private syncSuccess = 0;
  private syncPending = 0;
  private syncFailed = 0;

  recordRequest(statusCode: number): void {
    this.requestsTotal += 1;
    this.requestsByStatus.set(statusCode, (this.requestsByStatus.get(statusCode) ?? 0) + 1);
  }

  recordAuthFailure(): void {
    this.authFailures += 1;
  }

  recordAuthLockout(): void {
    this.authLockouts += 1;
  }

  recordRateLimited(): void {
    this.rateLimited += 1;
  }

  recordJobCreated(idempotent: boolean): void {
    if (idempotent) this.jobsIdempotentHits += 1;
    else this.jobsCreated += 1;
  }

  recordSync(kind: 'success' | 'pending' | 'failed'): void {
    if (kind === 'success') this.syncSuccess += 1;
    else if (kind === 'pending') this.syncPending += 1;
    else this.syncFailed += 1;
  }

  snapshot(): Record<string, unknown> {
    const byStatus: Record<string, number> = {};
    for (const [code, count] of this.requestsByStatus) {
      byStatus[String(code)] = count;
    }
    return {
      uptimeSec: Math.floor((Date.now() - this.startedAt) / 1000),
      http: {
        requestsTotal: this.requestsTotal,
        byStatus,
        rateLimited: this.rateLimited,
      },
      auth: {
        failures: this.authFailures,
        lockouts: this.authLockouts,
      },
      jobs: {
        created: this.jobsCreated,
        idempotentHits: this.jobsIdempotentHits,
        syncSuccess: this.syncSuccess,
        syncPending: this.syncPending,
        syncFailed: this.syncFailed,
      },
      note: 'Counts only — no sealed payloads, ciphertext, or plaintext.',
    };
  }
}

export const metrics = new MetricsRegistry();
