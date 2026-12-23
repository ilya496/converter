/** The page's side of the cutout worker. One worker keeps the engine, so only the first picture has to wait for it. */
import { ConvertError, type OutFile } from '../types.ts';
import type { CutoutJob, CutoutNews } from '../workers/cutout.worker.ts';

type News = Exclude<CutoutNews, { type: 'saved' }>;
type Save = Omit<Extract<CutoutJob, { op: 'save' }>, 'op' | 'ticket'>;

let worker: Worker | null = null;
let rest: ReturnType<typeof setTimeout> | undefined;
let ticket = 0;
const watching = new Map<number, (n: News) => void>();
const saving = new Map<number, { ok(b: Blob): void; fail(e: Error): void }>();

function open(): Worker {
  clearTimeout(rest);
  if (worker) return worker;
  worker = new Worker(new URL('../workers/cutout.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }: MessageEvent<CutoutNews>) => {
    if (data.type !== 'saved') return watching.get(data.id)?.(data);
    const s = saving.get(data.ticket);
    saving.delete(data.ticket);
    if (data.blob) s?.ok(data.blob); else s?.fail(new ConvertError(data.message!));
  };
  worker.onerror = (e) => {
    console.warn(e.message);
    for (const [id, tell] of watching) tell({ type: 'failed', id, message: 'The cutout engine stopped.', hint: 'The device may be out of memory. Try a smaller picture, or close other tabs.' });
    for (const s of saving.values()) s.fail(new ConvertError('The cutout engine stopped.'));
    saving.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}
const send = (m: CutoutJob, transfer: Transferable[] = []) => open().postMessage(m, transfer);

/** Gets the engine while the visitor is still choosing a picture. */
export const warm = () => send({ op: 'warm' });
export function cut(id: number, file: File, format: string, news: (n: News) => void) {
  watching.set(id, news);
  send({ op: 'cut', id, file, format });
}
export function drop(id: number) {
  watching.delete(id);
  worker?.postMessage({ op: 'drop', id } satisfies CutoutJob);
}
export function save(p: Save, name: string): Promise<OutFile> {
  const t = ++ticket;
  return new Promise<Blob>((ok, fail) => {
    saving.set(t, { ok, fail });
    send({ op: 'save', ticket: t, ...p }, [p.erase, p.restore].filter((x) => !!x));
  }).then((blob) => ({ name, blob }));
}
/** The engine takes a lot of memory, so it does not stay forever once the tool is closed. */
export function leave() {
  clearTimeout(rest);
  rest = setTimeout(() => { if (!watching.size) { worker?.terminate(); worker = null; } }, 60_000);
}
