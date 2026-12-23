<script lang="ts">
  import { TOOLS } from '../lib/tools.ts';
  import ToolArt from './ToolArt.svelte';
</script>

<section id="tools" aria-labelledby="tools-title">
  <h2 id="tools-title">Tools</h2>
  <ul>
    {#each TOOLS as t (t.slug)}
      <li>
        <a class="art-host" href="/{t.slug}" style:--hue="var(--{t.kind})">
          <span class="scene"><ToolArt slug={t.slug} /></span>
          <b>{t.name}</b><span class="what">{t.card}</span>
        </a>
      </li>
    {/each}
  </ul>
</section>

<style>
  section { display: grid; gap: var(--s5); scroll-margin-top: var(--s4); }
  h2 { font-size: 1.6rem; font-weight: 750; letter-spacing: -0.01em; }
  ul { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--s4); }
  li { display: grid; }
  a {
    --cut: 1.4rem;
    position: relative; display: grid; align-content: start; gap: var(--s1); padding: var(--s3) var(--s4) var(--s4);
    background: var(--card); text-decoration: none; clip-path: polygon(0 0, calc(100% - var(--cut)) 0, 100% var(--cut), 100% 100%, 0 100%);
    transition: background 0.15s;
  }
  a::after { content: ''; position: absolute; top: 0; right: 0; width: var(--cut); height: var(--cut); background: var(--line); clip-path: polygon(0 0, 100% 100%, 0 100%); transition: background 0.15s; }
  a:hover::after, a:focus-visible::after { background: var(--go); }
  a:focus-visible { outline-offset: -3px; }
  .scene { display: grid; place-items: center; width: min(8.5rem, 82%); aspect-ratio: 3 / 2; margin: var(--s2) auto var(--s3); }
  b { font-size: 1.05rem; font-weight: 700; font-stretch: 110%; }
  .what { color: var(--muted); font-size: 0.95rem; }
  a:hover b { text-decoration: underline; text-underline-offset: 0.2em; }
  @media (max-width: 56rem) { ul { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  @media (max-width: 40rem) { ul { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3); } a { padding: var(--s2) var(--s3) var(--s3); } }
</style>
