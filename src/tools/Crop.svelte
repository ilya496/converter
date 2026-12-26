<script lang="ts">
  /** Cropping and resizing are one editor. The two pages only put different things first. */
  import { untrack } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';
  import CropFrame from '../components/CropFrame.svelte';
  import Finish from '../components/Finish.svelte';
  import Icon from '../components/Icon.svelte';
  import Segments from '../components/Segments.svelte';
  import Strip from '../components/Strip.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import { bench, type Piece, type ToolProps } from '../lib/bench.svelte.ts';
  import { areaOf, frameOf, mirrored, quarter, savedSize, settle, shapeOf, turned, untouched, WHOLE, type Cut, type Frame, type Plan } from '../lib/crop.ts';
  import { Cropper } from '../lib/cropper.svelte.ts';
  import { fileSize } from '../lib/format-text.ts';
  import { FORMATS } from '../lib/formats.ts';
  import { emptyEdges, naturalTarget, shapePicture, show, type Shown } from '../lib/pictures.ts';
  import { track } from '../lib/track.ts';
  import type { OutFile } from '../lib/types.ts';
  import { Zoom } from '../lib/zoom.svelte.ts';

  let { tool, pieces }: ToolProps = $props();
  const crops = untrack(() => tool.slug === 'crop-image');

  type Name = 'free' | 'photo' | 'round' | '1:1' | '4:5' | '3:4' | '2:3' | '9:16' | '16:9' | '';
  const SHAPES: [Name, string, number][] = [['free', 'Any shape', 1.35], ['photo', 'Same shape as the picture', 1.35], ['round', 'Circle', 1], ['1:1', 'Square', 1], ['4:5', '4 to 5', 4 / 5], ['2:3', '2 to 3', 2 / 3], ['3:4', '3 to 4', 3 / 4], ['9:16', '9 to 16', 9 / 16], ['16:9', '16 to 9', 16 / 9]];
  const READY: [string, [string, number, number][]][] = [
    ['Posts and stories', [['Instagram post', 1080, 1350], ['Square post', 1080, 1080], ['Story, reel or TikTok', 1080, 1920], ['Post on X', 1600, 900], ['Pinterest pin', 1000, 1500], ['Link preview', 1200, 630]]],
    ['Covers and profiles', [['Profile picture', 400, 400], ['YouTube cover', 1280, 720], ['YouTube banner', 2560, 1440], ['LinkedIn banner', 1584, 396], ['Facebook cover', 1640, 624], ['X header', 1500, 500]]],
    ['Screens', [['Full HD', 1920, 1080], ['4K', 3840, 2160], ['Phone wallpaper', 1290, 2796]]],
    ['Paper, 300 dots per inch', [['A4', 2480, 3508], ['Letter', 2550, 3300], ['Photo 10 × 15 cm', 1181, 1772], ['Passport photo 35 × 45 mm', 413, 531], ['Passport photo 2 × 2 in', 600, 600]]],
  ];

  let current = $state(untrack(() => pieces[0].id));
  let shape = $state<Name>('free');
  /** 4:5 lying on its side is 5:4. */
  let lying = $state(false);
  let size = $state<{ wide: number | null; high: number | null; percent: number }>({ wide: null, high: null, percent: 100 });
  let linked = $state(true);
  let fit = $state<Plan['fit']>('crop');
  let back = $state('#ffffff');
  let format = $state<'same' | 'jpg' | 'png' | 'webp'>('same');
  const cuts = new SvelteMap<number, Cut>();
  const originals = new SvelteMap<number, Shown | null>();
  const stop = new AbortController();

  const piece = $derived(pieces.find((p) => p.id === current) ?? pieces[0]);
  const shown = $derived(originals.get(piece.id));
  const cut = $derived(cuts.get(piece.id) ?? WHOLE);
  const round = $derived(shape === 'round');
  const plan = $derived.by((): Plan => {
    const n = SHAPES.find((s) => s[0] === shape)?.[2] ?? 1;
    return { ...size, fit: linked ? 'crop' : fit, ratio: shape === 'free' || shape === '' ? null : shape === 'photo' ? 'photo' : lying ? 1 / n : n };
  });
  const photo = $derived(shown ? { w: shown.width, h: shown.height } : { w: 1, h: 1 });
  const pic = $derived(turned(cut, photo));
  const ratio = $derived(shapeOf(plan, pic));
  const frame = $derived(frameOf(cut, photo, ratio));
  const out = $derived(savedSize(frame, plan));
  const targetOf = (p: Piece) => (format !== 'same' ? format : round && naturalTarget(p.format) === 'jpg' ? 'png' : naturalTarget(p.format));
  const changed = $derived(!untouched(cut) || shape !== 'free' || !linked || size.wide !== null || size.high !== null || size.percent !== 100);
  const larger = $derived(out.w > frame.w * 1.02 || out.h > frame.h * 1.02);

  $effect(() => {
    const p = piece;
    if (originals.has(p.id)) return;
    show(p, stop.signal).then((s) => originals.set(p.id, s), () => originals.set(p.id, null));
  });

  // ---------- changes ----------

  let past = $state<{ id: number; cut: Cut }[]>([]);
  function set(next: Cut, remember = true) {
    if (remember) past.push({ id: piece.id, cut });
    cuts.set(piece.id, next);
    bench.unsaved = true;
  }
  const put = (f: Frame, remember = false) => set({ ...cut, area: areaOf(f, pic) }, remember);
  function undo() { const last = past.pop(); if (last) { cuts.set(last.id, last.cut); current = last.id; } }
  function choose(name: Name) {
    // The frame stays where it is and can be pulled freely from there.
    if (name === 'free') for (const p of pieces) { const s = originals.get(p.id), c = cuts.get(p.id) ?? WHOLE; if (s) { const o = { w: s.width, h: s.height }, t = turned(c, o); cuts.set(p.id, { ...c, area: areaOf(frameOf(c, o, shapeOf(plan, t)), t) }); } }
    lying = name === shape && !lying && name.includes(':') && name !== '1:1';
    shape = name;
    if (!linked) { linked = true; size = { ...size, high: null }; }
    bench.unsaved = true;
  }
  function ready(value: string) {
    const [w, h] = value.split('x').map(Number);
    size = { wide: w, high: h, percent: 100 };
    linked = false;
    shape = '';
    if (fit === 'stretch') fit = 'crop';
    bench.unsaved = true;
  }
  const clean = (n: number) => (n > 0 ? Math.min(16384, Math.round(n)) : null);
  function type(side: 'wide' | 'high', value: number) {
    const n = clean(value);
    size = linked ? { wide: null, high: null, percent: 100, [side]: n } : { ...size, [side]: n };
    bench.unsaved = true;
  }
  function link() {
    if (linked) size = { wide: out.w, high: out.h, percent: 100 };
    else size = { ...size, high: null };
    linked = !linked;
  }
  function reset() { past.push({ id: piece.id, cut }); cuts.delete(piece.id); shape = 'free'; lying = false; linked = true; size = { wide: null, high: null, percent: 100 }; zoom.reset(); }
  function everywhere() { for (const p of pieces) cuts.set(p.id, { ...cut, area: { ...cut.area } }); bench.unsaved = true; bench.announcement = 'All pictures use this area now.'; }
  let edges = $state('');
  async function trim() {
    const found = shown && (await emptyEdges(shown));
    edges = found ? '' : 'This picture has no empty edges.';
    if (found) { set({ ...WHOLE, area: areaOf(found, photo) }); shape = 'free'; }
  }

  /** The exact place, counted from the upper left corner as in other programs. */
  const exact = $derived({ x: Math.round(frame.x - frame.w / 2 + pic.w / 2), y: Math.round(frame.y - frame.h / 2 + pic.h / 2), w: Math.round(frame.w), h: Math.round(frame.h) });
  function place(side: 'x' | 'y' | 'w' | 'h', value: number) {
    if (!(value >= 0) || ((side === 'w' || side === 'h') && value < 1)) return;
    const e = { ...exact, [side]: Math.round(value) };
    if (ratio && side === 'w') e.h = e.w / ratio;
    if (ratio && side === 'h') e.w = e.h * ratio;
    put(settle({ x: e.x + e.w / 2 - pic.w / 2, y: e.y + e.h / 2 - pic.h / 2, w: e.w, h: e.h }, pic, cut.angle), true);
  }

  // ---------- the stage ----------

  const zoom = new Zoom(() => { const f = Math.min((zoom.W - 44) / pic.w, (zoom.H - 44) / pic.h, 6); return { w: pic.w * f, h: pic.h * f }; });
  /** Screen pixels for each pixel of the picture, and where its middle is. */
  const unit = $derived(zoom.w / pic.w || 1);
  const mid = $derived({ x: zoom.left + zoom.w / 2, y: zoom.top + zoom.h / 2 });
  let stage = $state<HTMLElement>();
  /** True while something is being dragged. */
  let sliding = $state(false);
  const cropper = new Cropper(() => ({ frame, pic, angle: cut.angle, ratio, unit, mid }), {
    put: (f) => put(f),
    done: (before) => past.push({ id: piece.id, cut: { ...cut, area: areaOf(before, pic) } }),
    pan: (dx, dy) => zoom.pan(dx, dy),
  });
  const busy = $derived(cropper.busy || sliding);
  function press(e: PointerEvent) {
    if (e.button || !shown) return;
    zoom.pinching = cropper.press(e, stage!);
  }
  function shortcuts(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target as Element).closest?.('input[type=number]')) { e.preventDefault(); undo(); }
  }

  // ---------- the file is made while the visitor looks at the preview ----------

  interface Result { key: string; blob: Blob; url: string; width: number; height: number; error?: string }
  const results = new SvelteMap<number, Result>();
  const jobOf = (p: Piece) => ({ target: targetOf(p), quality: targetOf(p) === 'png' ? 100 : 92, cut: $state.snapshot(cuts.get(p.id) ?? WHOLE), plan: $state.snapshot(plan), round, back: round && plan.fit !== 'border' ? (targetOf(p) === 'jpg' ? '#ffffff' : 'none') : back });
  const keyOf = (p: Piece) => JSON.stringify(jobOf(p));
  const result = $derived(results.get(piece.id));
  const fresh = $derived(result?.key === keyOf(piece));
  const running = new Map<number, Promise<Result>>();
  async function render(p: Piece): Promise<Result> {
    await running.get(p.id);
    const key = keyOf(p), done = results.get(p.id);
    if (done?.key === key) return done;
    const work = (async (): Promise<Result> => {
      let r: Result;
      try {
        const { blob, info } = await shapePicture(p, jobOf(p), stop.signal);
        r = { key, blob, url: URL.createObjectURL(blob), width: info.width, height: info.height };
      } catch (e) { r = { key, blob: p.file, url: '', width: 0, height: 0, error: (e as Error).message }; }
      if (done?.url) setTimeout(() => URL.revokeObjectURL(done.url), 400);
      results.set(p.id, r);
      return r;
    })();
    running.set(p.id, work);
    await work;
    running.delete(p.id);
    return work;
  }
  let soon: ReturnType<typeof setTimeout>;
  $effect(() => {
    if (busy || !shown || fresh) return;
    const p = piece;
    soon = setTimeout(() => void render(p).then(() => { if (!stop.signal.aborted && p === piece && !fresh) return render(p); }), 160);
    return () => clearTimeout(soon);
  });
  $effect(() => () => { stop.abort(); for (const s of originals.values()) if (s) URL.revokeObjectURL(s.url); for (const r of results.values()) if (r.url) URL.revokeObjectURL(r.url); });

  let done = $state(0);
  async function make(): Promise<OutFile[]> {
    done = 0;
    const list = pieces.map((p, i) => ({ p, i })), files: OutFile[] = [];
    const next = async (): Promise<void> => {
      const job = list.shift();
      if (!job) return;
      const r = await render(job.p);
      if (!r.error) files[job.i] = { name: `${job.p.base}-${r.width}x${r.height}.${targetOf(job.p)}`, blob: r.blob };
      else if (pieces.length < 2) throw Object.assign(new Error(r.error), { name: 'ConvertError' });
      track('convert', { conversion: `${tool.slug}-${job.p.format}`, result: r.error ? 'failed' : 'done' });
      done++;
      return next();
    };
    await Promise.all([next(), next(), next()]);
    return files.filter(Boolean);
  }
  const copy = async () => (await shapePicture(piece, { ...jobOf(piece), target: 'png', quality: 100 }, stop.signal)).blob;
  const note = (p: Piece) => {
    const s = originals.get(p.id);
    if (!s) return s === null ? 'Not opened' : FORMATS[p.format].label;
    const o = { w: s.width, h: s.height }, c = cuts.get(p.id) ?? WHOLE, z = savedSize(frameOf(c, o, shapeOf(plan, turned(c, o))), plan);
    return `${z.w} × ${z.h}`;
  };
