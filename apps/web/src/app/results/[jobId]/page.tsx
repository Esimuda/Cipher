'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { decodeEventLog, formatEther } from 'viem';
import { useAccount, usePublicClient, useSwitchChain, useWriteContract } from 'wagmi';
import { apiFetch } from '@/lib/api';
import { CHAIN_ID } from '@/lib/config';
import { useSession } from '@/lib/session';

interface PreparedTx {
  to: `0x${string}`;
  method: string;
  messageHex: `0x${string}`;
  valueWeiHint: string;
  abi: readonly unknown[];
  chainId: number;
}

interface JobView {
  job: {
    id: string;
    command: string;
    status: string;
    inputCommitment: string | null;
    outputCommitment: string | null;
    instructionId: string | null;
    createdAt: string;
    errorMessage?: string | null;
  };
  result: {
    result?: string;
    actionItems?: string[];
    mode?: string;
    provider?: string;
    model?: string;
    confidential?: boolean;
    attestation?: { kind?: string; note?: string };
    source?: string;
  } | null;
  attestation: {
    instructionId: string | null;
    inputCommitment: string | null;
    outputCommitment: string | null;
    fccResult: unknown;
    flare: { path: string; docs: string };
  };
  trust?: {
    teeCodeHash?: string | null;
    fccMaturity?: { network: string; productionMainnet: boolean; disclaimer: string };
  };
}

const PREPARE_KEY = (jobId: string) => `cipher.prepared.${jobId}`;
const PREPARE_ERROR_KEY = (jobId: string) => `cipher.prepareError.${jobId}`;

function commandLabel(command: string): string {
  switch (command) {
    case 'summarize':
      return 'Summary';
    case 'ask':
      return 'Answer';
    case 'actions':
      return 'Action items';
    case 'compare':
      return 'Comparison';
    default:
      return command;
  }
}

function formatFeeC2FLR(wei: string | undefined): string | null {
  if (!wei) return null;
  try {
    const eth = formatEther(BigInt(wei));
    const n = Number(eth);
    if (!Number.isFinite(n)) return `${eth} C2FLR`;
    if (n === 0) return 'network fee only';
    if (n < 0.0001) return `${eth} C2FLR`;
    return `${n.toLocaleString(undefined, { maximumFractionDigits: 6 })} C2FLR`;
  } catch {
    return null;
  }
}

