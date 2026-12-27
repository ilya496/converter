/** The tools: merging, signing, cutting and the rest. Every saved file is checked with programs that are not part of this project. */
import { execFileSync } from 'node:child_process';
import { statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { add, fixture, identify, OUT, pdfText, probe, unzip } from './helpers.ts';

const run = (cmd: string, ...args: string[]) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const size = (path: string) => statSync(path).size;
const pageCount = (path: string) => Number(/Pages:\s+(\d+)/.exec(run('pdfinfo', path))![1]);
/** "one two three" for the pages of pages.pdf, in the order they are in. */
const order = (path: string) => [...pdfText(path).matchAll(/Page (one|two|three|four|five|six)/g)].map((m) => m[1]).join(' ');
/** The average of one channel, or how dark a part of the picture is, from 0 to 1. */
const mean = (path: string, crop: string, channel = '') => Number(run('magick', path, '-crop', crop, '+repage', ...(channel ? ['-channel', channel, '-separate'] : ['-colorspace', 'Gray']), '-format', '%[fx:mean]', 'info:'));
const length = (path: string) => Number(probe(path).format.duration);
const decodes = (path: string) => run('ffmpeg', '-v', 'error', '-xerror', '-i', path, '-f', 'null', '-');

async function open(page: Page, slug: string, ...files: string[]) {
  await page.goto(`/${slug}`);
  await add(page, ...files);
}
const option = (page: Page, name: string | RegExp) => page.getByRole('radio', { name, exact: true }).check({ force: true });
async function keep(page: Page, as: string, button = page.getByTestId('save')): Promise<string> {
  await expect(button).toBeEnabled({ timeout: 50_000 });
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 50_000 }), button.click()]);
  const path = join(OUT, `t-${as}${/\.[^.]+$/.exec(d.suggestedFilename())![0]}`);
  await d.saveAs(path);
  return path;
}

test.describe('PDF pages', () => {
  test('files are joined in the chosen order, with pictures as pages', async ({ page }) => {
    await open(page, 'merge-pdf', 'pages.pdf', 'text.pdf', 'photo.jpg');
    const files = page.locator('.files [data-sort]');
    await expect(files).toHaveCount(3);
    await files.nth(2).focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(files.first()).toContainText('photo.jpg');
    const out = await keep(page, 'merged');
    run('qpdf', '--check', out);
    expect(pageCount(out)).toBe(9);
    expect(order(out)).toBe('one two three four five six');
    expect(run('pdfimages', '-list', out).split('\n')[2].trim().split(/\s+/).slice(0, 5)).toEqual(['1', '0', 'image', '320', '240']);
    // Links still work, and a page that was turned stays turned.
    expect(run('qpdf', '--json', '--json-key=qpdf', out)).toContain('https://example.com/');
    expect(run('pdfinfo', '-f', '5', '-l', '5', out)).toMatch(/Page +5 rot: +90/);
  });

  test('dragging with the mouse changes the order', async ({ page }) => {
    await open(page, 'merge-pdf', 'pages.pdf', 'text.pdf');
    const files = page.locator('.files [data-sort]');
    await expect(files).toHaveCount(2);
    await page.waitForTimeout(300);
    const [a, b] = [(await files.nth(0).boundingBox())!, (await files.nth(1).boundingBox())!];
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
    await page.mouse.move(b.x + b.width * 0.8, b.y + b.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect(files.first()).toContainText('text.pdf');
  });

  test('single pages can be moved, turned and removed', async ({ page }) => {
    await open(page, 'split-pdf', 'pages.pdf');
    await option(page, 'Arrange');
    await page.getByRole('button', { name: 'Remove page 2' }).click();
    await page.getByRole('button', { name: 'Turn page 1' }).click();
    await page.locator('.pages [data-sort]').nth(4).focus();
    await page.keyboard.press('ArrowLeft');
    const out = await keep(page, 'arranged');
    expect(order(out)).toBe('one three four six five');
    expect(run('pdfinfo', '-f', '1', '-l', '1', out)).toMatch(/Page +1 rot: +90/);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.pages [data-sort]').nth(4)).toBeVisible();
  });

  test('pages are picked by clicking or by typing numbers', async ({ page }) => {
    await open(page, 'split-pdf', 'pages.pdf');
    await page.getByRole('button', { name: 'Page 2', exact: true }).click();
    await page.getByRole('button', { name: 'Page 4', exact: true }).click({ modifiers: ['Shift'] });
    await expect(page.getByPlaceholder('1-3, 8')).toHaveValue('2-4');
    await page.getByPlaceholder('1-3, 8').fill('5-6, 1');
    const out = await keep(page, 'picked');
    expect(pageCount(out)).toBe(3);
    expect(order(out).split(' ').sort()).toEqual(['five', 'one', 'six']);
    // A few pages must not drag the whole document along.
    expect(size(out)).toBeLessThan(size(fixture('pages.pdf')));
  });

  test('pages are turned for good', async ({ page }) => {
    await open(page, 'rotate-pdf', 'pages.pdf');
    await expect(page.getByTestId('save')).toBeDisabled();
    await page.getByRole('button', { name: 'Turn page 2 to the right' }).click();
    await page.getByRole('button', { name: 'Turn page 4 to the right' }).click();
    await page.getByRole('button', { name: 'Turn all left' }).click();
    await page.getByRole('button', { name: 'Turn page 1 to the right' }).click();
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save').click()]);
    expect(d.suggestedFilename()).toBe('pages - turned.pdf');
    const out = join(OUT, 't-turned.pdf');
    await d.saveAs(out);
    run('qpdf', '--check', out);
    expect(order(out)).toBe('one two three four five six');
    // Page four was turned by a quarter in the original.
    const turns = [...run('pdfinfo', '-f', '1', '-l', '6', out).matchAll(/rot: +(\d+)/g)].map((m) => Number(m[1]));
    expect(turns).toEqual([0, 0, 270, 90, 270, 270]);
  });

  test('pages are deleted, and the others stay', async ({ page }) => {
    await open(page, 'delete-pdf-pages', 'pages.pdf');
    await expect(page.getByTestId('save')).toBeDisabled();
    await page.getByRole('button', { name: 'Page 2', exact: true }).click();
    await page.getByRole('button', { name: 'Page 5', exact: true }).click();
    const out = await keep(page, 'deleted');
    run('qpdf', '--check', out);
    expect(order(out)).toBe('one three four six');
  });

  test('a PDF is cut into parts', async ({ page }) => {
    await open(page, 'split-pdf', 'pages.pdf');
    await option(page, 'Cut apart');
    await page.getByRole('button', { name: 'No cuts' }).click();
    await page.getByRole('button', { name: 'Cut before page 3' }).click();
    const out = await keep(page, 'parts');
    const names = run('unzip', '-Z1', out).trim().split('\n');
    expect(names).toHaveLength(2);
    run('unzip', '-oq', out, '-d', join(OUT, 't-parts'));
    expect(names.map((n) => order(join(OUT, 't-parts', n)))).toEqual(['one two', 'three four five six']);
  });

  test('a locked PDF asks for its password', async ({ page }) => {
    await open(page, 'merge-pdf', 'locked.pdf', 'pages.pdf', 'restricted.pdf');
    await page.getByLabel(/locked\.pdf/).fill('wrong');
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(page.getByText('did not open with that password')).toBeVisible();
    await page.getByLabel(/locked\.pdf/).fill('secret');
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(page.locator('.files [data-sort]')).toHaveCount(3);
    const out = await keep(page, 'unlocked');
    expect(pageCount(out)).toBe(10);
    expect(run('pdfinfo', out)).toMatch(/Encrypted: +no/);
  });
});

/** A PDF with chapters and one with a form, made on the spot. */
async function special(kind: 'chapters' | 'form') {
  const { PDFDocument, PDFHexString, PDFName, StandardFonts } = await import('@cantoo/pdf-lib');
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), N = (s: string) => PDFName.of(s);
  if (kind === 'chapters') {
    const pages = ['one', 'two', 'three', 'four', 'five', 'six'].map((n) => { const p = doc.addPage([400, 560]); p.drawText(`Page ${n}`, { x: 40, y: 480, size: 24, font }); return p; });
    const c = doc.context, root = c.nextRef(), refs = [c.nextRef(), c.nextRef(), c.nextRef()];
    [['Start', 0], ['The Middle', 2], ['End', 5]].forEach(([title, at], i) => {
      const item = c.obj({ Parent: root, Dest: [pages[at as number].ref, 'Fit'], ...(i ? { Prev: refs[i - 1] } : {}), ...(refs[i + 1] ? { Next: refs[i + 1] } : {}) });
      item.set(N('Title'), PDFHexString.fromText(title as string));
      c.assign(refs[i], item);
    });
    c.assign(root, c.obj({ Type: 'Outlines', First: refs[0], Last: refs[2], Count: 3 }));
    doc.catalog.set(N('Outlines'), root);
  } else {
    const page = doc.addPage([400, 560]), form = doc.getForm();
    form.createTextField('Name').addToPage(page, { x: 40, y: 460, width: 240, height: 24 });
    form.createTextField('City').addToPage(page, { x: 40, y: 410, width: 240, height: 24 });
    form.createCheckBox('Agree').addToPage(page, { x: 40, y: 370, width: 18, height: 18 });
    doc.addPage([400, 560]); doc.addPage([400, 560]);
  }
  const path = join(OUT, `t-in-${kind}.pdf`);
  writeFileSync(path, await doc.save());
  return path;
}

