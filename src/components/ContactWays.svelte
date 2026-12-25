<script lang="ts">
  /** The buttons for writing to us, in the Contact section of every page and on the contact page. */
  import { SITE } from '../lib/site.ts';

  const report = `${SITE.repo}/issues/new?${new URLSearchParams({
    title: 'Problem: ',
    body: 'Converting from:\nConverting to:\nBrowser:\n\nWhat happened, and what the page said:\n\n(Issues are public, so please do not attach private files.)\n',
  })}`;
  const request = `${SITE.repo}/issues/new?${new URLSearchParams({ title: 'New format: ', body: 'Convert from:\nConvert to:\nWhat you would use it for:\n' })}`;
</script>

<div>
  <a class="btn" href={report} target="_blank" rel="noopener">Report a problem</a>
  <a class="btn" href={request} target="_blank" rel="noopener">Ask for a format</a>
  {#if SITE.email}<a class="btn" href="mailto:{SITE.email}">{SITE.email}</a>{/if}
</div>
<p>{SITE.email ? 'The first two' : 'Both'} open a form on GitHub, which needs a free account. What you write there is public.</p>

<style>
  div { display: flex; flex-wrap: wrap; gap: var(--s3); }
  p { color: var(--muted); font-size: 0.95rem; }
</style>
