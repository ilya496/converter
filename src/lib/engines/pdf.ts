import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { aborted, ConvertError, type Ctx, type Output, type Settings, type Source } from '../types.ts';

/** The file needs a password, or a different one than it was given. */
export class LockedError extends ConvertError {
  constructor(public wrong: boolean) {
    super('This PDF is locked with a password.', 'The tool “Split PDF” opens it with the password and saves a copy without one. Then add that copy.');
  }
}

export async function open(file: Blob, password?: string): Promise<PDFDocumentProxy> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const root = `${import.meta.env.BASE_URL}${__PDFJS__}/`;
  try {
    return await pdfjs.getDocument({
      data: await file.arrayBuffer(), password, cMapUrl: `${root}cmaps/`, cMapPacked: true,
      standardFontDataUrl: `${root}standard_fonts/`, wasmUrl: `${root}wasm/`, iccUrl: `${root}iccs/`,
    }).promise;
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new LockedError((e as { code?: number }).code === 2);
    console.warn(e);
    throw new ConvertError('This PDF could not be opened.', 'It may be damaged or only partly downloaded. Try downloading it again.');
  }
}

export async function pdfToImages(src: Source, target: string, settings: Settings, ctx: Ctx): Promise<Output> {
  ctx.report('Opening PDF');
  const pdf = await open(src.file);
  try {
    const mime = target === 'jpg' ? 'image/jpeg' : 'image/png';
    const files: Output['files'] = [];
    const notes: string[] = [];
    const canvas = document.createElement('canvas');
    const digits = String(pdf.numPages).length;
    for (let n = 1; n <= pdf.numPages; n++) {
      if (ctx.signal.aborted) throw aborted();
      ctx.report(`Page ${n} of ${pdf.numPages}`, (n - 1) / pdf.numPages);
      const page = await pdf.getPage(n);
      let viewport = page.getViewport({ scale: Number(settings.dpi) / 72 });
      const longest = Math.max(viewport.width, viewport.height);
      if (longest > 8000) {
        viewport = page.getViewport({ scale: (Number(settings.dpi) / 72) * (8000 / longest) });
        if (!notes.length) notes.push('Very large pages were scaled down to 8000 px');
      }
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport, background: '#fff' }).promise;
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, mime, 0.9));
      if (!blob) throw new ConvertError(`Page ${n} is too large to turn into an image.`, 'Pick a lower sharpness and convert again.');
      files.push({ name: pdf.numPages > 1 ? `${src.base} - page ${String(n).padStart(digits, '0')}.${target}` : `${src.base}.${target}`, blob });
      page.cleanup();
    }
    return { files, notes };
  } finally {
    void pdf.loadingTask.destroy();
  }
}

