<script lang="ts">
  import { SITE } from '../lib/site.ts';
  import ContactWays from './ContactWays.svelte';
</script>

<article class="text" id="contact">
  <h1>Contact us</h1>
  <p class="lead">Did a file not convert, is a format missing, or do you have a question? {SITE.email ? 'Write an email or use one of the forms.' : 'Use one of the forms.'}</p>
  <ContactWays />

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
