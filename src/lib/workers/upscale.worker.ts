/**
 * Makes pictures larger on this device, with two networks from Real-ESRGAN (BSD license, see scripts/upscale-model.py).
 * The fast one takes about 0.3 seconds for each megapixel on a good graphics card and 7 seconds on a processor.
 * The fine one takes about 9 times as long on a graphics card, and 22 times on a processor. Both always make a picture 4 times as wide and high, tile by tile.
 */
import * as fastWeights from '../../models/upscale-fast.weights?url';
import * as fineWeights from '../../models/upscale-fine.weights?url';
import * as fast16 from '../../models/upscale-fast-16.onnx?packed';
import * as fast32 from '../../models/upscale-fast-32.onnx?packed';
import * as fine16 from '../../models/upscale-fine-16.onnx?packed';
import * as fine32 from '../../models/upscale-fine-32.onnx?packed';
import { planFor, reach, type Size } from '../enlarge.ts';
import { ConvertError } from '../types.ts';
import { decode, encode, scaled } from './image.ts';
import { engineFor, type Network } from './net.ts';
import { partOf, spread, tilesOf, type Cutting, type Tile } from './tiles.ts';
import { unpackBytes } from './weights.ts';

/** What the page would like to have. The first one is the most urgent. */
export interface Wish { id: number; key: string; file: File; format: string; fine: boolean; size: Size; target: 'jpg' | 'png' | 'webp' }
export type UpscaleJob = { op: 'warm' } | { op: 'want'; wishes: Wish[]; /** Pictures that are still open. */ ids: number[] };
export type UpscaleNews =
  /** left: seconds until it is done. */
  | { type: 'step'; id: number; stage: string; progress: number | null; left: number | null }
  /** A finished part, for watching. Places are from 0 to 1. `first` starts a new picture of that size, and `clear` replaces what was there. */
  | { type: 'part'; id: number; first: boolean; clear: boolean; width: number; height: number; x: number; y: number; image: ImageBitmap }
  /** pace: seconds for one megapixel of the original. */
  | { type: 'made'; id: number; key: string; blob: Blob; width: number; height: number; notes: string[]; fine: boolean; pace: number }
  | { type: 'failed'; id: number; key: string; message: string; hint?: string };

const post = (m: UpscaleNews, transfer: Transferable[] = []) => self.postMessage(m, { transfer });

/** A soft slope from dark to light. The networks have to give it back about as it was. */
const probe: Network['probe'] = async (run) => {
  const n = 64, slope = Float32Array.from({ length: 3 * n * n }, (_, i) => 40 + (i % n) * 2 + ((i / n) | 0) % n);
  const out = await run(slope, [1, 3, n, n]);
  let off = 0;
  for (let c = 0; c < 3; c++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) off += Math.abs(out[c * 16 * n * n + (y * 4 + 2) * 4 * n + x * 4 + 2] - slope[(c * n + y) * n + x]);
  return off / slope.length < 6;
};
const common = { unpackWeights: unpackBytes, probe, threads: 12 };
const FAST = {
  engine: engineFor({ ...common, name: 'upscaler', graph16: fast16, graph32: fast32, weights: [fastWeights.default], weightBytes: 1_282_752 }),
  cutting: (): Cutting => ({ side: 256, pad: 16, fade: 4 }),
};
const FINE = {
  engine: engineFor({ ...common, name: 'finest upscaler', graph16: fine16, graph32: fine32, weights: [fineWeights.default], weightBytes: 17_723_520 }),
  // Smaller tiles on a processor, which needs seconds for each, so that it can stop soon.
  cutting: (card: boolean): Cutting => ({ side: card ? 256 : 192, pad: 24, fade: 8 }),
};

/** The enlarged picture, before it is brought to its size and saved. It is kept for a while, because people try more than one size. */
interface Master { canvas: OffscreenCanvas; width: number; height: number; clear: boolean; /** This device could not hold more. */ short: boolean; notes: string[]; pace: number }
const masters = new Map<string, Master>();
const name = (w: { id: number; fine: boolean }) => `${w.id}|${w.fine}`;
const KEEP = 90e6;
function remember(k: string, m: Master) {
  masters.set(k, m);
  let sum = 0;
  for (const [key, { canvas }] of [...masters].reverse()) if ((sum += canvas.width * canvas.height) > KEEP && key !== k) masters.delete(key);
}

let wishes: Wish[] = [];
const wanted = (w: Wish) => wishes.find((x) => x.id === w.id && x.fine === w.fine);
/** Whether a picture made that large is enough for what is wanted now. */
const enough = (w: Wish, width: number, height: number, scale: number) => { const now = wanted(w); return !!now && reach(width, height, now.size) <= scale; };
/** Lets messages in, so that new wishes are heard. */
const breathe = () => new Promise((r) => setTimeout(r));

