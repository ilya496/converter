<script lang="ts">
  import { SITE } from '../lib/site.ts';

  const report = `${SITE.repo}/issues/new?${new URLSearchParams({
    title: 'Problem: ',
    body: 'Converting from:\nConverting to:\nBrowser:\n\nWhat happened, and what the page said:\n\n(Issues are public, so please do not attach private files.)\n',
  })}`;
  const request = `${SITE.repo}/issues/new?${new URLSearchParams({ title: 'New format: ', body: 'Convert from:\nConvert to:\nWhat you would use it for:\n' })}`;
</script>

<article class="text" id="contact">
  <h1>Contact us</h1>
  <p class="lead">Did a file not convert, is a format missing, or do you have a question? {SITE.email ? 'Write an email or use one of the forms.' : 'Use one of the forms.'}</p>
  <div class="ways">
    <a class="btn" href={report} target="_blank" rel="noopener">Report a problem</a>
    <a class="btn" href={request} target="_blank" rel="noopener">Ask for a format</a>
    {#if SITE.email}<a class="btn" href="mailto:{SITE.email}">{SITE.email}</a>{/if}
  </div>
  <p class="muted">{SITE.email ? 'The first two' : 'Both'} open a form on GitHub, which needs a free account. What you write there is public.</p>

  <h2>If something went wrong</h2>
  <p>Say which formats you used, which browser and device you have, and what the page told you. Your files never reach us, so we cannot look at the one that failed. Please do not send private files.</p>

  <h2>Short links</h2>
  <p>{#if SITE.email}To report a short link that leads to a scam or something harmful, send the short link to <a href="mailto:{SITE.email}?subject=Bad%20short%20link">{SITE.email}</a>.{:else}To report a short link that leads to a scam or something harmful, use “Report a problem”.{/if} You can turn off your own links on the <a href="/url-shortener">link shortener’s page</a>, in the browser you made them with.</p>

  <h2>Privacy</h2>
  <p>The <a href="/privacy">privacy page</a> explains what this site stores and what it does not.{#if SITE.email}{' '}If it leaves something open, or you want to use your rights, write to the same address.{/if}</p>

  {#if SITE.owner}
    <h2>Who you are writing to</h2>
    <p>{SITE.name} is run by {SITE.owner}. <a href="/about">More about the site</a></p>
  {/if}
</article>

<style>
  .ways { display: flex; flex-wrap: wrap; gap: var(--s3); }
</style>
