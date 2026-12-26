<script lang="ts">
  /** The yellow area of a tool page, before there are files. */
  import { bench } from '../lib/bench.svelte.ts';
  import type { Tool } from '../lib/tools.ts';
  import Perks from './Perks.svelte';
  import Rejected from './Rejected.svelte';
  import ToolArt from './ToolArt.svelte';

  let { tool, dragging, choose }: { tool: Tool; dragging: boolean; choose: () => void } = $props();
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class={['slab', { dragging }]} style:--hue="var(--{tool.kind})" onclick={choose}>
  <div class="words">
    <h1>{dragging ? `Let go to add the ${tool.many ? 'files' : 'file'}` : tool.heading}</h1>
    <p class="next" role="status">
      {#if bench.failed}This tool could not be loaded. Check your internet connection, then add the files again.
      {:else if bench.opening}Opening {bench.opening} {bench.opening === 1 ? 'file' : 'files'}…
      {:else}{tool.lead}{/if}
    </p>
    <div class="actions">
      <button class="btn ink" onclick={(e) => { e.stopPropagation(); choose(); }}>{tool.button}</button>
      <span class="mouse">or drop {tool.many ? 'them' : 'it'} anywhere on this page</span>
    </div>
    <div class="perks"><Perks /></div>
  </div>
  <div class="scene"><ToolArt slug={tool.slug} live /></div>
</div>
<Rejected />

<style>
  .slab {
    display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 22rem); align-items: center; gap: var(--s5) var(--s6);
    min-height: min(24rem, 60vh); padding: clamp(1.5rem, 5vw, 3.5rem);
    background: #ffd21f; color: #17201d; border-radius: var(--r); cursor: pointer;
  }
  .slab:hover { box-shadow: inset 0 0 0 0.6rem #ffd21f, inset 0 0 0 calc(0.6rem + 2px) #17201d; }
  .slab.dragging { background: #17201d; color: #ffd21f; }
  .slab.dragging :is(.actions, .next, .perks) { visibility: hidden; }
  .words { display: grid; justify-items: start; gap: var(--s4); }
  h1 { font-size: clamp(1.9rem, 5vw, 3.25rem); font-weight: 780; letter-spacing: -0.025em; max-width: 14ch; }
  .next { max-width: 42ch; font-size: 1.1rem; }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); }
  /* Yellow would disappear on yellow, so here the acting part is black. */
  .scene { --go: #17201d; --card: #fff; --edge: #6b5600; }
  .dragging .scene { --go: #ffd21f; --edge: #ffd21f; }
  @media (max-width: 48rem) {
    .slab { grid-template-columns: minmax(0, 1fr); }
    .scene { order: -1; width: min(13rem, 60vw); }
  }
</style>
