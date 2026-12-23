/**
 * Which part of a picture stays, and how large it is saved. The page and the worker both use this,
 * so the file always looks like the preview.
 *
 * Places are measured from the middle of the turned picture, in its pixels, with y pointing down.
 */
export interface Size { w: number; h: number }
/** x and y are the middle of the frame. */
export interface Frame { x: number; y: number; w: number; h: number }
export interface Cut {
  /** Quarter turns to the right, after mirroring. */
  turn: number; flip: boolean;
  /** Degrees for straightening, from -45 to 45. */
  angle: number;
  /** The frame the visitor chose, in parts of the picture, so that it also fits pictures of another size. */
  area: Frame;
}
export const WHOLE: Cut = { turn: 0, flip: false, angle: 0, area: { x: 0, y: 0, w: 1, h: 1 } };

export interface Plan {
  /** Width divided by height, 'photo' for the shape of the picture, or null for any shape. */
  ratio: number | 'photo' | null;
  /** Wanted size in pixels. With only one side, the other follows the frame. */
  wide: number | null; high: number | null;
  /** Counts when neither side is given. */
  percent: number;
  /** What happens when both sides are given and the frame has another shape. */
  fit: 'crop' | 'border' | 'stretch';
}

export const turned = (c: Cut, photo: Size): Size => (c.turn % 2 ? { w: photo.h, h: photo.w } : { w: photo.w, h: photo.h });

const wave = (angle: number) => { const a = (angle * Math.PI) / 180; return { cos: Math.cos(a), sin: Math.sin(a) }; };
/** How far the frame reaches from its middle, along the sides of the straightened picture. */
function reach(w: number, h: number, angle: number): Size {
  const { cos, sin } = wave(angle);
  return { w: (w * Math.abs(cos) + h * Math.abs(sin)) / 2, h: (w * Math.abs(sin) + h * Math.abs(cos)) / 2 };
}
function holds(f: Frame, pic: Size, angle: number): boolean {
  const { cos, sin } = wave(angle), r = reach(f.w, f.h, angle), e = 1e-6 * (pic.w + pic.h);
  return Math.abs(f.x * cos + f.y * sin) + r.w <= pic.w / 2 + e && Math.abs(-f.x * sin + f.y * cos) + r.h <= pic.h / 2 + e;
}
/** Shrinks and moves a frame until it lies on the picture completely. */
export function settle(f: Frame, pic: Size, angle: number): Frame {
  const { cos, sin } = wave(angle), all = reach(f.w, f.h, angle), s = Math.min(1, pic.w / 2 / all.w, pic.h / 2 / all.h);
  const mu = Math.max(0, pic.w / 2 - all.w * s), mv = Math.max(0, pic.h / 2 - all.h * s);
  const u = Math.max(-mu, Math.min(mu, f.x * cos + f.y * sin)), v = Math.max(-mv, Math.min(mv, -f.x * sin + f.y * cos));
  return { x: u * cos - v * sin, y: u * sin + v * cos, w: f.w * s, h: f.h * s };
}
/** Another shape, but about as much picture as before. */
function reshaped(f: Frame, ratio: number | null): Frame {
  if (!ratio) return f;
  const w = Math.sqrt(f.w * f.h * ratio);
  return { ...f, w, h: w / ratio };
}
/** The shape that counts: two given sides decide it, unless the rest is filled or the picture stretched. */
export const shapeOf = (p: Plan, pic: Size) => (p.fit === 'crop' && p.wide && p.high ? p.wide / p.high : p.ratio === 'photo' ? pic.w / pic.h : p.ratio);

export function frameOf(c: Cut, photo: Size, ratio: number | null): Frame {
  const pic = turned(c, photo), a = c.area;
  return settle(reshaped({ x: a.x * pic.w, y: a.y * pic.h, w: a.w * pic.w, h: a.h * pic.h }, ratio), pic, c.angle);
}
export function areaOf(f: Frame, pic: Size): Frame { return { x: f.x / pic.w, y: f.y / pic.h, w: f.w / pic.w, h: f.h / pic.h }; }

/** Moves the sides or the corner that is being pulled. hx and hy say which: -1 left or top, 1 right or bottom, 0 neither. */
export function pull(f: Frame, pic: Size, angle: number, hx: number, hy: number, x: number, y: number, ratio: number | null, least: number): Frame {
  const ax = f.x - (hx * f.w) / 2, ay = f.y - (hy * f.h) / 2;
  const make = (w: number, h: number): Frame => ({ w, h, x: ax + (hx * w) / 2, y: ay + (hy * h) / 2 });
  /** As far as possible from a frame that fits to one that may not. */
  const toward = (from: Size, to: Size): Size => {
    if (holds(make(to.w, to.h), pic, angle)) return to;
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2; if (holds(make(from.w + (to.w - from.w) * t, from.h + (to.h - from.h) * t), pic, angle)) lo = t; else hi = t; }
    return { w: from.w + (to.w - from.w) * lo, h: from.h + (to.h - from.h) * lo };
  };
  const dx = hx * (x - ax), dy = hy * (y - ay);
  if (ratio) {
    const w = Math.max(hx && hy ? Math.max(dx, dy * ratio) : hx ? dx : dy * ratio, least * Math.max(1, ratio)), s = toward(f, { w, h: w / ratio });
    return make(s.w, s.h);
  }
  const wide = hx ? toward(f, { w: Math.max(least, dx), h: f.h }) : { w: f.w, h: f.h };
  const both = hy ? toward(wide, { w: wide.w, h: Math.max(least, dy) }) : wide;
  return make(both.w, both.h);
}

/** Size of the saved picture. */
export function savedSize(f: Size, p: Plan): Size {
  const n = (v: number) => Math.max(1, Math.round(v));
  if (p.wide && p.high) return { w: n(p.wide), h: n(p.high) };
  if (p.wide) return { w: n(p.wide), h: n((p.wide * f.h) / f.w) };
  if (p.high) return { w: n((p.high * f.w) / f.h), h: n(p.high) };
  return { w: n((f.w * p.percent) / 100), h: n((f.h * p.percent) / 100) };
}

/** A quarter turn to the right (1) or left (-1). The frame turns with the picture. */
export function quarter(c: Cut, dir: 1 | -1): Cut {
  const { x, y, w, h } = c.area;
  return { ...c, turn: (c.turn + dir + 4) % 4, area: dir === 1 ? { x: -y, y: x, w: h, h: w } : { x: y, y: -x, w: h, h: w } };
}
/** Left and right, or top and bottom, change places the way the picture is seen now. */
export function mirrored(c: Cut, way: 'x' | 'y'): Cut {
  const a = c.area;
  return { turn: ((way === 'x' ? 4 : 6) - c.turn) % 4, flip: !c.flip, angle: c.angle && -c.angle, area: way === 'x' ? { ...a, x: -a.x } : { ...a, y: -a.y } };
}
export const untouched = (c: Cut) => !c.turn && !c.flip && !c.angle && c.area.w > 0.9999 && c.area.h > 0.9999;
