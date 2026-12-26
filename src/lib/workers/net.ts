/**
 * Runs neural networks on this device: on the graphics card where there is a good one, otherwise on the processor.
 * Background removal and the upscaler use it, each in its own worker.
 */
import { ConvertError } from '../types.ts';
import { download, unpack } from './unpack.ts';

type Ort = typeof import('onnxruntime-web');
type Input = Float32Array<ArrayBuffer>;
type Run = (input: Input, shape: number[]) => Promise<Float32Array>;
interface Packed { url: string; size: number }

export interface Network {
  /** For the visitor, such as "cutout engine". */
  name: string;
  /** With 16-bit numbers for graphics cards that know them, and with 32-bit ones for everything else. */
  graph16: Packed; graph32: Packed;
  weights: string[]; weightBytes: number;
  unpackWeights(parts: Uint8Array[], half: boolean): Uint8Array;
  /** The most processor cores that make it faster. */
  threads: number;
  /** A first run prepares the graphics card. It also shows whether the card can count. */
  probe(run: Run): Promise<boolean>;
}

/** Set when the graphics card let us down. The processor does the work then. */
let noCard = false;
/** Goes up when that happens, so that everything running on the card starts again. */
let round = 0;
class CardError extends Error {}

async function findCard(): Promise<GPUAdapter | null> {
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

interface Runtime { adapter: GPUAdapter | null; size: number; load(report: (bytes: number) => void): Promise<Ort> }
let runtime: Promise<Runtime> | null = null;

async function findRuntime(threads: number): Promise<Runtime> {
  const adapter = await findCard();
  const kind = !adapter ? 'cpu' : 'Suspending' in WebAssembly ? 'direct' : 'card';
  const [engine, glue] = await (kind === 'cpu'
    ? Promise.all([import('onnxruntime-web/ort-wasm-simd-threaded.wasm?packed'), import('onnxruntime-web/ort-wasm-simd-threaded.mjs?url')])
    : kind === 'direct'
      ? Promise.all([import('onnxruntime-web/ort-wasm-simd-threaded.jspi.wasm?packed'), import('onnxruntime-web/ort-wasm-simd-threaded.jspi.mjs?url')])
      : Promise.all([import('onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?packed'), import('onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url')]));
  const found: Runtime = {
    adapter, size: engine.size,
    async load(report) {
      const [ort, wasm] = await Promise.all([
        (kind === 'cpu' ? import('onnxruntime-web/wasm') : kind === 'direct' ? import('onnxruntime-web/jspi') : import('onnxruntime-web/webgpu')) as Promise<Ort>,
        unpack(engine.url, report),
      ]);
      ort.env.logLevel = 'error';
      ort.env.wasm.wasmBinary = wasm.buffer;
      ort.env.wasm.wasmPaths = { mjs: new URL(glue.default, self.location.href).href };
      ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(kind === 'cpu' ? threads : 2, Math.ceil((navigator.hardwareConcurrency || 4) * 0.66))) : 1;
      if (adapter) (ort.env.webgpu as { adapter?: GPUAdapter }).adapter = adapter;
      // A second network finds everything in place.
      found.size = 0;
      found.load = async () => ort;
      return ort;
    },
  };
  return found;
}

export interface Engine {
  /** Loads everything that is still missing. */
  ready(): Promise<{ card: boolean }>;
  run: Run;
  /** Tells how far the loading is, until the returned function is called. */
  listen(tell: (stage: string, progress: number | null) => void): () => void;
}

export function engineFor(n: Network): Engine {
  let started: Promise<{ run: Run; card: boolean }> | null = null, at = -1;
  const listeners = new Set<(stage: string, progress: number | null) => void>();
  let latest: [string, number | null] = ['Starting', null];
  const tell = (stage: string, progress: number | null = null) => { latest = [stage, progress]; for (const l of listeners) l(stage, progress); };

  async function start() {
    const found = await (runtime ??= findRuntime(n.threads)), { adapter } = found;
    const half = !!adapter?.features.has('shader-f16'), graph = half ? n.graph16 : n.graph32;
    const total = found.size + graph.size + n.weightBytes, got: number[] = [];
    const step = (i: number) => (bytes: number) => { got[i] = bytes; tell(`Getting the ${n.name} (one time, ${Math.round(total / 1e6)} MB)`, Math.min(1, got.reduce((a, b) => a + b, 0) / total)); };
    const [ort, net, ...weights] = await Promise.all([found.load(step(0)), unpack(graph.url, step(1)), ...n.weights.map((url, i) => download(url, step(i + 2)))]);
    tell(`Starting the ${n.name}`);
    const doubt = (e: unknown) => { throw adapter ? new CardError(String(e)) : e; };
    const session = await ort.InferenceSession.create(net, {
      executionProviders: [adapter ? 'webgpu' : 'wasm'], graphOptimizationLevel: 'all',
      externalData: [{ path: 'weights', data: n.unpackWeights(weights, half) }],
    }).catch(doubt);
    const run: Run = async (input, shape) => {
      const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, shape) });
      return (await out[session.outputNames[0]].getData()) as Float32Array;
    };
    if (adapter && !(await n.probe(run).catch(doubt))) throw new CardError('The graphics card gave no usable result');
    return { run, card: !!adapter };
  }
  /** Whatever the graphics card did not like, the processor can do it too. */
  function withoutCard(from: number) {
    if (from !== round) return;
    noCard = true;
    runtime = null;
    round++;
  }
  function ready(): Promise<{ run: Run; card: boolean }> {
    if (started && at === round) return started;
    const now = (at = round);
    return (started = start().catch((e) => {
      console.warn(e);
      started = null;
      if (e instanceof CardError) { withoutCard(now); return ready(); }
      runtime = null;
      throw new ConvertError(`The ${n.name} could not be loaded.`, 'Check your internet connection, then try again.');
    }));
  }
  return {
    ready,
    async run(input, shape) {
      const net = await ready(), now = round;
      try {
        return await net.run(input, shape);
      } catch (e) {
        // A card can also stop later, for example when another program needs its memory.
        if (!net.card) throw e;
        console.warn(e);
        withoutCard(now);
        return (await ready()).run(input, shape);
      }
    },
    listen(l) {
      listeners.add(l);
      l(...latest);
      return () => listeners.delete(l);
    },
  };
}
