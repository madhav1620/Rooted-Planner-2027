<script lang="ts">
  import { db } from './db.svelte';
  import { nav } from './nav.svelte';

  const STEPS = ([
    ['', 'Welcome in', 'A new place every week, under glass. Pick your own tint in Settings.'],
    ['level', 'Your little world', 'It grows with your level. Everything you finish adds XP.'],
    ['score', 'Are you improving?', 'Touch any point to see why that day went up or down.'],
    ['add', 'Just type it', '“Call Dad tomorrow 6:30 pm” gets its own day and time.'],
    ['habits', 'Tap what’s done', 'Three workouts, a rest day between at most, earn a cheat meal.'],
    ['water', 'Fill the glass', 'One tap, one glass.'],
    ['focus', 'Focus', 'Pick one thing. Everything else disappears.'],
    ['journal', 'End the day by talking', 'A minute before bed is plenty.'],
    ['ai', 'Ask anything', 'Your assistant lives in this bubble.'],
    ['settings', 'Make it yours', 'Theme, phone, watch and assistant are here.'],
  ]).filter(([id]) => id !== 'score' || !db.status.mobile);
  let i = $state(0), box = $state<DOMRect | null>(null), card = $state<HTMLElement>();

  // On the phone some pages sit behind More, so point there when the target itself is hidden.
  const find = (id: string) => [...document.querySelectorAll(`[data-tour="${id}"], [data-tour="more"]`)].find((e) => e.getClientRects().length > 0);
  function place() { box = STEPS[i][0] ? (find(STEPS[i][0])?.getBoundingClientRect() ?? null) : null; }
  $effect(() => {
    const t = STEPS[i][0] && find(STEPS[i][0]);
    if (t && getComputedStyle(t.closest('nav') ?? t).position !== 'fixed') t.scrollIntoView({ block: 'center' }); else scrollTo(0, 0);
    place();
    card?.focus();
  });
  $effect(() => nav.over(() => (nav.tour = false)));
  const below = $derived(!box || box.top + box.height / 2 < innerHeight / 2);
</script>

<svelte:window onresize={place} onscroll={place} onkeydown={(e) => { if (e.key === 'Escape') nav.tour = false; }} />
<div class="tour" class:plain={!box}>
  {#if box}<div class="hole" style:left="{box.left - 8}px" style:top="{box.top - 8}px" style:width="{box.width + 16}px" style:height="{box.height + 16}px"></div>{/if}
  <div class="lens card" bind:this={card} role="dialog" aria-modal="true" aria-labelledby="tour-title" tabindex="-1" style:top={box ? (below ? `${Math.min(innerHeight - 250, box.bottom + 24)}px` : 'auto') : '46%'} style:bottom={box && !below ? `${Math.min(innerHeight - 250, innerHeight - box.top + 24)}px` : 'auto'}
    style:left={box ? `clamp(16px, ${box.left + box.width / 2 - 180}px, calc(100vw - min(360px, 100vw - 32px) - 16px))` : 'calc(50vw - min(180px, 50vw - 16px))'}>
    <h2 id="tour-title">{STEPS[i][1]}</h2>
    <p>{STEPS[i][2]}</p>
    <div class="row"><span class="soft small num grow">{i + 1} of {STEPS.length}</span>
      {#if i < STEPS.length - 1}<button class="btn" onclick={() => (nav.tour = false)}>Skip</button><button class="btn main" onclick={() => i++}>Next</button>{:else}<button class="btn main" onclick={() => { nav.tour = false; scrollTo(0, 0); }}>Start my year</button>{/if}
    </div>
  </div>
</div>

<style>
  .tour { position: fixed; inset: 0; z-index: 60; } .plain { background: #07151b80; }
  .hole { position: absolute; border-radius: 34px; box-shadow: 0 0 0 200vmax #04121a99, inset 0 0 0 2px #ffffffb3; transition: all 0.6s var(--spring); }
  .tour .card { position: absolute; width: min(360px, calc(100vw - 32px)); padding: 22px; border-radius: 30px; background: var(--thick); display: grid; gap: 12px; outline: none; transition: top 0.6s var(--spring), left 0.6s var(--spring); }
</style>
