/** Short links, with the real server part. links-server.mjs starts it and invents the websites used here. */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { goodName, readLink, tidyName } from '../src/lib/linkrules.ts';
import { OUT } from './helpers.ts';

const SERVER = `http://localhost:${process.env.LINKS_PORT}`;
let visitors = 0;
/** Every test comes from another internet connection, because one can only make a few links a minute. */
const visitor = (worker: number) => `198.51.${worker}.${visitors++ % 250}`;

const make = (request: APIRequestContext, ip: string, url: string, name?: string) =>
  request.post(`${SERVER}/api/links`, { data: { url, name }, headers: { 'CF-Connecting-IP': ip } });
const follow = (request: APIRequestContext, code: string) => request.get(`${SERVER}/s/${code}`, { maxRedirects: 0 });

test.describe('rules', () => {
  test('links are completed, and unusable ones are explained', () => {
    const good: Record<string, string> = {
      'example.com': 'https://example.com/', ' https://Example.com/A?b=c#d ': 'https://example.com/A?b=c#d', 'example.com:8080/x': 'https://example.com:8080/x',
      '//example.com/x': 'https://example.com/x', 'http://example.com': 'http://example.com/', 'https://münchen.de/ä': 'https://xn--mnchen-3ya.de/%C3%A4',
      'example.com/a?next=https://other.com': 'https://example.com/a?next=https://other.com', 'ilytracer.com/heic-to-jpg': 'https://ilytracer.com/heic-to-jpg', 'https://example.com/s/x': 'https://example.com/s/x',
    };
    for (const [text, url] of Object.entries(good)) expect(readLink(text, 'ilytracer.com'), text).toMatchObject({ url });
    const bad: Record<string, string> = {
      '': 'empty', 'two words.com': 'broken', word: 'broken', 'https://': 'broken', 'http://a..b': 'broken', 'javascript:alert(1)': 'scheme', 'JavaScript:alert(1)': 'scheme', 'data:text/html,x': 'scheme', 'ftp://example.com': 'scheme',
      'mailto:a@example.com': 'scheme', 'https://a:b@example.com': 'password', 'https://paypal.com@example.com': 'password', 'http://127.0.0.1/': 'private', 'http://2130706433/': 'private', 'http://0x7f.1/': 'private',
      'http://[::1]/': 'private', 'http://localhost:3000': 'private', 'router.local': 'private', 'x.onion': 'private', 'ilytracer.com/s/abc': 'own', 'https://www.ilytracer.com/S/../s/abc': 'own', 'https://bit.ly/x': 'shortener',
      'https://www.tinyurl.com/x': 'shortener', [`example.com/${'x'.repeat(4000)}`]: 'long',
    };
    for (const [text, problem] of Object.entries(bad)) expect(readLink(text, 'ilytracer.com'), text).toEqual({ problem });
  });

  test('names are tidied while typing', () => {
    expect(['Summer Party 2027!', 'Café_Zürich', '--a--b', 'ПРИВЕТ'].map(tidyName)).toEqual(['summer-party-2027', 'cafe-zurich', 'a-b', '']);
    expect(['abc', 'a-b', 'a'.repeat(40)].every(goodName)).toBe(true);
    expect(['ab', '-abc', 'abc-', 'a/b', 'ABC', 'a'.repeat(41), 'a+b', ''].some(goodName)).toBe(false);
  });
});

