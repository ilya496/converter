<script lang="ts">
  /** Takes the sound out of a video. The picture is copied as it is, so it takes a moment and loses nothing. */
  import { untrack } from 'svelte';
  import Finish from '../components/Finish.svelte';
  import Icon from '../components/Icon.svelte';
  import ToolShell from '../components/ToolShell.svelte';
  import Working from '../components/Working.svelte';
  import { bench, type ToolProps } from '../lib/bench.svelte.ts';
  import { silence } from '../lib/engines/clip.ts';
  import { formatFromExt, FORMATS } from '../lib/formats.ts';
  import { fileSize } from '../lib/format-text.ts';
  import { track } from '../lib/track.ts';
  import { isAbort, type OutFile } from '../lib/types.ts';

  let { tool, pieces }: ToolProps = $props();
  const piece = untrack(() => pieces[0]);

  let step = $state<{ stage: string; progress: number | null } | null>({ stage: 'Opening file', progress: null });
  let result = $state.raw<{ file: OutFile; url: string; copied: boolean } | null>(null);
  let problem = $state('');
  /** The browser cannot play every kind of video. Saving works all the same. */
  let plays = $state(true);
  const stop = new AbortController();
  $effect(() => () => { stop.abort(); if (result) URL.revokeObjectURL(result.url); });

  void (async () => {
    const count = (result: 'done' | 'failed') => track('convert', { conversion: `${tool.slug}-${piece.format}`, result });
    try {
      const out = await silence(piece, { signal: stop.signal, report: (stage, progress = null) => { step = { stage, progress }; bench.progress = progress; } });
      result = { file: out.files[0], url: URL.createObjectURL(out.files[0].blob), copied: out.copied };
      bench.unsaved = true;
      bench.announcement = 'The sound is gone. The video is ready to save.';
      count('done');
    } catch (e) {
      if (isAbort(e)) { problem = 'Stopped.'; return; }
      console.warn(e);
      count('failed');
      problem = e instanceof Error && 'hint' in e ? `${e.message} ${e.hint ?? ''}` : 'This video could not be opened. It may be damaged.';
    } finally {
      step = null;
      bench.progress = null;
    }
  })();
  const format = $derived(result ? (formatFromExt(result.file.name) ?? 'mp4') : 'mp4');
</script>

<ToolShell {tool} note={piece.file.name}>
  {#if problem}<p class="blank" role="alert">{problem}</p>
  {:else if result}
    <div class="stage">
      {#if plays}
        <!-- svelte-ignore a11y_media_has_caption -->
        <video src={result.url} controls playsinline preload="metadata" onerror={() => (plays = false)}></video>
      {:else}<p class="blank">The browser cannot show this kind of video, but it is ready to save.</p>{/if}
      <p class="badge"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" /><path class="cross" pathLength="1" d="M16 9l6 6M22 9l-6 6" /></svg>No sound</p>
    </div>
    <p class="muted"><Icon name="check" size={18} />{result.copied ? 'The picture was copied as it is, so nothing was lost.' : `This kind of file had to be converted to ${FORMATS[format].label}.`}</p>
    <Finish {tool} make={() => [result!.file]} zip={piece.base} gives={format} label="Download without sound" aside={`${fileSize(piece.file.size)} before, ${fileSize(result.file.blob.size)} now`} />
  {:else if step}<div class="blank"><div class="wide"><Working {...step} cancel={() => stop.abort()} /></div></div>{/if}
</ToolShell>

<style>
  .stage { position: relative; display: grid; }
  video { display: block; width: 100%; max-height: min(34rem, calc(100svh - 17rem)); min-height: 12rem; background: #0b0d0c; border-radius: var(--r); }
  .badge { position: absolute; top: var(--s3); left: var(--s3); display: flex; align-items: center; gap: var(--s2); padding: 0.3rem 0.8rem 0.3rem 0.6rem; background: #ffd21f; color: #17201d; font-weight: 700; clip-path: polygon(0 0, calc(100% - 0.6rem) 0, 100% 0.6rem, 100% 100%, 0 100%); }
  .cross { stroke-dasharray: 1; animation: cross 0.5s 0.15s backwards; }
  @keyframes cross { from { stroke-dashoffset: 1; } }
  .muted { display: flex; align-items: center; gap: var(--s2); }
  .blank { display: grid; place-items: center; min-height: 15rem; padding: var(--s5); background: var(--card); border: 1px solid var(--line); border-radius: var(--r); color: var(--muted); }
  .wide { width: min(32rem, 100%); color: var(--ink); }
</style>
