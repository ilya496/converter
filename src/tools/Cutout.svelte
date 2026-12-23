<script lang="ts">
  import { untrack } from 'svelte';
  import { cubicInOut } from 'svelte/easing';
  import { Tween } from 'svelte/motion';
  import { SvelteMap } from 'svelte/reactivity';
  import Finish from '../components/Finish.svelte';
  import Icon from '../components/Icon.svelte';
  import Segments from '../components/Segments.svelte';
  import Strip from '../components/Strip.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import { bench, type Piece, type ToolProps } from '../lib/bench.svelte.ts';
  import { cut, drop, leave, save } from '../lib/engines/cutout.ts';
  import { showable } from '../lib/pictures.ts';
  import { draw, layout, PLAIN, touchedUp, type Scene } from '../lib/scene.ts';
  import { track } from '../lib/track.ts';
  import type { OutFile } from '../lib/types.ts';
  import { follow, Zoom } from '../lib/zoom.svelte.ts';

  let { tool, pieces }: ToolProps = $props();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  interface Box { x: number; y: number; w: number; h: number }
  /** A stroke of the brush. Places and sizes are in pixels of the photo. */
  interface Stroke { erase: boolean; r: number; dots: [number, number][] }
  interface Work {
    width: number; height: number;
    /** Copies of the photo and of the subject alone, small enough to work with quickly. */
    view: ImageBitmap; subject: ImageBitmap | null;
    box: Box | null; left: number; sure: number;
    strokes: Stroke[]; undone: Stroke[];
    x: number; y: number; scale: number;
  }
  const works = new SvelteMap<number, Work>();
  const errors = new SvelteMap<number, string>();
  let current = $state(untrack(() => pieces[0].id));
  const piece = $derived(pieces.find((p) => p.id === current) ?? pieces[0]);
  const work = $derived(works.get(piece.id));
  const cutOut = $derived(!!work?.subject);
  let step = $state<{ id: number; stage: string; progress: number | null }>({ id: 0, stage: 'Opening picture', progress: null });
  const change = (id: number, w: Partial<Work>) => { const old = works.get(id); if (old) works.set(id, { ...old, ...w }); };

  // ---------- one picture after the other, the one on screen first ----------

  let busy = 0;
  const started = new Set<number>();
  $effect(() => {
    const here = new Set(pieces.map((p) => p.id));
    void current;
    untrack(() => {
      for (const id of started) if (!here.has(id)) { drop(id); started.delete(id); works.get(id)?.view.close(); works.get(id)?.subject?.close(); works.delete(id); if (busy === id) busy = 0; }
      next();
    });
  });
  function next() {
    if (busy) return;
    const p = [piece, ...pieces].find((x) => !started.has(x.id));
    if (!p) return;
    started.add((busy = p.id));
    const over = () => { if (busy === p.id) busy = 0; next(); };
    cut(p.id, p.file, p.format, (n) => {
      if (n.type === 'step') step = { id: p.id, stage: n.stage, progress: n.progress };
      else if (n.type === 'photo') works.set(p.id, { width: n.width, height: n.height, view: n.view, subject: null, box: null, left: 0, sure: 1, strokes: [], undone: [], x: 0, y: 0, scale: 1 });
      else if (n.type === 'cut') {
        const first = !works.get(p.id)?.subject;
        works.get(p.id)?.subject?.close();
        change(p.id, { subject: n.subject, box: n.box, left: n.left, sure: n.sure });
        if (first && p.id === piece.id) reveal();
        if (!n.left) { bench.unsaved = true; track('convert', { conversion: `${tool.slug}-${p.format}`, result: 'done' }); over(); }
      } else {
        errors.set(p.id, `${n.message} ${n.hint ?? ''}`);
        track('convert', { conversion: `${tool.slug}-${p.format}`, result: 'failed' });
        over();
      }
    });
  }
  $effect(() => () => { for (const id of started) drop(id); for (const w of works.values()) { w.view.close(); w.subject?.close(); } own?.view.close(); leave(); });

  /** The background is wiped away from left to right, so it is clear what was removed. */
  const wipe = new Tween(1, { duration: still ? 0 : 750, easing: cubicInOut });
  function reveal() { void wipe.set(0, { duration: 0 }).then(() => wipe.set(1)); }

  // ---------- the new picture ----------

  let back = $state('none');
  let own = $state.raw<{ blob: Blob; view: ImageBitmap; url: string } | null>(null);
  let extra = $state<Scene['effect']>('none');
  let frame = $state<Scene['frame']>('photo');
  let format = $state<'auto' | 'png' | 'jpg' | 'webp'>('auto');
  let longest = $state(0);
  /** Without a new background there is nothing to place the subject on, so it stays where it was. */
  const plain = $derived(back === 'none' && frame === 'photo');
  const sceneOf = (w: Work): Scene => ({ back, effect: extra, frame, ...(plain ? { x: 0, y: 0, scale: 1 } : { x: w.x, y: w.y, scale: w.scale }) });
  const moved = $derived(!!work && (work.x !== 0 || work.y !== 0 || work.scale !== 1));
  const target = $derived(format === 'auto' || (format === 'jpg' && back === 'none') ? (back === 'none' ? 'png' : 'jpg') : format);

  const COLORS = [['none', 'Transparent'], ['#ffffff', 'White'], ['#17201d', 'Black'], ['#ffd21f', 'Yellow'], ['#d7e6ff', 'Light blue'], ['#ffd9d2', 'Pink'], ['blur', 'Blurred photo']];
  const FRAMES: [Scene['frame'], string, string][] = [['photo', 'Same as the photo', 'Photo'], ['tight', 'Cut to the subject', 'Tight'], [1, 'Square', '1:1'], [4 / 5, 'Upright, 4 to 5', '4:5'], [16 / 9, 'Wide, 16 to 9', '16:9']];

  let picker = $state<HTMLInputElement>();
  async function backdrop(file: File | undefined) {
    if (!file) return;
    try {
      const blob = await showable(file);
      const view = await createImageBitmap(blob);
      if (own) { own.view.close(); URL.revokeObjectURL(own.url); }
      own = { blob, view, url: URL.createObjectURL(blob) };
      back = 'photo';
    } catch { bench.rejected.push({ id: -Date.now(), name: file.name, reason: 'This picture could not be opened, so it cannot be the background.' }); }
  }

  // ---------- the stage ----------

  const out = $derived(work ? layout({ ...PLAIN, ...sceneOf(work) }, work, work.box) : null);
  const zoom = new Zoom(() => {
    if (!out) return { w: 0, h: 0 };
    const f = Math.min((zoom.W - 2) / out.width, (zoom.H - 2) / out.height, 2);
    return { w: out.width * f, h: out.height * f };
  });
  /** Screen pixels for each pixel of the photo. */
  const unit = $derived(out ? zoom.w / out.width : 1);

  let mode = $state<'move' | 'erase' | 'restore'>('move');
  let size = $state(44);
  let pointer = $state<{ x: number; y: number } | null>(null);
  let holding = $state(false);
  let version = $state(0);
  const painting = $derived(mode !== 'move' && cutOut);

  /** Everything erased and restored so far, as two masks in the size of the view. */
  const masks = { id: 0, count: 0, erase: null as HTMLCanvasElement | null, restore: null as HTMLCanvasElement | null };
  const blank = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  function dab(c: CanvasRenderingContext2D, x: number, y: number, r: number, clear: boolean) {
    const g = c.createRadialGradient(x, y, r * 0.6, x, y, r);
    g.addColorStop(0, '#000');
    g.addColorStop(1, 'rgb(0 0 0 / 0)');
    c.globalCompositeOperation = clear ? 'destination-out' : 'source-over';
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function stamp(s: Stroke, from: number, erase: CanvasRenderingContext2D, restore: CanvasRenderingContext2D, k: number) {
    const r = Math.max(0.7, s.r * k);
    for (let i = Math.max(1, from); i <= s.dots.length; i++) {
      const [bx, by] = s.dots[i - 1], [ax, ay] = s.dots[Math.max(0, i - 2)], n = Math.max(1, Math.ceil((Math.hypot(bx - ax, by - ay) * k) / (r / 4)));
      for (let j = 1; j <= n; j++) for (const [c, on] of [[erase, s.erase], [restore, !s.erase]] as const) dab(c, (ax + ((bx - ax) * j) / n) * k, (ay + ((by - ay) * j) / n) * k, r, !on);
    }
  }
  function masksFor(w: Work): { erase: HTMLCanvasElement; restore: HTMLCanvasElement } | null {
    if (!w.strokes.length) return null;
    const pair = { erase: blank(w.view.width, w.view.height), restore: blank(w.view.width, w.view.height) };
    for (const s of w.strokes) stamp(s, 0, pair.erase.getContext('2d')!, pair.restore.getContext('2d')!, w.view.width / w.width);
    return pair;
  }
  function refresh() {
    const w = work;
    if (!w) return;
    Object.assign(masks, { id: piece.id, erase: null, restore: null }, masksFor(w));
    version++;
  }
  $effect(() => { void piece.id; untrack(refresh); });

  const result = (canvas: HTMLCanvasElement) => {
    let lifted: HTMLCanvasElement | null = null, seen = '';
    $effect(() => {
      const w = work;
      if (!w?.subject || !out) return;
      const key = `${version}|${w.left}|${piece.id}`;
      if (key !== seen) { lifted = masks.erase ? (touchedUp(w.view, w.subject, masks.erase, masks.restore, w.view.width, w.view.height) as HTMLCanvasElement) : null; seen = key; }
      const full = w.view.width / w.width, px = Math.min(full, Math.max(unit * Math.min(2, devicePixelRatio || 1), full / 3));
      const scene = sceneOf(w), subject = lifted ?? w.subject;
      draw(canvas, scene, w.view, subject, w.box, own?.view ?? null, px, w);
      if (mode === 'restore') {
        const c = canvas.getContext('2d')!, k = canvas.width / out.width, at = [out.at.x * k, out.at.y * k, out.at.w * k, out.at.h * k] as const;
        c.globalAlpha = 0.4;
        c.drawImage(w.view, ...at);
        c.globalAlpha = 1;
        c.drawImage(subject, ...at);
      }
    });
  };
  const original = (canvas: HTMLCanvasElement) => { const v = work!.view; canvas.width = v.width; canvas.height = v.height; canvas.getContext('2d')!.drawImage(v, 0, 0); };

  /** Where the subject ends after erasing and restoring. */
  function measure(w: Work): Box | null {
    if (!w.subject) return null;
    const k = Math.min(1, 320 / Math.max(w.width, w.height)), sw = Math.max(1, Math.round(w.width * k)), sh = Math.max(1, Math.round(w.height * k));
    const c = (touchedUp(w.view, w.subject, masks.erase, masks.restore, sw, sh) as HTMLCanvasElement).getContext('2d')!, d = c.getImageData(0, 0, sw, sh).data;
    let [l, t, r, b] = [sw, sh, -1, -1];
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (d[(y * sw + x) * 4 + 3] > 40) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = y; }
    return r < 0 ? null : { x: l / k, y: t / k, w: (r - l + 1) / k, h: (b - t + 1) / k };
  }
  function strokes(list: Stroke[], undone: Stroke[]) {
    change(piece.id, { strokes: list, undone });
    refresh();
    change(piece.id, { box: measure(work!) });
    bench.unsaved = true;
  }
  const undo = () => { if (work?.strokes.length) strokes(work.strokes.slice(0, -1), [...work.undone, work.strokes.at(-1)!]); };
  const redo = () => { if (work?.undone.length) strokes([...work.strokes, work.undone.at(-1)!], work.undone.slice(0, -1)); };

  let stage = $state<HTMLElement>();
  function press(e: PointerEvent) {
    if (e.button || !work || !out) return;
    const r = stage!.getBoundingClientRect(), w = work, o = out, id = piece.id, grown = sceneOf(w).scale;
    if (!painting) {
      let [x, y] = [e.clientX, e.clientY];
      const slide = !plain && !!w.subject;
      const stop = follow((ev) => {
        const [dx, dy] = [ev.clientX - x, ev.clientY - y];
        [x, y] = [ev.clientX, ev.clientY];
        const now = works.get(id);
        if (slide && now) change(id, { x: now.x + dx / zoom.w, y: now.y + dy / zoom.h });
        else zoom.pan(dx, dy);
      }, () => { if (slide) bench.unsaved = true; });
      zoom.pinching = stop;
      return;
    }
    e.preventDefault();
    const spot = (ev: PointerEvent): [number, number] => [((ev.clientX - r.left - zoom.left) / unit - o.at.x) / grown, ((ev.clientY - r.top - zoom.top) / unit - o.at.y) / grown];
    const s: Stroke = { erase: mode === 'erase', r: size / 2 / unit / grown, dots: [spot(e)] };
    if (!masks.erase) Object.assign(masks, { erase: blank(w.view.width, w.view.height), restore: blank(w.view.width, w.view.height) });
    const a = masks.erase!.getContext('2d')!, b = masks.restore!.getContext('2d')!, k = w.view.width / w.width;
    stamp(s, 0, a, b, k);
    version++;
    let due = 0, drawn = 1;
    const stop = follow((ev) => {
      for (const p of ev.getCoalescedEvents?.() ?? [ev]) s.dots.push(spot(p));
      due ||= requestAnimationFrame(() => { due = 0; stamp(s, drawn + 1, a, b, k); drawn = s.dots.length; version++; });
    }, () => { cancelAnimationFrame(due); strokes([...w.strokes, s], []); });
    // A second finger means zooming, so the dot of the first one is taken back.
    zoom.pinching = () => { stop(); cancelAnimationFrame(due); refresh(); };
  }
  function keys(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || (e.target as Element).closest?.('input:not([type=range], [type=radio], [type=color])')) return;
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
  }

  // ---------- saving ----------

  const good = $derived(pieces.filter((p) => works.get(p.id)?.subject));
  const settled = $derived(good.length > 0 && pieces.every((p) => errors.has(p.id) || (works.get(p.id)?.subject && !works.get(p.id)!.left)));
  async function one(p: Piece, as: 'png' | 'jpg' | 'webp'): Promise<OutFile> {
    const w = works.get(p.id)!, m = masksFor(w);
    const [erase, restore, picture] = await Promise.all([m && createImageBitmap(m.erase), m && createImageBitmap(m.restore), back === 'photo' && own ? createImageBitmap(own.blob) : null]);
    return save({ id: p.id, scene: sceneOf(w), box: w.box, erase, restore, own: picture, target: as, longest: longest || undefined }, `${p.base}-${back === 'none' ? 'cutout' : 'new-background'}.${as}`);
  }
  /** Saving can be asked for at any time. It waits until every edge is finished. */
  let waiting: (() => void)[] = [];
  $effect(() => { if (settled) { for (const go of waiting) go(); waiting = []; } });
  const finished = () => (settled ? Promise.resolve() : new Promise<void>((ok) => waiting.push(ok)));
  async function make(): Promise<OutFile[]> {
    await finished();
    const files: OutFile[] = [];
    for (const p of good) files.push(await one(p, target));
    return files;
  }
  const pixels = $derived.by(() => {
    if (!out) return '';
    const s = longest ? longest / Math.max(out.width, out.height) : 1;
    return `${Math.round(out.width * s)} × ${Math.round(out.height * s)}`;
  });
