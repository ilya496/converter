<script lang="ts">
  import { ADS, adsLive, SITE } from '../lib/site.ts';
</script>

<article>
  <h1>Privacy</h1>
  <p class="lead">Your files never leave your device. This page explains that, and the few things that do involve other companies.</p>

  <h2>Your files</h2>
  <p>Files are opened, converted and saved by your own browser. They are not sent to this site or to anyone else, so nobody here can see, store or recover them. They are gone from the page as soon as you close it.</p>

  <h2>What is stored on your device</h2>
  <p>Your browser keeps a copy of the website itself, so that it opens faster and works offline. That copy never contains your files. You can delete it by clearing this site’s data in your browser settings.</p>
  <p>{SITE.name} does not set cookies of its own, has no accounts and does not measure what you do here.</p>

  <h2>Delivering the website</h2>
  <p>The website is delivered by <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare</a>. Like any web host, it receives your IP address, your browser type and the address of the page you open. It uses them to send you the page and to protect the site from attacks.</p>

  {#if ADS.client}
    <h2>Ads</h2>
    <p>{adsLive ? 'Ads pay for this site. They come from Google AdSense.' : 'There are no ads on this site yet. When there are, they will come from Google AdSense, and the following will apply.'} This site never passes your files or their names to Google.</p>
    <p>Google and its partners may store and read cookies on your device, and may use your IP address and similar identifiers, to show ads, limit how often you see them and measure how well they work. They may also use your visits to this and other websites to choose ads for you.</p>
    <p>In the European Economic Area, the United Kingdom and Switzerland, you are asked before personalized ads are shown. You can change your answer at any time with “Privacy choices” at the bottom of the page.</p>
    <p>Read <a href="https://policies.google.com/technologies/partner-sites">how Google uses data from sites that use its services</a>, or turn off personalized ads in <a href="https://myadcenter.google.com/">Google’s My Ad Center</a>.</p>
  {/if}

  <h2>When you contact us</h2>
  <p>The buttons in the Contact section open a form on <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub</a>. What you write there is public.{#if SITE.email}{' '}If you write to {SITE.email}, your message and address are used only to answer you.{/if}</p>

  <h2>Your rights</h2>
  <p>Depending on where you live, you may have the right to see, correct or delete data about you, or to complain to your data protection authority. This site holds no such data unless you have written to it.</p>
  <p>{#if SITE.owner}This site is run by {SITE.owner}.{' '}{/if}{#if SITE.email}Questions about privacy: <a href="mailto:{SITE.email}">{SITE.email}</a>.{:else}For questions about privacy, use the Contact section below.{/if}</p>
  <p class="muted">Last changed on 23 December 2026.</p>
</article>

<style>
  article { display: grid; gap: var(--s3); max-width: 65ch; }
  h1 { font-size: clamp(2rem, 5vw, 3rem); font-weight: 780; letter-spacing: -0.02em; }
  .lead { font-size: 1.1rem; }
  h2 { margin-top: var(--s4); font-size: 1.25rem; font-weight: 750; }
  .muted { color: var(--muted); font-size: 0.95rem; }
</style>
