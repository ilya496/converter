<script lang="ts" module>
  const TEXT = ['csv', 'tsv', 'json', 'xml', 'yaml', 'toml', 'md', 'txt', 'html'];
  const IMAGE = ['jpg', 'png', 'webp', 'avif', 'gif', 'bmp', 'ico'];
  const VIDEO = ['mp4', 'webm'];
  const AUDIO = ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'opus'];
  export const canPreview = (t: string) => [TEXT, IMAGE, VIDEO, AUDIO].some((x) => x.includes(t));
  const LIMIT = 6000;
  const PAGE = 24;
</script>

<script lang="ts">
  import { save } from '../lib/download.ts';
  import { fileSize } from '../lib/format-text.ts';
  import type { Job } from '../lib/store.svelte.ts';
  import { trackResult } from '../lib/track.ts';
  import type { OutFile } from '../lib/types.ts';

  let { job }: { job: Job } = $props();
  let shown = $state(PAGE);
  let copied = $state(false);
  let copyFailed = $state(false);
  const t = $derived(job.target);
  const files = $derived(job.files.slice(0, shown));

  /** Object URLs keep their file in memory, so each one is released with the element that shows it. */
  const show = (blob: Blob) => (node: HTMLImageElement | HTMLMediaElement) => {
    const u = URL.createObjectURL(blob);
    node.src = u;
    return () => URL.revokeObjectURL(u);
  };
  async function copy(f: OutFile) {
    try {
      await navigator.clipboard.writeText(await f.blob.text());
      trackResult('copied');
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      copyFailed = true;
    }
  }
</script>

<div class={['preview', { many: job.files.length > 1 }]}>
  {#each files as f (f.name)}
    <figure>
      {#if IMAGE.includes(t)}
        <img {@attach show(f.blob)} alt="Preview of {f.name}" loading="lazy" />
      {:else if VIDEO.includes(t)}
        <!-- svelte-ignore a11y_media_has_caption -->
        <video {@attach show(f.blob)} controls playsinline></video>
      {:else if AUDIO.includes(t)}
        <audio {@attach show(f.blob)} controls></audio>
      {:else}
        {#await f.blob.slice(0, LIMIT).text() then text}
          <pre>{text}{f.blob.size > LIMIT ? '\n…' : ''}</pre>
        {/await}
        {#if job.files.length === 1}
          <button class="btn small" onclick={() => copy(f)}>{copied ? 'Copied' : 'Copy all text'}</button>
          {#if copyFailed}<span class="note">The browser blocked copying. Download the file instead.</span>{/if}
        {/if}
      {/if}
      {#if job.files.length > 1}
        <figcaption><button class="file" onclick={() => save(f)}>{f.name}</button> <span class="num">{fileSize(f.blob.size)}</span></figcaption>
      {/if}
    </figure>
  {/each}
  {#if job.files.length > shown}
    <button class="btn small" onclick={() => (shown += PAGE)}>Show {Math.min(PAGE, job.files.length - shown)} more</button>
  {/if}
</div>

<style>
  .preview { padding-top: var(--s3); }
  .many { display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); gap: var(--s4); align-items: start; }
  figure { margin: 0; min-width: 0; }
  img, video { display: block; max-width: 100%; max-height: 26rem; border: 1px solid var(--line); }
  img { background: repeating-conic-gradient(#d9dedb 0 25%, #fff 0 50%) 0 0 / 16px 16px; }
  .many img { max-height: 14rem; }
  audio { width: min(28rem, 100%); }
  pre { margin: 0 0 var(--s2); padding: var(--s3); max-height: 18rem; overflow: auto; background: var(--well); border: 1px solid var(--line); font: 0.85rem/1.5 ui-monospace, monospace; }
  figcaption { margin-top: var(--s1); font-size: 0.85rem; overflow-wrap: anywhere; }
  .file { padding: 0; border: 0; background: none; text-align: left; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; overflow-wrap: anywhere; }
  figcaption span, .note { color: var(--muted); font-size: 0.85rem; }
</style>
