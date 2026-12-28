/** Everything a website can decide about its widget. Each option is an attribute of <pleat-converter>, and this file is where they are read. */
import { FORMATS, formatFromExt, groupOf, TARGETS, targetsFor, type GroupKey, type Kind } from '../lib/formats.ts';
import type { Settings } from '../lib/types.ts';
import type { PdfLevel } from '../lib/workers/shared.ts';

export const KINDS: Kind[] = ['image', 'video', 'audio', 'document', 'data'];
/** Formats that can be made. The others can only be read. */
export const OUTPUTS = [...new Set(Object.values(TARGETS).flat())];

/** How strongly files are compressed: pictures by quality, videos by how good they still look, sound by its bitrate. */
export const LEVELS = {
  light: { quality: 85, look: 0.86, vquality: 'medium', bitrate: '192', pdf: 'sharp' as PdfLevel },
  balanced: { quality: 75, look: 0.72, vquality: 'medium', bitrate: '128', pdf: 'balanced' as PdfLevel },
  strong: { quality: 55, look: 0.5, vquality: 'low', bitrate: '96', pdf: 'small' as PdfLevel },
};
export type LevelName = keyof typeof LEVELS;

/** What visitors read. Each one can be replaced with text-name="…", for example text-button="Vybrat fotky". {n} and the like are filled in. */
export const TEXTS = {
  heading: '', hint: '', button: 'Choose files', drop: 'or drop them here', letgo: 'Let go to add them', more: 'Add more',
  to: 'to', same: 'Same format', smaller: 'Make files smaller', convert: 'Convert', remove: 'Remove', retry: 'Try again', dismiss: 'Dismiss',
  waiting: 'Waiting', converting: 'Converting, {n} of {total} ready', ready: '{n} ready, {size}', added: '{n} added to the form, {size}', failed: '{n} did not work',
  download: 'Download', all: 'Download all {n} (ZIP)',
  refused: '{name} was not added.', kinds: 'Only these files can be added here: {list}.', big: 'It is larger than {size}.', count: 'No more than {n} can be added.', toobig: 'It could not be made smaller than {size}.',
  press: 'Press “{convert}” first, then try again.', busy: 'Your files are still being converted. Wait a moment, then try again.',
};
export type Texts = typeof TEXTS;

export interface Config {
  /** Formats that are converted, and formats that are taken as they are. */
  from: string[]; keep: string[];
  /** What they can become, the usual choice first. Empty for everything. "same" leaves the format alone. */
  to: string[];
  compress: 'on' | 'off' | 'ask'; /** The switch starts switched on. */ asked: boolean; level: LevelName;
  /** The largest result in bytes, the largest file that can be added, and how many. 0 for no limit. */
  maxSize: number; maxInput: number; maxFiles: number;
  /** Fixed settings such as quality, and whether visitors see them. */
  settings: Record<string, string>; visitorSettings: boolean;
  start: 'auto' | 'click';
  view: 'auto' | 'tiles' | 'list'; layout: 'box' | 'bar'; download: boolean;
  accent: string; background: string; color: string; radius: string; font: string;
  texts: Texts;
}

const NAMES = ['for', 'from', 'to', 'keep', 'compress', 'compress-level', 'max-size', 'max-input', 'max-files', 'settings', 'visitor-settings', 'start', 'view', 'layout', 'download', 'theme', 'accent', 'background', 'color', 'radius', 'font'];

/** Reads words such as "heic, image jpeg" as formats. */
function formats(text: string | undefined, all: string[], wrong: (word: string) => void): string[] {
  const out = new Set<string>();
  for (const word of (text ?? '').toLowerCase().split(/[\s,]+/).filter(Boolean)) {
    const kind = KINDS.find((k) => k === word.replace(/s$/, '')), one = FORMATS[word] ? word : formatFromExt(`x.${word.replace(/^\./, '')}`);
    if (word === 'none') continue;
    if (word === 'all') all.forEach((f) => out.add(f));
    else if (word === 'same' && all === OUTPUTS) out.add(word);
    else if (kind) all.filter((f) => FORMATS[f].kind === kind).forEach((f) => out.add(f));
    else if (one && all.includes(one)) out.add(one);
    else wrong(word);
  }
  return [...out];
}
/** "2 MB" as bytes. */
export function bytes(text: string | undefined): number {
  const m = /^\s*([\d.]+)\s*([kmg]?)b?\s*$/i.exec(text ?? '');
  return m ? Math.round(Number(m[1]) * { '': 1, k: 1e3, m: 1e6, g: 1e9 }[m[2].toLowerCase()]!) : 0;
}
const on = (text: string | undefined) => text !== undefined && !/^(off|false|no|0)$/i.test(text.trim());
const one = <T extends string>(text: string | undefined, list: readonly T[], usual: T): T => list.find((x) => x === text?.trim().toLowerCase()) ?? usual;

