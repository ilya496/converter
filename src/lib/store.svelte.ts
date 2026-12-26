import { detect, sniffText } from './detect.ts';
import { convert, warmUp } from './engines/run.ts';
import { defaultTarget, FORMATS, groupOf, TARGETS, targetsFor, canResave, type GroupKey } from './formats.ts';
import { route } from './route.svelte.ts';
import { settingsFor, withDefaults } from './settings.ts';
import { track, trackFiles } from './track.ts';
import { ConvertError, isAbort, type OutFile, type Settings, type Source } from './types.ts';

let nextId = 1;

export type Status = 'queued' | 'running' | 'done' | 'error' | 'cancelled';

export class Job {
  id = nextId++;
  status = $state<Status>('queued');
  stage = $state('Waiting for its turn');
  progress = $state<number | null>(null);
  files = $state.raw<OutFile[]>([]);
  notes = $state.raw<string[]>([]);
  error = $state('');
  hint = $state('');
  startedAt = $state(0);
  took = $state(0);
  downloaded = $state(false);
  controller = new AbortController();
  /** When the current progress bar began moving, for the time estimate. */
  progressFrom = 0;
  constructor(
    public items: Item[],
    public target: string,
    public settings: Settings,
    public key: string,
    public group: GroupKey,
  ) {}
  get active() { return this.status === 'queued' || this.status === 'running'; }
  get size() { return this.files.reduce((n, f) => n + f.blob.size, 0); }
}

export class Item {
  id = nextId++;
  thumb = $state<string | null>(null);
  constructor(public file: File, public format: string, public note?: string) {}
  get group() { return groupOf(this.format); }
  get base() { return this.file.name.replace(/\.[^.]+$/, '') || this.file.name; }
  get source(): Source { return { file: this.file, format: this.format, base: this.base }; }
}

export interface Rejected { id: number; name: string; reason: string; hint?: string }

const ORDER: GroupKey[] = ['image', 'gif', 'video', 'audio', 'pdf', 'document', 'data'];
const cores = navigator.hardwareConcurrency || 4;
const lowMemory = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
/** Images, documents and data run side by side. Video uses every core by itself, so it goes one at a time. */
const LIGHT_LIMIT = lowMemory ? 2 : Math.max(2, Math.min(12, Math.floor(cores / 2)));
/** Opened photos take far more memory than their files do. Beyond four at once, their total size is limited. */
const LIGHT_BYTES = 60e6;

class Store {
  items = $state<Item[]>([]);
  jobs = $state<Job[]>([]);
  rejected = $state<Rejected[]>([]);
  checking = $state(0);
  /** Chosen target and settings, kept per group so switching formats does not lose them. */
  targets = $state<Partial<Record<GroupKey, string>>>({});
  values = $state<Record<string, Settings>>({});
  /** Read out by screen readers. */
  announcement = $state('');

  groups = $derived(ORDER.map((key) => ({ key, items: this.items.filter((i) => i.group === key) })).filter((g) => g.items.length));
  activeJobs = $derived(this.jobs.filter((j) => j.active));

  async add(files: File[]) {
    if (!files.length) return;
    this.checking += files.length;
    const added: Item[] = [];
    let refused = 0;
    for (const file of files) {
      try {
        const twin = this.items.some((i) => i.file.name === file.name && i.file.size === file.size && i.file.lastModified === file.lastModified);
        if (twin) continue;
        const d = await detect(file);
        if (d.format) added.push(new Item(file, d.format, d.note));
        else { refused++; this.rejected.push({ id: nextId++, name: file.name, reason: d.reason!, hint: d.hint }); }
      } catch {
        refused++;
        this.rejected.push({ id: nextId++, name: file.name, reason: 'This file could not be read.', hint: 'If it is a folder, open it and add the files inside.' });
      } finally {
        this.checking--;
      }
    }
    trackFiles(added.map((i) => i.format), refused);
    for (const item of added) this.chooseTarget(item);
    this.items.push(...added);
    for (const item of added) void makeThumb(item);
    void warmUp(added.map((i) => i.format));
    this.announcement = added.length ? `${added.length} ${added.length === 1 ? 'file' : 'files'} added` : 'No files were added';
  }