test.describe('server', () => {
  test('a short link leads to the long one, counts, and can be turned off for good', async ({ request }, { workerIndex }) => {
    const ip = visitor(workerIndex), long = 'https://example.com/a%20b?x=1&y=%2F#part';
    const made = await make(request, ip, long);
    expect(made.status()).toBe(201);
    const { code, key, url } = await made.json();
    expect(url).toBe(long);
    expect(code).toMatch(/^[a-hjkmnp-z2-9]{6}$/);
    for (const path of [code, code.toUpperCase(), `${code}/`, `${code}?fbclid=1`]) {
      const res = await follow(request, path);
      expect([res.status(), res.headers().location, res.headers()['x-robots-tag']]).toEqual([302, long, 'noindex']);
    }
    // Looking where a link leads does not count.
    const look = await follow(request, `${code}+`);
    expect(look.status()).toBe(200);
    expect(await look.text()).toContain('https://example.com/a%20b?x=1&amp;y=%2F#part');
    const opens = async (k: string) => (await (await request.post(`${SERVER}/api/links/opens`, { data: { links: [{ code, key: k }] } })).json()).links;
    await expect.poll(async () => (await opens(key))[code]?.opens).toBe(4);
    expect(await opens('guess')).toEqual({});

    const stop = (k: string) => request.delete(`${SERVER}/api/links/${code}`, { headers: { Authorization: `Bearer ${k}` } });
    expect((await stop('guess')).status()).toBe(404);
    expect((await follow(request, code)).status()).toBe(302);
    expect((await stop(key)).status()).toBe(200);
    const off = await follow(request, code);
    expect(off.status()).toBe(410);
    expect(await off.text()).not.toContain('example.com');
    // Nobody else can take over the name.
    expect(await (await make(request, ip, 'example.org', code)).json()).toEqual({ problem: 'taken' });
  });

  test('names belong to whoever comes first, and the owner of the site can remove any link', async ({ request }, { workerIndex }) => {
    const ip = visitor(workerIndex), name = `party-${Date.now()}`;
    const both = await Promise.all([make(request, ip, 'example.com/1', name), make(request, ip, 'example.com/2', name)]);
    expect(both.map((r) => r.status()).sort()).toEqual([201, 409]);
    expect((await request.delete(`${SERVER}/api/links/${name}`, { headers: { Authorization: 'Bearer owner-of-the-site' } })).status()).toBe(200);
    expect((await follow(request, name)).status()).toBe(410);
  });

  test('dangerous, missing and unusable addresses are refused', async ({ request }, { workerIndex }) => {
    const ip = visitor(workerIndex);
    for (const [url, problem, status] of [
      ['https://scam.example.com/login', 'dangerous', 400], ['nowhere.example.com', 'nowhere', 400], ['silent.example.com', 'trouble', 503],
      ['javascript:alert(1)', 'scheme', 400], ['http://192.168.0.1', 'private', 400], [`${SERVER}/s/abc`, 'private', 400], ['', 'empty', 400],
    ] as const) {
      const res = await make(request, ip, url);
      expect([url, res.status(), await res.json()]).toEqual([url, status, { problem }]);
    }
    expect(await (await make(request, ip, 'example.com', 'no spaces')).json()).toEqual({ problem: 'name' });
    for (const data of ['nonsense', '[]', 'null', `{"url":"${'x'.repeat(30_000)}"}`])
      expect((await request.post(`${SERVER}/api/links`, { data: Buffer.from(data), headers: { 'Content-Type': 'application/json' } })).status()).toBe(400);
  });

  test('a website that turns dangerous later is stopped', async ({ request }, { workerIndex }) => {
    const { code } = await (await make(request, visitor(workerIndex), `https://turns-bad.example.com/${workerIndex}`)).json();
    expect((await follow(request, code)).status()).toBe(302);
    await expect.poll(async () => (await follow(request, code)).status(), { timeout: 10_000 }).toBe(403);
    expect(await (await follow(request, code)).text()).toContain('was stopped');
  });

  test('other websites cannot make links, and nobody can make too many', async ({ request }, { workerIndex }) => {
    const ip = visitor(workerIndex);
    const foreign = await request.post(`${SERVER}/api/links`, { data: { url: 'example.com' }, headers: { 'Sec-Fetch-Site': 'cross-site' } });
    expect(foreign.status()).toBe(403);
    expect((await request.fetch(`${SERVER}/api/links`, { method: 'OPTIONS', headers: { Origin: 'https://other.example', 'Access-Control-Request-Method': 'POST' } })).headers()).not.toHaveProperty('access-control-allow-origin');
    // One phone has many of the longer addresses, but the same first half. Twelve links can fall into two minutes, twenty-one cannot all pass.
    const phone = `2001:db8:${workerIndex}:${Date.now() % 9999}`;
    const answers = await Promise.all(Array.from({ length: 21 }, (_, i) => make(request, `${phone}::${i + 1}`, 'example.com').then((r) => r.status())));
    expect(answers.filter((s) => s === 429).length).toBeGreaterThan(0);
    expect((await make(request, ip, 'example.com')).status()).toBe(201);
  });

  test('wrong short links get a page, and the rest of the site is not affected', async ({ request }) => {
    for (const path of ['/s/', '/s/nothing-here', '/s/%00', '/s/a/b', '/s/../s/x%2fy']) {
      const res = await request.get(SERVER + path);
      expect(res.status(), path).toBe(404);
      expect(await res.text(), path).toContain('This short link does not exist');
    }
    const lost = await request.get(`${SERVER}/not-a-page`);
    expect(lost.status()).toBe(404);
    expect(await lost.text()).toContain('This page does not exist');
    expect(lost.headers()['content-security-policy']).toContain("default-src 'self'");
    expect((await request.get(`${SERVER}/heic-to-jpg`)).status()).toBe(200);
    expect(await (await request.get(`${SERVER}/robots.txt`)).text()).toContain('Disallow: /s/');
  });
});

