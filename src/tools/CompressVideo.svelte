<script lang="ts">
  import { untrack } from 'svelte';
  import { Spring } from 'svelte/motion';
  import Finish from '../components/Finish.svelte';
  import SizeSheet from '../components/SizeSheet.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import Working from '../components/Working.svelte';
  import { bench, type ToolProps } from '../lib/bench.svelte.ts';
  import { inspect, plan, shrink, type Facts } from '../lib/engines/clip.ts';
  import { convertMedia } from '../lib/engines/media.ts';
  import { fileSize } from '../lib/format-text.ts';
  import { clockTime } from '../lib/time.ts';
  import { track } from '../lib/track.ts';
  import { isAbort, type OutFile, type Source } from '../lib/types.ts';

  let { tool, pieces }: ToolProps = $props();
  const piece = untrack(() => pieces[0]);
  const SIZES: [number, string][] = [[10, 'Discord'], [16, 'WhatsApp'], [25, 'Email'], [50, ''], [100, '']];

  let source = $state.raw<Source>(piece);
  let facts = $state.raw<Facts | null>(null);
  let failed = $state('');
  let step = $state<{ stage: string; progress: number | null } | null>(null);
  let megabytes = $state(10);
  let mute = $state(false);
  let result = $state.raw<{ file: OutFile; url: string; key: string; notes: string[]; width: number; height: number } | null>(null);
  let showing = $state<'before' | 'after'>('before');
  let error = $state('');
  let stop = new AbortController();
  let url = $state(URL.createObjectURL(piece.file));
  $effect(() => () => { stop.abort(); URL.revokeObjectURL(url); if (result) URL.revokeObjectURL(result.url); });

  /** The smallest size that still looks about like the original. */
  function smart(f: Facts): number {
    const wish = Math.min(0.86, plan(f, piece.file.size, false).look * 0.97);
    let [a, b] = [0, piece.file.size];
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (plan(f, m, false).look >= wish) b = m; else a = m; }
    const mb = b / 1e6;
    return b < piece.file.size * 0.75 ? (mb >= 10 ? Math.ceil(mb) : Math.max(0.1, Math.ceil(mb * 10) / 10)) : 0;
  }
  const best = $derived(facts ? smart(facts) : 0);
  const context = () => { stop = new AbortController(); return { signal: stop.signal, report: (stage: string, progress: number | null = null) => { step = { stage, progress }; bench.progress = progress; } }; };
  const idle = () => { step = null; bench.progress = null; };

  void (async () => {
    try {
      let f = await inspect(piece.file);
      if (!f?.video) {
        // Only ffmpeg can read it. One pass at full quality first, so size and length are known.
        const out = await convertMedia(piece, 'mp4', {}, context());
        const file = new File([out.files[0].blob], out.files[0].name, { type: 'video/mp4' });
        source = { file, format: 'mp4', base: piece.base };
        URL.revokeObjectURL(url);
        url = URL.createObjectURL(file);
        f = await inspect(file);
        idle();
      }
      if (!f?.video) throw new Error('no picture');
      facts = f;
      // Without a good size of its own, the largest ready-made one that makes a real difference.
      const fits = SIZES.map(([n]) => n).filter((n) => n * 1e6 < piece.file.size * 0.7);
      megabytes = smart(f) || (fits.length ? Math.min(25, fits.at(-1)!) : Math.max(0.1, Math.round((piece.file.size / 1e6) * 5) / 10));
    } catch (e) {
      idle();
      if (!isAbort(e)) console.warn(e);
      failed = isAbort(e) ? 'Opening the file was cancelled.' : e instanceof Error && 'hint' in e ? `${e.message} ${e.hint ?? ''}` : 'This video could not be opened. It may be damaged.';
    }
  })();

  const limit = $derived(megabytes > 0 ? Math.round(megabytes * 1e6) : 0);
  const p = $derived(facts && limit ? plan(facts, limit, mute) : null);
  const key = $derived(`${limit}|${mute}`);
  const ready = $derived(result?.key === key);
  const small = $derived(limit >= piece.file.size && !mute);
  const LOOKS: [number, string][] = [[0.86, 'Hard to tell from the original'], [0.66, 'Looks good'], [0.45, 'A bit soft'], [0.27, 'Clearly softer'], [0, 'Rough. A shorter video would look better']];
  const look = $derived(LOOKS.find(([n]) => (p?.look ?? 0) >= n)![1]);
  const needle = Spring.of(() => p?.look ?? 0, { stiffness: 0.12, damping: 0.55 });

  async function start() {
    error = '';
    const k = key;
    try {
      const out = await shrink(source, facts!, limit, mute, context());
      if (result) URL.revokeObjectURL(result.url);
      result = { file: out.files[0], url: URL.createObjectURL(out.files[0].blob), key: k, notes: out.notes, width: out.plan.width, height: out.plan.height };
      showing = 'after';
      bench.unsaved = true;
      bench.announcement = `Compressed to ${fileSize(out.files[0].blob.size)}`;
      track('convert', { conversion: `${tool.slug}-${piece.format}`, result: 'done' });
    } catch (e) {
      if (isAbort(e)) return;
      console.warn(e);
      track('convert', { conversion: `${tool.slug}-${piece.format}`, result: 'failed' });
      error = e instanceof Error && 'hint' in e ? `${e.message} ${e.hint ?? ''}` : 'Something went wrong. Try again, or pick another size.';
    } finally {
      idle();
    }
  }
  /** Both versions stop and start at the same moment, so they can be compared. */
  let player = $state<HTMLVideoElement>();
  let moment = 0;
  function swap(to: 'before' | 'after') { moment = player?.currentTime ?? 0; showing = to; }
