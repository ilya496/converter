<script lang="ts">
  import { untrack } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';
  import type { PDFDocumentProxy } from 'pdfjs-dist';
  import Compare from '../components/Compare.svelte';
  import Finish from '../components/Finish.svelte';
  import SizeSheet from '../components/SizeSheet.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import Unlock from '../components/Unlock.svelte';
  import { bench, type Piece, type ToolProps } from '../lib/bench.svelte.ts';
  import { LockedError, open } from '../lib/engines/pdf.ts';
  import { inWorker } from '../lib/engines/run.ts';
  import { fileSize } from '../lib/format-text.ts';
  import { track } from '../lib/track.ts';
  import { isAbort } from '../lib/types.ts';
  import type { PdfLevel } from '../lib/workers/shared.ts';

  let { tool, pieces }: ToolProps = $props();
  const LEVELS: [PdfLevel, string, string][] = [['sharp', 'Sharper', 'Good for printing'], ['balanced', 'Balanced', 'Good for screens and email'], ['small', 'Small', 'Pictures lose some detail'], ['tiny', 'Smallest', 'For strict upload limits']];

  interface Doc { status: 'opening' | 'locked' | 'broken' | 'ready'; wrong?: boolean; reason?: string; password?: string; pdf?: PDFDocumentProxy }
  interface Result { blob: Blob; kept: boolean; pictures: number; error?: string }
  const docs = new SvelteMap<number, Doc>();
  const results = new SvelteMap<string, Result>();
  const stop = new AbortController();
  let current = $state(untrack(() => pieces[0].id));
  let level = $state<PdfLevel>('balanced');
  let page = $state(1);
  let turned = false;
  let progress = $state(0);

  const piece = $derived(pieces.find((p) => p.id === current) ?? pieces[0]);
  const doc = $derived(docs.get(piece.id));
  const at = (p: Piece, l = level) => results.get(`${p.id}-${l}`);
  const result = $derived(at(piece));

  $effect(() => { for (const p of pieces) if (!docs.has(p.id)) void load(p); });
  $effect(() => () => { stop.abort(); for (const d of docs.values()) void d.pdf?.loadingTask.destroy(); for (const u of shots.values()) URL.revokeObjectURL(u.url); });

  async function load(p: Piece, password?: string) {
    docs.set(p.id, { status: 'opening' });
    try {
      const pdf = await open(p.file, password);
      docs.set(p.id, { status: 'ready', pdf, password });
    } catch (e) {
      docs.set(p.id, e instanceof LockedError ? { status: 'locked', wrong: e.wrong } : { status: 'broken', reason: (e as Error).message });
    }
  }

  // The chosen level comes first, for the file on screen and then the others. The other levels follow, so switching is instant.
  let busy = false;
  $effect(() => { void [level, piece, docs.size, [...docs.values()].map((d) => d.status)]; untrack(pump); });
  function pump() {
    if (busy || stop.signal.aborted) return;
    const open = [piece, ...pieces.filter((p) => p !== piece)].filter((p) => docs.get(p.id)?.status === 'ready');
    const wish = [...open.map((p) => [p, level] as const), ...(piece.file.size < 40e6 && docs.get(piece.id)?.status === 'ready' ? LEVELS.map(([l]) => [piece, l] as const) : [])];
    const next = wish.find(([p, l]) => !at(p, l));
    if (next) void run(...next);
  }
  async function run(p: Piece, l: PdfLevel) {
    busy = true;
    progress = 0;
    try {
      const out = await inWorker({ op: 'compressPdf', file: p.file, password: docs.get(p.id)!.password, level: l }, { signal: stop.signal, report: (_, n) => { if (p === piece && l === level) progress = n ?? progress; } });
      const { blob } = out.files[0];
      const kept = blob.size > p.file.size * 0.98 && !docs.get(p.id)!.password;
      results.set(`${p.id}-${l}`, { blob: kept ? p.file : blob, kept, pictures: (out.info as { pictures: number }).pictures });
      // Text pages look the same before and after, so the preview starts at the first page with a picture.
      if (!turned && p === piece && l === level) { page = (out.info as { page: number }).page; turned = true; }
      bench.unsaved = true;
    } catch (e) {
      if (isAbort(e)) return;
      results.set(`${p.id}-${l}`, { blob: p.file, kept: true, pictures: 0, error: (e as Error).message });
    } finally {
      busy = false;
      pump();
    }
  }

  // ---------- pictures of the page, before and after ----------

  const shots = new SvelteMap<string, { url: string; width: number; height: number }>();
  const beforeKey = $derived(`${piece.id}-${page}`);
  const afterKey = $derived(`${piece.id}-${page}-${level}`);
  const before = $derived(shots.get(beforeKey));
  /** The last page that was ready stays until the next one is, so nothing jumps under the pointer. */
  let held = $state.raw<{ id: number; key: string; url: string; width: number; height: number } | null>(null);
  $effect(() => { if (before) held = { id: piece.id, key: beforeKey, ...before }; });
  const view = $derived(before ? { key: beforeKey, ...before } : held?.id === piece.id ? held : null);
  let shown = $state<{ url: string; key: string } | null>(null);
  $effect(() => {
    const pdf = doc?.pdf;
    if (pdf && !shots.has(beforeKey)) void shoot(pdf, page, beforeKey);
  });
  $effect(() => {
    const key = afterKey, r = result;
    if (!r || r.error) return;
    const have = shots.get(key);
    if (have) { shown = { url: have.url, key }; return; }
    void (async () => {
      const pdf = await open(r.blob, r.kept ? doc?.password : undefined);
      await shoot(pdf, page, key);
      void pdf.loadingTask.destroy();
    })().catch((e) => console.warn(e));
  });
  async function shoot(pdf: PDFDocumentProxy, n: number, key: string) {
    const p = await pdf.getPage(n);
    const base = p.getViewport({ scale: 1 });
    const viewport = p.getViewport({ scale: Math.min(3, 2200 / Math.max(base.width, base.height)) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await p.render({ canvas, viewport, background: '#fff' }).promise;
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.95));
    if (blob && !stop.signal.aborted) shots.set(key, { url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height });
  }

  const good = $derived(pieces.map((p) => ({ p, r: at(p) })).filter((x) => x.r && !x.r.error));
  const settled = $derived(pieces.every((p) => at(p) || ['locked', 'broken'].includes(docs.get(p.id)?.status ?? '')));
  function make() {
    track('convert', { conversion: tool.slug, result: 'done' });
    return good.map(({ p, r }) => ({ name: r!.kept ? p.file.name : `${p.base}-small.pdf`, blob: r!.blob }));
  }
