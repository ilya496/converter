<script lang="ts">
  import { untrack } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';
  import Compare from '../components/Compare.svelte';
  import Finish from '../components/Finish.svelte';
  import Segments from '../components/Segments.svelte';
  import SizeSheet from '../components/SizeSheet.svelte';
  import Strip from '../components/Strip.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import { bench, type Piece, type ToolProps } from '../lib/bench.svelte.ts';
  import { fileSize } from '../lib/format-text.ts';
  import { FORMATS } from '../lib/formats.ts';
  import { naturalTarget, shapePicture, show, type Shown } from '../lib/pictures.ts';
  import { track } from '../lib/track.ts';

  let { tool, pieces }: ToolProps = $props();

  interface Result { key: string; blob: Blob; url: string; notes: string[]; target: string; kept: boolean; width: number; height: number; error?: string }

  let current = $state(untrack(() => pieces[0].id));
  let how = $state<'quality' | 'limit'>('quality');
  let quality = $state(75);
  let amount = $state(200);
  let unit = $state<'KB' | 'MB'>('KB');
  let format = $state<'same' | 'jpg' | 'png' | 'webp'>('same');
  /** The longest side in pixels, or 0 for as it is. */
  let longest = $state(0);
  const results = new SvelteMap<number, Result>();
  const originals = new SvelteMap<number, Shown>();
  const stop = new AbortController();

  const piece = $derived(pieces.find((p) => p.id === current) ?? pieces[0]);
  const limit = $derived(how === 'limit' && amount > 0 ? Math.round(amount * (unit === 'KB' ? 1000 : 1e6)) : 0);
  const key = $derived(`${limit || quality}|${limit ? 'limit' : 'q'}|${format}|${longest}`);
  const result = $derived(results.get(piece.id));
  const shown = $derived(originals.get(piece.id));
  const targetOf = (p: Piece) => (format === 'same' ? naturalTarget(p.format) : format);

  // While the slider moves, a picture finishes its round and then goes straight to the newest setting.
  const running = new Set<number>();
  let wait: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    void [key, pieces, current];
    clearTimeout(wait);
    wait = setTimeout(pump, results.size ? 60 : 0);
  });
  function pump() {
    if (stop.signal.aborted) return;
    const order = [piece, ...pieces.filter((p) => p !== piece)];
    for (const p of order) if (running.size < 3 && !running.has(p.id) && results.get(p.id)?.key !== key) void run(p, key);
  }
  async function run(p: Piece, k: string) {
    running.add(p.id);
    try {
      const target = targetOf(p);
      const { blob, notes, info } = await shapePicture(p, { target, quality, limit: limit || undefined, longest: longest || undefined }, stop.signal);
      // A copy that is not smaller helps nobody.
      const kept = target === p.format && blob.size >= p.file.size;
      put(p, { key: k, blob: kept ? p.file : blob, notes: kept ? [] : notes, target, kept, width: info.width, height: info.height, url: URL.createObjectURL(kept ? p.file : blob) });
      if (k === key) bench.unsaved = true;
    } catch (e) {
      if (stop.signal.aborted) return;
      put(p, { key: k, blob: p.file, url: '', notes: [], target: p.format, kept: true, width: 0, height: 0, error: (e as Error).message });
    } finally {
      running.delete(p.id);
      pump();
    }
  }
  function put(p: Piece, r: Result) {
    const old = results.get(p.id)?.url;
    results.set(p.id, r);
    if (old) setTimeout(() => URL.revokeObjectURL(old), 400);
  }

  $effect(() => {
    const p = piece;
    if (originals.has(p.id)) return;
    show(p, stop.signal).then((s) => originals.set(p.id, s), () => {});
  });
  $effect(() => () => {
    stop.abort();
    for (const r of results.values()) URL.revokeObjectURL(r.url);
    for (const s of originals.values()) URL.revokeObjectURL(s.url);
  });

  const good = $derived(pieces.map((p) => ({ p, r: results.get(p.id) })).filter((x) => x.r && !x.r.error));
  const settled = $derived(pieces.every((p) => results.get(p.id)?.key === key));
  const before = $derived(good.reduce((n, x) => n + x.p.file.size, 0));
  const after = $derived(good.reduce((n, x) => n + x.r!.blob.size, 0));
  const note = (p: Piece) => {
    const r = results.get(p.id);
    return !r ? '…' : r.error ? 'Not opened' : r.kept ? `${fileSize(r.blob.size)}, kept` : `${fileSize(r.blob.size)}, −${Math.round((1 - r.blob.size / p.file.size) * 100)}%`;
  };
  function make() {
    for (const { p } of good) track('convert', { conversion: `${tool.slug}-${p.format}`, result: 'done' });
    return good.map(({ p, r }) => ({ name: r!.kept ? p.file.name : `${p.base}-small.${r!.target}`, blob: r!.blob }));
  }
