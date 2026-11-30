(() => {
  const PALETTE_DEFS = {
    gemini:['#4285F4','#9B72CB','#EB4335','#FA8C33','#FABC05','#34A853'],
    aurora:['#29E09E','#26BDFA','#7561FA','#DB70FA'],
    colorful:['#33D170','#2E94F2','#AD57F2','#FA57A3','#FA9E38'],
    neon:['#00D6FA','#4766FF','#D133FA','#FA3394'],
    accent:['var(--primary,#4285F4)','color-mix(in srgb,var(--primary,#4285F4) 72%,white)','var(--primary,#4285F4)'],
    quota:['#0D9488','#10B981','#34D399','#34D399','#10B981','#0D9488']
  };

  const QUOTA_TONE_DEFS = {
    ok:['#0D9488','#10B981','#34D399','#34D399','#10B981','#0D9488'],
    warning:['#D97706','#F59E0B','#FBBF24','#FBBF24','#F59E0B','#D97706'],
    critical:['#DC2626','#EF4444','#F87171','#F87171','#EF4444','#DC2626']
  };

  function expandPaletteStops(colors) {
    const list = Array.isArray(colors) && colors.length ? colors : PALETTE_DEFS.gemini;
    if (list.length === 1) return Array.from({ length: 6 }, () => list[0]);
    return Array.from({ length: 6 }, (_, i) => {
      const pos = (i * (list.length - 1)) / 5;
      const lo = Math.floor(pos);
      const hi = Math.min(list.length - 1, lo + 1);
      const frac = pos - lo;
      if (lo === hi || frac < 0.001) return list[lo];
      if (frac > 0.999) return list[hi];
      const hiPct = Math.round(frac * 100);
      return `color-mix(in srgb,${list[lo]} ${100 - hiPct}%,${list[hi]} ${hiPct}%)`;
    });
  }

  function formatStopVars(colors) {
    return expandPaletteStops(colors).map((c, i) => `--agy-stop-${i}:${c}`).join(';');
  }

  const BEAM_STYLES = ['sweep', 'pulse-inner', 'pulse-outside'];

  function resolveEffectiveStyle(opts = {}) {
    const choice = opts?.sidebarRunningBeamStyle || 'sweep';
    return BEAM_STYLES.includes(choice) ? choice : 'sweep';
  }

  function resolveEffectivePalette(opts = {}) {
    const choice = opts?.sidebarRunningBeamPalette || 'sync';
    if (choice === 'sync') {
      const synced = opts?.composerWorkingBeamPalette || 'gemini';
      return PALETTE_DEFS[synced] ? synced : 'gemini';
    }
    return PALETTE_DEFS[choice] ? choice : 'gemini';
  }

  function buildStylesheet() {
    const paletteRules = Object.entries(PALETTE_DEFS).map(([key, colors]) =>
      `html[data-agy-sb-palette="${key}"]{${formatStopVars(colors)}}`
    ).join('\n');
    const quotaToneRules = Object.entries(QUOTA_TONE_DEFS).map(([tone, colors]) =>
      `html[data-agy-sb-palette="quota"][data-agy-sb-quota-tone="${tone}"]{${formatStopVars(colors)}}`
    ).join('\n');
    return `
      ${paletteRules}
      ${quotaToneRules}
      @keyframes agy-sb-sweep{
        0%{transform:translate3d(-56%,0,0);opacity:0}
        10%{opacity:1}
        90%{opacity:1}
        100%{transform:translate3d(104%,0,0);opacity:0}
      }
      [data-agy-sb-running="true"]{position:relative;isolation:isolate;border-radius:8px}
      [data-agy-sb-state="waiting"]{--agy-stop-0:#D97706;--agy-stop-1:#F59E0B;--agy-stop-2:#FCD34D;--agy-stop-3:#FCD34D;--agy-stop-4:#F59E0B;--agy-stop-5:#D97706}
      .agy-sb-beam-layer{position:absolute;inset:0;border-radius:inherit;pointer-events:none;overflow:hidden;z-index:20}
      .agy-sb-beam-glow{position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none}
      .agy-sb-beam-border{
        position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;overflow:hidden;
        background:transparent;
        -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
        -webkit-mask-composite:xor;
        mask-composite:exclude;
      }
      .agy-sb-fade{
        position:absolute;inset:0;pointer-events:none;
        -webkit-mask-image:linear-gradient(90deg,transparent 0%,rgba(0,0,0,.42) 5%,#000 13%,#000 87%,rgba(0,0,0,.42) 95%,transparent 100%);
        mask-image:linear-gradient(90deg,transparent 0%,rgba(0,0,0,.42) 5%,#000 13%,#000 87%,rgba(0,0,0,.42) 95%,transparent 100%);
      }
      .agy-sb-slide{
        position:absolute;inset:0;pointer-events:none;
        transform:translate3d(22%,0,0);
        opacity:.88;
        will-change:transform,opacity;
      }
      .agy-sb-plume,.agy-sb-edge{
        position:absolute;left:0;
        background:linear-gradient(90deg,transparent 0%,var(--agy-stop-0) 12%,var(--agy-stop-1) 28%,var(--agy-stop-2) 44%,var(--agy-stop-3) 60%,var(--agy-stop-4) 76%,var(--agy-stop-5) 88%,transparent 100%);
      }
      .agy-sb-plume{bottom:-9px;width:52%;min-width:96px;max-width:152px;height:18px;filter:blur(9px);opacity:.32}
      .agy-sb-edge{bottom:-1.5px;width:56%;min-width:104px;max-width:160px;height:4px;filter:blur(.45px);opacity:.92}
      .dark .agy-sb-plume{opacity:.48}
      .dark .agy-sb-edge{opacity:.98}
      .pt-run-group .agy-sb-plume{opacity:.29}
      .dark .pt-run-group .agy-sb-plume{opacity:.44}
      .agy-sb-p1,.agy-sb-p2,.agy-sb-p3{display:none}
      .agy-sb-slide{animation:agy-sb-sweep calc(2.8s / var(--agy-sb-beam-speed,1)) linear infinite}
      @keyframes agy-sb-hue{
        0%{filter:hue-rotate(0deg)}
        100%{filter:hue-rotate(360deg)}
      }
      @keyframes agy-sb-p1{
        0%{transform:translate3d(-36%,-44%,0) scale(.78,.86);opacity:.08}
        24%{transform:translate3d(-8%,-46%,0) scale(1.2,1.1);opacity:.94}
        52%{transform:translate3d(26%,-40%,0) scale(.96,.94);opacity:.44}
        74%{transform:translate3d(12%,42%,0) scale(.76,.85);opacity:.06}
        100%{transform:translate3d(-36%,-44%,0) scale(.78,.86);opacity:.08}
      }
      @keyframes agy-sb-p2{
        0%{transform:translate3d(38%,44%,0) scale(.76,.86);opacity:.07}
        28%{transform:translate3d(12%,46%,0) scale(1.22,1.12);opacity:.96}
        58%{transform:translate3d(-28%,42%,0) scale(1.02,.96);opacity:.48}
        80%{transform:translate3d(-12%,-42%,0) scale(.75,.85);opacity:.06}
        100%{transform:translate3d(38%,44%,0) scale(.76,.86);opacity:.07}
      }
      @keyframes agy-sb-p3{
        0%{transform:translate3d(44%,-26%,0) scale(.78,.88);opacity:.06}
        22%{transform:translate3d(32%,-44%,0) scale(1.16,1.08);opacity:.92}
        46%{transform:translate3d(42%,32%,0) scale(.88,.94);opacity:.22}
        68%{transform:translate3d(-34%,44%,0) scale(1.18,1.1);opacity:.88}
        88%{transform:translate3d(-44%,-22%,0) scale(.8,.86);opacity:.12}
        100%{transform:translate3d(44%,-26%,0) scale(.78,.88);opacity:.06}
      }
      /* Shared razor-thin 1px 3-spotlight living pulse base */
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-slide,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-slide{
        transform:none;
        opacity:1;
        animation:none;
        will-change:filter;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-beam-border,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-beam-border{
        padding:1px;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-beam-border .agy-sb-fade,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-beam-border .agy-sb-fade{
        -webkit-mask-image:none;
        mask-image:none;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-edge,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-edge{
        inset:0;
        width:auto;
        min-width:0;
        max-width:none;
        height:auto;
        background:none;
        filter:saturate(1.4) brightness(.9);
        opacity:.96;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-p1,
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-p2,
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-p3,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-p1,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-p2,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-p3{
        display:block;
        position:absolute;
        inset:0;
        pointer-events:none;
        background:var(--agy-spot-bg);
        will-change:transform,opacity;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-p1,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-p1{
        --agy-spot-bg:radial-gradient(ellipse 32% 64% at 50% 50%,var(--agy-stop-0) 0%,color-mix(in srgb,var(--agy-stop-1) 46%,transparent) 42%,transparent 74%);
        transform:translate3d(-24%,-44%,0) scale(1.06,1.04);
        opacity:.82;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-p2,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-p2{
        --agy-spot-bg:radial-gradient(ellipse 34% 64% at 50% 50%,var(--agy-stop-2) 0%,color-mix(in srgb,var(--agy-stop-3) 46%,transparent) 42%,transparent 74%);
        transform:translate3d(26%,44%,0) scale(1.08,1.04);
        opacity:.78;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-p3,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-p3{
        --agy-spot-bg:radial-gradient(ellipse 30% 66% at 50% 50%,var(--agy-stop-4) 0%,color-mix(in srgb,var(--agy-stop-5) 46%,transparent) 42%,transparent 74%);
        transform:translate3d(38%,-36%,0) scale(.9,.92);
        opacity:.24;
      }
      /* Pulse Inner: strictly clipped razor-thin 1px living rim + delicate localized inward bleed */
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-beam-glow .agy-sb-fade{
        -webkit-mask-image:
          linear-gradient(to bottom,#fff 0%,transparent 10px,transparent calc(100% - 10px),#fff 100%),
          linear-gradient(to right,#fff 0%,transparent 16px,transparent calc(100% - 16px),#fff 100%);
        -webkit-mask-composite:source-over;
        mask-image:
          linear-gradient(to bottom,#fff 0%,transparent 10px,transparent calc(100% - 10px),#fff 100%),
          linear-gradient(to right,#fff 0%,transparent 16px,transparent calc(100% - 16px),#fff 100%);
        mask-composite:add;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-plume{
        inset:0;
        width:auto;
        min-width:0;
        max-width:none;
        height:auto;
        background:none;
        filter:blur(7px) saturate(1.3);
        opacity:.3;
      }
      html[data-agy-sb-style="pulse-inner"] .pt-run-group [data-agy-sb-running="true"] .agy-sb-plume{
        opacity:.27;
      }
      html.dark[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-plume,
      html[data-agy-sb-style="pulse-inner"] .dark [data-agy-sb-running="true"] .agy-sb-plume{
        filter:blur(7px) saturate(1.2);
        opacity:.38;
      }
      html.dark[data-agy-sb-style="pulse-inner"] .pt-run-group [data-agy-sb-running="true"] .agy-sb-plume,
      html[data-agy-sb-style="pulse-inner"] .dark .pt-run-group [data-agy-sb-running="true"] .agy-sb-plume{
        opacity:.35;
      }
      html.dark[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-edge,
      html[data-agy-sb-style="pulse-inner"] .dark [data-agy-sb-running="true"] .agy-sb-edge{
        filter:saturate(1.25) brightness(1.12);
        opacity:.98;
      }
      /* Pulse Outside: clean row interior + ethereal localized outer misty clouds + razor-thin 1px specular rim */
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"]{
        overflow:visible!important;
      }
      html[data-agy-sb-style="pulse-outside"] .pt-run-list{
        padding:4px 4px;
        gap:4px;
      }
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-beam-layer{
        overflow:visible;
        z-index:auto;
      }
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-beam-border{
        z-index:20;
      }
      html.dark[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-edge,
      html[data-agy-sb-style="pulse-outside"] .dark [data-agy-sb-running="true"] .agy-sb-edge{
        filter:saturate(1.25) brightness(1.12);
        opacity:.98;
      }
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-beam-glow{
        inset:-4px -3px;
        padding:4px 3px;
        border-radius:11px / 12px;
        overflow:visible;
        z-index:-1;
        -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
        -webkit-mask-composite:xor;
        mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
        mask-composite:exclude;
      }
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-beam-glow .agy-sb-fade{
        -webkit-mask-image:
          linear-gradient(to bottom,transparent 0%,#000 3.5px,#000 calc(100% - 3.5px),transparent 100%),
          linear-gradient(to right,transparent 0%,#000 2.5px,#000 calc(100% - 2.5px),transparent 100%);
        -webkit-mask-composite:source-in;
        mask-image:
          linear-gradient(to bottom,transparent 0%,#000 3.5px,#000 calc(100% - 3.5px),transparent 100%),
          linear-gradient(to right,transparent 0%,#000 2.5px,#000 calc(100% - 2.5px),transparent 100%);
        mask-composite:intersect;
      }
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume,
      html[data-agy-sb-style="pulse-outside"] .pt-run-group [data-agy-sb-running="true"] .agy-sb-plume{
        inset:4px 3px;
        width:auto;
        min-width:0;
        max-width:none;
        height:auto;
        background:none;
        overflow:visible;
        filter:none;
        opacity:.46;
      }
      html.dark[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume,
      html[data-agy-sb-style="pulse-outside"] .dark [data-agy-sb-running="true"] .agy-sb-plume,
      html.dark[data-agy-sb-style="pulse-outside"] .pt-run-group [data-agy-sb-running="true"] .agy-sb-plume,
      html[data-agy-sb-style="pulse-outside"] .dark .pt-run-group [data-agy-sb-running="true"] .agy-sb-plume{
        opacity:.54;
      }
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p1,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p2,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p3{
        background:none;
        overflow:visible;
      }
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p1::before,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p2::before,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p3::before,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p1::after,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p2::after,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p3::after{
        content:'';
        position:absolute;
        pointer-events:none;
        background:var(--agy-spot-bg);
      }
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p1::before,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p2::before,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p3::before{
        inset:-1px;
        filter:blur(4px) saturate(1.32) brightness(.94);
        opacity:.86;
      }
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p1::after,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p2::after,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p3::after{
        inset:-2px;
        filter:blur(6px) saturate(1.32) brightness(.94);
        opacity:.54;
      }
      html.dark[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p1::before,
      html.dark[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p2::before,
      html.dark[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p3::before,
      html[data-agy-sb-style="pulse-outside"] .dark [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p1::before,
      html[data-agy-sb-style="pulse-outside"] .dark [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p2::before,
      html[data-agy-sb-style="pulse-outside"] .dark [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p3::before{
        filter:blur(4px) saturate(1.2);
      }
      html.dark[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p1::after,
      html.dark[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p2::after,
      html.dark[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p3::after,
      html[data-agy-sb-style="pulse-outside"] .dark [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p1::after,
      html[data-agy-sb-style="pulse-outside"] .dark [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p2::after,
      html[data-agy-sb-style="pulse-outside"] .dark [data-agy-sb-running="true"] .agy-sb-plume .agy-sb-p3::after{
        filter:blur(6px) saturate(1.2);
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-slide,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-slide{
        animation:agy-sb-hue calc(10s / var(--agy-sb-beam-speed,1)) linear infinite;
      }
      html[data-agy-sb-style="pulse-inner"][data-agy-sb-palette="accent"] [data-agy-sb-running="true"] .agy-sb-slide,
      html[data-agy-sb-style="pulse-outside"][data-agy-sb-palette="accent"] [data-agy-sb-running="true"] .agy-sb-slide,
      html[data-agy-sb-style="pulse-inner"][data-agy-sb-palette="quota"] [data-agy-sb-running="true"] .agy-sb-slide,
      html[data-agy-sb-style="pulse-outside"][data-agy-sb-palette="quota"] [data-agy-sb-running="true"] .agy-sb-slide,
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"][data-agy-sb-state="waiting"] .agy-sb-slide,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"][data-agy-sb-state="waiting"] .agy-sb-slide{
        animation:none;
        filter:none;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-p1,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-p1{
        animation:agy-sb-p1 calc(4.1s / var(--agy-sb-beam-speed,1)) ease-in-out infinite;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-p2,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-p2{
        animation:agy-sb-p2 calc(5.7s / var(--agy-sb-beam-speed,1)) ease-in-out calc(-1.9s / var(--agy-sb-beam-speed,1)) infinite;
      }
      html[data-agy-sb-style="pulse-inner"] [data-agy-sb-running="true"] .agy-sb-p3,
      html[data-agy-sb-style="pulse-outside"] [data-agy-sb-running="true"] .agy-sb-p3{
        animation:agy-sb-p3 calc(7.3s / var(--agy-sb-beam-speed,1)) ease-in-out calc(-3.8s / var(--agy-sb-beam-speed,1)) infinite;
      }
      html[data-agy-sb-hide-spinner="true"] .agy-sidebar-row[data-agy-sb-running="true"] [data-agy-sb-native-spinner="true"]{
        display:none!important;
      }
      .pt-run-group{
        display:flex;
        flex-direction:column;
        gap:3px;
        margin:4px 0;
        padding:6px 0;
        border-top:1px solid color-mix(in srgb,var(--border) 52%,transparent);
        border-bottom:1px solid color-mix(in srgb,var(--border) 52%,transparent);
        width:100%;
        min-width:0;
      }
      .pt-run-head{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:6px;
        padding:0;
        min-height:26px;
      }
      .pt-run-toggle{
        display:inline-flex;
        align-items:center;
        gap:6px;
        min-width:0;
        flex:1;
        padding:4px 8px;
        border:0;
        border-radius:8px;
        background:transparent;
        color:var(--muted-foreground);
        font:inherit;
        font-size:12px;
        font-weight:var(--agy-fw-medium,500);
        letter-spacing:.01em;
        cursor:pointer;
        text-align:left;
        transition:color 140ms ease,background-color 140ms ease;
      }
      .pt-run-toggle:hover{color:var(--foreground);background:color-mix(in srgb,var(--sidebar-muted,var(--secondary)) 55%,transparent)}
      .pt-run-toggle:focus-visible{outline:2px solid var(--primary);outline-offset:-2px}
      .pt-run-chev{
        flex:none;
        transition:transform 150ms ease;
      }
      .pt-run-toggle[aria-expanded="true"] .pt-run-chev{transform:rotate(90deg)}
      .pt-run-count{
        margin-inline-start:auto;
        display:inline-flex;
        align-items:center;
        justify-content:center;
        min-width:18px;
        height:16px;
        padding:0 5px;
        border-radius:9999px;
        background:color-mix(in srgb,var(--foreground) 7%,transparent);
        color:var(--muted-foreground);
        font-size:10.5px;
        line-height:1;
        font-variant-numeric:tabular-nums;
        font-weight:var(--agy-fw-medium,500);
      }
      .pt-run-list{
        display:flex;
        flex-direction:column;
        gap:2px;
        max-height:212px;
        overflow-y:auto;
        overflow-x:hidden;
        padding:1px 0 2px;
        scrollbar-width:thin;
      }
      .pt-run-item{
        display:flex;
        flex-direction:column;
        gap:2px;
        width:100%;
        min-width:0;
        padding:6px 8px;
        border-radius:8px;
        text-decoration:none;
        color:var(--foreground);
        background:transparent;
        cursor:pointer;
        box-sizing:border-box;
        transition:background-color 140ms ease;
      }
      .pt-run-item:hover{
        background:var(--sidebar-muted,var(--secondary));
      }
      .pt-run-item:focus-visible{
        outline:2px solid var(--primary);
        outline-offset:-2px;
      }
      .pt-run-item[aria-current="page"]{
        background:color-mix(in srgb,var(--sidebar-muted,var(--secondary)) 92%,transparent);
      }
      .pt-run-item[aria-current="page"] .pt-run-title{
        font-weight:var(--agy-fw-medium,500);
      }
      .pt-run-item[data-status="read"]:not([aria-current="page"]){
        opacity:.56;
      }
      .pt-run-item[data-status="read"]:not([aria-current="page"]):hover{
        opacity:.88;
      }
      .pt-run-top{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:6px;
        min-width:0;
      }
      .pt-run-title{
        flex:1;
        min-width:0;
        overflow:hidden;
        text-overflow:ellipsis;
        white-space:nowrap;
        font-size:12.5px;
        font-weight:var(--agy-fw-normal,400);
        line-height:1.3;
        color:var(--foreground);
      }
      .pt-run-badge{
        flex:none;
        display:inline-flex;
        align-items:center;
        height:16px;
        padding:0 6px;
        border-radius:9999px;
        font-size:10px;
        line-height:1;
        font-weight:var(--agy-fw-medium,500);
        white-space:nowrap;
        background:color-mix(in srgb,var(--foreground) 7%,transparent);
        color:var(--secondary-foreground);
      }
      .pt-run-badge[data-tone="subagent"],.pt-run-badge[data-tone="preview"]{
        background:color-mix(in srgb,var(--primary) 14%,transparent);
        color:var(--primary);
      }
      .pt-run-badge[data-tone="waiting"]{
        background:color-mix(in srgb,#F59E0B 16%,transparent);
        color:#925D06;
      }
      .dark .pt-run-badge[data-tone="waiting"]{
        background:color-mix(in srgb,#FBBF24 18%,transparent);
        color:#FBBF24;
      }
      .pt-run-status-wrap{
        flex:none;
        display:inline-flex;
        align-items:center;
        gap:6px;
      }
      .pt-run-unread-dot{
        flex:none;
        display:inline-flex;
        align-items:center;
        justify-content:center;
        width:12px;
        height:12px;
      }
      .pt-run-unread-dot::after{
        content:'';
        width:6px;
        height:6px;
        border-radius:9999px;
        background:var(--primary);
      }
      @keyframes agy-run-dot-pulse{
        0%,100%{opacity:.28;transform:scale(.82)}
        35%{opacity:.95;transform:scale(1)}
      }
      .pt-run-spinner{
        flex:none;
        display:inline-grid;
        grid-template-columns:repeat(2,3px);
        grid-template-rows:repeat(2,3px);
        gap:2px;
        place-content:center;
        width:12px;
        height:12px;
        color:var(--muted-foreground);
      }
      .pt-run-spinner-dot{
        width:3px;
        height:3px;
        border-radius:9999px;
        background:currentColor;
        opacity:.55;
      }
      @media (prefers-reduced-motion: no-preference){
        .pt-run-spinner-dot{animation:agy-run-dot-pulse 1.2s ease-in-out infinite}
        .pt-run-spinner-dot:nth-child(2){animation-delay:.3s}
        .pt-run-spinner-dot:nth-child(4){animation-delay:.6s}
        .pt-run-spinner-dot:nth-child(3){animation-delay:.9s}
      }
      .pt-run-meta{
        display:flex;
        align-items:center;
        gap:6px;
        min-width:0;
        font-size:11px;
        line-height:1.25;
        color:var(--muted-foreground);
      }
      .pt-run-proj{
        display:inline-flex;
        align-items:center;
        gap:3px;
        min-width:0;
        overflow:hidden;
        text-overflow:ellipsis;
        white-space:nowrap;
      }
      .pt-run-steps{margin-inline-start:auto;
        flex:none;
        font-variant-numeric:tabular-nums;
        opacity:.85;
      }
      .pt-run-group[data-resizable="true"]{padding:6px 0 2px}
      .pt-run-resize{
        display:flex;
        align-items:center;
        justify-content:center;
        width:100%;
        height:8px;
        margin-top:1px;
        padding:0;
        border:0;
        background:transparent;
        cursor:row-resize;
        touch-action:none;
        user-select:none;
      }
      .pt-run-resize:focus-visible{outline:2px solid var(--primary);outline-offset:-2px;border-radius:4px}
      .pt-run-resize-bar{
        width:28px;
        height:2px;
        border-radius:9999px;
        background:color-mix(in srgb,var(--foreground) 16%,transparent);
        transition:width 140ms ease,height 140ms ease,background-color 140ms ease;
      }
      .pt-run-resize:hover .pt-run-resize-bar,
      .pt-run-resize:focus-visible .pt-run-resize-bar,
      .pt-run-resize[data-resizing="true"] .pt-run-resize-bar{
        width:44px;
        height:3px;
        background:color-mix(in srgb,var(--primary) 72%,transparent);
      }
      .pt-run-hover-card{
        position:fixed;
        top:0;
        left:0;
        z-index:9999;
        width:296px;
        max-width:min(320px,calc(100vw - 28px));
        padding:11px 13px;
        border-radius:10px;
        border:1px solid color-mix(in srgb,var(--border) 88%,transparent);
        background:var(--popover,var(--card,#18181b));
        color:var(--popover-foreground,var(--foreground));
        box-shadow:0 10px 28px rgba(0,0,0,.32),0 2px 8px rgba(0,0,0,.18);
        pointer-events:none;
        opacity:0;
        transform:translate3d(-4px,0,0);
        transition:opacity 120ms ease,transform 120ms ease;
        box-sizing:border-box;
      }
      .pt-run-hover-card[data-open="true"]{
        opacity:1;
        transform:translate3d(0,0,0);
      }
      .pt-run-hc-title{
        font-size:13px;
        font-weight:var(--agy-fw-semibold,600);
        line-height:1.35;
        color:var(--foreground);
        display:-webkit-box;
        -webkit-line-clamp:2;
        -webkit-box-orient:vertical;
        overflow:hidden;
        word-break:break-word;
      }
      .pt-run-hc-meta{
        display:flex;
        flex-direction:column;
        gap:4px;
        margin-top:6px;
        font-size:11.5px;
        line-height:1.3;
        color:var(--muted-foreground);
      }
      .pt-run-hc-row{
        display:flex;
        align-items:center;
        gap:6px;
        min-width:0;
      }
      .pt-run-hc-row-icon{
        flex:none;
        display:inline-flex;
        align-items:center;
        justify-content:center;
        width:12px;
        height:12px;
        color:var(--muted-foreground);
      }
      .pt-run-hc-row-text{
        min-width:0;
        overflow:hidden;
        text-overflow:ellipsis;
        white-space:nowrap;
      }
      .pt-run-hc-status-dot{
        width:6px;
        height:6px;
        border-radius:9999px;
        flex:none;
        background:var(--primary);
      }
      .pt-run-hc-status-dot[data-tone="waiting"]{background:#F59E0B}
      .pt-run-hc-status-dot[data-tone="stopping"]{background:var(--muted-foreground)}
      .pt-run-hc-preview{
        margin-top:8px;
        padding-top:8px;
        border-top:1px solid color-mix(in srgb,var(--border) 68%,transparent);
      }
      .pt-run-hc-prompt{
        font-size:12px;
        font-weight:var(--agy-fw-medium,500);
        line-height:1.38;
        color:var(--foreground);
        display:-webkit-box;
        -webkit-line-clamp:2;
        -webkit-box-orient:vertical;
        overflow:hidden;
        word-break:break-word;
      }
      .pt-run-hc-reply{
        margin-top:4px;
        font-size:11.5px;
        line-height:1.42;
        color:var(--muted-foreground);
        display:-webkit-box;
        -webkit-line-clamp:3;
        -webkit-box-orient:vertical;
        overflow:hidden;
        word-break:break-word;
      }
      .pt-run-hc-foot{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:8px;
        margin-top:6px;
        font-size:10.5px;
        line-height:1.2;
        color:color-mix(in srgb,var(--muted-foreground) 80%,transparent);
        font-variant-numeric:tabular-nums;
      }
      [data-agy-native-hc-suppressed="true"]{
        opacity:0!important;
        visibility:hidden!important;
        pointer-events:none!important;
      }
    `;
  }

  function extractConversationIdFromHref(href) {
    if (typeof href !== 'string' || !href) return '';
    const match = href.match(/^\/c\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : '';
  }

  function isInteractiveEl(el) {
    if (!el) return false;
    const tag = String(el.tagName || '').toUpperCase();
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return true;
    if (el.getAttribute?.('role') === 'button') return true;
    return Boolean(el.closest?.('button,[role="button"]'));
  }

  function findNativeSpinner(row) {
    if (!row || typeof row.querySelectorAll !== 'function') return null;
    const candidates = [...row.querySelectorAll('*')];
    for (let i = candidates.length - 1; i >= 0; i--) {
      const el = candidates[i];
      if (!el || el === row) continue;
      if (el.closest?.('[data-agy-powertools-root]')) continue;
      if (isInteractiveEl(el)) continue;
      const tag = String(el.tagName || '').toUpperCase();
      if (tag === 'A' || tag === 'PATH' || tag === 'CIRCLE' || tag === 'RECT' || tag === 'G' || tag === 'DEFS') continue;
      if (el.querySelector?.('button,[role="button"],a[href]')) continue;
      const text = String(el.textContent || '').trim();
      if (text) continue;

      // Case 1: SVG with 4+ dot primitives (2x2 dot spinner)
      if (tag === 'SVG') {
        const dots = el.querySelectorAll?.('circle,rect,ellipse') || [];
        if (dots.length >= 4) {
          const rect = el.getBoundingClientRect?.();
          if (!rect || (rect.width <= 32 && rect.height <= 32)) return el;
        }
        continue;
      }

      // Case 2: 2x2 HTML dot grid container (4 empty dot children, small footprint)
      const kids = el.children ? [...el.children] : [];
      if (kids.length === 4 && kids.every(k => !String(k.textContent || '').trim() && !isInteractiveEl(k))) {
        const rect = el.getBoundingClientRect?.();
        if (!rect || (rect.width <= 32 && rect.height <= 32)) return el;
      }

      // Case 3: Explicit spinner/running/loading testid or aria-label with empty text
      const marker = `${el.getAttribute?.('data-testid') || ''} ${el.getAttribute?.('aria-label') || ''} ${typeof el.className === 'string' ? el.className : ''}`;
      if (/(?:dot[-_ ]?spinner|loading[-_ ]?dots|running[-_ ]?indicator|status[-_ ]?spinner|four[-_ ]?dots)/i.test(marker)) {
        return el;
      }
    }
    return null;
  }

  const DEFAULT_LIST_HEIGHT = 212;
  const MIN_LIST_HEIGHT = 88;
  const LIST_HEIGHT_STORAGE_KEY = 'agy-powertools:sidebar-running-group-height';
  const PREVIEW_CACHE_LIMIT = 40;
  const NATIVE_TIP_SELECTOR = '[role="tooltip"],.react-tooltip,[data-radix-popper-content-wrapper],[data-floating-ui-portal],[data-base-ui-portal]';
  const NATIVE_PORTAL_ROOT_SELECTOR = '[data-floating-ui-portal],[data-base-ui-portal],[data-radix-popper-content-wrapper],.react-tooltip';

  function cleanPreviewText(raw) {
    return String(raw || '')
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[`*_~#>]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatHoverTime(ms, nowMs = Date.now()) {
    const val = Number(ms);
    if (!Number.isFinite(val) || val <= 0) return '';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    const hhmm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const now = new Date(nowMs);
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) {
      return hhmm;
    }
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hhmm}`;
  }

  function extractConversationPreview(reply) {
    if (!reply || typeof reply !== 'object') return null;
    const turns = Array.isArray(reply.turns) ? reply.turns : [];
    const lastTurn = turns.length ? turns[turns.length - 1] : null;
    const prompt = String(lastTurn?.prompt || lastTurn?.promptTitle || '').trim();
    const assistantPreview = String(lastTurn?.assistantPreview || '').trim();
    const progress = reply.progress && typeof reply.progress === 'object' ? reply.progress : null;
    const progressText = progress?.status === 'running'
      ? String(progress.phaseDetail || progress.current || progress.title || '').trim()
      : '';
    const timeMs = Number(lastTurn?.completedAtMs || lastTurn?.startedAtMs || 0);
    if (!prompt && !assistantPreview && !progressText && !turns.length) return null;
    return {
      turnCount: turns.length,
      turnNumber: Number(lastTurn?.turnNumber || turns.length || 0),
      prompt: prompt.slice(0, 220),
      assistantPreview: assistantPreview.slice(0, 320),
      progressText: progressText.slice(0, 180),
      timeMs: Number.isFinite(timeMs) && timeMs > 0 ? timeMs : 0
    };
  }

  function isTooltipPortalEl(el) {
    if (!el || typeof el.getAttribute !== 'function') return false;
    if (el.getAttribute('role') === 'tooltip') return true;
    if (el.hasAttribute?.('data-radix-popper-content-wrapper') || el.hasAttribute?.('data-floating-ui-portal') || el.hasAttribute?.('data-base-ui-portal')) return true;
    return typeof el.className === 'string' && /\breact-tooltip\b/.test(el.className);
  }

  function createSidebarMonitor(env) {
    const R = globalThis.React;
    const h = R?.createElement;
    const doc = env.document || globalThis.document;
    const win = env.window || doc?.defaultView || (typeof window !== 'undefined' ? window : null);
    let style = null;

    let collapsed = false;
    let disposed = false;
    let storeUnsub = null;
    let storeTimer = null;
    let lastRowSyncKey = '';
    let lastDocAttrKey = '';
    const listeners = new Set();
    let monitorRev = 0;
    const emitMonitor = () => {
      monitorRev++;
      for (const fn of listeners) {
        try { fn(); } catch {}
      }
    };
    const subscribe = fn => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    };

    const getStorage = () => {
      try { return win?.localStorage || globalThis.localStorage || null; } catch { return null; }
    };
    const maxListHeightLimit = () => Math.max(480, Math.min(900, Math.floor((Number(win?.innerHeight) || 900) * 0.72)));
    const clampListHeight = value => {
      const num = Math.round(Number(value));
      if (!Number.isFinite(num) || num <= 0) return DEFAULT_LIST_HEIGHT;
      return Math.max(MIN_LIST_HEIGHT, Math.min(maxListHeightLimit(), num));
    };
    const readStoredListHeight = () => {
      try {
        const raw = getStorage()?.getItem?.(LIST_HEIGHT_STORAGE_KEY);
        if (raw == null || raw === '') return DEFAULT_LIST_HEIGHT;
        const num = Number(raw);
        return Number.isFinite(num) && num > 0 ? clampListHeight(num) : DEFAULT_LIST_HEIGHT;
      } catch { return DEFAULT_LIST_HEIGHT; }
    };
    const writeStoredListHeight = value => {
      try {
        const storage = getStorage();
        if (!storage) return;
        if (value == null || value === DEFAULT_LIST_HEIGHT) storage.removeItem?.(LIST_HEIGHT_STORAGE_KEY);
        else storage.setItem?.(LIST_HEIGHT_STORAGE_KEY, String(clampListHeight(value)));
      } catch {}
    };
    let listMaxHeight = readStoredListHeight();
    let isResizing = false;
    let activeResizeCleanup = null;
    const setListHeight = (next, persist = false) => {
      const clamped = next == null ? DEFAULT_LIST_HEIGHT : clampListHeight(next);
      if (persist) writeStoredListHeight(next == null ? null : clamped);
      if (clamped !== listMaxHeight) {
        listMaxHeight = clamped;
        emitMonitor();
      }
    };
    const startResize = event => {
      if (disposed || !event) return;
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault?.();
      event.stopPropagation?.();
      hideHoverCard(false);
      activeResizeCleanup?.();
      const handleEl = event.currentTarget;
      const listEl = handleEl?.parentElement?.querySelector?.('.pt-run-list') || doc?.querySelector?.('[data-testid="agy-sidebar-running-list"]') || null;
      const rectHeight = Number(listEl?.getBoundingClientRect?.()?.height || 0);
      const startHeight = rectHeight > 0 ? Math.round(rectHeight) : listMaxHeight;
      const startY = Number(event.clientY || 0);
      const targetWin = win || doc;
      const prevCursor = doc?.body?.style?.cursor || '';
      const prevUserSelect = doc?.body?.style?.userSelect || '';
      if (doc?.body?.style) {
        doc.body.style.cursor = 'row-resize';
        doc.body.style.userSelect = 'none';
      }
      isResizing = true;
      emitMonitor();
      let latestHeight = startHeight;
      const onMove = moveEvent => {
        if (disposed) return;
        const clientY = Number(moveEvent?.clientY);
        if (!Number.isFinite(clientY)) return;
        latestHeight = clampListHeight(startHeight + (clientY - startY));
        setListHeight(latestHeight, false);
      };
      const cleanup = (commit = true) => {
        targetWin?.removeEventListener?.('pointermove', onMove);
        targetWin?.removeEventListener?.('pointerup', onUp);
        targetWin?.removeEventListener?.('pointercancel', onCancel);
        targetWin?.removeEventListener?.('mousemove', onMove);
        targetWin?.removeEventListener?.('mouseup', onUp);
        if (doc?.body?.style) {
          doc.body.style.cursor = prevCursor;
          doc.body.style.userSelect = prevUserSelect;
        }
        activeResizeCleanup = null;
        if (isResizing) {
          isResizing = false;
          if (commit && !disposed) setListHeight(latestHeight, true);
          else emitMonitor();
        }
      };
      const onUp = () => cleanup(true);
      const onCancel = () => cleanup(true);
      activeResizeCleanup = () => cleanup(false);
      targetWin?.addEventListener?.('pointermove', onMove);
      targetWin?.addEventListener?.('pointerup', onUp);
      targetWin?.addEventListener?.('pointercancel', onCancel);
      targetWin?.addEventListener?.('mousemove', onMove);
      targetWin?.addEventListener?.('mouseup', onUp);
    };

    const uiText = (zh, en) => {
      if (typeof env.uiText === 'function') return env.uiText(zh, en);
      const lang = env.options?.()?.language || 'zh-CN';
      if (globalThis.__agyI18n?.uiText) return globalThis.__agyI18n.uiText(zh,en,lang);
      if (lang === 'en') return en;
      return lang === 'zh-TW' && typeof globalThis.__agyToZhTw === 'function' ? globalThis.__agyToZhTw(zh) : zh;
    };

    const previewCache = new Map();
    const previewStateCache = new Map();
    const previewInflight = new Map();
    const suppressedNativeTips = new Set();
    let hoverCard = null;
    let hoverTimer = null;
    let nativeTipTimer = null;
    let lastHoverHideAt = 0;
    let hoverSessionId = 0;
    let hoveredItemId = '';
    let hoveredItemTitle = '';
    let hoveredSource = '';
    let hoveredAnchor = null;
    let nativeTipObserver = null;
    let nativeRowHoverCleanup = null;

    const rememberPreviewState = (id, reply) => {
      if (!id || !reply) return;
      previewStateCache.delete(id);
      previewStateCache.set(id, reply);
      if (previewStateCache.size > PREVIEW_CACHE_LIMIT) previewStateCache.delete(previewStateCache.keys().next().value);
    };

    const getCachedPreview = id => {
      if (!id) return null;
      if (typeof env.getCachedConversationPreview === 'function') {
        const fromEnv = env.getCachedConversationPreview(id);
        if (fromEnv) return fromEnv;
      }
      const cached = previewStateCache.get(id);
      return cached ? extractConversationPreview(cached) : null;
    };

    const loadPreview = id => {
      if (!id || disposed) return Promise.resolve(null);
      if (typeof env.loadConversationPreview === 'function') {
        return Promise.resolve(env.loadConversationPreview(id));
      }
      if (typeof env.request !== 'function') return Promise.resolve(null);
      if (previewInflight.has(id)) return previewInflight.get(id);
      const cached = previewStateCache.get(id) || null;
      const knownRev = Number(cached?.stateRev || 0);
      const task = Promise.resolve(env.request('state', {
        conversationId: id,
        execution: env.adapter?.executionState?.(id),
        ...(knownRev ? { knownRev } : {})
      }, 6000))
        .then(reply => {
          if (reply && !reply.unchanged) {
            rememberPreviewState(id, reply);
            return extractConversationPreview(reply);
          }
          return extractConversationPreview(cached);
        })
        .catch(() => extractConversationPreview(cached))
        .finally(() => previewInflight.delete(id));
      previewInflight.set(id, task);
      return task;
    };

    const createSvgIcon = kind => {
      if (typeof doc?.createElementNS !== 'function') return null;
      const ns = 'http://www.w3.org/2000/svg';
      const svg = doc.createElementNS(ns, 'svg');
      svg.setAttribute?.('width', '12');
      svg.setAttribute?.('height', '12');
      svg.setAttribute?.('viewBox', '0 0 16 16');
      svg.setAttribute?.('fill', 'none');
      svg.setAttribute?.('stroke', 'currentColor');
      svg.setAttribute?.('stroke-width', '1.4');
      svg.setAttribute?.('stroke-linecap', 'round');
      svg.setAttribute?.('stroke-linejoin', 'round');
      svg.setAttribute?.('aria-hidden', 'true');
      const path = doc.createElementNS(ns, 'path');
      if (kind === 'folder') {
        path.setAttribute?.('d', 'M2 4.2A1.2 1.2 0 0 1 3.2 3h3.1l1.3 1.4h5.2A1.2 1.2 0 0 1 14 5.6v6.2a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 11.8V4.2Z');
        svg.append?.(path);
      } else {
        const circle = doc.createElementNS(ns, 'circle');
        circle.setAttribute?.('cx', '8');
        circle.setAttribute?.('cy', '8');
        circle.setAttribute?.('r', '5.75');
        path.setAttribute?.('d', 'M8 4.8V8l2.2 1.4');
        svg.append?.(circle);
        svg.append?.(path);
      }
      return svg;
    };

    const ensureHoverCard = () => {
      if (hoverCard && hoverCard.isConnected !== false) return hoverCard;
      if (typeof doc?.createElement !== 'function' || !doc?.body) return null;
      hoverCard = doc.createElement('div');
      hoverCard.className = 'pt-run-hover-card';
      hoverCard.setAttribute?.('role', 'tooltip');
      hoverCard.setAttribute?.('aria-hidden', 'true');
      hoverCard.setAttribute?.('data-testid', 'agy-sidebar-hover-card');
      hoverCard.setAttribute?.('data-agy-powertools-root', 'sidebar-hover-card');
      doc.body.append?.(hoverCard);
      return hoverCard;
    };

    const restoreSuppressedNativeTips = () => {
      if (nativeTipTimer) {
        clearTimeout(nativeTipTimer);
        nativeTipTimer = null;
      }
      if (nativeTipObserver) {
        try { nativeTipObserver.disconnect(); } catch {}
        nativeTipObserver = null;
      }
      for (const el of suppressedNativeTips) {
        try { el.removeAttribute?.('data-agy-native-hc-suppressed'); } catch {}
      }
      suppressedNativeTips.clear();
    };

    const suppressMatchingNativeTips = (anchor, titleText) => {
      if (!anchor || !doc?.body) return;
      const mark = el => {
        if (!el || el === hoverCard || el.closest?.('[data-agy-powertools-root]') || el.contains?.(anchor)) return;
        if (el.getAttribute?.('data-agy-native-hc-suppressed') === 'true') return;
        el.setAttribute?.('data-agy-native-hc-suppressed', 'true');
        suppressedNativeTips.add(el);
      };
      const refIds = new Set();
      const collectRefs = node => {
        if (!node || typeof node.getAttribute !== 'function') return;
        for (const attr of ['aria-describedby', 'data-tooltip-id']) {
          const val = node.getAttribute(attr);
          if (val) for (const id of String(val).split(/\s+/)) if (id) refIds.add(id);
        }
      };
      collectRefs(anchor);
      collectRefs(anchor.parentElement);
      const link = anchor.querySelector?.('a[href^="/c/"]');
      collectRefs(link);
      for (const id of refIds) {
        const tipEl = doc.getElementById?.(id);
        if (tipEl) mark(tipEl);
      }
      const needle = String(titleText || '').trim();
      const candidates = new Set();
      if (typeof doc.querySelectorAll === 'function') {
        for (const el of doc.querySelectorAll(NATIVE_TIP_SELECTOR)) candidates.add(el);
      }
      for (const child of (doc.body.children || [])) {
        if (isTooltipPortalEl(child)) candidates.add(child);
      }
      for (const el of candidates) {
        if (!el || el === hoverCard || el.closest?.('[data-agy-powertools-root]') || el.contains?.(anchor)) continue;
        const txt = String(el.textContent || '').trim();
        if (!txt || txt.length > 600) continue;
        const hasTitle = Boolean(needle && txt.includes(needle));
        const hasMetaMarker = /(?:Updated\s+\d|更新于\s+\d|Working|Unread|未读|进行中)/.test(txt);
        if (!hasTitle && !hasMetaMarker) continue;
        mark(el);
      }
    };

    const startNativeTipSuppression = (anchor, titleText) => {
      restoreSuppressedNativeTips();
      suppressMatchingNativeTips(anchor, titleText);
      const MO = globalThis.MutationObserver;
      if (typeof MO === 'function' && anchor) {
        const targets = [];
        const link = anchor.querySelector?.('a[href^="/c/"]');
        if (anchor !== doc?.body && anchor !== doc?.documentElement) {
          targets.push({ node: anchor, opts: { attributes: true, attributeFilter: ['aria-describedby', 'data-tooltip-id', 'data-state'] } });
        }
        if (link && link !== anchor && link !== doc?.body && link !== doc?.documentElement) {
          targets.push({ node: link, opts: { attributes: true, attributeFilter: ['aria-describedby', 'data-tooltip-id', 'data-state'] } });
        }
        const portalRoot = typeof doc?.querySelector === 'function' ? doc.querySelector(NATIVE_PORTAL_ROOT_SELECTOR) : null;
        if (portalRoot && portalRoot !== hoverCard && portalRoot !== doc?.body && portalRoot !== doc?.documentElement && !portalRoot.closest?.('[data-agy-powertools-root]') && !portalRoot.contains?.(anchor)) {
          targets.push({ node: portalRoot, opts: { childList: true } });
        }
        if (targets.length) {
          nativeTipObserver = new MO(() => {
            if (!disposed && hoveredSource === 'native' && hoveredAnchor) {
              suppressMatchingNativeTips(hoveredAnchor, hoveredItemTitle);
            }
          });
          for (const { node, opts } of targets) {
            try { nativeTipObserver.observe(node, opts); } catch {}
          }
        }
      }
      nativeTipTimer = setTimeout(() => {
        nativeTipTimer = null;
        if (!disposed && hoveredSource === 'native' && hoveredAnchor) {
          suppressMatchingNativeTips(hoveredAnchor, hoveredItemTitle);
        }
      }, 320);
    };

    const positionHoverCard = anchor => {
      if (!hoverCard || !anchor || typeof anchor.getBoundingClientRect !== 'function') return;
      const rect = anchor.getBoundingClientRect();
      if (!rect || (!rect.width && !rect.height)) return;
      const groupRect = anchor.closest?.('.pt-run-group,aside,nav,[data-testid="sidebar"]')?.getBoundingClientRect?.() || rect;
      const vw = Math.max(320, Number(win?.innerWidth) || doc?.documentElement?.clientWidth || 1280);
      const vh = Math.max(240, Number(win?.innerHeight) || doc?.documentElement?.clientHeight || 800);
      const cr = typeof hoverCard.getBoundingClientRect === 'function' ? hoverCard.getBoundingClientRect() : null;
      const cw = Math.max(220, Number(cr?.width || hoverCard.offsetWidth || 296));
      const ch = Math.max(64, Number(cr?.height || hoverCard.offsetHeight || 120));
      const gap = 10, pad = 10;
      let left = Math.max(rect.right, groupRect.right || rect.right) + gap;
      if (left + cw > vw - pad && rect.left - cw - gap >= pad) {
        left = rect.left - cw - gap;
      }
      left = Math.max(pad, Math.min(vw - cw - pad, left));
      const top = Math.max(pad, Math.min(vh - ch - pad, rect.top - 4));
      if (hoverCard.style) {
        hoverCard.style.left = `${Math.round(left)}px`;
        hoverCard.style.top = `${Math.round(top)}px`;
      }
    };

    const renderHoverCardContent = (item, preview) => {
      const card = ensureHoverCard();
      if (!card || typeof doc?.createElement !== 'function') return;
      while (card.firstChild) card.firstChild.remove?.();
      card.textContent = '';

      const titleEl = doc.createElement('div');
      titleEl.className = 'pt-run-hc-title';
      titleEl.textContent = item.title || item.id;
      card.append?.(titleEl);

      const metaEl = doc.createElement('div');
      metaEl.className = 'pt-run-hc-meta';
      const appendMetaRow = (iconNode, textStr) => {
        const row = doc.createElement('div');
        row.className = 'pt-run-hc-row';
        const iconWrap = doc.createElement('span');
        iconWrap.className = 'pt-run-hc-row-icon';
        if (iconNode) iconWrap.append?.(iconNode);
        const txt = doc.createElement('span');
        txt.className = 'pt-run-hc-row-text';
        txt.textContent = textStr;
        row.append?.(iconWrap);
        row.append?.(txt);
        metaEl.append?.(row);
      };

      if (item.projectName) {
        appendMetaRow(createSvgIcon('folder'), item.projectName);
      }
      const updatedStr = formatHoverTime(item.updatedAtMs);
      if (updatedStr) {
        appendMetaRow(createSvgIcon('clock'), `${uiText('更新于', 'Updated')} ${updatedStr}`);
      }
      if (item.status === 'running' || item.preview) {
        const sp = doc.createElement('span');
        sp.className = 'pt-run-spinner';
        for (let i = 0; i < 4; i++) {
          const d = doc.createElement('span');
          d.className = 'pt-run-spinner-dot';
          sp.append?.(d);
        }
        const statusLabel = item.activeSubagents > 0
          ? `${uiText('进行中', 'Working')} (${uiText(`${item.activeSubagents} 子任务`, `${item.activeSubagents} sub`)})`
          : uiText('进行中', 'Working');
        appendMetaRow(sp, statusLabel);
      } else if (item.status && item.status !== 'idle' && item.status !== 'read') {
        const dot = doc.createElement('span');
        dot.className = 'pt-run-hc-status-dot';
        if (item.status === 'waiting') dot.setAttribute?.('data-tone', 'waiting');
        else if (item.status === 'stopping') dot.setAttribute?.('data-tone', 'stopping');
        const label = item.status === 'waiting'
          ? uiText('待确认', 'Waiting')
          : item.status === 'stopping'
            ? uiText('停止中', 'Stopping')
            : uiText('未读', 'Unread');
        appendMetaRow(dot, label);
      }
      if (metaEl.children?.length) card.append?.(metaEl);

      const promptText = cleanPreviewText(preview?.prompt);
      const replyText = cleanPreviewText(preview?.assistantPreview || preview?.progressText);
      if (promptText || replyText) {
        const prevBox = doc.createElement('div');
        prevBox.className = 'pt-run-hc-preview';
        prevBox.setAttribute?.('data-testid', 'agy-sidebar-hover-preview');
        if (promptText) {
          const pEl = doc.createElement('div');
          pEl.className = 'pt-run-hc-prompt';
          pEl.textContent = promptText;
          prevBox.append?.(pEl);
        }
        if (replyText) {
          const rEl = doc.createElement('div');
          rEl.className = 'pt-run-hc-reply';
          rEl.textContent = replyText;
          prevBox.append?.(rEl);
        }
        const footLeft = preview?.turnCount > 0 ? `${preview.turnNumber || preview.turnCount} / ${preview.turnCount}` : '';
        const footRight = formatHoverTime(preview?.timeMs || item.updatedAtMs);
        if (footLeft || footRight) {
          const footEl = doc.createElement('div');
          footEl.className = 'pt-run-hc-foot';
          const leftSpan = doc.createElement('span');
          leftSpan.textContent = footLeft;
          const rightSpan = doc.createElement('span');
          rightSpan.textContent = footRight;
          footEl.append?.(leftSpan);
          footEl.append?.(rightSpan);
          prevBox.append?.(footEl);
        }
        card.append?.(prevBox);
      }
      card.setAttribute?.('aria-hidden', 'false');
      card.setAttribute?.('data-open', 'true');
      positionHoverCard(hoveredAnchor);
    };

    const hideHoverCard = (markWarm = false) => {
      if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
      hoverSessionId++;
      hoveredItemId = '';
      hoveredItemTitle = '';
      hoveredSource = '';
      hoveredAnchor = null;
      restoreSuppressedNativeTips();
      if (hoverCard) {
        hoverCard.removeAttribute?.('data-open');
        hoverCard.setAttribute?.('aria-hidden', 'true');
      }
      if (markWarm) lastHoverHideAt = Date.now();
    };

    const showHoverCard = (item, anchor, source = 'group') => {
      if (disposed || !item || !anchor) return;
      const session = ++hoverSessionId;
      hoveredItemId = item.id;
      hoveredItemTitle = item.title || '';
      hoveredSource = source;
      hoveredAnchor = anchor;
      if (source === 'native') startNativeTipSuppression(anchor, item.title || '');
      else restoreSuppressedNativeTips();
      const cacheKey = `${item.id}:${item.stepCount || 0}:${item.updatedAtMs || 0}`;
      let cachedEntry = null;
      if (previewCache.has(cacheKey)) {
        cachedEntry = previewCache.get(cacheKey);
        previewCache.delete(cacheKey);
        previewCache.set(cacheKey, cachedEntry);
      }
      const immediatePreview = cachedEntry || (item.preview ? null : getCachedPreview(item.id) || null);
      renderHoverCardContent(item, immediatePreview);
      if (item.preview || previewCache.has(cacheKey)) return;
      if (typeof env.loadConversationPreview !== 'function' && typeof env.request !== 'function') return;
      loadPreview(item.id)
        .then(preview => {
          if (disposed || session !== hoverSessionId || hoveredItemId !== item.id) return;
          if (preview) {
            previewCache.delete(cacheKey);
            previewCache.set(cacheKey, preview);
            if (previewCache.size > PREVIEW_CACHE_LIMIT) previewCache.delete(previewCache.keys().next().value);
            renderHoverCardContent(item, preview);
          }
        })
        .catch(() => {});
    };

    const scheduleHoverCard = (item, anchor, immediate = false, source = 'group') => {
      if (disposed || !item || !anchor) return;
      if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
      const warm = Boolean(hoverCard?.getAttribute?.('data-open') === 'true' || (Date.now() - lastHoverHideAt) < 360);
      if (immediate || warm) {
        showHoverCard(item, anchor, source);
        return;
      }
      hoverTimer = setTimeout(() => {
        hoverTimer = null;
        showHoverCard(item, anchor, source);
      }, 150);
    };

    const resolveNativeRowItem = (cid, row) => {
      if (!cid) return null;
      const activeId = env.currentId?.() || '';
      const focused = typeof env.isWindowFocused === 'function'
        ? Boolean(env.isWindowFocused())
        : (typeof doc?.hasFocus === 'function' ? doc.hasFocus() : true);
      const extraIds = typeof env.unfocusedFinishedIds === 'function' ? env.unfocusedFinishedIds() : null;
      const fromAdapter = typeof env.adapter?.conversationSummary === 'function'
        ? env.adapter.conversationSummary(cid, activeId, focused, extraIds)
        : null;
      if (fromAdapter) return fromAdapter;
      const runningHit = getRunningItems().find(it => it.id === cid);
      if (runningHit) return runningHit;
      const unreadHit = getUnreadItems().find(it => it.id === cid);
      if (unreadHit) return unreadHit;
      const dirEntry = env.adapter?.conversationDirectory?.()?.byId?.[cid] || null;
      const linkText = String(row?.querySelector?.('a[href^="/c/"]')?.textContent || '').trim();
      return {
        id: cid,
        title: dirEntry?.title || linkText || cid,
        projectId: dirEntry?.projectId || '',
        projectName: dirEntry?.projectName || '',
        status: 'idle',
        activeSubagents: 0,
        stepCount: 0,
        updatedAtMs: dirEntry?.updatedAtMs || 0
      };
    };

    const ensureNativeRowHoverListeners = () => {
      if (disposed || nativeRowHoverCleanup || typeof doc?.addEventListener !== 'function') return;
      const onPointerOver = event => {
        if (disposed) return;
        const target = event?.target;
        if (!target || typeof target.closest !== 'function') return;
        const row = target.closest('.agy-sidebar-row');
        if (!row) return;
        if (target.closest('button,[role="button"],input,select,textarea')) {
          if (hoveredSource === 'native') hideHoverCard(true);
          return;
        }
        const href = row.querySelector?.('a[href^="/c/"]')?.getAttribute?.('href') || '';
        const cid = extractConversationIdFromHref(href);
        if (!cid) return;
        if (hoveredSource === 'native' && hoveredItemId === cid && hoveredAnchor === row) return;
        const item = resolveNativeRowItem(cid, row);
        if (!item) return;
        scheduleHoverCard(item, row, false, 'native');
      };
      const onPointerOut = event => {
        if (hoveredSource !== 'native' || !hoveredAnchor) return;
        const next = event?.relatedTarget;
        if (next && typeof next.closest === 'function') {
          const nextRow = next.closest('.agy-sidebar-row');
          if (nextRow === hoveredAnchor && !next.closest('button,[role="button"],input,select,textarea')) return;
        }
        hideHoverCard(true);
      };
      const onKeyDown = event => {
        if (event?.key === 'Escape' && (hoveredItemId || hoverTimer)) hideHoverCard(false);
      };
      const onDismiss = () => {
        if (hoveredItemId || hoverTimer) hideHoverCard(false);
      };
      doc.addEventListener('pointerover', onPointerOver, true);
      doc.addEventListener('pointerout', onPointerOut, true);
      doc.addEventListener('pointerdown', onDismiss, true);
      doc.addEventListener('scroll', onDismiss, true);
      doc.addEventListener('keydown', onKeyDown, true);
      doc.addEventListener('visibilitychange', onDismiss);
      doc.documentElement?.addEventListener?.('pointerleave', onDismiss);
      win?.addEventListener?.('blur', onDismiss);
      nativeRowHoverCleanup = () => {
        doc.removeEventListener?.('pointerover', onPointerOver, true);
        doc.removeEventListener?.('pointerout', onPointerOut, true);
        doc.removeEventListener?.('pointerdown', onDismiss, true);
        doc.removeEventListener?.('scroll', onDismiss, true);
        doc.removeEventListener?.('keydown', onKeyDown, true);
        doc.removeEventListener?.('visibilitychange', onDismiss);
        doc.documentElement?.removeEventListener?.('pointerleave', onDismiss);
        win?.removeEventListener?.('blur', onDismiss);
        nativeRowHoverCleanup = null;
      };
    };

    function getRunningItems() {
      const opts = env.options?.() || {};
      if (!opts.enabled) return [];
      const raw = typeof env.adapter?.runningConversations === 'function'
        ? env.adapter.runningConversations()
        : [];
      const items = Array.isArray(raw) ? raw.slice() : [];
      if (env.sidebarBeamPreview?.() && items.length === 0) {
        const activeId = env.currentId?.() || '';
        const dir = env.adapter?.conversationDirectory?.() || { byId: {} };
        const meta = activeId ? dir.byId?.[activeId] : null;
        items.push({
          id: activeId || '__preview__',
          title: meta?.title || uiText('预览：进行中的会话', 'Preview: Active conversation'),
          projectId: meta?.projectId || '',
          projectName: meta?.projectName || uiText('流光预览', 'Beam preview'),
          status: 'running',
          activeSubagents: 0,
          stepCount: 0,
          updatedAtMs: Date.now(),
          isCurrent: Boolean(activeId),
          preview: true
        });
      }
      return items;
    }

    function getUnreadItems() {
      const opts = env.options?.() || {};
      if (!opts.enabled || !opts.sidebarRunningGroup || !opts.sidebarRunningGroupKeepUnread) return [];
      if (typeof env.adapter?.unreadConversations !== 'function') return [];
      const activeId = env.currentId?.() || '';
      const focused = typeof env.isWindowFocused === 'function'
        ? Boolean(env.isWindowFocused())
        : (typeof doc?.hasFocus === 'function' ? doc.hasFocus() : true);
      const extraIds = typeof env.unfocusedFinishedIds === 'function' ? env.unfocusedFinishedIds() : null;
      const raw = env.adapter.unreadConversations(activeId, focused, extraIds);
      return Array.isArray(raw) ? raw.slice() : [];
    }

    const retainedItems = new Map();
    const lastSeenUnread = new Map();
    let pointerInGroup = false;

    const flushNonCurrentRetained = () => {
      if (pointerInGroup || !retainedItems.size) return false;
      const activeId = env.currentId?.() || '';
      let changed = false;
      for (const id of [...retainedItems.keys()]) {
        if (id !== activeId) {
          retainedItems.delete(id);
          changed = true;
        }
      }
      return changed;
    };

    const retainUnreadItem = item => {
      if (!item?.id || item.preview) return;
      const opts = env.options?.() || {};
      if (!opts.enabled || !opts.sidebarRunningGroup || !opts.sidebarRunningGroupKeepUnread) return;
      if (item.status === 'unread' || item.status === 'read') {
        retainedItems.set(item.id, { ...item, status: 'read', activeSubagents: 0 });
      }
    };

    function getGroupItems() {
      const opts = env.options?.() || {};
      const keepUnread = Boolean(opts.enabled && opts.sidebarRunningGroup && opts.sidebarRunningGroupKeepUnread);
      const running = getRunningItems();
      const unread = getUnreadItems();
      const activeId = env.currentId?.() || '';
      const liveIds = new Set();
      for (const item of running) if (item?.id && !item.preview) liveIds.add(item.id);
      for (const item of unread) if (item?.id) liveIds.add(item.id);

      if (!keepUnread) {
        retainedItems.clear();
        lastSeenUnread.clear();
      } else {
        for (const [id, prev] of lastSeenUnread) {
          if (!liveIds.has(id) && (id === activeId || pointerInGroup)) {
            retainedItems.set(id, { ...prev, status: 'read', activeSubagents: 0 });
          }
        }
        for (const id of [...retainedItems.keys()]) {
          if (liveIds.has(id) || (!pointerInGroup && id !== activeId)) {
            retainedItems.delete(id);
          }
        }
        lastSeenUnread.clear();
        for (const item of unread) {
          if (item?.id) lastSeenUnread.set(item.id, item);
        }
      }

      const rank = status => status === 'waiting' ? 0 : (status === 'unread' || status === 'read') ? 1 : status === 'stopping' ? 2 : 3;
      const seen = new Set();
      const merged = [];
      for (const item of running) {
        if (!item?.id || item.preview) continue;
        seen.add(item.id);
        merged.push(item);
      }
      for (const item of unread) {
        if (!item?.id || seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
      for (const item of retainedItems.values()) {
        if (!item?.id || seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
      if (!merged.length) return running;
      return merged.sort((a, b) => (rank(a.status) - rank(b.status)) || ((b.updatedAtMs || 0) - (a.updatedAtMs || 0)) || String(a.id).localeCompare(String(b.id)));
    }

    function syncDocAttributes() {
      if (disposed || !doc?.documentElement) return;
      const opts = env.options?.() || {};
      const active = Boolean(opts.enabled);
      const beamOn = Boolean(active && opts.sidebarRunningBeam);
      const palette = resolveEffectivePalette(opts);
      const beamStyle = resolveEffectiveStyle(opts);
      const rawTone = beamOn && palette === 'quota' ? String(env.quotaTone?.() || '') : '';
      const quotaTone = QUOTA_TONE_DEFS[rawTone] ? rawTone : '';
      const hideSpinner = Boolean(beamOn && opts.sidebarHideNativeSpinner);
      const speed = Math.max(0.25, Math.min(2, (Number(opts.sidebarRunningBeamSpeed) || 100) / 100));
      const key = `${beamOn ? palette : ''}|${beamOn ? beamStyle : ''}|${beamOn ? speed : ''}|${quotaTone}|${hideSpinner ? 1 : 0}`;
      if (key === lastDocAttrKey) return;
      lastDocAttrKey = key;
      if (beamOn) {
        doc.documentElement.setAttribute?.('data-agy-sb-palette', palette);
        doc.documentElement.setAttribute?.('data-agy-sb-style', beamStyle);
        doc.documentElement.style?.setProperty?.('--agy-sb-beam-speed', String(speed));
      } else {
        doc.documentElement.removeAttribute?.('data-agy-sb-palette');
        doc.documentElement.removeAttribute?.('data-agy-sb-style');
        doc.documentElement.style?.removeProperty?.('--agy-sb-beam-speed');
      }
      if (quotaTone) doc.documentElement.setAttribute?.('data-agy-sb-quota-tone', quotaTone);
      else doc.documentElement.removeAttribute?.('data-agy-sb-quota-tone');
      if (hideSpinner) doc.documentElement.setAttribute?.('data-agy-sb-hide-spinner', 'true');
      else doc.documentElement.removeAttribute?.('data-agy-sb-hide-spinner');
    }

    function mountBeam(layer) {
      if (!layer || layer.firstChild || typeof doc?.createElement !== 'function') return;
      const build = (wrapClass, innerClass) => {
        const wrap = doc.createElement('span');
        wrap.className = wrapClass;
        const fade = doc.createElement('span');
        fade.className = 'agy-sb-fade';
        const slide = doc.createElement('span');
        slide.className = 'agy-sb-slide';
        const inner = doc.createElement('span');
        inner.className = innerClass;
        for (const spotClass of ['agy-sb-p1', 'agy-sb-p2', 'agy-sb-p3']) {
          const spot = doc.createElement('span');
          spot.className = spotClass;
          inner.append(spot);
        }
        slide.append(inner);
        fade.append(slide);
        wrap.append(fade);
        return wrap;
      };
      layer.append(build('agy-sb-beam-glow', 'agy-sb-plume'));
      layer.append(build('agy-sb-beam-border', 'agy-sb-edge'));
    }

    function clearRowDecoration(row) {
      if (!row) return;
      if (row.dataset?.agySbRunning) delete row.dataset.agySbRunning;
      row.removeAttribute?.('data-agy-sb-running');
      if (row.dataset?.agySbState) delete row.dataset.agySbState;
      row.removeAttribute?.('data-agy-sb-state');
      const layers = row.querySelectorAll?.('[data-agy-powertools-root="sidebar-beam"]') || [];
      for (const layer of layers) layer.remove?.();
      const hidden = row.querySelectorAll?.('[data-agy-sb-native-spinner]') || [];
      for (const el of hidden) {
        if (el.dataset?.agySbNativeSpinner) delete el.dataset.agySbNativeSpinner;
        el.removeAttribute?.('data-agy-sb-native-spinner');
      }
    }

    function applyRowDecoration(row, status, hideSpinner) {
      if (!row) return;
      if (row.dataset) {
        row.dataset.agySbRunning = 'true';
        row.dataset.agySbState = status || 'running';
      }
      row.setAttribute?.('data-agy-sb-running', 'true');
      row.setAttribute?.('data-agy-sb-state', status || 'running');
      let layer = row.querySelector?.('[data-agy-powertools-root="sidebar-beam"]') || null;
      if (!layer && typeof doc?.createElement === 'function') {
        layer = doc.createElement('span');
        layer.className = 'agy-sb-beam-layer';
        mountBeam(layer);
        layer.dataset.agyPowertoolsRoot = 'sidebar-beam';
        layer.setAttribute?.('aria-hidden', 'true');
        if (typeof row.insertBefore === 'function') row.insertBefore(layer, row.firstChild || null);
        else row.append?.(layer);
      }
      if (hideSpinner) {
        const existing = row.querySelector?.('[data-agy-sb-native-spinner="true"]');
        if (!existing) {
          const spinner = findNativeSpinner(row);
          if (spinner) {
            if (spinner.dataset) spinner.dataset.agySbNativeSpinner = 'true';
            spinner.setAttribute?.('data-agy-sb-native-spinner', 'true');
          }
        }
      } else {
        const hidden = row.querySelectorAll?.('[data-agy-sb-native-spinner]') || [];
        for (const el of hidden) {
          if (el.dataset?.agySbNativeSpinner) delete el.dataset.agySbNativeSpinner;
          el.removeAttribute?.('data-agy-sb-native-spinner');
        }
      }
    }

    let monitorActive = false;
    function sync(force = false) {
      if (disposed || !doc) return;
      const settings = env.options?.() || {};
      const active = Boolean(settings.enabled && (settings.sidebarRunningBeam || settings.sidebarRunningGroup));
      if (!active && !monitorActive) return;
      monitorActive = active;
      if (active) {
        if (!style && doc.createElement) {
          style = doc.createElement('style');
          style.dataset.agySidebarMonitorStyle = '';
          style.textContent = buildStylesheet();
          doc.head?.append?.(style);
        }
        ensureStoreSubscription();
        ensureNativeRowHoverListeners();
      } else {
        style?.remove?.(); style = null;
        storeUnsub?.(); storeUnsub = null;
        clearTimeout(storeTimer); storeTimer = null;
        activeResizeCleanup?.();
        nativeRowHoverCleanup?.();
        hideHoverCard(false);
        retainedItems.clear();
        lastSeenUnread.clear();
        pointerInGroup = false;
      }
      syncDocAttributes();
      const opts = env.options?.() || {};
      const enabled = Boolean(opts.enabled);
      const beamOn = Boolean(enabled && opts.sidebarRunningBeam);
      const hideSpinner = Boolean(beamOn && opts.sidebarHideNativeSpinner);
      const previewOn = Boolean(enabled && env.sidebarBeamPreview?.());
      const items = active ? getRunningItems() : [];
      const groupItems = active ? getGroupItems() : [];
      const runningMap = new Map();
      for (const item of items) {
        if (item?.id && item.id !== '__preview__') runningMap.set(item.id, item);
      }
      const rows = typeof doc.querySelectorAll === 'function' ? [...doc.querySelectorAll('.agy-sidebar-row')] : [];
      const activeId = env.currentId?.() || '';
      const effPalette = resolveEffectivePalette(opts);
      const effStyle = resolveEffectiveStyle(opts);
      const effSpeed = beamOn ? Math.max(0.25, Math.min(2, (Number(opts.sidebarRunningBeamSpeed) || 100) / 100)) : '';
      const effQuotaTone = beamOn && effPalette === 'quota' ? String(env.quotaTone?.() || '') : '';
      const sig = [
        enabled ? 1 : 0,
        beamOn ? 1 : 0,
        hideSpinner ? 1 : 0,
        opts.sidebarRunningGroup ? 1 : 0,
        opts.sidebarRunningGroupKeepUnread ? 1 : 0,
        effPalette,
        effStyle,
        effSpeed,
        effQuotaTone,
        opts.language || 'zh-CN',
        previewOn ? 1 : 0,
        activeId,
        rows.length,
        groupItems.map(it => `${it.id}:${it.status}:${it.activeSubagents || 0}:${it.stepCount || 0}:${it.updatedAtMs || 0}:${it.title}:${it.projectName}`).join(',')
      ].join('|');

      let previewFallbackRow = null;
      if (beamOn && previewOn && runningMap.size === 0 && rows.length > 0) {
        previewFallbackRow = rows.find(r => {
          const cid = extractConversationIdFromHref(r.querySelector?.('a[href^="/c/"]')?.getAttribute?.('href'));
          return activeId && cid === activeId;
        }) || rows[0];
      }

      for (const row of rows) {
        if (!beamOn) {
          if (row.dataset?.agySbRunning || row.querySelector?.('[data-agy-powertools-root="sidebar-beam"]')) {
            clearRowDecoration(row);
          }
          continue;
        }
        const href = row.querySelector?.('a[href^="/c/"]')?.getAttribute?.('href') || '';
        const cid = extractConversationIdFromHref(href);
        const info = (cid && runningMap.get(cid)) || (row === previewFallbackRow ? { status: 'running' } : null);
        if (info) applyRowDecoration(row, info.status, hideSpinner);
        else if (row.dataset?.agySbRunning || row.querySelector?.('[data-agy-powertools-root="sidebar-beam"]')) {
          clearRowDecoration(row);
        }
      }

      if (hoveredItemId && hoveredSource === 'group' && !groupItems.some(it => it.id === hoveredItemId)) {
        hideHoverCard(false);
      } else if (hoveredItemId && hoveredSource === 'native' && hoveredAnchor?.isConnected === false) {
        hideHoverCard(false);
      }

      if (force || sig !== lastRowSyncKey) {
        lastRowSyncKey = sig;
        emitMonitor();
      }
    }

    function ensureStoreSubscription() {
      if (disposed || storeUnsub || typeof env.adapter?.subscribeStore !== 'function') return;
      try {
        const unsub = env.adapter.subscribeStore(() => {
          if (disposed || storeTimer) return;
          storeTimer = setTimeout(() => {
            storeTimer = null;
            if (!disposed) sync();
          }, 120);
        });
        if (typeof unsub === 'function') storeUnsub = unsub;
      } catch {}
    }

    function RunningGroup() {
      if (R?.useSyncExternalStore) R.useSyncExternalStore(subscribe, () => monitorRev);
      const [isCollapsed, setIsCollapsed] = R?.useState ? R.useState(() => collapsed) : [collapsed, () => {}];
      const opts = env.options?.() || {};
      if (!opts.enabled || !opts.sidebarRunningGroup) return null;
      const items = getGroupItems();
      if (!items.length) return null;
      const hasRunning = items.some(item => item.status !== 'unread' && item.status !== 'read');
      const hasUnread = items.some(item => item.status === 'unread' || item.status === 'read');
      const activeBadgeCount = items.filter(item => item.status !== 'read').length;
      const groupTitle = hasUnread && !hasRunning
        ? uiText('未读', 'Unread')
        : (hasUnread && hasRunning ? uiText('未读 / 进行中', 'Unread / Running') : uiText('进行中', 'Running'));
      const beamOn = Boolean(opts.sidebarRunningBeam);
      const activeId = env.currentId?.() || '';
      const toggleCollapse = () => {
        collapsed = !isCollapsed;
        setIsCollapsed(collapsed);
      };
      const iconEl = (name, size, extra) => {
        if (typeof env.icon === 'function') return env.icon(name, size, extra);
        return h('span', { 'aria-hidden': true, ...(extra || {}) }, name === 'chevron_right' ? '›' : '');
      };
      const runningSpinner = () => h('span', {
        className: 'pt-run-spinner',
        'data-testid': 'agy-run-indicator-running',
        'aria-hidden': true
      },
        h('span', { className: 'pt-run-spinner-dot' }),
        h('span', { className: 'pt-run-spinner-dot' }),
        h('span', { className: 'pt-run-spinner-dot' }),
        h('span', { className: 'pt-run-spinner-dot' }));
      const statusBadge = item => {
        if (item.preview) {
          return h('span', { className: 'pt-run-status-wrap' },
            h('span', { className: 'pt-run-badge', 'data-tone': 'preview', 'data-testid': 'agy-run-badge-preview' }, uiText('预览', 'Preview')),
            runningSpinner());
        }
        if (item.status === 'waiting') return h('span', { className: 'pt-run-badge', 'data-tone': 'waiting', 'data-testid': 'agy-run-badge-waiting' }, uiText('待确认', 'Waiting'));
        if (item.status === 'stopping') return h('span', { className: 'pt-run-badge', 'data-tone': 'stopping', 'data-testid': 'agy-run-badge-stopping' }, uiText('停止中', 'Stopping'));
        if (item.status === 'read') return null;
        if (item.status === 'unread') {
          return h('span', {
            className: 'pt-run-unread-dot',
            role: 'img',
            'aria-label': uiText('未读', 'Unread'),
            'data-testid': 'agy-run-badge-unread'
          });
        }
        const subBadge = item.activeSubagents > 0
          ? h('span', { className: 'pt-run-badge', 'data-tone': 'subagent', 'data-testid': 'agy-run-badge-subagents' },
              uiText(`${item.activeSubagents} 子任务`, `${item.activeSubagents} sub`))
          : null;
        return h('span', { className: 'pt-run-status-wrap' }, subBadge, runningSpinner());
      };
      const onGroupEnter = () => { pointerInGroup = true; };
      const onGroupLeave = () => {
        const wasIn = pointerInGroup;
        pointerInGroup = false;
        hideHoverCard(true);
        if (wasIn && flushNonCurrentRetained()) sync(true);
      };
      return h('section', {
        className: 'pt-run-group',
        'data-testid': 'agy-sidebar-running-group',
        'data-resizable': !isCollapsed ? 'true' : undefined,
        'aria-label': uiText('进行中会话监控', 'Running conversations'),
        onPointerEnter: onGroupEnter,
        onMouseEnter: onGroupEnter,
        onPointerLeave: onGroupLeave,
        onMouseLeave: onGroupLeave
      },
        h('div', { className: 'pt-run-head' },
          h('button', {
            type: 'button',
            className: 'pt-run-toggle',
            'aria-expanded': String(!isCollapsed),
            'data-testid': 'agy-sidebar-running-toggle',
            onClick: toggleCollapse
          },
            iconEl('chevron_right', 14, { className: 'pt-run-chev', 'aria-hidden': true }),
            h('span', { className: 'truncate' }, groupTitle),
            h('span', { className: 'pt-run-count', 'data-testid': 'agy-sidebar-running-count' }, String(activeBadgeCount)))),
        !isCollapsed && h('div', {
          className: 'pt-run-list',
          role: 'list',
          'data-testid': 'agy-sidebar-running-list',
          style: { maxHeight: `${listMaxHeight}px` },
          onScroll: () => hideHoverCard(false),
          onPointerLeave: () => hideHoverCard(true)
        },
          ...items.map(item => {
            const isCurrent = Boolean(!item.preview && activeId && item.id === activeId);
            const isUnreadOrRead = item.status === 'unread' || item.status === 'read';
            const showItemBeam = beamOn && !isUnreadOrRead;
            const href = item.preview ? undefined : `/c/${encodeURIComponent(item.id)}`;
            const badge = statusBadge(item);
            return h(item.preview ? 'div' : 'a', {
              key: item.id,
              role: 'listitem',
              href,
              className: 'pt-run-item',
              'aria-current': isCurrent ? 'page' : undefined,
              'data-testid': 'agy-sidebar-running-item',
              'data-conversation-id': item.id,
              'data-status': item.status || 'running',
              'data-agy-sb-running': showItemBeam ? 'true' : undefined,
              'data-agy-sb-state': showItemBeam ? (item.status || 'running') : undefined,
              onPointerEnter: event => scheduleHoverCard(item, event.currentTarget),
              onMouseEnter: event => { if (hoveredItemId !== item.id) scheduleHoverCard(item, event.currentTarget); },
              onPointerLeave: () => hideHoverCard(true),
              onMouseLeave: () => hideHoverCard(true),
              onFocus: event => scheduleHoverCard(item, event.currentTarget, true),
              onBlur: () => hideHoverCard(false),
              onPointerDown: () => hideHoverCard(false),
              onClick: item.preview ? undefined : event => {
                hideHoverCard(false);
                if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
                  event.preventDefault?.();
                  retainUnreadItem(item);
                  env.onConversationOpen?.(item.id);
                  void env.navigateToConversation?.(item.id, item.projectId || '');
                }
              }
            },
              showItemBeam && h('span', { className: 'agy-sb-beam-layer', 'data-agy-powertools-root': 'sidebar-beam', 'aria-hidden': true },
                h('span', { className: 'agy-sb-beam-glow' }, h('span', { className: 'agy-sb-fade' }, h('span', { className: 'agy-sb-slide' }, h('span', { className: 'agy-sb-plume' }, h('span', { className: 'agy-sb-p1' }), h('span', { className: 'agy-sb-p2' }), h('span', { className: 'agy-sb-p3' }))))),
                h('span', { className: 'agy-sb-beam-border' }, h('span', { className: 'agy-sb-fade' }, h('span', { className: 'agy-sb-slide' }, h('span', { className: 'agy-sb-edge' }, h('span', { className: 'agy-sb-p1' }), h('span', { className: 'agy-sb-p2' }), h('span', { className: 'agy-sb-p3' })))))),
              h('div', { className: 'pt-run-top' },
                h('span', { className: 'pt-run-title' }, item.title || item.id),
                badge),
              (item.projectName || item.stepCount > 0) && h('div', { className: 'pt-run-meta' },
                item.projectName && h('span', { className: 'pt-run-proj' },
                  iconEl('folder', 11, { 'aria-hidden': true }),
                  h('span', { className: 'truncate' }, item.projectName)),
                item.stepCount > 0 && h('span', { className: 'pt-run-steps' },
                  uiText(`${item.stepCount} 步`, `${item.stepCount} steps`))));
          })),
        !isCollapsed && h('div', {
          className: 'pt-run-resize',
          role: 'separator',
          'aria-orientation': 'horizontal',
          'aria-label': uiText('调整监控分组高度', 'Resize monitor group height'),
          'aria-valuemin': MIN_LIST_HEIGHT,
          'aria-valuemax': maxListHeightLimit(),
          'aria-valuenow': listMaxHeight,
          tabIndex: 0,
          'data-testid': 'agy-sidebar-running-resize',
          'data-resizing': isResizing ? 'true' : undefined,
          'data-pt-tip': uiText('拖拽调整高度，双击恢复默认', 'Drag to resize height; double-click to reset'),
          'data-pt-tip-place': 'right',
          onPointerDown: startResize,
          onMouseDown: event => { if (!isResizing) startResize(event); },
          onDoubleClick: event => {
            event.preventDefault?.();
            setListHeight(null, true);
          },
          onKeyDown: event => {
            if (event.key === 'ArrowDown') { event.preventDefault?.(); setListHeight(listMaxHeight + 24, true); }
            else if (event.key === 'ArrowUp') { event.preventDefault?.(); setListHeight(listMaxHeight - 24, true); }
            else if (event.key === 'Home' || event.key === '0') { event.preventDefault?.(); setListHeight(null, true); }
          }
        }, h('span', { className: 'pt-run-resize-bar', 'aria-hidden': true })));
    }

    function dispose() {
      disposed = true;
      activeResizeCleanup?.();
      nativeRowHoverCleanup?.();
      hideHoverCard(false);
      hoverCard?.remove?.();
      hoverCard = null;
      previewCache.clear();
      previewStateCache.clear();
      previewInflight.clear();
      retainedItems.clear();
      lastSeenUnread.clear();
      pointerInGroup = false;
      if (storeTimer) { clearTimeout(storeTimer); storeTimer = null; }
      if (storeUnsub) { try { storeUnsub(); } catch {} storeUnsub = null; }
      if (doc?.querySelectorAll) {
        for (const row of doc.querySelectorAll('.agy-sidebar-row')) clearRowDecoration(row);
      }
      doc?.documentElement?.removeAttribute?.('data-agy-sb-palette');
      doc?.documentElement?.removeAttribute?.('data-agy-sb-style');
      doc?.documentElement?.removeAttribute?.('data-agy-sb-quota-tone');
      doc?.documentElement?.removeAttribute?.('data-agy-sb-hide-spinner');
      doc?.documentElement?.style?.removeProperty?.('--agy-sb-beam-speed');
      style?.remove?.();
      listeners.clear();
    }

    return {
      sync,
      RunningGroup,
      dispose,
      getRunningItems,
      getGroupItems
    };
  }

  globalThis.__agySidebarMonitor = createSidebarMonitor;
  globalThis.__agySidebarMonitorHelpers = {
    PALETTE_DEFS,
    QUOTA_TONE_DEFS,
    BEAM_STYLES,
    expandPaletteStops,
    resolveEffectivePalette,
    resolveEffectiveStyle,
    extractConversationIdFromHref,
    findNativeSpinner,
    cleanPreviewText,
    formatHoverTime,
    extractConversationPreview,
    buildStylesheet
  };
})();
