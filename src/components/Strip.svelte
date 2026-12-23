<script lang="ts">
  /** The files of a tool in a row, when there is more than one. */
  import type { Piece } from '../lib/bench.svelte.ts';
  import { bench } from '../lib/bench.svelte.ts';
  import { shapePicture } from '../lib/pictures.ts';
  import Icon from './Icon.svelte';

  let { pieces, current = $bindable(), note }: { pieces: Piece[]; current: number; note: (p: Piece) => string } = $props();

  const small = (piece: Piece) => (canvas: HTMLCanvasElement) => {
    const stop = new AbortController();
    void (async () => {
      const blob = ['heic', 'tiff'].includes(piece.format) ? (await shapePicture(piece, { target: 'jpg', quality: 80, longest: 200 }, stop.signal)).blob : piece.file;
      const image = await createImageBitmap(blob, { resizeWidth: 200, resizeQuality: 'medium' });
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d')!.drawImage(image, 0, 0);
      image.close();
    })().catch(() => {});
    return () => stop.abort();
  };
</script>

{#if pieces.length > 1}
  <ul class="strip">
    {#each pieces as p (p.id)}
      <li class={{ on: p.id === current }}>
        <button class="open" aria-pressed={p.id === current} onclick={() => (current = p.id)} title={p.file.name}>
          <canvas width="4" height="3" {@attach small(p)}></canvas>
          <span class="name">{p.file.name}</span><span class="num">{note(p)}</span>
        </button>
        <button class="x" aria-label="Remove {p.file.name}" onclick={() => { if (p.id === current) current = pieces.find((x) => x !== p)!.id; bench.remove(p); }}><Icon name="close" size={16} /></button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  ul { display: flex; gap: var(--s2); overflow-x: auto; padding: 3px 3px var(--s2); scrollbar-width: thin; }
  li { position: relative; flex: 0 0 8.5rem; }
  .open { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.15rem; width: 100%; padding: var(--s2); border: 1px solid var(--line); border-radius: var(--r); background: none; text-align: left; cursor: pointer; }
  .open:hover { background: var(--well); }
  .on .open { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
  canvas { width: 100%; height: 5rem; object-fit: contain; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.9rem; }
  .num { color: var(--muted); font-size: 0.85rem; min-height: 1.3em; }
  .x { position: absolute; top: 0.3rem; right: 0.3rem; display: grid; place-items: center; width: 2rem; height: 2rem; padding: 0; border: 1px solid var(--edge); border-radius: 50%; background: var(--card); cursor: pointer; }
  .x:hover { background: var(--ink); color: var(--on-ink); }
  @media (hover: hover) { li:not(:hover, :focus-within) .x { opacity: 0; } }
</style>
