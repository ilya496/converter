<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';
  import type { PDFDocumentProxy } from 'pdfjs-dist';
  import Icon from '../components/Icon.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import Unlock from '../components/Unlock.svelte';
  import { bench, type Piece, type ToolProps } from '../lib/bench.svelte.ts';
  import { save } from '../lib/download.ts';
  import { lanes, likely, readersFor, type Readers, type Reading } from '../lib/engines/ocr.ts';
  import { LockedError, open } from '../lib/engines/pdf.ts';
  import { inWorker } from '../lib/engines/run.ts';
  import { FORMATS } from '../lib/formats.ts';
  import { LANGUAGES } from '../lib/languages.ts';
  import { shapePicture } from '../lib/pictures.ts';
  import { upright } from '../lib/skew.ts';
  import { track, trackResult } from '../lib/track.ts';
  import type { Block } from '../lib/doc/blocks.ts';
  import { follow as follow2 } from '../lib/zoom.svelte.ts';

  let { tool, pieces }: ToolProps = $props();

  interface Leaf {
    id: string; piece: Piece; page?: number; status: 'waiting' | 'reading' | 'done' | 'failed'; progress: number; reading?: Reading;
    /** What the visitor typed over the result. */
    edited?: string; url?: string; width: number; height: number; points: [number, number]; had?: boolean;
    /** The page as it came, and as it is read: upright and straight. */
    raw?: Blob; image?: Blob; /** Quarter turns to the right, in degrees. */ turn?: number; /** How far it was turned to make its lines straight. */ tilt?: number;
  }
  let leaves = $state<Leaf[]>([]);
  const locked = new SvelteMap<number, { wrong: boolean }>();
  const broken = new SvelteMap<number, string>();
  const pdfs = new Map<number, { pdf: PDFDocumentProxy; password?: string }>();
  const known = new Set<number>();
  let current = $state('');
  /** Keep every line where it ends in the picture, instead of letting the text flow. */
  let lines = $state(false);
  let copied = $state(false);
  let stage = $state<{ stage: string; progress: number | null } | null>(null);
  let saving = $state('');
  let problem = $state('');

  let lang = $state(likely());

  // ---------- pages ----------

  $effect(() => {
    void pieces;
    untrack(() => { for (const p of pieces) if (!known.has(p.id)) { known.add(p.id); void add(p); } });
  });
  async function add(p: Piece, password?: string) {
    try {
      if (p.format === 'pdf') {
        const pdf = await open(p.file, password);
        pdfs.set(p.id, { pdf, password });
        locked.delete(p.id);
        const fresh: Leaf[] = [];
        for (let n = 1; n <= pdf.numPages; n++) {
          const v = (await pdf.getPage(n)).getViewport({ scale: 1 });
          fresh.push({ id: `${p.id}-${n}`, piece: p, page: n, status: 'waiting', progress: 0, width: v.width, height: v.height, points: [v.width, v.height] });
        }
        leaves.push(...fresh);
      } else leaves.push({ id: `${p.id}`, piece: p, status: 'waiting', progress: 0, width: 3, height: 4, points: [0, 0] });
      current ||= leaves[0].id;
      pump();
    } catch (e) {
      if (e instanceof LockedError) locked.set(p.id, { wrong: e.wrong });
      else broken.set(p.id, (e as Error).message);
    }
  }
  /** Makes the picture that is read and shown. Sharper does not help: letters should be about 30 pixels tall. */
  async function develop(l: Leaf) {
    if (l.image) return;
    let blob: Blob, width: number, height: number;
    if (l.page) {
      const page = await pdfs.get(l.piece.id)!.pdf.getPage(l.page);
      const { items } = await page.getTextContent();
      const text: string[] = [];
      for (const i of items) if ('str' in i) text.push(i.str + (i.hasEOL ? '\n' : ''));
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(4, 2500 / Math.max(base.width, base.height)) });
      const canvas = document.createElement('canvas');
      canvas.width = width = Math.round(viewport.width);
      canvas.height = height = Math.round(viewport.height);
      await page.render({ canvas, viewport, background: '#fff' }).promise;
      blob = (await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.9)))!;
      const all = text.join('').trim();
      // Real text beats reading it from a picture.
      if (all.length > 40) { l.had = true; l.reading = { text: all, joined: all.replace(/([^\n.:!?])\n(?=\S)/g, '$1 '), words: [], sure: 100 }; }
    } else {
      const out = await shapePicture(l.piece, { target: 'jpg', quality: 92, longest: 3000 }, new AbortController().signal);
      ({ blob } = out); ({ width, height } = out.info);
    }
    l.raw = blob;
    if (l.had) Object.assign(l, { image: blob, width, height, url: URL.createObjectURL(blob) });
    else await straighten(l);
  }
  /** Photos of paper are rarely straight, and even a slight tilt makes the words unreadable for the engine. */
  async function straighten(l: Leaf) {
    const { image, width, height, tilt } = await upright(l.raw!, (l.turn ?? 0) / 90), old = l.url, long = Math.max(width, height);
    Object.assign(l, { image, width, height, tilt, url: URL.createObjectURL(image), points: [(width / long) * 842, (height / long) * 842] });
    if (old) URL.revokeObjectURL(old);
  }

  /** Sideways photos cannot be read, so the picture is turned and read again. */
  async function turn(l: Leaf) {
    l.turn = ((l.turn ?? 0) + 90) % 360;
    await straighten(l);
    Object.assign(l, { status: 'waiting', progress: 0, reading: undefined, edited: undefined });
    pump();
  }

  // ---------- reading ----------

  const most = lanes();
  let readers: Readers | null = null;
  let running = 0, round = 0;
  function pump() {
    while (running < most) {
      const next = leaves.find((l) => l.id === current && l.status === 'waiting') ?? leaves.find((l) => l.status === 'waiting');
      if (!next) return;
      running++;
      next.status = 'reading';
      void read(next, round).finally(() => { running--; pump(); });
    }
  }
  async function read(l: Leaf, mine: number) {
    try {
      await develop(l);
      if (mine !== round) return;
      if (!l.had) {
        readers ??= readersFor(lang, (s, p) => (stage = { stage: s, progress: p }));
        const got = await readers.read(l.image!, (p) => { stage = null; l.progress = p; });
        if (mine !== round) return;
        l.reading = got;
      }
      stage = null;
      l.status = 'done';
      bench.unsaved = true;
      bench.announcement = `${plainName(l)} is read`;
      if (l.id === leaves[0].id) track('convert', { conversion: `${tool.slug}-${l.piece.format}`, result: 'done' });
    } catch (e) {
      if (mine !== round) return;
      console.warn(e);
      stage = null;
      l.status = 'failed';
      track('convert', { conversion: `${tool.slug}-${l.piece.format}`, result: 'failed' });
    }
  }
  function relearn() {
    round++;
    readers?.stop();
    readers = null;
    running = 0;
    for (const l of leaves) if (!l.had) { l.status = 'waiting'; l.reading = undefined; l.edited = undefined; l.progress = 0; }
    pump();
  }
  $effect(() => () => {
    round++;
    readers?.stop();
    for (const { pdf } of pdfs.values()) void pdf.loadingTask.destroy();
    for (const l of leaves) if (l.url) URL.revokeObjectURL(l.url);
  });

  // ---------- the text ----------

  const leaf = $derived(leaves.find((l) => l.id === current));
  const textOf = (l: Leaf) => l.edited ?? (lines ? l.reading?.text : l.reading?.joined) ?? '';
  const plainName = (l: Leaf) => (l.page && (pdfs.get(l.piece.id)?.pdf.numPages ?? 1) > 1 ? `Page ${l.page}` : l.piece.file.name);
  const done = $derived(leaves.filter((l) => l.status === 'done'));
  const finished = $derived(leaves.length > 0 && leaves.every((l) => l.status === 'done' || l.status === 'failed'));
  const all = $derived(done.map(textOf).filter(Boolean).join('\n\n'));
  const count = $derived(leaf ? (textOf(leaf).match(/\S+/g)?.length ?? 0) : 0);

  let area = $state<HTMLTextAreaElement>();
  let lit = $state(-1);
  async function point(i: number) {
    const w = leaf?.reading?.words[i];
    if (!w || !area || leaf!.edited !== undefined) return;
    lit = i;
    await tick();
    area.focus();
    const from = lines ? w.at : w.flow;
    area.setSelectionRange(from, from + w.text.length);
  }
  /** The other way round: the word at the cursor lights up in the picture. */
  function follow() {
    if (!leaf?.reading || leaf.edited !== undefined || !area) return;
    const at = area.selectionStart;
    lit = leaf.reading.words.findIndex((w) => { const from = lines ? w.at : w.flow; return at >= from && at <= from + w.text.length; });
  }

  // ---------- copying a part of the picture ----------

  /** The area that was drawn across the picture, in its pixels. */
  let area2 = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  $effect(() => { void [current, leaf?.reading]; area2 = null; });
  const inside = $derived.by(() => {
    const a = area2;
    return a && leaf?.reading ? new Set(leaf.reading.words.flatMap((w, i) => (w.x + w.w / 2 > a.x && w.x + w.w / 2 < a.x + a.w && w.y + w.h / 2 > a.y && w.y + w.h / 2 < a.y + a.h ? [i] : []))) : new Set<number>();
  });
  let copiedPart = $state(false);
  function draw(e: PointerEvent) {
    // A finger scrolls the picture instead.
    if (e.button || e.pointerType === 'touch' || !leaf?.reading?.words.length || (e.target as Element).closest('button')) return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect(), k = leaf.width / box.width, from = { x: (e.clientX - box.left) * k, y: (e.clientY - box.top) * k };
    area2 = null;
    copiedPart = false;
    let drawn = false;
    follow2((ev) => {
      const to = { x: (ev.clientX - box.left) * k, y: (ev.clientY - box.top) * k };
      if (!drawn && Math.hypot(to.x - from.x, to.y - from.y) < 8 * k) return;
      drawn = true;
      area2 = { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), w: Math.abs(to.x - from.x), h: Math.abs(to.y - from.y) };
    }, () => { if (drawn && !inside.size) area2 = null; });
    e.preventDefault();
  }
  async function copyPart() {
    const { words, text } = leaf!.reading!;
    let out = '', last = -1;
    for (const i of [...inside].sort((a, b) => a - b)) {
      if (last >= 0) out += text.slice(words[last].at, words[i].at).includes('\n') ? '\n' : ' ';
      out += words[i].text;
      last = i;
    }
    try { await navigator.clipboard.writeText(out); trackResult('copied'); copiedPart = true; setTimeout(() => { copiedPart = false; area2 = null; }, 1200); } catch { problem = 'The browser blocked copying. Select the text at the side and copy it.'; }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(all);
      trackResult('copied');
      copied = true;
      setTimeout(() => (copied = false), 1800);
      bench.unsaved = false;
    } catch { problem = 'The browser blocked copying. Select the text and copy it, or save it as a file.'; }
  }
  const base = $derived(pieces[0]?.base ?? 'text');
  async function store(kind: 'txt' | 'docx' | 'pdf') {
    saving = kind;
    problem = '';
    const quiet = { signal: new AbortController().signal, report() {} };
    try {
      if (kind === 'txt') save({ name: `${base}.txt`, blob: new Blob([all], { type: 'text/plain;charset=utf-8' }) });
      else if (kind === 'docx') {
        const blocks: Block[] = done.flatMap((l) => (l.edited ?? l.reading!.joined).split(/\n{2,}/).filter((t) => t.trim()).map((t) => ({ type: 'para' as const, runs: [{ text: t }] })));
        const out = await inWorker({ op: 'docx', blocks, title: base, settings: {} }, quiet);
        save({ name: `${base}.docx`, blob: out.files[0].blob });
      } else {
        // Files stay as they are and get a layer of text. Pictures become pages of one PDF.
        for (const p of pieces.filter((x) => x.format === 'pdf' && done.some((l) => l.piece === x || l.piece.id === x.id))) {
          const pages = done.filter((l) => l.piece.id === p.id).map((l) => ({ page: l.page! - 1, turn: l.turn, tilt: l.tilt, width: 0, height: 0, text: l.reading!.layer }));
          const out = await inWorker({ op: 'layer', source: { file: p.file, password: pdfs.get(p.id)!.password }, pages }, quiet);
          save({ name: `${p.base} - searchable.pdf`, blob: out.files[0].blob });
        }
        const pictures = done.filter((l) => !l.page);
        if (pictures.length) {
          const out = await inWorker({ op: 'layer', pages: pictures.map((l) => ({ image: l.image!, width: l.points[0], height: l.points[1], text: l.reading!.layer })) }, quiet);
          save({ name: `${pictures[0].piece.base} - searchable.pdf`, blob: out.files[0].blob });
        }
      }
      bench.unsaved = false;
    } catch (e) {
      console.warn(e);
      problem = 'Something went wrong while saving. Try another format.';
    } finally {
      saving = '';
    }
  }