interface Line { text: string; x: number; y: number; size: number; bold: boolean; end: number; page: number; most: number }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Rebuilds paragraphs and headings from positioned text, since a PDF stores neither. */
export async function pdfToHtml(file: File, ctx: Ctx): Promise<string> {
  const pdf = await open(file);
  const lines: Line[] = [];
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      if (ctx.signal.aborted) throw aborted();
      ctx.report(`Reading page ${n} of ${pdf.numPages}`, ((n - 1) / pdf.numPages) * 0.9);
      const page = await pdf.getPage(n);
      const { items, styles } = await page.getTextContent();
      let cur: Line | null = null;
      for (const raw of items) {
        if (!('str' in raw)) continue;
        const it = raw as TextItem;
        const [, , c, d, x, y] = it.transform as number[];
        const size = Math.hypot(c, d) || it.height || 10;
        if (it.str) {
          const gap = cur ? x - cur.end : 0;
          if (cur && Math.abs(cur.y - y) < size * 0.5 && gap > -size) {
            cur.text += (gap > size * 0.2 && !/\s$/.test(cur.text) && !/^\s/.test(it.str) ? ' ' : '') + it.str;
            cur.end = x + it.width;
            // The size of the line is that of its longest part, not of a large bullet in front.
            if (it.str.length > cur.most) { cur.size = size; cur.most = it.str.length; }
          } else if (it.str.trim()) {
            const font = `${it.fontName} ${styles[it.fontName]?.fontFamily ?? ''}`;
            cur = { text: it.str, x, y, size, bold: /bold|black|heavy/i.test(font), end: x + it.width, page: n, most: it.str.length };
            lines.push(cur);
          }
        }
        if (it.hasEOL) cur = null;
      }
      page.cleanup();
    }
  } finally {
    void pdf.loadingTask.destroy();
  }
  const real = lines.filter((l) => l.text.trim());
  if (!real.length)
    throw new ConvertError('This PDF has no text in it. It is probably a scan or a set of pictures.', 'The tool “Image to text” can read it. Or convert it to JPG or PNG to get the pages as pictures.');

  // The size most characters are set in is the body text; clearly larger lines are headings.
  const weight = new Map<number, number>();
  for (const l of real) weight.set(Math.round(l.size * 2) / 2, (weight.get(Math.round(l.size * 2) / 2) ?? 0) + l.text.length);
  const body = [...weight].sort((a, b) => b[1] - a[1])[0][0];
  const heads = [...new Set(real.filter((l) => l.size > body * 1.15 && l.text.length < 200).map((l) => Math.round(l.size)))].sort((a, b) => b - a);
  /** Right edge of the column a line sits in: the furthest end among lines starting at about the same place. */
  const edges = new Map<string, number>();
  const column = (l: Line) => `${l.page}:${Math.round(l.x / (body * 2))}`;
  for (const l of real) edges.set(column(l), Math.max(edges.get(column(l)) ?? 0, l.end));
  const pageRight = real.reduce((m, l) => Math.max(m, l.end), 0);
  /** Columns of running text: many lines of words, most of which reach the right edge. Addresses, tables and indexes do not. */
  const groups = new Map<string, Line[]>();
  for (const l of real) groups.set(column(l), [...(groups.get(column(l)) ?? []), l]);
  const running = new Map<number, { x: number; end: number }[]>();
  for (const ls of groups.values()) {
    // Not the furthest end: a page header above the column may be much wider.
    const end = ls.map((l) => l.end).sort((a, b) => a - b)[Math.floor(ls.length * 0.85)], text = ls.map((l) => l.text).join('');
    if (ls.length < 6 || text.length < ls.length * 18 || (text.match(/\p{L}/gu)?.length ?? 0) < text.length * 0.65) continue;
    if (ls.filter((l) => Math.abs(end - l.end) < body * 4).length < ls.length * 0.5) continue;
    running.set(ls[0].page, [...(running.get(ls[0].page) ?? []), { x: ls.reduce((m, l) => Math.min(m, l.x), Infinity), end }]);
  }
  const inColumn = (l: Line) => running.get(l.page)?.find((c) => l.x > c.x - body * 0.5 && l.x < c.x + body * 4 && l.end < c.end + body);

  // The usual distance between two lines, so that wide line spacing does not look like the end of a paragraph.
  const words = (l: Line) => l.text.match(/\p{L}{2,}/gu)?.length ?? 0;
  const steps = real.flatMap((l, i) => {
    const p = real[i - 1], step = p ? (p.y - l.y) / l.size : 0;
    return p && p.page === l.page && step > 0.8 && step < 3 && Math.abs(p.size - l.size) < 0.5 && Math.abs(p.x - l.x) < body && words(p) > 3 && words(l) > 3 ? [step] : [];
  }).sort((a, b) => a - b);
  const usual = steps.length > 9 ? steps[steps.length >> 1] : 1.2;

  const html: string[] = [];
  let para: string[] = [];
  let prev: Line | null = null;
  let tag = 'p';
  const flush = () => {
    if (para.length) html.push(`<${tag}>${esc(para.join(' ').replace(/(\p{L})- (?=\p{Ll})/gu, '$1').replace(/\s+/g, ' ').trim())}</${tag}>`);
    para = [];
  };
  for (const l of real) {
    const level = heads.indexOf(Math.round(l.size));
    const t = level >= 0 && l.size > body * 1.15 ? `h${Math.min(level + 1, 4)}` : 'p';
    const bullet = /^\s*([•●○◦▪■‣·–-]|\d{1,2}[.)])\s/.test(l.text);
    const gap = prev && prev.page === l.page ? prev.y - l.y : 0;
    // A line that stops well before the edge of its column is the last one of its paragraph.
    const col = prev && inColumn(prev), next = inColumn(l), same = col && next;
    // A sentence that goes on at the top of the next column.
    const flows = prev && same && col !== next && prev.page === l.page && /^\s*\p{Ll}/u.test(l.text) && !/[.!?:]\s*$/.test(prev.text);
    const room = prev ? (col?.end ?? edges.get(column(prev))!) - prev.end : 0;
    const ended = prev && /[.!?:;]["')\]]?\s*$/.test(prev.text) && room > body * 6;
    // Short lines below each other, such as an address, stay apart. Lines in a narrow column are not short.
    const alone = prev && !same && prev.end - prev.x < (pageRight - prev.x) * 0.4 && l.end - l.x < (pageRight - l.x) * 0.4;
    const indented = prev && next === col && l.x - prev.x > body * 0.8 && l.x - prev.x < body * 4 && /[.!?:]["')\]]?\s*$/.test(prev.text);
    // A small letter after a line of words, or after a split word, goes on with the sentence, even where the lines are uneven.
    const goesOn = prev && gap > 0 && gap < l.size * Math.max(1.6, usual * 1.2) && Math.abs(l.x - prev.x) < body * 4 && /^\s*\p{Ll}/u.test(l.text)
      && (/\p{L}-\s*$/u.test(prev.text) || (/[\p{L},]\s*$/u.test(prev.text) && words(prev) > 3));
    const broke = !prev || t !== tag || bullet || indented || (!flows && (gap > l.size * Math.max(1.75, usual * 1.3) || gap < 0)) || ended || (!goesOn && (alone || room > (prev.end - prev.x) * 0.5)) || (prev.page !== l.page && /[.!?:]\s*$/.test(prev.text));
    if (broke) { flush(); tag = t; }
    para.push(l.text.trim());
    prev = l;
  }
  flush();
  // Neighbouring bullet paragraphs become a real list.
  return html.join('\n').replace(/(?:<p>[•●○◦▪■‣]\s.*<\/p>\n?)+/g, (m) => `<ul>${m.replace(/<p>[•●○◦▪■‣]\s*(.*)<\/p>/g, '<li>$1</li>')}</ul>\n`);
}
