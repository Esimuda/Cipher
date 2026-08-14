'use client';

import { useCallback, useEffect, useState } from 'react';
import { FccMaturityBanner } from '@/components/fcc-maturity-banner';
import { API_URL } from '@/lib/config';

interface HealthBody {
  status: string;
  service?: string;
}

interface ReadyBody {
  status: string;
  database?: string;
}

interface OpsStatus {
  health: string;
  ready: string;
  database: string;
  webOrigin: string;
  quotas: {
    maxVaultsPerUser: number;
    maxDocumentsPerVault: number;
    maxDocumentBytes: number;
    jobsMaxPerDay: number;
  };
  fcc: {
    network: string;
    chainId: number;
    configured: boolean;
    sealMode: string;
    teeCodeHash?: string | null;
    maturity?: { network: string; productionMainnet: boolean; disclaimer: string };
    instructionSender: string | null;
    extensionId: string | null;
    proxyUrl: string | null;
    proxy: {
      configured: boolean;
      reachable: boolean;
      error?: string;
    };
  };
  trust: {
    plaintextToApi: boolean;
    demoLocalAnalysis: boolean;
    adr: string[];
  };
}

interface OpsMetrics {
  uptimeSec: number;
  http: { requestsTotal: number; byStatus: Record<string, number>; rateLimited: number };
  auth: { failures: number; lockouts: number };
  jobs: {
    created: number;
    idempotentHits: number;
    syncSuccess: number;
    syncPending: number;
    syncFailed: number;
  };
  jobsByStatus: Record<string, number>;
  limits: {
    rateLimitMax: number;
    rateLimitWindowMs: number;
    authRateLimitMax: number;
    bodyLimitBytes: number;
  };
}

type Probe = { ok: boolean; status: number; body: unknown; error?: string };

