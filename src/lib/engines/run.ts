import { FORMATS, groupOf } from '../formats.ts';
import { aborted, ConvertError, type Ctx, type Output, type Settings, type Source } from '../types.ts';
import type { Payload, Reply, WorkerResult } from '../workers/shared.ts';

// ---------- worker pool ----------

const idle: Worker[] = [];
const newWorker = () => new Worker(new URL('../workers/convert.worker.ts', import.meta.url), { type: 'module' });

/** One job per worker. Cancelling ends the worker, which stops the work at once whatever it was doing. */
export function inWorker(payload: Payload, ctx: Ctx, transfer: Transferable[] = []): Promise<WorkerResult> {
  if (ctx.signal.aborted) return Promise.reject(aborted());
  const worker = idle.pop() ?? newWorker();
  return new Promise((resolve, reject) => {
    const finish = (keep: boolean) => {
      ctx.signal.removeEventListener('abort', onAbort);
      worker.onmessage = worker.onerror = null;
      if (keep) idle.push(worker); else worker.terminate();
    };
    const onAbort = () => { finish(false); reject(aborted()); };
    ctx.signal.addEventListener('abort', onAbort);
    worker.onerror = (e) => { finish(false); reject(new Error(e.message || 'The converter stopped unexpectedly')); };
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.type === 'progress') return ctx.report(data.stage, data.progress);
      finish(true);
      if (data.type === 'done') resolve(data);
      else reject(data.known ? new ConvertError(data.message, data.hint) : new Error(data.message));
    };
    worker.postMessage(payload, transfer);
  });
}

/** Loads what the added files will need while the visitor is still choosing a format. */
export async function warmUp(formats: string[]) {
  const groups = new Set(formats.map(groupOf));
  try {
    if (groups.has('image') || groups.has('data')) {
      if (!idle.length) idle.push(newWorker());
      idle.at(-1)!.postMessage({ op: 'warm', image: groups.has('image'), heic: formats.includes('heic'), data: groups.has('data') } satisfies Payload);
    }
    if (groups.has('video') || groups.has('audio') || groups.has('gif')) {
      const { prepare } = await import('./media.ts');
      for (const f of formats) if (['video', 'audio', 'gif'].includes(groupOf(f))) prepare(f);
    }
    if (groups.has('pdf')) await import('./pdf.ts');
  } catch { /* the conversion itself reports problems */ }
}

// ---------- images the browser only decodes on the page itself ----------

async function predecode(src: Source, longest: number): Promise<ImageBitmap | undefined> {
  if (src.format !== 'svg' && src.format !== 'ico') return undefined;
  const bad = () => new ConvertError(`This ${FORMATS[src.format].label} image could not be opened.`, 'It may be damaged. Try exporting or downloading it again.');
  let blob: Blob = src.file;
  if (src.format === 'svg') {
    const doc = new DOMParser().parseFromString(await src.file.text(), 'image/svg+xml');
    const svg = doc.documentElement;
    if (doc.querySelector('parsererror') || svg.localName !== 'svg') throw bad();
    const box = (svg.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
    const px = (v: string | null) => (v && /^[\d.]+(px)?$/.test(v.trim()) ? parseFloat(v) : 0);
    let w = px(svg.getAttribute('width')) || box[2] || 512;
    let h = px(svg.getAttribute('height')) || box[3] || 512;
    if (!svg.hasAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    // Drawings have no fixed resolution: the chosen size is drawn sharp, and tiny icons are not left tiny.
    const scale = (longest || Math.max(512, w, h)) / Math.max(w, h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(h));
    blob = new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' });
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    return canvas.transferToImageBitmap();
  } catch {
    throw bad();
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- choosing the right engine ----------

const named = (r: WorkerResult, base: string, target: string): Output => ({
  files: r.files.map((f) => ({ name: `${f.name ?? base}.${target}`.replace(/[\\/:*?"<>|]/g, '_'), blob: f.blob })),
  notes: r.notes,
});

export async function convert(sources: Source[], target: string, settings: Settings, ctx: Ctx): Promise<Output> {
  const src = sources[0];
  const plain = { ...settings };
  switch (groupOf(src.format)) {
    case 'gif':
      if (!['png', 'jpg'].includes(target)) return (await import('./media.ts')).convertMedia(src, target, plain, ctx);
    // falls through: still pictures come from the image engine
    case 'image': {
      const longest = Number(settings.size ?? 0) || (target === 'ico' ? 256 : 0);
      if (target === 'pdf') {
        const files = [];
        for (const s of sources) files.push({ file: s.file, format: s.format, bitmap: await predecode(s, 0) });
        const out = await inWorker({ op: 'imagesToPdf', files, settings: plain }, ctx, files.flatMap((f) => f.bitmap ?? []));
        return named(out, sources.length > 1 ? `${src.base} and ${sources.length - 1} more` : src.base, 'pdf');
      }
      const bitmap = await predecode(src, longest);
      return named(await inWorker({ op: 'image', file: src.file, bitmap, format: src.format, target, settings: plain }, ctx, bitmap ? [bitmap] : []), src.base, target);
    }
    case 'video':
    case 'audio': return (await import('./media.ts')).convertMedia(src, target, plain, ctx);
    case 'data':
      return named(await inWorker({ op: 'data', file: src.file, format: src.format, target, base: src.base, settings: plain, language: navigator.language }, ctx), src.base, target);
    case 'pdf':
      if (target === 'jpg' || target === 'png') return (await import('./pdf.ts')).pdfToImages(src, target, plain, ctx);
    // falls through: text formats go through the document engine
    case 'document': return convertDocument(src, target, plain, ctx);
  }
}

async function convertDocument(src: Source, target: string, settings: Settings, ctx: Ctx): Promise<Output> {
  const notes: string[] = [];
  if (src.format !== 'pdf') ctx.report('Reading ' + FORMATS[src.format].label);
  const [{ readDocument }, write] = await Promise.all([import('../doc/read.ts'), import('../doc/write.ts')]);
  const doc = await readDocument(src, ctx, notes);
  if (ctx.signal.aborted) throw aborted();
  ctx.report('Writing ' + FORMATS[target].label);
  const text = (s: string) => named({ files: [{ blob: new Blob([s], { type: `${FORMATS[target].mime};charset=utf-8` }) }], notes }, src.base, target);
  switch (target) {
    case 'md': return text(await write.toMarkdown(doc));
    case 'txt': return text(write.toText(doc));
    case 'html': return text(write.toHtml(doc, src.base));
    case 'epub': return named({ files: [{ blob: new Blob([write.toEpub(doc, src.base)], { type: FORMATS.epub.mime }) }], notes }, src.base, 'epub');
  }
  const { toBlocks } = await import('../doc/blocks.ts');
  const { blocks, skippedImages } = await toBlocks(doc);
  if (skippedImages) notes.push(`${skippedImages} linked ${skippedImages === 1 ? 'image was' : 'images were'} left out, because ${skippedImages === 1 ? 'it is' : 'they are'} not stored inside the file`);
  const out = await inWorker({ op: target as 'docx' | 'pdf', blocks, title: write.titleOf(doc, src.base), settings }, ctx);
  return named({ files: out.files, notes: [...notes, ...out.notes] }, src.base, target);
}
