<script lang="ts">
  /**
   * A small scene for each tool that shows what it does. Yellow is always the part that acts.
   * The scenes stand still until the card around them is pointed at (class "art-host"), or play by themselves with `live`.
   */
  let { slug, live = false }: { slug: string; live?: boolean } = $props();

  /** A sheet of paper with a folded corner, like the format tags and the logo. */
  const sheet = (x: number, y: number, w: number, h: number, f = 10) => `M${x} ${y}h${w - f}l${f} ${f}v${h - f}h${-w}z`;
  const fold = (x: number, y: number, w: number, f = 10) => `M${x + w - f} ${y}l${f} ${f}h${-f}z`;
  /** The mountains of `picture` as the large squares of a picture that is too small. */
  const STAIRS = `M22 70${[7, 6, 5, 4, 5, 6, 5, 4, 4, 6].map((r) => `V${10 + r * 7.5}h7.6`).join('')}V70z`;
  const WAVE = [6, 12, 22, 14, 30, 38, 26, 16, 34, 24, 12, 28, 18, 8];
</script>

{#snippet paper(x: number, y: number, w: number, h: number, cls = 'hue')}
  <path class={cls} d={sheet(x, y, w, h)} /><path class="fold" d={fold(x, y, w)} />
{/snippet}
{#snippet lines(x: number, y: number, widths: number[], gap = 7)}
  {#each widths as w, i}<path class="line" d="M{x} {y + i * gap}h{w}" />{/each}
{/snippet}
{#snippet picture(x: number, y: number, w: number, h: number)}
  <rect class="hue" {x} {y} width={w} height={h} />
  <circle class="soft" cx={x + w * 0.27} cy={y + h * 0.3} r={h * 0.11} />
  <path class="soft" d="M{x} {y + h}l{w * 0.34} {-h * 0.44} {w * 0.2} {h * 0.24} {w * 0.2} {-h * 0.36} {w * 0.26} {h * 0.4}v{h * 0.16}z" />
{/snippet}

<svg class={['art', { live }]} viewBox="0 0 120 80" aria-hidden="true">
  {#if slug === 'merge-pdf'}
    <g class="m-left">{@render paper(16, 14, 40, 52, 'hue pale')}{@render lines(23, 32, [22, 26, 16])}</g>
    <g class="m-right">{@render paper(64, 14, 40, 52)}{@render lines(71, 32, [26, 18, 24])}</g>
    <path class="act stroke m-plus" d="M60 32v16M52 40h16" />
  {:else if slug === 'split-pdf'}
    <g class="s-left"><path class="hue" d="M34 12h25v56H34z" />{@render lines(41, 30, [18, 18, 18, 12])}</g>
    <g class="s-right"><path class="hue" d="M61 12h15l10 10v46H61z" /><path class="fold" d="M76 12l10 10H76z" />{@render lines(61, 30, [18, 14, 18, 8])}</g>
    <path class="act stroke dash s-cut" d="M60 6v70" />
  {:else if slug === 'compress-pdf'}
    <g class="c-sheet">{@render paper(38, 12, 44, 56)}{@render lines(46, 32, [28, 22, 28, 16])}</g>
    <path class="act c-top" d="M30 4h60v6H30z" /><path class="act c-bottom" d="M30 70h60v6H30z" />
  {:else if slug === 'sign-pdf'}
    {@render paper(28, 8, 64, 64)}{@render lines(37, 26, [38, 46, 30])}
    <path class="line" d="M37 62h46" />
    <path class="act stroke ink" pathLength="1" d="M40 58c5-13 9-13 8-5s6-8 9-7-3 9 2 8 6-10 10-9-2 9 4 8 6-3 8-4" />
  {:else if slug === 'image-to-text'}
    {@render paper(28, 8, 64, 64)}
    <path class="line big" d="M38 44l7-20 7 20M40.500 37h9" /><path class="line big" d="M72 31.500v12.500M72 38a5.500 6 0 1 0-.1.1" />
    {@render lines(37, 55, [44, 32])}
    <path class="act o-scan" d="M22 12h76v4H22z" /><path class="glow o-scan" d="M28 16h64v9H28z" />
  {:else if slug === 'compress-image'}
    <rect class="ghost" x="22" y="10" width="76" height="60" />
    <g class="i-small">{@render picture(22, 10, 76, 60)}</g>
    <path class="act stroke i-arrows" d="M14 6l12 9m0-7v7h-8M106 74l-12-9m0 7v-7h8" />
  {:else if slug === 'crop-image'}
    <g class="pale">{@render picture(12, 6, 96, 68)}</g>
    <g class="k-keep">{@render picture(12, 6, 96, 68)}</g>
    <path class="act stroke k-nw" d="M34 32V20h12" /><path class="act stroke k-se" d="M86 48v12H74" />
  {:else if slug === 'resize-image'}
    <rect class="ghost" x="14" y="6" width="92" height="68" />
    <g class="r-pic">{@render picture(14, 6, 92, 68)}<path class="act" d="M97 65h14v14H97zM9 1h14v14H9zM97 1h14v14H97zM9 65h14v14H9z" /></g>
  {:else if slug === 'image-upscaler'}
    <rect class="hue" x="22" y="10" width="76" height="60" />
    <path class="soft" d="{STAIRS}M37.2 17.5h15.2v15h-15.2z" />
    <g class="x-sharp">{@render picture(22, 10, 76, 60)}</g>
    <g class="x-ring"><path class="act stroke" d="M54 54l13 13" style="stroke-width: 7" /><circle class="act stroke" cx="42" cy="42" r="18" /></g>
  {:else if slug === 'remove-background'}
    <defs>
      <pattern id="check" width="10" height="10" patternUnits="userSpaceOnUse"><path class="check" d="M0 0h5v5H0zM5 5h5v5H5z" /></pattern>
    </defs>
    <rect class="card" x="22" y="8" width="76" height="64" /><rect fill="url(#check)" x="22" y="8" width="76" height="64" />
    <g class="b-back"><rect class="hue" x="22" y="8" width="76" height="64" /></g>
    <path class="figure" d="M60 20a11 11 0 1 1 0 22 11 11 0 0 1 0-22zM36 72c0-16 10-25 24-25s24 9 24 25z" />
    <path class="act b-line" d="M96 3h4v74h-4z" />
  {:else if slug === 'compress-video'}
    <g class="v-film"><rect class="hue" x="26" y="14" width="68" height="52" /><path class="soft" d="M52 28l20 12-20 12z" />
      <path class="holes" d="M30 18h5v5h-5zm0 13h5v5h-5zm0 13h5v5h-5zm0 13h5v5h-5zM85 18h5v5h-5zm0 13h5v5h-5zm0 13h5v5h-5zm0 13h5v5h-5z" /></g>
    <path class="act v-left" d="M16 10h6v60h-6z" /><path class="act v-right" d="M98 10h6v60h-6z" />
  {:else if slug === 'trim-video'}
    <rect class="hue pale" x="8" y="22" width="104" height="36" /><path class="holes" d="M34 22h2v36h-2zM60 22h2v36h-2zM86 22h2v36h-2z" />
    <g class="t-keep"><rect class="hue" x="34" y="22" width="52" height="36" /><path class="soft" d="M53 32l14 8-14 8z" /></g>
    <path class="act t-left" d="M27 16h7v48h-7z" /><path class="act t-right" d="M86 16h7v48h-7z" />
  {:else if slug === 'rotate-pdf'}
    <g class="u-sheet">{@render paper(40, 14, 40, 52)}{@render lines(47, 32, [26, 20, 26, 14])}</g>
    <path class="act stroke" d="M84 6a37 37 0 0 1 17 29m-9-6 9 8 7-10" />
  {:else if slug === 'delete-pdf-pages'}
    {@render paper(8, 18, 32, 44)}{@render lines(14, 34, [20, 16, 20])}
    <g class="d-page">{@render paper(44, 18, 32, 44)}{@render lines(50, 34, [20, 18, 12])}</g>
    {@render paper(80, 18, 32, 44)}{@render lines(86, 34, [20, 20, 14])}
    <path class="act stroke d-cross" pathLength="1" d="M49 29l22 22" /><path class="act stroke d-cross" pathLength="1" d="M71 29L49 51" />
  {:else if slug === 'mute-video'}
    <rect class="hue" x="18" y="10" width="84" height="60" /><path class="holes" d="M22 15h5v5h-5zm0 15h5v5h-5zm0 15h5v5h-5zm0 15h5v5h-5zM93 15h5v5h-5zm0 15h5v5h-5zm0 15h5v5h-5zm0 15h5v5h-5z" />
    <path class="figure white" d="M36 33v14h9l12 10V23L45 33z" />
    <path class="line big n-wave" d="M64 32a11 11 0 0 1 0 16" /><path class="line big n-wave" d="M71 26a20 20 0 0 1 0 28" />
    <path class="act stroke n-cross" pathLength="1" d="M66 32l16 16" /><path class="act stroke n-cross" pathLength="1" d="M82 32L66 48" />
  {:else if slug === 'url-shortener'}
    <g class="l-ribbon">{#each { length: 8 }, i}<g class={['l-pleat', { back: i % 2 }]} style:transform-origin="{8 + (i + (i % 2)) * 13}px 40px"><rect class="hue" x={8 + i * 13} y="27" width="13.3" height="26" /><path class="line" d="M{8 + i * 13} 40h13.300" /></g>{/each}</g>
    <path class="act l-end" d={sheet(72, 25, 40, 30, 9)} /><path class="l-end l-line" d="M80 40h20" />
  {:else}
    {#each WAVE as h, i}<path class={['bar', 'stroke', { pale: i < 3 || i > 10 }]} style:--i={i} d="M{14 + i * 7} {40 - h / 2}v{h}" />{/each}
    <path class="act t-left" d="M28 10h5v60h-5z" /><path class="act t-right" d="M88 10h5v60h-5z" />
  {/if}
</svg>

<style>
  .art { display: block; width: 100%; height: auto; overflow: visible; }
  .hue { fill: var(--hue); }
  .pale { opacity: 0.45; }
  .soft { fill: #fff; opacity: 0.5; }
  .card { fill: #fff; }
  .check { fill: #cfd6d2; }
  .holes { fill: var(--card); opacity: 0.85; }
  .fold { fill: #fff; opacity: 0.45; }
  .line { fill: none; stroke: #fff; stroke-width: 2.6; opacity: 0.75; }
  .line.big { stroke-width: 3.4; opacity: 1; }
  .act { fill: var(--go); }
  .act.stroke { fill: none; stroke: var(--go); stroke-width: 4; }
  .act.ink { stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; }
  .dash { stroke-dasharray: 5 4; stroke-width: 3 !important; }
  .glow { fill: var(--go); opacity: 0.25; }
  .ghost { fill: none; stroke: var(--edge); stroke-width: 1.5; stroke-dasharray: 4 3; }
  .figure { fill: var(--go); stroke: #17201d; stroke-width: 0; }
  .bar { stroke: var(--hue); stroke-width: 4; }
  .white { fill: #fff; }
  .d-cross, .n-cross { stroke-dasharray: 1; }
  .l-pleat.back rect { filter: brightness(0.72); }
  .l-line { fill: none; stroke: #17201d; stroke-width: 3.4; }
  g, path { transform-box: view-box; }

  /* Where things stand before anything moves. */
  .m-left { transform: translate(6px, 0) rotate(-3deg); transform-origin: 36px 66px; }
  .m-right { transform: translate(-6px, 0) rotate(3deg); transform-origin: 84px 66px; }
  .m-plus { opacity: 1; }
  .s-left { transform: translate(-5px, 0) rotate(-2deg); transform-origin: 59px 68px; }
  .s-right { transform: translate(5px, 0) rotate(2deg); transform-origin: 61px 68px; }
  .c-sheet { transform: scaleY(0.86); transform-origin: 60px 40px; }
  .c-top { transform: translateY(5px); } .c-bottom { transform: translateY(-5px); }
  .o-scan { transform: translateY(32px); }
  .i-small { transform: scale(0.72); transform-origin: 60px 40px; }
  .r-pic { transform: scale(0.74); transform-origin: 14px 74px; }
  .k-keep { clip-path: inset(14px 22px); }
  .x-sharp { clip-path: circle(18px at 20px 32px); }
  .b-back { clip-path: inset(0 42px 0 0); } .b-line { transform: translateX(-39px); }
  .u-sheet { transform: rotate(-16deg); transform-origin: 60px 40px; }
  .d-page { opacity: 0.45; }
  .n-wave { opacity: 0.35; }
  .l-ribbon { transform: scaleX(0.6); transform-origin: 8px 40px; } .l-pleat { transform: skewY(20deg); } .l-pleat.back { transform: skewY(-20deg); }
  .v-film { transform: scaleX(0.84); transform-origin: 60px 40px; } .v-left { transform: translateX(6px); } .v-right { transform: translateX(-6px); }

  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) :is(g, path) { animation-duration: 1.5s; animation-iteration-count: infinite; animation-direction: alternate; animation-timing-function: cubic-bezier(0.6, 0, 0.3, 1); }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .m-left { animation-name: ml; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .m-right { animation-name: mr; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .m-plus { animation-name: gone; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .s-left { animation-name: sl; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .s-right { animation-name: sr; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .c-sheet { animation-name: press; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .c-top { animation-name: ct; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .c-bottom { animation-name: cb; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .ink { animation-name: write; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .o-scan { animation-name: scan; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .i-small { animation-name: small; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .r-pic { animation-name: size; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .k-keep { animation-name: keep; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .k-nw { animation-name: nw; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .k-se { animation-name: se; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .x-sharp { animation-name: look; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .x-ring { animation-name: hold; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .b-back { animation-name: wipe; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .b-line { animation-name: sweep; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .v-film { animation-name: squeeze; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .v-left { animation-name: vl; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .v-right { animation-name: vr; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .u-sheet { animation-name: spin; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .d-page { animation-name: leave; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) :is(.d-cross, .n-cross) { animation-name: write; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .n-wave { animation-name: hush; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .l-ribbon { animation-name: gather; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .l-pleat { animation-name: pleat; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .l-pleat.back { animation-name: pleatback; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .l-end { animation-name: arrive; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .t-left { animation-name: tl; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .t-right { animation-name: tr; }
  :global(:is(.art.live, .art-host:is(:hover, :focus-visible))) .bar { animation-name: beat; animation-duration: 0.5s; animation-delay: calc(var(--i) * -90ms); transform-origin: 0 40px; }

  @keyframes ml { 0% { transform: translate(-6px, 0) rotate(-6deg); } 80%, 100% { transform: translate(22px, 0); } }
  @keyframes mr { 0% { transform: translate(6px, 0) rotate(6deg); } 80%, 100% { transform: translate(-20px, 0); } }
  @keyframes gone { 0%, 30% { opacity: 1; } 60%, 100% { opacity: 0; } }
  @keyframes sl { 0%, 15% { transform: none; } 100% { transform: translate(-14px, 0) rotate(-6deg); } }
  @keyframes sr { 0%, 15% { transform: none; } 100% { transform: translate(14px, 0) rotate(6deg); } }
  @keyframes press { 0% { transform: none; } 90%, 100% { transform: scaleY(0.55); } }
  @keyframes ct { 0% { transform: none; } 90%, 100% { transform: translateY(14px); } }
  @keyframes cb { 0% { transform: none; } 90%, 100% { transform: translateY(-14px); } }
  @keyframes write { 0% { stroke-dashoffset: 1; } 80%, 100% { stroke-dashoffset: 0; } }
  @keyframes scan { 0% { transform: none; } 100% { transform: translateY(56px); } }
  @keyframes small { 0% { transform: none; } 90%, 100% { transform: scale(0.5); } }
  @keyframes size { 0% { transform: scale(0.5); } 90%, 100% { transform: none; } }
  @keyframes keep { 0%, 10% { clip-path: inset(0 0); } 90%, 100% { clip-path: inset(18px 28px); } }
  @keyframes nw { 0%, 10% { transform: translate(-22px, -14px); } 90%, 100% { transform: translate(6px, 4px); } }
  @keyframes se { 0%, 10% { transform: translate(22px, 14px); } 90%, 100% { transform: translate(-6px, -4px); } }
  @keyframes look { 0%, 8% { clip-path: circle(18px at 14px 24px); } 92%, 100% { clip-path: circle(18px at 58px 36px); } }
  @keyframes hold { 0%, 8% { transform: translate(-6px, -8px); } 92%, 100% { transform: translate(38px, 4px); } }
  @keyframes wipe { 0%, 10% { clip-path: inset(0 0 0 0); } 90%, 100% { clip-path: inset(0 76px 0 0); } }
  @keyframes sweep { 0%, 10% { transform: none; } 90%, 100% { transform: translateX(-76px); } }
  @keyframes squeeze { 0% { transform: none; } 90%, 100% { transform: scaleX(0.55); } }
  @keyframes vl { 0% { transform: none; } 90%, 100% { transform: translateX(16px); } }
  @keyframes vr { 0% { transform: none; } 90%, 100% { transform: translateX(-16px); } }
  @keyframes spin { 0%, 10% { transform: rotate(-90deg); } 80%, 100% { transform: none; } }
  @keyframes leave { 0%, 25% { opacity: 1; transform: none; } 100% { opacity: 0.12; transform: translateY(12px); } }
  @keyframes hush { 0%, 20% { opacity: 1; } 70%, 100% { opacity: 0; } }
  @keyframes gather { 0%, 12% { transform: none; } 85%, 100% { transform: scaleX(0.42); } }
  @keyframes pleat { 0%, 12% { transform: none; } 85%, 100% { transform: skewY(34deg); } }
  @keyframes pleatback { 0%, 12% { transform: none; } 85%, 100% { transform: skewY(-34deg); } }
  @keyframes arrive { 0%, 45% { opacity: 0; transform: translateX(-26px); } 90%, 100% { opacity: 1; transform: translateX(-14px); } }
  @keyframes tl { 0% { transform: translateX(-20px); } 90%, 100% { transform: translateX(6px); } }
  @keyframes tr { 0% { transform: translateX(18px); } 90%, 100% { transform: translateX(-10px); } }
  @keyframes beat { from { transform: scaleY(1); } to { transform: scaleY(0.6); } }
</style>
