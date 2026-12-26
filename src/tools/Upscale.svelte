<script lang="ts">
  import { untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { Tween } from 'svelte/motion';
  import { SvelteMap } from 'svelte/reactivity';
  import Compare from '../components/Compare.svelte';
  import Finish from '../components/Finish.svelte';
  import Segments from '../components/Segments.svelte';
  import Strip from '../components/Strip.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import { bench, type Piece, type ToolProps } from '../lib/bench.svelte.ts';
  import { fits, mostPixels, planFor } from '../lib/enlarge.ts';
  import { leave, listen, want } from '../lib/engines/upscale.ts';
  import { duration, fileSize } from '../lib/format-text.ts';
  import { FORMATS } from '../lib/formats.ts';
  import { naturalTarget, show, type Shown } from '../lib/pictures.ts';
  import { track } from '../lib/track.ts';

  let { tool, pieces }: ToolProps = $props();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const most = mostPixels();

  interface Result { key: string; blob: Blob | null; url: string; width: number; height: number; notes: string[]; target: string; error?: string }
  const results = new SvelteMap<number, Result>();
  const originals = new SvelteMap<number, Shown>();
  const stop = new AbortController();

  let current = $state(untrack(() => pieces[0].id));
  const piece = $derived(pieces.find((p) => p.id === current) ?? pieces[0]);
  const shown = $derived(originals.get(piece.id));
  const result = $derived(results.get(piece.id));

  type How = '2' | '4' | 'own';
  let picked = $state<How | null>(null);
  /** 4 times is a lot for a photo from a phone, and just right for a small picture from the web. Until the picture is open, nothing looks chosen, or a click on it would not count. */
  let suggested = $state<How | null>(null);
  const how = $derived(picked ?? suggested ?? '4');
  let longest = $state(3840);
  let detail = $state<'fast' | 'fine'>('fast');
  let format = $state<'same' | 'jpg' | 'png' | 'webp'>('same');
  const size = $derived(how === 'own' ? Math.max(16, Math.min(16383, Math.round(longest) || 3840)) : Number(how));
  const key = $derived(`${size}|${detail}|${format}`);
  const targetOf = (p: Piece) => (format === 'same' ? naturalTarget(p.format) : format) as 'jpg' | 'png' | 'webp';
  const plan = $derived(shown ? planFor(shown.width, shown.height, size, most) : null);

  // ---------- what is still to be made, the picture on screen first ----------

  let step = $state<{ id: number; stage: string; progress: number | null; left: number | null } | null>(null);
  /** The new version of a picture, while it is being painted. */
  let live = $state.raw<{ id: number; canvas: HTMLCanvasElement } | null>(null);
  /** Seconds for one megapixel. */
  let pace = $state<{ fast?: number; fine?: number }>({});

  let wait: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    void [key, pieces, current, suggested];
    clearTimeout(wait);
    // Typing a size should not start the work for every digit.
    wait = setTimeout(ask, results.size && how === 'own' ? 350 : 0);
  });
  function ask() {
    const order = [piece, ...pieces.filter((p) => p !== piece)].filter((p) => results.get(p.id)?.key !== key);
    if (!order.some((p) => p.id === step?.id)) { step = null; live = null; }
    bench.progress = null;
    want(order.map((p) => ({ id: p.id, key, file: p.file, format: p.format, fine: detail === 'fine', size, target: targetOf(p) })), pieces.map((p) => p.id));
  }
  listen((n) => {
    const p = pieces.find((x) => x.id === n.id);
    if (n.type === 'part') {
      if (n.first) live = { id: n.id, canvas: Object.assign(document.createElement('canvas'), { width: n.width, height: n.height }) };
      if (live?.id === n.id) {
        const c = live.canvas.getContext('2d')!;
        if (n.clear) c.clearRect(n.x, n.y, n.image.width, n.image.height);
        c.drawImage(n.image, n.x, n.y);
      }
      return n.image.close();
    }
    if (!p) return;
    if (n.type === 'step') { step = n; if (pieces.length === 1) bench.progress = n.progress; return; }
    if (n.type === 'made') { pace = { ...pace, [n.fine ? 'fine' : 'fast']: n.pace }; void put(p, n); }
    else {
      set(p.id, { key: n.key, blob: null, url: '', width: 0, height: 0, notes: [], target: '', error: `${n.message} ${n.hint ?? ''}` });
      track('convert', { conversion: `${tool.slug}-${p.format}`, result: 'failed' });
      over(p);
    }
  });
  async function put(p: Piece, n: { key: string; blob: Blob; width: number; height: number; notes: string[] }) {
    const url = URL.createObjectURL(n.blob), painted = live;
    // The painted copy stays until the finished picture can take its place.
    await Object.assign(new Image(), { src: url }).decode().catch(() => {});
    if (stop.signal.aborted) return URL.revokeObjectURL(url);
    const first = !results.has(p.id);
    set(p.id, { key: n.key, blob: n.blob, url, width: n.width, height: n.height, notes: n.notes, target: FORMATS[n.blob.type.split('/')[1]] ? n.blob.type.split('/')[1] : 'jpg' });
    if (live === painted && live?.id === p.id) live = null;
    over(p);
    bench.unsaved = true;
    if (first) { track('convert', { conversion: `${tool.slug}-${p.format}`, result: 'done' }); bench.announcement = 'The picture is ready'; }
  }
  function over(p: Piece) {
    if (step?.id === p.id) step = null;
    bench.progress = null;
  }
  function set(id: number, r: Result) {
    const old = results.get(id)?.url;
    results.set(id, r);
    if (old) setTimeout(() => URL.revokeObjectURL(old), 400);
  }

  $effect(() => {
    for (const p of [piece, ...pieces.slice(0, 1)]) {
      if (untrack(() => originals.has(p.id))) continue;
      show(p, stop.signal).then((s) => {
        originals.set(p.id, s);
        if (p === pieces[0]) suggested ??= s.width * s.height <= 1.1e6 && fits(s.width, s.height, 4, most) ? '4' : '2';
      }, () => { suggested ??= '4'; });
    }
  });
  $effect(() => () => {
    stop.abort();
    clearTimeout(wait);
    leave();
    bench.progress = null;
    for (const r of results.values()) URL.revokeObjectURL(r.url);
    for (const s of originals.values()) URL.revokeObjectURL(s.url);
  });

  // ---------- what the page says ----------

  const good = $derived(pieces.map((p) => ({ p, r: results.get(p.id) })).filter((x) => x.r?.blob));
  const settled = $derived(pieces.every((p) => results.get(p.id)?.key === key));
  const now = $derived(step?.id === piece.id ? step : null);
  const soon = (s: number) => (s < 1.5 ? 'about a second' : `about ${duration(s)}`);
  const doing = $derived(!now ? (result?.key === key ? '' : step ? 'Waiting for its turn…' : 'Starting…')
    : `${now.stage}${now.progress === null ? '…' : `, ${Math.round(now.progress * 100)}%`}${now.left && now.left > 2 ? `, ${soon(now.left)} left` : ''}`);
  /** How long the finest result would take, judged by how fast the first one was. On a fast graphics card, much of that time is not the network's. */
  const fineTime = $derived(pace.fine ?? (pace.fast ? pace.fast * (pace.fast < 2 ? 9 : 22) : 0));
  const megapixels = $derived(shown ? (shown.width * shown.height) / 1e6 : 0);
  const pixels = (w: number, h: number) => `${w} × ${h}`;
  const note = (p: Piece) => {
    const r = results.get(p.id);
    if (r?.error) return 'Not possible';
    if (r?.key === key) return pixels(r.width, r.height);
    return step?.id === p.id ? (step.progress === null ? '…' : `${Math.round(step.progress * 100)}%`) : 'Waiting';
  };
  /** The share of the new picture that the old one would fill. */
  const share = Tween.of(() => (plan && shown ? shown.width / plan.width : 1), { duration: still ? 0 : 420, easing: cubicOut });
  const can4 = $derived(!shown || fits(shown.width, shown.height, 4, most));

  function make() { return good.map(({ p, r }) => ({ name: `${p.base}-upscaled.${r!.target}`, blob: r!.blob! })); }
