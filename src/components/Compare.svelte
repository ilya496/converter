<script lang="ts">
  /** Two versions of one picture on top of each other, with a line to pull across. */
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let { before, after, width, height, busy = false, left = 'Before', right = 'After', checks = false, extra, live = null, progress = null }: {
    before: string; after: string | null; width: number; height: number; busy?: boolean; left?: string; right?: string; checks?: boolean; extra?: Snippet;
    /** A new version that is still being painted. */ live?: HTMLCanvasElement | null;
    /** How far the work is, from 0 to 1. */ progress?: number | null;
  } = $props();

  let x = $state(0.5);
  let W = $state(0), H = $state(0);
  let zoom = $state(0);
  let pan = $state({ x: 0, y: 0 });

  const fit = $derived(Math.min(W / width, H / height, 1) || 0);
  const dense = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
  /** Steps: whole picture, one picture pixel for each screen pixel, twice that. */
  const scale = $derived(zoom === 0 ? fit : Math.max(fit, zoom / dense));
  const w = $derived(width * scale), h = $derived(height * scale);
  const slack = $derived({ x: Math.max(0, (w - W) / 2), y: Math.max(0, (h - H) / 2) });
  const at = $derived({ x: (W - w) / 2 + Math.max(-slack.x, Math.min(slack.x, pan.x)), y: (H - h) / 2 + Math.max(-slack.y, Math.min(slack.y, pan.y)) });
  const box = $derived(`left:${at.x}px;top:${at.y}px;width:${w}px;height:${h}px`);
  /** The line stays on the picture. */
  const lo = $derived(Math.max(0, at.x) / W || 0), hi = $derived(Math.min(W, at.x + w) / W || 1);
  const line = $derived(lo + (hi - lo) * x);

  let stage: HTMLElement;
  /** Shows the spot under the pointer up close, and the whole picture again the next time. */
  function closer(e: MouseEvent) {
    if (zoom > 0) return void (zoom = 0);
    const r = stage.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, fx = (px - at.x) / w, fy = (py - at.y) / h;
    zoom = scale * dense < 0.8 ? 1 : 2;
    pan = { x: px - fx * w - (W - w) / 2, y: py - fy * h - (H - h) / 2 };
  }
  function grab(e: PointerEvent, handle: boolean) {
    if (e.button) return;
    const panning = zoom > 0 && !handle;
    const from = { x: e.clientX - pan.x, y: e.clientY - pan.y };
    const r = stage.getBoundingClientRect();
    const go = (ev: PointerEvent) => {
      if (panning) pan = { x: Math.max(-slack.x, Math.min(slack.x, ev.clientX - from.x)), y: Math.max(-slack.y, Math.min(slack.y, ev.clientY - from.y)) };
      else x = Math.max(0, Math.min(1, ((ev.clientX - r.left) / r.width - lo) / (hi - lo)));
    };
    const end = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); };
    addEventListener('pointermove', go);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    if (!panning) go(e);
    e.stopPropagation();
  }
</script>

