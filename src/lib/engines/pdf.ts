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

interface Line { text: string; x: number; y: number; size: number; bold: boolean; end: number; page: number }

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
          } else if (it.str.trim()) {
            const font = `${it.fontName} ${styles[it.fontName]?.fontFamily ?? ''}`;
            cur = { text: it.str, x, y, size, bold: /bold|black|heavy/i.test(font), end: x + it.width, page: n };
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
  const pageRight = Math.max(...real.map((l) => l.end));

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
    const room = prev ? edges.get(column(prev))! - prev.end : 0;
    const ended = prev && /[.!?:;]["')\]]?\s*$/.test(prev.text) && room > body * 6;
    const alone = prev && prev.end - prev.x < (pageRight - prev.x) * 0.4 && l.end - l.x < (pageRight - l.x) * 0.4;
    const broke = !prev || t !== tag || bullet || gap > l.size * 1.75 || gap < 0 || ended || alone || room > (prev.end - prev.x) * 0.5 || (prev.page !== l.page && /[.!?:]\s*$/.test(prev.text));
    if (broke) { flush(); tag = t; }
    para.push(l.text.trim());
    prev = l;
  }
  flush();
  // Neighbouring bullet paragraphs become a real list.
  return html.join('\n').replace(/(?:<p>[•●○◦▪■‣]\s.*<\/p>\n?)+/g, (m) => `<ul>${m.replace(/<p>[•●○◦▪■‣]\s*(.*)<\/p>/g, '<li>$1</li>')}</ul>\n`);
}
