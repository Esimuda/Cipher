'use client';

import Link from 'next/link';
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { CipherBrand } from '@/components/cipher-brand';
import { useSession } from '@/lib/session';

export function SiteHeader() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { user, wrapSecret, signIn, unlockVault, signOut, loading } = useSession();

  return (
    <header className="site-header">
      <CipherBrand variant="wordmark" />
      <nav className="nav-links">
        <Link href="/dashboard">My files</Link>
        <Link href="/#how-it-works">How it works</Link>
        <Link href="/#why-flare">Why Flare</Link>
        <Link href="/roadmap">Roadmap</Link>
      </nav>
      <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
        {!isConnected ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={isPending}
            onClick={() => {
              const connector = connectors[0];
              if (connector) connect({ connector });
            }}
          >
            Connect wallet
          </button>
        ) : !user ? (
          <button type="button" className="btn btn-primary" disabled={loading} onClick={() => void signIn()}>
            Sign in
          </button>
        ) : !wrapSecret ? (
          <>
            <span className="badge">
              <span className="glow-dot" />
              {user.address.slice(0, 6)}…{user.address.slice(-4)}
            </span>
            <button type="button" className="btn btn-primary" disabled={loading} onClick={() => void unlockVault()}>
              Unlock
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                signOut();
                disconnect();
              }}
            >
              Sign out
            </button>
          </>
        ) : (
          <>
            <span className="badge">
              <span className="glow-dot" />
              {user.address.slice(0, 6)}…{user.address.slice(-4)}
            </span>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                signOut();
                disconnect();
              }}
            >
              Sign out
            </button>
          </>
        )}
        {isConnected && address && !user ? (
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            {address.slice(0, 6)}…{address.slice(-4)}
          </span>
        ) : null}
      </div>
    </header>
  );
}
