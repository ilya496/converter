/** The site as search engines, Google AdSense and Google Analytics see it. Uses the extra builds from setup.ts. */
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { serve } from '../scripts/serve.mjs';
import { EXTRA, pieces } from '../src/lib/extra.ts';
import { HUBS } from '../src/lib/hubs.ts';
import { HELP } from '../src/lib/toolguide.ts';
import { TOOLS } from '../src/lib/tools.ts';
import { allPairs } from '../src/lib/pairs.ts';
import { add, fixture, pick } from './helpers.ts';
import { BUILDS, CLIENT, SITE, STATS } from './setup.ts';

async function open(dir: string, plain = false): Promise<{ server: Server; base: string }> {
  const server = await serve(dir, 0, plain);
  return { server, base: `http://localhost:${(server.address() as AddressInfo).port}` };
}

test.describe('search engines', () => {
  let server: Server, base: string;
  const get = (path: string) => fetch(base + path, { redirect: 'manual' });
  const one = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1]);
  test.beforeAll(async () => { ({ server, base } = await open(BUILDS.search.dir)); });
  test.afterAll(() => void server.close());

  test('every page in the sitemap describes itself, once', async () => {
    expect(await (await get('/robots.txt')).text()).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    const urls = one(await (await get('/sitemap.xml')).text(), /<loc>(.*?)<\/loc>/g);
    expect(urls).toHaveLength(allPairs().length + TOOLS.length + HUBS.length + 5);
    const titles = new Set(), descriptions = new Set();
    for (const url of urls) {
      const res = await get(url.replace(SITE, ''));
      expect(res.status, url).toBe(200);
      const html = await res.text();
      expect(one(html, /<link rel="canonical" href="(.*?)"/g), url).toEqual([url]);
      expect(one(html, /property="og:url" content="(.*?)"/g), url).toEqual([url]);
      expect(html.match(/<h1/g), url).toHaveLength(1);
      expect(html, url).not.toContain('noindex');
      const [title] = one(html, /<title>(.*?)<\/title>/g), [description] = one(html, /name="description" content="(.*?)"/g);
      expect(title.length, title).toBeLessThanOrEqual(60);
      expect(description.length, description).toBeGreaterThan(70);
      expect(description.length, description).toBeLessThanOrEqual(160);
      titles.add(title);
      descriptions.add(description);
      for (const json of one(html, /<script type="application\/ld\+json">(.*?)<\/script>/g)) expect(JSON.parse(json)['@graph'].length).toBeGreaterThan(0);
    }
    expect([titles.size, descriptions.size]).toEqual([urls.length, urls.length]);
  });

  test('the most used converters and tools have longer help', async () => {
    const popular = ['jpg-to-pdf', 'pdf-to-docx', 'pdf-to-jpg', 'docx-to-pdf', 'merge-pdf', 'compress-pdf', 'remove-background', 'heic-to-jpg', 'webp-to-png', 'mp4-to-mp3',
      'wma-to-mp3', 'ogg-to-mp3', 'mkv-to-avi', 'mov-to-avi', 'flv-to-mp4', 'flv-to-avi', 'mpg-to-mp4', 'mpg-to-webm', 'tiff-to-pdf', 'docx-to-html', 'image-upscaler',
      'compress-image', 'crop-image', 'resize-image', 'split-pdf', 'image-to-text', 'trim-video', 'trim-audio', 'xlsx-to-pdf'];
    for (const slug of popular) expect(EXTRA[slug]?.guides?.length, slug).toBeGreaterThan(2);
    const links = new Set<string>();
    for (const [slug, extra] of Object.entries(EXTRA)) {
      const html = await (await get(`/${slug}`)).text();
      expect(html, slug).toContain('Measured with real files');
      for (const g of extra.guides ?? []) expect(html, slug).toContain(`>${g.title.replaceAll('&', '&amp;')}</h3>`);
      for (const { table } of [extra.sizes, ...(extra.compare ? [extra.compare] : [])]) for (const row of table) expect(row, `${slug}: ${row[0]}`).toHaveLength(table[0].length);
      const texts = [...extra.choose, ...extra.settings, extra.sizes.note ?? '', extra.compare?.note ?? '', ...(extra.guides ?? []).flatMap((g) => g.steps), ...extra.problems.map((p) => p[1])];
      for (const text of texts) for (const p of pieces(text)) {
        expect(p.text, slug).not.toMatch(/\]\(/);
        if (p.href) links.add(p.href);
      }
      // A question that the short help answers already must not come twice.
      const asked = [...(HELP[slug]?.problems ?? []), ...extra.problems].map((p) => p[0]);
      expect(new Set(asked).size, slug).toBe(asked.length);
    }
    for (const href of links) if (!href.startsWith('https://')) expect((await get(href)).status, href).toBe(200);
  });

  test('links in the help of tools and group converters lead somewhere', async () => {
    expect(Object.keys(HELP).sort()).toEqual([...TOOLS, ...HUBS].map((x) => x.slug).sort());
    for (const [slug, help] of Object.entries(HELP))
      for (const text of [...help.steps, ...help.facts, ...help.problems.map((p) => p[1])])
        for (const p of pieces(text)) if (p.href) expect((await get(p.href)).status, `${slug}: ${p.href}`).toBe(200);
  });

  test('every page links to every tool and group converter', async () => {
    for (const path of ['/heic-to-jpg', '/yaml-to-toml', '/merge-pdf', '/mp4-converter', '/about']) {
      const html = await (await get(path)).text(), nav = html.slice(html.indexOf('aria-label="All tools"'));
      for (const t of [...TOOLS, ...HUBS]) expect(nav, `${path}: ${t.slug}`).toContain(`href="/${t.slug}"`);
    }
  });

  test('following links from the home page reaches everything, without redirects', async () => {
    const seen = new Set(['/']);
    for (const path of seen) {
      const res = await get(path);
      expect(res.status, path).toBe(200);
      if (!res.headers.get('content-type')!.startsWith('text/html')) continue;
      for (const href of one(await res.text(), /(?:href|src)="(\/[^"#]*)[^"]*"/g)) seen.add(href);
    }
    for (const p of [...allPairs(), ...TOOLS, ...HUBS]) expect(seen, p.slug).toContain(`/${p.slug}`);
  });

  test('wrong addresses are reported as missing, and old ones lead to the new ones', async ({ page, browserName }) => {
    const res = await get('/heic-to-banana');
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('noindex');
    expect((await get('/heic-to-jpg/')).headers.get('location')).toBe('/heic-to-jpg');
    if (browserName === 'firefox') return; // Playwright's Firefox cannot open pages with these headers.
    await page.goto(`${base}/heic-to-banana`);
    await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible();
  });

  test('link previews have a picture', async () => {
    const html = await (await get('/')).text();
    const picture = one(html, /property="og:image" content="(.*?)"/g)[0];
    expect((await get(picture.replace(SITE, ''))).headers.get('content-type')).toBe('image/png');
  });
});

