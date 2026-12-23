<script lang="ts">
  let { value, label }: { value: number | null; label: string } = $props();
</script>

<div class="track" role="progressbar" aria-label={label} aria-valuemin="0" aria-valuemax="100" aria-valuenow={value === null ? undefined : Math.round(value * 100)}>
  <div class={['fill', { unknown: value === null }]} style:width={value === null ? undefined : `${Math.max(2, value * 100)}%`}></div>
</div>

<style>
  .track { height: 8px; background: var(--line); border-radius: 2px; overflow: hidden; }
  .fill { height: 100%; background: var(--ink); transition: width 0.25s linear; }
  .unknown { width: 30%; animation: slide 1.3s ease-in-out infinite alternate; }
  @keyframes slide { from { transform: translateX(0); } to { transform: translateX(233%); } }
</style>
