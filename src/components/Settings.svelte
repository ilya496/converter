<script lang="ts">
  import type { GroupKey } from '../lib/formats.ts';
  import { store } from '../lib/store.svelte.ts';
  let { group }: { group: GroupKey } = $props();
  const defs = $derived(store.defs(group));
  const values = $derived(store.settings(group));
</script>

{#if defs.length}
  <div class="settings">
    {#each defs as d (`${store.target(group)}-${d.id}`)}
      {#if d.type === 'range'}
        <label class="range">
          <span>{d.label} <b class="num">{values[d.id]}</b></span>
          <input type="range" min={d.min} max={d.max} step={d.step} value={values[d.id]} oninput={(e) => store.set(group, d.id, e.currentTarget.valueAsNumber)} />
          <span class="ends"><span>{d.low}</span><span>{d.high}</span></span>
        </label>
      {:else if d.type === 'select'}
        <label>
          <span>{d.label}</span>
          <select value={values[d.id]} onchange={(e) => store.set(group, d.id, e.currentTarget.value)}>
            {#each d.options as [v, text] (v)}<option value={v}>{text}</option>{/each}
          </select>
        </label>
      {:else}
        <label class="toggle">
          <input type="checkbox" checked={values[d.id] === true} onchange={(e) => store.set(group, d.id, e.currentTarget.checked)} />
          <span>{d.label}</span>
        </label>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .settings { display: flex; flex-wrap: wrap; align-items: start; gap: var(--s4) var(--s5); }
  label { display: grid; gap: var(--s1); font-size: 0.95rem; }
  label > span:first-child { font-weight: 600; }
  select { min-height: 2.75rem; padding: 0 0.6rem; border: 1px solid var(--edge); border-radius: var(--r); background: var(--card); max-width: 100%; }
  .range { width: min(17rem, 100%); }
  input[type='range'] { width: 100%; height: 1.75rem; margin: 0; accent-color: var(--ink); cursor: pointer; }
  .ends { display: flex; justify-content: space-between; font-size: 0.85rem; color: var(--muted); }
  .toggle { display: flex; align-items: center; gap: var(--s2); min-height: 2.75rem; align-self: end; cursor: pointer; }
  .toggle > span { font-weight: 600; }
  input[type='checkbox'] { width: 1.25rem; height: 1.25rem; margin: 0; accent-color: var(--ink); }
</style>
