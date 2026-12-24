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
    plus: 'M12 5v14M5 12h14',
    turn: 'M19 12a7 7 0 1 1-2.500-5.400M19 3v5h-5',
    cut: 'M8 8l12 10M8 16 20 6M6 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM6 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
    undo: 'M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3',
    redo: 'M15 5l5 5-5 5M20 10H10a5 5 0 0 0 0 10h3',
    minus: 'M5 12h14',
    share: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',
    off: 'M12 4v8M7.500 6.500a7.500 7.500 0 1 0 9 0',
    qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14v2M20 14v6h-6v-1',
    photo: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4',
    loop: 'M4 12V9a3 3 0 0 1 3-3h11m-3-3 3 3-3 3M20 12v3a3 3 0 0 1-3 3H6m3 3-3-3 3-3',
    bin: 'M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13',
    sound: 'M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7',
    eye: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    flipx: 'M12 3v18M9 7 3 17h6zM15 7l6 10h-6z',
    flipy: 'M3 12h18M7 9 17 3v6zM7 15l10 6v-6z',
    turnback: 'M5 12a7 7 0 1 0 2.500-5.400M5 3v5h5',
    play: 'M8 5v14l11-7z',
    pause: 'M8 5v14M16 5v14',
    pen: 'M4 20l1-5L16 4l4 4L9 19z',
    copy: 'M8 8h12v12H8zM5 15H4V4h11v1',
    zoom: 'M10.5 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500 20 20M10.500 8v5M8 10.500h5',
    move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
    search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20',
  };
  let { name, size = 20 }: { name: keyof typeof PATHS; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d={PATHS[name]} /></svg>

<style>
  svg { flex: none; }
</style>
