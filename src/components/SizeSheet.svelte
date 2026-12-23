<script lang="ts">
  /** Two sheets, one inside the other. Their areas stand for the size of the file before and after. */
  import { cubicOut } from 'svelte/easing';
  import { Tween } from 'svelte/motion';
  import { fileSize } from '../lib/format-text.ts';

  let { before, after, limit = 0 }: { before: number; after: number | null; limit?: number } = $props();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const size = Tween.of(() => after ?? before, { duration: still ? 0 : 420, easing: cubicOut });
  const side = $derived(Math.sqrt(Math.min(1, size.current / before)));
  const less = $derived(after === null ? 0 : Math.round((1 - after / before) * 100));
</script>

<div class="sizes">
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <path class="was" d="M1 1h78l20 20v78H1z" />
    <g style:transform="scale({side})"><path class="now" d="M0 0h80l20 20v80H0z" /><path class="fold" d="M80 0l20 20H80z" /></g>
    {#if limit && limit < before}{const s = $derived(Math.sqrt(limit / before) * 100)}<path class="limit" d="M0 {100 - s}h{s}v{s}" />{/if}
  </svg>
  <div class="num">
    <p class="big" data-testid="size">{fileSize(Math.round(size.current))}</p>
    <p class="muted">{#if after === null}working…{:else if less >= 1}{less}% smaller{:else}no smaller{/if}</p>
    <p class="muted">was {fileSize(before)}</p>
  </div>
</div>

<style>
  .sizes { display: flex; align-items: center; gap: var(--s4); }
  svg { flex: none; width: 6.5rem; height: 6.5rem; overflow: visible; }
  g { transform-origin: 0 100px; transform-box: view-box; }
  .was { fill: none; stroke: var(--edge); stroke-width: 1.4; stroke-dasharray: 4 3; }
  .now { fill: var(--hue); } .fold { fill: #fff; opacity: 0.45; }
  .limit { fill: none; stroke: var(--go); stroke-width: 3; }
  .big { font-size: 1.75rem; font-weight: 780; letter-spacing: -0.02em; line-height: 1.1; }
  .muted { color: var(--muted); }
</style>