/** Large canvases fail silently on some devices, above all on phones. */
function canvasOf(w: number, h: number): [OffscreenCanvas, OffscreenCanvasRenderingContext2D] | null {
  try {
    const canvas = new OffscreenCanvas(w, h), c = canvas.getContext('2d', { willReadFrequently: true })!;
    c.fillRect(w - 1, h - 1, 1, 1);
    if (c.getImageData(w - 1, h - 1, 1, 1).data[3] !== 255) return null;
    c.clearRect(w - 1, h - 1, 1, 1);
    return [canvas, c];
  } catch { return null; }
}

async function enlarge(w: Wish): Promise<Master | null> {
  const step = (stage: string, progress: number | null = null, left: number | null = null) => post({ type: 'step', id: w.id, stage, progress, left });
  step('Opening picture');
  const { engine, cutting } = w.fine ? FINE : FAST;
  const loading = engine.ready();
  loading.catch(() => {});
  const { image, notes } = await decode(w);
  const { width, height } = image;
  let scale = reach(width, height, w.size);
  const tooLarge = () => new ConvertError(`This picture is large already: ${width} × ${height} pixels.`, 'Twice as wide and high would not fit into the browser on this device.');
  if (!scale) { image.close(); throw tooLarge(); }
  const [source, s] = canvasOf(width, height) ?? [];
  if (!source || !s) { image.close(); throw tooLarge(); }
  s.drawImage(image, 0, 0);
  image.close();
  const px = s.getImageData(0, 0, width, height).data;
  source.width = source.height = 1;

  let alpha: Uint8Array | null = null;
  if (!['jpg', 'heic', 'bmp'].includes(w.format)) {
    for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { alpha = new Uint8Array(width * height); break; }
    if (alpha) { for (let i = 0; i < alpha.length; i++) alpha[i] = px[i * 4 + 3]; spread(px, width, height); }
  }
  let made = canvasOf(width * scale, height * scale);
  const short = !made && scale === 4;
  if (short) made = canvasOf(width * (scale = 2), height * scale);
  const mask = alpha && made ? canvasOf(width * scale, height * scale) : null;
  if (!made || (alpha && !mask)) throw tooLarge();
  const [canvas, c] = made;

  const quiet = engine.listen((stage, progress) => step(stage, progress));
  let card: boolean;
  try { ({ card } = await loading); } finally { quiet(); }
  await breathe();
  if (!wanted(w)) return null;

  const cut = cutting(card), tiles = tilesOf(width, height, cut), done = new Set<string>();
  /** The colors, or how solid the picture is, as three equal colors. */
  const run = (t: Tile, solid: boolean) => {
    const n = t.w * t.h, input = new Float32Array(3 * n);
    for (let y = 0, i = 0; y < t.h; y++) for (let x = 0, o = (t.y + y) * width + t.x; x < t.w; x++, i++, o++) {
      if (solid) input[i] = input[n + i] = input[2 * n + i] = alpha![o];
      else { input[i] = px[o * 4]; input[n + i] = px[o * 4 + 1]; input[2 * n + i] = px[o * 4 + 2]; }
    }
    return engine.run(input, [1, 3, t.h, t.w]);
  };
  /** How solid a tile is, when that is the same everywhere. */
  const even = (t: Tile) => {
    const v = alpha![t.y * width + t.x];
    for (let y = t.y; y < t.y + t.h; y++) for (let o = y * width + t.x, end = o + t.w; o < end; o++) if (alpha![o] !== v) return -1;
    return v;
  };
  const scratch = new OffscreenCanvas(cut.side * 4, cut.side * 4), sc = scratch.getContext('2d', { willReadFrequently: true })!;
  const put = (to: OffscreenCanvasRenderingContext2D, out: Float32Array, t: Tile) => {
    const p = partOf(out, t, width, height, scale as 4 | 2, cut.fade, (a, b) => done.has(`${t.col + a},${t.row + b}`)), { width: pw, height: ph } = p.image;
    sc.putImageData(p.image, 0, 0);
    to.drawImage(scratch, 0, 0, pw, ph, p.x, p.y, pw, ph);
    return { x: p.x, y: p.y, w: pw, h: ph };
  };

  step('Upscaling', 0);
  const small = Math.min(1, 2400 / Math.max(canvas.width, canvas.height)), vw = Math.round(canvas.width * small), vh = Math.round(canvas.height * small);
  const began = performance.now();
  // A graphics card works on the next tile while this one is put into place.
  let ahead: Promise<Float32Array> | null = null;
  for (const [i, t] of tiles.entries()) {
    const flat = alpha ? even(t) : 255;
    // Nobody sees the color of a tile that is see-through everywhere.
    const out = flat === 0 ? new Float32Array(3 * 16 * t.w * t.h) : await (ahead ?? run(t, false));
    ahead = card && !alpha && i + 1 < tiles.length ? run(tiles[i + 1], false) : null;
    ahead?.catch(() => {});
    const at = put(c, out, t);
    if (mask) put(mask[1], flat < 0 ? await run(t, true) : new Float32Array(3 * 16 * t.w * t.h).fill(flat), t);
    done.add(`${t.col},${t.row}`);

    const x0 = Math.floor(at.x * small), y0 = Math.floor(at.y * small), x1 = Math.min(vw, Math.ceil((at.x + at.w) * small)), y1 = Math.min(vh, Math.ceil((at.y + at.h) * small));
    const view = new OffscreenCanvas(x1 - x0, y1 - y0), v = view.getContext('2d')!;
    v.imageSmoothingQuality = 'high';
    // Drawing from the large canvas makes the browser copy all of it, so the preview comes from the tile where that is possible.
    if (!mask) v.drawImage(scratch, 0, 0, at.w, at.h, at.x * small - x0, at.y * small - y0, at.w * small, at.h * small);
    else {
      const show = (from: OffscreenCanvas) => { v.clearRect(0, 0, view.width, view.height); v.drawImage(from, x0 / small, y0 / small, view.width / small, view.height / small, 0, 0, view.width, view.height); };
      show(canvas);
      const color = v.getImageData(0, 0, view.width, view.height);
      show(mask[0]);
      const solid = v.getImageData(0, 0, view.width, view.height).data;
      for (let o = 0; o < solid.length; o += 4) color.data[o + 3] = solid[o];
      v.putImageData(color, 0, 0);
    }
    const bitmap = view.transferToImageBitmap();
    post({ type: 'part', id: w.id, first: i === 0, clear: !!mask, width: vw, height: vh, x: x0, y: y0, image: bitmap }, [bitmap]);
    const each = (performance.now() - began) / 1000 / (i + 1);
    step('Upscaling', (i + 1) / tiles.length, each * (tiles.length - i - 1));
    await breathe();
    if (!wanted(w) || (!short && !enough(w, width, height, scale))) { await ahead?.catch(() => {}); return null; }
  }
  const pace = (performance.now() - began) / 1000 / ((width * height) / 1e6);
  if (mask) for (let y = 0; y < canvas.height; y += 512) {
    const rows = Math.min(512, canvas.height - y), color = c.getImageData(0, y, canvas.width, rows), solid = mask[1].getImageData(0, y, canvas.width, rows).data;
    for (let o = 0; o < solid.length; o += 4) color.data[o + 3] = solid[o];
    c.putImageData(color, 0, y);
  }
  return { canvas, width, height, clear: !!alpha, short, notes, pace };
}

