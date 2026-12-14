type Gtag = (command: 'event', name: string, params?: Record<string, unknown>) => void;

/**
 * Send a custom event to Google Analytics 4 (only when GA is configured via NEXT_PUBLIC_GA_ID).
 * Safe to call anywhere: it does nothing when gtag isn't loaded (local dev, Recruiter builds, blockers).
 */
export function track(name: string, params: Record<string, unknown> = {}) {
  if (typeof window === 'undefined') return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  try { gtag?.('event', name, params); } catch { /* analytics must never break the site */ }
}