export default function ResultsPage() {
  const params = useParams<{ jobId: string }>();
  const { user, signIn, loading } = useSession();
  const [view, setView] = useState<JobView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showProof, setShowProof] = useState(false);
  const [fccReady, setFccReady] = useState<boolean | null>(null);

  const prepared = useMemo(() => {
    try {
      const raw = window.sessionStorage.getItem(PREPARE_KEY(params.jobId));
      return raw ? (JSON.parse(raw) as PreparedTx) : null;
    } catch {
      return null;
    }
  }, [params.jobId]);

  const prepareError = useMemo(() => {
    try {
      return window.sessionStorage.getItem(PREPARE_ERROR_KEY(params.jobId));
    } catch {
      return null;
    }
  }, [params.jobId]);

  const publicClient = usePublicClient({ chainId: CHAIN_ID });
  const { writeContractAsync } = useWriteContract();
  const { isConnected, chainId: walletChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const feeLabel = formatFeeC2FLR(prepared?.valueWeiHint);
  const targetChainId = prepared?.chainId ?? CHAIN_ID;
  const wrongNetwork = isConnected && walletChainId !== undefined && walletChainId !== targetChainId;

  const refresh = useCallback(async () => {
    const data = await apiFetch<JobView>(`/v1/jobs/${params.jobId}`);
    setView(data);
  }, [params.jobId]);

  useEffect(() => {
    if (!user) return;
    void refresh().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Failed to load results');
    });
  }, [user, refresh]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await apiFetch<{ configured?: boolean; instructionSender?: string | null }>(
          '/v1/fcc/status',
        );
        if (!cancelled) {
          setFccReady(Boolean(data.configured || data.instructionSender));
        }
      } catch {
        if (!cancelled) setFccReady(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function payAndGetAnswer() {
    if (!prepared) {
      setError('Payment is not ready for this request. Ask again from your vault after Flare FCC is wired.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Wallets keep whatever network they were last used on. Move to Flare
      // before signing so the fee is never charged on another chain.
      if (walletChainId !== targetChainId) {
        setStatus('Switch to Flare Coston2 in your wallet…');
        await switchChainAsync({ chainId: targetChainId });
      }
      setStatus('Confirm payment in your wallet…');
      const hash = await writeContractAsync({
        chainId: targetChainId,
        address: prepared.to,
        abi: prepared.abi as never,
        functionName: prepared.method as never,
        args: [prepared.messageHex] as never,
        value: BigInt(prepared.valueWeiHint || '1000000'),
      });
      setStatus('Payment sent — waiting for Flare confirmation…');
      if (!publicClient) throw new Error('Wallet connection unavailable');
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      let instructionId: string | null = null;
      for (const log of receipt.logs) {
        try {
          const decoded = decodeEventLog({
            abi: [
              {
                type: 'event',
                name: 'TeeInstructionsSent',
                inputs: [{ name: 'instructionId', type: 'bytes32', indexed: true }],
              },
            ] as const,
            data: log.data,
            topics: log.topics,
          });
          if (decoded.eventName === 'TeeInstructionsSent') {
            instructionId = decoded.args.instructionId as string;
            break;
          }
        } catch {
          // try next log
        }
      }
      if (!instructionId) {
        for (const log of receipt.logs) {
          if (log.topics[1] && log.topics[1].length === 66) {
            instructionId = log.topics[1];
            break;
          }
        }
      }
      if (!instructionId) {
        throw new Error(
          'Payment confirmed, but Cipher could not read the job id from Flare. Try “Check for answer” below.',
        );
      }
      setStatus('Fetching your private answer…');
      await apiFetch(`/v1/jobs/${params.jobId}/instruction`, {
        method: 'POST',
        body: JSON.stringify({ instructionId }),
      });
      await apiFetch(`/v1/jobs/${params.jobId}/sync`, { method: 'POST' });
      await refresh();
      setStatus('Answer ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  async function checkForAnswer() {
    setBusy(true);
    setError(null);
    setStatus('Checking for your answer…');
    try {
      await apiFetch(`/v1/jobs/${params.jobId}/sync`, { method: 'POST' });
      await refresh();
      setStatus('Checked');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch answer yet');
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <main style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1.5rem' }} className="stack">
        <p className="muted">Sign in to see your answer.</p>
        <button type="button" className="btn btn-primary" disabled={loading} onClick={() => void signIn()}>
          Sign in
        </button>
      </main>
    );
  }

  if (!view) {
    return (
      <main style={{ maxWidth: 800, margin: '0 auto', padding: '2rem 1.5rem' }}>
        <p className="muted">{error ?? 'Loading…'}</p>
      </main>
    );
  }

  const { job, result, attestation, trust } = view;
  const resultText =
    result?.result ??
    (typeof result === 'object' && result && 'data' in result
      ? JSON.stringify((result as { data: unknown }).data)
      : null);
  const succeeded = job.status === 'succeeded' && Boolean(resultText);
  const canPay = Boolean(prepared) && !succeeded && !job.instructionId;
  const paymentBlocked = !prepared && !succeeded;

  return (
    <main style={{ maxWidth: 860, margin: '0 auto', padding: '2rem 1.5rem 4rem' }} className="stack">
      <div>
        <Link href="/dashboard" className="muted" style={{ fontSize: '0.9rem' }}>
          ← My files
        </Link>
        <h1 style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.04em', margin: '0.4rem 0' }}>
          {succeeded ? 'Your answer' : 'Pay & get your answer'}
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          {succeeded
            ? 'Private AI on Flare — paid from your wallet, computed confidentially.'
            : 'Every Cipher question is meant to be paid from your connected Flare wallet — not a free shared API key.'}
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
          <span className="badge">{commandLabel(job.command)}</span>
          <span className={`badge ${succeeded ? 'badge-ok' : ''}`}>
            {succeeded ? 'Ready' : job.instructionId ? 'Working…' : canPay ? 'Ready to pay' : 'Payment not ready'}
          </span>
          {result?.confidential ? <span className="badge badge-ok">Private compute</span> : null}
        </div>
      </div>

      {succeeded ? (
        <section className="panel stack">
          <h2>{commandLabel(job.command)}</h2>
          <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.55, margin: 0, fontSize: '1.05rem' }}>{resultText}</p>
          {result?.actionItems?.length ? (
            <ul>
              {result.actionItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : (
        <section className="panel stack">
          <h2>Confirm with your wallet</h2>
          <p className="muted" style={{ margin: 0 }}>
            Your document stays locked. After you approve payment on Flare, Cipher fetches the private answer.
          </p>

          {wrongNetwork ? (
            <div className="stack" style={{ gap: '0.5rem' }}>
              <p className="error-text" style={{ margin: 0 }}>
                Your wallet is on another network. Cipher charges on Flare Coston2.
              </p>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ alignSelf: 'flex-start' }}
                disabled={busy}
                onClick={() => void switchChainAsync({ chainId: targetChainId })}
              >
                Switch to Flare Coston2
              </button>
            </div>
          ) : null}

          {canPay ? (
            <>
              {feeLabel ? (
                <p style={{ margin: 0, fontSize: '1.15rem' }}>
                  Estimated fee: <strong>{feeLabel}</strong>
                  <span className="muted" style={{ fontSize: '0.9rem' }}>
                    {' '}
                    (plus gas)
                  </span>
                </p>
              ) : (
                <p className="muted" style={{ margin: 0 }}>
                  Exact fee appears in your wallet confirmation on Coston2.
                </p>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void payAndGetAnswer()}
              >
                Pay with wallet &amp; get answer
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-primary" disabled>
                Pay with wallet &amp; get answer
              </button>
              <p className="error-text" style={{ margin: 0 }}>
                {prepareError ??
                  (fccReady === false
                    ? 'Flare payment is not wired yet — FCC_INSTRUCTION_SENDER / FCC_EXT_PROXY_URL are empty on the API.'
                    : 'No payment details for this browser session. Go back and ask again.')}
              </p>
              <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                To enable real wallet payments: deploy the Cipher FCC extension on Coston2, then set{' '}
                <code>FCC_INSTRUCTION_SENDER</code>, <code>FCC_EXT_PROXY_URL</code>, and{' '}
                <code>FCC_EXTENSION_ID</code> in <code>.env</code>, restart the API, and ask again.
              </p>
            </>
          )}

          {job.instructionId ? (
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void checkForAnswer()}>
              Check for answer
            </button>
          ) : null}

          {status ? <p className="badge badge-ok">{status}</p> : null}
          {job.errorMessage ? <p className="error-text">{job.errorMessage}</p> : null}

          {paymentBlocked ? (
            <Link href="/dashboard" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>
              Back to My files
            </Link>
          ) : null}
        </section>
      )}

      {succeeded ? (
        <section className="panel stack">
          <h2>Ask something else?</h2>
          <p className="muted" style={{ margin: 0 }}>
            Each new request is a separate Flare payment — your wallet, your usage.
          </p>
          <Link href="/dashboard" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            Back to My files
          </Link>
        </section>
      ) : null}

      <section className="panel stack">
        <button
          type="button"
          className="btn btn-ghost"
          style={{ alignSelf: 'flex-start' }}
          onClick={() => setShowProof((v) => !v)}
        >
          {showProof ? 'Hide Flare proof' : 'Show Flare proof'}
        </button>
        {showProof ? (
          <>
            <p className="muted" style={{ margin: 0 }}>
              Optional evidence that this answer came from Flare confidential compute
              {trust?.fccMaturity?.network ? ` (${trust.fccMaturity.network})` : ''}.
            </p>
            <div className="table-list">
              <div className="table-row">
                <span className="muted">Job</span>
                <code style={{ fontSize: '0.85rem' }}>{job.id}</code>
              </div>
              <div className="table-row">
                <span className="muted">Input fingerprint</span>
                <code style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>
                  {attestation.inputCommitment ?? '—'}
                </code>
              </div>
              <div className="table-row">
                <span className="muted">Output fingerprint</span>
                <code style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>
                  {attestation.outputCommitment ?? '—'}
                </code>
              </div>
              <div className="table-row">
                <span className="muted">Flare instruction</span>
                <code style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>
                  {attestation.instructionId ?? 'Not paid yet'}
                </code>
              </div>
              <div className="table-row">
                <span className="muted">TEE build</span>
                <code style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>
                  {trust?.teeCodeHash ?? 'Not published'}
                </code>
              </div>
            </div>
          </>
        ) : null}
      </section>

      {error ? <p className="error-text">{error}</p> : null}
    </main>
  );
}
