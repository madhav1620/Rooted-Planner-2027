<script lang="ts">
  import { Ellipsis, Timer } from '@lucide/svelte';
  import { nav, PAGES } from './nav.svelte';
  import Sheet from './Sheet.svelte';

  let more = $state(false), pointer = $state<number | null>(null);
  const at = $derived(PAGES.findIndex(([id]) => id === nav.view));
  const tab = $derived(Math.min(at, 4)); // on the phone, everything past the fourth page sits behind More
  let was = $state(0), forward = $state(true);
  $effect(() => { forward = at >= was; was = at; });
  let drop: HTMLElement;
  $effect(() => { void tab; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) drop.animate({ scale: ['1', '1.22 0.86', '1'] }, { duration: 420, easing: 'ease-out' }); });
  /** Symbols near the pointer swell, like the Mac dock. Each slot is 50px. */
  const swell = (i: number) => (pointer === null ? 1 : 1 + 0.32 * Math.max(0, 1 - Math.abs(pointer - (i * 50 + 25)) / 90));
</script>

<nav class="dock lens" aria-label="Pages" onpointermove={(e) => (pointer = e.clientY - e.currentTarget.getBoundingClientRect().top - 9)} onpointerleave={() => (pointer = null)}>
  <i class="blob" class:forward style:--i={at}></i>
  {#each PAGES as [id, name, Icon], i}
    <button data-tour={id} aria-label={name} aria-current={nav.view === id ? 'page' : undefined} onclick={() => nav.go(id)}><span style:scale={swell(i)}><Icon size={22} /></span><b>{name}</b></button>
  {/each}
  <button class="focus" data-tour="focus" aria-label="Focus" onclick={() => (nav.focus = true)}><span style:scale={swell(PAGES.length)}><Timer size={22} /></span><b>Focus</b></button>
</nav>

<nav class="tabs lens" aria-label="Pages">
  <i class="blob" bind:this={drop} style:--i={tab}></i>
  {#each PAGES.slice(0, 4) as [id, name, Icon]}<button data-tour={id} aria-current={nav.view === id ? 'page' : undefined} onclick={() => nav.go(id)}><Icon size={22} />{name}</button>{/each}
  <button data-tour="more" aria-current={at > 3 ? 'page' : undefined} onclick={() => (more = true)}><Ellipsis size={22} />More</button>
</nav>
<Sheet title="More" bind:open={more}>
  <ul class="more">
    {#each PAGES.slice(4) as [id, name, Icon]}<li><button onclick={() => { more = false; nav.go(id); }}><Icon size={26} />{name}</button></li>{/each}
    <li><button onclick={() => { more = false; nav.focus = true; }}><Timer size={26} />Focus</button></li>
  </ul>
</Sheet>

<style>
  .dock { position: fixed; left: 16px; top: 50%; translate: 0 -50%; z-index: 10; width: 66px; padding: 9px 8px; border-radius: 33px; display: grid; }
  .dock button { position: relative; height: 50px; display: grid; place-items: center; border-radius: 25px; color: var(--ink); }
  .dock span { display: grid; transition: scale 0.18s ease-out; transform-origin: 30% 50%; } .dock button:active span { scale: 0.85 !important; }
  .dock b { position: absolute; left: calc(100% + 16px); padding: 7px 14px; border-radius: 16px; background: var(--pop); box-shadow: var(--shade); font-size: 0.88rem; font-weight: 620; white-space: nowrap; pointer-events: none; opacity: 0; translate: -10px 0; scale: 0.9; transform-origin: 0 50%; transition: opacity 0.15s, translate 0.4s var(--spring), scale 0.4s var(--spring); }
  .dock button:is(:hover, :focus-visible) b { opacity: 1; translate: 0; scale: 1; }
  .focus { margin-top: 9px; } .focus::before { content: ''; position: absolute; top: -5px; width: 26px; height: 1px; background: var(--line); }
  [aria-current] { color: var(--on-accent) !important; }
  /* A drop that pulls towards the new page: the leading edge arrives first and the tail catches up. */
  .blob { position: absolute; border-radius: 25px; background: linear-gradient(oklch(from var(--accent) calc(l + 0.06) c h), var(--accent)); box-shadow: inset 0 1px 0 #ffffff80, inset 0 -8px 14px -8px #ffffff59, 0 4px 14px oklch(from var(--accent) l c h / 0.4); }
  .dock .blob { inset-inline: 8px; top: calc(9px + var(--i) * 50px); bottom: calc(100% - 59px - var(--i) * 50px); transition: top 0.28s var(--ease), bottom 0.6s var(--spring); }
  .dock .blob.forward { transition: top 0.6s var(--spring), bottom 0.28s var(--ease); }
  .tabs { display: none; }
  .more { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .more button { width: 100%; min-height: 92px; border-radius: 24px; background: var(--fill); display: grid; place-items: center; align-content: center; gap: 8px; font-weight: 620; } .more :global(svg) { color: var(--accent); }
  @media (max-width: 860px) {
    .dock { display: none; }
    .tabs { position: fixed; left: 12px; right: 86px; bottom: calc(12px + var(--safe-b)); z-index: 10; height: 64px; padding: 5px; border-radius: 32px; display: grid; grid-template-columns: repeat(5, 1fr); }
    .tabs button { position: relative; display: grid; place-items: center; align-content: center; gap: 1px; font-size: 0.68rem; font-weight: 640; border-radius: 27px; }
    .tabs .blob { inset-block: 5px; left: 5px; width: calc((100% - 10px) / 5); translate: calc(var(--i) * 100%); border-radius: 27px; transition: translate 0.45s var(--spring); }
  }
</style>
