/**
 * Finds the main subject of a photo on this device, with BiRefNet lite (MIT license, see scripts/cutout-model.py).
 * It looks at the whole photo, then closer at the subject, then at small tiles along the outline. The first result is
 * shown right away. On a graphics card one look takes about 0.05 seconds, on a processor about one second.
 */
import * as W1 from '../../models/birefnet-1.weights?url';
import * as W2 from '../../models/birefnet-2.weights?url';
import * as graph16 from '../../models/birefnet-16.onnx?packed';
import * as graph32 from '../../models/birefnet-32.onnx?packed';
import { draw, touchedUp, type Scene } from '../scene.ts';
import { ConvertError } from '../types.ts';
import { decode } from './image.ts';
import { agreement, around, bounds, fields, lift, Mosaic, place, SIDE, tiles, toAlpha, resample, type Area, type Fields } from './matte.ts';
import { download, unpack } from './unpack.ts';
import { unpackWeights } from './weights.ts';

type Ort = typeof import('onnxruntime-web');
export type CutoutJob =
  | { op: 'warm' }
  | { op: 'cut'; id: number; file: File; format: string }
  | { op: 'drop'; id: number }
  | { op: 'save'; id: number; ticket: number; scene: Scene; box: Area | null; erase: ImageBitmap | null; restore: ImageBitmap | null; own: ImageBitmap | null; target: 'png' | 'jpg' | 'webp'; longest?: number };
export type CutoutNews =
  | { type: 'step'; id: number; stage: string; progress: number | null }
  | { type: 'photo'; id: number; width: number; height: number; view: ImageBitmap }
  /** left: tiles that are still to come. */
  | { type: 'cut'; id: number; subject: ImageBitmap; box: Area | null; left: number; sure: number }
  | { type: 'failed'; id: number; message: string; hint?: string }
  | { type: 'saved'; ticket: number; blob?: Blob; message?: string };

const post = (m: CutoutNews, transfer: Transferable[] = []) => self.postMessage(m, { transfer });

// ---------- engine ----------

interface Engine { run(input: Float32Array<ArrayBuffer>): Promise<Float32Array>; card: boolean }
let engine: Promise<Engine> | null = null;
let listeners: ((stage: string, progress: number | null) => void)[] = [];
let latest: [string, number | null] = ['Starting', null];
const tell = (stage: string, progress: number | null = null) => { latest = [stage, progress]; for (const l of listeners) l(stage, progress); };

/** Set when the graphics card let us down. The processor does the work then. */
let noCard = false;
class CardError extends Error {}

async function card(): Promise<GPUAdapter | null> {
  const gpu = (navigator as Navigator & { gpu?: GPU }).gpu;
  if (!gpu || noCard) return null;
  // Some browsers answer the first request before the graphics card is ready.
  for (let i = 0; i < 3; i++) {
    const a = await gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null);
    if (a) return a.info?.architecture === 'swiftshader' || (a as { isFallbackAdapter?: boolean }).isFallbackAdapter ? null : a;
    await new Promise((r) => setTimeout(r, 120));
  }
  return null;
}

async function start(): Promise<Engine> {
  const adapter = await card();
  const direct = 'Suspending' in WebAssembly;
  const kind = !adapter ? 'cpu' : direct ? 'direct' : 'card';
  const half = !!adapter?.features.has('shader-f16');
  const [runtime, glue] = await (kind === 'cpu'
    ? Promise.all([import('onnxruntime-web/ort-wasm-simd-threaded.wasm?packed'), import('onnxruntime-web/ort-wasm-simd-threaded.mjs?url')])
    : kind === 'direct'
      ? Promise.all([import('onnxruntime-web/ort-wasm-simd-threaded.jspi.wasm?packed'), import('onnxruntime-web/ort-wasm-simd-threaded.jspi.mjs?url')])
      : Promise.all([import('onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?packed'), import('onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url')]));
  const graph = half ? graph16 : graph32;
  const WEIGHTS = 38_270_752;
  const total = runtime.size + graph.size + WEIGHTS, got = [0, 0, 0, 0];
  const step = (i: number) => (n: number) => { got[i] = n; tell(`Getting the cutout engine (one time, ${Math.round(total / 1e6)} MB)`, Math.min(1, got.reduce((a, b) => a + b) / total)); };
  const [ort, wasm, net, a, b] = await Promise.all([
    (kind === 'cpu' ? import('onnxruntime-web/wasm') : kind === 'direct' ? import('onnxruntime-web/jspi') : import('onnxruntime-web/webgpu')) as Promise<Ort>,
    unpack(runtime.url, step(0)), unpack(graph.url, step(1)), download(W1.default, step(2)), download(W2.default, step(3)),
  ]);
  tell('Starting the cutout engine');
  ort.env.logLevel = 'error';
  ort.env.wasm.wasmBinary = wasm.buffer;
  ort.env.wasm.wasmPaths = { mjs: new URL(glue.default, self.location.href).href };
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(kind === 'cpu' ? 8 : 2, Math.ceil((navigator.hardwareConcurrency || 4) * 0.66))) : 1;
  if (adapter) (ort.env.webgpu as { adapter?: GPUAdapter }).adapter = adapter;
  const doubt = (e: unknown) => { throw adapter ? new CardError(String(e)) : e; };
  const session = await ort.InferenceSession.create(net, {
    executionProviders: [adapter ? 'webgpu' : 'wasm'], graphOptimizationLevel: 'all',
    externalData: [{ path: 'weights', data: unpackWeights([a, b], half) }],
  }).catch(doubt);
  const run = async (input: Float32Array<ArrayBuffer>) => {
    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIDE, SIDE]) });
    const raw = (await out[session.outputNames[0]].getData()) as Float32Array;
    const map = new Float32Array(raw.length);
    for (let i = 0; i < map.length; i++) map[i] = 1 / (1 + Math.exp(-raw[i]));
    return map;
  };
  if (adapter) {
    // The first run prepares the graphics card. It also shows whether the card can count.
    const probe = await run(new Float32Array(3 * SIDE * SIDE)).catch(doubt);
    if (!probe.every(Number.isFinite)) throw new CardError('The graphics card gave no usable result');
  }
  return { run, card: !!adapter };
}

