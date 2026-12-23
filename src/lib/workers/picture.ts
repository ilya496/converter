/** Compressing and resizing pictures. */
import { frameOf, savedSize, shapeOf, turned, untouched, type Cut, type Plan } from '../crop.ts';
import { FORMATS } from '../formats.ts';
import { blurred, cover } from '../scene.ts';
import { ConvertError } from '../types.ts';
import { decode, encode, hasTransparency, MAX_SIDE, pixels, type Canvas } from './image.ts';
import { encodePng8 } from './png8.ts';
import type { Payload, PictureInfo, Report, Shape, WorkerResult } from './shared.ts';

/** Halving step by step keeps fine detail that one big jump would lose. */
function scaled(image: ImageBitmap | Canvas, sx: number, sy: number, sw: number, sh: number, w: number, h: number): Canvas {
  let from: ImageBitmap | Canvas = image;
  while (sw > w * 2 && sh > h * 2) {
    const half = new OffscreenCanvas(Math.ceil(sw / 2), Math.ceil(sh / 2));
    const c = half.getContext('2d')!;
    c.imageSmoothingQuality = 'high';
    c.drawImage(from, sx, sy, sw, sh, 0, 0, half.width, half.height);
    [from, sx, sy, sw, sh] = [half, 0, 0, half.width, half.height];
  }
  const out = new OffscreenCanvas(w, h);
  const c = out.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(from, sx, sy, sw, sh, 0, 0, w, h);
  return out;
}

/** The chosen part of the picture: turned, straightened, and in its new size. */
function cutOut(image: ImageBitmap, c: Cut, plan: Plan, round: boolean, back: string): Canvas {
  const photo = { w: image.width, h: image.height }, pic = turned(c, photo), f = frameOf(c, photo, shapeOf(plan, pic)), size = savedSize(f, plan);
  if (Math.max(size.w, size.h) > MAX_SIDE) throw new ConvertError(`${size.w} × ${size.h} pixels is too large for the browser.`, `Stay below ${MAX_SIDE} pixels on each side.`);
  const s = Math.min(size.w / f.w, size.h / f.h), border = plan.fit === 'border' && !!plan.wide && !!plan.high;
  const w = border ? Math.max(1, Math.min(size.w, Math.round(f.w * s))) : size.w, h = border ? Math.max(1, Math.min(size.h, Math.round(f.h * s))) : size.h;
  let left = f.x - f.w / 2 + pic.w / 2, top = f.y - f.h / 2 + pic.h / 2;
  // In its original size every pixel stays exactly as it was.
  if (!c.angle && Math.abs(w - f.w) < 1 && Math.abs(h - f.h) < 1) {
    f.w = w; f.h = h;
    left = Math.max(0, Math.min(pic.w - w, Math.round(left)));
    top = Math.max(0, Math.min(pic.h - h, Math.round(top)));
  }
  let part: Canvas;
  if (!c.angle && !c.turn && !c.flip) part = scaled(image, left, top, f.w, f.h, w, h);
  else {
    let from: ImageBitmap | Canvas = image;
    for (let k = 0.5; f.w * k > w && f.h * k > h; k /= 2) from = scaled(from, 0, 0, from.width, from.height, Math.ceil(from.width / 2), Math.ceil(from.height / 2));
    part = new OffscreenCanvas(w, h);
    const t = part.getContext('2d')!, [a, b] = [[1, 0], [0, 1], [-1, 0], [0, -1]][c.turn];
    t.imageSmoothingQuality = 'high';
    t.scale(w / f.w, h / f.h);
    t.translate(pic.w / 2 - left, pic.h / 2 - top);
    if (c.angle) t.rotate((c.angle * Math.PI) / 180);
    t.transform(a, b, -b, a, 0, 0);
    if (c.flip) t.scale(-1, 1);
    t.drawImage(from, -photo.w / 2, -photo.h / 2, photo.w, photo.h);
  }
  if (!border && !round) return part;
  const out = new OffscreenCanvas(size.w, size.h), o = out.getContext('2d')!, x = Math.round((size.w - w) / 2), y = Math.round((size.h - h) / 2);
  if (back === 'blur') o.drawImage(blurred((b) => cover(b, part, size.w, size.h), size.w, size.h), 0, 0, size.w, size.h);
  else if (back !== 'none') { o.fillStyle = back; o.fillRect(0, 0, size.w, size.h); }
  if (round) {
    const r = new OffscreenCanvas(w, h), m = r.getContext('2d')!;
    m.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 7);
    m.fill();
    m.globalCompositeOperation = 'source-in';
    m.drawImage(part, 0, 0);
    part = r;
  }
  o.drawImage(part, x, y);
  return out;
}

