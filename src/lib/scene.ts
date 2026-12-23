/** Puts a cutout onto its new background. The page draws the preview with it, and the worker the full size, so both look the same. */

export interface Scene {
  /** 'none', 'blur', 'photo' for the visitor's own picture, or a color. */
  back: string;
  effect: 'none' | 'shadow' | 'outline';
  /** 'photo' keeps the frame of the photo, 'tight' cuts to the subject, numbers are a shape such as 1 for a square. */
  frame: 'photo' | 'tight' | number;
  /** Moves the subject, in parts of the frame, and makes it larger or smaller. */
  x: number; y: number; scale: number;
}
export const PLAIN: Scene = { back: 'none', effect: 'none', frame: 'photo', x: 0, y: 0, scale: 1 };

type Canvas = OffscreenCanvas | HTMLCanvasElement;
type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Picture = ImageBitmap | Canvas;
interface Box { x: number; y: number; w: number; h: number }

const canvas = (w: number, h: number): Canvas => (typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
const context = (c: Canvas) => c.getContext('2d') as Context;

/** Size of the new picture, and where the whole photo would be on it. All in pixels of the photo. */
export function layout(s: Scene, photo: { width: number; height: number }, subject: Box | null): { width: number; height: number; at: Box } {
  let width = photo.width, height = photo.height, x = 0, y = 0;
  if (s.frame !== 'photo' && subject) {
    const pad = s.frame === 'tight' ? (s.effect === 'none' ? 0 : 0.04) : 0.08;
    const room = Math.max(subject.w, subject.h) * pad;
    width = subject.w + room * 2;
    height = subject.h + room * 2;
    if (typeof s.frame === 'number') { if (width / height > s.frame) height = width / s.frame; else width = height * s.frame; }
    x = (width - subject.w) / 2 - subject.x;
    y = (height - subject.h) / 2 - subject.y;
  }
  // Grows and shrinks around the middle of the subject.
  const b = subject ?? { x: 0, y: 0, w: photo.width, h: photo.height }, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  return { width, height, at: { x: x + cx * (1 - s.scale) + s.x * width, y: y + cy * (1 - s.scale) + s.y * height, w: photo.width * s.scale, h: photo.height * s.scale } };
}

/** Fills a frame completely, like a photo in a picture frame. */
export function cover(c: Context, image: Picture, w: number, h: number) {
  const s = Math.max(w / image.width, h / image.height);
  c.drawImage(image, (w - image.width * s) / 2, (h - image.height * s) / 2, image.width * s, image.height * s);
}

/** Making it tiny and large again blurs a picture in every browser. Several steps keep it smooth. */
export function blurred(paint: (c: Context) => void, w: number, h: number): Canvas {
  const full = canvas(w, h);
  paint(context(full));
  let from = full;
  const unit = Math.max(w, h) / 1100;
  for (const step of [6, 18, 44, 18, 6]) {
    const t = canvas(Math.max(2, Math.round(w / (unit * step))), Math.max(2, Math.round(h / (unit * step)))), c = context(t);
    c.imageSmoothingQuality = 'high';
    c.drawImage(from, 0, 0, t.width, t.height);
    from = t;
  }
  return from;
}

/** subject: the photo without its background, and with the strokes of the visitor. px: how many pixels to draw for each pixel of the photo. */
export function draw(target: Canvas, s: Scene, photo: Picture, subject: Picture, box: Box | null, own: Picture | null, px: number, size: { width: number; height: number } = photo) {
  const l = layout(s, size, box);
  const w = (target.width = Math.max(1, Math.round(l.width * px))), h = (target.height = Math.max(1, Math.round(l.height * px)));
  const kx = w / l.width, ky = h / l.height, at = [l.at.x * kx, l.at.y * ky, l.at.w * kx, l.at.h * ky] as const;
  const c = context(target);
  c.imageSmoothingQuality = 'high';
  c.clearRect(0, 0, w, h);
  if (s.back === 'blur') c.drawImage(blurred((b) => (s.frame === 'photo' ? b.drawImage(photo, 0, 0, w, h) : cover(b, photo, w, h)), w, h), 0, 0, w, h);
  else if (s.back === 'photo') { if (own) cover(c, own, w, h); }
  else if (s.back !== 'none') { c.fillStyle = s.back; c.fillRect(0, 0, w, h); }

  const unit = Math.max(box?.w ?? size.width, box?.h ?? size.height) * s.scale * kx;
  if (s.effect === 'shadow') {
    c.save();
    c.shadowColor = 'rgb(0 0 0 / 0.42)';
    c.shadowBlur = unit * 0.035;
    c.shadowOffsetY = unit * 0.014;
    c.drawImage(subject, ...at);
    c.restore();
  } else if (s.effect === 'outline') {
    const shape = canvas(w, h), m = context(shape);
    m.drawImage(subject, ...at);
    m.globalCompositeOperation = 'source-in';
    m.fillStyle = '#fff';
    m.fillRect(0, 0, w, h);
    const line = canvas(w, h), o = context(line), r = Math.max(1.5, unit * 0.014);
    for (const k of [1, 0.5]) for (let i = 0; i < 28; i++) o.drawImage(shape, Math.cos((i / 28) * 2 * Math.PI) * r * k, Math.sin((i / 28) * 2 * Math.PI) * r * k);
    c.save();
    c.shadowColor = 'rgb(0 0 0 / 0.35)';
    c.shadowBlur = unit * 0.012;
    c.drawImage(line, 0, 0);
    c.restore();
  }
  c.drawImage(subject, ...at);
}

/** Takes away what was erased, and brings back what was restored from the photo. */
export function touchedUp(photo: Picture, lifted: Picture, erase: Picture | null, restore: Picture | null, w: number, h: number): Canvas {
  const out = canvas(w, h), c = context(out);
  c.imageSmoothingQuality = 'high';
  c.drawImage(lifted, 0, 0, w, h);
  if (erase) { c.globalCompositeOperation = 'destination-out'; c.drawImage(erase, 0, 0, w, h); }
  if (restore) {
    const back = canvas(w, h), b = context(back);
    b.drawImage(restore, 0, 0, w, h);
    b.globalCompositeOperation = 'source-in';
    b.drawImage(photo, 0, 0, w, h);
    // What was half there already must not become too solid, so the spot is cleared first.
    c.globalCompositeOperation = 'destination-out';
    c.drawImage(restore, 0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    c.drawImage(back, 0, 0);
  }
  c.globalCompositeOperation = 'source-over';
  return out;
}
