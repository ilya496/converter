/** Makes one result: converted, compressed, or both in a single step, so that quality is lost only once. */
import { convert, inWorker } from '../lib/engines/run.ts';
import { FORMATS, groupOf } from '../lib/formats.ts';
import { ConvertError, type Ctx, type Output, type Settings, type Source } from '../lib/types.ts';
import type { PdfLevel, PictureInfo } from '../lib/workers/shared.ts';
import type { LEVELS } from './config.ts';

export interface Wish {
  target: string; settings: Settings;
  /** The settings differ from the usual ones, so even a file in the right format has to be made again. */
  changed: boolean;
  level: (typeof LEVELS)[keyof typeof LEVELS] | null;
  /** The largest result in bytes, or 0. */
  limit: number;
}
export class TooLarge extends Error {}

/** Pictures whose size can be steered by quality. */
const SHAPED = ['jpg', 'png', 'webp', 'avif'];
const PDF: PdfLevel[] = ['sharp', 'balanced', 'small', 'tiny'];
const RATES = [256, 192, 160, 128, 112, 96, 80, 64, 48, 32];
const file = (blob: Blob, name: string) => new File([blob], name, { type: blob.type });

export async function make(sources: Source[], w: Wish, ctx: Ctx): Promise<Output> {
  const src = sources[0], g = groupOf(src.format), { target, limit } = w, kind = FORMATS[target].kind;
  const original: Output = { files: [{ name: src.file.name, blob: src.file }], notes: [] };
  const alone = sources.length === 1, unchanged = alone && target === src.format;
  let out: Output;
  if (alone && (g === 'image' || g === 'gif') && SHAPED.includes(target) && (w.level || w.changed)) out = await picture(src, w, 0, ctx);
  else if (g === 'video' && target === 'mp4' && w.level && !Number(w.settings.height)) out = await video(src, w, 0, ctx);
  else if (unchanged && !(w.changed && ['video', 'audio'].includes(kind)) && !(w.level && kind === 'audio')) out = original;
  else out = await convert(sources, target, w.settings, ctx);
  if (target === 'pdf' && w.level) out = { ...out, files: [{ ...out.files[0], blob: await pdf(out.files[0].blob, w.level.pdf, ctx) }] };
  // A copy that is not smaller helps nobody, unless something else about it was wanted.
  if (unchanged && w.level && !w.changed && out.files[0].blob.size >= src.file.size) out = original;
  if (!limit) return out;

  const files: Output['files'] = [], notes = [...out.notes];
  for (const f of out.files) {
    if (f.blob.size <= limit) { files.push(f); continue; }
    let next: Output | null = null;
    if (SHAPED.includes(target)) {
      const direct = alone && out.files.length === 1 && g === 'image';
      next = await picture(direct ? src : { file: file(f.blob, f.name), format: target, base: src.base }, w, limit, ctx);
    } else if (target === 'mp4') next = await video(src, w, limit, ctx);
    else if (target === 'pdf') {
      for (const level of PDF.slice(w.level ? PDF.indexOf(w.level.pdf) + 1 : 1)) {
        next = { files: [{ name: f.name, blob: await pdf(f.blob, level, ctx) }], notes: [] };
        if (next.files[0].blob.size <= limit) break;
      }
    } else if (['mp3', 'm4a', 'ogg', 'opus'].includes(target)) {
      const facts = await (await import('../lib/engines/clip.ts')).inspect(f.blob);
      const rate = facts && RATES.find((r) => (r * 1000 * facts.duration) / 8 < limit * 0.97);
      if (rate) next = await convert(sources, target, { ...w.settings, bitrate: String(rate) }, ctx);
    }
    if (!next || next.files[0].blob.size > limit) throw new TooLarge();
    files.push({ ...next.files[0], name: f.name });
    notes.push(...next.notes);
  }
  return { files, notes: [...new Set(notes)] };
}

async function picture(src: Source, w: Wish, limit: number, ctx: Ctx): Promise<Output> {
  let from = src;
  // Drawings and icons are only opened on the page itself.
  if (['svg', 'ico'].includes(src.format)) from = { ...src, format: 'png', file: file((await convert([src], 'png', { size: w.settings.size ?? '0' }, ctx)).files[0].blob, `${src.base}.png`) };
  const quality = Number(w.settings.quality ?? (w.target === 'png' && w.level ? w.level.quality : w.target === 'png' ? 100 : 85));
  const out = await inWorker({ op: 'picture', file: from.file, format: from.format, target: w.target, quality, limit: limit || undefined, longest: Number(w.settings.size) || undefined }, ctx);
  const info = out.info as PictureInfo, { blob } = out.files[0];
  const kept = w.target === src.format && blob.size >= src.file.size && info.width === info.fromWidth;
  return { files: [{ name: `${src.base}.${w.target}`, blob: kept ? src.file : blob }], notes: kept ? [] : out.notes };
}

async function pdf(blob: Blob, level: PdfLevel, ctx: Ctx): Promise<Blob> {
  const out = await inWorker({ op: 'compressPdf', file: blob, level }, ctx);
  return out.files[0].blob.size < blob.size * 0.98 ? out.files[0].blob : blob;
}

/** Always an MP4. Without a limit, the smallest size that still looks as good as the level asks for. */
async function video(src: Source, w: Wish, limit: number, ctx: Ctx): Promise<Output> {
  const { inspect, plan, shrink } = await import('../lib/engines/clip.ts'), mute = w.settings.mute === true;
  let from = src, facts = await inspect(src.file);
  if (!facts?.video) {
    // Only ffmpeg can read it. One pass at full quality first, so size and length are known.
    const [f] = (await convert([src], 'mp4', {}, ctx)).files;
    from = { file: file(f.blob, f.name), format: 'mp4', base: src.base };
    facts = await inspect(from.file);
  }
  if (!facts?.video) throw new ConvertError('This video could not be opened.', 'It may be damaged.');
  let size = limit;
  if (!size) {
    const wish = Math.min(w.level!.look, plan(facts, from.file.size, mute).look * 0.97);
    let small = 0, large = from.file.size;
    for (let i = 0; i < 24; i++) { const m = (small + large) / 2; if (plan(facts, m, mute).look >= wish) large = m; else small = m; }
    // Already about as small as it can be.
    if (large > from.file.size * 0.85) return from.format === 'mp4' && !mute ? { files: [{ name: `${src.base}.mp4`, blob: from.file }], notes: [] } : convert([from], 'mp4', w.settings, ctx);
    size = Math.round(large);
  }
  return shrink(from, facts, size, mute, ctx);
}