test.describe('More with pages', () => {
  test('picked pages can be left out, and the others get numbers', async ({ page }) => {
    await open(page, 'split-pdf', 'pages.pdf');
    await page.getByPlaceholder('1-3, 8').fill('2-3');
    await page.getByRole('button', { name: 'Remove picked' }).click();
    await page.getByLabel('Page numbers').check();
    await expect(page.getByTestId('save')).toContainText('Save without 2 pages');
    const out = await keep(page, 'without');
    run('qpdf', '--check', out);
    expect(order(out)).toBe('one four five six');
    expect(run('pdftotext', '-f', '2', '-l', '2', out, '-').trim()).toMatch(/\b2$/);
  });

  test('a PDF is cut at its chapters, and the files get their names', async ({ page }) => {
    await open(page, 'split-pdf', await special('chapters'));
    await option(page, 'Cut apart');
    await page.getByRole('button', { name: 'At 3 chapters' }).click();
    const out = await keep(page, 'chapters');
    run('unzip', '-oq', out, '-d', join(OUT, 't-chapters'));
    const names = run('unzip', '-Z1', out).trim().split('\n');
    expect(names).toEqual(['1 Start.pdf', '2 The Middle.pdf', '3 End.pdf']);
    expect(names.map((n) => order(join(OUT, 't-chapters', n)))).toEqual(['one two', 'three four five', 'six']);
  });

  test('merged files get bookmarks, sorting by name, and empty pages', async ({ page }) => {
    await open(page, 'merge-pdf', 'text.pdf', 'pages.pdf');
    await expect(page.locator('.files [data-sort]')).toHaveCount(2);
    await page.getByRole('button', { name: 'Sort by name' }).click();
    await expect(page.locator('.files [data-sort]').first()).toContainText('pages.pdf');
    await option(page, 'Every page');
    await page.getByRole('button', { name: 'Show page 1 large' }).click();
    await expect(page.getByRole('dialog').getByText('Page 1 of 8')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('dialog').getByText('Page 2 of 8')).toBeVisible();
    await expect(page.getByRole('dialog').locator('canvas[data-drawn]')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Add empty page' }).click();
    const out = await keep(page, 'marked');
    run('qpdf', '--check', out);
    expect(pageCount(out)).toBe(9);
    expect(run('pdftotext', '-f', '9', '-l', '9', out, '-').trim()).toBe('');
    const marks = JSON.parse(run('qpdf', '--json', '--json-key=outlines', out)).outlines as { title: string; destpageposfrom1: number }[];
    expect(marks.map((m) => [m.title, m.destpageposfrom1])).toEqual([['pages', 1], ['text', 7]]);
  });

  test('form fields are filled in, and a mark goes on every page', async ({ page }) => {
    await open(page, 'sign-pdf', await special('form'));
    await page.getByRole('button', { name: 'Name', exact: true }).click();
    await page.keyboard.type('Zoë Žižek');
    await page.keyboard.press('Tab');
    await page.keyboard.type('Łódź');
    await page.getByRole('button', { name: 'Agree' }).click();
    await expect(page.locator('.column .field')).toHaveCount(0);
    await page.getByRole('button', { name: 'On every page' }).click();
    await expect(page.locator('.column .mark')).toHaveCount(5);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.column .mark')).toHaveCount(3);
    const out = await keep(page, 'form');
    run('qpdf', '--check', out);
    expect(run('qpdf', '--json', '--json-key=acroform', out)).not.toContain('"fullname": "Name"');
    run('pdftoppm', '-r', '72', '-png', '-f', '1', '-l', '1', out, join(OUT, 't-form'));
    const seen = run('sh', '-c', `ls "${OUT}"/t-form-*.png`).trim();
    // Writing in both fields and in the box, nowhere else.
    for (const [where, dark] of [['100x20+42+78', true], ['100x20+42+128', true], ['16x16+41+173', true], ['200x60+42+250', false]] as const) expect(Number(run('magick', seen, '-crop', where, '+repage', '-colorspace', 'Gray', '-format', '%[fx:minima]', 'info:')) < 0.45, where).toBe(dark);
  });

  test('a signature is only remembered when that is asked for', async ({ page }) => {
    const sign = async () => {
      await page.getByTestId('signature').click();
      const pad = (await page.getByTestId('pad').boundingBox())!;
      await page.mouse.move(pad.x + 60, pad.y + 120); await page.mouse.down(); await page.mouse.move(pad.x + 260, pad.y + 60, { steps: 6 }); await page.mouse.up();
    };
    await open(page, 'sign-pdf', 'text.pdf');
    await sign();
    await page.getByTestId('use-signature').click();
    expect(await page.evaluate(() => localStorage.getItem('signature'))).toBeNull();
    await page.getByRole('button', { name: 'New signature' }).click();
    const pad = (await page.getByTestId('pad').boundingBox())!;
    await page.mouse.move(pad.x + 60, pad.y + 60); await page.mouse.down(); await page.mouse.move(pad.x + 260, pad.y + 120, { steps: 6 }); await page.mouse.up();
    await page.getByLabel('Remember it in this browser').check();
    await page.getByTestId('use-signature').click();
    await open(page, 'sign-pdf', 'text.pdf');
    await expect(page.getByTestId('signature')).toContainText('My signature');
    await page.getByTestId('signature').click();
    await expect(page.locator('.column .mark canvas')).toHaveCount(1);
    await page.getByRole('button', { name: 'New signature' }).click();
    await page.getByRole('button', { name: 'Forget the old one' }).click();
    expect(await page.evaluate(() => localStorage.getItem('signature'))).toBeNull();
  });
});

test.describe('Compress PDF', () => {
  test('pictures shrink, text and pages stay', async ({ page }) => {
    await open(page, 'compress-pdf', 'photos.pdf');
    const out = await keep(page, 'small');
    run('qpdf', '--check', out);
    expect(size(out)).toBeLessThan(size(fixture('photos.pdf')) * 0.5);
    expect(pdfText(out)).toBe(pdfText(fixture('photos.pdf')));
    const draw = (file: string, to: string) => { run('pdftoppm', '-r', '60', '-f', '2', '-l', '2', '-png', '-singlefile', file, join(OUT, to)); return join(OUT, `${to}.png`); };
    const [a, b] = [draw(fixture('photos.pdf'), 't-page-before'), draw(out, 't-page-after')];
    expect(Number(run('magick', a, b, '-metric', 'RMSE', '-compare', '-format', '%[distortion]', 'info:'))).toBeLessThan(0.05);
    // The preview opens at the page with the picture.
    await expect(page.getByText('Page 2 of 2')).toBeVisible();
    await option(page, /^Smallest/);
    expect(size(await keep(page, 'smallest'))).toBeLessThan(size(out));
  });

  test('a PDF that cannot shrink says so, and a locked one opens', async ({ page }) => {
    await open(page, 'compress-pdf', 'text.pdf');
    const out = await keep(page, 'text-small');
    expect(size(out)).toBeLessThanOrEqual(size(fixture('text.pdf')));
    expect(pdfText(out)).toBe(pdfText(fixture('text.pdf')));
    await open(page, 'compress-pdf', 'locked.pdf');
    await page.getByLabel(/locked\.pdf/).fill('secret');
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    const free = await keep(page, 'locked-small');
    expect(pdfText(free)).toBe(pdfText(fixture('text.pdf')));
  });
});

test.describe('Sign PDF', () => {
  async function scribble(page: Page) {
    await page.getByTestId('signature').click();
    const pad = (await page.getByTestId('pad').boundingBox())!;
    await page.mouse.move(pad.x + 60, pad.y + 120);
    await page.mouse.down();
    for (let i = 0; i <= 40; i++) await page.mouse.move(pad.x + 60 + i * 9, pad.y + 110 + Math.sin(i / 2.2) * 45);
    await page.mouse.up();
    await page.getByTestId('use-signature').click();
  }
  /** Where the ink is in the saved page, as shares of its width and height. */
  function ink(before: string, after: string, n: number) {
    const draw = (file: string, to: string) => { run('pdftoppm', '-r', '72', '-f', String(n), '-l', String(n), '-png', '-singlefile', file, join(OUT, to)); return join(OUT, `${to}.png`); };
    const a = draw(before, `t-sign-a${n}`), b = draw(after, `t-sign-b${n}`);
    const [w, h, x, y, W, H] = run('magick', a, b, '-compose', 'difference', '-composite', '-colorspace', 'Gray', '-threshold', '12%', '-format', '%@ %w %h', 'info:').split(/[x+ ]/).map(Number);
    return { x: x / W, y: y / H, w: w / W, h: h / H };
  }

  test('a drawn signature lands where it was put, on straight and on turned pages', async ({ page }) => {
    await open(page, 'sign-pdf', 'pages.pdf');
    for (const n of [1, 4]) {
      const sheet = page.locator(`[data-page="${n - 1}"]`);
      await sheet.scrollIntoViewIfNeeded();
      await sheet.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      if (n === 1) await scribble(page); else await page.getByTestId('signature').click();
      const mark = sheet.locator('.mark');
      await expect(mark).toBeVisible();
      const from = (await mark.boundingBox())!;
      await page.mouse.move(from.x + 20, from.y + 10);
      await page.mouse.down();
      await page.mouse.move(from.x + 60, from.y + 50, { steps: 6 });
      await page.mouse.up();
    }
    const places = await page.evaluate(() => [0, 3].map((n) => {
      const s = document.querySelector(`[data-page="${n}"]`)!, a = s.querySelector('canvas.sheet')!.getBoundingClientRect(), m = s.querySelector('.mark')!.getBoundingClientRect();
      return { x: (m.x - a.x) / a.width, y: (m.y - a.y) / a.height, w: m.width / a.width, h: m.height / a.height };
    }));
    const out = await keep(page, 'signed');
    run('qpdf', '--check', out);
    expect(order(out)).toBe('one two three four five six');
    for (const [i, n] of [1, 4].entries()) {
      const got = ink(fixture('pages.pdf'), out, n);
      for (const k of ['x', 'y', 'w', 'h'] as const) expect(Math.abs(got[k] - places[i][k]), `page ${n}: ${k} is ${got[k]}, not ${places[i][k]}`).toBeLessThan(0.025);
    }
  });

  test('a typed name, a date and text can be added', async ({ page }) => {
    await open(page, 'sign-pdf', 'text.pdf');
    await page.getByTestId('signature').click();
    await option(page, 'Type');
    await page.getByPlaceholder('Your name').fill('Žofie Dvořáková');
    await page.getByTestId('use-signature').click();
    await expect(page.locator('.mark')).toHaveCount(1);
    await page.getByTestId('text').click();
    await page.keyboard.type('Approved');
    await page.getByRole('button', { name: 'Date' }).click();
    await expect(page.locator('.mark')).toHaveCount(3);
    await page.getByRole('button', { name: 'Remove' }).last().click();
    await expect(page.locator('.mark')).toHaveCount(2);
    const out = await keep(page, 'typed');
    expect(ink(fixture('text.pdf'), out, 1).w).toBeGreaterThan(0.1);
    expect(pdfText(out)).toBe(pdfText(fixture('text.pdf')));
  });
});

test('on a phone nothing sticks out, and the yellow button is there', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const sideways = () => page.evaluate(() => {
    const box = document.querySelector('dialog[open]') ?? document.documentElement;
    return [box.scrollWidth - box.clientWidth, ...[...box.querySelectorAll('button, input, select')].filter((e) => e.checkVisibility() && !e.closest('.strip, .tabs, .sr') && !e.matches('.sr') && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.outerHTML.slice(0, 90))];
  });
  for (const [slug, file, ready] of [['merge-pdf', 'pages.pdf', 'save'], ['split-pdf', 'pages.pdf', 'save'], ['compress-pdf', 'photos.pdf', 'save'], ['image-to-text', 'letter.png', 'copy'], ['compress-image', 'mug.jpg', 'save'],
    ['resize-image', 'mug.jpg', 'save'], ['crop-image', 'mug.jpg', 'save'], ['remove-background', 'mug.jpg', 'save'], ['image-upscaler', 'photo.jpg', 'save'], ['compress-video', 'moving.mp4', 'start'], ['trim-video', 'moving.mp4', 'save'], ['trim-audio', 'tone.mp3', 'save'], ['sign-pdf', 'pages.pdf', 'save']]) {
    await open(page, slug, file);
    await expect(page.getByTestId(ready).last()).toBeVisible({ timeout: 30_000 });
    expect([slug, ...(await sideways())]).toEqual([slug, 0]);
  }
  await page.getByTestId('signature').click();
  for (const how of ['Draw', 'Type', 'Photo']) {
    await option(page, how);
    expect([how, ...(await sideways())]).toEqual([how, 0]);
  }
});