<!-- The slider inside is the accessible control. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class={['stage', { zoomed: zoom > 0, busy }]} bind:this={stage} bind:clientWidth={W} bind:clientHeight={H} onpointerdown={(e) => grab(e, false)} ondblclick={closer}>
  <img src={before} alt="Before" style={box} draggable="false" />
  {#if after || live}
    <div class="after" style:clip-path={after ? `inset(0 0 0 ${line * 100}%)` : null}>
      {#if after}
        <div class={{ checks }} style={box}></div>
        <img src={after} alt="After" style={box} draggable="false" />
      {/if}
      {#if live}{const canvas = $derived(live)}<div class="live" style={box} {@attach (el) => el.replaceChildren(canvas)}></div>{/if}
    </div>
  {/if}
  {#if after}
    <div class="line" style:left="{line * 100}%" onpointerdown={(e) => grab(e, true)}>
      <span><Icon name="arrow" size={16} /><Icon name="arrow" size={16} /></span>
      <input type="range" min="0" max="1" step="0.02" bind:value={x} aria-label="Compare before and after" />
    </div>
    <span class="tag left">{left}</span><span class="tag right">{right}</span>
  {/if}
  <div class="zoom" onpointerdown={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()}>
    {@render extra?.()}
    {#each [[0, 'Fit'], [1, '100%'], [2, '200%']] as const as [z, text] (z)}
      <button class={{ on: zoom === z }} aria-pressed={zoom === z} onclick={() => { zoom = z; pan = { x: 0, y: 0 }; }}>{text}</button>
    {/each}
  </div>
  {#if busy}<div class={['work', { steady: progress !== null }]} style:--part={progress ?? 0} role="status"><span class="sr">Working</span></div>{/if}
</div>

<style>
  .stage { position: relative; height: var(--stage, 24rem); overflow: hidden; background: light-dark(#dfe5e2, #0b0d0c); border-radius: var(--r); cursor: ew-resize; touch-action: pan-y; user-select: none; }
  .zoomed { cursor: grab; touch-action: none; }
  .zoomed:active { cursor: grabbing; }
  img, .checks { position: absolute; max-width: none; }
  .after { position: absolute; inset: 0; }
  .checks { background: repeating-conic-gradient(#d3d9d6 0 25%, #fff 0 50%) 0 0 / 18px 18px; }
  .after > div:not(.checks, .live) { position: absolute; background: light-dark(#dfe5e2, #0b0d0c); }
  .live { position: absolute; }
  .live :global(canvas) { display: block; width: 100%; height: 100%; }
  .line { position: absolute; top: 0; bottom: 0; width: 2.75rem; margin-left: -1.375rem; cursor: ew-resize; touch-action: none; }
  .line::before { content: ''; position: absolute; top: 0; bottom: 0; left: 50%; width: 3px; margin-left: -1.5px; background: var(--go); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35); }
  .line span { position: absolute; top: 50%; left: 50%; translate: -50% -50%; display: flex; padding: 0.7rem 0.35rem; background: var(--go); color: var(--on-go); border-radius: var(--r); box-shadow: 0 1px 6px rgb(0 0 0 / 0.35); }
  .line span :global(svg:first-child) { rotate: 180deg; }
  .line input { position: absolute; inset: 0; opacity: 0; pointer-events: none; }
  .line:has(input:focus-visible) span { outline: 3px solid light-dark(#1f5dc0, #8fb9ff); outline-offset: 2px; }
  .tag { position: absolute; bottom: var(--s3); padding: 0.25rem 0.6rem; background: rgb(23 32 29 / 0.82); color: #fff; font-size: 0.9rem; font-weight: 600; pointer-events: none; font-variant-numeric: tabular-nums; }
  .left { left: var(--s3); } .right { right: var(--s3); }
  .zoom { position: absolute; top: var(--s3); right: var(--s3); display: flex; background: var(--card); border: 1px solid var(--edge); border-radius: var(--r); overflow: hidden; cursor: default; }
  .zoom button { min-width: 2.75rem; min-height: 2.25rem; padding: 0 0.6rem; border: 0; background: none; font-size: 0.9rem; font-weight: 600; cursor: pointer; }
  .zoom button:hover { background: var(--well); }
  .zoom .on { background: var(--ink); color: var(--on-ink); }
  .work { position: absolute; left: 0; right: 0; top: 0; height: 4px; overflow: hidden; background: rgb(23 32 29 / 0.25); }
  .work::before { content: ''; position: absolute; inset: 0 60% 0 0; background: var(--go); animation: run 0.9s ease-in-out infinite alternate; }
  .steady::before { inset: 0; transform-origin: 0 0; transform: scaleX(var(--part)); animation: none; transition: transform 0.3s linear; }
  @keyframes run { to { transform: translateX(150%); } }
</style>
