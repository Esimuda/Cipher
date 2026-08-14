import type { Metadata } from 'next';
import { Figtree, Syne } from 'next/font/google';
import { Providers } from '@/components/providers';
import { SiteHeader } from '@/components/site-header';
import { DemoModeBanner } from '@/components/demo-mode-banner';
import './globals.css';

const syne = Syne({
  subsets: ['latin'],
  variable: '--font-display-loaded',
  weight: ['600', '700', '800'],
});

const figtree = Figtree({
  subsets: ['latin'],
  variable: '--font-body-loaded',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Cipher — Private AI for Sensitive Documents',
  description:
    'Encrypted document analysis on Flare Confidential Compute. Summarize, ask, extract actions, and compare without exposing plaintext to a Web2 backend.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${syne.variable} ${figtree.variable}`}>
      <body
        style={
          {
            '--font-display': 'var(--font-display-loaded), sans-serif',
            '--font-body': 'var(--font-body-loaded), sans-serif',
          } as React.CSSProperties
        }
      >
        <Providers>
          <div className="atmosphere" style={{ minHeight: '100vh' }}>
            <DemoModeBanner />
            <SiteHeader />
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}
