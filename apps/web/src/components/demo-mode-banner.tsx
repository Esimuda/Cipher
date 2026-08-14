'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

interface TrustStatus {
  trust?: {
    demoLocalAnalysis?: boolean;
    plaintextToApi?: boolean;
    note?: string;
  };
}

/**
 * Hard banner when DEMO_LOCAL_ANALYSIS is enabled on the API.
 * Plaintext preview is disabled (ADR 0010); the banner still warns operators.
 */
export function DemoModeBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await apiFetch<TrustStatus>('/v1/fcc/status');
        if (!cancelled && data.trust?.demoLocalAnalysis) {
          setShow(true);
        }
      } catch {
        // Status unavailable — no banner
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!show) return null;

  return (
    <div className="demo-mode-banner" role="status">
      Demo mode is on — don’t upload real sensitive documents. Private Flare payments still apply when configured.
    </div>
  );
}