function ready(): Promise<Engine> {
  return (engine ??= start().catch((e) => {
    console.warn(e);
    engine = null;
    // Whatever the graphics card did not like, the processor can do it too.
    if (e instanceof CardError) { noCard = true; return ready(); }
    throw new ConvertError('The cutout engine could not be loaded.', 'Check your internet connection, then try again.');
  }));
}

// ---------- looking ----------

const WORK = 2048;
interface Kept { file: File; format: string; width: number; height: number; w: number; h: number; alpha: Uint8Array; fields: Fields }
const kept = new Map<number, Kept>();
const dropped = new Set<number>();

const MEAN = [0.485, 0.456, 0.406], SPREAD = [0.229, 0.224, 0.225];
const table = Float32Array.from({ length: 768 }, (_, i) => ((i & 255) / 255 - MEAN[i >> 8]) / SPREAD[i >> 8]);
const eye = new OffscreenCanvas(SIDE, SIDE);
const see = eye.getContext('2d', { willReadFrequently: true })!;

function look(net: Engine, from: OffscreenCanvas, a: Area): Promise<Float32Array> {
  see.imageSmoothingQuality = 'high';
  // Clear areas count as white, not black.
  see.fillStyle = '#fff';
  see.fillRect(0, 0, SIDE, SIDE);
  see.drawImage(from, a.x, a.y, a.w, a.h, 0, 0, SIDE, SIDE);
  const d = see.getImageData(0, 0, SIDE, SIDE).data, n = SIDE * SIDE, input = new Float32Array(n * 3);
  for (let i = 0, p = 0; i < n; i++, p += 4) { input[i] = table[d[p]]; input[n + i] = table[256 + d[p + 1]]; input[2 * n + i] = table[512 + d[p + 2]]; }
  return net.run(input);
}