  addText(text: string) {
    const format = sniffText(text);
    if (format) void this.add([new File([text], `pasted.${format}`, { lastModified: Date.now() })]);
  }

  private chooseTarget(item: Item) {
    const g = item.group;
    if (this.targets[g]) return;
    const to = route.to;
    this.targets[g] = to && targetsFor(item.format).includes(to) ? to : defaultTarget(item.format);
  }

  options(g: GroupKey): string[] {
    const formats = new Set(this.items.filter((i) => i.group === g).map((i) => i.format));
    return TARGETS[g].filter((t) => canResave(g) || !(formats.size === 1 && formats.has(t)));
  }

  target(g: GroupKey): string {
    const options = this.options(g);
    const t = this.targets[g];
    return t && options.includes(t) ? t : options[0];
  }

  defs(g: GroupKey) {
    return settingsFor(g, this.target(g), this.items.filter((i) => i.group === g).length);
  }
  settings(g: GroupKey): Settings {
    return withDefaults(this.defs(g), this.values[`${g}:${this.target(g)}`] ?? {});
  }
  set(g: GroupKey, id: string, value: string | number | boolean) {
    const k = `${g}:${this.target(g)}`;
    this.values[k] = { ...this.values[k], [id]: value };
  }

  merging(g: GroupKey) {
    return g === 'image' && this.target(g) === 'pdf' && this.settings(g).merge === true;
  }
  private key(g: GroupKey, items: Item[]) {
    return `${items.map((i) => i.id).join(',')}|${this.target(g)}|${JSON.stringify(this.settings(g))}`;
  }

  /** What pressing Convert would do now: anything not already done with the current choices. */
  pending(g: GroupKey): Item[][] {
    const target = this.target(g);
    const items = this.items.filter((i) => i.group === g && (canResave(g) || i.format !== target));
    const sets = this.merging(g) ? [items] : items.map((i) => [i]);
    const settled = new Set(this.jobs.filter((j) => j.active || j.status === 'done').map((j) => j.key));
    return sets.filter((s) => s.length && !settled.has(this.key(g, s)));
  }

  start(g: GroupKey) {
    const target = this.target(g), settings = this.settings(g);
    for (const items of this.pending(g)) this.enqueue(new Job(items, target, settings, this.key(g, items), g));
    this.pump();
  }

  private enqueue(job: Job) {
    // A newer result for the same file and format takes the place of the older one.
    const same = (j: Job) => j.target === job.target && j.items.map((i) => i.id).join() === job.items.map((i) => i.id).join();
    const mergedAgain = (j: Job) => job.items.length > 1 && j.items.length > 1 && j.group === job.group;
    for (const old of this.jobs) if ((same(old) || mergedAgain(old)) && old.active) old.controller.abort();
    this.jobs = [...this.jobs.filter((j) => !same(j) && !mergedAgain(j)), job];
  }

  retry(job: Job) {
    this.enqueue(new Job(job.items, job.target, job.settings, job.key, job.group));
    this.pump();
  }

  private pump() {
    const heavy = (j: Job) => j.group === 'video' || j.group === 'audio' || (j.group === 'gif' && !['png', 'jpg'].includes(j.target));
    const bytes = (j: Job) => j.items.reduce((n, i) => n + i.file.size, 0);
    for (const job of this.jobs) {
      if (job.status !== 'queued') continue;
      const running = this.jobs.filter((j) => j.status === 'running' && heavy(j) === heavy(job));
      const fits = heavy(job)
        ? running.length === 0
        : running.length < Math.min(4, LIGHT_LIMIT) || (running.length < LIGHT_LIMIT && running.reduce((n, j) => n + bytes(j), bytes(job)) <= LIGHT_BYTES);
      if (fits) void this.run(job);
    }
  }

