<script lang="ts">
  import { untrack } from 'svelte';
  import type { PDFDocumentProxy, PageViewport } from 'pdfjs-dist';
  import Finish from '../components/Finish.svelte';
  import Icon from '../components/Icon.svelte';
  import SignaturePad from '../components/SignaturePad.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import Unlock from '../components/Unlock.svelte';
  import { bench, type ToolProps } from '../lib/bench.svelte.ts';
  import { LockedError, open } from '../lib/engines/pdf.ts';
  import { inWorker } from '../lib/engines/run.ts';
  import { drawPage } from '../lib/pdfview.ts';
  import { track } from '../lib/track.ts';
  import type { Stamp } from '../lib/workers/shared.ts';

  let { tool, pieces }: ToolProps = $props();
  const piece = untrack(() => pieces[0]);

  /** Something on a page. Places and sizes are in points, seen from the upper left corner of the page as it is shown. */
  interface Mark { id: number; page: number; x: number; y: number; w: number; h: number; image?: HTMLCanvasElement; text?: string; size?: number; /** The form field it stands in. */ field?: string }
  /** An empty field of a form. */
  interface Field { id: string; page: number; kind: 'text' | 'check' | 'sign'; x: number; y: number; w: number; h: number; name: string }

  let pdf = $state.raw<PDFDocumentProxy | null>(null);
  let views = $state.raw<PageViewport[]>([]);
  let password: string | undefined;
  let locked = $state<{ wrong: boolean } | null>(null);
  let failed = $state('');
  let marks = $state<Mark[]>([]);
  let chosen = $state<number | null>(null);
  let signing = $state(false);
  let last = $state.raw<HTMLCanvasElement | null>(null);
  let fields = $state.raw<Field[]>([]);
  let nextId = 1;
  let past = $state.raw<Mark[][]>([]);
  const remember = () => { past = [...past.slice(-60), marks.map((m) => ({ ...m }))]; };
  function undo() { const p = past.at(-1); if (p) { marks = p; past = past.slice(0, -1); chosen = null; } }

  // ---------- a signature for next time, only if the visitor wants that ----------

  const KEY = 'signature';
  let kept = $state(false);
  try {
    const old = localStorage.getItem(KEY);
    if (old) {
      const image = new Image();
      image.onload = () => { const c = document.createElement('canvas'); c.width = image.width; c.height = image.height; c.getContext('2d')!.drawImage(image, 0, 0); last ??= c; kept = true; };
      image.src = old;
    }
  } catch { /* No storage, nothing to remember. */ }
  function forget() { try { localStorage.removeItem(KEY); } catch { /* Same. */ } kept = false; last = null; }
  function store(image: HTMLCanvasElement) {
    const s = Math.min(1, 1200 / image.width), c = document.createElement('canvas');
    c.width = Math.round(image.width * s); c.height = Math.round(image.height * s);
    const x = c.getContext('2d')!;
    x.imageSmoothingQuality = 'high';
    x.drawImage(image, 0, 0, c.width, c.height);
    try { localStorage.setItem(KEY, c.toDataURL('image/png')); kept = true; } catch (e) { console.warn(e); }
  }

  void load();
  async function load(pw?: string) {
    try {
      const doc = await open(piece.file, pw);
      const list = await Promise.all(Array.from({ length: doc.numPages }, async (_, i) => (await doc.getPage(i + 1)).getViewport({ scale: 1 })));
      password = pw;
      [pdf, views, locked] = [doc, list, null];
      void findFields(doc, list);
    } catch (e) {
      if (e instanceof LockedError) locked = { wrong: e.wrong };
      else failed = (e as Error).message;
    }
  }
  $effect(() => () => void pdf?.loadingTask.destroy());
  async function findFields(doc: PDFDocumentProxy, list: PageViewport[]) {
    try {
      if (!(await doc.getFieldObjects())) return;
      const found = await Promise.all(list.map(async (v, page) => {
        const out: Field[] = [];
        for (const a of await (await doc.getPage(page + 1)).getAnnotations()) {
          if (a.subtype !== 'Widget' || a.readOnly || a.hidden || a.pushButton) continue;
          const check = a.checkBox || a.radioButton;
          // What is filled in already can be seen on the page.
          if (check ? a.fieldValue && a.fieldValue !== 'Off' : a.fieldValue?.length && String(a.fieldValue).trim()) continue;
          const [x1, y1] = v.convertToViewportPoint(a.rect[0], a.rect[1]) as number[], [x2, y2] = v.convertToViewportPoint(a.rect[2], a.rect[3]) as number[];
          out.push({ id: a.id, page, kind: check ? 'check' : a.fieldType === 'Sig' ? 'sign' : 'text', x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), name: a.alternativeText || a.fieldName || 'Field' });
        }
        return out.sort((a, b) => (Math.abs(a.y - b.y) > 6 ? a.y - b.y : a.x - b.x));
      }));
      fields = found.flat();
    } catch (e) { console.warn('No form fields', e); }
  }
  let into: Field | null = null;
  function fill(f: Field) {
    if (f.kind === 'sign') { into = f; if (last) useSignature(last, kept); else signing = true; return; }
    remember();
    const size = f.kind === 'check' ? Math.max(8, Math.min(24, f.h * 0.95)) : Math.max(6, Math.min(12, f.h * 0.72)), text = f.kind === 'check' ? '✓' : '', b = box(text || 'Text', size);
    // A tall field is for many lines, so writing starts at its top.
    const mark = { id: nextId++, page: f.page, field: f.id, text, size, ...b, x: f.kind === 'check' ? f.x + (f.w - b.w) / 2 : f.x + 1, y: f.h > size * 3 ? f.y + 2 : f.y + (f.h - b.h) / 2 };
    marks.push(mark);
    chosen = mark.id;
    bench.unsaved = true;
  }
  /** The next empty field, for the Tab key. */
  function onward(m: Mark, back: boolean) {
    const at = fields.findIndex((f) => f.id === m.field), open = (f: Field) => f.kind === 'text' && !marks.some((o) => o.field === f.id);
    const next = back ? fields.slice(0, at).findLast(open) : fields.slice(at + 1).find(open);
    if (!next) return false;
    fill(next);
    return true;
  }

  // ---------- placing ----------

  let W = $state(0);
  let column = $state<HTMLElement>();
  const scale = (i: number) => (W ? W / views[i].width : 1);
  /** The page in the middle of the window, and the spot on it. */
  function here() {
    const mid = innerHeight / 2;
    const els = [...column!.querySelectorAll<HTMLElement>('[data-page]')];
    const el = els.find((x) => { const r = x.getBoundingClientRect(); return r.bottom > mid; }) ?? els.at(-1)!;
    const i = Number(el.dataset.page), r = el.getBoundingClientRect();
    return { i, y: Math.max(0.05, Math.min(0.9, (mid - r.top) / r.height)) * views[i].height };
  }
  function put(m: Omit<Mark, 'id' | 'page' | 'x' | 'y'>) {
    remember();
    const { i, y } = here();
    // A little to the side of what is already there, so nothing hides.
    const shift = marks.filter((o) => o.page === i && Math.abs(o.y + o.h / 2 - y) < 8).length * 18;
    const mark = { ...m, id: nextId++, page: i, x: Math.max(0, (views[i].width - m.w) / 2 + shift), y: Math.max(0, Math.min(views[i].height - m.h, y - m.h / 2 + shift)) };
    marks.push(mark);
    chosen = mark.id;
    bench.unsaved = true;
  }
  function useSignature(image: HTMLCanvasElement, keep: boolean) {
    signing = false;
    if (keep && image !== last) store(image);
    last = image;
    const f = into;
    into = null;
    if (f) {
      remember();
      const k = Math.min(f.w / image.width, f.h / image.height), w = image.width * k, h = image.height * k;
      marks.push({ id: nextId++, page: f.page, field: f.id, image, w, h, x: f.x + (f.w - w) / 2, y: f.y + (f.h - h) / 2 });
      bench.unsaved = true;
      return;
    }
    const { i } = here();
    const w = Math.min(views[i].width * 0.32, (image.width / image.height) * 90);
    put({ image, w, h: (w * image.height) / image.width });
  }
  const FONT = '"Archivo UI", "Archivo Variable", Arial, sans-serif';
  const measure = document.createElement('canvas').getContext('2d')!;
  function box(text: string, size: number) {
    measure.font = `${size}px ${FONT}`;
    const lines = text.split('\n');
    return { w: Math.max(size, ...lines.map((l) => measure.measureText(l || ' ').width)) + 4, h: lines.length * size * 1.25 };
  }
  const addText = (text: string, size = 12) => put({ text, size, ...box(text || 'Text', size) });
  const today = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

  function grab(e: PointerEvent, m: Mark, what: 'move' | 'size') {
    if (e.button) return;
    chosen = m.id;
    if (what === 'move' && (e.target as Element).closest('textarea:focus')) return;
    e.stopPropagation();
    if (what === 'size') e.preventDefault();
    const from = { x: e.clientX, y: e.clientY, mx: m.x, my: m.y, w: m.w, h: m.h, size: m.size ?? 12 };
    const live = marks.find((x) => x.id === m.id)!, before = marks.map((o) => ({ ...o }));
    const go = (ev: PointerEvent) => {
      const s = scale(live.page), v = views[live.page];
      const dx = (ev.clientX - from.x) / s, dy = (ev.clientY - from.y) / s;
      if (what === 'size') {
        const f = Math.max(0.2, Math.min((v.width - live.x) / from.w, 1 + dx / from.w));
        if (live.text !== undefined) { live.size = Math.max(6, Math.min(96, from.size * f)); Object.assign(live, box(live.text, live.size)); }
        else { live.w = Math.max(12, from.w * f); live.h = (live.w * from.h) / from.w; }
        return;
      }
      if (Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 3) return;
      live.x = Math.max(-live.w / 2, Math.min(v.width - live.w / 2, from.mx + dx));
      live.y = from.my + dy;
      // Over the edge of a page means onto the next one.
      const over = (document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x.closest('[data-page]'))?.closest('[data-page]') as HTMLElement | undefined)?.dataset.page;
      if (over !== undefined && Number(over) !== live.page) {
        const to = Number(over), a = column!.querySelector(`[data-page="${live.page}"]`)!.getBoundingClientRect().top, b = column!.querySelector(`[data-page="${to}"]`)!.getBoundingClientRect().top;
        live.y += (a - b) / s; from.my += (a - b) / s; live.page = to;
      } else live.y = Math.max(-live.h / 2, Math.min(v.height - live.h / 2, live.y));
    };
    const end = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); bench.unsaved = true; const was = before.find((o) => o.id === live.id)!; if (was.x !== live.x || was.y !== live.y || was.w !== live.w) past = [...past.slice(-60), before]; };
    addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  function keys(e: KeyboardEvent, m: Mark) {
    if ((e.target as Element).closest('textarea')) { if (e.key === 'Escape') (e.target as HTMLElement).blur(); if (e.key === 'Tab' && m.field && onward(m, e.shiftKey)) e.preventDefault(); return; }
    const d = ({ ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] } as Record<string, number[]>)[e.key];
    if (d) { e.preventDefault(); m.x += d[0]; m.y += d[1]; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(m); }
  }
  const active = $derived(marks.find((m) => m.id === chosen));
  function twice(m: Mark) { remember(); marks.push({ ...m, id: nextId++, field: undefined, x: Math.min(views[m.page].width - m.w, m.x + 16), y: Math.min(views[m.page].height - m.h, m.y + 16) }); chosen = nextId - 1; }
  /** Initials and dates often have to be on each page, at the same place. */
  function everywhere(m: Mark) {
    remember();
    views.forEach((v, page) => { if (page !== m.page) marks.push({ ...m, id: nextId++, page, field: undefined, x: Math.min(m.x, Math.max(0, v.width - m.w)), y: Math.min(m.y, Math.max(0, v.height - m.h)) }); });
    bench.announcement = `Placed on all ${views.length} pages.`;
  }
  const ready = (t: HTMLTextAreaElement) => { if (!t.value) t.focus({ preventScroll: true }); };
  /** Fields that were clicked but not filled in are free again. */
  const left = (m: Mark) => { if (m.field && !m.image && !m.text?.trim()) marks = marks.filter((x) => x.id !== m.id); };
  function shortcut(e: KeyboardEvent) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target as Element).closest?.('textarea, input, dialog')) { e.preventDefault(); undo(); } }
  const remove = (m: Mark) => { remember(); marks = marks.filter((x) => x.id !== m.id); chosen = null; };
  const show = (image: HTMLCanvasElement) => (c: HTMLCanvasElement) => { c.width = image.width; c.height = image.height; c.getContext('2d')!.drawImage(image, 0, 0); };

  // ---------- saving ----------

  const png = (c: HTMLCanvasElement) => new Promise<ArrayBuffer>((ok, no) => c.toBlob((b) => (b ? b.arrayBuffer().then(ok, no) : no(new Error('No picture'))), 'image/png'));
  async function picture(m: Mark): Promise<ArrayBuffer> {
    if (m.image) return png(m.image);
    const k = 5, c = document.createElement('canvas');
    c.width = Math.ceil(m.w * k); c.height = Math.ceil(m.h * k);
    const x = c.getContext('2d')!;
    x.font = `${m.size! * k}px ${FONT}`;
    x.fillStyle = '#17201d';
    x.textBaseline = 'middle';
    m.text!.split('\n').forEach((l, i) => x.fillText(l, 2 * k, (i + 0.5) * m.size! * 1.25 * k));
    return png(c);
  }
  const used = $derived(marks.filter((m) => m.image || m.text?.trim()));
  async function make() {
    try {
      const stamps: Stamp[] = [];
      for (const m of used) {
        // Pages can be stored sideways. These two corners say where the picture goes and which way is up.
        const v = views[m.page];
        const [x, y] = v.convertToPdfPoint(m.x, m.y + m.h) as number[], [x2, y2] = v.convertToPdfPoint(m.x + m.w, m.y + m.h) as number[];
        stamps.push({ page: m.page, x, y, width: m.w, height: m.h, angle: Math.round((Math.atan2(y2 - y, x2 - x) * 180) / Math.PI), png: await picture(m) });
      }
      const out = await inWorker({ op: 'stamp', file: piece.file, password, stamps, flatten: fields.length > 0 }, { signal: new AbortController().signal, report() {} });
      track('convert', { conversion: tool.slug, result: 'done' });
      return [{ name: `${piece.base} - signed.pdf`, blob: out.files[0].blob }];
    } catch (e) {
      track('convert', { conversion: tool.slug, result: 'failed' });
      throw e;
    }
  }
