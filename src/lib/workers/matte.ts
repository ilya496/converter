/** Image math for cutouts. Maps hold a number from 0 (background) to 1 (subject) for every pixel. */

export interface Area { x: number; y: number; w: number; h: number }
export type Look = (a: Area) => Promise<Float32Array>;
/** The network always sees 512 by 512 pixels. */
export const SIDE = 512;

/** Draws a map onto a grid of another size, smoothly. */
export function resample(map: Float32Array, sw: number, sh: number, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h), x0 = new Int32Array(w), x1 = new Int32Array(w), tx = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const f = Math.max(0, Math.min(sw - 1, ((x + 0.5) / w) * sw - 0.5));
    x0[x] = f; x1[x] = Math.min(sw - 1, x0[x] + 1); tx[x] = f - x0[x];
  }
  for (let y = 0; y < h; y++) {
    const f = Math.max(0, Math.min(sh - 1, ((y + 0.5) / h) * sh - 0.5)), y0 = Math.floor(f), ty = f - y0;
    const a = y0 * sw, b = Math.min(sh - 1, y0 + 1) * sw, o = y * w;
    for (let x = 0; x < w; x++) {
      const t = tx[x], i = x0[x], j = x1[x];
      out[o + x] = (map[a + i] * (1 - t) + map[a + j] * t) * (1 - ty) + (map[b + i] * (1 - t) + map[b + j] * t) * ty;
    }
  }
  return out;
}

/** Average over a square around every spot. */
export function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const a = new Float32Array(src.length), b = new Float32Array(src.length), n = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const o = y * w, last = o + w - 1;
    let sum = src[o] * r;
    for (let x = 0; x <= r; x++) sum += src[Math.min(last, o + x)];
    for (let x = 0; x < w; x++) { a[o + x] = sum * n; sum += src[Math.min(last, o + x + r + 1)] - src[Math.max(o, o + x - r)]; }
  }
  const sum = new Float32Array(w);
  for (let y = -r; y <= r; y++) { const o = Math.max(0, Math.min(h - 1, y)) * w; for (let x = 0; x < w; x++) sum[x] += a[o + x]; }
  for (let y = 0; y < h; y++) {
    const o = y * w, p = Math.min(h - 1, y + r + 1) * w, m = Math.max(0, y - r) * w;
    for (let x = 0; x < w; x++) { b[o + x] = sum[x] * n; sum[x] += a[p + x] - a[m + x]; }
  }
  return b;
}