async function cut(id: number, file: File, format: string) {
  const step = (stage: string, progress: number | null = null) => post({ type: 'step', id, stage, progress });
  const gone = () => dropped.has(id);
  step('Opening picture');
  const loading = ready();
  loading.catch(() => {});
  const { image } = await decode({ file, format });
  const { width, height } = image, s = Math.min(1, WORK / Math.max(width, height));
  const w = Math.max(1, Math.round(width * s)), h = Math.max(1, Math.round(height * s));
  const work = new OffscreenCanvas(w, h), c = work.getContext('2d', { willReadFrequently: true })!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(image, 0, 0, w, h);
  image.close();
  const px = c.getImageData(0, 0, w, h);
  const view = await createImageBitmap(work);
  post({ type: 'photo', id, width, height, view }, [view]);

  listeners.push(step);
  step(...latest);
  let net: Engine;
  try { net = await loading; } finally { listeners = listeners.filter((l) => l !== step); }
  if (gone()) return;

  const send = async (map: Float32Array, left: number, sure: number) => {
    const alpha = toAlpha(map);
    // See-through parts of the picture stay see-through.
    if (!['jpg', 'heic', 'bmp'].includes(format)) for (let i = 0; i < alpha.length; i++) alpha[i] = (alpha[i] * px.data[i * 4 + 3]) / 255;
    const f = fields(px.data, alpha, w, h), out = new ImageData(new Uint8ClampedArray(px.data), w, h);
    lift(out.data, w, h, alpha, w, h, f);
    const subject = await createImageBitmap(out);
    if (gone()) return subject.close();
    kept.set(id, { file, format, width, height, w, h, alpha, fields: f });
    const b = bounds(alpha, w, h);
    post({ type: 'cut', id, subject, box: b && { x: b.x / s, y: b.y / s, w: b.w / s, h: b.h / s }, left, sure }, [subject]);
  };

  step('Finding the subject');
  let t = performance.now();
  const first = await look(net, work, { x: 0, y: 0, w, h });
  const slow = performance.now() - t > 400;
  let sure = 0;
  for (const v of first) if (v > sure) sure = v;
  let map = resample(first, SIDE, SIDE, w, h);
  if (sure < 0.3) return send(map, 0, sure);

  const at = around(first, w, h);
  if (at) {
    if (slow) await send(map, 1, sure);
    if (gone()) return;
    const closer = place(await look(net, work, at), at, first, w, h);
    // The closer look has the finer outline, but it must still be about the same thing.
    if (agreement(closer, map) > 0.6) map = closer;
  }
  const side = Math.min(576, w, h);
  const list = Math.max(at?.w ?? w, at?.h ?? h) > SIDE * 1.4 ? tiles(map, w, h, side, slow ? 12 : 24) : [];
  // The page already shows this one. The tiles come while it is being revealed.
  await send(map, list.length, sure);
  if (!list.length) return;
  const mosaic = new Mosaic(map, w, h);
  t = performance.now();
  for (const [i, a] of list.entries()) {
    if (gone()) return;
    mosaic.add(await look(net, work, a), a);
    // Patience has limits: the busiest tiles came first, so what is left matters least.
    const spent = performance.now() - t;
    if (spent > 14_000 && i < list.length - 1) break;
    if (slow && i % 4 === 3 && i < list.length - 1) await send(mosaic.get(), list.length - 1 - i, sure);
    // Lets messages in, so that a picture that was taken away stops here.
    await new Promise((r) => setTimeout(r));
  }
  await send(mosaic.get(), 0, sure);
}

// ---------- saving ----------

const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
async function save(p: Extract<CutoutJob, { op: 'save' }>): Promise<Blob> {
  const k = kept.get(p.id)!;
  const { image } = await decode(k);
  const { width, height } = image;
  const lifted = new OffscreenCanvas(width, height), c = lifted.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(image, 0, 0);
  // In strips, so that a very large photo is not in memory three times.
  for (let y = 0; y < height; y += 512) {
    const part = c.getImageData(0, y, width, Math.min(512, height - y));
    lift(part.data, width, part.height, k.alpha, k.w, k.h, k.fields, y, height);
    c.putImageData(part, 0, y);
  }
  const subject = p.erase || p.restore ? (touchedUp(image, lifted, p.erase, p.restore, width, height) as OffscreenCanvas) : lifted;
  const out = new OffscreenCanvas(1, 1);
  draw(out, p.scene, image, subject, p.box, p.own, 1);
  image.close();
  let result = out;
  const longest = p.longest ?? 0;
  if (longest && Math.max(out.width, out.height) !== longest) {
    const s = longest / Math.max(out.width, out.height);
    result = new OffscreenCanvas(Math.round(out.width * s), Math.round(out.height * s));
    const r = result.getContext('2d')!;
    r.imageSmoothingQuality = 'high';
    r.drawImage(out, 0, 0, result.width, result.height);
  }
  const { encode } = await import('./image.ts');
  return p.target === 'webp' ? encode(result, 'webp', 92) : result.convertToBlob({ type: TYPES[p.target], quality: 0.93 });
}

// One picture after the other: they all share one engine.
let line = Promise.resolve();
self.onmessage = ({ data: p }: MessageEvent<CutoutJob>) => {
  if (p.op === 'warm') ready().catch(() => {});
  else if (p.op === 'drop') { dropped.add(p.id); kept.delete(p.id); }
  else if (p.op === 'cut') {
    dropped.delete(p.id);
    line = line.then(() => (dropped.has(p.id) ? undefined : cut(p.id, p.file, p.format))).catch((e) => {
      const known = e instanceof ConvertError;
      if (!known) console.error(e);
      post({ type: 'failed', id: p.id, message: known ? e.message : 'This picture could not be cut out.', hint: known ? e.hint : 'It may be too large for this device. Try a smaller copy.' });
    });
  } else {
    save(p).then((blob) => post({ type: 'saved', ticket: p.ticket, blob }), (e) => { console.error(e); post({ type: 'saved', ticket: p.ticket, message: 'This picture is too large to save on this device.' }); });
  }
};