async function probe(path: string): Promise<Probe> {
  try {
    const res = await fetch(`${API_URL}${path}`, { cache: 'no-store' });
    const text = await res.text();
    const body = text ? (JSON.parse(text) as unknown) : null;
    return { ok: res.ok, status: res.status, body };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      body: null,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function Badge({ ok, label }: { ok: boolean; label: string }) {
  return <span className={ok ? 'badge badge-ok' : 'badge'}>{label}</span>;
}

export default function StatusPage() {
  const [health, setHealth] = useState<Probe | null>(null);
  const [ready, setReady] = useState<Probe | null>(null);
  const [fcc, setFcc] = useState<Probe | null>(null);
  const [ops, setOps] = useState<Probe | null>(null);
  const [metricsProbe, setMetricsProbe] = useState<Probe | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [h, r, f, o, m] = await Promise.all([
      probe('/health'),
      probe('/ready'),
      probe('/v1/fcc/status'),
      probe('/v1/ops/status'),
      probe('/v1/ops/metrics'),
    ]);
    setHealth(h);
    setReady(r);
    setFcc(f);
    setOps(o);
    setMetricsProbe(m);
    setUpdatedAt(new Date().toISOString());
  }, []);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => void refresh(), 15_000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const opsBody = ops?.body as OpsStatus | null;
  const metricsBody = metricsProbe?.body as OpsMetrics | null;

  return (
    <main style={{ maxWidth: 880, margin: '0 auto', padding: '2rem 1.5rem 4rem' }} className="stack">
      <div>
        <h1 style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.04em', marginBottom: 0 }}>Status</h1>
        <p className="muted">
          Operator view of Cipher API health, database readiness, FCC configuration, and process metrics. No document
          content is fetched here.
        </p>
        <p className="muted" style={{ fontSize: '0.85rem' }}>
          API: <code>{API_URL}</code>
          {updatedAt ? ` · updated ${updatedAt}` : null}
        </p>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>

      {opsBody ? (
        <FccMaturityBanner network={opsBody.fcc.network} teeCodeHash={opsBody.fcc.teeCodeHash} />
      ) : null}

      <section className="panel stack">
        <h2>Probes</h2>
        <div className="table-list">
          <div className="table-row">
            <div>
              <strong>GET /health</strong>
              <div className="muted" style={{ fontSize: '0.85rem' }}>
                {(health?.body as HealthBody | null)?.status ?? health?.error ?? '…'}
              </div>
            </div>
            <Badge ok={Boolean(health?.ok)} label={health?.ok ? 'UP' : 'DOWN'} />
          </div>
          <div className="table-row">
            <div>
              <strong>GET /ready</strong>
              <div className="muted" style={{ fontSize: '0.85rem' }}>
                {(ready?.body as ReadyBody | null)?.status ?? ready?.error ?? '…'}
                {(ready?.body as ReadyBody | null)?.database
                  ? ` · db ${(ready?.body as ReadyBody).database}`
                  : ''}
              </div>
            </div>
            <Badge ok={Boolean(ready?.ok)} label={ready?.ok ? 'READY' : 'NOT READY'} />
          </div>
          <div className="table-row">
            <div>
              <strong>GET /v1/fcc/status</strong>
              <div className="muted" style={{ fontSize: '0.85rem' }}>
                {fcc?.error ? fcc.error : fcc?.ok ? 'reachable' : `HTTP ${fcc?.status ?? '…'}`}
              </div>
            </div>
            <Badge ok={Boolean(fcc?.ok)} label={fcc?.ok ? 'OK' : 'CHECK'} />
          </div>
          <div className="table-row">
            <div>
              <strong>GET /v1/ops/metrics</strong>
              <div className="muted" style={{ fontSize: '0.85rem' }}>
                Counts only (ADR 0014)
              </div>
            </div>
            <Badge ok={Boolean(metricsProbe?.ok)} label={metricsProbe?.ok ? 'OK' : 'DOWN'} />
          </div>
        </div>
      </section>

      {metricsBody ? (
        <section className="panel stack">
          <h2>Metrics</h2>
          <p className="muted" style={{ margin: 0 }}>
            Uptime {metricsBody.uptimeSec}s · HTTP {metricsBody.http.requestsTotal} · rate-limited{' '}
            {metricsBody.http.rateLimited} · auth fails {metricsBody.auth.failures} · lockouts{' '}
            {metricsBody.auth.lockouts}
          </p>
          <p className="muted" style={{ margin: 0 }}>
            Jobs created {metricsBody.jobs.created} · idempotent hits {metricsBody.jobs.idempotentHits} · sync
            ok/pending/fail {metricsBody.jobs.syncSuccess}/{metricsBody.jobs.syncPending}/
            {metricsBody.jobs.syncFailed}
          </p>
          <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
            DB job statuses: {JSON.stringify(metricsBody.jobsByStatus)} · limits {metricsBody.limits.rateLimitMax}/
            {metricsBody.limits.rateLimitWindowMs}ms · auth {metricsBody.limits.authRateLimitMax} · body{' '}
            {metricsBody.limits.bodyLimitBytes}B
          </p>
        </section>
      ) : null}

      {opsBody ? (
        <section className="panel stack">
          <h2>FCC & trust</h2>
          <p style={{ margin: 0 }}>
            Network <strong>{opsBody.fcc.network}</strong> (chain {opsBody.fcc.chainId}) · seal{' '}
            <code>{opsBody.fcc.sealMode}</code>
          </p>
          <p className="muted" style={{ margin: 0 }}>
            Extension configured: {opsBody.fcc.configured ? 'yes' : 'no'} · proxy reachable:{' '}
            {opsBody.fcc.proxy.reachable ? 'yes' : 'no'}
            {opsBody.fcc.proxy.error ? ` · ${opsBody.fcc.proxy.error}` : ''}
          </p>
          <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
            Plaintext to API: {opsBody.trust.plaintextToApi ? 'YES (bad)' : 'no'} · demo banner:{' '}
            {opsBody.trust.demoLocalAnalysis ? 'on' : 'off'} · ADRs {opsBody.trust.adr.join(', ')}
          </p>
        </section>
      ) : null}

      {opsBody ? (
        <section className="panel stack">
          <h2>Soft quotas</h2>
          <p className="muted" style={{ margin: 0 }}>
            {opsBody.quotas.maxVaultsPerUser} vaults/user · {opsBody.quotas.maxDocumentsPerVault} docs/vault ·{' '}
            {opsBody.quotas.maxDocumentBytes} max ciphertext bytes · {opsBody.quotas.jobsMaxPerDay} jobs/UTC day
          </p>
        </section>
      ) : null}
    </main>
  );
}
