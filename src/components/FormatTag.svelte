<script lang="ts">
  import { FORMATS } from '../lib/formats.ts';
  let { format, size = 'm' }: { format: string; size?: 's' | 'm' | 'l' } = $props();
  const f = $derived(FORMATS[format]);
</script>

<span class="tag {size}" style:--hue="var(--{f.kind})">{f.label === 'Markdown' ? 'MD' : f.label}</span>

<style>
  .tag {
    --fold: 0.5em;
    position: relative; display: inline-grid; place-items: center; flex: none;
    min-width: 3.6em; padding: 0.42em 0.8em 0.36em 0.6em;
    background: var(--hue); color: #fff; line-height: 1;
    font-weight: 750; font-stretch: 118%; letter-spacing: 0.01em; white-space: nowrap;
    clip-path: polygon(0 0, calc(100% - var(--fold)) 0, 100% var(--fold), 100% 100%, 0 100%);
  }
  .tag::after {
    content: ''; position: absolute; top: 0; right: 0; width: var(--fold); height: var(--fold);
    background: rgb(255 255 255 / 0.45); clip-path: polygon(0 0, 100% 100%, 0 100%);
  }
  .s { font-size: 0.75rem; }
  .m { font-size: 0.875rem; }
  .l { font-size: clamp(1.5rem, 5vw, 2.5rem); }
</style>