</script>

<ToolShell {tool} note={piece.file.name}>
  {#if failed}<p class="blank" role="alert">{failed}</p>
  {:else if !facts}<div class="blank">{#if step}<div class="wide"><p>This kind of video takes an extra step to open.</p><Working {...step} cancel={() => stop.abort()} /></div>{:else}Opening {piece.file.name}…{/if}</div>
  {:else}
    <div class="cols">
      <div class="main">
        <!-- svelte-ignore a11y_media_has_caption -->
        <video bind:this={player} src={showing === 'after' && result ? result.url : url} controls playsinline preload="metadata" style:aspect-ratio="{facts.video!.width} / {facts.video!.height}" onloadedmetadata={() => { if (moment && player) player.currentTime = moment; }}></video>
        {#if result}
          <div class="chips two">
            <button class={{ on: showing === 'before' }} aria-pressed={showing === 'before'} onclick={() => swap('before')}>Before, {fileSize(piece.file.size)}</button>
            <button class={{ on: showing === 'after' }} aria-pressed={showing === 'after'} onclick={() => swap('after')}>After, {fileSize(result.file.blob.size)}</button>
          </div>
        {/if}
      </div>
      <div class="side">
        <SizeSheet before={piece.file.size} after={ready ? result!.file.blob.size : Math.min(limit || piece.file.size, piece.file.size)} />
        <div class="field"><span id="limit">Largest size in MB</span>
          <input type="number" min="0.1" step="any" bind:value={megabytes} aria-labelledby="limit" data-testid="limit" />
          <div class="chips sizes">{#if best}<button class={{ on: megabytes === best }} onclick={() => (megabytes = best)}>{best} MB<small>Still looks good</small></button>{/if}{#each SIZES.filter(([n]) => n * 1e6 < piece.file.size) as [n, name] (n)}<button class={{ on: megabytes === n }} onclick={() => (megabytes = n)}>{n} MB{#if name}<small>{name}</small>{/if}</button>{/each}</div>
        </div>
        <label class="mute"><input type="checkbox" bind:checked={mute} /> Remove the sound</label>
        {#if p && !small}
          <div class="look">
            <svg viewBox="0 0 200 26" aria-hidden="true"><path class="scale" d="M0 26L200 26V4z" /><path class="scale on" d="M0 26L200 26V4z" style:clip-path="inset(0 {100 - needle.current * 100}% 0 0)" /><path class="pin" d="M{needle.current * 200} 0v26" /></svg>
            <p><b>{look}</b></p>
            <p class="muted num">{p.width} × {p.height}, {p.fps} frames a second, {clockTime(facts.duration, 0)} long</p>
          </div>
        {/if}
        {#if small}<p class="muted">The video is {fileSize(piece.file.size)} already, so it fits.</p>{/if}
        {#each ready ? result!.notes : [] as n (n)}<p class="muted">{n}.</p>{/each}
      </div>
    </div>
    {#if error}<p class="bad" role="alert">{error}</p>{/if}
    {#if step}<Working {...step} cancel={() => stop.abort()} />
    {:else if ready}<Finish {tool} make={() => [result!.file]} zip={piece.base} gives="mp4" label="Download MP4" aside={`${fileSize(result!.file.blob.size)}, ${result!.width} × ${result!.height}`} />
    {:else}<div class="dock"><button class="btn go big" disabled={!limit || small} onclick={start} data-testid="start">Compress to {megabytes || '…'} MB</button></div>{/if}
  {/if}
</ToolShell>

<style>
  video { display: block; width: 100%; max-height: var(--stage); background: #0b0d0c; border-radius: var(--r); }
  .two { display: grid; grid-template-columns: 1fr 1fr; }
  .sizes { margin-top: var(--s2); }
  .sizes button { display: grid; align-content: center; min-height: 3rem; line-height: 1.15; }
  .sizes small { font-weight: 400; opacity: 0.75; }
  .mute { display: flex; align-items: center; gap: var(--s2); font-weight: 600; cursor: pointer; }
  .mute input { width: 1.25rem; height: 1.25rem; margin: 0; accent-color: var(--ink); }
  .look { display: grid; gap: var(--s1); }
  .look svg { width: 100%; overflow: visible; margin-bottom: var(--s1); }
  .scale { fill: var(--line); } .scale.on { fill: var(--hue); } .pin { stroke: var(--ink); stroke-width: 3; }
  .big { justify-self: start; min-height: 3.25rem; padding-inline: 1.6rem; font-size: 1.1rem; font-weight: 700; }
  .big:disabled { opacity: 0.5; cursor: default; }
  .bad { color: var(--bad); }
  .blank { display: grid; place-items: center; min-height: 15rem; padding: var(--s5); background: var(--card); border: 1px solid var(--line); border-radius: var(--r); color: var(--muted); }
  .wide { display: grid; gap: var(--s4); width: min(32rem, 100%); color: var(--ink); }
  @media (max-width: 40rem) { .big { width: 100%; } }
</style>