</script>

<svelte:window onkeydown={keys} />

<ToolShell {tool} note={pieces.length > 1 ? `${pieces.length} pictures` : piece.file.name}>
  <div class="cols">
    <div class="main">
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class={['stage', { painting, moving: !painting && cutOut && !plain }]} bind:this={stage} {@attach zoom.attach} onpointerdown={press}
        onpointermove={(e) => { const b = e.currentTarget.getBoundingClientRect(); pointer = { x: e.clientX - b.left, y: e.clientY - b.top }; }} onpointerleave={() => (pointer = null)}>
        {#if errors.has(piece.id)}<p role="alert">{errors.get(piece.id)}</p>
        {:else if work && out}
          <div class="sheet" style="left:{zoom.left}px;top:{zoom.top}px;width:{zoom.w}px;height:{zoom.h}px">
            {#if cutOut}{#key piece.id}<canvas class="result" {@attach result} data-testid="cutout" data-left={work.left}></canvas>{/key}{/if}
            {#if !cutOut || holding || wipe.current < 1}
              {#key work.view}<canvas class="over" style="left:{out.at.x * unit}px;top:{out.at.y * unit}px;width:{out.at.w * unit}px;height:{out.at.h * unit}px;clip-path:inset(0 0 0 {cutOut && !holding ? wipe.current * 100 : 0}%)" {@attach original}></canvas>{/key}
            {/if}
            {#if cutOut && wipe.current < 1 && !holding}<span class="line" style:left="{wipe.current * 100}%"></span>{/if}
            {#if !cutOut}<span class="scan"></span>{/if}
          </div>
          {#if pointer && painting}<span class={['ring', mode]} style="left:{pointer.x}px;top:{pointer.y}px;width:{size}px;height:{size}px"></span>{/if}
        {/if}
        {#if !cutOut && !errors.has(piece.id)}<p class="busy num" role="status">{#if step.id === piece.id || !works.size}{step.stage}{step.progress === null ? '…' : `, ${Math.round(step.progress * 100)}%`}{:else}Waiting for its turn…{/if}</p>
        {:else if work?.left}<p class="busy" role="status">Making the edges finer…</p>{/if}
      </div>
      <div class="tools">
        <Segments name="mode" label="What the pointer does" bind:value={mode} options={[['move', 'Move'], ['erase', 'Erase'], ['restore', 'Restore']]} />
        {#if painting}
          <label class="slide"><span class="sr">Brush size</span><i class="dotty small"></i><input type="range" min="8" max="160" bind:value={size} /><i class="dotty"></i></label>
        {:else if cutOut && !plain}
          <label class="slide"><span>Size</span><input type="range" min="0.2" max="2.5" step="0.01" value={work!.scale} oninput={(e) => change(piece.id, { scale: e.currentTarget.valueAsNumber })} aria-label="Size of the subject" /></label>
          {#if moved}<button class="btn small" onclick={() => change(piece.id, { x: 0, y: 0, scale: 1 })}>Reset</button>{/if}
        {/if}
        <div class="right">
          {#if work?.strokes.length || work?.undone.length}
            <button class="icon" aria-label="Undo" title="Undo" disabled={!work.strokes.length} onclick={undo}><Icon name="undo" /></button>
            <button class="icon" aria-label="Redo" title="Redo" disabled={!work.undone.length} onclick={redo}><Icon name="redo" /></button>
          {/if}
          <button class="icon" aria-label="Zoom out" title="Zoom out" disabled={zoom.z <= 1} onclick={() => zoom.to(zoom.z / 1.6)}><Icon name="minus" /></button>
          <button class="icon" aria-label="Zoom in" title="Zoom in" disabled={zoom.z >= 8} onclick={() => zoom.to(zoom.z * 1.6)}><Icon name="plus" /></button>
          <button class="icon" aria-label="Hold to see the original" title="Hold to see the original" disabled={!cutOut} onpointerdown={() => (holding = true)} onpointerup={() => (holding = false)} onpointerleave={() => (holding = false)}
            onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') holding = true; }} onkeyup={() => (holding = false)}><Icon name="eye" /></button>
        </div>
      </div>
      <Strip {pieces} bind:current note={(p) => (errors.has(p.id) ? 'Not opened' : works.get(p.id)?.subject ? 'Done' : '…')} />
    </div>
    <div class="side">
      {#if work && cutOut && work.sure < 0.5}<p class="muted">No clear subject was found in this picture. Choose Restore and paint over what you want to keep.</p>{/if}
      <div class="field"><span>Background</span>
        <div class="colors">
          {#each COLORS as [c, name] (c)}<button class={['dot', { on: back === c, none: c === 'none', blur: c === 'blur' }]} style:background-color={c.startsWith('#') ? c : ''} aria-label={name} aria-pressed={back === c} title={name} onclick={() => (back = c)}></button>{/each}
          <label class={['dot', 'more', { on: back.startsWith('#') && !COLORS.some(([c]) => c === back) }]} title="Any color"><input type="color" value={back.startsWith('#') ? back : '#8fd3c0'} oninput={(e) => (back = e.currentTarget.value)} aria-label="Any color" /></label>
          <button class={['dot', 'pic', { on: back === 'photo' }]} style:background-image={own ? `url(${own.url})` : ''} aria-label="Your own photo" title="Your own photo" onclick={() => { if (own && back !== 'photo') back = 'photo'; else picker!.click(); }}>{#if !own}<Icon name="plus" size={18} />{/if}</button>
          <input bind:this={picker} class="sr" type="file" accept="image/*,.heic,.avif" tabindex="-1" aria-hidden="true" data-testid="backdrop" onchange={(e) => { void backdrop(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
        </div>
      </div>
      <div class="field"><span>Effect</span>
        <Segments name="effect" label="Effect" bind:value={extra} options={[['none', 'None'], ['shadow', 'Shadow'], ['outline', 'Sticker']]} />
      </div>
      <div class="field"><span>Shape</span>
        <div class="shapes">
          {#each FRAMES as [f, name, short] (short)}<button class={{ on: frame === f }} aria-pressed={frame === f} aria-label={name} title={name} onclick={() => { frame = f; zoom.reset(); }}><i style:aspect-ratio={typeof f === 'number' ? f : f === 'tight' ? 0.7 : 1.35} class={{ dash: f === 'tight', tall: typeof f === 'number' ? f <= 1 : f === 'tight' }}></i>{short}</button>{/each}
        </div>
      </div>
      <div class="two">
        <label class="field"><span>Save as</span><select value={target} onchange={(e) => (format = e.currentTarget.value as typeof format)}><option value="png">PNG</option><option value="webp">WebP</option><option value="jpg" disabled={back === 'none'}>JPG</option></select></label>
        <label class="field"><span>Longest side</span><select bind:value={longest}><option value={0}>Full size</option><option value={2000}>2000 px</option><option value={1080}>1080 px</option><option value={512}>512 px</option></select></label>
      </div>
    </div>
  </div>
  <Finish {tool} {make} copy={cutOut ? async () => { await finished(); return (await one(piece, 'png')).blob; } : undefined} zip="cutouts" disabled={!good.length} label={good.length > 1 ? `Download ${good.length} pictures` : `Download ${target.toUpperCase()}`} aside={cutOut && good.length < 2 ? pixels : ''} />
</ToolShell>

<style>
  .stage { position: relative; display: grid; height: var(--stage); overflow: hidden; background: light-dark(#dfe5e2, #0b0d0c); border-radius: var(--r); user-select: none; -webkit-user-select: none; touch-action: pan-y; }
  .stage > p { place-self: center; padding: var(--s4); color: var(--muted); text-align: center; }
  .painting { cursor: none; touch-action: none; }
  .moving { cursor: move; touch-action: none; }
  .sheet { position: absolute; overflow: hidden; background: repeating-conic-gradient(#d3d9d6 0 25%, #fff 0 50%) 0 0 / 20px 20px; }
  canvas { position: absolute; }
  .result { inset: 0; width: 100%; height: 100%; }
  .over { pointer-events: none; }
  .line, .scan { position: absolute; top: 0; bottom: 0; width: 4px; margin-left: -2px; background: var(--go); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.3); }
  .scan { left: 0; animation: scan 1.3s ease-in-out infinite alternate; }
  .scan::before { content: ''; position: absolute; top: 0; bottom: 0; right: 4px; width: 5rem; background: linear-gradient(270deg, rgb(255 210 31 / 0.35), transparent); }
  @keyframes scan { from { left: 0; } to { left: 100%; } }
  .stage > .busy { position: absolute; left: 50%; bottom: var(--s3); translate: -50% 0; padding: 0.35rem 0.8rem; background: rgb(23 32 29 / 0.85); color: #fff; font-weight: 600; white-space: nowrap; pointer-events: none; }
  .ring { position: absolute; translate: -50% -50%; border: 2px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1.5px #17201d, inset 0 0 0 1px #17201d; pointer-events: none; }
  .ring.erase { background: rgb(179 38 30 / 0.2); } .ring.restore { background: rgb(29 107 53 / 0.25); }

  .colors { display: flex; flex-wrap: wrap; gap: var(--s2); }
  .dot { position: relative; display: grid; place-items: center; width: 2.5rem; height: 2.5rem; padding: 0; border: 1px solid var(--edge); border-radius: 50%; background-size: cover; background-position: 50%; cursor: pointer; }
  .dot.none { background: repeating-conic-gradient(#d3d9d6 0 25%, #fff 0 50%) 0 0 / 12px 12px; }
  .dot.blur { background: radial-gradient(circle at 35% 35%, #ffb38a, #7ec8b9 55%, #5a7fc4); }
  .dot.more { background: conic-gradient(#f66, #fd6, #6d8, #6cf, #a7f, #f66); }
  .dot.pic { border-radius: var(--r); }
  .dot.on { outline: 3px solid var(--ink); outline-offset: 2px; }
  .more input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
</style>
