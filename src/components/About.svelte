<script lang="ts">
  import { allPairs } from '../lib/pairs.ts';
  import { adsLive, SITE } from '../lib/site.ts';
  import { TOOLS } from '../lib/tools.ts';
</script>

<article class="text" id="about">
  <h1>About {SITE.name}</h1>
  <p class="lead">{SITE.name} converts files and edits PDFs, pictures, videos and sound inside your browser. Your files stay on your device.</p>

  <h2>Why it works this way</h2>
  <p>Most converter sites upload your file, convert it on their computer and send it back. For a contract, a scan of a passport or a family video, that means trusting somebody you do not know with a copy.</p>
  <p>{SITE.name} sends you the converter instead. Your browser downloads the programs that do the work and runs them on your own device. You can check this yourself: open your browser’s network tab while a file converts, and you will see none of it being sent.</p>
  <p>There is also no waiting for an upload, and the site opens without a connection after your first visit. Any kind of conversion you have used before keeps working offline too.</p>

  <h2>What you can do here</h2>
  <p>There are <a href="/conversions">{allPairs().length} conversions</a> between image, video, audio, document and data formats, and <a href="/#tools">{TOOLS.length} tools</a>, for example to <a href="/merge-pdf">merge PDFs</a>, <a href="/sign-pdf">sign them</a>, <a href="/compress-image">make pictures smaller</a>, <a href="/image-upscaler">make them larger</a> or <a href="/remove-background">remove a background</a>.</p>
  <p>Some formats cannot hold everything that another one can. Below each converter, “What changes in the file” tells you what to expect before you start.</p>
  <p>One tool works differently. The <a href="/url-shortener">link shortener</a> has to store your links on a server, or they would not open for anybody else. The <a href="/privacy">privacy page</a> explains what is stored.</p>

  <h2>What it costs</h2>
  <p>Nothing. There are no watermarks, no accounts and no cap on the number of files. A finished video can have up to 4 GB, or 2 GB for older formats such as AVI, because browsers cannot hold more. {adsLive ? 'Ads pay for the site.' : 'There are no ads yet. Later, ads are meant to pay for the site.'} They never get your files or their names.</p>

  <h2>Who makes it</h2>
  <p>{#if SITE.owner}{SITE.name} is run by {SITE.owner}.{' '}{/if}The code is <a href={SITE.repo}>open on GitHub</a> under the MIT license, so anyone can read how it works.</p>
  <p>It builds on the work of others. Video and audio use <a href="https://github.com/ffmpegwasm/ffmpeg.wasm">FFmpeg</a> (GPL), iPhone photos <a href="https://github.com/hoppergee/heic-to">heic-to</a> (LGPL), text recognition <a href="https://github.com/naptha/tesseract.js">Tesseract</a> (Apache 2.0), cutouts <a href="https://github.com/ZhengPeng7/BiRefNet">BiRefNet</a> (MIT) and the upscaler <a href="https://github.com/xinntao/Real-ESRGAN">Real-ESRGAN</a> (BSD). The last two come with <a href="/licenses.txt">their license texts</a>.</p>
</article>
