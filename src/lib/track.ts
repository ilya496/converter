/**
 * Counts something for the statistics. Does nothing unless the visitor has agreed to them (see analytics.ts).
 * Only ever pass formats and results here, never names or contents of files.
 */
export const track = (event: string, details: Record<string, string>) =>
  (window as { gtag?: (...args: unknown[]) => void }).gtag?.('event', event, details);

/** Files were chosen. Counted once, however many there are, so that a folder of photos does not look like a hundred visits. */
export function trackFiles(formats: string[], refused: number) {
  if (formats.length) track('add_file', { file_format: new Set(formats).size === 1 ? formats[0] : 'mixed' });
  if (refused) track('add_file_refused', {});
}
/** The visitor took a result along: a format, or "zip", "copied" or "shared". */
export const trackResult = (as: string) => track('save_result', { file_format: as });
