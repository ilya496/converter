/**
 * The only part of the site that runs on a server: short links. Everything else is finished files, which Cloudflare delivers without this script.
 * Opens /s/name, and answers /api/links for the page in src/components/LinkStart.svelte.
 */
import { DurableObject } from 'cloudflare:workers';
import { CODE_LENGTH, goodName, LETTERS, PREFIX, readLink, type Refusal } from '../src/lib/linkrules.ts';
import { gone, missing, preview, unsafe } from './pages.ts';

interface Env {
  ASSETS: Fetcher;
  LINKS: DurableObjectNamespace<Links>;
  /** Optional secret of the site's owner, for switching off any link. See README.md. */
  ADMIN_KEY?: string;
  /** Answers which websites exist and which are dangerous. Only the tests use another one. */
  RESOLVER?: string;
  /** After how many milliseconds a link is checked again. Only the tests use another value. */
  RECHECK?: string;
}

/** On, switched off by the person who made it, or refused because it leads somewhere dangerous. */
type State = 'on' | 'off' | 'unsafe';
interface Found { url: string; state: State; checked: number }

const MINUTE = 60_000, DAY = 86_400_000;
/** How many links one visitor can make. */
const PER_MINUTE = 10, PER_DAY = 100;

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('');
const hash = async (text: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const random = (letters: string, length: number) => {
  // Numbers that would make the first letters more likely are thrown away.
  const limit = 256 - (256 % letters.length);
  let out = '';
  while (out.length < length) for (const n of crypto.getRandomValues(new Uint8Array(length * 2))) if (n < limit && out.length < length) out += letters[n % letters.length];
  return out;
};

/** All short links, in one small database. */
export class Links extends DurableObject<Env> {
  #sql = this.ctx.storage.sql;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#sql.exec(`
      CREATE TABLE IF NOT EXISTS links (code TEXT PRIMARY KEY, url TEXT NOT NULL, key TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'on', opens INTEGER NOT NULL DEFAULT 0, made INTEGER NOT NULL, checked INTEGER NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS visitors (who TEXT NOT NULL, slot INTEGER NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (who, slot)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS salt (day INTEGER PRIMARY KEY, value TEXT NOT NULL);
    `);
  }

  /** Counts one more link for a visitor. The address is mixed with a number that is thrown away every day, so it cannot be recovered. */
  async #allowed(address: string, now: number): Promise<boolean> {
    const day = Math.floor(now / DAY), minute = Math.floor(now / MINUTE);
    let salt = this.#sql.exec<{ value: string }>('SELECT value FROM salt WHERE day = ?', day).toArray()[0]?.value;
    if (!salt) {
      salt = random(LETTERS, 32);
      this.#forget();
      this.#sql.exec('INSERT INTO salt VALUES (?, ?)', day, salt);
      // The privacy page promises that this is gone the next day, even if nobody makes another link.
      await this.ctx.storage.setAlarm((day + 1) * DAY);
    }
    const who = await hash(`${salt} ${address}`);
    const count = (slot: number) => this.#sql.exec<{ count: number }>('INSERT INTO visitors VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET count = count + 1 RETURNING count', who, slot).one().count;
    // Minutes since 1970 are large numbers, days are small ones.
    this.#sql.exec('DELETE FROM visitors WHERE slot > 1000000 AND slot < ?', minute);
    return count(minute) <= PER_MINUTE && count(day) <= PER_DAY;
  }

  #forget() {
    this.#sql.exec('DELETE FROM salt');
    this.#sql.exec('DELETE FROM visitors');
  }
  alarm() { this.#forget(); }

  async add(url: string, name: string, key: string, address: string): Promise<{ code: string } | { problem: Refusal }> {
    const now = Date.now();
    if (!(await this.#allowed(address, now))) return { problem: 'many' };
    for (let tries = 0; tries < 8; tries++) {
      const code = name || random(LETTERS, CODE_LENGTH);
      const { rowsWritten } = this.#sql.exec('INSERT OR IGNORE INTO links (code, url, key, made, checked) VALUES (?, ?, ?, ?, ?)', code, url, key, now, now);
      if (rowsWritten) return { code };
      if (name) return { problem: 'taken' };
    }
    return { problem: 'trouble' };
  }

  find(code: string, count: boolean): Found | null {
    const found = this.#sql.exec<{ url: string; state: State; checked: number }>('SELECT url, state, checked FROM links WHERE code = ?', code).toArray()[0];
    if (found?.state === 'on' && count) this.count(code);
    return found ?? null;
  }
  count(code: string) { this.#sql.exec("UPDATE links SET opens = opens + 1 WHERE code = ? AND state = 'on'", code); }

  /** Notes when a link was last looked at, and stops it if it has become dangerous. */
  checked(code: string, dangerous: boolean) {
    this.#sql.exec("UPDATE links SET checked = ?, state = ? WHERE code = ? AND state = 'on'", Date.now(), dangerous ? 'unsafe' : 'on', code);
  }

  /** The name stays taken, so that nobody else can lead old visitors somewhere new. Where it led is forgotten. */
  stop(code: string, key: string, owner: boolean): boolean {
    return this.#sql.exec("UPDATE links SET state = 'off', url = '' WHERE code = ? AND (key = ? OR ?) RETURNING code", code, key, owner ? 1 : 0).toArray().length > 0;
  }

  opens(links: { code: string; key: string }[]): Record<string, { opens: number; state: State }> {
    const out: Record<string, { opens: number; state: State }> = {};
    for (const { code, key } of links) {
      const row = this.#sql.exec<{ opens: number; state: State }>('SELECT opens, state FROM links WHERE code = ? AND key = ?', code, key).toArray()[0];
      if (row) out[code] = row;
    }
    return out;
  }
}

/** A place between Europe and America, because the first request would decide it otherwise. */
const links = (env: Env) => env.LINKS.get(env.LINKS.idFromName('all'), { locationHint: 'weur' });

/** Asks Cloudflare's name service that leaves out websites known for viruses and scams. It gives 0.0.0.0 for those. */
async function look(host: string, env: Env): Promise<'fine' | 'nowhere' | 'dangerous'> {
  const res = await fetch(`${env.RESOLVER ?? 'https://security.cloudflare-dns.com/dns-query'}?name=${encodeURIComponent(host)}&type=A`, { headers: { Accept: 'application/dns-json' }, signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`The name service answered ${res.status}`);
  const { Status, Answer } = (await res.json()) as { Status: number; Answer?: { type: number; data: string }[] };
  if (Answer?.some((a) => a.type === 1 && a.data === '0.0.0.0')) return 'dangerous';
  return Status === 3 ? 'nowhere' : 'fine';
}

const page = (html: string, status: number) => new Response(html, {
  status,
  headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  },
});

/** Someone follows a short link. A plus sign at the end shows where it leads instead. */
async function open(req: Request, url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  let code = url.pathname.slice(PREFIX.length).replace(/\/$/, '').toLowerCase();
  const peek = /(\+|%2b)$/.test(code);
  if (peek) code = code.replace(/(\+|%2b)$/, '');
  if (!goodName(code)) return page(missing(), 404);

  // Each data center remembers a link for five minutes, so that most visitors do not wait for the database.
  const memory = caches.default, note = new Request(`${url.origin}${PREFIX}${code}?stored`);
  const stored = await memory.match(note);
  let found = stored ? ((await stored.json()) as Found) : null;
  if (found) { if (!peek) ctx.waitUntil(links(env).count(code)); }
  else {
    found = await links(env).find(code, !peek);
    if (found?.state === 'on') ctx.waitUntil(memory.put(note, Response.json(found, { headers: { 'Cache-Control': 'max-age=300' } })));
  }
  if (!found) return page(missing(), 404);
  if (found.state === 'off') return page(gone(), 410);
  if (found.state === 'unsafe') return page(unsafe(), 403);

  // A website that was fine when the link was made can turn bad later.
  if (Date.now() - found.checked > Number(env.RECHECK ?? DAY))
    ctx.waitUntil(look(new URL(found.url).hostname, env).then(async (r) => { await links(env).checked(code, r === 'dangerous'); await memory.delete(note); }).catch((e) => console.warn('Not checked again', e)));
  if (peek) return page(preview(`${url.host}${PREFIX}${code}`, found.url), 200);
  return new Response(null, { status: 302, headers: { Location: found.url, 'Cache-Control': 'private, max-age=60', 'X-Robots-Tag': 'noindex' } });
}

const STATUS: Partial<Record<Refusal, number>> = { taken: 409, many: 429, trouble: 503 };
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const no = (problem: Refusal) => json({ problem }, STATUS[problem] ?? 400);

/** One household or phone usually owns a whole block of the newer, longer addresses, so only their first half counts. */
export function visitor(address: string): string {
  if (!address.includes(':')) return address;
  const [head, tail] = address.split('::');
  const first = head.split(':').filter(Boolean);
  const last = tail === undefined ? [] : tail.split(':').filter(Boolean);
  return [...first, ...Array<string>(Math.max(0, 8 - first.length - last.length)).fill('0'), ...last].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
}

/** Reads what was sent, but gives up as soon as it is longer than any honest request. */
async function short(req: Request): Promise<string> {
  const text = new TextDecoder();
  let out = '';
  for await (const chunk of req.body ?? []) {
    out += text.decode(chunk as Uint8Array, { stream: true });
    if (out.length > 20_000) throw new Error('Too long');
  }
  return out;
}

async function api(req: Request, url: URL, env: Env): Promise<Response> {
  // Other websites must not make or stop links in the name of their visitors.
  const from = req.headers.get('Sec-Fetch-Site');
  if (from && from !== 'same-origin') return json({ problem: 'trouble' }, 403);
  const path = url.pathname.replace(/^\/api\/links\/?/, '');

  if (req.method === 'DELETE' && goodName(path)) {
    const key = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
    const owner = !!env.ADMIN_KEY && (await hash(key)) === (await hash(env.ADMIN_KEY));
    const done = await links(env).stop(path, await hash(key), owner);
    if (done) await caches.default.delete(new Request(`${url.origin}${PREFIX}${path}?stored`));
    return json({ done }, done ? 200 : 404);
  }

  if (req.method !== 'POST' || (path && path !== 'opens')) return json({ problem: 'trouble' }, 404);
  if (!req.headers.get('Content-Type')?.startsWith('application/json')) return no('broken');
  let body: unknown;
  try { body = JSON.parse(await short(req)); } catch { return no('broken'); }
  if (typeof body !== 'object' || body === null) return no('broken');

  if (path === 'opens') {
    const list = 'links' in body && Array.isArray(body.links) ? (body.links as unknown[]).slice(0, 100) : [];
    const asked = await Promise.all(list
      .filter((l): l is { code: string; key: string } => typeof l === 'object' && l !== null && 'code' in l && 'key' in l && typeof l.code === 'string' && typeof l.key === 'string')
      .map(async (l) => ({ code: l.code, key: await hash(l.key) })));
    return json({ links: asked.length ? await links(env).opens(asked) : {} });
  }

  const text = 'url' in body && typeof body.url === 'string' ? body.url : '';
  const name = 'name' in body && typeof body.name === 'string' ? body.name : '';
  const link = readLink(text, url.hostname);
  if ('problem' in link) return no(link.problem);
  if (name && !goodName(name)) return no('name');
  try {
    const state = await look(link.host, env);
    if (state !== 'fine') return no(state);
    const key = random(LETTERS, 32);
    const made = await links(env).add(link.url, name, await hash(key), visitor(req.headers.get('CF-Connecting-IP') ?? 'unknown'));
    return 'problem' in made ? no(made.problem) : json({ code: made.code, url: link.url, key }, 201);
  } catch (e) {
    console.error(e);
    return no('trouble');
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith(PREFIX)) return open(req, url, env, ctx);
    if (url.pathname === '/api/links' || url.pathname.startsWith('/api/links/')) return api(req, url, env);
    // Wrong addresses end up here. They get the page that says so.
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
