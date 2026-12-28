import { detect } from '../lib/detect.ts';
import { warmUp } from '../lib/engines/run.ts';
import { fileSize } from '../lib/format-text.ts';
import { defaultTarget, FORMATS, groupOf, type GroupKey } from '../lib/formats.ts';
import { settingsFor, withDefaults, type SettingDef } from '../lib/settings.ts';
import { ConvertError, isAbort, type Settings, type Source } from '../lib/types.ts';
import { fill, LEVELS, possible, read, same, spell, type Config } from './config.ts';
import { make, TooLarge } from './make.ts';

let nextId = 1;
const cores = navigator.hardwareConcurrency || 4;
const lowMemory = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
/** Opened photos take far more memory than their files do. Video uses all the power there is, so it goes one at a time. */
const AT_ONCE = lowMemory ? 2 : Math.max(2, Math.min(4, Math.floor(cores / 2)));

export class Item {
  id = nextId++;
  constructor(public file: File, public format: string, /** Taken as it is. */ public kept: boolean) {}
  get base() { return this.file.name.replace(/\.[^.]+$/, '') || this.file.name; }
  get source(): Source { return { file: this.file, format: this.format, base: this.base }; }
}

/** One result that should exist: from one file, or from several pictures that become one PDF. */
interface Step { key: string; items: Item[]; target: string; settings: Settings; changed: boolean; shrinking: boolean }

export class Job {
  state = $state<'waiting' | 'working' | 'done' | 'failed'>('waiting');
  stage = $state('');
  progress = $state<number | null>(null);
  files = $state.raw<File[]>([]);
  notes = $state.raw<string[]>([]);
  error = $state('');
  controller = new AbortController();
  constructor(public step: Step) {}
  get heavy() { return this.step.items.some((i) => ['video', 'audio', 'gif'].includes(groupOf(i.format))) && !['jpg', 'png'].includes(this.step.target); }
}
export interface Problem { id: number; name: string; text: string }
export interface Group { key: GroupKey; items: Item[]; options: string[]; choice: string; /** What the choice comes down to, or '' when that differs from file to file. */ target: string; defs: SettingDef[]; settings: Settings }

/**
 * The files in the widget and what becomes of them.
 * `plan` says which results should exist with the current choices. Everything else follows from it: jobs that are no longer wanted stop, missing ones start.
 */
class Work {
  config = $state.raw<Config>(read({}));
  many = $state(true);
  items = $state<Item[]>([]);
  jobs = $state<Job[]>([]);
  problems = $state<Problem[]>([]);
  /** The switch, when visitors decide about compressing. */
  smaller = $state(false);
  #choices = $state<Partial<Record<GroupKey, string>>>({});
  #values = $state<Record<string, Settings>>({});
  #checking = $state(0);
  /** Settles when all files that were handed over have been looked at. */
  #looked: Promise<unknown> = Promise.resolve();
  /** Goes up when everything is removed, so that files still being looked at do not come back. */
  #round = 0;

  shrinking = $derived(this.config.compress === 'on' || (this.config.compress === 'ask' && this.smaller));

