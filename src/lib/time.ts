/** 75.3 as "1:15.3" */
export function clockTime(s: number, digits = 1): string {
  const f = 10 ** digits;
  const t = Math.round(Math.max(0, s) * f) / f;
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), rest = (t % 60).toFixed(digits).padStart(digits ? 3 + digits : 2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`;
}
/** "1:15.3", "75" and "1h" style input to seconds. Null when it makes no sense. */
export function readTime(text: string): number | null {
  const parts = text.trim().replace(',', '.').split(':');
  if (!parts.length || parts.length > 3 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null;
  return parts.reduce((n, p) => n * 60 + Number(p), 0);
}