/** The picture stays open for a while, because most people try more than one setting. */
let open: { key: string; image: ImageBitmap; notes: string[] } | null = null;
let closing: ReturnType<typeof setTimeout> | undefined;
async function opened(p: { file: File; format: string }) {
  clearTimeout(closing);
  const key = `${p.file.name}|${p.file.size}|${p.file.lastModified}|${p.format}`;
  if (open?.key !== key) {
    open?.image.close();
    open = null;
    open = { key, ...(await decode(p)) };
  }
  closing = setTimeout(() => { open?.image.close(); open = null; }, 20_000);
  return open;
}

const save = (canvas: Canvas, target: string, q: number): Promise<Blob> | Blob =>
  target === 'png' && q < 100 ? encodePng8(pixels(canvas), Math.max(8, Math.min(256, Math.round(2 ** (3 + (5 * q) / 80))))) : encode(canvas, target, q);

/** The best quality that stays under the limit. Below a certain quality a smaller picture looks better, so that comes next. */
async function within(canvas: Canvas, target: string, limit: number, report: Report): Promise<{ blob: Blob; canvas: Canvas; quality: number }> {
  const floor = target === 'png' ? 20 : 45;
  let at = canvas;
  for (let round = 0; ; round++) {
    report('Finding the best quality', Math.min(0.9, 0.1 + round * 0.12));
    let low = await save(at, target, floor);
    if (low.size <= limit || Math.min(at.width, at.height) < 24 || round > 14) {
      let good = floor, bad = 96;
      for (let i = 0; i < 6 && bad - good > 2 && low.size <= limit; i++) {
        const q = Math.round((good + bad) / 2);
        const blob = await save(at, target, q);
        if (blob.size <= limit) { good = q; low = blob; } else bad = q;
      }
      return { blob: low, canvas: at, quality: good };
    }
    const s = Math.min(0.9, Math.max(0.4, Math.sqrt(limit / low.size) * 1.02));
    at = scaled(canvas, 0, 0, canvas.width, canvas.height, Math.max(1, Math.round(at.width * s)), Math.max(1, Math.round(at.height * s)));
  }
}

export async function shapePicture(p: Extract<Payload, { op: 'picture' }>, report: Report): Promise<WorkerResult> {
  report('Opening picture');
  const { image, notes: found } = await opened(p), notes = [...found];
  const { width: fromWidth, height: fromHeight } = image, back = p.back ?? 'none';
  // Nothing to change means nothing to lose: the file stays as it is.
  const s = p.longest ? Math.min(1, p.longest / Math.max(fromWidth, fromHeight)) : 1;
  let canvas = p.cut && p.plan ? cutOut(image, p.cut, p.plan, !!p.round, back) : scaled(image, 0, 0, fromWidth, fromHeight, Math.max(1, Math.round(fromWidth * s)), Math.max(1, Math.round(fromHeight * s)));
  if (p.cut && !p.round && p.target === p.format && untouched(p.cut) && canvas.width === fromWidth && canvas.height === fromHeight)
    return { files: [{ blob: p.file }], notes, info: { width: fromWidth, height: fromHeight, fromWidth, fromHeight, quality: p.quality } satisfies PictureInfo };
  if (p.target === 'jpg' && !['jpg', 'heic', 'bmp'].includes(p.format) && hasTransparency(canvas)) {
    const flat = new OffscreenCanvas(canvas.width, canvas.height);
    const c = flat.getContext('2d')!;
    c.fillStyle = back.startsWith('#') ? back : '#fff';
    c.fillRect(0, 0, flat.width, flat.height);
    c.drawImage(canvas, 0, 0);
    canvas = flat;
    notes.push('Transparent areas were filled with white');
  }
  report('Saving as ' + FORMATS[p.target].label);
  let blob: Blob, quality = p.quality;
  if (p.limit) {
    const full = { width: canvas.width, height: canvas.height };
    ({ blob, canvas, quality } = await within(canvas, p.target, p.limit, report));
    if (canvas.width < full.width) notes.push(`Made smaller, from ${full.width} × ${full.height} to ${canvas.width} × ${canvas.height} pixels, because lower quality alone was not enough`);
    if (blob.size > p.limit) notes.push('This is as small as it gets in this format');
  } else blob = await save(canvas, p.target, p.quality);
  return { files: [{ blob }], notes, info: { width: canvas.width, height: canvas.height, fromWidth, fromHeight, quality } satisfies PictureInfo };
}
