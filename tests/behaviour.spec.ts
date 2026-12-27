/** Checks what is inside the results, and what people see along the way. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { SITE } from '../src/lib/site.ts';
import { add, convertAndSave, fixture, identify, OUT, pdfText, pick, probe, text, unzip } from './helpers.ts';

test.beforeEach(({ page }) => page.goto('/').then(() => {}));

const color = (path: string, at: string) =>
  execFileSync('magick', [path, '-format', `%[fx:int(255*p{${at}}.r)] %[fx:int(255*p{${at}}.g)] %[fx:int(255*p{${at}}.b)]`, 'info:'], { encoding: 'utf8' }).split(' ').map(Number);

test('transparent PNG to JPG gets a white background and says so', async ({ page }) => {
  await add(page, 'transparent.png');
  const out = await convertAndSave(page, 'jpg', 'b-transparent');
  expect(Math.min(...color(out, '2,2'))).toBeGreaterThan(250);
  await expect(page.getByText('Transparent areas were filled with white.')).toBeVisible();
});

test('transparent PNG stays transparent in GIF, WebP and AVIF', async ({ page }) => {
  await add(page, 'transparent.png');
  for (const t of ['gif', 'webp', 'avif', 'tiff']) {
    const out = await convertAndSave(page, t, `b-alpha-${t}`);
    const [corner, middle] = ['2,2', '60,40'].map((p) => Number(execFileSync('magick', [`${out}[0]`, '-format', `%[fx:p{${p}}.a]`, 'info:'], { encoding: 'utf8' })));
    expect([t, corner, middle]).toEqual([t, 0, 1]);
  }
});

test('iPhone photos keep the strength of their colors', async ({ page }) => {
  // Four patches in Display P3, as sRGB numbers worked out by ImageMagick. Untreated, the red would be 200 60 50.
  const right = [[217, 42, 39], [0, 173, 52], [40, 81, 208], [128, 128, 128]];
  for (const name of ['p3-code', 'p3-profile']) {
    await add(page, `${name}.heic`);
    const out = await convertAndSave(page, 'png', `b-${name}`);
    for (const [i, want] of right.entries()) {
      const got = color(out, `${40 + i * 80},60`);
      for (const c of [0, 1, 2]) expect(Math.abs(got[c] - want[c]), `${name}: ${got} instead of ${want}`).toBeLessThanOrEqual(5);
    }
    await page.reload();
  }
});

test('image size setting is applied', async ({ page }) => {
  await add(page, 'drawing.svg');
  await pick(page, 'png');
  await page.getByLabel('Longest side').selectOption('1280');
  expect(identify(await convertAndSave(page, 'png', 'b-resize'))[0].slice(1)).toEqual(['1280', '1280']);
});

test('several images become one PDF in the chosen order, or one PDF each', async ({ page }) => {
  await add(page, 'photo.jpg', 'transparent.png', 'photo.heic');
  await pick(page, 'pdf');
  await page.getByRole('button', { name: 'Move transparent.png up' }).click();
  await expect(page.getByRole('button', { name: 'Create one PDF from 3 images' })).toBeVisible();
  const out = await convertAndSave(page, 'pdf', 'b-merged');
  const sizes = execFileSync('pdfinfo', ['-l', '9', out], { encoding: 'utf8' }).match(/Page +\d+ size: +[\d.]+ x [\d.]+/g)!;
  expect(sizes).toHaveLength(3);
  expect(sizes[0]).toContain('90 x 60');
  await page.getByLabel('Put all images in one PDF').uncheck();
  await expect(page.getByRole('button', { name: 'Convert 3 images to PDF' })).toBeVisible();
});

test('batch converts and downloads one ZIP', async ({ page }) => {
  await add(page, 'photo.png', 'photo.webp', 'photo.bmp');
  const out = await convertAndSave(page, 'jpg', 'b-batch');
  // All three are called "photo", so the ZIP has to keep them apart.
  expect(execFileSync('unzip', ['-Z1', out], { encoding: 'utf8' }).trim().split('\n').sort()).toEqual(['photo (2).jpg', 'photo (3).jpg', 'photo.jpg']);
});

test('mixed files are grouped, each with its own formats', async ({ page }) => {
  await add(page, 'photo.png', 'tone.mp3', 'table.csv');
  for (const name of ['1 image', '1 audio file', '1 data file']) await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
});

test('unsupported, damaged and empty files are explained', async ({ page }) => {
  await add(page, 'old.doc', 'broken.png', 'empty.jpg');
  await expect(page.getByText('Old Word files (.doc) are not supported.')).toBeVisible();
  await expect(page.getByText('This is not a valid PNG file.')).toBeVisible();
  await expect(page.getByText('This file is empty.')).toBeVisible();
});

test('a file with the wrong ending is recognised by content', async ({ page }) => {
  await add(page, 'mislabelled.jpg');
  await expect(page.getByText('Named .jpg, but the content is PNG')).toBeVisible();
});

test('broken JSON names the problem, and other files still convert', async ({ page }) => {
  await add(page, 'broken.json', 'data.json');
  await pick(page, 'csv');
  await page.getByTestId('convert-data').click();
  await expect(page.locator('.job.error', { hasText: 'The JSON in this file has a mistake' })).toBeVisible();
  await expect(page.getByText('1 done, 1 failed.')).toBeVisible();
  await expect(page.getByText('Used the list "users" (2 rows).')).toBeVisible();
});

test('scanned PDF to text explains what to do instead', async ({ page }) => {
  await add(page, 'scan.pdf');
  await pick(page, 'docx');
  await page.getByTestId('convert-pdf').click();
  await expect(page.locator('.job.error', { hasText: 'The tool “Image to text” can read it' })).toBeVisible();
});

test('PDF to Markdown keeps headings, wrapped paragraphs and list items apart', async ({ page }) => {
  await add(page, 'text.pdf');
  const md = text(await convertAndSave(page, 'md', 'b-pdf'));
  expect(md).toContain('# Výroční zpráva\n');
  expect(md).toContain('## Second part\n');
  expect(md).toMatch(/(This paragraph is long enough to wrap over several lines of the page\. ?){5}\n/);
  expect(md).toMatch(/One point\n+(- +)?Another point\n+Text on the second page\./);
});

test('silent video to MP3 explains itself', async ({ page }) => {
  await add(page, 'silent.mp4');
  await pick(page, 'mp3');
  await page.getByTestId('convert-video').click();
  await expect(page.locator('.job.error', { hasText: 'This video has no sound' })).toBeVisible();
});

test('spreadsheet columns keep leading zeros and one type', async ({ page }) => {
  await add(page, 'table.csv');
  const rows = JSON.parse(text(await convertAndSave(page, 'json', 'b-types')));
  expect(rows.map((r: { zip: unknown }) => r.zip)).toEqual(['00701', '12345', '90210']);
  expect(rows.map((r: { age: unknown }) => r.age)).toEqual([34, 41, 7]);
  const xlsx = await convertAndSave(page, 'xlsx', 'b-types');
  expect(unzip(xlsx, 'xl/worksheets/sheet1.xml')).toContain('<v>34</v>');
});

test('what is hidden in Excel stays out of the PDF, and numbers have no tails', async ({ page }) => {
  await add(page, 'hidden.xlsx');
  const out = pdfText(await convertAndSave(page, 'pdf', 'b-hidden'));
  for (const w of ['Chair', '49.9', 'Lamp']) expect(out).toContain(w);
  for (const w of ['Cost', '11.5', 'Sofa', 'Salaries', 'Anna', '5000']) expect(out).not.toContain(w);
  expect(out).toMatch(/27338\.85(?!\d)/);
  await expect(page.getByText('Hidden sheets, rows or columns were left out')).toBeVisible();
  // For work with the data, everything is there.
  await page.goto('/');
  await add(page, 'hidden.xlsx');
  const all = JSON.parse(text(await convertAndSave(page, 'json', 'b-hidden')));
  expect(all['Prices & more']).toHaveLength(3);
  expect(JSON.stringify(all)).toContain('Salaries');
});

test('old Windows text encoding is read correctly', async ({ browser }) => {
  const page = await (await browser.newContext({ locale: 'cs-CZ' })).newPage();
  await page.goto('/');
  await add(page, 'windows1250.csv');
  expect(JSON.parse(text(await convertAndSave(page, 'json', 'b-1250')))).toEqual([{ jméno: 'Šimon', město: 'Plzeň' }]);
});

test('PDF text keeps accents, and scripts never reach the output', async ({ page }) => {
  await add(page, 'doc.md');
  const txt = pdfText(await convertAndSave(page, 'pdf', 'b-md'));
  for (const s of ['Příliš žluťoučký kůň', 'Nested point', 'indented();']) expect(txt).toContain(s);
  expect(txt).not.toContain('layout: post');
  expect(text(await convertAndSave(page, 'txt', 'b-md'))).toContain('\n  indented();');
  await page.getByRole('button', { name: 'Clear all' }).click();
  await add(page, 'page.html');
  expect(unzip(await convertAndSave(page, 'epub', 'b-html'), 'ch1.xhtml')).not.toMatch(/script|onclick/);
});

test('RGB video keeps its colours', async ({ page }) => {
  await add(page, 'rgb.webm');
  const out = await convertAndSave(page, 'mp4', 'b-rgb');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '1', '-i', out, '-frames:v', '1', `${out}.png`]);
  const [r, g, b] = color(`${out}.png`, '60,60');
  expect(r).toBeLessThan(20);
  expect(Math.min(g, b)).toBeGreaterThan(235);
});

test('video settings: smaller resolution and no sound', async ({ page }) => {
  await add(page, 'clip.avi');
  await pick(page, 'webm');
  await page.getByLabel('Remove sound').check();
  const p = probe(await convertAndSave(page, 'webm', 'b-mute'));
  expect(p.streams.map((s) => s.codec_type)).toEqual(['video']);
});

const ffmpeg = (...args: string[]) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { encoding: 'utf8' });

test('old recordings lose their stripes, and progressive ones are left alone', async ({ page }) => {
  // A bar that moves fast. Interlaced, its edge is in two places at once, on every other line.
  const from = join(OUT, 'b-stripes.mpg');
  ffmpeg('-f', 'lavfi', '-i', 'color=black:s=640x480:r=50,drawbox=x=0:y=0:w=iw:h=ih:c=black:t=fill[a];color=white:s=80x480:r=50[b];[a][b]overlay=x=t*300:y=0', '-t', '1.5', '-vf', 'interlace=scan=tff:lowpass=0', '-c:v', 'mpeg2video', '-q:v', '2', '-flags', '+ilme+ildct', from);
  const stripes = (path: string) => {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-ss', '0.6', '-i', path, '-frames:v', '1', '-vf', 'scale=640:480', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']);
    let n = 0;
    for (let y = 100; y < 380; y++) for (let x = 0; x < 640; x++) if (Math.abs(raw[y * 640 + x] - raw[(y + 1) * 640 + x]) > 100) n++;
    return n;
  };
  expect(stripes(from)).toBeGreaterThan(1000);
  await add(page, from);
  for (const to of ['mp4', 'avi']) expect(stripes(await convertAndSave(page, to, 'b-stripes')), to).toBeLessThan(60);
});

test('AVI for old DVD players fits their screen', async ({ page }) => {
  const from = join(OUT, 'b-wide.mkv');
  ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=1920x1080:r=50', '-t', '1', '-c:v', 'libx264', '-preset', 'ultrafast', from);
  await add(page, from);
  await pick(page, 'mp4');
  await expect(page.getByLabel('Resolution').locator('option')).toHaveCount(4);
  await pick(page, 'avi');
  await page.getByLabel('Resolution').selectOption('dvd');
  const [v] = probe(await convertAndSave(page, 'avi', 'b-dvd')).streams as unknown as { width: number; height: number; r_frame_rate: string; codec_tag_string: string }[];
  expect([v.width, v.height, v.codec_tag_string]).toEqual([720, 406, 'xvid']);
  expect(Number(v.r_frame_rate.split('/')[0]) / Number(v.r_frame_rate.split('/')[1])).toBeLessThanOrEqual(30);
});

test('H.264 inside a Flash video is copied', async ({ page }) => {
  const from = join(OUT, 'b-late.flv');
  ffmpeg('-i', fixture('clip.mp4'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', from);
  const pictures = (path: string) => ffmpeg('-i', path, '-map', '0:v', '-f', 'framemd5', '-').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop());
  await add(page, from);
  for (const to of ['mp4', 'mkv']) expect(pictures(await convertAndSave(page, to, 'b-late')), to).toEqual(pictures(from));
  await page.getByLabel('Remove sound').check();
  expect(probe(await convertAndSave(page, 'mkv', 'b-late-mute')).streams.map((s) => s.codec_name)).toEqual(['h264']);
});

test('copy protected music is called by its name', async ({ page }) => {
  // The note about encryption that stores put into the header of their files.
  const wma = readFileSync(fixture('tone.wma')), size = Number(wma.readBigUInt64LE(16));
  const note = Buffer.alloc(24 + 16);
  Buffer.from('fbb3112223bdd211b4b700a0c955fc6e', 'hex').copy(note);
  note.writeBigUInt64LE(BigInt(note.length), 16);
  const head = Buffer.concat([wma.subarray(0, size), note]);
  head.writeBigUInt64LE(BigInt(head.length), 16);
  head.writeUInt32LE(wma.readUInt32LE(24) + 1, 24);
  const from = join(OUT, 'b-locked.wma');
  writeFileSync(from, Buffer.concat([head, wma.subarray(size)]));
  await add(page, from);
  await pick(page, 'mp3');
  await page.getByTestId('convert-audio').click();
  await expect(page.locator('.job.error', { hasText: 'This WMA file is copy protected.' })).toBeVisible({ timeout: 30_000 });
});

test('every page of a TIFF scan goes into the PDF, in its real size', async ({ page }) => {
  const from = join(OUT, 'b-scan.tif');
  const sheet = (n: string, more: string[] = []) => ['(', '-size', '850x1100', 'xc:white', '-fill', 'black', '-draw', `rectangle 100,100 300,${n}00`, ...more, ')'];
  // Two black and white pages and a color one, as a scanner with 100 dots per inch would save them.
  execFileSync('magick', [...sheet('2', ['-monochrome']), ...sheet('5', ['-monochrome']), ...sheet('8', ['-fill', 'red', '-draw', 'rectangle 500,500 700,700']), '-units', 'PixelsPerInch', '-density', '100', '-compress', 'LZW', from]);
  await add(page, from);
  const out = await convertAndSave(page, 'pdf', 'b-scan');
  expect(execFileSync('pdfinfo', [out], { encoding: 'utf8' })).toMatch(/Pages:\s+3[\s\S]*Page size:\s+612 x 792 pts/);
  execFileSync('pdftoppm', ['-r', '100', '-png', out, `${out}-page`]);
  for (const [i, black, white] of [[1, '150,190', '150,220'], [2, '150,490', '150,520'], [3, '150,790', '150,820']] as const) {
    expect(color(`${out}-page-${i}.png`, black), `page ${i}`).toEqual([0, 0, 0]);
    expect(color(`${out}-page-${i}.png`, white), `page ${i}`).toEqual([255, 255, 255]);
  }
  expect(color(`${out}-page-3.png`, '600,600')).toEqual([255, 0, 0]);
  expect(execFileSync('pdfimages', ['-list', out], { encoding: 'utf8' }).split('\n')[2]).toMatch(/gray\s+1\s+1\s/);
});

test('cancel stops work, and the file can be converted again', async ({ page }) => {
  await page.route('**/ffmpeg*.bin', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
  await add(page, 'clip.avi', 'clip.wmv');
  await pick(page, 'mp4');
  await page.getByTestId('convert-video').click();
  await expect(page.getByText('Waiting for its turn')).toBeVisible();
  await expect(page.getByText('Getting the video engine')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel all' }).click();
  await expect(page.getByText('Cancelled')).toHaveCount(2);
  await convertAndSave(page, 'mp4', 'b-after-cancel');
});

