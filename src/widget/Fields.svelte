<script lang="ts">
  /** What visitors can set for one kind of file, for example the quality. Changes count once the slider is let go. */
  import { work, type Group } from './work.svelte.ts';
  let { group }: { group: Group } = $props();
</script>

{#each group.defs as d (`${group.target}-${d.id}`)}
  {const value = $derived(group.settings[d.id])}
  {#if d.type === 'range'}
    <label class="range"><span>{d.label} <b class="num">{value}</b></span><input type="range" min={d.min} max={d.max} step={d.step} {value} onchange={(e) => work.set(group, d.id, e.currentTarget.valueAsNumber)} /></label>
  {:else if d.type === 'select'}
    <label><span>{d.label}</span>
      <select {value} onchange={(e) => work.set(group, d.id, e.currentTarget.value)}>
        <!-- A website can set values that are not on the usual list. -->
        {#if !d.options.some(([v]) => v === value)}<option value={value}>{value}</option>{/if}
        {#each d.options as [v, text] (v)}<option value={v}>{text}</option>{/each}
      </select>
    </label>
  {:else}
    <label class="toggle"><input type="checkbox" checked={value === true} onchange={(e) => work.set(group, d.id, e.currentTarget.checked)} /><span>{d.label}</span></label>
  {/if}
{/each}

<style>
  label { display: grid; gap: var(--s1); font-size: 0.9rem; }
  label > span:first-child { font-weight: 600; }
  .range { width: min(12rem, 100%); }
  input[type='range'] { width: 100%; height: 2.5rem; margin: 0; accent-color: var(--ink); cursor: pointer; }
  .toggle { display: flex; align-items: center; gap: var(--s2); min-height: 2.5rem; align-self: end; font-weight: 600; cursor: pointer; }
  input[type='checkbox'] { width: 1.25rem; height: 1.25rem; margin: 0; accent-color: var(--ink); }
</style>
