<script lang="ts">
  import { bench } from '../lib/bench.svelte.ts';
  import Icon from './Icon.svelte';
</script>

{#if bench.rejected.length}
  <section class="rejected" aria-label="Files that could not be added">
    {#each bench.rejected as r (r.id)}
      <div>
        <Icon name="alert" />
        <p><b>{r.name}</b> was not added. {r.reason} {r.hint ?? ''}</p>
        <button class="btn small bare" onclick={() => (bench.rejected = bench.rejected.filter((x) => x !== r))}>Dismiss</button>
      </div>
    {/each}
  </section>
{/if}

<style>
  .rejected { display: grid; gap: var(--s2); }
  .rejected div { display: flex; align-items: center; gap: var(--s3); padding: var(--s3) var(--s4); background: var(--card); border: 1px solid var(--bad); border-radius: var(--r); }
  .rejected div > :global(svg) { color: var(--bad); }
  .rejected p { flex: 1; min-width: 0; overflow-wrap: anywhere; }
</style>
