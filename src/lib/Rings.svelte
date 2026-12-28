<script lang="ts">
  import { db } from './db.svelte';
  import { ICON } from './icons';
  import { parts } from './insight';

  let at = $state(-1);
  const all = $derived(parts(db.days, db.profile, db.today));
  const rings = $derived(all.filter((x) => ['tasks', 'habits', 'water'].includes(x.key)));
  const total = $derived(Math.round((all.reduce((n, x) => n + x.value, 0) / Math.max(1, all.length)) * 100));
  const now = $derived(all[at]);
</script>

<div class="rings">
  <div class="big-ring">
    <svg viewBox="0 0 200 200" role="img" aria-label="Today is {total}% done">
      {#each rings as r, i}
        {@const R = 88 - i * 22}
        <g style:--c="var(--{r.key})" class:dim={now && now.key !== r.key}><circle cx="100" cy="100" r={R} class="track" /><circle cx="100" cy="100" r={R} class="fill" pathLength="1" stroke-dasharray="{Math.max(0.001, r.value)} 2" style:--i={i} /></g>
      {/each}
    </svg>
    <p><strong class="num">{now ? Math.round(now.value * 100) : total}</strong><span class="soft small">{now ? now.name : 'today'}</span></p>
  </div>
  <ul>{#each all as x, i (x.key)}{@const Icon = ICON[x.key]}
    <li><button class:dim={now && at !== i} aria-label="{x.name}: {x.text}" onpointerenter={() => (at = i)} onpointerleave={(e) => { if (e.pointerType === 'mouse') at = -1; }} onpointercancel={() => (at = -1)} onfocus={() => (at = i)} onblur={() => (at = -1)}><span class="dot" style:--c="var(--{x.key})"><Icon size={16} /></span><span class="bar" style:--c="var(--{x.key})"><i style:width="{x.value * 100}%"></i></span></button>{#if at === i}<span class="tip">{x.text}</span>{/if}</li>
  {/each}</ul>
</div>

<style>
  .rings { display: grid; justify-items: center; gap: 18px; }
  .big-ring { position: relative; width: 208px; } svg { display: block; rotate: -90deg; }
  circle { fill: none; stroke: var(--c); stroke-width: 17; } .track { opacity: 0.18; } .fill { stroke-linecap: round; transition: stroke-dasharray 1s var(--ease); animation: wind 1.2s calc(var(--i) * 0.12s + 0.2s) var(--ease) backwards; } @keyframes wind { from { stroke-dasharray: 0.001 2; } }
  g, button { transition: opacity 0.2s; } .dim { opacity: 0.35; }
  p { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; line-height: 1; } strong { font: 680 1.35rem/1 var(--display); } p span { font-size: 0.68rem; }
  ul { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 0 18px; } li { position: relative; } button { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 40px; } .bar { flex: 1; } .dot { width: 28px; height: 28px; } .tip { left: 50%; top: 2px; }
</style>
