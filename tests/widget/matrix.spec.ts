/** Converts one sample of every format to every format offered for it, through the widget on another website. */
import { statSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { FORMATS, targetsFor } from '../../src/lib/formats.ts';
import { fixture, verify } from '../helpers.ts';
import { host, put, received, store } from './host.ts';

const NAMES: Record<string, string> = { gif: 'anim.gif', svg: 'drawing.svg', ico: 'icon.ico', md: 'doc.md', html: 'page.html', txt: 'notes.txt', docx: 'word.docx', epub: 'book.epub', pdf: 'text.pdf', xlsx: 'book.xlsx', csv: 'table.csv', tsv: 'table.tsv' };
const sample = (f: string) => NAMES[f] ?? `${{ image: 'photo', video: 'clip', audio: 'tone', document: 'doc', data: 'data' }[FORMATS[f].kind]}.${f}`;

for (const from of Object.keys(FORMATS).filter((f) => f !== 'amr'))
  test(`${from} to everything`, async ({ page }) => {
    await host(page, `<pleat-converter from="${from}" to="${targetsFor(from)[0]}"></pleat-converter>`);
    await put(page, sample(from));
    const failures: string[] = [];
    for (const to of targetsFor(from)) {
      try {
        // Files stay in the widget when the website changes its options.
        const done = page.evaluate((to) => new Promise<number>((ok) => {
          const w = document.querySelector('pleat-converter')!;
          if (w.getAttribute('to') === to) return ok(0);
          w.addEventListener('converted', (e) => ok((e as CustomEvent).detail.failed), { once: true });
          w.setAttribute('to', to);
        }), to);
        expect(await done, 'failed files').toBe(0);
        const got = await received(page);
        expect(got.length).toBeGreaterThan(0);
        // A file that is in the right format already is passed on as it is.
        if (to === from) expect(got[0].size).toBe(statSync(fixture(sample(from))).size);
        else for (const g of got.slice(0, 2)) verify(store(g, from), to);
      } catch (e) {
        failures.push(`${from} to ${to}: ${(e as Error).message.slice(0, 300)}`);
      }
    }
    if (failures.length) throw new Error(failures.join('\n\n'));
  });