test.describe('page', () => {
  /** The page comes from the usual test server. What it asks the server part is passed on. */
  async function open(page: Page, worker: number) {
    const ip = visitor(worker);
    await page.route('**/api/links**', async (r) => {
      const url = new URL(r.request().url());
      // Firefox lists the address of the test server here too, which would make this look like another website.
      const { host: _, ...rest } = r.request().headers(), headers = { ...rest, 'cf-connecting-ip': ip };
      await r.fulfill({ response: await r.fetch({ url: SERVER + url.pathname, headers }) });
    });
    await page.goto('/url-shortener');
  }
  const box = (page: Page) => page.getByLabel('Long link');
  const shorten = (page: Page) => page.getByRole('button', { name: 'Shorten', exact: true }).click();
  const scan = (path: string) => execFileSync('zbarimg', ['-q', '--raw', path], { encoding: 'utf8' }).trim();

  test('a link gets a name and a QR code, and is remembered', async ({ page, baseURL }, { workerIndex }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, workerIndex);
    const name = `winter-${workerIndex}-${Date.now() % 1e6}`;
    await box(page).fill('example.com/shop?size=xl');
    await page.getByLabel(/Name for the short link/).pressSequentially(`Winter ${name.slice(7)}!`);
    await box(page).press('Enter');
    const short = `${new URL(baseURL!).host}/s/${name}`;
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(short);
    await expect(page.getByTestId('copy-link')).toBeFocused();

    for (const [button, ending] of [['PNG', 'png'], ['SVG, for print', 'svg']]) {
      const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).first().click()]);
      expect(d.suggestedFilename()).toBe(`${name} QR code.${ending}`);
      const path = join(OUT, `qr-${name}.${ending}`), png = join(OUT, `qr-${name}-${ending}.png`);
      await d.saveAs(path);
      execFileSync('magick', ['-density', '600', path, '-resize', '600x600', png]);
      expect(scan(png)).toBe(`http://${short}`);
    }

    // The list is still there after coming back, and shows how often the link was opened.
    await page.request.get(`${SERVER}/s/${name}`, { maxRedirects: 0 });
    await page.reload();
    const row = page.getByRole('listitem').filter({ hasText: short });
    await expect(row).toContainText('Opened 1 time');
    // The same link again gives the same short one.
    await box(page).fill('https://example.com/shop?size=xl');
    await shorten(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(short);

    await row.getByRole('button', { name: /^Turn off/ }).click();
    await row.getByRole('button', { name: 'Turn off', exact: true }).click();
    await expect(row).toHaveCount(0);
    expect((await page.request.get(`${SERVER}/s/${name}`, { maxRedirects: 0 })).status()).toBe(410);
    expect(errors).toEqual([]);
  });

  test('problems are explained, and what was typed stays', async ({ page }, { workerIndex }) => {
    await open(page, workerIndex);
    await shorten(page);
    await expect(page.getByRole('alert')).toHaveText('Paste a link first.');
    for (const [text, problem] of [['not a link', 'does not look like a link'], ['https://scam.example.com', 'known for scams'], ['nowhere.example.com', 'no website at this address'], ['bit.ly/abc', 'another service']]) {
      await box(page).fill(text);
      await shorten(page);
      await expect(page.getByRole('alert')).toContainText(problem);
      await expect(box(page)).toHaveValue(text);
      await expect(box(page)).toBeFocused();
    }
    await page.route('**/api/links**', (r) => r.abort());
    await box(page).fill('example.com');
    await shorten(page);
    await expect(page.getByRole('alert')).toContainText('Check your internet connection');
  });

  test('nothing sticks out on a phone, and files go to the converter', async ({ page }, { workerIndex }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, workerIndex);
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await sideways()).toBe(0);
    await box(page).fill(`example.com/${'long-'.repeat(200)}`);
    await page.getByLabel(/Name for the short link/).fill(`a-very-long-name-for-a-link-${Date.now() % 1e9}`);
    await shorten(page);
    await expect(page.getByTestId('copy-link')).toBeVisible();
    await page.waitForTimeout(900);
    expect(await sideways()).toBe(0);
    await page.getByTestId('file-input').setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b\n1,2\n') });
    await expect(page.getByTestId('convert-data')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('it works on the real server, with its security headers', async ({ page, browserName }, { workerIndex }) => {
    test.skip(browserName === 'firefox', 'Playwright’s Firefox cannot open pages with these headers');
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.setExtraHTTPHeaders({ 'CF-Connecting-IP': visitor(workerIndex) });
    await page.goto(`${SERVER}/url-shortener`);
    await box(page).fill(`${SERVER.replace('localhost', 'example.com')}/page`);
    await shorten(page);
    await expect(page.getByTestId('copy-link')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test('other websites can show the widget, and nothing else of this site', async ({ request }) => {
  const headers = async (path: string) => (await request.get(SERVER + path)).headers();
  for (const path of ['/', '/heic-to-jpg', '/privacy', '/url-shortener', '/no-such-page']) expect((await headers(path))['content-security-policy'], path).toContain("frame-ancestors 'none'");
  const frame = await headers('/widget/frame');
  // Two policies at once would be joined by a comma, and the stricter one would win.
  expect(frame['content-security-policy']).toMatch(/^default-src 'self';[^,]*; frame-ancestors \*$/);
  expect(frame['content-security-policy']).not.toContain('google');
  expect(frame).toMatchObject({ 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'cross-origin', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' });
  expect(frame).not.toHaveProperty('cross-origin-opener-policy');
  expect(await headers('/widget.js')).toMatchObject({ 'cross-origin-resource-policy': 'cross-origin', 'content-type': expect.stringContaining('javascript') });
});
