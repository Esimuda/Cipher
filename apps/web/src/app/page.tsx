import Link from 'next/link';
import { CipherBrand } from '@/components/cipher-brand';

export default function HomePage() {
  return (
    <main>
      <section
        style={{
          minHeight: 'calc(100vh - 88px)',
          display: 'grid',
          alignContent: 'center',
          padding: '2rem 1.5rem 4rem',
          maxWidth: 1120,
          margin: '0 auto',
        }}
      >
        <p className="rise muted" style={{ letterSpacing: '0.14em', textTransform: 'uppercase', margin: 0 }}>
          Private by design
        </p>
        <h1 className="rise" style={{ margin: '0.7rem 0 1rem' }}>
          <CipherBrand variant="hero" href="" />
        </h1>
        <p className="rise-delay" style={{ fontSize: 'clamp(1.15rem, 2.4vw, 1.45rem)', maxWidth: '36ch', margin: 0 }}>
          Your private document workspace — with AI that doesn’t leak your files.
        </p>
        <p className="rise-delay muted" style={{ maxWidth: '46ch', margin: '1rem 0 0', lineHeight: 1.55 }}>
          Upload contracts and sensitive files. Ask Cipher to summarize, answer questions, or pull action items.
          Your wallet pays per request on Flare — so privacy and usage stay under your control.
        </p>
        <div className="rise-delay" style={{ display: 'flex', gap: '0.75rem', marginTop: '2rem', flexWrap: 'wrap' }}>
          <Link href="/dashboard" className="btn btn-primary">
            Open my files
          </Link>
          <a href="#how-it-works" className="btn btn-ghost">
            How it works
          </a>
        </div>
        <div
          aria-hidden
          className="rise-delay"
          style={{
            marginTop: '3.5rem',
            height: 'min(38vh, 320px)',
            borderRadius: 0,
            background:
              'linear-gradient(120deg, rgba(255,106,61,0.28), transparent 40%), linear-gradient(0deg, rgba(12,18,16,0.2), transparent), url(/hero-grid.svg) center/cover',
            borderTop: '1px solid rgba(215,226,219,0.12)',
            borderBottom: '1px solid rgba(215,226,219,0.12)',
            marginLeft: 'calc(50% - 50vw)',
            marginRight: 'calc(50% - 50vw)',
            width: '100vw',
          }}
        />
      </section>

      <section id="how-it-works" style={{ maxWidth: 1120, margin: '0 auto', padding: '1rem 1.5rem 4rem' }}>
        <h2 style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.04em', fontSize: '2rem' }}>
          How it works
        </h2>
        <ol className="muted" style={{ lineHeight: 1.75, paddingLeft: '1.2rem', maxWidth: '54ch' }}>
          <li>
            <strong style={{ color: 'var(--text, inherit)' }}>Connect your wallet</strong> — this is your login and
            how you pay for each AI request.
          </li>
          <li>
            <strong style={{ color: 'var(--text, inherit)' }}>Add documents to a vault</strong> — files are locked
            before they leave your browser.
          </li>
          <li>
            <strong style={{ color: 'var(--text, inherit)' }}>Ask Cipher</strong> — summarize, Q&amp;A, action items,
            or compare. Approve a small Flare payment, then wait for your answer.
          </li>
        </ol>
      </section>

      <section id="why-flare" style={{ maxWidth: 1120, margin: '0 auto', padding: '0 1.5rem 5rem' }}>
        <h2 style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.04em', fontSize: '2rem' }}>
          Why Flare is built in
        </h2>
        <p className="muted" style={{ maxWidth: '58ch', lineHeight: 1.6 }}>
          Cipher uses Flare Confidential Compute so AI can run on your documents without dumping plaintext into a
          normal cloud AI inbox. Your wallet on Flare also means each question can be a real paid request — ready for
          worldwide use, not a free-for-all API key shared with everyone.
        </p>
        <Link href="/dashboard" className="btn btn-primary" style={{ display: 'inline-flex', marginTop: '1.25rem' }}>
          Get started
        </Link>
        <Link href="/roadmap" className="btn btn-ghost" style={{ display: 'inline-flex', marginTop: '1.25rem', marginLeft: '0.75rem' }}>
          See roadmap
        </Link>
      </section>
    </main>
  );
}