</script>

<ToolShell {tool} note={pieces.length > 1 ? `${pieces.length} pictures` : piece.file.name}>
  <div class="cols">
    <div class="main">
      {#if result?.error && result.key === key}
        <p class="oops" role="alert">{result.error}</p>
      {:else if shown && plan}
        {#key piece.id}
          <Compare before={shown.url} after={result?.url || null} width={plan.width} height={plan.height} live={live?.id === piece.id ? live.canvas : null} checks
            busy={result?.key !== key} progress={now?.progress ?? null}
            left={pixels(shown.width, shown.height)} right={result?.blob ? pixels(result.width, result.height) : ''} />
        {/key}
        {#if result?.blob && result.key === key}<p class="muted hint">Drag the line to compare. Double-click a spot, or press 100%, to see it up close.</p>{/if}
      {:else}<div class="blank">Opening the picture…</div>{/if}
      <Strip {pieces} bind:current {note} />
    </div>
    <div class="side">
      <div class="sizes">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <path class="now" d="M0 0h80l20 20v80H0z" /><path class="fold" d="M80 0l20 20H80z" />
          <g style:transform="scale({share.current})"><path class="was" d="M0 0h80l20 20v80H0z" /></g>
        </svg>
        <div class="num">
          <p class="big" data-testid="size">{plan?.scale ? pixels(plan.width, plan.height) : '…'}</p>
          <p class="muted">was {shown ? pixels(shown.width, shown.height) : '…'}</p>
          <p class="muted" data-testid="doing">{doing || (result?.blob ? fileSize(result.blob.size) : '')}</p>
        </div>
      </div>
      <Segments name="how" label="How large" bind:value={() => (picked ?? suggested ?? '') as How, (v) => (picked = v)} options={[['2', '2×'], ['4', '4×'], ['own', 'Own size']]} />
      {#if how === 'own'}
        <div class="field"><span id="longest">Longest side in pixels</span>
          <input type="number" min="16" max="16383" step="1" bind:value={longest} aria-labelledby="longest" data-testid="longest" />
          <div class="chips">{#each [[1920, 'Full HD'], [2560, '2.5K'], [3840, '4K']] as const as [n, text] (n)}<button class={{ on: longest === n }} onclick={() => (longest = n)}>{text}</button>{/each}</div>
        </div>
      {:else if how === '4' && !can4 && plan?.scale}<p class="muted">{plan.note}.</p>{/if}
      <div class="field"><span>Detail</span>
        <Segments name="detail" label="Detail" bind:value={detail} options={[['fast', 'Fast'], ['fine', 'Finest']]} />
        <p class="muted" data-testid="fine-time">{#if detail === 'fast'}Finest draws hair, fur and fabric more naturally.{:else}The slow and careful way.{/if}
          {#if fineTime && megapixels && result?.key !== `${size}|fine|${format}`}It takes {soon(fineTime * megapixels)} for this picture{#if !pace.fine}, and 18 MB have to download once{/if}.{/if}</p>
      </div>
      <label class="field"><span>Save as</span>
        <select bind:value={format}><option value="same">{FORMATS[naturalTarget(piece.format)].label}{pieces.length > 1 ? ' or as before' : naturalTarget(piece.format) === piece.format ? ', as before' : ''}</option><option value="jpg">JPG</option><option value="png">PNG</option><option value="webp">WebP, smaller</option></select></label>
      {#if result?.key === key}{#each result.notes as n (n)}{#if how !== '4' || n !== plan?.note}<p class="muted">{n}.</p>{/if}{/each}{/if}
    </div>
  </div>
  <Finish {tool} {make} zip="upscaled pictures" disabled={!settled || !good.length} label={good.length > 1 ? `Download ${good.length} pictures` : 'Download'}
    aside={good.length > 1 && settled ? `${fileSize(good.reduce((n, x) => n + x.r!.blob!.size, 0))} in total` : ''} />
</ToolShell>

<style>
  .blank, .oops { display: grid; place-items: center; height: var(--stage); padding: var(--s4); background: var(--well); border-radius: var(--r); color: var(--muted); text-align: center; }
  .sizes { display: flex; align-items: center; gap: var(--s4); }
  svg { flex: none; width: 6.5rem; height: 6.5rem; }
  g { transform-origin: 0 100px; transform-box: view-box; }
  .now { fill: var(--hue); }
  .fold { fill: #fff; opacity: 0.45; }
  .was { fill: var(--go); }
  .big { font-size: 1.45rem; font-weight: 780; letter-spacing: -0.02em; line-height: 1.15; }
  .chips { margin-top: var(--s2); }
  .hint { font-size: 0.95rem; }
</style>
