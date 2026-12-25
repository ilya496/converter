<script lang="ts">
  /** Text that can hold links, such as [Compress PDF](/compress-pdf). */
  import { pieces } from '../lib/extra.ts';

  let { text }: { text: string } = $props();
</script>

{#each pieces(text) as p}{#if p.href}<a href={p.href}>{p.text}</a>{:else}{p.text}{/if}{/each}