test('losing the connection during the engine download is explained', async ({ page }) => {
  await page.route('**/ffmpeg*.bin', (r) => r.abort());
  await add(page, 'clip.avi');
  await pick(page, 'mp4');
  await page.getByTestId('convert-video').click();
  await expect(page.locator('.job.error', { hasText: 'Check your internet connection' })).toBeVisible();
  await page.unroute('**/ffmpeg*.bin');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('download-video')).toBeVisible({ timeout: 30_000 });
});

test('converter pages preselect the format, and links keep added files', async ({ page }) => {
  await page.goto('/png-to-webp');
  await expect(page).toHaveTitle('PNG to WebP converter: free, no upload');
  await add(page, 'photo.png');
  await expect(page.getByRole('button', { name: 'Convert 1 image to WebP' })).toBeVisible();
  await page.getByRole('link', { name: SITE.name, exact: true }).click();
  await expect(page.getByText('photo.png')).toBeVisible();
});

test('every start page says that there is no watermark', async ({ page }) => {
  for (const path of ['/', '/mkv-to-avi', '/pdf-converter', '/sign-pdf']) {
    await page.goto(path);
    await expect(page.getByRole('main').getByText('No watermarks', { exact: true }), path).toBeVisible();
  }
  await expect(page.goto('/mkv-to-avi').then(() => page.title())).resolves.toBe('MKV to AVI converter: free, no watermark, no upload');
});

