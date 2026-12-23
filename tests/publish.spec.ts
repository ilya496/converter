/** The site as search engines and Google AdSense see it. Uses the extra builds from setup.ts. */
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test, type Page } from '@playwright/test';
import { serve } from '../scripts/serve.mjs';
import { allPairs } from '../src/lib/pairs.ts';
import { add, pick } from './helpers.ts';
import { BUILDS, CLIENT, SITE } from './setup.ts';

async function open(dir: string): Promise<{ server: Server; base: string }> {
  const server = await serve(dir, 0);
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
    expect(urls).toHaveLength(allPairs().length + 3);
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

  test('following links from the home page reaches everything, without redirects', async () => {
    const seen = new Set(['/']);
    for (const path of seen) {
      const res = await get(path);
      expect(res.status, path).toBe(200);
      if (!res.headers.get('content-type')!.startsWith('text/html')) continue;
      for (const href of one(await res.text(), /(?:href|src)="(\/[^"#]*)[^"]*"/g)) seen.add(href);
    }
    for (const p of allPairs()) expect(seen, p.slug).toContain(`/${p.slug}`);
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