export function read(o: Record<string, string>, form = false): Config {
  const warn = (what: string) => console.warn(`<pleat-converter>: ${what}`);
  const texts = { ...TEXTS };
  for (const [name, value] of Object.entries(o)) {
    const key = name.startsWith('text-') ? name.slice(5) : '';
    if (key in TEXTS) texts[key as keyof Texts] = value;
    else if (!NAMES.includes(name)) warn(`there is no option "${name}".`);
  }
  const list = (name: string, all: string[]) => formats(o[name], all, (w) => warn(`${name}="${w}" is not a format it knows.`));
  const every = Object.keys(FORMATS), keep = list('keep', every), from = list('from', every), to = list('to', OUTPUTS);
  const wish = (o.compress ?? 'off').trim().toLowerCase();
  const config: Config = {
    // With nothing but "keep", the widget only collects files.
    from: (from.length || o.from !== undefined ? from : every).filter((f) => !keep.includes(f)), keep, to,
    compress: wish.startsWith('ask') ? 'ask' : on(o.compress) ? 'on' : 'off', asked: wish === 'ask-on', level: one(o['compress-level'], ['light', 'balanced', 'strong'], 'balanced'),
    maxSize: bytes(o['max-size']), maxInput: bytes(o['max-input']), maxFiles: Math.max(0, Math.floor(Number(o['max-files'])) || 0),
    settings: Object.fromEntries((o.settings ?? '').split(/[\s,;]+/).filter(Boolean).map((p) => { const [k, v = 'on'] = p.split(/[=:]/); return [k, v]; })),
    visitorSettings: on(o['visitor-settings']),
    start: 'auto', view: one(o.view, ['auto', 'tiles', 'list'], 'auto'), layout: one(o.layout, ['box', 'bar'], 'box'), download: o.download === undefined ? !form : on(o.download),
    accent: o.accent ?? '', background: o.background ?? '', color: o.color ?? '', radius: o.radius ?? '', font: o.font ?? '',
    texts,
  };
  // Where visitors have a choice, they make it first. Otherwise nothing is left to wait for.
  const choice = config.visitorSettings || config.compress === 'ask' || config.from.some((f) => possible(config, f).length > 1);
  config.start = one(o.start, ['auto', 'click'], choice ? 'click' : 'auto');
  return config;
}

/** What a file of this format can become in this widget. Leaving the format alone is only a choice of its own when the file gets smaller. */
export function possible(c: Config, format: string, shrinking = c.compress !== 'off'): string[] {
  const can = targetsFor(format);
  if (c.to.length) return c.to.filter((t) => t === 'same' || t === format || can.includes(t));
  return shrinking && shrinks(format) ? ['same', ...can] : can;
}
/** Text and tables have nothing to compress. */
export const shrinks = (format: string) => ['video', 'audio', 'pdf'].includes(groupOf(format)) || (groupOf(format) === 'image' && !['svg', 'ico'].includes(format));

/** "Same format", for files that also get smaller. A few formats cannot be written, or cannot be small. */
export function same(format: string, shrinking: boolean): string {
  if (!shrinking || !shrinks(format)) return format;
  const g = groupOf(format);
  if (g === 'video') return 'mp4';
  if (g === 'audio') return ['mp3', 'm4a', 'ogg', 'opus'].includes(format) ? format : 'mp3';
  return g === 'image' && !['png', 'webp', 'avif'].includes(format) ? 'jpg' : format;
}

const NOUN: Record<Kind, string> = { image: 'images', video: 'videos', audio: 'audio files', document: 'documents', data: 'data files' };
const and = (words: string[]) => words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
/** "Images, PDF and Word files" for a list of formats. */
export function spell(list: string[]): string {
  const words: string[] = [], single: string[] = [];
  for (const kind of KINDS) {
    const all = Object.values(FORMATS).filter((f) => f.kind === kind), here = all.filter((f) => list.includes(f.id));
    if (here.length === all.length || here.length > 5) words.push(NOUN[kind]);
    else single.push(...here.map((f) => f.label));
  }
  const text = and([...words, ...(single.length ? [`${and(single)} files`] : [])]);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The words of an empty widget, unless the website has its own. */
export function intro(c: Config): { heading: string; hint: string } {
  const kinds = new Set([...c.from, ...c.keep].map((f) => FORMATS[f].kind)), noun = kinds.size === 1 ? { ...NOUN, image: 'photos' }[[...kinds][0]] : 'files';
  const hint = c.to.length !== 1 ? `${spell(c.from)}, in the format you need.`
    : c.to[0] === 'same' ? (c.compress === 'off' ? `${spell([...c.from, ...c.keep])}.` : `${spell(c.from)} get smaller and still look good.`)
    : `${spell(c.from)} become ${FORMATS[c.to[0]].label}.`;
  return { heading: c.texts.heading || `Add your ${noun}`, hint: c.texts.hint || hint };
}

/** What the file picker offers. "image/heic" is left out on purpose: with it, some iPhones turn every photo into HEIC. */
export function accept(c: Config): string {
  const list = [...c.from, ...c.keep], out = new Set<string>();
  if (list.length === Object.keys(FORMATS).length) return '';
  for (const f of list.map((id) => FORMATS[id])) {
    if (['image', 'video', 'audio'].includes(f.kind) && list.filter((id) => FORMATS[id].kind === f.kind).length > 3) out.add(`${f.kind}/*`);
    else if (f.id !== 'heic') out.add(f.mime);
    for (const e of f.ext) out.add(`.${e}`);
  }
  return [...out].join(',');
}

export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (all, key) => String(values[key] ?? all));
export type { GroupKey, Settings };