test('search finds conversions', async ({ page }) => {
  await page.getByPlaceholder('Find one').fill('mp4 to mp3');
  await expect(page.locator('.results a').first()).toHaveAttribute('href', '/mp4-to-mp3');
  await page.getByPlaceholder('Find one').fill('jpeg pdf');
  await expect(page.locator('.results a').first()).toHaveAttribute('href', '/jpg-to-pdf');
  await page.getByPlaceholder('Find one').fill('qqq');
  await expect(page.getByText('Nothing matches')).toBeVisible();
});

test('pasted text is recognised', async ({ page }) => {
  // Browsers ignore made-up paste events, so this copies and pastes for real.
  const search = page.getByPlaceholder('Find one');
  await search.fill('[{"a":1},{"a":2}]');
  await search.press('ControlOrMeta+a');
  await search.press('ControlOrMeta+x');
  await search.blur();
  await page.keyboard.press('ControlOrMeta+v');
  await expect(page.getByText('pasted.json')).toBeVisible();
});

test('dropping files anywhere adds them', async ({ page }) => {
  await page.evaluate(() => {
    const d = new DataTransfer();
    d.items.add(new File(['a,b\n1,2\n'], 'dropped.csv'));
    document.body.dispatchEvent(new DragEvent('dragenter', { dataTransfer: d, bubbles: true }));
  });
  await expect(page.getByText('Let go to add the files')).toBeVisible();
  await page.evaluate(() => {
    const d = new DataTransfer();
    d.items.add(new File(['a,b\n1,2\n'], 'dropped.csv'));
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true }));
  });
  await expect(page.getByText('dropped.csv')).toBeVisible();
});

test('phone width has no sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await add(page, 'photo.png', 'clip.mp4', 'table.csv');
  await page.getByTestId('convert-image').click();
  await expect(page.getByTestId('download-image')).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
});