test.describe('ads', () => {
  let server: Server, base: string;
  test.beforeAll(async () => { ({ server, base } = await open(BUILDS.ads.dir)); });
  test.afterAll(() => void server.close());

  /** Stands in for Google: fills each box with a frame from another site, as real ads do. */
  async function adNetwork(page: Page) {
    const asked: string[] = [];
    await page.route('https://pagead2.googlesyndication.com/**', (r) => {
      asked.push(r.request().url());
      return r.fulfill({
        contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' },
        body: `const fill = () => { const box = document.querySelector('ins.adsbygoogle:not([data-ad-status])'); box.dataset.adStatus = 'filled';
          const f = document.createElement('iframe'); f.src = 'https://ads.example/frame'; f.width = 300; f.height = 250; f.title = 'ad'; box.append(f); };
          const early = window.adsbygoogle ?? []; window.adsbygoogle = { push: fill }; early.forEach(fill);`,
      });
    });
    await page.route('https://ads.example/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>Buy things</p>' }));
    return asked;
  }

  test('Google can verify the site', async () => {
    expect(await (await fetch(`${base}/ads.txt`)).text()).toBe('google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n');
    expect(await (await fetch(base)).text()).toContain(`name="google-adsense-account" content="${CLIENT}"`);
  });

  test('the widget on other websites stays free of ads', async () => {
    const { headers } = await fetch(`${base}/widget/frame`);
    expect(headers.get('content-security-policy')).toMatch(/^default-src 'self';.*frame-ancestors \*$/);
    expect(headers.get('cross-origin-embedder-policy')).toBe('require-corp');
    expect(headers.has('document-isolation-policy')).toBe(false);
  });

  test('ads show up without moving the page or slowing the engine', async ({ page, browserName }) => {
    const asked = await adNetwork(page);
    const engines: string[] = [];
    page.on('request', (r) => /ffmpeg.*\.bin/.test(r.url()) && engines.push(r.url()));
    await page.addInitScript(() => {
      (window as { moved?: number }).moved = 0;
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
        new PerformanceObserver((l) => { for (const e of l.getEntries()) (window as unknown as { moved: number }).moved += (e as unknown as { value: number }).value; }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(`${base}/avi-to-mp4`);
    const box = page.locator('aside ins').first();
    await expect(box).toHaveAttribute('data-ad-slot', '1111111111');
    await box.scrollIntoViewIfNeeded();
    await expect(page.frameLocator('aside iframe').first().getByText('Buy things')).toBeVisible();
    expect(asked).toEqual([`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`]);
    expect(await page.evaluate(() => (window as unknown as { moved: number }).moved)).toBeLessThan(0.02);

    await add(page, 'clip.avi', 'photo.heic', 'word.docx', 'tone.wav');
    await pick(page, 'mp4');
    // Chrome sends a click to wherever the ad's frame was drawn last, so the jump back up has to be on screen first.
    await page.getByTestId('convert-video').scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    for (const g of ['video', 'image', 'document', 'audio']) {
      await page.getByTestId(`convert-${g}`).click();
      await expect(page.getByTestId(`download-${g}`)).toBeVisible({ timeout: 40_000 });
    }
    expect(await page.evaluate(() => crossOriginIsolated)).toBe(browserName === 'chromium');
    expect(engines.every((e) => e.includes('ffmpeg-threads') === (browserName === 'chromium'))).toBe(true);
    // Google suspends accounts whose ads get clicked by accident.
    const gap = await page.evaluate(() => {
      const ad = document.querySelector('aside ins')!.getBoundingClientRect();
      return ad.top - Math.max(...[...document.querySelectorAll('main button')].map((b) => b.getBoundingClientRect().bottom));
    });
    expect(gap).toBeGreaterThan(150);
  });

  test('with an ad blocker the boxes disappear', async ({ page }) => {
    await page.route('https://pagead2.googlesyndication.com/**', (r) => r.abort());
    await page.goto(base);
    await expect(page.locator('html')).toHaveAttribute('data-ads', 'none');
    await expect(page.locator('aside').first()).toBeHidden();
  });

  test('visitors can change their consent, and the privacy page explains the ads', async ({ page }) => {
    await adNetwork(page);
    await page.goto(`${base}/privacy`);
    await expect(page.getByRole('heading', { name: 'Ads', exact: true })).toBeVisible();
    await page.waitForFunction(() => 'adsbygoogle' in window);
    await page.evaluate(() => {
      const w = window as unknown as { googlefc: object; reopened: boolean };
      w.googlefc = { callbackQueue: { push: (f: () => void) => f() }, showRevocationMessage: () => (w.reopened = true) };
    });
    await page.getByRole('button', { name: 'Privacy choices' }).click();
    expect(await page.evaluate(() => (window as unknown as { reopened: boolean }).reopened)).toBe(true);
  });
});

test.describe('statistics', () => {
  let server: Server, base: string;
  // Playwright's Firefox cannot open pages with our headers.
  test.beforeAll(async ({ browserName }) => { ({ server, base } = await open(BUILDS.stats.dir, browserName === 'firefox')); });
  test.afterAll(() => void server.close());

  /** Stands in for Google's script. Whatever the site hands over stays readable in dataLayer. */
  async function google(page: Page) {
    const asked: string[] = [];
    await page.route(/google/, (r) => {
      asked.push(r.request().url());
      return r.fulfill({ contentType: 'text/javascript', headers: { 'Cross-Origin-Resource-Policy': 'cross-origin' }, body: "document.cookie = '_ga=GA1.1.1.1; path=/'; document.cookie = '_ga_TEST123456=GS2.1.1; path=/';" });
    });
    return asked;
  }
  const sent = (page: Page) => page.evaluate(() => ((window as { dataLayer?: IArguments[] }).dataLayer ?? []).map((a) => [...a] as [string, string, Record<string, string>]));
  const events = async (page: Page, name: string) => (await sent(page)).filter((e) => e[0] === 'event' && e[1] === name).map((e) => e[2]);

  test('nothing is loaded or stored before a yes, and a no is remembered', async ({ page }) => {
    const asked = await google(page);
    await page.goto(`${base}/heic-to-jpg`);
    const question = page.getByRole('region', { name: 'Allow visitor statistics?' });
    await expect(question).toBeVisible();
    const [yes, no] = await Promise.all(['Allow', 'No thanks'].map((name) => question.getByRole('button', { name }).evaluate((b) => { const s = getComputedStyle(b); return [s.backgroundColor, s.color, s.fontSize, b.getBoundingClientRect().width].join(); })));
    expect(yes).toBe(no);
    await add(page, 'photo.heic');
    await pick(page, 'jpg');
    await page.getByTestId('convert-image').click();
    await expect(page.getByTestId('download-image')).toBeVisible();
    await question.getByRole('button', { name: 'No thanks' }).click();
    await expect(question).toBeHidden();
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(question).toBeHidden();
    expect(asked).toEqual([]);
    expect(await sent(page)).toEqual([]);
    expect(await page.context().cookies()).toEqual([]);
  });

  test('the question never covers the button for choosing files', async ({ page }) => {
    for (const [width, height] of [[375, 553], [844, 390], [390, 780], [1280, 720]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`${base}/heic-to-jpg`);
      await page.waitForLoadState('networkidle');
      const button = (await page.getByRole('button', { name: 'Choose files' }).boundingBox())!;
      const question = page.getByTestId('consent');
      if (await question.isVisible()) expect((await question.boundingBox())!.y, `${width}x${height}`).toBeGreaterThan(button.y + button.height);
      await page.evaluate(() => scrollTo(0, 300));
      await expect(question, `${width}x${height}`).toBeVisible();
    }
  });

  test('after a yes, page views and conversions are counted, without file names', async ({ page, browserName }) => {
    const asked = await google(page);
    await page.goto(`${base}/heic-to-jpg?utm_source=friend`);
    await page.getByRole('button', { name: 'Allow', exact: true }).click();
    await expect.poll(() => asked).toEqual([`https://www.googletagmanager.com/gtag/js?id=${STATS}`]);
    expect((await sent(page)).slice(0, 2)).toEqual([
      ['consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }],
      ['consent', 'update', { analytics_storage: 'granted' }],
    ]);
    expect((await sent(page)).slice(2, 5).map((e) => e[0])).toEqual(['set', 'js', 'config']);
    expect((await sent(page))[2][1]).toMatchObject({ send_page_view: false, allow_google_signals: false, cookie_expires: 180 * 86_400 });

    await page.getByTestId('file-input').setInputFiles([
      { name: 'Secret holiday.heic', mimeType: 'image/heic', buffer: readFileSync(fixture('photo.heic')) },
      { name: 'Secret broken.json', mimeType: 'application/json', buffer: Buffer.from('{"a": 1,, }') },
    ]);
    for (const g of ['image', 'data']) await page.getByTestId(`convert-${g}`).click();
    await expect(page.getByTestId('download-image')).toBeVisible();
    await expect(page.locator('.job.error')).toBeVisible();
    expect((await events(page, 'convert')).map((e) => `${e.conversion.replace(/-to-.*/, '')} ${e.result}`).sort()).toEqual(['heic done', 'json failed']);

    // Google's script can watch clicks on links, and the link that saves a file carries its name.
    await page.evaluate(() => {
      const clicked: string[] = ((window as unknown as { clicked: string[] }).clicked = []);
      document.addEventListener('click', (e) => clicked.push((e.target as Element).closest('a')?.download ?? ''), true);
    });
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-image').click()]);
    expect(file.suggestedFilename()).toBe('Secret holiday.jpg');
    expect(await events(page, 'add_file')).toEqual([{ file_format: 'mixed' }]);
    expect(await events(page, 'save_result')).toEqual([{ file_format: 'jpg' }]);

    await page.getByRole('link', { name: 'All conversions' }).last().click();
    await expect.poll(async () => (await events(page, 'page_view')).map((e) => [e.page_title, e.page_location.replace(base, '')])).toEqual([
      ['HEIC to JPG converter: free, no upload', '/heic-to-jpg?utm_source=friend'], ['All file conversions | Pleat', '/conversions'],
    ]);
    expect(JSON.stringify(await sent(page))).not.toMatch(/secret|holiday/i);
    expect(await page.evaluate(() => (window as unknown as { clicked: string[] }).clicked.filter((name) => name))).toEqual([]);
    if (browserName === 'chromium') expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);

    await page.reload();
    await expect.poll(async () => (await events(page, 'page_view')).length).toBe(1);
    await expect(page.getByTestId('consent')).toBeHidden();
  });

  test('the statistics tell a look from a real use: files chosen, refused, and results taken along', async ({ page, browserName }) => {
    await google(page);
    await page.goto(`${base}/compress-image`);
    await page.getByRole('button', { name: 'Allow', exact: true }).click();
    await expect.poll(async () => (await events(page, 'page_view')).length).toBe(1);
    expect((await sent(page)).filter((e) => e[0] === 'event')).toHaveLength(1);

    await page.getByTestId('file-input').setInputFiles([{ name: 'Secret diary.pdf', mimeType: 'application/pdf', buffer: readFileSync(fixture('text.pdf')) }]);
    await expect.poll(() => events(page, 'add_file_refused')).toEqual([{}]);
    expect(await events(page, 'add_file')).toEqual([]);

    // At the highest quality the original is kept, together with its strange ending, which must not be counted.
    await page.getByTestId('file-input').setInputFiles([{ name: 'Secret.holiday', mimeType: '', buffer: readFileSync(fixture('photo.jpg')) }]);
    await expect.poll(() => events(page, 'add_file')).toEqual([{ file_format: 'jpg' }]);
    await page.getByRole('slider').first().fill('100');
    await expect(page.getByText('you keep the original')).toBeVisible();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save').click()]);
    expect(file.suggestedFilename()).toBe('Secret.holiday');
    expect(await events(page, 'convert')).toEqual([{ conversion: 'compress-image-jpg', result: 'done' }]);
    expect(await events(page, 'save_result')).toEqual([{ file_format: 'other' }]);
    expect(JSON.stringify(await sent(page))).not.toMatch(/secret|holiday|diary/i);

    // Several results are one download, and copying counts like saving.
    await page.goto(`${base}/crop-image`);
    await add(page, 'photo.jpg', 'photo.png');
    await expect.poll(() => events(page, 'add_file')).toEqual([{ file_format: 'mixed' }]);
    await Promise.all([page.waitForEvent('download'), page.getByTestId('save').click()]);
    expect(await events(page, 'save_result')).toEqual([{ file_format: 'zip' }]);
    if (browserName !== 'chromium') return;
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByTestId('copy-picture').click();
    await expect.poll(() => events(page, 'save_result')).toEqual([{ file_format: 'zip' }, { file_format: 'copied' }]);
  });

  test('the answer can be taken back, which stops the counting and removes the cookies', async ({ page }) => {
    await google(page);
    await page.goto(`${base}/privacy`);
    await expect(page.getByRole('heading', { name: 'Statistics', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Allow', exact: true }).click();
    await expect.poll(async () => (await page.context().cookies()).length).toBe(2);
    const before = (await sent(page)).length;
    await page.getByRole('button', { name: 'Cookie choices' }).click();
    await expect(page.getByTestId('consent')).toBeFocused();
    await page.getByRole('button', { name: 'No thanks' }).click();
    await expect(page.getByRole('button', { name: 'Cookie choices' })).toBeFocused();
    expect(await page.context().cookies()).toEqual([]);
    await page.getByRole('link', { name: 'All conversions' }).last().click();
    await expect(page.getByRole('heading', { level: 1, name: /conversions/i })).toBeVisible();
    expect(await sent(page)).toHaveLength(before);
    expect(await page.evaluate((id) => (window as unknown as Record<string, boolean>)[`ga-disable-${id}`], STATS)).toBe(true);
  });
});
