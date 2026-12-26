<script lang="ts">
  /** What people worry about before they add a file. Each of these is true for every converter and tool. */
  import Icon from './Icon.svelte';
</script>

<ul aria-label="Good to know">
  {#each ['No watermarks', 'Free', 'No account'] as perk (perk)}<li><Icon name="check" size={18} />{perk}</li>{/each}
</ul>

<style>
  ul { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s4); margin: 0; padding: 0; list-style: none; font-weight: 650; }
  li { display: inline-flex; align-items: center; gap: 0.35rem; }
</style>
