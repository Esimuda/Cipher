export const API_URL = process.env.NEXT_PUBLIC_CIPHER_API_URL ?? 'http://localhost:3001';
export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_FLARE_CHAIN_ID ?? 114);
export const RPC_URL =
  process.env.NEXT_PUBLIC_FLARE_RPC_URL ?? 'https://coston2-api.flare.network/ext/C/rpc';
export const SESSION_KEY = 'cipher.session.token';
export const WRAP_SECRET_KEY = 'cipher.wrap.secret';