  private async run(job: Job) {
    job.status = 'running';
    job.stage = 'Starting';
    job.startedAt = performance.now();
    const label = FORMATS[job.target].label;
    const count = (result: 'done' | 'failed') => track('convert', { conversion: `${job.items[0].format}-to-${job.target}`, result });
    try {
      const out = await convert(job.items.map((i) => i.source), job.target, job.settings, {
        signal: job.controller.signal,
        report: (stage, progress = null) => {
          if (stage !== job.stage || (progress !== null && job.progress === null)) job.progressFrom = performance.now();
          job.stage = stage;
          job.progress = progress;
        },
      });
      if (job.controller.signal.aborted) { job.status = 'cancelled'; return; }
      job.files = out.files;
      job.notes = [...new Set(out.notes)];
      job.took = (performance.now() - job.startedAt) / 1000;
      job.status = 'done';
      count('done');
      this.announcement = `${job.items[0].file.name} converted to ${label}`;
    } catch (e) {
      if (isAbort(e) || job.controller.signal.aborted) { job.status = 'cancelled'; return; }
      if (!(e instanceof ConvertError)) console.error(e);
      job.error = e instanceof ConvertError ? e.message : `Something went wrong while making the ${label} file.`;
      job.hint = e instanceof ConvertError ? (e.hint ?? '') : 'Try again. If it keeps failing, the file may use a feature this converter does not know.';
      job.status = 'error';
      count('failed');
      this.announcement = `${job.items[0].file.name} failed. ${job.error}`;
    } finally {
      this.pump();
    }
  }

  cancel(job: Job) {
    job.controller.abort();
    if (job.status === 'queued') job.status = 'cancelled';
    this.pump();
  }
  cancelGroup(g: GroupKey) {
    const active = this.jobs.filter((j) => j.group === g && j.active);
    // Waiting jobs go first, so none of them starts when the running one ends.
    for (const j of active.filter((j) => j.status === 'queued')) j.status = 'cancelled';
    for (const j of active) j.controller.abort();
  }

  remove(item: Item) {
    for (const j of this.jobs) if (j.items.includes(item) && j.active) j.controller.abort();
    this.jobs = this.jobs.filter((j) => !j.items.includes(item));
    this.items = this.items.filter((i) => i !== item);
    if (item.thumb) URL.revokeObjectURL(item.thumb);
    if (!this.items.some((i) => i.group === item.group)) delete this.targets[item.group];
    this.pump();
  }
  move(item: Item, by: -1 | 1) {
    const peers = this.items.filter((i) => i.group === item.group);
    const other = peers[peers.indexOf(item) + by];
    if (!other) return;
    const list = [...this.items];
    const a = list.indexOf(item), b = list.indexOf(other);
    [list[a], list[b]] = [list[b], list[a]];
    this.items = list;
  }
  dismiss(r: Rejected) { this.rejected = this.rejected.filter((x) => x !== r); }

  clear() {
    for (const j of this.jobs) j.controller.abort();
    for (const i of this.items) if (i.thumb) URL.revokeObjectURL(i.thumb);
    this.items = [];
    this.jobs = [];
    this.rejected = [];
    this.targets = {};
  }

  get unsaved() { return this.jobs.some((j) => j.active || (j.status === 'done' && !j.downloaded)); }
}

/** Small copies keep the page light even with hundreds of large photos. */
async function makeThumb(item: Item) {
  if (FORMATS[item.format].kind !== 'image' || ['heic', 'tiff'].includes(item.format)) return;
  if (item.format === 'svg' || item.format === 'ico') { item.thumb = URL.createObjectURL(item.file.slice(0, item.file.size, FORMATS[item.format].mime)); return; }
  try {
    const bmp = await createImageBitmap(item.file, { resizeWidth: 96, resizeQuality: 'medium' });
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    c.getContext('2d')!.drawImage(bmp, 0, 0);
    bmp.close();
    item.thumb = URL.createObjectURL(await c.convertToBlob({ type: 'image/webp' }));
  } catch { /* the row shows the format tag instead */ }
}

export const store = new Store();
