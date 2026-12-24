import { PREFIX, readLink, type Refusal } from './linkrules.ts';
import { track } from './track.ts';

/** A short link that was made in this browser. The key is what allows switching it off. */
export interface Saved { code: string; url: string; key: string; made: number }

const STORE = 'links';
const MOST = 200;

export const PROBLEMS: Record<Refusal, string> = {
  empty: 'Paste a link first.',
  broken: 'This does not look like a link. It should be something like example.com/page.',
  scheme: 'Only links to websites can be shortened. They begin with http:// or https://.',
  long: 'This link is too long. The limit is 4,000 characters.',
  password: 'This link has a user name or password in it, which everyone could then see. Take it out first.',
  private: 'This address only works inside your own network, so nobody else could open it.',
  own: 'This link is short already.',
  shortener: 'This is a short link from another service. Paste the address it leads to.',
  name: 'Names have 3 to 40 letters, numbers and hyphens.',
  taken: 'This name is taken. Try another one.',
  nowhere: 'There is no website at this address. Check it for typing mistakes.',
  dangerous: 'This website is known for scams or viruses, so it cannot be shortened.',
  many: 'You have made many links in a short time. Wait a minute, then try again.',
  trouble: 'The short link could not be made. Check your internet connection, then try again.',
};

export class LinkError extends Error {
  constructor(public problem: Refusal) { super(PROBLEMS[problem]); }
}

const read = (): Saved[] => {
  try {
    const list = JSON.parse(localStorage.getItem(STORE) ?? '[]') as unknown;
    return Array.isArray(list) ? list.filter((l): l is Saved => typeof l?.code === 'string' && typeof l.url === 'string' && typeof l.key === 'string') : [];
  } catch { return []; }
};

async function ask(path: string, options: RequestInit): Promise<Record<string, unknown>> {
  let res: Response;
  try { res = await fetch(`/api/links${path}`, { ...options, signal: AbortSignal.timeout(15_000) }); } catch { throw new LinkError('trouble'); }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new LinkError(typeof data.problem === 'string' && data.problem in PROBLEMS ? (data.problem as Refusal) : 'trouble');
  return data;
}
const post = (path: string, data: unknown) => ask(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

class Links {
  saved = $state.raw<Saved[]>(read());
  opens = $state.raw<Record<string, number>>({});
  /** The browser does not let this site store anything, so the list is lost when the page is closed. */
  forgetful = $state(false);

  /** Another tab may have changed the list in the meantime. */
  #latest = () => (this.forgetful ? this.saved : read());
  #keep(list: Saved[]) {
    this.saved = list.slice(0, MOST);
    try { localStorage.setItem(STORE, JSON.stringify(this.saved)); this.forgetful = false; } catch { this.forgetful = true; }
  }

  async shorten(text: string, name: string): Promise<Saved> {
    const link = readLink(text, location.hostname);
    if ('problem' in link) throw new LinkError(link.problem);
    // The same link again gives the same short one, unless it should get another name.
    const twin = this.#latest().find((l) => l.url === link.url && (!name || l.code === name));
    if (twin) return twin;
    try {
      const { code, url, key } = (await post('', { url: link.url, name })) as { code: string; url: string; key: string };
      const made = { code, url, key, made: Date.now() };
      this.#keep([made, ...this.#latest().filter((l) => l.code !== code)]);
      track('convert', { conversion: 'url-shortener', result: 'done' });
      return made;
    } catch (e) {
      if (e instanceof LinkError && e.problem === 'trouble') track('convert', { conversion: 'url-shortener', result: 'failed' });
      throw e;
    }
  }

  async stop(link: Saved) {
    await ask(`/${link.code}`, { method: 'DELETE', headers: { Authorization: `Bearer ${link.key}` } });
    this.#keep(this.#latest().filter((l) => l.code !== link.code));
  }

  /** How often each link was opened. Links that were stopped elsewhere leave the list. */
  async refresh() {
    const list = this.saved.slice(0, 100);
    if (!list.length) return;
    const { links } = (await post('/opens', { links: list.map(({ code, key }) => ({ code, key })) })) as { links?: Record<string, { opens: number; state: string }> };
    if (!links) return;
    this.opens = Object.fromEntries(Object.entries(links).map(([code, l]) => [code, l.opens]));
    if (list.some((l) => links[l.code]?.state === 'off')) this.#keep(this.#latest().filter((l) => links[l.code]?.state !== 'off'));
  }
}
export const links = new Links();

export const address = (code: string) => `${location.origin}${PREFIX}${code}`;
/** Without "https://", the way people write it down. */
export const spokenAddress = (code: string) => `${location.host}${PREFIX}${code}`;
