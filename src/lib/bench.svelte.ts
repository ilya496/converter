import type { Component } from 'svelte';
import { FORMATS } from './formats.ts';
import type { Tool } from './tools.ts';
import { trackFiles } from './track.ts';

/** A file on the bench: what the tools work on. */
export interface Piece { id: number; file: File; format: string; base: string }
export interface ToolProps { tool: Tool; pieces: Piece[] }

const VIEWS: Record<string, () => Promise<{ default: Component<ToolProps> }>> = {
  'merge-pdf': () => import('../tools/Pages.svelte'),
  'split-pdf': () => import('../tools/Pages.svelte'),
  'compress-pdf': () => import('../tools/CompressPdf.svelte'),
  'sign-pdf': () => import('../tools/Sign.svelte'),
  'image-to-text': () => import('../tools/Read.svelte'),
  'compress-image': () => import('../tools/CompressImage.svelte'),
  'crop-image': () => import('../tools/Crop.svelte'),
  'resize-image': () => import('../tools/Crop.svelte'),
  'remove-background': () => import('../tools/Cutout.svelte'),
  'image-upscaler': () => import('../tools/Upscale.svelte'),
  'compress-video': () => import('../tools/CompressVideo.svelte'),
  'trim-video': () => import('../tools/Trim.svelte'),
  'trim-audio': () => import('../tools/Trim.svelte'),
  'rotate-pdf': () => import('../tools/Pages.svelte'),
  'delete-pdf-pages': () => import('../tools/Pages.svelte'),
  'mute-video': () => import('../tools/Mute.svelte'),
};

let nextId = 1;
const named = (file: File, format: string): Piece => ({ id: nextId++, file, format, base: file.name.replace(/\.[^.]+$/, '') || file.name });

/** The files and state of the tool pages. Each tool loads by itself, so the first page stays light. */
class Bench {
  pieces = $state.raw<Piece[]>([]);
  rejected = $state<{ id: number; name: string; reason: string; hint?: string }[]>([]);
  view = $state.raw<Component<ToolProps> | null>(null);
  opening = $state(0);
  failed = $state(false);
  /** Set while there is a result or a change that has not been saved. */
  unsaved = $state(false);
  /** For the tab title. */
  progress = $state<number | null>(null);
  announcement = $state('');
  /** Goes up with every fresh start, so a tool begins again from nothing. */
  round = $state(0);
  /** Opens the file picker. Set by the page. */
  choose = () => {};
  #slug = '';

  /** Called when a tool page opens. Files it cannot use are put away. */
  async open(tool: Tool) {
    if (this.#slug === tool.slug && this.view) return;
    if (this.#slug !== tool.slug) {
      this.#slug = tool.slug;
      this.view = null;
      this.reset();
      this.pieces = this.pieces.filter((p) => tool.opens.includes(p.format)).slice(0, tool.many ? undefined : 1);
    }
    try {
      const { default: view } = await VIEWS[tool.slug]();
      if (this.#slug === tool.slug) { this.view = view; this.failed = false; }
    } catch (e) {
      if (this.#slug === tool.slug) this.failed = true;
      throw e;
    }
  }

  /** The visitor is about to choose a file, so large engines can start loading. */
  expect(tool: Tool) {
    if (tool.slug === 'remove-background') void import('./engines/cutout.ts').then((m) => m.warm());
    if (tool.slug === 'image-upscaler') void import('./engines/upscale.ts').then((m) => m.warm());
    if (tool.slug === 'image-to-text') void import('./engines/ocr.ts').then((m) => m.warm());
  }

  async add(tool: Tool, files: File[]) {
    if (!files.length) return;
    this.failed = false;
    this.opening += files.length;
    const fresh: Piece[] = [];
    try {
      const [{ detect }] = await Promise.all([import('./detect.ts'), this.open(tool)]);
      for (const file of files) {
        try {
          const d = await detect(file);
          if (d.format && tool.opens.includes(d.format)) fresh.push(named(file, d.format));
          else this.rejected.push({ id: nextId++, name: file.name, ...(d.format ? wrongKind(tool, d.format) : { reason: d.reason!, hint: d.hint }) });
        } catch {
          this.rejected.push({ id: nextId++, name: file.name, reason: 'This file could not be read.', hint: 'If it is a folder, open it and add the files inside.' });
        }
      }
    } catch (e) {
      console.warn(e);
      this.failed = true;
      return;
    } finally {
      this.opening -= files.length;
    }
    trackFiles(fresh.map((p) => p.format), files.length - fresh.length);
    if (!fresh.length) return;
    if (tool.many) this.pieces = [...this.pieces, ...fresh];
    else {
      if (fresh.length > 1) this.rejected.push({ id: nextId++, name: fresh[1].file.name, reason: `${tool.name} works on one file at a time.` });
      this.reset();
      this.pieces = fresh.slice(0, 1);
    }
    this.announcement = `${fresh.length} ${fresh.length === 1 ? 'file' : 'files'} added`;
  }

  remove(piece: Piece) {
    this.pieces = this.pieces.filter((p) => p !== piece);
    if (!this.pieces.length) this.reset();
  }
  move(from: number, to: number) {
    const list = [...this.pieces];
    list.splice(to, 0, ...list.splice(from, 1));
    this.pieces = list;
  }
  /** Puts a result, or files from another page, on the bench for the next tool. */
  hand(files: { file: File; format: string }[]) {
    this.pieces = files.map((f) => named(f.file, f.format));
    this.unsaved = false;
    this.round++;
  }
  clear() {
    this.pieces = [];
    this.rejected = [];
    this.reset();
  }
  private reset() {
    this.unsaved = false;
    this.progress = null;
    this.round++;
  }
}

function wrongKind(tool: Tool, format: string) {
  const f = FORMATS[format];
  const wants = tool.group === 'PDF' ? (tool.opens.length > 1 ? 'PDFs and pictures' : 'PDFs') : tool.group === 'Pictures' ? 'pictures' : tool.kind === 'audio' ? 'audio files' : 'videos';
  const hint =
    tool.opens.join() === 'pdf' && f.kind === 'image' ? 'Turn it into a PDF first, with the converter on the home page.'
    : f.kind === 'document' && tool.opens.includes('pdf') ? `Turn it into a PDF first, with the converter on the home page.`
    : tool.slug === 'trim-audio' && f.kind === 'video' ? 'Use “Trim video” for this one.'
    : tool.slug === 'trim-video' && f.kind === 'audio' ? 'Use “Trim audio” for this one.'
    : undefined;
  return { reason: `It is a ${f.label} file, and ${tool.name} only takes ${wants}.`, hint };
}

export const bench = new Bench();
