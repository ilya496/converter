/**
 * Counts something for the statistics. Does nothing unless the visitor has agreed to them (see analytics.ts).
 * Only ever pass formats and results here, never names or contents of files.
 */
export const track = (event: string, details: Record<string, string>) =>
  (window as { gtag?: (...args: unknown[]) => void }).gtag?.('event', event, details);
