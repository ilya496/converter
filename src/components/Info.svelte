<script lang="ts">
  import type { Snippet } from 'svelte';
  import { adsLive, SITE } from '../lib/site.ts';

  let { ad }: { ad?: Snippet } = $props();

  const report = `${SITE.repo}/issues/new?${new URLSearchParams({
    title: 'Problem: ',
    body: 'Converting from:\nConverting to:\nBrowser:\n\nWhat happened, and what the page said:\n\n(Issues are public, so please do not attach private files.)\n',
  })}`;
  const request = `${SITE.repo}/issues/new?${new URLSearchParams({ title: 'New format: ', body: 'Convert from:\nConvert to:\nWhat you would use it for:\n' })}`;
</script>

<section id="about" aria-labelledby="about-title">
  <h2 id="about-title">About</h2>
  <p class="lead">Most converter sites upload your file, convert it on their computer and send it back. {SITE.name} does the work on yours, inside the browser.</p>
  <div class="facts">
    <div>
      <h3>Nothing is uploaded</h3>
      <p>No server ever receives your files. You can check this yourself: open your browser’s network tab while a file converts, and you will see none of it being sent.</p>
    </div>
    <div>
      <h3>Works offline</h3>
      <p>After your first visit the site opens without a connection. Any kind of conversion you have used before keeps working too.</p>
    </div>
    <div>
      <h3>Free, without limits</h3>
      <p>There is no account and no cap on the number or size of files. Very large ones depend on how much memory your device has.{adsLive ? ' Ads pay for the site.' : ''}</p>
    </div>
    <div>
      <h3>Open source</h3>
      <p>
        The code is <a href={SITE.repo}>on GitHub</a> under the MIT license. Video and audio use <a href="https://github.com/ffmpegwasm/ffmpeg.wasm">FFmpeg</a> (GPL),
        iPhone photos <a href="https://github.com/hoppergee/heic-to">heic-to</a> (LGPL), text recognition <a href="https://github.com/naptha/tesseract.js">Tesseract</a> (Apache 2.0)
        and cutouts <a href="https://github.com/ZhengPeng7/BiRefNet">BiRefNet</a> (MIT).
      </p>
    </div>
  </div>
</section>

{@render ad?.()}

<section id="contact" aria-labelledby="contact-title">
  <h2 id="contact-title">Contact</h2>
  <p class="lead">Did a file not convert, or is a format missing? Say which formats you used, which browser, and what the page told you.</p>
  <div class="ways">
    <a class="btn" href={report} target="_blank" rel="noopener">Report a problem</a>
    <a class="btn" href={request} target="_blank" rel="noopener">Ask for a format</a>
    {#if SITE.email}<a class="btn" href="mailto:{SITE.email}">{SITE.email}</a>{/if}
  </div>
  <p class="small">{SITE.email ? 'The first two' : 'Both'} open a form on GitHub, which needs a free account. What you write there is public.</p>
</section>

<style>
  section { display: grid; gap: var(--s4); padding-top: var(--s6); border-top: 1px solid var(--line); scroll-margin-top: var(--s4); }
  h2 { font-size: 1.6rem; font-weight: 750; letter-spacing: -0.01em; }
  .lead { max-width: 60ch; font-size: 1.1rem; }
  .facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: var(--s5) var(--s7); margin-top: var(--s2); }
  h3 { margin-bottom: var(--s1); font-size: 1.05rem; font-weight: 700; }
  .facts p { max-width: 55ch; color: var(--muted); }
  .facts a { color: var(--ink); }
  .ways { display: flex; flex-wrap: wrap; gap: var(--s3); }
  .small { color: var(--muted); font-size: 0.95rem; }
</style>