/** The part of the picture that holds the subject, with some room around it. Null when that is nearly everything. */
export function around(first: Float32Array, w: number, h: number): Area | null {
  let [l, t, r, b] = [SIDE, SIDE, -1, -1];
  for (let i = 0; i < first.length; i++) if (first[i] > 0.3) { const x = i % SIDE, y = (i / SIDE) | 0; if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; b = y; }
  if (r < 0) return null;
  const mx = (r - l + 1) * 0.12 + 10, my = (b - t + 1) * 0.12 + 10;
  const x0 = Math.round((Math.max(0, l - mx) / SIDE) * w), y0 = Math.round((Math.max(0, t - my) / SIDE) * h);
  const x1 = Math.round((Math.min(SIDE, r + mx) / SIDE) * w), y1 = Math.round((Math.min(SIDE, b + my) / SIDE) * h);
  return (x1 - x0) * (y1 - y0) > w * h * 0.8 ? null : { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

/** Puts the closer look into place. Things that only appear at its border, far from the subject, stay out. */
export function place(near: Float32Array, at: Area, first: Float32Array, w: number, h: number): Float32Array {
  const gate = blur(first, SIDE, SIDE, 12);
  for (let i = 0; i < gate.length; i++) gate[i] = Math.min(1, gate[i] * 8);
  const g = resample(gate, SIDE, SIDE, w, h), n = resample(near, SIDE, SIDE, at.w, at.h), out = new Float32Array(w * h);
  for (let y = 0; y < at.h; y++) for (let x = 0, o = (y + at.y) * w + at.x, i = y * at.w; x < at.w; x++, o++, i++) out[o] = n[i] * g[o];
  return out;
}

/** How alike two maps are, from 0 to 1. */
export function agreement(a: Float32Array, b: Float32Array): number {
  let both = 0, any = 0;
  for (let i = 0; i < a.length; i += 3) { both += Math.min(a[i], b[i]); any += Math.max(a[i], b[i]); }
  return any ? both / any : 1;
}

/** Tiles that lie on the outline, the busiest first. */
export function tiles(map: Float32Array, w: number, h: number, side: number, most: number): Area[] {
  const step = Math.round(side * 0.75), found = new Map<string, Area & { n: number }>();
  for (let y = 0; ; y += step) {
    const ty = Math.max(0, Math.min(y, h - side));
    for (let x = 0; ; x += step) {
      const tx = Math.max(0, Math.min(x, w - side)), a = { x: tx, y: ty, w: Math.min(side, w), h: Math.min(side, h) };
      let n = 0;
      for (let v = a.y; v < a.y + a.h; v += 3) for (let u = a.x, o = v * w + a.x; u < a.x + a.w; u += 3, o += 3) if (map[o] > 0.03 && map[o] < 0.97) n++;
      if (n * 9 > a.w * a.h * 0.004) found.set(`${tx},${ty}`, { ...a, n });
      if (x + side >= w) break;
    }
    if (y + side >= h) break;
  }
  return [...found.values()].sort((a, b) => b.n - a.n).slice(0, most);
}

/** Collects what the tiles say. A tile only counts where it roughly agrees with the look at the whole subject. */
export class Mosaic {
  sum: Float32Array;
  weight: Float32Array;
  constructor(readonly base: Float32Array, readonly w: number, readonly h: number) {
    this.sum = new Float32Array(base.length);
    this.weight = new Float32Array(base.length);
  }
  add(seen: Float32Array, a: Area) {
    const { base, w } = this, fine = resample(seen, SIDE, SIDE, a.w, a.h), old = new Float32Array(a.w * a.h);
    for (let y = 0; y < a.h; y++) old.set(base.subarray((y + a.y) * w + a.x, (y + a.y) * w + a.x + a.w), y * a.w);
    const r = Math.round(a.w / 32), p = blur(fine, a.w, a.h, r), q = blur(old, a.w, a.h, r);
    const hann = (i: number, n: number) => 0.501 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n);
    const wx = Float32Array.from({ length: a.w }, (_, i) => hann(i, a.w));
    for (let y = 0; y < a.h; y++) {
      const wy = hann(y, a.h);
      for (let x = 0, i = y * a.w, o = (y + a.y) * w + a.x; x < a.w; x++, i++, o++) {
        const trust = Math.max(0, Math.min(1, 1 - (Math.abs(p[i] - q[i]) - 0.12) * 5)), k = wx[x] * wy;
        this.sum[o] += k * (fine[i] * trust + old[i] * (1 - trust));
        this.weight[o] += k;
      }
    }
  }
  get(): Float32Array {
    const out = new Float32Array(this.base.length);
    for (let i = 0; i < out.length; i++) out[i] = (this.sum[i] + 0.02 * this.base[i]) / (this.weight[i] + 0.02);
    return out;
  }
}

/** Colors of the subject and of the background, spread smoothly over the whole picture. RGB RGB, 6 numbers for each spot. */
export interface Fields { w: number; h: number; data: Float32Array }

/** Looks up the clean colors on each side of the outline, so that the old background does not shine through hair and edges. */
/** How much a pixel counts for the color of the subject, and of the background, by its alpha. */
const INSIDE = Float32Array.from({ length: 256 }, (_, a) => (a / 255) ** 4), OUTSIDE = INSIDE.slice().reverse();

export function fields(px: Uint8ClampedArray, alpha: Uint8Array, w: number, h: number): Fields {
  const s = Math.max(2, Math.ceil(Math.max(w, h) / 512)), fw = Math.ceil(w / s), fh = Math.ceil(h / s);
  // Each level: weighted color sums (3) and weight (1), for subject and background.
  let level = { w: fw, h: fh, d: new Float32Array(fw * fh * 8) };
  const d = level.d;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = (((y / s) | 0) * fw + ((x / s) | 0)) * 8, f = INSIDE[alpha[i]], b = OUTSIDE[alpha[i]];
    const r = px[i * 4], g = px[i * 4 + 1], u = px[i * 4 + 2];
    if (f) { d[o] += r * f; d[o + 1] += g * f; d[o + 2] += u * f; d[o + 3] += f; }
    if (b) { d[o + 4] += r * b; d[o + 5] += g * b; d[o + 6] += u * b; d[o + 7] += b; }
  }
  for (let o = 0; o < level.d.length; o++) level.d[o] /= s * s;
  const levels = [level];
  while (Math.max(level.w, level.h) > 1) {
    const w2 = Math.ceil(level.w / 2), h2 = Math.ceil(level.h / 2), d = new Float32Array(w2 * h2 * 8);
    for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) {
      const i = (y * level.w + x) * 8, o = ((y >> 1) * w2 + (x >> 1)) * 8;
      for (let k = 0; k < 8; k++) d[o + k] += level.d[i + k] / 4;
    }
    levels.push((level = { w: w2, h: h2, d }));
  }
  // From coarse to fine: where a level knows little, the coarser one fills in.
  let up = new Float32Array(6);
  let prev = { w: 1, h: 1 };
  for (const l of levels.reverse()) {
    const out = new Float32Array(l.w * l.h * 6);
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
      const i = (y * l.w + x) * 8, o = (y * l.w + x) * 6;
      const cx = Math.max(0, Math.min(prev.w - 1, (x + 0.5) / 2 - 0.5)), cy = Math.max(0, Math.min(prev.h - 1, (y + 0.5) / 2 - 0.5));
      const x0 = cx | 0, y0 = cy | 0, x1 = Math.min(prev.w - 1, x0 + 1), y1 = Math.min(prev.h - 1, y0 + 1), tx = cx - x0, ty = cy - y0;
      for (let side = 0; side < 2; side++) {
        const k = l.d[i + side * 4 + 3], known = Math.min(1, k * 4), full = k > 1e-6;
        for (let c = 0; c < 3; c++) {
          const n = side * 3 + c;
          const far = (up[(y0 * prev.w + x0) * 6 + n] * (1 - tx) + up[(y0 * prev.w + x1) * 6 + n] * tx) * (1 - ty) + (up[(y1 * prev.w + x0) * 6 + n] * (1 - tx) + up[(y1 * prev.w + x1) * 6 + n] * tx) * ty;
          out[o + n] = full ? (l.d[i + side * 4 + c] / k) * known + far * (1 - known) : far;
        }
      }
    }
    up = out;
    prev = l;
  }
  return { w: fw, h: fh, data: up };
}