</script>

<ToolShell {tool} note={leaves.length > 1 ? `${done.length} of ${leaves.length} pages read` : (pieces[0]?.file.name ?? '')}>
  {#each pieces.filter((p) => locked.has(p.id)) as p (p.id)}
    <Unlock name={p.file.name} wrong={locked.get(p.id)!.wrong} open={(pw) => void add(p, pw)} leave={() => { locked.delete(p.id); bench.remove(p); }} />
  {/each}
  {#each [...broken] as [id, why] (id)}<p class="bad" role="alert">{pieces.find((p) => p.id === id)?.file.name} was left out. {why}</p>{/each}

  {#if leaves.length}
    <div class="bar">
      <label>Language of the text
        <select value={lang} onchange={(e) => { lang = e.currentTarget.value; relearn(); }} data-testid="language">{#each Object.entries(LANGUAGES) as [id, [name]] (id)}<option value={id}>{name}</option>{/each}</select></label>
      <label class="check"><input type="checkbox" bind:checked={lines} /> Keep every line break</label>
      {#if leaf?.image && !leaf.had}<button class="btn small" onclick={() => turn(leaf)} disabled={leaf.status === 'reading'}><Icon name="turn" size={18} />Turn the picture</button>{/if}
      {#if stage}<p class="muted num" role="status">{stage.stage}{stage.progress ? `, ${Math.round(stage.progress * 100)}%` : '…'}</p>{/if}
    </div>
    {#if leaves.length > 1}
      <ul class="tabs">{#each leaves as l (l.id)}<li><button class={[l.status, { on: l.id === current }]} aria-pressed={l.id === current} onclick={() => { current = l.id; lit = -1; pump(); }}><span class="fill" style:width="{l.status === 'done' ? 100 : l.progress * 100}%"></span><span class="num">{l.page && leaves.every((x) => x.piece.id === l.piece.id) ? l.page : plainName(l)}</span></button></li>{/each}</ul>
    {/if}
    {#if leaf}
      <div class="sides">
        <div class="photo">
          {#if leaf.url}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="sheet" onpointerdown={draw} style:aspect-ratio="{leaf.width} / {leaf.height}">
              <img src={leaf.url} alt={plainName(leaf)} />
              {#if leaf.reading?.words.length}
                <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
                <svg viewBox="0 0 {leaf.width} {leaf.height}" aria-hidden="true">
                  {#each leaf.reading.words as w, i (i)}<rect class={{ lit: lit === i || inside.has(i), weak: w.sure < 60 }} style:animation-delay="{Math.min(700, (w.y / leaf.height) * 700)}ms" x={w.x - 3} y={w.y - 3} width={w.w + 6} height={w.h + 6} onclick={() => point(i)} />{/each}
                  {#if area2}<rect class="area" x={area2.x} y={area2.y} width={area2.w} height={area2.h} />{/if}
                </svg>
                {#if area2 && inside.size}<button class="btn go part" style:left="{Math.min(60, (area2.x / leaf.width) * 100)}%" style:top="min({((area2.y + area2.h) / leaf.height) * 100}% + 0.4rem, 100% - 3.2rem)" onclick={copyPart} data-testid="copy-part">{copiedPart ? 'Copied' : `Copy ${inside.size} ${inside.size === 1 ? 'word' : 'words'}`}</button>{/if}
              {/if}
              {#if leaf.status === 'reading'}<span class="scan"></span>{/if}
            </div>
          {:else}<p class="muted">Opening the page…</p>{/if}
        </div>
        <div class="words">
          {#if leaf.status === 'done'}
            <textarea bind:this={area} value={textOf(leaf)} oninput={(e) => { leaf.edited = e.currentTarget.value; lit = -1; bench.unsaved = true; }} onclick={follow} onkeyup={follow} aria-label="Text of {plainName(leaf)}" spellcheck="false" data-testid="text"></textarea>
            <p class="muted num small">
              {count === 0 ? 'No text was found here. A sharper, straight picture may help.' : `${count} ${count === 1 ? 'word' : 'words'}.`}
              {#if leaf.had}This page had real text already, so nothing had to be read.
              {:else if count && leaf.reading!.sure < 70}Many words are uncertain. Check the language, or use a sharper picture.
              {:else if leaf.reading!.words.some((w) => w.sure < 60)}Words marked in red are worth checking.{/if}
              {#if leaf.tilt}The page was tilted, so it was made straight first.{/if}
              {#if leaf.reading!.words.length}<span class="mouse">Drag across the picture to copy only a part.</span>{/if}
            </p>
          {:else if leaf.status === 'failed'}<p class="empty" role="alert">This page could not be read. Check your internet connection the first time, then choose the language again to retry.</p>
          {:else}<div class="empty"><p class="num">{leaf.status === 'reading' ? `Reading, ${Math.round(leaf.progress * 100)}%` : 'Waiting for its turn'}</p></div>{/if}
        </div>
      </div>
    {/if}
    <div class="finish dock">
      <button class="btn go big" disabled={!finished || !all} onclick={copy} data-testid="copy"><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : leaves.length > 1 ? 'Copy all text' : 'Copy text'}</button>
      <button class="btn" disabled={!finished || !all || !!saving} onclick={() => store('pdf')} data-testid="save-pdf"><Icon name="down" />Searchable PDF</button>
      <button class="btn" disabled={!finished || !all || !!saving} onclick={() => store('docx')} data-testid="save-docx"><Icon name="down" />Word</button>
      <button class="btn" disabled={!finished || !all || !!saving} onclick={() => store('txt')} data-testid="save-txt"><Icon name="down" />{FORMATS.txt.label}</button>
      {#if problem}<p class="bad" role="alert">{problem}</p>{/if}
    </div>
  {:else if !locked.size && !broken.size}<p class="empty">Opening the file…</p>{/if}
</ToolShell>

<style>
  .bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s5); }
  .bar label { display: flex; align-items: center; gap: var(--s2); font-weight: 600; }
  .bar select { width: auto !important; }
  .check { min-height: 2.75rem; cursor: pointer; } .check input { width: 1.25rem; height: 1.25rem; margin: 0; accent-color: var(--ink); }
  .tabs { display: flex; gap: var(--s2); overflow-x: auto; padding: 3px 3px var(--s2); scrollbar-width: thin; }
  .tabs button { position: relative; min-width: 2.75rem; max-width: 14rem; min-height: 2.5rem; padding: 0 0.75rem; overflow: hidden; border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); font-weight: 600; white-space: nowrap; text-overflow: ellipsis; cursor: pointer; }
  .tabs .num { position: relative; } .tabs .on { box-shadow: 0 0 0 2px var(--ink); border-color: var(--ink); } .tabs .failed { color: var(--bad); }
  .fill { position: absolute; left: 0; bottom: 0; height: 4px; background: var(--hue); transition: width 0.2s; }
  .sides { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); height: clamp(20rem, calc(100svh - 21rem), 46rem); border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; background: var(--card); }
  .tabs + .sides { height: clamp(20rem, calc(100svh - 25.5rem), 46rem); }
  .photo { overflow: auto; padding: var(--s4); background: light-dark(#dfe5e2, #0b0d0c); }
  .sheet { position: relative; width: 100%; margin: 0 auto; box-shadow: 0 1px 6px rgb(0 0 0 / 0.25); overflow: hidden; }
  img, svg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
  rect { fill: rgb(255 210 31 / 0.26); stroke: none; cursor: pointer; animation: light 0.25s backwards; }
  rect.weak { fill: rgb(214 60 40 / 0.28); }
  rect:hover { fill: rgb(255 210 31 / 0.55); }
  rect.lit { fill: rgb(31 93 192 / 0.4); }
  rect.area { fill: none; stroke: #1f5dc0; stroke-width: 2; vector-effect: non-scaling-stroke; pointer-events: none; animation: none; }
  .part { position: absolute; z-index: 2; }
  @keyframes light { from { opacity: 0; } }
  .scan { position: absolute; left: 0; right: 0; height: 4px; background: var(--go); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.25); animation: scan 1.6s ease-in-out infinite alternate; }
  .scan::before { content: ''; position: absolute; left: 0; right: 0; bottom: 4px; height: 5rem; background: linear-gradient(0deg, rgb(255 210 31 / 0.35), transparent); }
  @keyframes scan { from { top: 0; } to { top: 100%; } }
  .words { display: grid; grid-template-rows: minmax(0, 1fr) auto; }
  textarea { width: 100%; height: 100%; padding: var(--s4) var(--s5); border: 0; outline-offset: -3px; background: none; color: inherit; font: 1.02rem/1.6 'Archivo UI', 'Archivo Variable', 'Archivo Fallback', system-ui, sans-serif; resize: none; }
  .small { padding: var(--s2) var(--s5); border-top: 1px solid var(--line); font-size: 0.9rem; }
  .empty { display: grid; place-items: center; min-height: 10rem; padding: var(--s5); color: var(--muted); text-align: center; }
  .finish { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); }
  .big { min-height: 3.25rem; padding-inline: 1.6rem; font-size: 1.1rem; font-weight: 700; }
  .btn:disabled { opacity: 0.5; cursor: default; }
  .bad { color: var(--bad); }
  @media (max-width: 48rem) { .sides { grid-template-columns: minmax(0, 1fr); grid-template-rows: 18rem 20rem; } .sides, .tabs + .sides { height: auto; } .big { width: 100%; } }
  @media (max-width: 40rem) { .finish { gap: var(--s2); } .finish .btn:not(.big) { flex: 1 1 auto; padding-inline: 0.5rem; } .finish .btn:not(.big) :global(svg) { display: none; } }
</style>
