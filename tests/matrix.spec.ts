/** Converts one sample of every input format to every format offered for it. */
import { test } from '@playwright/test';
import { targetsFor } from '../src/lib/formats.ts';
import { add, convertAndSave, fixture, verify } from './helpers.ts';

const SAMPLES: Record<string, string> = {
  jpg: 'photo.jpg', png: 'photo.png', webp: 'photo.webp', avif: 'photo.avif', heic: 'photo.heic', svg: 'drawing.svg', bmp: 'photo.bmp', tiff: 'photo.tiff', ico: 'icon.ico', gif: 'anim.gif',
  mp4: 'clip.mp4', mov: 'clip.mov', webm: 'clip.webm', mkv: 'clip.mkv', avi: 'clip.avi', wmv: 'clip.wmv', flv: 'clip.flv', mpg: 'clip.mpg', '3gp': 'clip.3gp',
  mp3: 'tone.mp3', wav: 'tone.wav', m4a: 'tone.m4a', ogg: 'tone.ogg', flac: 'tone.flac', opus: 'tone.opus', aac: 'tone.aac', wma: 'tone.wma', aiff: 'tone.aiff',
  md: 'doc.md', html: 'page.html', txt: 'notes.txt', docx: 'word.docx', epub: 'book.epub', pdf: 'text.pdf',
  csv: 'table.csv', tsv: 'table.tsv', json: 'data.json', xml: 'data.xml', yaml: 'data.yaml', toml: 'data.toml', xlsx: 'book.xlsx',
};

for (const [from, file] of Object.entries(SAMPLES)) {
  test(`${from} to everything`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => {
      // Firefox hands mediabunny one empty audio block at the start. It is harmless: the sound is complete.
      if (!/AudioData.copyTo: Frame offset of 0/.test(String(e))) errors.push(String(e));
    });
    await page.goto('/');
    await add(page, fixture(file));
    const failures: string[] = [];
    for (const to of targetsFor(from)) {
      try {
        verify(await convertAndSave(page, to, `${from}-to-${to}`), to);
      } catch (e) {
        failures.push(`${from} to ${to}: ${(e as Error).message.slice(0, 400)}`);
      }
    }
    if (failures.length || errors.length) throw new Error([...failures, ...errors].join('\n\n'));
  });
}
