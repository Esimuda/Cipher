'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import {
  base64ToBytes,
  bytesToBase64,
  decryptDocument,
  encryptDocument,
  sealTextForTeeBrowser,
  unwrapDek,
  type SealMode,
} from '@/lib/crypto-browser';
import { extractTextFromBytes } from '@/lib/extract-text';
import { useSession } from '@/lib/session';

interface DocumentRow {
  id: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  commitment: string;
  createdAt: string;
}

type Command = 'summarize' | 'ask' | 'actions' | 'compare';

const PREPARE_KEY = (jobId: string) => `cipher.prepared.${jobId}`;
const PREPARE_ERROR_KEY = (jobId: string) => `cipher.prepareError.${jobId}`;

const PROMPT_CHIPS = [
  { label: 'Summarize this', prompt: 'Summarize this document', command: 'summarize' as Command },
  { label: 'Analyze this', prompt: 'Analyze this document and explain what matters', command: 'ask' as Command },
  { label: 'Action items', prompt: 'List the action items', command: 'actions' as Command },
  { label: 'Compare files', prompt: 'Compare these documents', command: 'compare' as Command },
];

function mimeForFilename(name: string): DocumentRow['mimeType'] | null {
  const lower = name.toLowerCase();
  if (lower.endsWith('.txt')) return 'text/plain';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  return null;
}

function inferCommand(prompt: string, compareDocId: string): Command {
  const p = prompt.trim().toLowerCase();
  if (compareDocId) return 'compare';
  if (/^summarize\b/.test(p) || p === 'summarize this' || p === 'summarize this document') {
    return 'summarize';
  }
  if (/action items?/.test(p) || p === 'list the action items') return 'actions';
  if (/^compare\b/.test(p)) return 'compare';
  return 'ask';
}

