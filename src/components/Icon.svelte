<script lang="ts">
  const PATHS = {
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    close: 'M6 6l12 12M18 6 6 18',
    down: 'M12 4v11m-5-5 5 5 5-5M5 20h14',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    alert: 'M12 7v6m0 3.5v.5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z',
    up: 'M12 19V6m-6 6 6-6 6 6',
    dn: 'M12 5v13m-6-6 6 6 6-6',
    search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20',
  };
  let { name, size = 20 }: { name: keyof typeof PATHS; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d={PATHS[name]} /></svg>

<style>
  svg { flex: none; }
</style>
