'use client';

import { injected } from '@wagmi/core';
import { defineChain } from 'viem';
import { http, createConfig } from 'wagmi';
import { CHAIN_ID, RPC_URL } from './config';

const coston2 = defineChain({
  id: CHAIN_ID,
  name: 'Flare Coston2',
  nativeCurrency: { name: 'Coston2 Flare', symbol: 'C2FLR', decimals: 18 },
  rpcUrls: {
    default: { http: [RPC_URL] },
  },
  blockExplorers: {
    default: { name: 'Flare Explorer', url: 'https://coston2-explorer.flare.network' },
  },
  testnet: true,
});

export const wagmiConfig = createConfig({
  chains: [coston2],
  connectors: [injected()],
  transports: {
    [coston2.id]: http(RPC_URL),
  },
  ssr: true,
});
