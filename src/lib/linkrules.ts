/** What counts as a link that can be shortened, and as a name for one. The page and the server follow the same rules. */

/** Short links live below this path, so that a name can never hide a page of the site. */
export const PREFIX = '/s/';
/** Letters and numbers that are hard to mix up when somebody types a link from paper. */
export const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
export const CODE_LENGTH = 6;
export const LONGEST = 4000;

export type Refusal =
  | 'empty' | 'broken' | 'scheme' | 'long' | 'password' | 'private' | 'own' | 'shortener'
  | 'name' | 'taken' | 'nowhere' | 'dangerous' | 'many' | 'trouble';

/** Links through these hide where they lead, so they cannot be checked. */
const SHORTENERS = new Set([
  'bit.ly', 'bitly.com', 'j.mp', 'tinyurl.com', 'tiny.cc', 'tiny.one', 't.co', 'goo.gl', 'is.gd', 'v.gd', 'ow.ly', 'buff.ly', 'rebrand.ly', 'cutt.ly', 'shorturl.at', 'shorturl.asia',
  'rb.gy', 't.ly', 's.id', 'lnkd.in', 'bl.ink', 'short.io', 'soo.gd', 'clck.ru', 'qrco.de', 'adf.ly', 'shorte.st', 'ouo.io', 'u.to', 'dub.sh', 'surl.li', 'urlz.fr', 'x.gd', 'kutt.it', 'tny.im', 'han.gl', 'vo.la', 'n9.cl', 'acortar.link', 'encurtador.com.br',
]);

/** Adds "https://" if it is missing, and says what is wrong with a link that cannot be used. */
export function readLink(text: string, site: string): { url: string; host: string } | { problem: Refusal } {
  let raw = text.trim();
  if (!raw) return { problem: 'empty' };
  if (raw.length > LONGEST) return { problem: 'long' };
  if (/\s/.test(raw)) return { problem: 'broken' };
  if (!/^https?:\/\//i.test(raw)) {
    // "example.com:8080" has a colon too, but a number follows.
    if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(raw)) return { problem: 'scheme' };
    raw = `https://${raw.replace(/^\/+/, '')}`;
  }
  let url: URL;
  try { url = new URL(raw); } catch { return { problem: 'broken' }; }
  const host = url.hostname.replace(/\.$/, '');
  if (url.username || url.password) return { problem: 'password' };
  if (host.startsWith('[') || /^\d+(\.\d+){3}$/.test(host) || host === 'localhost' || /\.(local|localhost|internal|lan|home\.arpa|onion|test|invalid)$/.test(host)) return { problem: 'private' };
  if (!/\.(?:[a-z]{2,}|xn--[a-z0-9-]+)$/.test(host)) return { problem: 'broken' };
  if (url.href.length > LONGEST) return { problem: 'long' };
  const bare = host.replace(/^www\./, '');
  if (bare === site.replace(/^www\./, '') && /^\/(s|api)(\/|$)/.test(url.pathname)) return { problem: 'own' };
  if (SHORTENERS.has(bare)) return { problem: 'shortener' };
  return { url: url.href, host };
}

/** "Summer Party" becomes "summer-party". */
export const tidyName = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-{2,}/g, '-').replace(/^-/, '').slice(0, 40);
export const goodName = (name: string) => /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(name);
