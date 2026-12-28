/** What websites can set, and what they get back. */
import { statSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { fixture, identify, probe } from '../helpers.ts';
import { host, put, received, store, visit, widget, WIDGET } from './host.ts';

const size = (name: string) => statSync(fixture(name)).size;
const form = (options: string, input = 'multiple') => `<form><input type="file" id="f" name="f" ${input}><pleat-converter for="f" ${options}></pleat-converter><button>Send</button></form>`;
const valid = (page: import('@playwright/test').Page) => page.evaluate(() => (document.getElementById('f') as HTMLInputElement).validationMessage);

test('the form gets the results, and waits for them', async ({ page }) => {
  await host(page, form('from="image" to="jpg"'));
  await put(page, 'photo.heic', 'photo.png', 'photo.jpg');
  const got = await received(page);
  // Nothing overwrites anything.
  expect(got.map((g) => g.name).sort()).toEqual(['photo (2).jpg', 'photo (3).jpg', 'photo.jpg']);
  expect(await page.evaluate(() => new FormData(document.forms[0]).getAll('f').length)).toBe(3);
  expect(await valid(page)).toBe('');
  await widget(page).getByRole('button', { name: 'Remove photo.png' }).click();
  await expect.poll(() => page.evaluate(() => (document.getElementById('f') as HTMLInputElement).files!.length)).toBe(2);
  await page.evaluate(() => document.forms[0].reset());
  await expect.poll(() => page.evaluate(() => (document.getElementById('f') as HTMLInputElement).files!.length)).toBe(0);
});

test('visitors choose the format when there are several, and press a button', async ({ page }) => {
  await host(page, form('from="image" to="webp png"'));
  await put(page, 'mug.jpg');
  await expect.poll(() => valid(page)).toContain('Press “Convert” first');
  await widget(page).getByTestId('to-image').selectOption('png');
  await widget(page).getByTestId('convert').click();
  expect((await received(page))[0]).toMatchObject({ name: 'mug.png', type: 'image/png' });
  // Another choice asks for the button again.
  await widget(page).getByTestId('to-image').selectOption('webp');
  await expect.poll(() => valid(page)).toContain('Press “Convert” first');
  await widget(page).getByTestId('convert').click();
  expect((await received(page))[0].name).toBe('mug.webp');
});

test('some formats are taken as they are, others are refused', async ({ page }) => {
  await host(page, form('from="heic" to="jpg" keep="pdf png"'));
  await put(page, 'photo.heic', 'text.pdf', 'photo.png', 'clip.mp4');
  const got = await received(page);
  // In the order in which they were added.
  expect(got.map((g) => g.name)).toEqual(['photo.jpg', 'text.pdf', 'photo.png']);
  expect(got.find((g) => g.name === 'text.pdf')!.size).toBe(size('text.pdf'));
  await expect(widget(page).getByRole('alert')).toContainText('clip.mp4 was not added. Only these files can be added here: PNG, HEIC and PDF files.');
});

test('compressing: always, never larger, and in the same format', async ({ page }) => {
  await host(page, '<pleat-converter from="image pdf video audio" to="same" compress></pleat-converter>');
  await put(page, 'mug.jpg', 'photos.pdf', 'moving.mp4', 'tone.wav', 'photo.heic');
  const got = await received(page), by = Object.fromEntries(got.map((g) => [g.name, g]));
  expect(Object.keys(by).sort()).toEqual(['moving.mp4', 'mug.jpg', 'photo.jpg', 'photos.pdf', 'tone.mp3']);
  for (const name of ['mug.jpg', 'photos.pdf', 'moving.mp4']) expect(by[name].size, name).toBeLessThanOrEqual(size(name));
  expect(by['photos.pdf'].size).toBeLessThan(size('photos.pdf') * 0.9);
  probe(store(by['moving.mp4'], 'compress'));
});

test('compressing: strong is smaller than light', async ({ page }) => {
  await host(page, '<pleat-converter from="image" to="webp" compress compress-level="light"></pleat-converter>');
  await put(page, 'mug.jpg');
  const light = (await received(page))[0].size;
  const next = page.evaluate(() => new Promise((ok) => document.querySelector('pleat-converter')!.addEventListener('converted', ok, { once: true })).then(() => 0));
  await page.evaluate(() => document.querySelector('pleat-converter')!.setAttribute('compress-level', 'strong'));
  await next;
  expect((await received(page))[0].size).toBeLessThan(light);
});

test('compressing: visitors decide with a switch', async ({ page }) => {
  await host(page, '<pleat-converter from="image" to="jpg" compress="ask" start="auto"></pleat-converter>');
  await put(page, 'photo.png');
  const before = (await received(page))[0].size;
  const next = page.evaluate(() => new Promise((ok) => document.querySelector('pleat-converter')!.addEventListener('converted', ok, { once: true })).then(() => 0));
  await widget(page).getByTestId('smaller').check();
  await next;
  expect((await received(page))[0].size).toBeLessThan(before);
});

test('visitors who can choose everything start with a useful choice', async ({ page }) => {
  await host(page, '<pleat-converter compress="ask"></pleat-converter>');
  await put(page, 'photo.heic');
  await expect(widget(page).getByTestId('to-image')).toHaveValue('jpg');
  await expect(widget(page).locator('option', { hasText: 'Same format' })).toHaveCount(0);
  await widget(page).getByTestId('smaller').check();
  await expect(widget(page).getByTestId('to-image')).toHaveValue('same');
});

test('visitors change the settings themselves', async ({ page }) => {
  await host(page, '<pleat-converter from="image" to="jpg" visitor-settings settings="size=1111"></pleat-converter>');
  await put(page, 'mug.jpg');
  // The website's own value is on the list, although it is not a usual one.
  await expect(widget(page).getByLabel('Longest side')).toHaveValue('1111');
  await widget(page).getByLabel('Longest side').selectOption('400');
  await widget(page).getByTestId('convert').click();
  expect(identify(store((await received(page))[0], 'visitor'))[0]).toEqual(['JPEG', '400', '311']);
});

for (const [file, options, limit] of [
  ['mug.jpg', 'to="jpg"', 6000], ['photo.heic', 'to="png"', 4000], ['moving.mp4', 'to="mp4"', 60_000], ['tone.wav', 'to="mp3"', 12_000], ['photos.pdf', 'to="same" from="pdf"', 60_000],
] as const)
  test(`no result is larger than allowed: ${file} ${options}`, async ({ page }) => {
    await host(page, `<pleat-converter ${options} max-size="${limit}"></pleat-converter>`);
    await put(page, file);
    const got = await received(page);
    // It either fits, or it is clearly refused. Something too large must never get through.
    if (got.length) expect(got[0].size).toBeLessThanOrEqual(limit);
    else await expect(widget(page).getByRole('alert')).toContainText('could not be made smaller than');
    test.info().annotations.push({ type: 'result', description: got.length ? `${size(file)} to ${got[0].size}` : 'refused' });
    console.log(`${file}: ${size(file)} bytes, limit ${limit}, got ${got[0]?.size ?? 'refused'}`);
  });

test('settings from the website', async ({ page }) => {
  await host(page, '<pleat-converter from="image" to="jpg" settings="size=400 quality=60"></pleat-converter>');
  await put(page, 'mug.jpg');
  expect(identify(store((await received(page))[0], 'settings'))[0]).toEqual(['JPEG', '400', '311']);
});

test('several pictures become one PDF, or one each', async ({ page }) => {
  await host(page, '<pleat-converter from="image" to="pdf"></pleat-converter>');
  await put(page, 'photo.png', 'mug.jpg');
  expect(await received(page)).toHaveLength(1);
  const next = page.evaluate(() => new Promise((ok) => document.querySelector('pleat-converter')!.addEventListener('converted', ok, { once: true })).then(() => 0));
  await page.evaluate(() => document.querySelector('pleat-converter')!.setAttribute('settings', 'merge=off'));
  await next;
  expect(await received(page)).toHaveLength(2);
});

test('limits for adding files, and own words', async ({ page }) => {
  await host(page, '<pleat-converter from="image" to="jpg" max-files="1" max-input="10KB" text-button="Vybrat fotku" text-heading="Fotky" accent="#5b2148"></pleat-converter>');
  await expect(widget(page).getByRole('button', { name: 'Vybrat fotku' })).toBeVisible();
  await expect(widget(page).getByText('Fotky')).toBeVisible();
  await put(page, 'mug.jpg');
  await expect(widget(page).getByRole('alert')).toContainText('It is larger than 10 KB.');
  await put(page, 'photo.jpg');
  expect(await received(page)).toHaveLength(1);
  await expect(widget(page).getByRole('button', { name: 'Add more' })).toHaveCount(0);
});

test('a website can hide the widget and draw everything itself', async ({ page }) => {
  await host(page, '<pleat-converter from="data" to="json" start="click" hidden style="display:none"></pleat-converter>');
  const got = await page.evaluate(async () => {
    const w = document.querySelector('pleat-converter') as HTMLElement & { add(f: File[]): void; convert(): void; clear(): void };
    const next = (type: string) => new Promise<CustomEvent>((ok) => w.addEventListener(type, (e) => ok(e as CustomEvent), { once: true }));
    // Pressing right after adding has to work, although the file is still being looked at.
    let e = next('converted');
    w.add([new File(['a,b\n1,2\n'], 'table.csv')]);
    w.convert();
    const files = (await e).detail.files as File[];
    e = next('converted');
    w.clear();
    return { name: files[0].name, text: await files[0].text(), after: (await e).detail.files.length };
  });
  expect(got).toMatchObject({ name: 'table.json', after: 0 });
  expect(JSON.parse(got.text)).toEqual([{ a: 1, b: 2 }]);
});

test('a website that is isolated itself', async ({ page }) => {
  test.skip(test.info().project.name === 'firefox', 'Playwright’s Firefox cannot open such pages');
  await host(page, '<pleat-converter from="avi" to="mp4"></pleat-converter>', true);
  await put(page, 'clip.avi');
  expect((await received(page))[0].name).toBe('clip.mp4');
  console.log('isolated:', await page.evaluate(() => crossOriginIsolated), 'widget:', await page.frames()[1].evaluate(() => crossOriginIsolated));
});

test('without the widget, the website’s own input stays', async ({ page }) => {
  await visit(page, `<script async src="http://localhost:9/widget.js"></script><body>${form('to="jpg"')}`);
  await expect(page.locator('#f')).toBeVisible();
});

test('the builder writes code that works', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${WIDGET}/widget/builder`);
  await expect(page.getByTestId('code')).toContainText('<pleat-converter for="files" from="image" to="jpg"></pleat-converter>');
  await put(page, 'photo.heic');
  await expect(widget(page).getByTestId('status')).toHaveText(/added to the form/);
  await page.getByRole('button', { name: 'Send the form' }).click();
  await expect(page.getByTestId('sent')).toContainText('photo.jpg');
  await page.getByRole('button', { name: 'Everything' }).click();
  await expect(page.getByTestId('code')).toContainText('<pleat-converter compress="ask"></pleat-converter>');
  await page.getByRole('button', { name: 'Documents to PDF' }).click();
  await page.locator('summary', { has: page.getByTestId('kind-document') }).click({ position: { x: 200, y: 10 } });
  await page.getByTestId('from-pdf').uncheck({ force: true });
  await page.getByTestId('b-button').fill('Say "hi"');
  await expect(page.getByTestId('code')).toContainText('text-button="Say &quot;hi&quot;"');
  await expect(page.getByTestId('code')).not.toContainText('from="document"');
  await expect(widget(page).getByRole('button', { name: 'Say "hi"' })).toBeVisible();
  expect(errors).toEqual([]);
});
