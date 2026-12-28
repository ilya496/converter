<script lang="ts">
  import { ADS, adsLive, ANALYTICS, SITE } from '../lib/site.ts';
</script>

<article class="text">
  <h1>Privacy</h1>
  <p class="lead">Your files never leave your device. This page explains that, and the few things that do involve a server or other companies.</p>

  <h2>Your files</h2>
  <p>Files are opened, converted and saved by your own browser. They are not sent to this site or to anyone else, so nobody here can see, store or recover them. They are gone from the page as soon as you close it. The same goes for signatures you draw and passwords you type to open a PDF.</p>

  <h2>What is stored on your device</h2>
  <p>Your browser keeps a copy of the website itself, so that it opens faster and works offline. That copy never contains your files. You can delete it by clearing this site’s data in your browser settings.</p>
  {#if ANALYTICS}
    <p>It also remembers your answer to the question about statistics, for 180 days. If you ask the signing tool to remember your signature, that picture is kept here too, until you remove it. Cookies are only set if you allow them, as described below. {SITE.name} has no accounts.</p>

    <h2>Statistics</h2>
    <p>If you allow it, this site uses Google Analytics to learn how many people visit, how long they stay and which tools they use. Until you allow it, nothing is requested from Google Analytics and it sets no cookies.</p>
    <p>Google Analytics then receives the pages you open here, the site that brought you, your browser, device type, language and rough location, how long a page was in view, and the steps you take with a tool. These steps are: that files were chosen or could not be used, the name of the conversion or tool and whether it worked, and that the result was saved, copied or shared, each with the format, for example “HEIC to JPG, done”. It never receives your files, their names or what is in them. Your IP address reaches Google with each message, as with any website.</p>
    <p>It recognizes a returning browser by two cookies, “_ga” and “_ga_{ANALYTICS.slice(2)}”, which last up to 180 days after your last visit. Google keeps the details of single visits for up to 14 months and may process them in the United States. The advertising features of Google Analytics are turned off here. Read <a href="https://policies.google.com/technologies/partner-sites">how Google uses data from sites that use its services</a>.</p>
    <p>The legal basis is your consent. You can take it back at any time with “Cookie choices” at the bottom of the page, which stops the counting and deletes the cookies. The converter works the same either way.</p>
  {:else}
    <p>{SITE.name} does not set cookies of its own, has no accounts and does not measure what you do here.</p>
  {/if}

  <h2>Short links</h2>
  <p>The <a href="/url-shortener">link shortener</a> is the one tool that needs a server. When you shorten a link, the long address, the short name, the time and the number of times it is opened are stored at Cloudflare. Who opens it is not stored. Anyone who has the short link can see where it leads, so do not shorten links that are secret.</p>
  <p>To stop misuse, the server counts how many links are made from one internet connection. For that it keeps a scrambled form of your IP address until the next day. It also asks Cloudflare’s name service whether the website is known for scams or viruses. It sends the name of the website, but not the rest of the link.</p>
  <p>Links stay until you turn them off. The long address is then erased, and only the name is kept, so that nobody else can take it over. The list of your links, with the keys to turn them off, is kept in your browser. If it is gone, {#if SITE.email}write to <a href="mailto:{SITE.email}">{SITE.email}</a>{:else}write to us{/if} to have a link removed. The legal basis is our legitimate interest in providing the links you ask for and preventing misuse.</p>

  <h2>Delivering the website</h2>
  <p>The website is delivered by <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare</a>. Like any web host, it receives your IP address, your browser type and the address of the page you open. It uses them to send you the page and to protect the site from attacks.</p>

  <h2>On other websites</h2>
  <p>Other websites can show a {SITE.name} converter on their own pages. There, too, your browser does the converting, and {SITE.name} never receives your files. If the converter is part of a form, that website gets the finished files when you send the form, and its own privacy rules apply to them. Cloudflare delivers the converter as described above. It has no ads or statistics and sets no cookies.</p>

  {#if ADS.client}
    <h2>Ads</h2>
    <p>{adsLive ? 'Ads pay for this site. They come from Google AdSense.' : 'There are no ads on this site yet. When there are, they will come from Google AdSense, and the following will apply.'} This site never passes your files or their names to Google.</p>
    <p>Google and its partners may store and read cookies on your device, and may use your IP address and similar identifiers, to show ads, limit how often you see them and measure how well they work. They may also use your visits to this and other websites to choose ads for you.</p>
    <p>In the European Economic Area, the United Kingdom and Switzerland, you are asked before personalized ads are shown. You can change your answer at any time with “Privacy choices” at the bottom of the page.</p>
    <p>Read <a href="https://policies.google.com/technologies/partner-sites">how Google uses data from sites that use its services</a>, or turn off personalized ads in <a href="https://myadcenter.google.com/">Google’s My Ad Center</a>.</p>
  {/if}

  <h2>When you contact us</h2>
  <p>The buttons on the <a href="/contact">contact page</a> open a form on <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub</a>. What you write there is public.{#if SITE.email}{' '}If you write to {SITE.email}, your message and address are used only to answer you.{/if}</p>

  <h2>Your rights</h2>
  <p>Depending on where you live, you may have the right to see, correct or delete data about you, or to complain to your data protection authority. {ANALYTICS ? 'This site only holds such data if you allowed statistics, made a short link or have written to it.' : 'This site holds no such data unless you have made a short link or written to it.'}</p>
  <p>{#if SITE.owner}This site is run by {SITE.owner}.{' '}{/if}{#if SITE.email}Questions about privacy: <a href="mailto:{SITE.email}">{SITE.email}</a>.{:else}For questions about privacy, use the <a href="/contact">contact page</a>.{/if}</p>
  <p class="muted">Last changed on 28 December 2026.</p>
</article>

<style>
  article { max-width: 65ch; }
</style>