test.describe('Image to text', () => {
  test('text is read, linked to the picture, and saved in every form', async ({ page }) => {
    await open(page, 'image-to-text', 'letter.png');
    const text = page.getByTestId('text');
    await expect(text).toHaveValue(/Garden plan/, { timeout: 40_000 });
    await expect(text).toHaveValue(/The apple tree stands next to the old stone wall\. In spring the blossoms are white, and in autumn the fruit is ready to pick\.\n/);
    await expect(text).toHaveValue(/Water it twice a week\.\nCall Anna: 555 0142/);
    // Clicking a word in the picture selects it in the text.
    await page.locator('.photo rect').first().click();
    expect(await text.evaluate((t: HTMLTextAreaElement) => t.value.slice(t.selectionStart, t.selectionEnd))).toBe('Garden');
    const pdf = await keep(page, 'searchable', page.getByTestId('save-pdf'));
    expect(pdfText(pdf)).toContain('Garden plan');
    expect(pdfText(pdf)).toMatch(/stands next to the old/);
    await text.fill('Changed by hand');
    expect(unzip(await keep(page, 'read', page.getByTestId('save-docx')), 'word/document.xml')).toContain('Changed by hand');
    expect(run('cat', await keep(page, 'read', page.getByTestId('save-txt')))).toBe('Changed by hand');
  });

  test('a sideways photo can be turned, and a part of it copied', async ({ page, browserName }) => {
    const side = join(OUT, 't-side.png');
    run('magick', fixture('letter.png'), '-rotate', '-90', side);
    await open(page, 'image-to-text', side);
    await page.getByRole('button', { name: 'Turn the picture' }).click({ timeout: 40_000 });
    await expect(page.getByTestId('text')).toHaveValue(/Garden plan/, { timeout: 40_000 });
    expect(pdfText(await keep(page, 'turned', page.getByTestId('save-pdf')))).toContain('Garden plan');
    if (browserName === 'chromium') await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const a = (await page.locator('.photo rect').nth(0).boundingBox())!, b = (await page.locator('.photo rect').nth(1).boundingBox())!;
    await page.mouse.move(a.x - 6, a.y - 6);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width + 4, b.y + b.height + 4, { steps: 5 });
    await page.mouse.up();
    await page.getByRole('button', { name: 'Copy 2 words' }).click();
    if (browserName === 'chromium') expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Garden plan');
  });

  test('a tilted page is made straight, and the words of a tilted scan lie where they are seen', async ({ page }) => {
    const tilted = join(OUT, 't-tilted.png'), scan = join(OUT, 't-tilted.pdf');
    run('magick', fixture('letter.png'), '-background', 'white', '-rotate', '6', tilted);
    run('magick', tilted, '-density', '100', scan);
    await open(page, 'image-to-text', tilted);
    await expect(page.getByTestId('text')).toHaveValue(/The apple tree stands next to the old stone wall\./, { timeout: 40_000 });
    await expect(page.getByText('it was made straight first')).toBeVisible();
    await open(page, 'image-to-text', scan);
    await expect(page.getByTestId('text')).toHaveValue(/The apple tree/, { timeout: 40_000 });
    const words = run('pdftotext', '-bbox', await keep(page, 'tilted', page.getByTestId('save-pdf')), '-');
    const at = (word: string) => { const m = new RegExp(`xMin="([\\d.]+)" yMin="([\\d.]+)" xMax="([\\d.]+)" yMax="([\\d.]+)">${word}<`).exec(words)!; return { x: (Number(m[1]) + Number(m[3])) / 2, y: (Number(m[2]) + Number(m[4])) / 2 }; };
    // Along a line, the words go down by 6 degrees, as on the scan.
    const [a, b] = [at('apple'), at('next')];
    expect(Math.abs((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI - 6)).toBeLessThan(1.5);
  });

  test('a photo without text is not turned', async ({ page }) => {
    await open(page, 'image-to-text', 'mug.jpg');
    await expect(page.locator('.words').getByText(/No text was found|words?\./)).toBeVisible({ timeout: 40_000 });
    expect(await page.locator('.photo img').evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([900, 700]);
  });

  test('another language can be chosen', async ({ page }) => {
    await open(page, 'image-to-text', 'brief.png');
    await expect(page.getByTestId('text')).toBeVisible({ timeout: 40_000 });
    await page.getByTestId('language').selectOption('deu');
    await expect(page.getByTestId('text')).toHaveValue(/Schöne Grüße aus München.*Straße.*Brücke/s, { timeout: 40_000 });
  });

  test('a scanned PDF becomes searchable, and real text is not read again', async ({ page }) => {
    await open(page, 'image-to-text', 'scan.pdf');
    await expect(page.getByTestId('text')).toBeVisible({ timeout: 40_000 });
    await open(page, 'image-to-text', 'text.pdf');
    await expect(page.getByText('This page had real text already')).toBeVisible();
  });
});

test.describe('Pictures', () => {
  test('a picture is compressed to fit a size', async ({ page }) => {
    await open(page, 'compress-image', 'mug.jpg');
    await option(page, 'To a size');
    await page.getByTestId('limit').fill('15');
    await expect(page.getByTestId('size')).toContainText(/\d KB/);
    const out = await keep(page, 'limit');
    expect(size(out)).toBeLessThanOrEqual(15_000);
    expect(identify(out)[0]).toEqual(['JPEG', '900', '700']);
  });

  test('a PNG gets fewer colors and stays transparent', async ({ page }) => {
    await open(page, 'compress-image', 'transparent.png', 'letter.png');
    const out = await keep(page, 'pngs');
    const names = run('unzip', '-Z1', out).trim().split('\n');
    expect(names).toHaveLength(2);
    run('unzip', '-oq', out, '-d', join(OUT, 't-pngs'));
    const clear = join(OUT, 't-pngs', names.find((n) => n.includes('transparent'))!);
    expect(identify(clear)[0][0]).toBe('PNG');
    expect(mean(clear, '4x4+0+0', 'A')).toBe(0);
  });

  test('pictures get the exact size, cropped, whole or stretched', async ({ page }) => {
    await open(page, 'resize-image', 'mug.jpg');
    await page.getByTestId('width').fill('450');
    await expect(page.getByTestId('height')).toHaveValue('350');
    expect(identify(await keep(page, 'half'))[0].slice(1)).toEqual(['450', '350']);
    await page.getByRole('button', { name: 'Keep the shape' }).click();
    await page.getByTestId('width').fill('300');
    await page.getByTestId('height').fill('300');
    expect(identify(await keep(page, 'square'))[0].slice(1)).toEqual(['300', '300']);
    await option(page, 'Borders');
    const whole = await keep(page, 'whole');
    expect(identify(whole)[0].slice(1)).toEqual(['300', '300']);
    expect(mean(whole, '300x20+0+0')).toBeGreaterThan(0.99);
    // A ready-made size, and back to the untouched file.
    await page.getByTestId('ready').selectOption('1080x1350');
    await option(page, 'Crop');
    expect(identify(await keep(page, 'post'))[0].slice(1)).toEqual(['1080', '1350']);
    await page.getByRole('button', { name: 'Reset' }).click();
    expect(size(await keep(page, 'same'))).toBe(size(fixture('mug.jpg')));
  });

  test('the area to keep can be drawn, moved, pulled and undone', async ({ page }) => {
    await open(page, 'crop-image', 'mug.jpg');
    const frame = page.getByTestId('frame'), label = page.locator('.label');
    await expect(label).toHaveText('900 × 700');
    const stage = (await page.getByTestId('stage').boundingBox())!, whole = (await frame.boundingBox())!, unit = whole.width / 900;
    const drag = async (from: [number, number], to: [number, number]) => {
      await page.mouse.move(whole.x + from[0] * unit, whole.y + from[1] * unit);
      await page.mouse.down();
      await page.mouse.move(whole.x + to[0] * unit, whole.y + to[1] * unit, { steps: 6 });
      await page.mouse.up();
    };
    const exact = async () => { const out = []; for (const s of ['x', 'y', 'w', 'h']) out.push(Number(await page.getByTestId(`exact-${s}`).inputValue())); return out; };
    const near = (a: number[], b: number[]) => a.forEach((n, i) => expect(Math.abs(n - b[i]), `${a} is not ${b}`).toBeLessThanOrEqual(3));
    await page.getByText('Exact area', { exact: true }).click();
    await drag([200, 150], [500, 450]);
    near(await exact(), [200, 150, 300, 300]);
    await drag([350, 300], [450, 330]);
    near(await exact(), [300, 180, 300, 300]);
    await drag([600, 480], [700, 600]);
    near(await exact(), [300, 180, 400, 420]);
    // Never past the picture. The pointer stays in the window, because Playwright's Firefox loses it outside.
    await drag([500, 400], [880, 690]);
    near(await exact(), [500, 280, 400, 420]);
    await page.keyboard.press('Control+z');
    near(await exact(), [300, 180, 400, 420]);
    // To the pixel, and the same pixels as in the original.
    for (const [s, v] of [['x', 310], ['y', 200], ['w', 250], ['h', 240]] as const) { await page.getByTestId(`exact-${s}`).fill(String(v)); await page.getByTestId(`exact-${s}`).press('Enter'); }
    expect(await exact()).toEqual([310, 200, 250, 240]);
    await page.getByLabel('Save as').selectOption('png');
    const out = await keep(page, 'area');
    expect(identify(out)[0]).toEqual(['PNG', '250', '240']);
    for (const c of ['R', 'G', 'B']) expect(Math.abs(mean(out, '40x40+100+100', c) - mean(fixture('mug.jpg'), '40x40+410+300', c))).toBeLessThan(0.01);
    expect(stage.width).toBeGreaterThan(whole.width);
  });

  test('shapes, a circle, turning and straightening', async ({ page }) => {
    await open(page, 'crop-image', 'mug.jpg');
    const label = page.locator('.label');
    await page.getByTestId('shape-1:1').click();
    await expect(label).toHaveText('700 × 700');
    await page.getByTestId('shape-4:5').click();
    await expect(label).toHaveText('560 × 700');
    await page.getByTestId('shape-4:5').click();
    await expect(label).toHaveText('875 × 700');
    await page.getByTestId('shape-round').click();
    const round = await keep(page, 'round');
    expect(identify(round)[0]).toEqual(['PNG', '700', '700']);
    expect(mean(round, '60x60+0+0', 'A')).toBeLessThan(0.01);
    expect(mean(round, '60x60+320+320', 'A')).toBeGreaterThan(0.99);
    await page.getByRole('button', { name: 'Reset' }).click();
    await page.getByRole('button', { name: 'Turn right' }).click();
    await expect(label).toHaveText('700 × 900');
    const turned = await keep(page, 'turned');
    // The lower left corner of the original is now the upper left one.
    for (const c of ['R', 'G', 'B']) expect(Math.abs(mean(turned, '30x30+0+0', c) - mean(fixture('mug.jpg'), '30x30+0+670', c))).toBeLessThan(0.02);
    // Straightening shrinks the frame, so no empty corner gets in.
    await page.getByRole('slider', { name: 'Straighten' }).fill('10');
    await expect(label).not.toHaveText('700 × 900');
    const straight = await keep(page, 'straight');
    for (const at of ['12x12+0+0']) expect(mean(straight, at)).toBeGreaterThan(0.3);
  });

  test('the background goes, the mug stays, at full size', async ({ page }) => {
    await open(page, 'remove-background', 'mug.jpg');
    const out = await keep(page, 'mug');
    expect(identify(out)[0]).toEqual(['PNG', '900', '700']);
    expect(mean(out, '120x120+0+0', 'A')).toBeLessThan(0.02);
    expect(mean(out, '120x120+0+580', 'A')).toBeLessThan(0.02);
    expect(mean(out, '120x120+380+330', 'A')).toBeGreaterThan(0.97);
    // A color behind it, and the eraser.
    await page.getByRole('button', { name: 'Yellow' }).click();
    await option(page, 'Erase');
    const sheet = (await page.getByTestId('cutout').boundingBox())!;
    await page.mouse.move(sheet.x + sheet.width * 0.45, sheet.y + sheet.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(sheet.x + sheet.width * 0.5, sheet.y + sheet.height * 0.55, { steps: 5 });
    await page.mouse.up();
    const yellow = await keep(page, 'mug-yellow');
    for (const at of ['20x20+5+5', '10x10+400+345']) expect(mean(yellow, at, 'B')).toBeLessThan(0.2);
    expect(mean(yellow, '20x20+5+5', 'R')).toBeGreaterThan(0.95);
  });
});

test.describe('Upscaling pictures', () => {
  /** How far two pictures are apart, from 0 to 1, after both were made equally small. */
  const apart = (a: string, b: string, ...how: string[]) => Number(run('magick', a, b, '-resize', '160x120!', ...how, '-metric', 'RMSE', '-compare', '-format', '%[distortion]', 'info:'));
  /** How strong the edges are. */
  const edges = (path: string, size: string) => Number(run('magick', path, '-resize', size, '-colorspace', 'Gray', '-define', 'convolve:scale=!', '-morphology', 'Convolve', 'Laplacian:0', '-format', '%[fx:standard_deviation]', 'info:'));

  test('a small picture gets larger and sharper, and its colors stay', async ({ page }) => {
    const small = join(OUT, 't-tiny.jpg');
    run('magick', fixture('mug.jpg'), '-resize', '180x140!', '-quality', '80', small);
    await open(page, 'image-upscaler', small);
    const out = await keep(page, 'upscaled');
    expect(identify(out)[0]).toEqual(['JPEG', '720', '560']);
    expect(apart(small, out)).toBeLessThan(0.03);
    expect(edges(out, '720x560!')).toBeGreaterThan(edges(small, '720x560!') * 1.3);
    // Other sizes come from the same work, so they are there at once.
    await option(page, '2×');
    await expect(page.getByTestId('size')).toHaveText('360 × 280');
    expect(identify(await keep(page, 'upscaled-2'))[0]).toEqual(['JPEG', '360', '280']);
    await option(page, 'Own size');
    await page.getByTestId('longest').fill('500');
    await expect(page.getByTestId('size')).toHaveText('500 × 389');
    await page.getByLabel('Save as').selectOption('webp');
    expect(identify(await keep(page, 'upscaled-own'))[0]).toEqual(['WEBP', '500', '389']);
    // More than 4 times would only be a blurry copy.
    await page.getByTestId('longest').fill('3000');
    expect(identify(await keep(page, 'upscaled-most'))[0]).toEqual(['WEBP', '720', '560']);
    await expect(page.getByText('4 times as wide and high is the most')).toBeVisible();
  });

  test('the finest way gives another result, with the same colors', async ({ page }) => {
    const small = join(OUT, 't-tinier.png');
    run('magick', fixture('mug.jpg'), '-resize', '90x70!', small);
    await open(page, 'image-upscaler', small);
    const fast = await keep(page, 'upscaled-fast');
    await option(page, 'Finest');
    await expect(page.getByTestId('save')).toBeDisabled();
    const fine = await keep(page, 'upscaled-fine');
    expect(identify(fine)[0]).toEqual(['PNG', '360', '280']);
    expect(apart(small, fine)).toBeLessThan(0.03);
    expect(apart(fast, fine, '-resize', '360x280!')).toBeGreaterThan(0.001);
  });

  test('see-through parts stay see-through, and turn white in a JPG', async ({ page }) => {
    const logo = join(OUT, 't-logo.png');
    run('magick', '-size', '300x200', 'xc:none', '-fill', '#0d776a', '-draw', 'circle 150,100 150,30', logo);
    await open(page, 'image-upscaler', logo);
    const out = await keep(page, 'upscaled-logo');
    expect(identify(out)[0]).toEqual(['PNG', '1200', '800']);
    expect(mean(out, '200x200+0+0', 'A')).toBeLessThan(0.005);
    expect(mean(out, '200x200+500+300', 'A')).toBeGreaterThan(0.995);
    // The edge has the color of the circle, and no dark line around it.
    const onWhite = join(OUT, 't-logo-white.png');
    run('magick', out, '-background', 'white', '-flatten', onWhite);
    const darkest = run('magick', onWhite, '-colorspace', 'Gray', '-format', '%[fx:minima]', 'info:'), circle = run('magick', logo, '-crop', '20x20+140+90', '-alpha', 'off', '-colorspace', 'Gray', '-format', '%[fx:mean]', 'info:');
    expect(Number(darkest)).toBeGreaterThan(Number(circle) - 0.06);
    await page.getByLabel('Save as').selectOption('jpg');
    expect(mean(await keep(page, 'upscaled-logo'), '200x200+0+0')).toBeGreaterThan(0.99);
    await expect(page.getByText('Transparent areas were filled with white')).toBeVisible();
  });

  test('pictures that are large already are explained', async ({ page }) => {
    const [huge, wide] = [join(OUT, 't-huge.png'), join(OUT, 't-wide.png')];
    run('magick', '-size', '6000x4000', 'xc:#4a6', huge);
    run('magick', '-size', '4200x40', 'gradient:#246-#acf', wide);
    await open(page, 'image-upscaler', huge);
    await expect(page.getByRole('alert')).toContainText('This picture is large already: 6000 × 4000 pixels.', { timeout: 40_000 });
    await expect(page.getByTestId('save')).toBeDisabled();
    await page.getByRole('button', { name: 'Start over' }).click();
    await add(page, wide);
    await option(page, '4×');
    await expect(page.getByText('This picture is large already, so you get 8400 × 80 pixels')).toBeVisible({ timeout: 20_000 });
    expect(identify(await keep(page, 'upscaled-wide'))[0]).toEqual(['PNG', '8400', '80']);
  });

  test('several pictures are done one after the other, also when the size changes meanwhile', async ({ page }) => {
    const names = ['a', 'b', 'c'].map((n, i) => { const f = join(OUT, `t-many-${n}.png`); run('magick', fixture('mug.jpg'), '-resize', `${100 + i * 20}x80!`, f); return f; });
    await open(page, 'image-upscaler', ...names, 'photo.heic');
    await page.waitForTimeout(150);
    await option(page, '2×');
    const zip = await keep(page, 'upscaled-many');
    expect(run('unzip', '-Z1', zip).trim().split('\n').sort()).toEqual(['photo-upscaled.jpg', 't-many-a-upscaled.png', 't-many-b-upscaled.png', 't-many-c-upscaled.png']);
    run('unzip', '-o', '-d', OUT, zip);
    expect(['t-many-a-upscaled.png', 't-many-c-upscaled.png', 'photo-upscaled.jpg'].map((f) => identify(join(OUT, f))[0].slice(1).join('x'))).toEqual(['200x160', '280x160', '640x480']);
  });

  test('tiles fit together without a visible line', async ({ page }) => {
    const slope = join(OUT, 't-slope.png');
    run('magick', '-size', '420x420', 'gradient:#103050-#e0b070', '-rotate', '90', slope);
    await open(page, 'image-upscaler', slope);
    const out = await keep(page, 'upscaled-slope');
    expect(identify(out)[0]).toEqual(['PNG', '1680', '1680']);
    // Compared with a smooth enlargement, no place is off by more than 4 of 255 steps.
    expect(Number(run('magick', out, '(', slope, '-filter', 'Triangle', '-resize', '400%', ')', '-compose', 'Difference', '-composite', '-shave', '8x8', '-colorspace', 'Gray', '-format', '%[fx:maxima]', 'info:'))).toBeLessThan(4 / 255);
  });
});

test.describe('Video and sound', () => {
  test('a video is made to fit a size', async ({ page }) => {
    await open(page, 'compress-video', 'moving.mp4');
    await page.getByTestId('limit').fill('0.5');
    await page.getByTestId('start').click();
    const out = await keep(page, 'video-small');
    expect(size(out)).toBeLessThanOrEqual(500_000);
    expect(size(out)).toBeGreaterThan(250_000);
    expect(Math.abs(length(out) - 8)).toBeLessThan(0.2);
    expect(probe(out).streams.map((s) => s.codec_name).sort()).toEqual(['aac', 'h264']);
    decodes(out);
  });

  test('a video is cut at the exact moment', async ({ page }) => {
    await open(page, 'trim-video', 'moving.mp4');
    await page.getByTestId('start').fill('2.5');
    await page.getByTestId('end').fill('0:06');
    await page.getByTestId('end').press('Enter');
    await expect(page.getByTestId('save')).toContainText('0:03.5');
    const out = await keep(page, 'cut');
    expect(Math.abs(length(out) - 3.5)).toBeLessThan(0.12);
    expect(probe(out).streams.map((s) => s.codec_name)).toEqual(['h264', 'aac']);
    decodes(out);
    // The first frame has to be the one at 2.5 seconds.
    expect(size(out) / 3.5).toBeLessThan((size(fixture('moving.mp4')) / 8) * 1.7);
    const still = (file: string, at: string, to: string) => { run('ffmpeg', '-v', 'error', '-y', '-ss', at, '-i', file, '-frames:v', '1', join(OUT, to)); return join(OUT, to); };
    expect(Number(run('magick', still(fixture('moving.mp4'), '2.5', 't-frame-a.png'), still(out, '0', 't-frame-b.png'), '-metric', 'RMSE', '-compare', '-format', '%[distortion]', 'info:'))).toBeLessThan(0.09);
    await option(page, 'Instant');
    const fast = await keep(page, 'instant');
    expect(length(fast)).toBeGreaterThan(3.4);
    expect(length(fast)).toBeLessThan(4.8);
    // Copied, not made again: the bitrate stays the same.
    expect(size(fast) / length(fast) / (size(fixture('moving.mp4')) / 8)).toBeGreaterThan(0.75);
    expect(probe(fast).streams.map((s) => s.codec_name)).toEqual(['h264', 'aac']);
  });

  for (const name of ['mp4', 'mov', 'webm', 'mkv', 'avi', 'wmv', 'flv', '3gp', 'mpg']) test(`the sound of ${name} files is taken out, and the picture stays`, async ({ page }) => {
    const source = fixture(`clip.${name}`);
    await open(page, 'mute-video', source);
    const out = await keep(page, `muted-${name}`);
    expect(probe(out).streams.map((s) => s.codec_type)).toEqual(['video']);
    expect(Math.abs(length(out) - length(source))).toBeLessThan(0.3);
    decodes(out);
    expect(out.endsWith(name === 'mpg' ? '.mp4' : `.${name}`)).toBe(true);
    if (name === 'mpg') return;
    // Every picture is the same as before, down to the last bit.
    const frames = (path: string) => run('ffmpeg', '-v', 'error', '-i', path, '-map', '0:v:0', '-fps_mode', 'passthrough', '-f', 'framemd5', '-').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').at(-1)!.trim());
    expect(frames(out)).toEqual(frames(source));
  });

  test('a video without sound says so', async ({ page }) => {
    await open(page, 'mute-video', 'silent.mp4');
    await expect(page.getByText('This video has no sound already.')).toBeVisible();
  });

  test('a video filmed upright stays upright', async ({ page }) => {
    const upright = join(OUT, 't-upright.mp4');
    run('ffmpeg', '-v', 'error', '-y', '-display_rotation', '90', '-i', fixture('moving.mp4'), '-t', '3', '-c', 'copy', upright);
    const shape = (path: string) => { run('ffmpeg', '-v', 'error', '-y', '-i', path, '-frames:v', '1', `${path}.png`); return identify(`${path}.png`)[0].slice(1).map(Number); };
    await open(page, 'trim-video', upright);
    await page.getByTestId('start').fill('0.7');
    await page.getByTestId('start').press('Enter');
    expect(shape(await keep(page, 'upright-cut'))).toEqual([720, 1280]);
    await open(page, 'compress-video', upright);
    await page.getByTestId('limit').fill('0.2');
    await page.getByTestId('start').click();
    const [w, h] = shape(await keep(page, 'upright-small'));
    expect(Math.abs(w / h - 720 / 1280)).toBeLessThan(0.02);
  });

  test('handles move with the mouse and the arrow keys', async ({ page }) => {
    await open(page, 'trim-audio', 'tone.mp3');
    const start = page.getByRole('slider', { name: 'Start' }), end = page.getByRole('slider', { name: 'End' });
    await start.focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('start')).toHaveValue('0:00.50');
    const [at, rail] = [(await end.boundingBox())!, (await page.locator('.rail').boundingBox())!];
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(rail.x + rail.width * 0.75, at.y + 10, { steps: 5 });
    await page.mouse.up();
    await expect(page.getByTestId('end')).toHaveValue(/0:01\.5/);
    const out = await keep(page, 'sound');
    expect(out).toMatch(/mp3$/);
    expect(Math.abs(length(out) - 1)).toBeLessThan(0.12);
    decodes(out);
  });

  test('an MP3 is copied when only its end is cut, and does not get much larger otherwise', async ({ page }) => {
    const rate = (path: string) => Number(run('ffprobe', '-v', 'error', '-show_entries', 'stream=bit_rate', '-of', 'csv=p=0', path));
    const talk = join(OUT, 't-talk.mp3');
    run('ffmpeg', '-v', 'error', '-y', '-stream_loop', '3', '-i', fixture('tone.wav'), '-t', '5', '-b:a', '64k', talk);
    await open(page, 'trim-audio', talk);
    await page.getByTestId('end').fill('4');
    await page.getByTestId('end').press('Enter');
    expect(rate(await keep(page, 'talk-end'))).toBe(64_000);
    await page.getByTestId('start').fill('1');
    await page.getByTestId('start').press('Enter');
    const out = await keep(page, 'talk-start');
    expect(rate(out)).toBe(96_000);
    expect(Math.abs(length(out) - 3)).toBeLessThan(0.12);
  });

  test('files the browser cannot play are converted first', async ({ page }) => {
    await open(page, 'trim-video', 'moving.avi');
    await expect(page.getByTestId('end')).toHaveValue(/0:0[23]\.\d/, { timeout: 50_000 });
    await page.getByTestId('end').fill('1');
    await page.getByTestId('end').press('Enter');
    const out = await keep(page, 'from-avi');
    expect(out).toMatch(/mp4$/);
    expect(Math.abs(length(out) - 1)).toBeLessThan(0.12);
    await open(page, 'trim-audio', 'tone.wma');
    await expect(page.getByTestId('end')).toHaveValue(/0:0[12]\.\d/, { timeout: 50_000 });
  });

  test('a piece is taken out of the middle, and the rest is joined', async ({ page }) => {
    await open(page, 'trim-video', 'moving.mp4');
    await page.getByTestId('take-out').click();
    // The second part is chosen now. The first one ends where the line is.
    await page.getByTestId('start').fill('6');
    await page.getByTestId('start').press('Enter');
    await page.getByRole('slider', { name: 'End of part 1' }).click({ force: true });
    await page.getByTestId('end').fill('2');
    await page.getByTestId('end').press('Enter');
    await expect(page.getByText('2 parts, joined')).toBeVisible();
    const out = await keep(page, 'joined');
    expect(Math.abs(length(out) - 4)).toBeLessThan(0.15);
    expect(probe(out).streams.map((s) => s.codec_name).sort()).toEqual(['aac', 'h264']);
    decodes(out);
    // Three seconds into the result is one second into the second part.
    const still = (file: string, at: string, to: string) => { run('ffmpeg', '-v', 'error', '-y', '-ss', at, '-i', file, '-frames:v', '1', join(OUT, to)); return join(OUT, to); };
    const differs = (a: string, b: string) => Number(run('magick', a, b, '-metric', 'RMSE', '-compare', '-format', '%[distortion]', 'info:'));
    const seen = still(out, '3', 't-join-b.png');
    expect(differs(still(fixture('moving.mp4'), '7', 't-join-a.png'), seen)).toBeLessThan(0.1);
    await page.getByRole('button', { name: 'Put this piece back' }).click();
    await expect(page.getByTestId('save')).toContainText('0:08');
  });

  test('a clip is cropped for a story, made faster, and saved as a GIF or sound', async ({ page }) => {
    await open(page, 'trim-video', 'moving.mp4');
    await page.getByTestId('end').fill('4');
    await page.getByTestId('end').press('Enter');
    await page.getByTestId('shape-9:16').click();
    await page.getByRole('button', { name: '2×' }).click();
    const story = await keep(page, 'story');
    const video = probe(story).streams.find((s) => s.codec_name === 'h264') as unknown as { width: number; height: number };
    expect(video.height).toBe(720);
    expect(Math.abs(video.width / video.height - 9 / 16)).toBeLessThan(0.01);
    expect(Math.abs(length(story) - 2)).toBeLessThan(0.12);
    decodes(story);
    await page.getByTestId('target').selectOption('gif');
    const gif = await keep(page, 'clip');
    expect(gif).toMatch(/gif$/);
    expect(Math.abs(length(gif) - 2)).toBeLessThan(0.2);
    await page.getByTestId('target').selectOption('mp3');
    const sound = await keep(page, 'clip-sound');
    expect(probe(sound).streams.map((s) => s.codec_name)).toEqual(['mp3']);
    expect(Math.abs(length(sound) - 2)).toBeLessThan(0.12);
  });

  test('sound fades in and out, and a faster one keeps its pitch', async ({ page }) => {
    const peak = (path: string, from: string, to: string) => Number(/max_volume: (-?[\d.]+)/.exec(run('sh', '-c', `ffmpeg -hide_banner -ss ${from} -to ${to} -i "${path}" -af volumedetect -f null - 2>&1`))![1]);
    await open(page, 'trim-audio', 'tone.wav');
    await page.getByLabel('Fade in').selectOption('1');
    await page.getByLabel('Fade out').selectOption('0.5');
    const faded = await keep(page, 'faded');
    expect(peak(faded, '0', '0.1')).toBeLessThan(peak(faded, '1.1', '1.4') - 15);
    expect(peak(faded, '1.95', '2')).toBeLessThan(peak(faded, '1.1', '1.4') - 15);
    await page.getByLabel('Fade in').selectOption('0');
    await page.getByLabel('Fade out').selectOption('0');
    await page.getByRole('button', { name: '2×' }).click();
    const fast = await keep(page, 'fast');
    expect(Math.abs(length(fast) - 1)).toBeLessThan(0.05);
    // The tone has 440 waves a second, before and after.
    const waves = (path: string) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-ss', '0.2', '-t', '0.5', '-i', path, '-ac', '1', '-ar', '44100', '-f', 's16le', '-']); let n = 0; for (let i = 2; i < b.length; i += 2) if (b.readInt16LE(i - 2) < 0 && b.readInt16LE(i) >= 0) n++; return n * 2; };
    expect(Math.abs(waves(fixture('tone.wav')) - 440)).toBeLessThan(6);
    expect(Math.abs(waves(fast) - 440)).toBeLessThan(6);
  });

  for (const name of ['m4a', 'wav', 'ogg', 'opus', 'flac', 'aac']) test(`${name} files are cut and keep their format`, async ({ page }) => {
    await open(page, 'trim-audio', `tone.${name}`);
    await page.getByTestId('end').fill('1');
    await page.getByTestId('end').press('Enter');
    const out = await keep(page, `sound-${name}`);
    expect(Math.abs(length(out) - 1)).toBeLessThan(0.15);
    decodes(out);
  });
});

test.describe('Ways in and out', () => {
  test('names with special letters survive in the ZIP file', async ({ page }) => {
    const names = ['Výlet ’26', '写真'].map((n) => { const f = join(OUT, `${n}.jpg`); run('magick', fixture('photo.jpg'), f); return f; });
    await open(page, 'compress-image', ...names);
    const zip = await keep(page, 'names');
    // Programs on Linux only read such names correctly when the file says that it comes from Unix.
    expect(run('python3', '-I', '-c', 'import sys, zipfile\nfor i in zipfile.ZipFile(sys.argv[1]).infolist(): print(i.create_system, i.filename)', zip).trim().split('\n').sort()).toEqual([expect.stringMatching(/^3 Výlet ’26.*\.jpg$/), expect.stringMatching(/^3 写真.*\.jpg$/)]);
  });

  test('a result goes on to the next tool, and to a converter', async ({ page }) => {
    await open(page, 'merge-pdf', 'text.pdf', 'pages.pdf');
    await expect(page.locator('.files [data-sort]')).toHaveCount(2);
    await page.getByRole('button', { name: 'Split PDF' }).click();
    await expect(page).toHaveURL(/split-pdf$/);
    await expect(page.getByText('8 pages')).toBeVisible();
    await open(page, 'trim-audio', 'tone.wav');
    await page.getByRole('button', { name: 'WAV to MP3' }).click();
    await expect(page).toHaveURL(/wav-to-mp3$/);
    await expect(page.getByTestId('convert-audio')).toContainText('MP3');
  });

  test('files added to the converter can be taken to a tool', async ({ page }) => {
    await page.goto('/');
    await add(page, 'pages.pdf');
    await page.getByRole('button', { name: 'Sign PDF' }).click();
    await expect(page).toHaveURL(/sign-pdf$/);
    await expect(page.locator('.column [data-page]')).toHaveCount(6);
  });

  test('wrong files are explained, and search finds tools', async ({ page }) => {
    await open(page, 'merge-pdf', 'tone.mp3');
    await expect(page.getByText('It is a MP3 file').or(page.getByText('It is an MP3 file'))).toBeVisible();
    await page.goto('/');
    await page.getByRole('searchbox').fill('ocr');
    await expect(page.locator('.results a[href="/image-to-text"]')).toBeVisible();
    await page.getByRole('searchbox').fill('shrink pdf');
    await page.locator('.results a[href="/compress-pdf"]').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Make a\sPDF smaller/);
  });

  test('the tools work without asking any other site', async ({ page, baseURL }) => {
    const away: string[] = [];
    page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(baseURL!)) away.push(r.url()); });
    await open(page, 'image-to-text', 'letter.png');
    await expect(page.getByTestId('text')).toBeVisible({ timeout: 40_000 });
    for (const slug of ['remove-background', 'image-upscaler']) {
      await open(page, slug, 'photo.jpg');
      await expect(page.getByTestId('save')).toBeEnabled({ timeout: 40_000 });
    }
    expect(away).toEqual([]);
  });
});
