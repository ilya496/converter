/** The site around the converters: layout, privacy, offline use, and the pages written at build time. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { allPairs } from '../src/lib/pairs.ts';
import { SITE } from '../src/lib/site.ts';
import { HUBS } from '../src/lib/hubs.ts';
import { TOOLS } from '../src/lib/tools.ts';
import { add, convertAndSave, fixture, OUT, pick } from './helpers.ts';

test('tall, wide and tiny pictures stay inside their box', async ({ page }) => {
  const shapes = { tall: '2160x3840', wide: '4000x300', tiny: '8x8' };
  const files = Object.entries(shapes).map(([name, size]) => {
    const file = join(OUT, `shape-${name}.png`);
    execFileSync('magick', ['-size', size, 'gradient:red-blue', file]);
    return file;
  });
  await page.goto('/');
  await add(page, ...files);
  await expect(page.locator('.thumb img')).toHaveCount(3);
  const outside = () =>
    page.locator('.thumb img, .preview img').evaluateAll((imgs) =>
      imgs.filter((img) => {
        const a = img.getBoundingClientRect(), b = img.closest(img.closest('.thumb') ? '.thumb' : '.preview')!.getBoundingClientRect();
        return a.top < b.top - 1 || a.bottom > b.bottom + 1 || a.left < b.left - 1 || a.right > b.right + 1;
      }).length,
    );
  expect(await outside()).toBe(0);
  await pick(page, 'webp');
  await page.getByTestId('convert-image').click();
  await expect(page.getByTestId('download-image')).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Preview' }).first().click();
  await expect(page.locator('.preview img')).toHaveCount(3);
  expect(await outside()).toBe(0);
});

for (const width of [1280, 390]) {
  test(`previews of long lines scroll inside the card at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const row = (cell: string) => Array.from({ length: 60 }, (_, i) => `${cell} ${i}`).join(',');
    await page.getByTestId('file-input').setInputFiles([
      { name: 'wide.csv', mimeType: 'text/csv', buffer: Buffer.from(`${row('column')}\n${row('value')}\n`) },
      { name: 'long.md', mimeType: 'text/markdown', buffer: Buffer.from(`# Title\n\n${'One long paragraph. '.repeat(80)}\n\n${'x'.repeat(500)}\n`) },
    ]);
    for (const [group, target] of [['data', 'tsv'], ['document', 'html']]) {
      await page.locator(`[name=to-${group}][value=${target}]`).check({ force: true });
      await page.getByTestId(`convert-${group}`).click();
      await expect(page.getByTestId(`download-${group}`)).toBeVisible();
    }
    for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Preview' }).first().click();
    await expect(page.locator('.preview pre')).toHaveCount(2);
    const layout = await page.evaluate(() => ({
      outside: [...document.querySelectorAll('.card')].flatMap((card) => {
        const edge = card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight) + 1;
        return [...card.querySelectorAll('.job, .job *')].filter((e) => e.getBoundingClientRect().right > edge).map((e) => e.className || e.tagName);
      }),
      sideways: document.documentElement.scrollWidth - innerWidth,
      scrolls: [...document.querySelectorAll('.preview pre')].every((e) => e.scrollWidth > e.clientWidth),
    }));
    expect(layout).toEqual({ outside: [], sideways: 0, scrolls: true });
  });
}

test('the site font is used, and the large font files only when a name needs them', async ({ page }) => {
  await page.goto('/');
  const loaded = () => page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded' && !f.family.includes('Fallback')).map((f) => f.family.replace(/["']/g, '')).sort();
  });
  await expect.poll(loaded).toEqual(['Archivo UI']);
  for (const { slug } of [...TOOLS, ...HUBS]) {
    await page.goto(`/${slug}`);
    expect([slug, ...(await loaded())]).toEqual([slug, 'Archivo UI']);
  }
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles({ name: 'Příliš žluťoučký.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b\n1,2\n') });
  await expect.poll(loaded).toEqual(['Archivo UI', 'Archivo Variable', 'Archivo Variable']);
});

test('converting sends nothing anywhere', async ({ page }) => {
  await page.goto('/');
  const sent: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.protocol === 'blob:' || url.protocol === 'data:') return;
    if (url.origin !== new URL(page.url()).origin || r.method() !== 'GET' || r.postData()) sent.push(`${r.method()} ${r.url()}`);
  });
  await add(page, 'photo.heic', 'clip.avi', 'word.docx', 'table.csv');
  for (const g of ['image', 'video', 'document', 'data']) {
    await page.getByTestId(`convert-${g}`).click();
    await expect(page.getByTestId(`download-${g}`)).toBeVisible({ timeout: 40_000 });
  }
  expect(sent).toEqual([]);
});

test('every page is finished HTML with its own title', async ({ request }) => {
  const titles = new Set<string>();
  const slugs = ['', 'conversions', 'about', 'contact', 'privacy', ...[...allPairs(), ...TOOLS, ...HUBS].map((p) => p.slug)];
  for (const slug of slugs) {
    const html = await (await request.get(`/${slug}`)).text();
    expect(html, slug).toMatch(/<h1[^>]*>/);
    // About and Contact are pages of their own: every page links to them, and none repeats them at the bottom.
    for (const name of ['about', 'contact']) {
      expect(html, slug).toContain(`href="/${name}"`);
      expect(html.includes(`id="${name}"`), `${name} on /${slug}`).toBe(slug === name);
    }
    titles.add(/<title>(.*?)<\/title>/.exec(html)![1]);
  }
  expect(titles.size).toBe(slugs.length);
});

test('the page shows without JavaScript', async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto(`${baseURL}/heic-to-jpg`);
  await expect(page.getByRole('heading', { name: 'Convert HEIC to JPG', level: 1 })).toBeVisible();
  // Playwright does not see inside <noscript>, so the notice is checked in the source.
  expect(await page.content()).toContain('needs JavaScript turned on');
});

test('about and contact are reachable from every page, and contact goes to the project', async ({ page, request }) => {
  await page.goto('/heic-to-jpg');
  const menu = page.getByRole('navigation', { name: 'Site' });
  await menu.getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page).toHaveTitle(/^About Pleat/);
  await expect(page.getByRole('heading', { name: 'About Pleat', level: 1 })).toBeInViewport();
  await menu.getByRole('link', { name: 'Contact' }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.getByRole('heading', { name: 'Contact us', level: 1 })).toBeInViewport();
  await expect(page.getByRole('link', { name: SITE.email }).first()).toHaveAttribute('href', `mailto:${SITE.email}`);
  expect(await page.getByRole('link', { name: 'Report a problem' }).getAttribute('href')).toContain('github.com/ilya496/converter/issues/new');
  // Visitors without scripts and search engines follow the links in the finished HTML.
  for (const slug of ['', 'heic-to-jpg', 'merge-pdf', 'video-converter', 'privacy', 'about', 'contact']) {
    const html = await (await request.get(`/${slug}`)).text();
    for (const to of ['about', 'contact', 'privacy']) expect(html, slug).toContain(`<a href="/${to}"`);
  }
  expect(await (await request.get('/sitemap.xml')).text()).toMatch(/\/about<[^]*\/contact</);
});

test('looking at the contact page keeps the files that were added', async ({ page }) => {
  await page.goto('/');
  await add(page, 'transparent.png');
  await page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Contact' }).click();
  await expect(page.getByRole('heading', { name: 'Contact us', level: 1 })).toBeVisible();
  await page.goBack();
  await page.getByTestId('convert-image').click();
  await expect(page.getByTestId('download-image')).toBeVisible();
});

test('works offline right after the first visit', async ({ browser, baseURL, browserName }) => {
  test.skip(browserName === 'firefox', 'Playwright cannot switch service workers offline in Firefox');
  const context = await browser.newContext({ serviceWorkers: 'allow' });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(baseURL!);
  await page.evaluate(() => navigator.serviceWorker.ready);
  // The browser's own cache would hide files that are missing from the stored ones.
  if (browserName === 'chromium') await (await context.newCDPSession(page)).send('Network.clearBrowserCache');
  await context.setOffline(true);
  await page.goto(`${baseURL}/png-to-jpg`);
  await expect(page.getByRole('heading', { name: 'Convert PNG to JPG', level: 1 })).toBeVisible();
  await expect(page.locator('#rest')).toContainText('PNG');
  await add(page, 'transparent.png');
  await page.getByTestId('convert-image').click();
  await expect(page.getByTestId('download-image')).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
});

test('works offline after a visit, including engines used before', async ({ browser, baseURL, browserName }) => {
  test.skip(browserName === 'firefox', 'Playwright cannot switch service workers offline in Firefox');
  const context = await browser.newContext({ serviceWorkers: 'allow' });
  const page = await context.newPage();
  const convert = async () => {
    await add(page, 'clip.avi');
    await pick(page, 'mp4');
    await page.getByTestId('convert-video').click();
    await expect(page.getByTestId('download-video')).toBeVisible({ timeout: 40_000 });
  };
  await page.goto(baseURL!);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await convert();
  await context.setOffline(true);
  page.on('dialog', (d) => d.accept());
  await page.goto(`${baseURL}/avi-to-mp4`);
  await expect(page.getByRole('heading', { name: 'Convert AVI to MP4', level: 1 })).toBeVisible();
  await convert();
});

test('a host without special headers gets the fast engine from the second page view', async ({ browser, browserName }) => {
  test.skip(browserName === 'firefox', 'Playwright cannot open such pages in Firefox');
  const { serve } = await import('../scripts/serve.mjs');
  const server = await serve('dist', 4177, true);
  const page = await (await browser.newContext({ serviceWorkers: 'allow' })).newPage();
  await page.goto('http://localhost:4177/');
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(false);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  await page.close();
  server.close();
});

test('moving between pages keeps the files and changes the text below', async ({ page }) => {
  await page.goto('/png-to-jpg');
  await add(page, 'photo.png');
  await expect(page.getByRole('heading', { name: '1 image' })).toBeVisible();
  const footer = page.getByRole('contentinfo');
  await footer.getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy', level: 1 })).toBeVisible();
  await expect(page).toHaveTitle(/^Privacy/);
  await footer.getByRole('link', { name: 'All conversions' }).click();
  await page.getByRole('link', { name: 'WebP to PNG', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'How to convert WebP to PNG' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '1 image' })).toBeVisible();
});

test('every kind of page leads to the widget for other websites', async ({ page }) => {
  for (const path of ['/', '/heic-to-jpg', '/merge-pdf', '/privacy']) {
    await page.goto(path);
    await page.getByRole('contentinfo').getByRole('link', { name: 'Widget for your website' }).click();
    await expect(page.getByRole('heading', { name: 'Put a converter on your website' })).toBeVisible();
    await expect(page.frameLocator('pleat-converter iframe').getByTestId('file-input')).toBeAttached();
  }
});

test('camera and place details do not end up in the converted picture', async ({ page }) => {
  // A photo with one EXIF field in it, the camera maker.
  const jpg = readFileSync(fixture('photo.jpg'));
  const text = 'SecretCamera\0';
  const tiff = Buffer.concat([Buffer.from('49492a0008000000', 'hex'), Buffer.from('01000f0102000d0000001a00000000000000', 'hex'), Buffer.from(text)]);
  const body = Buffer.concat([Buffer.from('Exif\0\0'), tiff]);
  const size = Buffer.alloc(2);
  size.writeUInt16BE(body.length + 2);
  const photo = join(OUT, 'exif.jpg');
  writeFileSync(photo, Buffer.concat([jpg.subarray(0, 2), Buffer.from([0xff, 0xe1]), size, body, jpg.subarray(2)]));
  expect(readFileSync(photo).includes('SecretCamera')).toBe(true);
  await page.goto('/');
  await add(page, photo);
  for (const target of ['jpg', 'png', 'webp', 'pdf']) expect(readFileSync(await convertAndSave(page, target, 'no-exif')).includes('SecretCamera'), target).toBe(false);
});

test.describe('Converters for a whole group', () => {
  test('the format is picked already, for every kind of file', async ({ page }) => {
    await page.goto('/mp3-converter');
    await expect(page.getByRole('heading', { name: 'Convert to MP3', level: 1 })).toBeVisible();
    await add(page, 'clip.mov', 'tone.wav');
    await expect(page.locator('[name=to-video][value=mp3]')).toBeChecked();
    await expect(page.locator('[name=to-audio][value=mp3]')).toBeChecked();
    await page.goto('/pdf-converter');
    await add(page, 'photo.jpg', 'word.docx', 'table.csv');
    for (const g of ['image', 'document', 'data']) await expect(page.locator(`[name=to-${g}][value=pdf]`)).toBeChecked();
  });

  test('a JFIF picture becomes a JPG', async ({ page }) => {
    await page.goto('/jfif-to-jpg');
    await page.getByTestId('file-input').setInputFiles({ name: 'from the web.jfif', mimeType: 'image/jpeg', buffer: readFileSync(fixture('photo.jpg')) });
    await expect(page.locator('[name=to-image][value=jpg]')).toBeChecked();
    await page.getByTestId('convert-image').click();
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-image').click()]);
    expect(d.suggestedFilename()).toBe('from the web.jpg');
  });
});