  groups: Group[] = $derived.by(() => {
    const c = this.config, out: Group[] = [];
    for (const key of ['image', 'gif', 'video', 'audio', 'pdf', 'document', 'data'] as const) {
      const items = this.items.filter((i) => !i.kept && groupOf(i.format) === key);
      if (!items.length) continue;
      const options = [...new Set(items.flatMap((i) => possible(c, i.format, this.shrinking)))];
      const wish = this.#choices[key], usual = c.to.length ? options[0] : options.includes('same') ? 'same' : defaultTarget(items[0].format);
      const choice = wish && options.includes(wish) ? wish : options.includes(usual) ? usual : options[0];
      const targets = new Set(items.map((i) => this.#target(i, choice))), target = targets.size === 1 ? [...targets][0] : '';
      const defs = target ? settingsFor(key, target, items.length) : [];
      out.push({ key, items, options, choice, target, defs, settings: target ? this.#settings(key, target, items.length) : {} });
    }
    return out;
  });

  plan: Step[] = $derived.by(() => {
    const steps: Step[] = [], add = (items: Item[], target: string, settings: Settings, changed: boolean, shrinking: boolean) =>
      steps.push({ items, target, settings, changed, shrinking, key: JSON.stringify([items.map((i) => i.id), target, settings, shrinking && this.config.level, this.config.maxSize]) });
    for (const i of this.items) if (i.kept) add([i], i.format, {}, false, false);
    for (const g of this.groups) {
      const step = (items: Item[], target: string) => {
        const settings = this.#settings(g.key, target, g.items.length), plain = this.#settings(g.key, target, g.items.length, true);
        add(items, target, settings, JSON.stringify(settings) !== JSON.stringify(plain), this.shrinking);
      };
      if (g.key === 'image' && g.target === 'pdf' && g.items.length > 1 && g.settings.merge === true) step(g.items, 'pdf');
      else for (const i of g.items) step([i], this.#target(i, g.choice));
    }
    // In the order in which the files were added.
    const at = new Map(this.items.map((i, n) => [i, n]));
    return steps.sort((a, b) => at.get(a.items[0])! - at.get(b.items[0])!);
  });

  /** Results that nobody has asked for yet. */
  pending = $derived(this.plan.filter((s) => !this.jobs.some((j) => j.step.key === s.key)));
  active = $derived(this.jobs.filter((j) => j.state === 'waiting' || j.state === 'working'));
  failed = $derived(this.jobs.filter((j) => j.state === 'failed'));
  files = $derived(this.jobs.flatMap((j) => j.files));
  waiting = $derived(this.#checking + this.pending.length + this.active.length);

  #target(i: Item, choice: string): string {
    const can = possible(this.config, i.format, this.shrinking), t = can.includes(choice) ? choice : can[0];
    return t === 'same' ? same(i.format, this.shrinking) : t;
  }

  /** From weak to strong: what is usual, what the level asks for, what the website set, what the visitor chose. `plain` leaves out the last two. */
  #settings(g: GroupKey, target: string, count: number, plain = false): Settings {
    const defs = settingsFor(g, target, count), level = this.shrinking ? LEVELS[this.config.level] : null, out = withDefaults(defs, {});
    const take = (from: Settings) => { for (const d of defs) if (d.id in from) out[d.id] = d.type === 'toggle' ? !/^(false|off|no|0)$/.test(String(from[d.id])) : d.type === 'range' ? Math.max(d.min, Math.min(d.max, Number(from[d.id]) || d.default)) : String(from[d.id]); };
    if (level) take({ quality: level.quality, vquality: level.vquality, bitrate: level.bitrate });
    if (!plain) { take(this.config.settings); take(this.#values[`${g}:${target}`] ?? {}); }
    return out;
  }
  choose(g: GroupKey, target: string) { this.#choices[g] = target; }
  set(g: Group, id: string, value: string | number | boolean) { const k = `${g.key}:${g.target}`; this.#values[k] = { ...this.#values[k], [id]: value }; }

  setup(options: Record<string, string>, form: boolean, many: boolean) {
    const before = this.config;
    this.config = read(options, form);
    this.many = many && this.config.maxFiles !== 1;
    if (this.config.asked !== before.asked || this.config.compress !== before.compress) this.smaller = this.config.asked;
    // Files that the changed widget would not have taken.
    this.items = this.items.filter((i) => i.kept ? this.config.keep.includes(i.format) : this.config.from.includes(i.format) && possible(this.config, i.format).length > 0);
  }

  /** Gets what the files will need while the visitor is still choosing them. Visitors who add nothing never download it. */
  prepare() { void warmUp(this.config.from.filter((f) => ['heic', 'jpg'].includes(f))); }

  add(files: File[]) { this.#looked = Promise.all([this.#looked, this.#look(files)]); }
  async #look(files: File[]) {
    const round = this.#round, c = this.config, t = c.texts;
    this.problems = [];
    if (!this.many && files.length) { this.items = []; files = files.slice(0, 1); }
    this.#checking += files.length;
    const added: Item[] = [];
    for (const file of files) {
      const refuse = (text: string) => this.problems.push({ id: nextId++, name: file.name, text });
      try {
        if ([...this.items, ...added].some((i) => i.file.name === file.name && i.file.size === file.size && i.file.lastModified === file.lastModified)) continue;
        if (c.maxInput && file.size > c.maxInput) { refuse(fill(t.big, { size: fileSize(c.maxInput) })); continue; }
        const { format, reason, hint } = await detect(file), kept = !!format && c.keep.includes(format);
        if (!format) refuse(`${reason} ${hint ?? ''}`);
        else if (!kept && !(c.from.includes(format) && possible(c, format).length)) refuse(fill(t.kinds, { list: spell([...c.keep, ...c.from.filter((f) => possible(c, f).length)]) }));
        else if (c.maxFiles && this.items.length + added.length >= c.maxFiles) refuse(fill(t.count, { n: c.maxFiles }));
        else added.push(new Item(file, format, kept));
      } catch {
        refuse('This file could not be read.');
      }
    }
    this.#checking -= files.length;
    if (round !== this.#round) return;
    this.items.push(...added);
    void warmUp(added.filter((i) => !i.kept).map((i) => i.format));
  }

  /** The button. A website can also press it, right after adding files. */
  async press() {
    await this.#looked;
    this.sync(true);
  }
  /** Brings the jobs in line with the plan. New ones only start by themselves if the website wants that, or when `press` is true. */
  sync(press = false) {
    const wanted = new Set(this.plan.map((s) => s.key));
    if (this.jobs.some((j) => !wanted.has(j.step.key))) {
      for (const j of this.jobs) if (!wanted.has(j.step.key)) j.controller.abort();
      this.jobs = this.jobs.filter((j) => wanted.has(j.step.key));
    }
    // Files that are taken as they are need no button.
    const next = this.pending.filter((s) => press || this.config.start === 'auto' || s.items[0].kept);
    if (next.length) this.jobs = [...this.jobs, ...next.map((s) => new Job(s))].sort((a, b) => this.plan.indexOf(a.step) - this.plan.indexOf(b.step));
    this.#pump();
  }
  retry(job: Job) {
    this.jobs = this.jobs.map((j) => (j === job ? new Job(j.step) : j));
    this.#pump();
  }

  #pump() {
    for (const heavy of [true, false]) {
      let free = (heavy ? 1 : AT_ONCE) - this.jobs.filter((j) => j.state === 'working' && j.heavy === heavy).length;
      for (const j of this.jobs) if (free > 0 && j.state === 'waiting' && j.heavy === heavy) { free--; void this.#run(j); }
    }
  }

  async #run(job: Job) {
    const { items, target, settings, changed, shrinking } = job.step, { signal } = job.controller, c = this.config;
    job.state = 'working';
    try {
      const out = await make(items.map((i) => i.source), { target, settings, changed, level: shrinking ? LEVELS[c.level] : null, limit: c.maxSize }, {
        signal, report: (stage, progress = null) => { job.stage = stage; job.progress = progress; },
      });
      if (signal.aborted) return;
      job.files = this.#named(out.files, items[0], target);
      job.notes = out.notes;
      job.state = 'done';
    } catch (e) {
      if (isAbort(e) || signal.aborted) return;
      if (!(e instanceof ConvertError || e instanceof TooLarge)) console.error(e);
      job.error = e instanceof TooLarge ? fill(c.texts.toobig, { size: fileSize(c.maxSize) }) : e instanceof ConvertError ? `${e.message} ${e.hint ?? ''}` : 'Something went wrong while converting it.';
      job.state = 'failed';
    } finally {
      this.#pump();
    }
  }

  /** Gives the results their final names. IMG_1.heic and IMG_1.png would otherwise both become IMG_1.jpg. */
  #named(files: { name: string; blob: Blob }[], item: Item, target: string): File[] {
    const taken = new Set(this.files.map((f) => f.name)), { ext, mime } = FORMATS[target];
    return files.map(({ name, blob }) => {
      const dot = name.lastIndexOf('.');
      // Some files carry a wrong ending, such as a JPG from an iPhone that is still named .heic.
      let base = dot > 0 ? name.slice(0, dot) : name, end = dot > 0 ? name.slice(dot + 1) : '';
      if (files.length === 1 && base === `${item.base}-small`) base = item.base;
      if (!ext.includes(end.toLowerCase())) end = target;
      let full = `${base}.${end}`;
      for (let n = 2; taken.has(full); n++) full = `${base} (${n}).${end}`;
      taken.add(full);
      return new File([blob], full, { type: blob.type || mime, lastModified: item.file.lastModified });
    });
  }

  jobOf(item: Item) { return this.jobs.find((j) => j.step.items.includes(item)); }
  remove(item: Item) { this.items = this.items.filter((i) => i !== item); }
  clear() {
    this.#round++;
    this.items = [];
    this.problems = [];
    this.#choices = {};
  }
}
export const work = new Work();
