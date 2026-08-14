'use client';

/** Operator-facing FCC maturity notice (ADR 0014). Prefer /status; keep out of consumer flows. */
export function FccMaturityBanner({
  network = 'coston2',
  teeCodeHash,
}: {
  network?: string;
  teeCodeHash?: string | null;
}) {
  const isMainnetName = network === 'flare';
  return (
    <aside
      className="panel"
      style={{
        borderColor: 'rgba(255,106,61,0.35)',
        background: 'rgba(255,106,61,0.06)',
      }}
    >
      <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Operator note — FCC maturity</h2>
      <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
        {isMainnetName
          ? 'Flare mainnet FCC readiness still depends on network maturity. Verify attestation before treating results as production-grade.'
          : `Confidential path is demonstrated on ${network} (testnet). Real Flare flow — not a finished mainnet product claim.`}
      </p>
      {teeCodeHash ? (
        <p style={{ margin: '0.75rem 0 0', fontSize: '0.85rem' }}>
          <span className="muted">TEE code-hash: </span>
          <code style={{ wordBreak: 'break-all' }}>{teeCodeHash}</code>
        </p>
      ) : (
        <p className="muted" style={{ margin: '0.75rem 0 0', fontSize: '0.85rem' }}>
          Publish <code>FCC_TEE_CODE_HASH</code> so Status can show build evidence.
        </p>
      )}
    </aside>
  );
}