export default function VaultPage() {
  const params = useParams<{ vaultId: string }>();
  const router = useRouter();
  const { user, wrapSecret, signIn, unlockVault, loading } = useSession();
  const [vaultName, setVaultName] = useState('Vault');
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [compareDocId, setCompareDocId] = useState<string>('');
  const [prompt, setPrompt] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const data = await apiFetch<{
      vault: { id: string; name: string };
      documents: DocumentRow[];
    }>(`/v1/vaults/${params.vaultId}`);
    setVaultName(data.vault.name);
    setDocuments(data.documents);
    if (!selectedDocId && data.documents[0]) setSelectedDocId(data.documents[0].id);
  }, [params.vaultId, selectedDocId]);

  useEffect(() => {
    if (!user) return;
    void refresh().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Failed to load vault');
    });
  }, [user, refresh]);

  async function loadSample() {
    const res = await fetch('/samples/sample-contract.txt');
    const text = await res.text();
    const file = new File([text], 'sample-contract.txt', { type: 'text/plain' });
    await uploadFile(file);
  }

  async function uploadFile(file: File) {
    if (!wrapSecret) {
      setError('Unlock the vault to encrypt uploads');
      return;
    }
    const mime = file.type || mimeForFilename(file.name);
    if (!mime) {
      setError('Only PDF, DOCX, and TXT are supported');
      return;
    }
    setBusy(true);
    setError(null);
    setStatus('Locking your file on this device…');
    try {
      const buffer = new Uint8Array(await file.arrayBuffer());
      const enc = await encryptDocument(buffer, wrapSecret);
      setStatus('Saving to your vault…');
      const uploaded = await apiFetch<{ document: DocumentRow }>(
        `/v1/vaults/${params.vaultId}/documents`,
        {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            mimeType: mime,
            ciphertextBase64: bytesToBase64(enc.ciphertext),
            commitment: enc.commitment,
            ivHex: enc.ivHex,
            saltHex: enc.saltHex,
            wrappedKeyHex: enc.wrappedKeyHex,
          }),
        },
      );
      setSelectedDocId(uploaded.document.id);
      setStatus('Saved to your vault');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  async function deleteDocument(doc: DocumentRow) {
    if (!window.confirm(`Delete “${doc.filename}”? This cannot be undone.`)) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/v1/vaults/${params.vaultId}/documents/${doc.id}`, { method: 'DELETE' });
      if (selectedDocId === doc.id) setSelectedDocId('');
      if (compareDocId === doc.id) setCompareDocId('');
      setStatus(`Deleted ${doc.filename}`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  }

  async function deleteVault() {
    if (
      !window.confirm(
        `Delete vault “${vaultName}” and all documents inside? This cannot be undone.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/v1/vaults/${params.vaultId}`, { method: 'DELETE' });
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete vault');
      setBusy(false);
    }
  }

  async function loadPlaintextForDoc(doc: DocumentRow): Promise<string> {
    if (!wrapSecret) throw new Error('Unlock the vault before analysis');
    const blob = await apiFetch<{
      ciphertextBase64: string;
      document: {
        ivHex: string;
        saltHex: string;
        wrappedKeyHex: string;
        mimeType: string;
        filename: string;
      };
    }>(`/v1/vaults/${params.vaultId}/documents/${doc.id}/ciphertext`);
    const ciphertext = base64ToBytes(blob.ciphertextBase64);
    const dek = await unwrapDek(blob.document.wrappedKeyHex, wrapSecret, blob.document.saltHex);
    const plainBytes = await decryptDocument(ciphertext, dek, blob.document.ivHex);
    return extractTextFromBytes(
      plainBytes,
      blob.document.mimeType || doc.mimeType,
      blob.document.filename || doc.filename,
    );
  }

  async function runAnalysis() {
    const doc = documents.find((d) => d.id === selectedDocId);
    if (!doc) {
      setError('Select a document first');
      return;
    }
    const trimmed = prompt.trim();
    if (!trimmed) {
      setError('Type what you want Cipher to do, or tap a short prompt');
      return;
    }

    const command = inferCommand(trimmed, compareDocId);
    if (command === 'compare') {
      const docB = documents.find((d) => d.id === compareDocId);
      if (!docB) {
        setError('Pick a second document to compare');
        return;
      }
    }

    setBusy(true);
    setError(null);
    setStatus('Preparing your private AI request…');
    try {
      const sealInfo = await apiFetch<{
        mode: SealMode;
        publicKeySpkiB64?: string;
        warning?: string;
      }>('/v1/fcc/seal-info');

      const text = await loadPlaintextForDoc(doc);
      const sealed = await sealTextForTeeBrowser(text, {
        mode: sealInfo.mode,
        publicKeySpkiB64: sealInfo.publicKeySpkiB64,
      });

      let sealedB: string | undefined;
      if (command === 'compare') {
        const docB = documents.find((d) => d.id === compareDocId)!;
        const textB = await loadPlaintextForDoc(docB);
        sealedB = (
          await sealTextForTeeBrowser(textB, {
            mode: sealInfo.mode,
            publicKeySpkiB64: sealInfo.publicKeySpkiB64,
          })
        ).sealedPayloadB64;
      }

      setStatus('Creating your request…');
      const created = await apiFetch<{
        job: { id: string };
        prepared: unknown;
        prepareError: string | null;
      }>('/v1/jobs', {
        method: 'POST',
        headers: {
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({
          documentId: doc.id,
          documentIdB: command === 'compare' ? compareDocId : undefined,
          command,
          sealedPayloadB64: sealed.sealedPayloadB64,
          sealedPayloadB64B: sealedB,
          question: command === 'ask' ? trimmed : undefined,
          maxWords: 100,
        }),
      });

      if (created.prepared) {
        window.sessionStorage.setItem(PREPARE_KEY(created.job.id), JSON.stringify(created.prepared));
        window.sessionStorage.removeItem(PREPARE_ERROR_KEY(created.job.id));
      } else {
        window.sessionStorage.removeItem(PREPARE_KEY(created.job.id));
        window.sessionStorage.setItem(
          PREPARE_ERROR_KEY(created.job.id),
          created.prepareError ??
            'Flare payment is not configured yet (missing InstructionSender).',
        );
      }
      setStatus(
        created.prepared
          ? 'Next: confirm payment with your wallet'
          : 'Request created — payment setup needed on the next screen',
      );
      router.push(`/results/${created.job.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <main style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1.5rem' }} className="stack">
        <p className="muted">Sign in to open this vault.</p>
        <button type="button" className="btn btn-primary" disabled={loading} onClick={() => void signIn()}>
          Sign in
        </button>
      </main>
    );
  }

  if (!wrapSecret) {
    return (
      <main style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1.5rem' }} className="stack">
        <h1 style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.04em' }}>{vaultName}</h1>
        <p className="muted">
          Unlock this browser with one wallet approval so Cipher can open your vault and answer questions on your
          documents.
        </p>
        <button type="button" className="btn btn-primary" disabled={loading} onClick={() => void unlockVault()}>
          Unlock
        </button>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '2rem 1.5rem 4rem' }} className="stack">
      <div>
        <Link href="/dashboard" className="muted" style={{ fontSize: '0.9rem' }}>
          ← My files
        </Link>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '1rem',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.04em', margin: '0.4rem 0' }}>
              {vaultName}
            </h1>
            <p className="muted" style={{ margin: 0 }}>
              Add documents, type what you want, then pay with your Flare wallet for each answer.
            </p>
          </div>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void deleteVault()}>
            Delete vault
          </button>
        </div>
      </div>

      <section className="panel stack">
        <h2>1. Add a document</h2>
        <p className="muted" style={{ margin: 0 }}>
          Upload a PDF, Word file, or text file. Cipher locks it on your device before saving.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <label className="btn btn-ghost" style={{ cursor: 'pointer' }}>
            Choose file
            <input
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadFile(file);
              }}
            />
          </label>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void loadSample()}>
            Use sample contract
          </button>
        </div>
        {status ? <p className="badge badge-ok">{status}</p> : null}
      </section>

      <section className="panel">
        <h2>Your documents</h2>
        {documents.length === 0 ? (
          <p className="muted">Nothing here yet — add a file above.</p>
        ) : (
          <div className="table-list">
            {documents.map((doc) => (
              <div key={doc.id} className="table-row">
                <div>
                  <strong>{doc.filename}</strong>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    Protected · {(doc.byteSize / 1024).toFixed(1)} KB
                    {selectedDocId === doc.id ? ' · Selected' : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setSelectedDocId(doc.id)}>
                    {selectedDocId === doc.id ? 'Selected' : 'Select'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={busy}
                    onClick={() => void deleteDocument(doc)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel stack">
        <h2>2. Ask Cipher</h2>
        <p className="muted" style={{ margin: 0 }}>
          Type anything you want — summarize, dig into a clause, list risks. Short prompts below are optional
          starters.
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {PROMPT_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => {
                setPrompt(chip.prompt);
                if (chip.command !== 'compare') setCompareDocId('');
              }}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <div className="field">
          <label htmlFor="prompt">What should Cipher do?</label>
          <textarea
            id="prompt"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Summarize this · What are the termination risks? · List action items"
            style={{ resize: 'vertical', minHeight: '4.5rem' }}
          />
        </div>
        {(inferCommand(prompt, compareDocId) === 'compare' || /compare/i.test(prompt)) && (
          <div className="field">
            <label htmlFor="compareDoc">Second document</label>
            <select id="compareDoc" value={compareDocId} onChange={(e) => setCompareDocId(e.target.value)}>
              <option value="">Select…</option>
              {documents
                .filter((d) => d.id !== selectedDocId)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.filename}
                  </option>
                ))}
            </select>
          </div>
        )}
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !selectedDocId || !prompt.trim()}
          onClick={() => void runAnalysis()}
        >
          Continue — pay &amp; get answer
        </button>
      </section>

      {error ? <p className="error-text">{error}</p> : null}
    </main>
  );
}
