<script lang="ts">
  /** A long step, with its progress and a way out. */
  import { clock } from '../lib/clock.svelte.ts';
  import { duration } from '../lib/format-text.ts';
  import Progress from './Progress.svelte';
  let { stage, progress, cancel }: { stage: string; progress: number | null; cancel: () => void } = $props();
  let from = $state(performance.now());
  $effect(() => { void stage; from = performance.now(); });
  $effect(() => clock.use());
  const left = $derived.by(() => {
    const spent = (clock.now - from) / 1000;
    return progress && progress > 0.03 && spent > 2 ? (spent / progress) * (1 - progress) : 0;
  });
</script>

<div class="working">
  <p class="num" role="status">{stage}{progress === null ? '…' : `, ${Math.round(progress * 100)}%`}{left > 1 ? `, about ${duration(left)} left` : ''}</p>
  <button class="btn" onclick={cancel}>Cancel</button>
  <Progress value={progress} label={stage} />
</div>

<style>
  .working { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--s2) var(--s4); font-weight: 600; }
  .working > :global(.track) { grid-column: 1 / -1; }
</style>
