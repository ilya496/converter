<script lang="ts">
  import { saveAll } from '../lib/download.ts';
  import { qrOf, qrPng, qrSvg } from '../lib/qr.ts';
  import Icon from './Icon.svelte';

  let { text, name }: { text: string; name: string } = $props();
  const code = $derived(qrOf(text));
  const save = async (kind: 'png' | 'svg') => saveAll([{ name: `${name} QR code.${kind}`, blob: kind === 'svg' ? qrSvg(code) : await qrPng(code) }], name);
</script>

<figure>
  <svg viewBox="0 0 {code.size} {code.size}" shape-rendering="crispEdges" role="img" aria-label="QR code for {text}"><path d={code.path} /></svg>
  <figcaption>
    <button onclick={() => save('png')}><Icon name="down" size={18} />PNG</button>
    <button onclick={() => save('svg')}><Icon name="down" size={18} />SVG, for print</button>
  </figcaption>
</figure>

<style>
  @property --shown { syntax: '<percentage>'; inherits: false; initial-value: 170%; }
  figure { display: grid; justify-items: center; gap: var(--s1); width: min(13.5rem, 100%); margin: 0; background: #fff; color: #17201d; clip-path: polygon(0 0, calc(100% - 1.4rem) 0, 100% 1.4rem, 100% 100%, 0 100%); }
  /* The code opens from the folded corner. */
  svg[role] { width: 100%; animation: open 0.7s 0.25s ease-out backwards; mask-image: radial-gradient(circle at 100% 0, #000 calc(var(--shown) - 25%), transparent var(--shown)); }
  @keyframes open { from { --shown: 0%; } to { --shown: 170%; } }
  figcaption { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 var(--s4); padding: 0 var(--s3) var(--s2); }
  button { display: inline-flex; align-items: center; gap: var(--s1); min-height: 2.5rem; padding: 0; border: 0; background: none; font-size: 0.95rem; font-weight: 600; cursor: pointer; }
  button:hover { text-decoration: underline; text-underline-offset: 0.2em; }
</style>
