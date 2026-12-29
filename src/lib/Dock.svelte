<script lang="ts">
  import { db } from './db.svelte';
  import { music } from './music.svelte';
  import { nav, PAGES } from './nav.svelte';
  import Player from './Player.svelte';
  import Roulette from './Roulette.svelte';

  const FIRST = PAGES.slice(0, 4); // the rest sit behind More
  let pointer = $state<number | null>(null);
  const tab = $derived(Math.min(PAGES.findIndex(([id]) => id === nav.view), 4));
  let was = $state(0), forward = $state(true);
  $effect(() => { forward = tab >= was; was = tab; });
  let drop: HTMLElement;
  $effect(() => { void tab; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) drop.animate({ scale: ['1', '1.24 0.88', '1'] }, { duration: 420, easing: 'ease-out' }); });
  /** Symbols near the pointer swell, like the Mac dock. Each slot is 54px. */
  const swell = (i: number) => (pointer === null ? 1 : 1 + 0.28 * Math.max(0, 1 - Math.abs(pointer - (i * 54 + 27)) / 90));

  // On the phone the bar shrinks while you read down a page, and comes back when you turn around or pick a page.
  let small = $state(false), last = 0;
  function scrolled() {
    const y = Math.max(0, scrollY), by = y - last;
    if (Math.abs(by) < 12) return;
    small = by > 0 && y > 60;
    last = y;
  }
  $effect(() => { void nav.view; small = false; last = 0; });
  const Now = $derived(PAGES.find(([id]) => id === nav.view)![2]);
  const mini = $derived(db.status.mobile && nav.view !== 'today' && !!music.now);
</script>

<svelte:window onscroll={scrolled} />
<nav class="dock lens" aria-label="Pages" onpointermove={(e) => (pointer = e.clientY - e.currentTarget.getBoundingClientRect().top - 7)} onpointerleave={() => (pointer = null)}>
  <i class="blob" class:forward style:--i={tab}></i>
  {#each FIRST as [id, name, Icon], i}
    <button data-tour={id} aria-label={name} aria-current={nav.view === id ? 'page' : undefined} onclick={() => nav.go(id)}><span style:scale={swell(i)}><Icon size={22} /></span><b>{name}</b></button>
  {/each}
  <Roulette facing={0} here={tab === 4} />
</nav>

{#if mini}<div class="mini lens" class:small><Player mini /></div>{/if}
<nav class="tabs lens" class:small aria-label="Pages" inert={small}>
  <i class="blob" bind:this={drop} style:--i={tab}></i>
  {#each FIRST as [id, name, Icon]}<button data-tour={id} aria-current={nav.view === id ? 'page' : undefined} onclick={() => { if (nav.view === id) scrollTo({ top: 0, behavior: 'smooth' }); nav.go(id); }}><Icon size={22} />{name}</button>{/each}
  <Roulette facing={-90} here={tab === 4} />
</nav>
<button class="puck lens" class:small aria-label="Show the tab bar" inert={!small} onclick={() => (small = false)}><Now size={24} /></button>

<style>
  .dock { position: fixed; left: 16px; top: 50%; translate: 0 -50%; z-index: 10; width: 68px; padding: 7px; border-radius: 34px; display: grid; }
  .dock :global(button:not(.hub, .stop)) { position: relative; width: 54px; height: 54px; display: grid; place-items: center; border-radius: 27px; color: var(--ink); transition: scale 0.4s var(--spring); }
  .dock :global(button:not(.hub, .stop):active) { scale: 0.88; }
  .dock span { display: grid; transition: scale 0.18s ease-out; transform-origin: 30% 50%; }
  .dock :global(b) { position: absolute; left: calc(100% + 16px); padding: 7px 14px; border-radius: 16px; background: var(--pop); box-shadow: var(--shade); font-size: 0.88rem; font-weight: 620; white-space: nowrap; pointer-events: none; opacity: 0; translate: -10px 0; scale: 0.9; transform-origin: 0 50%; transition: opacity 0.15s, translate 0.4s var(--spring), scale 0.4s var(--spring); }
  .dock :global(button:is(:hover, :focus-visible) b) { opacity: 1; translate: 0; scale: 1; }
  nav :global([aria-current] > svg), nav :global([aria-current] > span > svg) { fill: currentColor; fill-opacity: 0.24; stroke-width: 2.3; }
  /* A clear lens that sits proud of the bar and pulls towards the new page: the leading edge arrives first and the tail catches up. */
  .blob { position: absolute; border-radius: 30px; background: var(--raised); box-shadow: var(--raise); }
  .dock .blob { inset-inline: 5px; top: calc(5px + var(--i) * 54px); bottom: calc(100% - 63px - var(--i) * 54px); transition: top 0.28s var(--ease), bottom 0.6s var(--spring); }
  .dock .blob.forward { transition: top 0.6s var(--spring), bottom 0.28s var(--ease); }
  .tabs, .puck, .mini { display: none; }
  @media (max-width: 860px) {
    .dock { display: none; }
    .tabs, .puck, .mini { position: fixed; left: 12px; bottom: calc(12px + var(--safe-b)); z-index: 10; height: 64px; border-radius: 32px; transition: scale 0.45s var(--spring), opacity 0.2s; }
    .tabs { right: 86px; padding: 5px; display: grid; grid-template-columns: repeat(5, 1fr); transform-origin: 0 50%; }
    .tabs :global(button:not(.hub, .stop)) { position: relative; display: grid; place-items: center; align-content: center; gap: 1px; font-size: 0.68rem; font-weight: 640; border-radius: 27px; transition: scale 0.4s var(--spring); } .tabs :global(b) { font-weight: inherit; }
    .tabs :global([aria-current]) { scale: 1.09; }
    .tabs .blob { inset-block: 2px; left: 5px; width: calc((100% - 10px) / 5); translate: calc(var(--i) * 100%); border-radius: 30px; transition: translate 0.45s var(--spring); }
    .tabs.small { scale: 0.22 1; opacity: 0; pointer-events: none; }
    .puck { width: 64px; display: grid; place-items: center; color: var(--ink); } .puck:not(.small) { scale: 0.5; opacity: 0; pointer-events: none; } .puck:active { scale: 0.9; }
    /* What is playing rides above the bar, and drops in beside the shrunken one. */
    .mini { display: block; right: 12px; height: 58px; border-radius: 29px; translate: 0 -76px; transition: translate 0.45s var(--spring), left 0.35s var(--ease), right 0.35s var(--ease); } .mini.small { left: 86px; right: 86px; translate: 0 -3px; }
  }
</style>
