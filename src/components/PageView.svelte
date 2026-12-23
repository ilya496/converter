<script lang="ts">
  /** One page, as large as the window allows. */
  import type { PDFDocumentProxy } from 'pdfjs-dist';
  import { drawPage } from '../lib/pdfview.ts';
  import Icon from './Icon.svelte';

  let { pdf, index, turn, title, go, close, onturn }: { pdf?: PDFDocumentProxy; index: number; turn: number; title: string; go: (by: number) => void; close: () => void; onturn?: () => void } = $props();
  let W = $state(0), H = $state(0);
  let shape = $state({ w: 0, h: 0 });
  // The page that was drawn last stays until the next one is ready.
  const box = $derived.by(() => {
    if (!shape.w) return Math.min(W, H);
    const [w, h] = turn % 180 ? [shape.h, shape.w] : [shape.w, shape.h];
    return Math.max(shape.w, shape.h) * Math.min(W / w, H / h);
  });
  $effect(() => { if (pdf && index >= 0) void pdf.getPage(index + 1).then((p) => { const v = p.getViewport({ scale: 1 }); shape = { w: v.width, h: v.height }; }); });
  const modal = (d: HTMLDialogElement) => { d.showModal(); return () => d.close(); };
  function keys(e: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowUp: -1, PageUp: -1, ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1 }[e.key];
    if (!by || (e.key === ' ' && (e.target as Element).closest('button'))) return;
    e.preventDefault();
    e.stopPropagation();
    go(by);
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<dialog {@attach modal} oncancel={(e) => { e.preventDefault(); close(); }} onkeydown={keys} onclick={(e) => { if (!(e.target as Element).closest('button, canvas')) close(); }} aria-label={title}>
  <div class="room" bind:clientWidth={W} bind:clientHeight={H}>
    {#if index < 0}<p>This page is empty.</p>
    {:else if pdf && W && shape.w}{#key `${index}-${Math.round(box)}`}<canvas style:rotate="{turn}deg" {@attach drawPage(pdf, index, box)}></canvas>{/key}{/if}
  </div>
  <div class="row">
    <button class="btn" onclick={() => go(-1)} aria-label="Previous page"><span class="flip"><Icon name="arrow" /></span></button>
    <b class="num">{title}</b>
    <button class="btn" onclick={() => go(1)} aria-label="Next page"><Icon name="arrow" /></button>
    {#if onturn}<button class="btn" onclick={onturn}><Icon name="turn" />Turn</button>{/if}
    <button class="btn" onclick={close}>Close</button>
  </div>
</dialog>

<style>
  dialog { width: 100vw; height: 100dvh; max-width: none; max-height: none; padding: var(--s4); border: 0; background: rgb(11 13 12 / 0.93); color: #fff; }
  dialog[open] { display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: var(--s4); }
  dialog::backdrop { background: none; }
  .room { display: grid; place-items: center; min-width: 0; overflow: hidden; }
  canvas { background: #fff; }
  .row { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: var(--s3); }
  .flip { display: grid; rotate: 180deg; }
</style>