</script>

<ToolShell {tool} note={pieces.length > 1 ? `${pieces.length} files` : piece.file.name}>
  {#each pieces.filter((p) => docs.get(p.id)?.status === 'locked') as p (p.id)}
    <Unlock name={p.file.name} wrong={docs.get(p.id)?.wrong} open={(pw) => void load(p, pw)} leave={() => bench.remove(p)} />
  {/each}
  {#if pieces.length > 1}
    <ul class="list">
      {#each pieces as p (p.id)}
        {const r = $derived(at(p))}
        <li><button aria-pressed={p === piece} class={{ on: p === piece }} onclick={() => { current = p.id; page = 1; turned = false; }}><span class="name">{p.file.name}</span><span class="num">{docs.get(p.id)?.status === 'broken' ? 'Not opened' : r ? `${fileSize(p.file.size)} → ${fileSize(r.blob.size)}` : fileSize(p.file.size)}</span></button></li>
      {/each}
    </ul>
  {/if}
  <div class="cols">
    <div class="main">
      {#if doc?.status === 'broken' || result?.error}<p class="blank" role="alert">{doc?.reason ?? result?.error}</p>
      {:else if doc?.status === 'locked'}<p class="blank">Waiting for the password</p>
      {:else if view}
        {#key piece.id}
          <Compare before={view.url} after={(before && shots.get(afterKey)?.url) ?? (shown?.key.startsWith(`${view.key}-`) ? shown.url : null)} width={view.width} height={view.height} busy={!shots.has(afterKey)} left={fileSize(piece.file.size)} right={result ? fileSize(result.blob.size) : ''}>
            {#snippet extra()}
              {#if (doc?.pdf?.numPages ?? 1) > 1}
                <button aria-label="Previous page" disabled={page === 1} onclick={() => page--}>‹</button><span class="num">Page {page} of {doc!.pdf!.numPages}</span><button aria-label="Next page" disabled={page === doc!.pdf!.numPages} onclick={() => page++}>›</button>
              {/if}
            {/snippet}
          </Compare>
        {/key}
      {:else}<p class="blank">Opening the PDF…</p>{/if}
    </div>
    <div class="side">
      <SizeSheet before={piece.file.size} after={result ? result.blob.size : null} />
      <fieldset class="levels">
        <legend class="sr">How strong</legend>
        {#each LEVELS as [l, name, what] (l)}
          {const r = $derived(at(piece, l))}
          <label><input type="radio" name="level" value={l} bind:group={level} /><span><b>{name}</b><small>{what}</small><em class="num">{r ? fileSize(r.blob.size) : l === level && doc?.status === 'ready' ? `${Math.round(progress * 100)}%` : ''}</em></span></label>
        {/each}
      </fieldset>
      {#if result?.kept && !result.error}
        <p class="muted">{result.pictures ? 'The pictures in this PDF are compressed well already, so you keep the original.' : 'This PDF has no pictures that could be made smaller, so you keep the original.'}</p>
      {/if}
    </div>
  </div>
  <Finish {tool} {make} zip="small PDFs" disabled={!settled || !good.length} label={good.length > 1 ? `Download ${good.length} PDFs` : 'Download PDF'} />
</ToolShell>

<style>
  .blank { display: grid; place-items: center; height: var(--stage); padding: var(--s4); background: var(--well); border-radius: var(--r); color: var(--muted); text-align: center; }
  .main span { display: grid; place-items: center; padding: 0 0.3rem; font-size: 0.9rem; }
  .main button:disabled { opacity: 0.3; }
  .levels { display: grid; gap: var(--s2); }
  .levels label { position: relative; cursor: pointer; }
  .levels input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
  .levels span { display: grid; grid-template-columns: 1fr auto; align-items: center; padding: var(--s2) var(--s3); border: 1px solid var(--edge); border-radius: var(--r); }
  .levels b { font-weight: 650; } .levels small { grid-row: 2; color: var(--muted); font-size: 0.88rem; }
  .levels em { grid-row: 1 / 3; grid-column: 2; font-style: normal; font-weight: 650; }
  .levels label:hover span { border-color: var(--ink); background: var(--well); }
  .levels input:checked + span { border-color: var(--ink); box-shadow: 0 0 0 2px var(--ink); }
  .levels input:focus-visible + span { outline: 3px solid light-dark(#1f5dc0, #8fb9ff); outline-offset: 3px; }
  .list { display: flex; gap: var(--s2); overflow-x: auto; padding: 2px 2px var(--s2); scrollbar-width: thin; }
  .list button { display: grid; gap: 0.1rem; width: 13rem; padding: var(--s2) var(--s3); border: 1px solid var(--line); border-radius: var(--r); background: var(--card); text-align: left; cursor: pointer; }
  .list .on { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
  .list .num { color: var(--muted); font-size: 0.9rem; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
</style>
