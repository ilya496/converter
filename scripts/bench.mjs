/**
 * Measures finished builds, so a change can be compared with what was there before.
 *   npm run bench                 measures dist/
 *   npm run bench -- old dist     compares two builds
 *   npm run bench -- --only=load  (or --only=convert)
 * Loading is measured on a simulated slow phone: 1.6 Mbit/s, 150 ms delay, processor 4x slower. Middle value of 5 runs.
 * Conversions use generated files (needs ffmpeg and ImageMagick) and run at full speed.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice(7);
const base = Number(args.find((a) => a.startsWith('--port='))?.slice(7) ?? 4200);
const builds = args.filter((a) => !a.startsWith('--'));
if (!builds.length) builds.push('dist');
const median = (v) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
const browser = await chromium.launch();
const table = {};
const put = (row, build, value) => ((table[row] ??= {})[build] = value);

async function load(build, port, path) {
  const runs = [];
  for (let i = 0; i < 5; i++) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let bytes = 0;
    cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
    await page.addInitScript(() => {
      window.shift = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.shift += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(`http://localhost:${port}${path}`);
    // Ready means the page reacts: the search answers what was typed.
    await page.getByPlaceholder('Find one').fill('mp4');
    await page.locator('.results a').first().waitFor();
    await page.waitForTimeout(900);
    const m = await page.evaluate(() => ({
      fcp: performance.getEntriesByName('first-contentful-paint')[0].startTime, lcp: window.lcp, cls: window.shift,
      ready: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
    }));
    runs.push({ ...m, bytes });
    await context.close();
  }
  const mid = (k) => median(runs.map((r) => r[k]));
  const where = path === '/' ? 'home' : path;
  put(`${where}: first content`, build, `${Math.round(mid('fcp'))} ms`);
  put(`${where}: main content`, build, `${Math.round(mid('lcp'))} ms`);
  put(`${where}: scripts ready`, build, `${Math.round(mid('ready'))} ms`);
  put(`${where}: layout shift`, build, mid('cls').toFixed(3));
  put(`${where}: downloaded in total`, build, `${Math.round(mid('bytes') / 1000)} KB`);
}

function samples() {
  const dir = 'node_modules/.cache/bench';
  mkdirSync(dir, { recursive: true });
  const make = (name, cmd, ...a) => {
    const file = `${dir}/${name}`;
    if (!existsSync(file)) execFileSync(cmd, [...a, file]);
    return file;
  };
  const video = ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=30:duration=10', '-f', 'lavfi', '-i', 'sine=440:duration=10'];
  const photo = make('photo.jpg', 'magick', '-size', '4032x3024', '-seed', '1', 'plasma:fractal', '-quality', '92');
  return {
    avi: make('clip.avi', 'ffmpeg', ...video, '-c:v', 'mpeg4', '-q:v', '3', '-c:a', 'libmp3lame'),
    mov: make('clip.mov', 'ffmpeg', ...video, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac'),
    heic: make('photo.heic', 'magick', photo),
    photo,
    batch: Array.from({ length: 24 }, (_, i) => make(`batch-${i}.jpg`, 'magick', photo, '-modulate', `${80 + i}`)),
  };
}

async function convert(build, port, label, files, target) {
  const page = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
  await page.goto(`http://localhost:${port}/`);
  await page.waitForTimeout(400);
  await page.getByTestId('file-input').setInputFiles(files);
  await page.locator('[data-testid^="convert-"]').first().waitFor();
  await page.locator(`input[type=radio][value="${target}"]`).check({ force: true });
  await page.waitForTimeout(600);
  // Timed inside the page, because asking from outside only notices the end every half second.
  const ms = await page.evaluate(() => new Promise((ok) => {
    const start = performance.now();
    const done = () => document.querySelector('[data-testid^="download-"], .job.error') && (watch.disconnect(), ok(performance.now() - start));
    const watch = new MutationObserver(done);
    watch.observe(document.body, { childList: true, subtree: true });
    document.querySelector('[data-testid^="convert-"]').click();
  }));
  if (await page.locator('.job.error').count()) throw new Error(`${label} failed in ${build}`);
  put(label, build, `${(ms / 1000).toFixed(2)} s`);
  await page.context().close();
}

for (const [i, build] of builds.entries()) {
  const server = await serve(build, base + i);
  if (only !== 'convert') for (const path of ['/', '/heic-to-jpg']) await load(build, base + i, path);
  if (only !== 'load') {
    const s = samples();
    await convert(build, base + i, 'AVI to MP4 (10 s, 1080p)', [s.avi], 'mp4');
    await convert(build, base + i, 'MOV to GIF (10 s, 1080p)', [s.mov], 'gif');
    await convert(build, base + i, 'HEIC to JPG (12 MP)', [s.heic], 'jpg');
    await convert(build, base + i, 'JPG to AVIF (12 MP)', [s.photo], 'avif');
    await convert(build, base + i, '24 photos to WebP (12 MP each)', s.batch, 'webp');
  }
  server.close();
}
await browser.close();
console.table(table);