</script>

<svelte:window onkeydown={shortcut} />

<ToolShell {tool} note={piece.file.name}>
  {#if locked}<Unlock name={piece.file.name} wrong={locked.wrong} open={(pw) => void load(pw)} leave={() => bench.clear()} />
  {:else if failed}<p class="blank" role="alert">{failed}</p>
  {:else if !pdf}<p class="blank">Opening the PDF…</p>
  {:else}
    <div class="tools" role="toolbar" aria-label="Add to the page">
      <button class="btn go" onclick={() => (last ? useSignature(last, kept) : (signing = true))} data-testid="signature"><Icon name="pen" />{last ? (marks.some((m) => m.image) ? 'Same signature' : 'My signature') : 'Signature'}</button>
      {#if last}<button class="btn" onclick={() => (signing = true)}>New signature</button>{/if}
      <button class="btn" onclick={() => addText('')} data-testid="text">Text</button>
      <button class="btn" onclick={() => addText(today())}>Date</button>
      <button class="btn" onclick={() => addText('✓', 18)} aria-label="Check mark">✓</button>
      <button class="btn" onclick={() => addText('✕', 16)} aria-label="Cross">✕</button>
      {#if active}
        <button class="btn small bare" onclick={() => twice(active)}><Icon name="copy" size={18} />Duplicate</button>
        {#if views.length > 1}<button class="btn small bare" onclick={() => everywhere(active)}>On every page</button>{/if}
      {:else}<p class="muted">{fields.length && !marks.length ? 'Click the blue fields to fill them in.' : marks.length ? 'Drag to move. Pull the corner to resize.' : 'Scroll to the place where you want to sign.'}</p>{/if}
      {#if past.length}<button class="btn small bare undo" onclick={undo}><Icon name="undo" size={18} />Undo</button>{/if}
    </div>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="desk" onpointerdown={() => (chosen = null)}>
      <div class="column" bind:this={column} bind:clientWidth={W}>
        {#each views as v, i (i)}
          <div class="leaf" data-page={i} style:height="{v.height * scale(i)}px">
            {#if W}<canvas class="sheet" {@attach drawPage(pdf, i, Math.max(W, (W * v.height) / v.width))}></canvas>{/if}
            {#each fields.filter((f) => f.page === i && !marks.some((m) => m.field === f.id)) as f (f.id)}
              {const s = $derived(scale(i))}
              <button class="field" style="left:{f.x * s}px;top:{f.y * s}px;width:{f.w * s}px;height:{f.h * s}px" onpointerdown={(e) => e.stopPropagation()} onclick={() => fill(f)} title={f.name} aria-label={f.kind === 'sign' ? `Sign: ${f.name}` : f.name}></button>
            {/each}
            {#each marks.filter((m) => m.page === i) as m (m.id)}
              {const s = $derived(scale(i))}
              <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
              <div class={['mark', { on: chosen === m.id }]} style="left:{m.x * s}px;top:{m.y * s}px;width:{m.w * s}px;height:{m.h * s}px" role="group" tabindex="-1" aria-label={m.image ? 'Signature' : `Text ${m.text}`} onpointerdown={(e) => grab(e, m, 'move')} onkeydown={(e) => keys(e, m)}>
                {#if m.image}{#key m.image}<canvas {@attach show(m.image)}></canvas>{/key}
                {:else}
                  <textarea aria-label="Text" {@attach ready} placeholder={m.field ? '' : 'Text'} onblur={() => left(m)} value={m.text} style:font-size="{m.size! * s}px" oninput={(e) => { const live = marks.find((x) => x.id === m.id)!; live.text = e.currentTarget.value; Object.assign(live, box(live.text || 'Text', live.size!)); }}></textarea>
                {/if}
                <button class="x" aria-label="Remove" onpointerdown={(e) => e.stopPropagation()} onclick={() => remove(m)}><Icon name="close" size={14} /></button>
                <button class="corner" aria-label="Resize" onpointerdown={(e) => grab(e, m, 'size')}></button>
              </div>
            {/each}
            {#if views.length > 1}<span class="no num">{i + 1} / {views.length}</span>{/if}
          </div>
        {/each}
      </div>
    </div>
    <div class="foot"><Finish {tool} {make} zip={piece.base} label="Save signed PDF" disabled={!used.length} /></div>
  {/if}
  {#if signing}<SignaturePad use={useSignature} close={() => { signing = false; into = null; }} {kept} {forget} />{/if}
</ToolShell>

<style>
  .blank { display: grid; place-items: center; min-height: 15rem; padding: var(--s5); background: var(--card); border: 1px solid var(--line); border-radius: var(--r); color: var(--muted); }
  .tools { position: sticky; top: 0; z-index: 4; display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); padding: var(--s3); background: var(--card); border: 1px solid var(--line); border-radius: var(--r); }
  .tools p { margin-left: var(--s2); }
  .desk { display: grid; grid-template-columns: minmax(0, 52rem); justify-content: center; padding: clamp(0.5rem, 3vw, 2rem); background: light-dark(#dfe5e2, #0b0d0c); border-radius: var(--r); }
  .column { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); }
  .leaf { position: relative; background: #fff; box-shadow: 0 1px 6px rgb(0 0 0 / 0.25); }
  .sheet { display: block; width: 100% !important; height: 100% !important; }
  .field { position: absolute; z-index: 1; padding: 0; border: 0; background: rgb(31 93 192 / 0.16); box-shadow: inset 0 0 0 1px rgb(31 93 192 / 0.35); cursor: text; } .field:hover { background: rgb(31 93 192 / 0.28); }
  .undo { margin-left: auto; }
  .no { position: absolute; right: var(--s2); bottom: var(--s2); padding: 0.05rem 0.5rem; background: rgb(23 32 29 / 0.7); color: #fff; font-size: 0.8rem; pointer-events: none; }
  .mark { position: absolute; z-index: 2; cursor: move; touch-action: none; }
  .mark:hover { outline: 1.5px dashed #1f5dc0; outline-offset: 3px; }
  .mark.on { z-index: 3; outline: 2px solid #1f5dc0; outline-offset: 3px; }
  .mark canvas { display: block; width: 100%; height: 100%; pointer-events: none; }
  textarea { display: block; width: calc(100% + 1em); height: 100%; padding: 0 0 0 2px; overflow: hidden; border: 0; outline: 0; background: none; color: #17201d; font-family: 'Archivo UI', 'Archivo Variable', Arial, sans-serif; line-height: 1.25; resize: none; white-space: pre; cursor: inherit; }
  textarea:focus { cursor: text; }
  textarea::placeholder { color: #7d8a84; }
  .x, .corner { position: absolute; display: none; padding: 0; border: 2px solid #fff; border-radius: 50%; background: #1f5dc0; color: #fff; box-shadow: 0 1px 3px rgb(0 0 0 / 0.4); }
  .on :is(.x, .corner) { display: grid; place-items: center; }
  .x { top: -1.1rem; right: -1.1rem; width: 1.7rem; height: 1.7rem; background: #17201d; cursor: pointer; }
  .corner { right: -0.95rem; bottom: -0.95rem; width: 1.4rem; height: 1.4rem; cursor: nwse-resize; touch-action: none; }
  :is(.x, .corner)::before { content: ''; position: absolute; inset: -0.6rem; }
  @media (max-width: 40rem) {
    .tools { gap: 0.35rem; padding: var(--s2); }
    .tools .btn { flex: 1 1 auto; padding-inline: 0.55rem; }
    .tools .btn :global(svg), .tools p, .foot :global(.then) { display: none; }
  }
  .foot { position: sticky; bottom: 0; z-index: 4; padding: var(--s3) 0; background: var(--paper); }
</style>
