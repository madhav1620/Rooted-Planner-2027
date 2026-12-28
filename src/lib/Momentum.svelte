<script lang="ts">
  import { TrendingDown, TrendingUp, Waves } from '@lucide/svelte';
  import Chart from './Chart.svelte';
  import { db } from './db.svelte';
  import { ICON } from './icons';
  import * as L from './logic';
  import { scores, trend, whyDay, whyPart, whyWeek, type Key } from './insight';
  import Why from './Why.svelte';

  const RANGE = [[7, 'Week', 'Week before'], [30, 'Month', 'Month before'], [90, '3 months', '3 before'], [365, 'Year', '']] as const;
  let n = $state(7), open = $state<Key | null>(null);
  const was = $derived(RANGE.find((r) => r[0] === n)!);
  // The verdict keeps to the last week whatever the chart shows, because that is what you can still change.
  const t = $derived(trend(db.days, db.profile, db.today));
  // Up to yesterday: a day in progress always looks like a fall. Someone's very first day is shown, or there would be nothing.
  const data = $derived(scores(db.days, db.profile, db.days.start < db.today ? L.addDays(db.today, -1) : db.today, n));
  const LOOK = { up: [TrendingUp, 'Improving', 'up'], down: [TrendingDown, 'Slipping', 'down'], steady: [Waves, 'Steady', ''] } as const;
  const look = $derived(LOOK[t.word]);
  const moved = $derived(t.parts.filter((x) => Math.abs(x.delta) >= 5).slice(0, 4));
</script>

<div class="head">
  {#if t.ready}
    {@const Icon = look[0]}
    <p class="big">{t.now}</p>
    <div class="grow"><h2 class="row {look[2]}" style:gap="7px"><Icon size={22} />{look[1]}</h2><p class="soft small num">{t.delta > 0 ? '+' : t.delta < 0 ? '−' : ''}{Math.abs(t.delta)} on the week before</p></div>
  {:else}
    <div class="grow"><h2>Your momentum</h2><p class="soft small">{t.need > 1 ? `${t.need} more days` : 'One more day'} until Rooted can compare weeks</p></div>
  {/if}
  <div class="choices" role="group" aria-label="Range">{#each RANGE as [d, name]}<button aria-pressed={n === d} onclick={() => (n = d)}>{name}</button>{/each}</div>
</div>
{#key n}<Chart title="Daily score" {data} kind="line" max={100} height={190} names={n < 365 ? [n === 7 ? 'This week' : 'Now', was[2]] : undefined} why={(d) => (n < 365 ? whyDay(db.days, db.profile, d) : whyWeek(db.days, db.profile, d))} />{/key}
{#if moved.length}
  <ul class="moved">
    {#each moved as x (x.key)}{@const Icon = ICON[x.key]}
      <li><button class="chip" aria-label="{x.name} {x.delta > 0 ? 'up' : 'down'} {Math.abs(x.delta)}" onpointerenter={() => (open = x.key)} onpointerdown={() => (open = x.key)} onpointerleave={(e) => { if (e.pointerType === 'mouse') open = null; }} onfocus={() => (open = x.key)} onblur={() => (open = null)}>
        <span class="dot" style:--c="var(--{x.key})"><Icon size={16} /></span>{x.name}<strong class="num {x.delta > 0 ? 'up' : 'down'}">{x.delta > 0 ? '+' : '−'}{Math.abs(x.delta)}</strong></button>
        {#if open === x.key}<div class="tip"><Why reasons={whyPart(db.days, db.profile, db.today, x.key)} /></div>{/if}</li>
    {/each}
  </ul>
{/if}

<style>
  .head { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin-bottom: 14px; } .head .big { font-size: 3.3rem; } .head .grow { flex-basis: 170px; }
  .choices { gap: 3px; padding: 3px; border-radius: 21px; background: var(--fill); } .choices button { min-height: 36px; padding: 4px 12px; background: none; font-size: 0.85rem; box-shadow: none; } .choices [aria-pressed='true'] { background: var(--accent); }
  .moved { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; } li { position: relative; } .tip { left: 50%; top: -8px; }
  .chip { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 5px 14px 5px 6px; border-radius: 22px; background: var(--fill); font-size: 0.88rem; font-weight: 560; }
</style>
