/** The page's side of the upscale worker. The page says what it wants, and hears about every step. */
import type { UpscaleJob, UpscaleNews, Wish } from '../workers/upscale.worker.ts';

let worker: Worker | null = null;
let rest: ReturnType<typeof setTimeout> | undefined;
let hear: ((n: UpscaleNews) => void) | null = null;
let wishes: Wish[] = [];

function open(): Worker {
  clearTimeout(rest);
  if (worker) return worker;
  worker = new Worker(new URL('../workers/upscale.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }: MessageEvent<UpscaleNews>) => hear?.(data);
  worker.onerror = (e) => {
    console.warn(e.message);
    worker?.terminate();
    worker = null;
    for (const w of wishes) hear?.({ type: 'failed', id: w.id, key: w.key, message: 'The upscaler stopped.', hint: 'The device may be out of memory. Try a smaller picture, or close other tabs.' });
  };
  return worker;
}
const send = (m: UpscaleJob) => open().postMessage(m);

/** Gets the engine while the visitor is still choosing a picture. */
export const warm = () => send({ op: 'warm' });
export const listen = (l: (n: UpscaleNews) => void) => { hear = l; };
/** Replaces everything that was wanted before. What nobody wants any more stops. */
export function want(list: Wish[], ids: number[]) {
  wishes = list;
  send({ op: 'want', wishes, ids });
}
/** The engine takes a lot of memory, so it does not stay forever once the tool is closed. */
export function leave() {
  hear = null;
  if (worker) want([], []);
  clearTimeout(rest);
  rest = setTimeout(() => { if (!hear) { worker?.terminate(); worker = null; } }, 60_000);
}