</script>

<ToolShell {tool} note={pieces.length > 1 ? `${pieces.length} pictures` : piece.file.name}>
  <div class="cols">
    <div class="main">
      {#if result?.error}
        <p class="oops" role="alert">{result.error} It may be damaged or only partly downloaded.</p>
      {:else if shown}
        {#key piece.id}
          <Compare before={shown.url} after={result?.url ?? null} width={shown.width} height={shown.height} busy={result?.key !== key} left={fileSize(piece.file.size)} right={result ? fileSize(result.blob.size) : ''} />
        {/key}
      {:else}<div class="blank">Opening the picture…</div>{/if}
      <Strip {pieces} bind:current {note} />
    </div>
    <div class="side">
      <SizeSheet before={piece.file.size} after={result ? result.blob.size : null} {limit} />
      <Segments name="how" label="How to compress" bind:value={how} options={[['quality', 'By quality'], ['limit', 'To a size']]} />
      {#if how === 'quality'}
        <label class="field"><span>Quality <b class="num">{quality}</b></span>
          <input type="range" min="10" max="100" bind:value={quality} /><span class="ends"><span>Smaller file</span><span>Better picture</span></span></label>
      {:else}
        <div class="field"><span id="limit">Largest size</span>
          <div class="size"><input type="number" min="1" step="any" bind:value={amount} aria-labelledby="limit" data-testid="limit" /><select bind:value={unit} aria-label="Unit"><option>KB</option><option>MB</option></select></div>
          <div class="chips">{#each [[50, 'KB'], [100, 'KB'], [200, 'KB'], [500, 'KB'], [1, 'MB'], [2, 'MB']] as const as [n, u] (`${n}${u}`)}<button class={{ on: amount === n && unit === u }} onclick={() => { amount = n; unit = u; }}>{n} {u}</button>{/each}</div>
        </div>
      {/if}
      <label class="field"><span>Save as</span>
        <select bind:value={format}><option value="same">{FORMATS[naturalTarget(piece.format)].label}{pieces.length > 1 ? ' or as before' : naturalTarget(piece.format) === piece.format ? ', as before' : ''}</option><option value="jpg">JPG</option><option value="webp">WebP, smaller</option><option value="png">PNG</option></select></label>
      <label class="field"><span>Longest side</span>
        <select bind:value={longest} data-testid="longest"><option value={0}>As it is{shown ? `, ${Math.max(shown.width, shown.height)} pixels` : ''}</option>{#each [3840, 2560, 1920, 1280, 800] as n (n)}{#if !shown || pieces.length > 1 || n < Math.max(shown.width, shown.height)}<option value={n}>{n} pixels</option>{/if}{/each}</select></label>
      {#if result?.kept && !result.error && result.key === key}<p class="muted">This picture is compressed well already, so you keep the original.</p>{/if}
      {#each result?.notes ?? [] as n (n)}<p class="muted">{n}.</p>{/each}
    </div>
  </div>
  <Finish {tool} {make} zip="small pictures" disabled={!settled || !good.length} label={good.length > 1 ? `Download ${good.length} pictures` : 'Download'}
    aside={good.length > 1 && settled ? `${fileSize(before)} became ${fileSize(after)}` : ''} />
</ToolShell>

<style>
  .blank, .oops { display: grid; place-items: center; height: var(--stage); padding: var(--s4); background: var(--well); border-radius: var(--r); color: var(--muted); text-align: center; }
  .size { display: grid; grid-template-columns: 1fr 5.5rem; gap: var(--s2); }
  .chips { margin-top: var(--s2); }
</style>
