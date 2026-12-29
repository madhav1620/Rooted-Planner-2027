<script lang="ts">
  import { ChevronRight, Footprints, GlassWater, Mic, Moon, Plus, TrendingDown, TrendingUp, Waves } from '@lucide/svelte';
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
  import { db } from '../lib/db.svelte';
  import Globe from '../lib/Globe.svelte';
  import Habits from '../lib/Habits.svelte';
  import { trend } from '../lib/insight';
  import * as L from '../lib/logic';
  import { music } from '../lib/music.svelte';
  import { nav } from '../lib/nav.svelte';
  import Player from '../lib/Player.svelte';
  import Sheet from '../lib/Sheet.svelte';
  import TaskList from '../lib/TaskList.svelte';
  import Tick from '../lib/Tick.svelte';
  import Water from '../lib/Water.svelte';
  import { readWatch } from '../lib/watch';

  // The phone's first page: the view, what comes next, and three numbers. Everything else has its own page.
  const p = $derived(db.profile);
  const hour = $derived(db.now.getHours());
  const hello = $derived(hour < 4 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 21 ? 'Good evening' : 'Good night');
  const late = (time: string | null) => time ?? '99';
  const left = $derived([
    ...L.tasksOn(db.data, db.today, db.today).filter((t) => !t.done).map((t) => ({ id: t.id, title: t.title, time: t.time, tick: () => db.toggleTask(t) })),
    ...L.dueHabits(db.data, db.today).filter((h) => !L.isChecked(db.data, h.id, db.today)).map((h) => ({ id: h.id, title: h.title, time: h.time, tick: () => db.toggleHabit(h, db.today) })),
  ].sort((a, b) => late(a.time).localeCompare(late(b.time))));
  const body = $derived(L.vitals(db.data).get(db.today));
  const plan = $derived(L.sleepPlan(db.data, p, db.today));
  const ml = $derived(L.drunk(db.data, db.today));
  const t = $derived(trend(db.days, p, db.today));
  const LOOK = { up: [TrendingUp, 'Improving'], down: [TrendingDown, 'Slipping'], steady: [Waves, 'Steady'] } as const;
  const Way = $derived(LOOK[t.word][0]);
  const things = $derived(left.length === 1 ? 'One thing' : `${left.length} things`);
  const line = $derived(
    hour >= 20 || hour < 4 ? `Bed at ${plan.bed}. ${plan.why}`
    : !left.length ? 'Nothing left to do today.'
    : hour < 12 && body?.sleepMin ? `You slept ${L.span(body.sleepMin)}. ${things} for today.`
    : `${things} left today.`);
  let all = $state(false);

  const connected = $derived(db.data.vital.some((v) => v.id.endsWith(':watch')));
  async function open() {
    if (connected) return nav.go('body');
    try { if (!(await readWatch(true))) db.say('Connected. Steps show up here as your phone counts them'); } catch (e) { db.say(String(e)); }
  }
</script>

<div class="page home">
  <button class="lens chip" data-tour="level" onclick={() => nav.go('progress')}>
    <Globe size={40} /><strong>Level {db.level.n}</strong>{#if t.ready}<span class="row"><Way size={17} />{LOOK[t.word][1]}</span>{/if}
  </button>

  <div class="hello"><h1>{hello}{#if p.name},<br />{p.name}{/if}</h1><p>{line}</p></div>

  {#if music.now}<section class="panel song"><Player /></section>{/if}

  <section class="panel next" data-tour="add">
    <ul class="list">
      {#each left.slice(0, 3) as x (x.id)}
        <li animate:flip={{ duration: 380 }} in:fade={{ duration: 260 }}><Tick done={false} label={x.title} onclick={x.tick} /><button class="grow" onclick={() => (all = true)}>{x.title}</button>{#if x.time}<time class="soft num">{x.time}</time>{/if}</li>
      {/each}
      {#if hour >= 19 && !db.data.journal.some((j) => j.date === db.today)}<li><button class="grow row" onclick={() => nav.go('journal')}><Mic size={20} />Talk about today</button></li>{/if}
    </ul>
    <button class="more" data-tour="habits" onclick={() => (all = true)}><Plus size={20} /><span class="grow">{left.length > 3 ? `Add, or see ${left.length - 3} more` : 'Add something'}</span><ChevronRight size={18} /></button>
  </section>

  <section class="panel three">
    <button onclick={open}><Footprints size={20} /><strong class="num">{body?.steps?.toLocaleString('en-GB') ?? (connected ? '0' : 'Connect')}</strong><span>steps</span></button>
    <button onclick={open}><Moon size={20} /><strong class="num">{body?.sleepMin ? L.span(body.sleepMin) : connected ? 'None yet' : 'Connect'}</strong><span>asleep</span></button>
    <button data-tour="water" aria-label="Add 250 ml of water. {ml} of {p.waterGoal} ml so far" onclick={() => db.addWater(250, db.today)}><GlassWater size={20} /><strong class="num">{+(ml / 1000).toFixed(2)} L</strong><span class="row"><Plus size={14} />250 ml</span></button>
  </section>
</div>

<Sheet title="Today" bind:open={all}>
  <div class="stack"><TaskList date={db.today} /></div>
  <div class="stack"><Habits /></div>
  <div class="glass"><Water /></div>
</Sheet>

<style>
  /* Everything sits low, in reach of a thumb, and the photo keeps the top. */
  .home { min-height: 100dvh; grid-template-rows: auto 1fr; gap: 14px; padding-inline: 18px; }
  .chip { justify-self: end; display: flex; align-items: center; gap: 10px; min-height: 50px; padding: 5px 18px 5px 5px; border-radius: 25px; font-size: 0.9rem; transition: scale 0.5s var(--spring); } .chip:active { scale: 0.95; } .chip .row { gap: 5px; }
  .hello { align-self: end; padding: 72px 6px 16px; color: var(--on); text-shadow: var(--on-shade); } h1 { font-size: 2.55rem; line-height: 1.08; overflow-wrap: anywhere; } .hello p { margin-top: 10px; font-size: 1.06rem; font-weight: 560; max-width: 32ch; }
  .next { padding: 8px 18px 4px; } .next li { min-height: 58px; gap: 5px; } li button.grow { min-height: 44px; font-size: 1.04rem; font-weight: 560; overflow-wrap: anywhere; } li .row, .more { gap: 23px; padding-left: 3px; }
  .more { width: 100%; min-height: 52px; display: flex; align-items: center; color: var(--soft); font-weight: 560; } .list:not(:empty) + .more { border-top: 1px solid var(--line); }
  .three { display: grid; grid-template-columns: repeat(3, 1fr); padding: 8px; } .three button { display: grid; justify-items: center; align-content: center; gap: 5px; min-height: 104px; border-radius: 20px; transition: scale 0.5s var(--spring); } .three button:active { scale: 0.93; }
  .three :global(svg) { color: var(--accent); } .three strong { font: 680 1.16rem/1.2 var(--display); letter-spacing: -0.02em; } .three span { font-size: 0.8rem; color: var(--soft); } .three .row { gap: 2px; }
  .glass { position: relative; border-radius: 26px; padding: 18px; background: var(--fill); overflow: hidden; }
</style>
