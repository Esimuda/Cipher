'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAccount, useSignMessage } from 'wagmi';
import { apiFetch, ApiError, getSessionToken, setSessionToken } from './api';
import { WRAP_SECRET_KEY } from './config';
import {
  deriveWrapSecret,
  sealVaultKeyBackup,
  unsealVaultKeyBackup,
  vaultWrapMessage,
} from './crypto-browser';

interface SessionUser {
  id: string;
  address: `0x${string}`;
}

interface SessionContextValue {
  user: SessionUser | null;
  token: string | null;
  wrapSecret: Uint8Array | null;
  loading: boolean;
  error: string | null;
  signIn: () => Promise<void>;
  unlockVault: () => Promise<void>;
  signOut: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function persistWrapSecret(secret: Uint8Array): void {
  window.localStorage.setItem(WRAP_SECRET_KEY, btoa(String.fromCharCode(...secret)));
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [wrapSecret, setWrapSecret] = useState<Uint8Array | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWrapSecret = useCallback(() => {
    const stored = window.localStorage.getItem(WRAP_SECRET_KEY);
    if (!stored) {
      setWrapSecret(null);
      return;
    }
    setWrapSecret(Uint8Array.from(atob(stored), (c) => c.charCodeAt(0)));
  }, []);

  const upsertVaultKeyBackup = useCallback(async (secret: Uint8Array, unlockSignature: string) => {
    const sealed = await sealVaultKeyBackup(secret, unlockSignature);
    await apiFetch('/v1/vault-key', {
      method: 'PUT',
      body: JSON.stringify({
        wrappedHex: sealed.wrappedHex,
        ivHex: sealed.ivHex,
        saltHex: sealed.saltHex,
        version: sealed.version,
      }),
    });
  }, []);

  const refreshMe = useCallback(async () => {
    const existing = getSessionToken();
    if (!existing) {
      setUser(null);
      setToken(null);
      return;
    }
    try {
      const me = await apiFetch<{ user: SessionUser }>('/v1/auth/me');
      setUser(me.user);
      setToken(existing);
      loadWrapSecret();
    } catch {
      setSessionToken(null);
      setUser(null);
      setToken(null);
    }
  }, [loadWrapSecret]);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    if (!isConnected) {
      // Keep session token across reconnects; only clear on explicit sign-out.
    }
  }, [isConnected]);

  const unlockVault = useCallback(async () => {
    if (!address) {
      setError('Connect a Coston2 wallet first');
      return;
    }
    if (!getSessionToken()) {
      setError('Sign in before unlocking the vault');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const message = vaultWrapMessage(address);
      const unlockSignature = await signMessageAsync({ message });
      let secret: Uint8Array;

      try {
        const remote = await apiFetch<{
          backup: { wrappedHex: string; ivHex: string; saltHex: string; version: number };
        }>('/v1/vault-key');
        try {
          secret = await unsealVaultKeyBackup(remote.backup, unlockSignature);
        } catch {
          // Corrupt backup or non-deterministic prior signature — fall back to wrap derivation.
          secret = await deriveWrapSecret(unlockSignature);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          secret = await deriveWrapSecret(unlockSignature);
        } else {
          throw err;
        }
      }

      persistWrapSecret(secret);
      setWrapSecret(secret);
      try {
        await upsertVaultKeyBackup(secret, unlockSignature);
      } catch {
        // Local unlock still succeeds if backup PUT fails (offline / quota).
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vault unlock failed');
    } finally {
      setLoading(false);
    }
  }, [address, signMessageAsync, upsertVaultKeyBackup]);

  const signIn = useCallback(async () => {
    if (!address) {
      setError('Connect a Coston2 wallet first');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const challenge = await apiFetch<{
        message: string;
        nonce: string;
        address: `0x${string}`;
      }>('/v1/auth/nonce', {
        method: 'POST',
        body: JSON.stringify({ address }),
      });
      const signature = await signMessageAsync({ message: challenge.message });
      const verified = await apiFetch<{ token: string; user: SessionUser }>('/v1/auth/verify', {
        method: 'POST',
        body: JSON.stringify({
          address,
          message: challenge.message,
          signature,
          nonce: challenge.nonce,
        }),
      });
      setSessionToken(verified.token);
      setToken(verified.token);
      setUser(verified.user);

      const wrapSig = await signMessageAsync({
        message: vaultWrapMessage(address),
      });
      const secret = await deriveWrapSecret(wrapSig);
      persistWrapSecret(secret);
      setWrapSecret(secret);
      try {
        await upsertVaultKeyBackup(secret, wrapSig);
      } catch {
        // Non-fatal: local wrap secret is enough for this session.
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  }, [address, signMessageAsync, upsertVaultKeyBackup]);

  const signOut = useCallback(() => {
    setSessionToken(null);
    window.localStorage.removeItem(WRAP_SECRET_KEY);
    setToken(null);
    setUser(null);
    setWrapSecret(null);
  }, []);

  const value = useMemo(
    () => ({ user, token, wrapSecret, loading, error, signIn, unlockVault, signOut }),
    [user, token, wrapSecret, loading, error, signIn, unlockVault, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