/** The subject by itself: its own colors, and how solid it is. `px` is the photo at any size and becomes the result. */
export function lift(px: Uint8ClampedArray, w: number, h: number, alpha: Uint8Array, aw: number, ah: number, f: Fields, top = 0, full = h) {
  const same = aw === w && ah === full;
  const c = new Float32Array(6);
  for (let y = 0; y < h; y++) {
    const ay = Math.max(0, Math.min(ah - 1, ((y + top + 0.5) / full) * ah - 0.5)), y0 = ay | 0, y1 = Math.min(ah - 1, y0 + 1), ty = ay - y0;
    const gy = Math.max(0, Math.min(f.h - 1, ((y + top + 0.5) / full) * f.h - 0.5)), g0 = gy | 0, g1 = Math.min(f.h - 1, g0 + 1), sy = gy - g0;
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
      let a: number;
      if (same) a = alpha[(y + top) * aw + x];
      else {
        const ax = Math.max(0, Math.min(aw - 1, ((x + 0.5) / w) * aw - 0.5)), x0 = ax | 0, x1 = Math.min(aw - 1, x0 + 1), tx = ax - x0;
        const p = alpha[y0 * aw + x0], q = alpha[y0 * aw + x1], r = alpha[y1 * aw + x0], s = alpha[y1 * aw + x1];
        a = p === q && p === r && p === s ? p : (p * (1 - tx) + q * tx) * (1 - ty) + (r * (1 - tx) + s * tx) * ty;
      }
      if (a >= 254.5) continue;
      if (a < 0.5) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue; }
      const gx = Math.max(0, Math.min(f.w - 1, ((x + 0.5) / w) * f.w - 0.5)), u0 = gx | 0, u1 = Math.min(f.w - 1, u0 + 1), sx = gx - u0;
      for (let k = 0; k < 6; k++) c[k] = (f.data[(g0 * f.w + u0) * 6 + k] * (1 - sx) + f.data[(g0 * f.w + u1) * 6 + k] * sx) * (1 - sy) + (f.data[(g1 * f.w + u0) * 6 + k] * (1 - sx) + f.data[(g1 * f.w + u1) * 6 + k] * sx) * sy;
      const t = a / 255;
      for (let k = 0; k < 3; k++) px[i + k] = c[k] + t * (px[i + k] - t * c[k] - (1 - t) * c[k + 3]);
      px[i + 3] = (px[i + 3] * a) / 255;
    }
  }
}

/** Numbers the canvas can use. Faint haze and nearly solid parts are cleaned up. */
export function toAlpha(map: Float32Array): Uint8Array {
  const out = new Uint8Array(map.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, (map[i] - 0.03) * 271.3 + 0.5));
  return out;
}

/** Left, top, right and bottom of everything that can be seen. */
export function bounds(alpha: Uint8Array, w: number, h: number): Area | null {
  let [l, t, r, b] = [w, h, -1, -1];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (alpha[i] > 40) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; b = y; }
  return r < 0 ? null : { x: l, y: t, w: r - l + 1, h: b - t + 1 };
}
