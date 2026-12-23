import type { Piece } from './bench.svelte.ts';
import type { Frame } from './crop.ts';
import { inWorker } from './engines/run.ts';
import type { PictureInfo, Shape } from './workers/shared.ts';

const quiet = (signal: AbortSignal) => ({ signal, report() {} });

export async function shapePicture(piece: Piece, shape: Shape, signal: AbortSignal) {
  const out = await inWorker({ op: 'picture', file: piece.file, format: piece.format, ...shape }, quiet(signal));
  return { blob: out.files[0].blob, notes: out.notes, info: out.info as PictureInfo };
}

/** A copy the browser can open. iPhone photos and TIFF files go through our own decoder. */
export async function showable(file: File): Promise<Blob> {
  const { detect } = await import('./detect.ts');
  const { format } = await detect(file);
  if (!format || !['heic', 'tiff'].includes(format)) return file;
  return (await shapePicture({ id: 0, file, format, base: '' }, { target: 'jpg', quality: 94 }, new AbortController().signal)).blob;
}

export interface Shown { url: string; width: number; height: number }

/** A picture the browser can show. iPhone photos and TIFF files are opened by our own decoder first. */
export async function show(piece: Piece, signal: AbortSignal): Promise<Shown> {
  let blob: Blob = piece.file;
  if (['heic', 'tiff'].includes(piece.format)) ({ blob } = await shapePicture(piece, { target: 'jpg', quality: 94 }, signal));
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { url, width: img.naturalWidth, height: img.naturalHeight };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/** The part of a picture inside its empty edges, such as the white around a scan. Null when there are none. */
export async function emptyEdges(s: Shown): Promise<Frame | null> {
  const img = new Image();
  img.src = s.url;
  await img.decode();
  const k = Math.min(1, 1600 / Math.max(s.width, s.height)), w = Math.max(1, Math.round(s.width * k)), h = Math.max(1, Math.round(s.height * k));
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })!;
  c.drawImage(img, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data;
  let [l, t, r, b] = [w, h, -1, -1];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    // See-through counts as empty too. Everything is compared with the upper left corner.
    const far = d[i + 3] < 8 && d[3] < 8 ? 0 : Math.max(Math.abs(d[i] - d[0]), Math.abs(d[i + 1] - d[1]), Math.abs(d[i + 2] - d[2]), Math.abs(d[i + 3] - d[3]));
    if (far > 22) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; b = y; }
  }
  if (r < 0 || (r - l + 1 >= w - 2 && b - t + 1 >= h - 2)) return null;
  const x0 = Math.floor(l / k), y0 = Math.floor(t / k), x1 = Math.min(s.width, Math.ceil((r + 1) / k)), y1 = Math.min(s.height, Math.ceil((b + 1) / k));
  return { x: (x0 + x1 - s.width) / 2, y: (y0 + y1 - s.height) / 2, w: x1 - x0, h: y1 - y0 };
}

/** What a compressed copy is saved as, when the visitor has no wish. */
export const naturalTarget = (format: string) => ({ jpg: 'jpg', png: 'png', webp: 'webp', avif: 'webp', gif: 'png' })[format] ?? 'jpg';

/** Runs one thing at a time per slot, and drops what is no longer wanted. */
export class Latest {
  #now: AbortController | null = null;
  next(): AbortSignal {
    this.#now?.abort();
    return (this.#now = new AbortController()).signal;
  }
  stop() { this.#now?.abort(); }
}
