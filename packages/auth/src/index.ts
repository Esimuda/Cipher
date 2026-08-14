import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { verifyMessage } from 'viem';

export interface AuthContext {
  subjectId: string;
  address: `0x${string}`;
}

export interface AuthServiceOptions {
  /** HMAC secret for session tokens. */
  sessionSecret: string;
  chainId?: number;
  /** Session TTL seconds (default 12h). */
  ttlSeconds?: number;
}

export interface SiweChallenge {
  address: `0x${string}`;
  nonce: string;
  message: string;
  expiresAt: string;
}

const COSTON2_CHAIN_ID = 114;

function normalizeAddress(address: string): `0x${string}` {
  const trimmed = address.trim().toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(trimmed)) {
    throw new Error('invalid Ethereum address');
  }
  return trimmed as `0x${string}`;
}

export function buildSiweMessage(input: {
  address: string;
  nonce: string;
  chainId?: number;
  issuedAt?: string;
}): string {
  const address = normalizeAddress(input.address);
  const chainId = input.chainId ?? COSTON2_CHAIN_ID;
  const issuedAt = input.issuedAt ?? new Date().toISOString();
  return [
    'Cipher wants you to sign in with your Ethereum account:',
    address,
    '',
    'Private AI for Sensitive Documents on Flare Coston2.',
    '',
    `URI: https://cipher.local`,
    `Version: 1`,
    `Chain ID: ${chainId}`,
    `Nonce: ${input.nonce}`,
    `Issued At: ${issuedAt}`,
  ].join('\n');
}

export function createNonce(): string {
  return randomBytes(16).toString('hex');
}

interface SessionPayload {
  sub: string;
  address: `0x${string}`;
  exp: number;
}

function encodeSession(payload: SessionPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function decodeSession(token: string, secret: string): SessionPayload | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (typeof payload.sub !== 'string' || typeof payload.address !== 'string') {
      return null;
    }
    return {
      sub: payload.sub,
      address: normalizeAddress(payload.address),
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export class AuthService {
  private readonly sessionSecret: string;
  private readonly chainId: number;
  private readonly ttlSeconds: number;

  constructor(options: AuthServiceOptions) {
    if (!options.sessionSecret || options.sessionSecret.length < 16) {
      throw new Error('AuthService requires sessionSecret (>=16 chars)');
    }
    this.sessionSecret = options.sessionSecret;
    this.chainId = options.chainId ?? COSTON2_CHAIN_ID;
    this.ttlSeconds = options.ttlSeconds ?? 60 * 60 * 12;
  }

  createChallenge(address: string): SiweChallenge {
    const normalized = normalizeAddress(address);
    const nonce = createNonce();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const message = buildSiweMessage({
      address: normalized,
      nonce,
      chainId: this.chainId,
    });
    return { address: normalized, nonce, message, expiresAt };
  }

  async verifySignature(input: {
    address: string;
    message: string;
    signature: `0x${string}`;
    expectedNonce: string;
  }): Promise<boolean> {
    const address = normalizeAddress(input.address);
    if (!input.message.includes(input.expectedNonce)) {
      return false;
    }
    if (!input.message.toLowerCase().includes(address)) {
      return false;
    }
    try {
      return await verifyMessage({
        address,
        message: input.message,
        signature: input.signature,
      });
    } catch {
      return false;
    }
  }

  issueSession(input: { subjectId: string; address: string }): string {
    const address = normalizeAddress(input.address);
    const exp = Math.floor(Date.now() / 1000) + this.ttlSeconds;
    return encodeSession({ sub: input.subjectId, address, exp }, this.sessionSecret);
  }

  async authenticateBearer(token: string): Promise<AuthContext> {
    const raw = token.startsWith('Bearer ') ? token.slice('Bearer '.length).trim() : token.trim();
    const payload = decodeSession(raw, this.sessionSecret);
    if (!payload) {
      throw new Error('invalid or expired session');
    }
    return { subjectId: payload.sub, address: payload.address };
  }
}

export { normalizeAddress, COSTON2_CHAIN_ID };
