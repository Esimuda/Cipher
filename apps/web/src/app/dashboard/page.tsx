'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useSession } from '@/lib/session';

interface VaultRow {
  id: string;
  name: string;
  documentCount?: number;
  createdAt: string;
}

interface JobRow {
  id: string;
  command: string;
  status: string;
  instructionId: string | null;
  createdAt: string;
}

const COMMAND_LABEL: Record<string, string> = {
  summarize: 'Summary',
  ask: 'Question',
  actions: 'Action items',
  compare: 'Compare',
};

export default function DashboardPage() {
  const { user, wrapSecret, signIn, unlockVault, loading, error } = useSession();
  const [vaults, setVaults] = useState<VaultRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [vaultName, setVaultName] = useState('My documents');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) return;
    const [v, j] = await Promise.all([
      apiFetch<{ vaults: VaultRow[] }>('/v1/vaults'),
      apiFetch<{ jobs: JobRow[] }>('/v1/jobs'),
    ]);
    setVaults(v.vaults);
    setJobs(j.jobs);
  }, [user]);

  useEffect(() => {
    void refresh().catch((err: unknown) => {
      setLocalError(err instanceof Error ? err.message : 'Failed to load dashboard');
    });
  }, [refresh]);

  async function createVault() {
    setBusy(true);
    setLocalError(null);
    try {
      await apiFetch('/v1/vaults', {
        method: 'POST',
        body: JSON.stringify({ name: vaultName }),
      });
      await refresh();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not create vault');
    } finally {
      setBusy(false);
    }
  }

  async function deleteVault(vaultId: string, name: string) {
    if (!window.confirm(`Delete vault “${name}” and all documents inside?`)) return;
    setBusy(true);
    setLocalError(null);
    try {
      await apiFetch(`/v1/vaults/${vaultId}`, { method: 'DELETE' });
      await refresh();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not delete vault');
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <main style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1.5rem 4rem' }} className="stack">
        <h1 style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.04em' }}>My files</h1>
        <p className="muted">
          Connect your wallet, then sign in. That unlocks your private vaults and lets you pay for each AI request on
          Flare.
        </p>
        <button type="button" className="btn btn-primary" disabled={loading} onClick={() => void signIn()}>
          Sign in with wallet
        </button>
        {error ? <p className="error-text">{error}</p> : null}
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '2rem 1.5rem 4rem' }} className="stack">
      <div>
        <h1 style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.04em', marginBottom: 0 }}>My files</h1>
        <p className="muted">Private folders for sensitive documents. Ask Cipher when you need answers.</p>
      </div>

      {!wrapSecret ? (
        <section className="panel stack">
          <h2>One more step</h2>
          <p className="muted" style={{ margin: 0 }}>
            Unlock this browser so Cipher can open your vault safely. You’ll approve one wallet signature — then you
            can upload and ask questions.
          </p>
          <button type="button" className="btn btn-primary" disabled={loading} onClick={() => void unlockVault()}>
            Unlock
          </button>
        </section>
      ) : null}

      <section className="panel stack">
        <h2>Create a vault</h2>
        <p className="muted" style={{ margin: 0 }}>
          A vault is like a private folder. Give it a name, then add documents.
        </p>
        <div className="field">
          <label htmlFor="vaultName">Name</label>
          <input id="vaultName" value={vaultName} onChange={(e) => setVaultName(e.target.value)} />
        </div>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void createVault()}>
          Create vault
        </button>
      </section>

      <section className="panel">
        <h2>Your vaults</h2>
        {vaults.length === 0 ? (
          <p className="muted">No vaults yet — create one to start.</p>
        ) : (
          <div className="table-list">
            {vaults.map((vault) => (
              <div key={vault.id} className="table-row">
                <div>
                  <strong>{vault.name}</strong>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    {vault.documentCount ?? 0} documents
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <Link className="btn btn-ghost" href={`/vault/${vault.id}`}>
                    Open
                  </Link>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={busy}
                    onClick={() => void deleteVault(vault.id, vault.name)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Recent answers</h2>
        {jobs.length === 0 ? (
          <p className="muted">Ask Cipher inside a vault — summaries and answers will show up here.</p>
        ) : (
          <div className="table-list">
            {jobs.map((job) => (
              <div key={job.id} className="table-row">
                <div>
                  <strong>{COMMAND_LABEL[job.command] ?? job.command}</strong>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    {job.status === 'succeeded'
                      ? 'Ready'
                      : job.status === 'awaiting_tee' || job.status === 'prepared'
                        ? 'Waiting for payment / answer'
                        : job.status}
                  </div>
                </div>
                <Link className="btn btn-ghost" href={`/results/${job.id}`}>
                  View
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {localError ? <p className="error-text">{localError}</p> : null}
    </main>
  );
}
