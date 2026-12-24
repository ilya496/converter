<script lang="ts">
  /** Merge, split, rotate and delete: the same board with pages, looked at in different ways. */
  import { flip } from 'svelte/animate';
  import { SvelteMap, SvelteSet } from 'svelte/reactivity';
  import type { PDFDocumentProxy } from 'pdfjs-dist';
  import Finish from '../components/Finish.svelte';
  import Icon from '../components/Icon.svelte';
  import PageView from '../components/PageView.svelte';
  import Segments from '../components/Segments.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import Unlock from '../components/Unlock.svelte';
  import { bench, type Piece, type ToolProps } from '../lib/bench.svelte.ts';
  import { LockedError, open } from '../lib/engines/pdf.ts';
  import { convert, inWorker } from '../lib/engines/run.ts';
  import { plural } from '../lib/format-text.ts';
  import { drawPage, readRanges, writeRanges } from '../lib/pdfview.ts';
  import { sortable } from '../lib/sortable.ts';
  import { track } from '../lib/track.ts';
  import type { OutFile } from '../lib/types.ts';

  let { tool, pieces }: ToolProps = $props();
  // svelte-ignore state_referenced_locally
  const merging = tool.slug === 'merge-pdf';
  /** On this page a click turns a page instead of showing it large. */
  // svelte-ignore state_referenced_locally
  const turning = tool.slug === 'rotate-pdf';

  interface Doc { piece: Piece; status: 'opening' | 'locked' | 'broken' | 'ready'; wrong?: boolean; reason?: string; file?: Blob; password?: string; pdf?: PDFDocumentProxy }
  /** Index -1 is an empty page. */
  interface Leaf { key: string; piece: Piece; index: number; turn: number }

  const docs = new SvelteMap<number, Doc>();
  let leaves = $state.raw<Leaf[]>([]);
  let mode = $state<'files' | 'arrange' | 'pick' | 'cut'>(merging ? 'files' : turning ? 'arrange' : 'pick');
  const picked = new SvelteSet<string>();
  /** The page after each cut. */
  const cuts = new SvelteSet<string>();
  let every = $state(2);
  let dragged = $state<number | null>(null);
  let undo = $state.raw<Leaf[][]>([]);
  /** The page that is shown large. */
  let large = $state<number | null>(null);
  /** Picked pages are the ones that stay, or the ones that go. */
  // svelte-ignore state_referenced_locally
  let wish = $state<'keep' | 'drop'>(tool.slug === 'delete-pdf-pages' ? 'drop' : 'keep');
  let numbers = $state(false);
  /** Chapters from the bookmarks of the PDF: the page each one starts on, and its name. */
  let heads = $state.raw(new Map<string, string>());
  let stage = $state('');

  $effect(() => {
    const here = new Set(pieces.map((p) => p.id));
    for (const p of pieces) if (!docs.has(p.id)) void load(p);
    for (const id of docs.keys()) if (!here.has(id)) { void docs.get(id)!.pdf?.loadingTask.destroy(); docs.delete(id); leaves = leaves.filter((l) => l.piece.id !== id); }
  });
  $effect(() => () => { for (const d of docs.values()) void d.pdf?.loadingTask.destroy(); });

  const letter = /-(US|CA|MX)$/.test(navigator.language);
  async function load(piece: Piece, password?: string) {
    docs.set(piece.id, { piece, status: 'opening' });
    let file: Blob = piece.file;
    try {
      if (piece.format !== 'pdf') {
        const out = await convert([piece], 'pdf', { paper: letter ? 'LETTER' : 'A4' }, { signal: new AbortController().signal, report() {} });
        file = out.files[0].blob;
      }
      const pdf = await open(file, password);
      if (!docs.has(piece.id)) return void pdf.loadingTask.destroy();
      docs.set(piece.id, { piece, status: 'ready', file, password, pdf });
      const fresh = Array.from({ length: pdf.numPages }, (_, index) => ({ key: `${piece.id}-${index}`, piece, index, turn: 0 }));
      // Files open at their own pace, but keep the order in which they were added.
      const order = new Map(bench.pieces.map((p, i) => [p.id, i]));
      const after = leaves.findIndex((l) => (order.get(l.piece.id) ?? 0) > (order.get(piece.id) ?? 0));
      if (!merging) void chapters(piece, pdf);
      leaves = after < 0 ? [...leaves, ...fresh] : [...leaves.slice(0, after), ...fresh, ...leaves.slice(after)];
    } catch (e) {
      if (!docs.has(piece.id)) return;
      if (e instanceof LockedError) docs.set(piece.id, { piece, status: 'locked', wrong: e.wrong });
      else docs.set(piece.id, { piece, status: 'broken', reason: (e as Error).message });
    }
  }

  async function chapters(piece: Piece, pdf: PDFDocumentProxy) {
    try {
      let list = await pdf.getOutline();
      // Often the title of the book is the only entry, and the chapters lie below it.
      while (list?.length === 1 && list[0].items.length) list = list[0].items;
      const found = new Map<string, string>();
      for (const { dest, title } of list ?? []) {
        const to = typeof dest === 'string' ? await pdf.getDestination(dest) : dest;
        const at = typeof to?.[0] === 'number' ? to[0] : to?.[0] ? await pdf.getPageIndex(to[0]) : -1;
        if (at >= 0 && !found.has(`${piece.id}-${at}`)) found.set(`${piece.id}-${at}`, title.trim());
      }
      if (found.size > 1) heads = found;
    } catch (e) { console.warn('No chapters', e); }
  }

  // ---------- order ----------

  const files = $derived([...new Set(leaves.map((l) => l.piece.id))].map((id) => ({ doc: docs.get(id)!, pages: leaves.filter((l) => l.piece.id === id) })).filter((f) => f.doc));
  const troubled = $derived([...docs.values()].filter((d) => d.status !== 'ready'));

  function change(next: Leaf[]) {
    undo = [...undo.slice(-40), leaves];
    leaves = next;
    bench.unsaved = true;
  }
  function moveFile(from: number, to: number) {
    const list = [...files];
    list.splice(to, 0, ...list.splice(from, 1));
    change(list.flatMap((f) => f.pages));
  }
  function movePage(from: number, to: number) {
    const list = [...leaves];
    list.splice(to, 0, ...list.splice(from, 1));
    change(list);
  }
  const turn = (l: Leaf) => change(leaves.map((x) => (x === l ? { ...x, turn: (x.turn + 90) % 360 } : x)));
  const turnAll = (by: number) => change(leaves.map((l) => ({ ...l, turn: (l.turn + by + 360) % 360 })));
  const drop = (l: Leaf) => change(leaves.filter((x) => x !== l));
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const byName = () => change([...files].sort((a, b) => collator.compare(a.doc.piece.file.name, b.doc.piece.file.name)).flatMap((f) => f.pages));
  let blanks = 0;
  /** An empty page, after the given one. */
  const addBlank = (i: number) => change(leaves.toSpliced(i + 1, 0, { key: `blank-${blanks++}`, piece: leaves[i].piece, index: -1, turn: 0 }));
  function removeFile(piece: Piece) {
    bench.remove(piece);
  }

  // ---------- picking and cutting ----------

  let anchor = 0;
  function pick(i: number, e: MouseEvent) {
    const l = leaves[i];
    if (e.shiftKey) for (let j = Math.min(i, anchor); j <= Math.max(i, anchor); j++) picked.add(leaves[j].key);
    else if (!picked.delete(l.key)) picked.add(l.key);
    anchor = i;
    typed = null;
  }
  const chosen = $derived(leaves.map((l, i) => (picked.has(l.key) ? i : -1)).filter((i) => i >= 0));
  /** The pages that will be in the file. */
  const staying = $derived(wish === 'keep' ? chosen : leaves.map((_, i) => i).filter((i) => !picked.has(leaves[i].key)));
  let typed = $state<string | null>(null);
  const badRange = $derived(typed !== null && typed.trim() !== '' && !readRanges(typed, leaves.length));
  function type(text: string) {
    typed = text;
    const list = readRanges(text, leaves.length);
    if (!list) return;
    picked.clear();
    for (const i of list) picked.add(leaves[i].key);
  }
  function pickAll(which: 'all' | 'none' | 'odd' | 'even') {
    picked.clear();
    typed = null;
    if (which !== 'none') leaves.forEach((l, i) => { if (which === 'all' || (i % 2 === 0) === (which === 'odd')) picked.add(l.key); });
  }
  function cutEvery(n: number) {
    cuts.clear();
    if (n > 0) leaves.forEach((l, i) => { if (i && i % n === 0) cuts.add(l.key); });
  }
  const atChapters = () => { cuts.clear(); leaves.forEach((l, i) => { if (i && heads.has(l.key)) cuts.add(l.key); }); };
  const toggleCut = (l: Leaf) => { if (!cuts.delete(l.key)) cuts.add(l.key); };
  /** The parts between the cuts, as [first, last] positions. */
  const parts = $derived.by(() => {
    const starts = leaves.map((l, i) => (i === 0 || cuts.has(l.key) ? i : -1)).filter((i) => i >= 0);
    return starts.map((s, i) => [s, (starts[i + 1] ?? leaves.length) - 1] as const);
  });
  const partOf = $derived(leaves.map((_, i) => parts.findIndex(([a, b]) => i >= a && i <= b)));

  // ---------- saving ----------

  const base = $derived(files[0]?.doc.piece.base ?? 'document');
  async function make(): Promise<OutFile[]> {
    const kept = mode === 'pick' ? staying.map((i) => leaves[i]) : leaves;
    const used = [...new Set(kept.map((l) => l.piece.id))];
    const ref = (l: Leaf) => ({ file: used.indexOf(l.piece.id), page: l.index, turn: l.turn });
    const pad = (n: number) => String(n).padStart(String(parts.length).length, '0');
    const range = writeRanges(staying);
    // Parts that begin where chapters begin get the names of the chapters.
    const named = cuts.size > 0 && parts.every(([a]) => a === 0 || heads.has(leaves[a].key));
    const marks = merging && files.length > 1 ? files.map((f) => ({ title: f.doc.piece.base, at: leaves.indexOf(f.pages[0]) })).sort((a, b) => a.at - b.at) : undefined;
    const outputs =
      mode === 'cut' ? parts.map(([a, b], i) => ({ name: named ? `${pad(i + 1)} ${heads.get(leaves[a].key) ?? base}`.slice(0, 120) : `${base} - part ${pad(i + 1)}`, numbers, pages: leaves.slice(a, b + 1).map(ref) }))
      : mode === 'pick' ? [{ name: `${base} - ${range.length > 40 ? 'selected pages' : `page${staying.length > 1 ? 's' : ''} ${range}`}`, numbers, pages: kept.map(ref) }]
      : [{ name: merging && files.length > 1 ? `${base} and ${files.length - 1} more` : `${base} - ${turning ? 'turned' : 'new'}`, numbers, marks, pages: leaves.map(ref) }];
    try {
      const out = await inWorker(
        { op: 'assemble', files: used.map((id) => ({ file: docs.get(id)!.file!, password: docs.get(id)!.password })), outputs },
        { signal: new AbortController().signal, report: (s) => (stage = s) },
      );
      track('convert', { conversion: tool.slug, result: 'done' });
      return out.files.map((f) => ({ name: `${f.name}.pdf`.replace(/[\\/:*?"<>|]/g, '_'), blob: f.blob }));
    } catch (e) {
      track('convert', { conversion: tool.slug, result: 'failed' });
      throw e;
    } finally {
      stage = '';
    }
  }
  /** Something is different from the file that was opened. */
  const turned = $derived(leaves.some((l) => l.turn) || undo.length > 0);
  const label = $derived(
    mode === 'pick' ? (!chosen.length ? `Pick pages to ${wish === 'keep' ? 'save' : 'remove'}` : wish === 'keep' ? `Save ${plural(chosen.length, ['page', 'pages'])}` : staying.length ? `Save without ${plural(chosen.length, ['page', 'pages'])}` : 'Nothing would be left')
    : mode === 'cut' ? (parts.length > 1 ? `Save ${parts.length} PDFs` : 'Click between pages to cut')
    : merging ? 'Save one PDF' : turning && !turned ? 'Click the pages to turn' : 'Save PDF',
  );
  const ready = $derived(leaves.length > 0 && !troubled.some((d) => d.status === 'opening') && (mode === 'pick' ? chosen.length > 0 && staying.length > 0 : mode === 'cut' ? parts.length > 1 : !turning || turned));
  const modes = merging ? ([['files', 'Files'], ['arrange', 'Every page']] as const) : ([['pick', 'Pick pages'], ['cut', 'Cut apart'], ['arrange', 'Arrange']] as const);
</script>

{#snippet sheet(l: Leaf, box: number)}
  {const pdf = $derived(docs.get(l.piece.id)?.pdf)}
  <span class="sheet" style:rotate="{l.turn}deg">{#if l.index < 0}<i class="empty">Empty</i>{:else if pdf}<canvas {@attach drawPage(pdf, l.index, box)}></canvas>{/if}</span>
{/snippet}

<ToolShell {tool} note={leaves.length ? `${files.length > 1 ? `${files.length} files, ` : ''}${plural(leaves.length, ['page', 'pages'])}` : ''}>
  {#each troubled as d (d.piece.id)}
    {#if d.status === 'locked'}
      <Unlock name={d.piece.file.name} wrong={d.wrong} open={(pw) => void load(d.piece, pw)} leave={() => removeFile(d.piece)} />
    {:else}<div class="trouble">
      {#if d.status === 'opening'}<p>Opening {d.piece.file.name}…</p>
      {:else}
        <Icon name="alert" /><p><b>{d.piece.file.name}</b> was left out. {d.reason}</p>
        <button class="btn small bare" onclick={() => removeFile(d.piece)}>Dismiss</button>
      {/if}
    </div>{/if}
  {/each}

  {#if leaves.length}
    <div class="tray">
      <div class="controls">
        <Segments name="mode" label="What to do" bind:value={mode} options={[...modes]} />
        {#if mode === 'pick'}
          <div class="wish" role="group" aria-label="Picked pages">{#each [['keep', 'Keep picked'], ['drop', 'Remove picked']] as const as [w, text] (w)}<button aria-pressed={wish === w} class={{ on: wish === w }} onclick={() => (wish = w)}>{text}</button>{/each}</div>
          <label class="ranges">Pages
            <input value={typed ?? writeRanges(chosen)} oninput={(e) => type(e.currentTarget.value)} placeholder="1-3, 8" inputmode="text" autocomplete="off" aria-invalid={badRange} />
          </label>
          <div class="quick">
            <button onclick={() => pickAll('all')}>All</button><button onclick={() => pickAll('odd')}>Odd</button><button onclick={() => pickAll('even')}>Even</button><button onclick={() => pickAll('none')}>None</button>
          </div>
        {:else if mode === 'cut'}
          <div class="quick">
            <button onclick={() => cutEvery(1)}>Every page</button>
            {#if heads.size > 1}<button onclick={atChapters}>At {heads.size} chapters</button>{/if}
            <span class="after"><button onclick={() => cutEvery(every)}>After every</button><input type="number" min="1" max={leaves.length} bind:value={every} oninput={() => every >= 1 && cutEvery(Math.floor(every))} aria-label="Pages in each part" /> pages</span>
            <button onclick={() => cutEvery(0)}>No cuts</button>
          </div>
        {:else}
          <div class="quick">
            {#if mode === 'files' && files.length > 1}<button onclick={byName}>Sort by name</button>{/if}
            {#if mode === 'arrange'}
              {#if turning}<button onclick={() => turnAll(-90)}><Icon name="turnback" size={18} />Turn all left</button><button onclick={() => turnAll(90)}><Icon name="turn" size={18} />Turn all right</button>
              {:else}<button onclick={() => turnAll(90)}>Turn all</button>{/if}
              <button onclick={() => change([...leaves].reverse())}>Reverse</button>
              <button onclick={() => addBlank(leaves.length - 1)}>Add empty page</button>
            {/if}
            {#if undo.length}<button onclick={() => { leaves = undo.at(-1)!.filter((l) => docs.has(l.piece.id)); undo = undo.slice(0, -1); }}><Icon name="undo" size={18} />Undo</button>{/if}
          </div>
        {/if}
        <label class="numbers"><input type="checkbox" bind:checked={numbers} />Page numbers</label>
      </div>

      {#if mode === 'files'}
        <ul class="files" {@attach sortable({ move: moveFile, drag: (i) => (dragged = i) })}>
          {#each files as { doc, pages }, i (doc.piece.id)}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <li class={{ away: dragged === i }} data-sort={i} tabindex="0" animate:flip={{ duration: 180 }} aria-label="{doc.piece.file.name}, position {i + 1} of {files.length}. Arrow keys move it.">
              <span class={['stack', { many: pages.length > 1 }]}>{@render sheet(pages[0], 150)}</span>
              <b title={doc.piece.file.name}>{doc.piece.file.name}</b>
              <span class="num small">{plural(pages.length, ['page', 'pages'])}</span>
              <span class="place num">{i + 1}</span>
              <button class="tool x" onclick={() => removeFile(doc.piece)} aria-label="Remove {doc.piece.file.name}"><Icon name="close" size={18} /></button>
            </li>
          {/each}
          <li class="more"><button onclick={() => bench.choose()}><Icon name="plus" size={28} />Add files</button></li>
        </ul>
      {:else if mode === 'arrange'}
        <ul class="pages" {@attach sortable({ move: movePage, drag: (i) => (dragged = i) })}>
          {#each leaves as l, i (l.key)}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <li class={['page', 'grab', { away: dragged === i }]} data-sort={i} tabindex="0" animate:flip={{ duration: 180 }} aria-label="Page {i + 1}. Arrow keys move it.">
              <button class={['see', { turning }]} onclick={() => (turning ? turn(l) : (large = i))} tabindex="-1" aria-label={turning ? `Turn page ${i + 1} to the right` : `Show page ${i + 1} large`} data-drag>{@render sheet(l, 140)}</button>
              <span class="num small">{i + 1}</span>
              <button class="tool turn" onclick={() => turn(l)} aria-label="Turn page {i + 1}"><Icon name="turn" size={18} /></button>
              <button class="tool x" onclick={() => drop(l)} disabled={leaves.length === 1} aria-label="Remove page {i + 1}"><Icon name="close" size={18} /></button>
            </li>
          {/each}
        </ul>
      {:else if mode === 'pick'}
        <ul class="pages">
          {#each leaves as l, i (l.key)}
            <li class="page">
              <button class={['pick', wish, { on: picked.has(l.key) }]} aria-pressed={picked.has(l.key)} aria-label="Page {i + 1}" onclick={(e) => pick(i, e)}>
                {@render sheet(l, 140)}<span class="tick"><Icon name={wish === 'keep' ? 'check' : 'close'} size={18} /></span>
              </button>
              <button class="tool x" onclick={() => (large = i)} aria-label="Show page {i + 1} large"><Icon name="eye" size={18} /></button>
              <span class="num small">{i + 1}</span>
            </li>
          {/each}
        </ul>
      {:else}
        <ul class="pages cutting">
          {#each leaves as l, i (l.key)}
            {const first = $derived(i === 0 || partOf[i] !== partOf[i - 1])}
            {const last = $derived(i === leaves.length - 1 || partOf[i] !== partOf[i + 1])}
            <li class={['page', 'part', { first, last, other: partOf[i] % 2 === 1 }]}>
              {#if i}<button class={['cut', { on: first }]} aria-pressed={first} aria-label="Cut before page {i + 1}" onclick={() => toggleCut(l)}><span><Icon name="cut" size={18} /></span></button>{/if}
              {@render sheet(l, 140)}
              <span class="num small">{i + 1}</span>
              {#if first && parts.length > 1}<span class="flag num" title={heads.get(l.key)}>{heads.get(l.key) ?? `Part ${partOf[i] + 1}`}</span>{/if}
            </li>
          {/each}
        </ul>
      {/if}
      <p class="hint">
        {#if mode === 'files' || mode === 'arrange'}<span class="mouse">Drag to change the order.</span><span class="touch">Hold and drag to change the order.</span>{mode === 'arrange' ? (turning ? ' Click a page to turn it.' : ' Click a page to see it large.') : ''}
        {:else if mode === 'pick'}Click pages to pick them.<span class="mouse">{' '}Hold Shift to pick a whole range.</span>
        {:else}Click between two pages to cut there. Click again to join them.{/if}
      </p>
    </div>

    <Finish {tool} {label} {make} zip="{base} - parts" disabled={!ready} aside={stage ? `${stage}…` : mode === 'pick' && wish === 'drop' && chosen.length ? `${plural(staying.length, ['page', 'pages'])} left` : ''} />
  {/if}
  {#if large !== null && leaves[large]}
    {const l = $derived(leaves[large])}
    <PageView pdf={docs.get(l.piece.id)?.pdf} index={l.index} turn={l.turn} title="Page {large + 1} of {leaves.length}" onturn={mode === 'arrange' ? () => turn(l) : undefined}
      go={(by) => (large = Math.max(0, Math.min(leaves.length - 1, large! + by)))} close={() => (large = null)} />
  {/if}
</ToolShell>

<style>
  .tray { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s4); padding: clamp(0.75rem, 2.5vw, 1.5rem); background: var(--card); border: 1px solid var(--line); border-radius: var(--r); }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3) var(--s5); min-height: 2.75rem; }
  .trouble { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); }
  .trouble { padding: var(--s3) var(--s4); background: var(--card); border: 1px solid var(--edge); border-radius: var(--r); overflow-wrap: anywhere; }
  input:not([type='radio']) { min-height: 2.5rem; padding: 0 0.6rem; border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); }
  input[aria-invalid='true'] { border-color: var(--bad); outline-color: var(--bad); }
  .ranges { display: flex; align-items: center; gap: var(--s2); font-weight: 600; }
  .ranges input { width: 10rem; font-weight: 400; }
  .quick { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s4); }
  .quick button { display: inline-flex; align-items: center; gap: var(--s1); min-height: 2.75rem; padding: 0; border: 0; background: none; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
  .after { display: inline-flex; align-items: center; gap: var(--s2); }
  .after input { width: 4rem; }
  .numbers { display: flex; align-items: center; gap: var(--s2); min-height: 2.75rem; cursor: pointer; }
  .numbers input { width: 1.15rem; height: 1.15rem; margin: 0; min-height: 0 !important; accent-color: var(--ink); }
  .wish { display: flex; } .wish button { min-height: 2.5rem; padding: 0 0.8rem; border: 1px solid var(--edge); background: none; font-weight: 600; cursor: pointer; }
  .wish button:first-child { border-radius: var(--r) 0 0 var(--r); } .wish button:last-child { border-left: 0; border-radius: 0 var(--r) var(--r) 0; }
  .wish .on { background: color-mix(in srgb, var(--hue) 18%, var(--card)); box-shadow: inset 0 0 0 1.5px var(--hue); }
  .see { padding: 0; border: 0; background: none; cursor: inherit; }
  .see.turning { cursor: pointer; }
  .empty { display: grid; place-items: center; width: 6.2rem; height: 8.75rem; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.14); color: #7d8a84; font-style: normal; font-size: 0.85rem; }
  .hint, .small { color: var(--muted); font-size: 0.9rem; }

  ul { display: grid; user-select: none; }
  .files { grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: var(--s5) var(--s4); }
  .pages { grid-template-columns: repeat(auto-fill, minmax(9.75rem, 1fr)); gap: var(--s4) 0; }
  li { position: relative; display: grid; justify-items: center; align-content: start; gap: var(--s1); border-radius: var(--r); touch-action: manipulation; -webkit-touch-callout: none; }
  li[data-sort] { cursor: grab; }
  li[data-sort]:hover { background: var(--well); }
  .away { opacity: 0.25; }

  .sheet { display: grid; place-items: center; width: 9.25rem; height: 9.25rem; transition: rotate 0.2s; }
  canvas { background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.14), 0 2px 5px rgb(0 0 0 / 0.14); max-width: 100%; max-height: 100%; }
  canvas:not([data-drawn]) { width: 6.2rem; height: 8.75rem; background: linear-gradient(100deg, #fff 40%, #e9edeb 50%, #fff 60%) 0 0 / 300% 100%; animation: wait 1.4s linear infinite; }
  @keyframes wait { from { background-position: 100% 0; } to { background-position: 0 0; } }

  .files li { padding: var(--s3) var(--s2); }
  .stack { position: relative; display: grid; }
  .files .sheet { width: 10rem; height: 10rem; }
  /* The other pages of the file lie underneath and spread out when it is pointed at. */
  .stack.many::before, .stack.many::after { content: ''; position: absolute; inset: 0.4rem 1.9rem; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.16); transition: rotate 0.2s, translate 0.2s; transform-origin: 50% 100%; }
  .stack.many::before { rotate: 3deg; } .stack.many::after { rotate: -2deg; }
  .stack .sheet { z-index: 1; }
  .files li:hover .stack.many::before { rotate: 9deg; translate: 0.3rem 0; } .files li:hover .stack.many::after { rotate: -8deg; translate: -0.3rem 0; }
  .files b { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  .place { position: absolute; top: var(--s2); left: var(--s2); z-index: 2; display: grid; place-items: center; min-width: 1.75rem; height: 1.75rem; background: var(--hue); color: #fff; font-weight: 700; }
  .more { display: grid; }
  .more button { display: grid; place-items: center; align-content: center; gap: var(--s2); width: 100%; min-height: 12.5rem; border: 2px dashed var(--edge); border-radius: var(--r); background: none; font-weight: 600; cursor: pointer; }
  .more button:hover { border-color: var(--ink); background: var(--well); }

  .page { padding: var(--s2) 0; }
  .tool { position: absolute; z-index: 2; display: grid; place-items: center; width: 2.25rem; height: 2.25rem; padding: 0; border: 1px solid var(--edge); border-radius: 50%; background: var(--card); cursor: pointer; }
  .tool:hover { background: var(--ink); color: var(--on-ink); }
  .tool:disabled { display: none; }
  .x { top: var(--s1); right: var(--s1); }
  .turn { top: var(--s1); left: var(--s1); }
  @media (hover: hover) { li:not(:hover, :focus-within) .tool { opacity: 0; } }

  .pick { position: relative; padding: 0; border: 0; background: none; cursor: pointer; border-radius: var(--r); }
  .pick:hover canvas { box-shadow: 0 0 0 2px var(--ink); }
  .pick.on canvas { box-shadow: 0 0 0 4px var(--hue); }
  .tick { position: absolute; right: 0.6rem; bottom: 0.4rem; display: grid; place-items: center; width: 1.9rem; height: 1.9rem; border-radius: 50%; background: var(--hue); color: #fff; scale: 0; transition: scale 0.14s cubic-bezier(0.3, 1.6, 0.6, 1); }
  .on .tick { scale: 1; }
  .drop .tick { background: var(--bad); color: var(--card); } .pick.drop.on canvas { box-shadow: 0 0 0 4px var(--bad); opacity: 0.35; }

  /* Pages that stay together sit on one strip. A cut ends the strip. */
  .part { padding: var(--s2) 0; background: color-mix(in srgb, var(--hue) 16%, var(--card)); border-radius: 0; }
  .part.other { background: color-mix(in srgb, var(--hue) 30%, var(--card)); }
  .part.first { border-radius: var(--r) 0 0 var(--r); margin-left: 0.35rem; }
  .part.last { border-radius: 0 var(--r) var(--r) 0; margin-right: 0.35rem; }
  .part.first.last { border-radius: var(--r); }
  .flag { position: absolute; top: 0; left: 0; z-index: 1; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0.1rem 0.5rem; background: var(--hue); color: #fff; font-size: 0.8rem; font-weight: 650; }
  .cut { position: absolute; z-index: 3; top: 0; bottom: 0; left: -1.1rem; width: 2.2rem; padding: 0; border: 0; background: none; cursor: pointer; }
  .cut::before { content: ''; position: absolute; top: 0; bottom: 0; left: 50%; border-left: 2px dashed transparent; }
  .cut span { position: absolute; top: 50%; left: 50%; translate: -50% -50%; display: grid; place-items: center; width: 2rem; height: 2rem; border: 1px solid var(--edge); border-radius: 50%; background: var(--card); }
  .cut:hover::before, .cut:focus-visible::before { border-color: var(--ink); }
  .cut.on span, .cut:hover span { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
  .part.first .cut { left: -1.45rem; }
  @media (hover: hover) { .cut:not(.on, :hover, :focus-visible) span { opacity: 0.35; scale: 0.7; } }
  @media (max-width: 30rem) {
    .files { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3); }
    .pages { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .files .sheet { width: 8.5rem; height: 9rem; }
  }
</style>
