import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Roadmap · Cipher',
  description: 'What Cipher shipped for Flare Summer Signal, and what comes next.',
};

const shipped = [
  {
    title: 'Private document vault',
    body: 'Upload PDF, Word, or text. Files are locked in the browser before they are stored.',
  },
  {
    title: 'Wallet login on Coston2',
    body: 'Your Flare wallet is how you sign in and unlock Cipher on a device.',
  },
  {
    title: 'Ask anything on a document',
    body: 'Free-form prompts plus short starters — summarize, analyze, action items, compare.',
  },
  {
    title: 'Pay per analysis',
    body: 'Each request is meant to be paid from your wallet on Flare — not a shared API key.',
  },
  {
    title: 'FCC InstructionSender on Coston2',
    body: 'CipherInstructionSender deployed and extension registered for the confidential pay path.',
  },
  {
    title: 'Live TEE operator on Coston2',
    body: 'Extension TEE and proxy running with a public endpoint, so pay → private answer works end-to-end.',
  },
  {
    title: 'Publicly hosted app',
    body: 'Open the hosted URL, connect a Coston2 wallet, and try the full flow — no local setup required.',
  },
  {
    title: 'No public LLM leak by default',
    body: 'Document text is not sent to OpenAI or other external model APIs unless explicitly allowed.',
  },
];

const next = [
  {
    title: '1. Stronger in-TEE analysis',
    body: 'Better summarization and Q&A inside the enclave — still without leaking docs to external LLMs.',
  },
  {
    title: '2. Optional app fee on each job',
    body: 'Clear Cipher fee on top of the network FCC fee so the product can sustain itself.',
  },
  {
    title: '3. Usage receipts / history',
    body: 'Simple paid-job history so users can see exactly what each Flare payment bought.',
  },
  {
    title: '4. Hardened operator uptime',
    body: 'Monitoring, restarts, and a stable named endpoint so the confidential path stays up under real traffic.',
  },
  {
    title: '5. Mainnet path',
    body: 'Graduate from Coston2 when FCC production maturity and operator ops are ready.',
  },
];

const later = [
  {
    title: 'Search across large vaults (RAG)',
    body: 'Find answers across many documents once single-doc analysis is rock solid.',
  },
  {
    title: 'Agents & workflows',
    body: 'Multi-step private jobs — only after the simple ask loop is excellent.',
  },
  {
    title: 'Subscriptions & credits UI',
    body: 'Optional plans on top of pay-per-job for power users and organizations.',
  },
  {
    title: 'Team workspaces & enterprise SSO',
    body: 'Shared vaults, roles, and company login after individual users love the product.',
  },
  {
    title: 'Smart Accounts (XRPL → Flare)',
    body: 'If wallet friction blocks users who live on XRPL, add Flare Smart Accounts.',
  },
  {
    title: 'Confidential GPU LLMs',
    body: 'Heavier models in confidential compute after the pay-per-ask core is reliable.',
  },
];

function RoadmapList({
  items,
}: {
  items: { title: string; body: string }[];
}) {
  return (
    <ol style={{ margin: 0, paddingLeft: '1.2rem', lineHeight: 1.55 }}>
      {items.map((item) => (
        <li key={item.title} style={{ marginBottom: '1rem' }}>
          <strong style={{ color: 'var(--text, inherit)' }}>{item.title}</strong>
          <div className="muted" style={{ marginTop: '0.25rem' }}>
            {item.body}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function RoadmapPage() {
  return (
    <main style={{ maxWidth: 800, margin: '0 auto', padding: '2rem 1.5rem 4rem' }} className="stack">
      <div>
        <p className="muted" style={{ letterSpacing: '0.12em', textTransform: 'uppercase', margin: 0 }}>
          Beyond the hackathon
        </p>
        <h1 style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.04em', margin: '0.4rem 0' }}>
          Roadmap
        </h1>
        <p className="muted" style={{ maxWidth: '52ch', lineHeight: 1.55, margin: 0 }}>
          Cipher is Private AI for Sensitive Documents on Flare. The confidential pay-per-ask loop is live on Coston2
          today — here is what already works, and where we take it next.
        </p>
      </div>

      <section className="panel stack">
        <h2 style={{ marginTop: 0 }}>Shipped — Summer Signal MVP</h2>
        <RoadmapList items={shipped} />
      </section>

      <section className="panel stack">
        <h2 style={{ marginTop: 0 }}>Next</h2>
        <p className="muted" style={{ margin: 0 }}>
          With the live TEE path and hosted app already shipped, next is analysis quality, economics, and operator
          hardening.
        </p>
        <RoadmapList items={next} />
      </section>

      <section className="panel stack">
        <h2 style={{ marginTop: 0 }}>Later</h2>
        <p className="muted" style={{ margin: 0 }}>
          Parked until the private pay-per-ask loop is solid end-to-end.
        </p>
        <RoadmapList items={later} />
      </section>

      <section className="panel stack">
        <h2 style={{ marginTop: 0 }}>Network</h2>
        <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
          Demo and development target <strong style={{ color: 'var(--text, inherit)' }}>Flare Coston2</strong>{' '}
          (testnet). Not Songbird or Mainnet product claims yet — mainnet is an explicit next-step gate.
        </p>
      </section>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <Link href="/dashboard" className="btn btn-primary">
          Open my files
        </Link>
        <Link href="/#why-flare" className="btn btn-ghost">
          Why Flare
        </Link>
      </div>
    </main>
  );
}
