<script lang="ts">
  /** The frame of the part that stays, with its handles. It only shows; the stage below takes the pointer, see cropper.svelte.ts. */
  let { box, round = false, busy = false, label = '' }: { box: { l: number; t: number; w: number; h: number }; round?: boolean; busy?: boolean; label?: string } = $props();
</script>

<div class={['frame', { round, busy }]} style="left:{box.l}px;top:{box.t}px;width:{box.w}px;height:{box.h}px" data-testid="frame">
  <span class="hole"></span><span class="grid"></span>
  {#each ['nw', 'ne', 'sw', 'se'] as c (c)}<i class="corner {c}"></i>{/each}
  {#if box.w > 90}<i class="bar n"></i><i class="bar s"></i>{/if}{#if box.h > 90}<i class="bar w"></i><i class="bar e"></i>{/if}
  {#if label}<span class={['label', 'num', { under: box.w < 130 || box.h < 80 }]}>{label}</span>{/if}
</div>

<style>
  .frame { position: absolute; pointer-events: none; outline: 1.5px solid #fff; box-shadow: 0 0 0 2.5px rgb(0 0 0 / 0.45); }
  .hole { position: absolute; inset: 0; box-shadow: 0 0 0 4000px rgb(14 19 17 / 0.62); transition: box-shadow 0.15s; }
  .busy .hole { box-shadow: 0 0 0 4000px rgb(14 19 17 / 0.42); }
  .round .hole { border-radius: 50%; outline: 1.5px solid #fff; }
  /* Thirds help to place the subject. */
  .grid { position: absolute; inset: 0; opacity: 0; transition: opacity 0.15s; background: linear-gradient(#fff, #fff) 33.33% 0 / 1px 100%, linear-gradient(#fff, #fff) 66.67% 0 / 1px 100%, linear-gradient(#fff, #fff) 0 33.33% / 100% 1px, linear-gradient(#fff, #fff) 0 66.67% / 100% 1px; background-repeat: no-repeat; }
  .busy .grid { opacity: 0.65; }
  .corner, .bar { position: absolute; filter: drop-shadow(0 0 1px rgb(0 0 0 / 0.7)); }
  .corner { width: 22px; height: 22px; border: 0 solid var(--go); }
  .nw { left: -5px; top: -5px; border-width: 5px 0 0 5px; } .ne { right: -5px; top: -5px; border-width: 5px 5px 0 0; }
  .sw { left: -5px; bottom: -5px; border-width: 0 0 5px 5px; } .se { right: -5px; bottom: -5px; border-width: 0 5px 5px 0; }
  .bar { background: var(--go); }
  .n, .s { left: 50%; width: 26px; height: 5px; margin-left: -13px; } .n { top: -5px; } .s { bottom: -5px; }
  .w, .e { top: 50%; width: 5px; height: 26px; margin-top: -13px; } .w { left: -5px; } .e { right: -5px; }
  .label { position: absolute; left: 50%; bottom: 0.5rem; translate: -50% 0; padding: 0.1rem 0.5rem; background: rgb(23 32 29 / 0.82); color: #fff; font-size: 0.85rem; font-weight: 700; white-space: nowrap; }
  .label.under { bottom: auto; top: calc(100% + 0.6rem); }
</style>