async function save(m: Master, w: Wish) {
  const largest = m.canvas.width / m.width;
  let { width, height, note } = planFor(m.width, m.height, w.size);
  // This device could not hold the full size, so there is less to choose from.
  if (width > m.canvas.width) { ({ width, height } = m.canvas); note = `More than ${largest} times as wide and high does not fit into the browser on this device`; }
  const notes = [...m.notes, note].filter(Boolean);
  post({ type: 'step', id: w.id, stage: 'Saving', progress: null, left: null });
  let canvas = width === m.canvas.width && height === m.canvas.height ? m.canvas : scaled(m.canvas, 0, 0, m.canvas.width, m.canvas.height, width, height);
  if (m.clear && w.target === 'jpg') {
    const flat = new OffscreenCanvas(width, height), f = flat.getContext('2d')!;
    f.fillStyle = '#fff';
    f.fillRect(0, 0, width, height);
    f.drawImage(canvas, 0, 0);
    canvas = flat;
    notes.push('Transparent areas were filled with white');
  }
  const blob = await encode(canvas, w.target, w.target === 'png' ? 100 : 92);
  post({ type: 'made', id: w.id, key: w.key, blob, width, height, notes, fine: w.fine, pace: m.pace });
}

let running = false;
async function work() {
  if (running) return;
  running = true;
  for (let w; (w = wishes[0]); ) {
    try {
      let m = masters.get(name(w)) ?? null;
      if (!m || (!m.short && !enough(w, m.width, m.height, m.canvas.width / m.width))) {
        masters.delete(name(w));
        m = await enlarge(w);
        if (!m) continue;
        remember(name(w), m);
      }
      // The wish may have changed in the meantime, to another size or format.
      const now = wanted(w);
      if (!now || (!m.short && !enough(now, m.width, m.height, m.canvas.width / m.width))) continue;
      await save(m, now);
      wishes = wishes.filter((x) => x.id !== now.id || x.key !== now.key);
    } catch (e) {
      const known = e instanceof ConvertError, now = wanted(w) ?? w;
      if (!known) console.error(e);
      post({ type: 'failed', id: w.id, key: now.key, message: known ? e.message : 'This picture could not be upscaled.', hint: known ? e.hint : 'It may be too large for this device. Try a smaller copy.' });
      wishes = wishes.filter((x) => x.id !== now.id || x.key !== now.key);
    }
    await breathe();
  }
  running = false;
}

self.onmessage = ({ data: p }: MessageEvent<UpscaleJob>) => {
  if (p.op === 'warm') return void FAST.engine.ready().catch(() => {});
  wishes = p.wishes;
  for (const k of masters.keys()) if (!p.ids.includes(Number(k.split('|')[0]))) masters.delete(k);
  void work();
};
