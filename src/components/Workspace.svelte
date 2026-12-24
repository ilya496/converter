<script lang="ts">
  import { untrack } from 'svelte';
  import { groupOf, TARGETS, targetsFor } from '../lib/formats.ts';
  import { route } from '../lib/route.svelte.ts';
  import { store } from '../lib/store.svelte.ts';
  import GroupCard from './GroupCard.svelte';
  import Icon from './Icon.svelte';

  let { dragging, choose }: { dragging: boolean; choose: () => void } = $props();

  $effect(() => {
    const p = route.pair;
    if (p && targetsFor(p.from).includes(p.to)) store.targets[groupOf(p.from)] = p.to;
    // On a page such as "MP3 converter", everything that can become an MP3 does.
    const to = route.hub?.to;
    if (to) untrack(() => { for (const g of store.groups) if (TARGETS[g.key].includes(to)) store.targets[g.key] = to; });
  });
</script>

<svelte:window onbeforeunload={(e) => { if (store.unsaved) e.preventDefault(); }} />

<div class={['bar', { dragging }]}>
  <p>
    {#if dragging}Let go to add the files
    {:else}<span class="mouse">Drop more files anywhere on this page</span><span class="touch">Add more files</span>{/if}
  </p>
  <div class="actions">
    <button class="btn small" onclick={choose}>Choose files</button>
    <button class="btn small bare" onclick={() => store.clear()}>Clear all</button>
  </div>
</div>

{#if store.rejected.length}
  <section class="rejected" aria-label="Files that could not be added">
    {#each store.rejected as r (r.id)}
      <div>
        <Icon name="alert" />
        <p><b>{r.name}</b> was not added. {r.reason} {r.hint ?? ''}</p>
        <button class="btn small bare" onclick={() => store.dismiss(r)}>Dismiss</button>
      </div>
    {/each}
  </section>
{/if}

{#if store.checking}<p>Checking {store.checking} {store.checking === 1 ? 'file' : 'files'}…</p>{/if}

{#each store.groups as g (g.key)}<GroupCard group={g.key} items={g.items} />{/each}

<style>
  .bar {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4);
    padding: var(--s3) var(--s4); border: 2px dashed var(--edge); border-radius: var(--r);
  }
  .bar.dragging { background: var(--go); color: var(--on-go); border-color: var(--on-go); }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); }
  .rejected { display: grid; gap: var(--s2); }
  .rejected div { display: flex; align-items: center; gap: var(--s3); padding: var(--s3) var(--s4); background: var(--card); border: 1px solid var(--bad); border-radius: var(--r); }
  .rejected div > :global(svg) { color: var(--bad); }
  .rejected p { flex: 1; min-width: 0; overflow-wrap: anywhere; }
</style>