</script>

<svelte:window onkeydown={shortcuts} />

{#snippet sizes()}
  <div class="group">
    <div class="wh">
      <label class="field"><span>Width</span><input type="number" min="1" max="16384" disabled={!shown} value={shown ? out.w : ''} oninput={(e) => type('wide', e.currentTarget.valueAsNumber)} data-testid="width" /></label>
      <button class={['link', { on: linked }]} aria-pressed={linked} aria-label="Keep the shape" title="Keep the shape" onclick={link}><Icon name="lock" size={18} /></button>
      <label class="field"><span>Height</span><input type="number" min="1" max="16384" disabled={!shown} value={shown ? out.h : ''} oninput={(e) => type('high', e.currentTarget.valueAsNumber)} data-testid="height" /></label>
    </div>
    {#if !crops}<div class="chips percent">{#each [25, 50, 75, 100, 200] as p (p)}<button class={{ on: linked && size.wide === null && size.high === null && size.percent === p }} onclick={() => { linked = true; size = { wide: null, high: null, percent: p }; bench.unsaved = true; }}>{p}%</button>{/each}</div>{/if}
    <select aria-label="Ready-made sizes" value={linked ? '' : `${size.wide}x${size.high}`} onchange={(e) => { if (e.currentTarget.value) ready(e.currentTarget.value); }} data-testid="ready">
      <option value="">Ready-made sizes…</option>
      {#each READY as [group, list] (group)}<optgroup label={group}>{#each list as [name, w, h] (name)}<option value="{w}x{h}">{name}, {w} × {h}</option>{/each}</optgroup>{/each}
    </select>
    {#if !linked}
      <Segments name="fit" label="If the shape is different" bind:value={fit} options={[['crop', 'Crop'], ['border', 'Borders'], ['stretch', 'Stretch']]} />
      {#if fit === 'border'}
        <div class="colors"><span>Border</span>{#each [['blur', 'Blurred picture'], ['#ffffff', 'White'], ['#000000', 'Black'], ['none', 'Transparent']] as [c, name] (c)}<button class={['dot', c, { on: back === c }]} style:background-color={c.startsWith('#') ? c : ''} aria-label={name} aria-pressed={back === c} title={name} onclick={() => (back = c)}></button>{/each}<label class="dot more" title="Any color"><input type="color" value={back.startsWith('#') ? back : '#ffd21f'} oninput={(e) => (back = e.currentTarget.value)} aria-label="Any color" /></label></div>
      {/if}
    {/if}
  </div>
{/snippet}
{#snippet shapes()}
  <div class="field"><span>{crops ? 'Shape' : 'Crop to a shape'}</span>
    <div class="shapes">
      {#each SHAPES as [name, title, n] (name)}
        {const on = $derived(shape === name)}{const flat = $derived(on && lying)}
        <button class={{ on }} aria-pressed={on} aria-label={title} title={on && name.includes(':') && name !== '1:1' ? 'Press again to turn it' : title} onclick={() => choose(name)} data-testid="shape-{name}"><i style:aspect-ratio={flat ? 1 / n : n} class={{ tall: flat ? n >= 1 : n <= 1, dash: name === 'free', circle: name === 'round' }}></i>{name === 'free' ? 'Free' : name === 'photo' ? 'Photo' : name === 'round' ? 'Circle' : flat ? name.split(':').reverse().join(':') : name}</button>
      {/each}
      {#if crops}<button onclick={trim} disabled={!shown} title="Trim empty edges" aria-label="Trim empty edges"><i class="edges"></i>Trim</button>{/if}
    </div>
    {#if edges}<p class="muted small" role="status">{edges}</p>{/if}
  </div>
{/snippet}

<ToolShell {tool} note={pieces.length > 1 ? `${pieces.length} pictures` : piece.file.name}>
  <div class="cols">
    <div class="main">
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div class="stage" bind:this={stage} {@attach zoom.attach} style:cursor={shown ? cropper.cursor : ''} onpointerdown={press} onpointermove={(e) => cropper.hover(e, stage!)} onkeydown={(e) => { if (shown) cropper.keys(e); }} tabindex="0" role="group" data-testid="stage"
        aria-label="Picture. Arrow keys move the area, with Shift in larger steps. With Ctrl they change its size.">
        {#if shown}
          <img src={shown.url} alt="" draggable="false" style="left:{mid.x - (photo.w * unit) / 2}px;top:{mid.y - (photo.h * unit) / 2}px;width:{photo.w * unit}px;height:{photo.h * unit}px;transform:rotate({cut.angle + cut.turn * 90}deg) scaleX({cut.flip ? -1 : 1})" />
          <CropFrame box={cropper.box} {round} {busy} label="{out.w} × {out.h}" />
          {#if crops && !cropper.touched && !changed}<p class="hint">Pull a corner, or drag across the part you want</p>{/if}
        {:else if shown === null}<p>This picture could not be opened. It may be damaged.</p>
        {:else}<p>Opening the picture…</p>{/if}
      </div>
      <div class="tools">
        <div class="turns">
          <button class="icon" aria-label="Turn left" title="Turn left" disabled={!shown} onclick={() => set(quarter(cut, -1))}><Icon name="turnback" /></button>
          <button class="icon" aria-label="Turn right" title="Turn right" disabled={!shown} onclick={() => set(quarter(cut, 1))}><Icon name="turn" /></button>
          <button class="icon" aria-label="Mirror left and right" title="Mirror left and right" disabled={!shown} onclick={() => set(mirrored(cut, 'x'))}><Icon name="flipx" /></button>
          <button class="icon" aria-label="Mirror top and bottom" title="Mirror top and bottom" disabled={!shown} onclick={() => set(mirrored(cut, 'y'))}><Icon name="flipy" /></button>
        </div>
        <label class="slide straight"><span>Straighten</span><input type="range" min="-45" max="45" step="0.5" value={cut.angle} disabled={!shown} oninput={(e) => { sliding = true; const a = e.currentTarget.valueAsNumber; set({ ...cut, angle: Math.abs(a) < 0.8 ? 0 : a }, false); }} onpointerdown={() => past.push({ id: piece.id, cut })} onchange={() => (sliding = false)} aria-label="Straighten" /><span class="num deg">{cut.angle}°</span></label>
        <div class="right">
          {#if past.length}<button class="icon" aria-label="Undo" title="Undo" onclick={undo}><Icon name="undo" /></button>{/if}
          <button class="icon" aria-label="Zoom out" title="Zoom out" disabled={zoom.z <= 1} onclick={() => zoom.to(zoom.z / 1.6)}><Icon name="minus" /></button>
          <button class="icon" aria-label="Zoom in" title="Zoom in" disabled={zoom.z >= 8} onclick={() => zoom.to(zoom.z * 1.6)}><Icon name="plus" /></button>
        </div>
      </div>
      <Strip {pieces} bind:current {note} />
    </div>
    <div class="side">
      <div class={['result', { old: !fresh || busy }]}>
        <span class="thumb">{#if result?.url}<img src={result.url} alt="Result" />{/if}</span>
        {#if result?.error && fresh}<p class="bad" role="alert">{result.error}</p>
        {:else if result?.url}<p class="num"><b>{result.width} × {result.height}</b><br /><span class="muted">{fileSize(result.blob.size)}{changed ? `, was ${fileSize(piece.file.size)}` : ''}</span><br />{#if changed}<button class="again" onclick={reset}>Reset</button>{/if}</p>{/if}
      </div>
      {#if crops}{@render shapes()}{@render sizes()}{:else}{@render sizes()}{@render shapes()}{/if}
      {#if crops}
      <details>
        <summary>Exact area</summary>
        <div class="exact">{#each [['x', 'From left'], ['y', 'From top'], ['w', 'Width'], ['h', 'Height']] as const as [side, name] (side)}<label class="field"><span>{name}</span><input type="number" min="0" disabled={!shown} value={shown ? exact[side] : ''} onchange={(e) => place(side, e.currentTarget.valueAsNumber)} data-testid="exact-{side}" /></label>{/each}</div>
      </details>
      {/if}
      <label class="field"><span>Save as</span><select bind:value={format}><option value="same">{pieces.length > 1 ? 'Same format' : FORMATS[targetOf(piece)].label + (targetOf(piece) === piece.format ? ', as before' : '')}</option><option value="jpg">JPG</option><option value="webp">WebP</option><option value="png">PNG</option></select></label>
      {#if pieces.length > 1 && !untouched(cut)}<button class="btn" onclick={everywhere}>Use this area for all pictures</button>{/if}
      {#if larger}<p class="muted small">Larger than the original, so it can look soft. The <a href="/image-upscaler">Image upscaler</a> draws new detail instead.</p>{/if}
    </div>
  </div>
  <Finish {tool} {make} copy={shown ? copy : undefined} zip={crops ? 'cropped pictures' : 'resized pictures'} disabled={!shown} label={pieces.length > 1 ? `Download ${pieces.length} pictures` : 'Download'} aside={done && done < pieces.length ? `${done} of ${pieces.length} ready` : pieces.length < 2 && shown ? `${out.w} × ${out.h}${result && fresh && !result.error ? `, ${fileSize(result.blob.size)}` : ''}` : ''} />
</ToolShell>

<style>
  .stage { position: relative; display: grid; place-items: center; height: var(--stage); overflow: hidden; background: light-dark(#dfe5e2, #0b0d0c); border-radius: var(--r); user-select: none; -webkit-user-select: none; touch-action: none; }
  .stage > p { color: var(--muted); }
  .stage > img { position: absolute; max-width: none; pointer-events: none; }
  .stage > .hint { position: absolute; top: 50%; left: 50%; translate: -50% -50%; width: max-content; max-width: 88%; padding: 0.5rem 0.9rem; background: rgb(23 32 29 / 0.85); color: #fff; font-weight: 600; text-align: center; pointer-events: none; }

  .turns { display: flex; }
  .straight { max-width: 20rem !important; }
  .deg { min-width: 3.4ch; text-align: right; font-weight: 400; }
  .group { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s3); }
  .wh { display: grid; grid-template-columns: 1fr 2.75rem 1fr; align-items: end; gap: var(--s2); }
  .link { display: grid; place-items: center; height: 2.75rem; padding: 0; border: 1px solid var(--edge); border-radius: var(--r); background: none; color: var(--muted); cursor: pointer; }
  .link.on { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
  .group .percent { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--s1); }
  .group .percent button { padding: 0; font-size: 0.9rem; }
  .small { font-size: 0.9rem; }
  .circle { border-radius: 50%; }
  .edges { height: 1.1rem; outline: 2px dotted currentColor; outline-offset: 2px; scale: 0.72; }
  .colors { display: flex; align-items: center; gap: var(--s2); }
  .colors > span { margin-right: auto; font-size: 0.95rem; font-weight: 600; }
  .dot { position: relative; width: 2.25rem; height: 2.25rem; padding: 0; border: 1px solid var(--edge); border-radius: 50%; cursor: pointer; }
  .dot.none { background: repeating-conic-gradient(#d3d9d6 0 25%, #fff 0 50%) 0 0 / 10px 10px; }
  .dot.blur { background: radial-gradient(circle at 35% 35%, #ffb38a, #7ec8b9 55%, #5a7fc4); }
  .dot.more { background: conic-gradient(#f66, #fd6, #6d8, #6cf, #a7f, #f66); }
  .dot.on { outline: 3px solid var(--ink); outline-offset: 2px; }
  .more input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
  summary { min-height: 2.25rem; padding-block: 0.3rem; font-weight: 600; font-size: 0.95rem; cursor: pointer; }
  .exact { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2) var(--s3); }
  .result { display: flex; align-items: center; min-height: 5.5rem; gap: var(--s3); transition: opacity 0.2s; }
  .old { opacity: 0.45; }
  .thumb { display: grid; place-items: center; flex: none; width: 5.5rem; height: 5.5rem; background: repeating-conic-gradient(light-dark(#e3e8e5, #2c3330) 0 25%, light-dark(#fff, #1a1e1c) 0 50%) 0 0 / 14px 14px; }
  .thumb img { max-width: 100%; max-height: 5.5rem; box-shadow: 0 0 0 1px var(--line); }
  .bad { color: var(--bad); }
  .again { min-height: 1.75rem; padding: 0; border: 0; background: none; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
  @media (max-width: 40rem) { .straight { flex: 1 1 100%; max-width: none !important; order: 3; } }
</style>
