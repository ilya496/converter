/** Reading text in pictures, with Tesseract. Its files come from this site, like everything else. */
import type { Worker as Reader, Page } from 'tesseract.js';
import { LANGUAGES } from '../languages.ts';

const root = () => new URL(`${import.meta.env.BASE_URL}${__OCR__}`, location.href).href;

export interface Word { text: string; sure: number; x: number; y: number; w: number; h: number; /** Where it is in the text, with and without the original line breaks. */ at: number; flow: number }
export interface Reading { text: string; joined: string; words: Word[]; sure: number; layer?: ArrayBuffer }

/** How many pages are read at the same time. */
export const lanes = () => Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 4) / 3)));
/** The language of the browser, if it can be read. */
export const likely = () => { const wish = (navigator.languages[0] ?? '').slice(0, 2); return Object.entries(LANGUAGES).find(([, [, code]]) => code === wish)?.[0] ?? 'eng'; };

let early: Readers | null = null;
export function warm() { early ??= new Readers(likely(), lanes()).warm(); }
/** Readers for a language, the ones that were started early if they fit. */
export function readersFor(lang: string, report: Readers['report']): Readers {
  const mine = early?.lang === lang ? early : new Readers(lang, lanes());
  if (early && early !== mine) early.stop();
  early = null;
  mine.report = report;
  return mine;
}

/** A few readers side by side, all for one language. */
export class Readers {
  #all: Promise<Reader>[] = [];
  #free: Reader[] = [];
  #wait: ((r: Reader) => void)[] = [];
  #dead = false;
  /** Progress of each reader's current page. */
  #hear = new Map<number, (p: number) => void>();
  report: (stage: string, progress: number | null) => void = () => {};
  constructor(public lang: string, private max: number) {}

  /** Starts the first reader before there is anything to read. */
  warm() {
    if (!this.#all.length) { const made = this.#make(0); this.#all.push(made); made.then((r) => this.#hand(r), () => { this.#all = []; }); }
    return this;
  }
  #hand(r: Reader) { if (this.#dead) return; const next = this.#wait.shift(); if (next) next(r); else this.#free.push(r); }

  async #get(): Promise<Reader> {
    const free = this.#free.pop();
    if (free) return free;
    if (this.#all.length < this.max) {
      const id = this.#all.length;
      const made = this.#make(id);
      this.#all.push(made);
      return made;
    }
    return new Promise((ok) => this.#wait.push(ok));
  }
  async #make(id: number): Promise<Reader> {
    const { createWorker } = (await import('tesseract.js')).default;
    const reader = await createWorker(this.lang, 1, {
      workerPath: `${root()}/worker.min.js`, corePath: root(), langPath: root(), workerBlobURL: false, cacheMethod: 'none', gzip: true,
      logger: (m: { status: string; progress: number }) => {
        if (m.status === 'recognizing text') this.#hear.get(id)?.(m.progress);
        else if (!id) this.report('Getting the reading engine (one time, about 5 MB)', /loading/.test(m.status) ? m.progress || null : null);
      },
      errorHandler: (e: unknown) => console.warn(e),
    });
    // Without this it takes the whole picture for one paragraph and skips titles.
    await reader.setParameters({ tessedit_pageseg_mode: '3' as import('tesseract.js').PSM });
    (reader as Reader & { id2: number }).id2 = id;
    return reader;
  }

  async read(image: Blob, progress: (p: number) => void): Promise<Reading> {
    const reader = await this.#get();
    const id = (reader as Reader & { id2: number }).id2;
    this.#hear.set(id, progress);
    try {
      const { data } = await reader.recognize(image, { pdfTextOnly: true, rotateAuto: false }, { text: true, blocks: true, pdf: true });
      return digest(data);
    } finally {
      this.#hear.delete(id);
      this.#hand(reader);
    }
  }
  stop() {
    this.#dead = true;
    for (const r of this.#all) void r.then((x) => x.terminate(), () => {});
  }
}

interface Row { words: Word[]; left: number; right: number; base: number; height: number }
const LIST = /^([-–•*▪◦]|\d{1,2}[.)]|[a-z][.)])$/i;
/** Lines that stand below each other. */
const together = (a: Row, b: Row) => b.base > a.base && Math.abs(a.left - b.left) < 5 * Math.max(a.height, b.height) && b.left < a.right && a.left < b.right;

/**
 * Two versions of the text: one with the lines as they are in the picture, one that flows like a letter.
 * Tesseract often takes each line for a paragraph of its own, so the paragraphs are found from the distances here.
 */
function digest(page: Page): Reading {
  const rows: Row[] = [];
  for (const block of page.blocks ?? []) for (const par of block.paragraphs) for (const line of par.lines) {
    const words = line.words.filter((w) => w.text.trim()).map((w) => ({ text: w.text, sure: w.confidence, x: w.bbox.x0, y: w.bbox.y0, w: w.bbox.x1 - w.bbox.x0, h: w.bbox.y1 - w.bbox.y0, at: 0, flow: 0 }));
    // The middle of the baseline, because photos are rarely straight.
    if (words.length) rows.push({ words, left: line.bbox.x0, right: line.bbox.x1, base: (line.baseline.y0 + line.baseline.y1) / 2, height: line.rowAttributes?.rowHeight || line.bbox.y1 - line.bbox.y0 });
  }
  const step = (i: number) => (rows[i].base - rows[i - 1].base) / Math.max(rows[i].height, rows[i - 1].height);
  const steps = rows.flatMap((r, i) => (i && together(rows[i - 1], r) ? [step(i)] : [])).sort((a, b) => a - b);
  const usual = Math.min(2.2, steps[steps.length >> 2] ?? 0);
  let text = '', joined = '';
  rows.forEach((r, i) => {
    const last = rows[i - 1];
    if (last) {
      const gap = !together(last, r) || step(i) > usual * 1.3 || r.height > last.height * 1.4 || last.height > r.height * 1.4;
      // A line that stops early was ended on purpose, as in an address or a list.
      let from = i - 1, to = i;
      while (from > 0 && together(rows[from - 1], rows[from])) from--;
      while (to + 1 < rows.length && together(rows[to], rows[to + 1])) to++;
      const column = rows.slice(from, to + 1), left = Math.min(...column.map((g) => g.left)), right = Math.max(...column.map((g) => g.right));
      const first = r.words[0];
      const ended = right - last.right > first.w + (right - left) * 0.04 || LIST.test(first.text);
      const cut = /\p{L}[-‐]$/u.test(joined) && /^\p{Ll}/u.test(first.text);
      text += gap ? '\n\n' : '\n';
      if (gap) joined += '\n\n';
      else if (ended) joined += '\n';
      else if (cut) joined = joined.slice(0, -1);
      else joined += ' ';
    }
    r.words.forEach((w, n) => {
      if (n) { text += ' '; joined += ' '; }
      w.at = text.length;
      w.flow = joined.length;
      text += w.text;
      joined += w.text;
    });
  });
  return { text, joined, words: rows.flatMap((r) => r.words), sure: page.confidence, layer: page.pdf ? new Uint8Array(page.pdf).buffer : undefined };
}
