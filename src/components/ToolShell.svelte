<script lang="ts">
  /** The frame around every tool once there are files: its name, "Add files" and "Start over". */
  import type { Snippet } from 'svelte';
  import { bench } from '../lib/bench.svelte.ts';
  import type { Tool } from '../lib/tools.ts';
  import Icon from './Icon.svelte';
  import Rejected from './Rejected.svelte';

  let { tool, note = '', children }: { tool: Tool; note?: string; children: Snippet } = $props();
</script>

<svelte:window onbeforeunload={(e) => { if (bench.unsaved) e.preventDefault(); }} />

<div class="shell" style:--hue="var(--{tool.kind})">
  <div class="head">
    <h1>{tool.name}</h1>
    {#if note}<p class="num">{note}</p>{/if}
    <div class="actions">
      <button class="btn small" onclick={() => bench.choose()}><Icon name="plus" size={18} />{tool.many ? 'Add files' : 'Other file'}</button>
      <button class="btn small bare" onclick={() => bench.clear()}>Start over</button>
    </div>
  </div>
  <Rejected />
  {#if bench.failed}<p role="alert">The file could not be opened. Check your internet connection, then add it again.</p>{/if}
  {@render children()}
</div>

<style>
  .shell { display: flex; flex-direction: column; gap: var(--s4); }
  .head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); }
  h1 { padding: 0.45rem 1.3rem 0.4rem 0.75rem; background: var(--hue); color: #fff; font-size: 1.2rem; font-weight: 750; clip-path: polygon(0 0, calc(100% - 0.7rem) 0, 100% 0.7rem, 100% 100%, 0 100%); }
  p { color: var(--muted); }
  /* Shared by the tools: the work on the left, the choices on the right. */
  .shell :global(.cols) { display: grid; grid-template-columns: minmax(0, 1fr) 19rem; align-items: start; gap: var(--s5); padding: clamp(0.75rem, 2.5vw, 1.5rem); background: var(--card); border: 1px solid var(--line); border-radius: var(--r); }
  .shell :global(.side) { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); }
  /* The preview is as tall as it can be while the yellow button below stays in view. */
  .shell :global(.main) { --below: 0rem; --stage: clamp(15rem, calc(100svh - 17.5rem - var(--below)), 42rem); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s3); }
  .shell :global(.main:has(.tools)) { --below: 3.5rem; }
  .shell :global(.main:has(.strip)) { --below: 9.5rem; }
  .shell :global(.main:has(.strip):has(.tools)) { --below: 13rem; }
  .shell :global(.field) { display: grid; gap: var(--s1); }
  .shell :global(.field > span:first-child) { font-weight: 600; font-size: 0.95rem; }
  .shell :global(:is(.side, .bar) :is(select, input[type='number'], input[type='text'])) { min-height: 2.75rem; width: 100%; padding: 0 0.6rem; border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); }
  .shell :global(.side input[type='range']) { width: 100%; height: 1.75rem; margin: 0; accent-color: var(--ink); cursor: pointer; }
  .shell :global(.ends) { display: flex; justify-content: space-between; font-size: 0.85rem; color: var(--muted); }
  /* Stays in view while the choices above are scrolled. */
  .shell :global(.dock) { position: sticky; bottom: 0; z-index: 3; padding-block: var(--s3); margin-block: calc(var(--s3) * -1); background: linear-gradient(transparent, var(--paper) var(--s3)); }
  .shell :global(.muted) { color: var(--muted); }
  .shell :global(.chips) { display: flex; flex-wrap: wrap; gap: var(--s2); }
  .shell :global(.chips button) { min-height: 2.5rem; padding: 0 0.75rem; border: 1px solid var(--edge); border-radius: var(--r); background: none; font-weight: 600; cursor: pointer; }
  .shell :global(.chips button:hover) { border-color: var(--ink); background: var(--well); }
  .shell :global(.chips button.on) { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
  /* The row of buttons under a picture, and the choice of a shape. */
  .shell :global(.tools) { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); min-height: 2.75rem; }
  .shell :global(.slide) { display: flex; align-items: center; gap: var(--s2); flex: 1 1 8rem; max-width: 15rem; font-weight: 600; }
  .shell :global(.slide input) { width: 100%; min-width: 0; height: 1.75rem; margin: 0; accent-color: var(--ink); cursor: pointer; }
  .shell :global(.dotty) { flex: none; width: 1.1rem; height: 1.1rem; border-radius: 50%; background: var(--muted); }
  .shell :global(.dotty.small) { width: 0.45rem; height: 0.45rem; }
  .shell :global(.right) { display: flex; gap: var(--s1); margin-left: auto; }
  .shell :global(.icon) { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; padding: 0; border: 1px solid transparent; border-radius: var(--r); background: none; cursor: pointer; touch-action: manipulation; }
  .shell :global(.icon:hover:not(:disabled)) { background: var(--well); border-color: var(--edge); }
  .shell :global(.icon:disabled) { opacity: 0.35; cursor: default; }
  .shell :global(.shapes) { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--s1); }
  .shell :global(.shapes button) { display: grid; justify-items: center; align-content: space-between; gap: 0.3rem; min-height: 3.6rem; padding: 0.45rem 0 0.3rem; border: 1px solid var(--edge); border-radius: var(--r); background: none; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
  .shell :global(.shapes button:hover) { border-color: var(--ink); background: var(--well); }
  .shell :global(.shapes button.on) { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
  .shell :global(.shapes i) { display: block; width: 1.5rem; margin: auto; border: 2px solid currentColor; }
  .shell :global(.shapes .tall) { width: auto; height: 1.5rem; }
  .shell :global(.shapes .dash) { border-style: dashed; }
  @media (max-width: 52rem) { .shell :global(.cols) { grid-template-columns: minmax(0, 1fr); } .shell :global(.main) { --stage: clamp(14rem, 44svh, 24rem); } }
  .actions { display: flex; align-items: center; gap: var(--s2); margin-left: auto; }
</style>
