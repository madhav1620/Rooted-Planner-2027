<script lang="ts">
  import { ArrowUpRight, Clapperboard, Flame, Gamepad2, Gift, Mic, Moon, Pizza, Play, Plus, Sunrise, Utensils } from '@lucide/svelte';
  import Chart from '../lib/Chart.svelte';
  import { db } from '../lib/db.svelte';
  import Globe from '../lib/Globe.svelte';
  import Habits from '../lib/Habits.svelte';
  import { ICON } from '../lib/icons';
  import { whyPoint } from '../lib/insight';
  import * as L from '../lib/logic';
  import Momentum from '../lib/Momentum.svelte';
  import { MOODS } from '../lib/moods';
  import { nav, type View } from '../lib/nav.svelte';
  import { music } from '../lib/music.svelte';
  import Player from '../lib/Player.svelte';
  import Rings from '../lib/Rings.svelte';
  import TaskList from '../lib/TaskList.svelte';
  import Water from '../lib/Water.svelte';

  const p = $derived(db.profile);
  const hour = $derived(db.now.getHours());
  const hello = $derived(hour < 4 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 21 ? 'Good evening' : 'Good night');
  const ideas = $derived(L.suggest(db.data, p, db.today, db.season));
  const kcal = $derived(L.eaten(db.data, db.today));
  const plan = $derived(L.sleepPlan(db.data, p, db.today));
  const streak = $derived(L.streak(db.data, db.today));
  const week = $derived(Array.from({ length: 7 }, (_, i) => L.addDays(db.today, i - 6)));
  const next = $derived(Array.from({ length: 7 }, (_, i) => L.addDays(db.today, i)));
  const per = (f: (d: string) => number) => week.map((d) => ({ date: d, label: L.day(d).toLocaleDateString('en-GB', { weekday: 'long' }), value: f(d) || null }));
  const slept = $derived(per((d) => (db.days.days.get(d)?.vital.find((v) => v.sleepMin)?.sleepMin ?? 0) / 60));
  const focused = $derived(per((d) => db.days.days.get(d)?.focus.reduce((n, f) => n + f.minutes, 0) ?? 0));
  const goals = $derived(db.data.goal.filter((g) => !g.doneOn).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 2));
  const REWARD: Record<string, typeof Pizza> = { cheat: Pizza, lazy: Sunrise, movie: Clapperboard, play: Gamepad2 };
</script>

{#snippet go(view: View, name: string)}<button class="icon go" aria-label="Open {name}" onclick={() => nav.go(view)}><ArrowUpRight size={18} /></button>{/snippet}

<div class="page">
  <header>
    <div><h1>{hello}{p.name ? `, ${p.name}` : ''}</h1><p class="on">{L.long(db.today)}</p></div>
    <button class="lens level" data-tour="level" onclick={() => nav.go('progress')}>
      <Globe size={58} />
      <span class="grow"><strong>Level {db.level.n}</strong> <span class="soft small">{db.level.name}</span><span class="bar"><i style:width="{(db.level.into / db.level.need) * 100}%"></i></span></span>
      {#if streak > 1}<span class="row num" style:gap="3px" title="{streak} days in a row"><Flame size={18} />{streak}</span>{/if}
    </button>
  </header>

  <div class="bento">
    {#if music.now}<section class="panel song c12"><Player /></section>{/if}
    <section class="panel stats c8" data-tour="score"><Momentum /></section>
    <section class="panel stats c4 mid"><Rings /></section>

    <section class="panel c5 tall">
      <TaskList date={db.today} />
      {#if ideas.length}<div class="choices ideas">{#each ideas as s (s.title)}<button title={s.why} onclick={() => db.add('task', { title: s.title, date: db.today, time: s.time && s.time > L.clock(db.now) ? s.time : null, done: false, goal: s.goal })}><Plus size={15} />{s.title}</button>{/each}</div>{/if}
    </section>
    <section class="panel c4" data-tour="habits">
      <Habits />
    </section>
    <section class="panel c3 half" data-tour="water"><Water /></section>

    <section class="panel stats c4">
      <h3 class="row"><Moon size={18} /><span class="grow">Sleep</span>{@render go('body', 'Body')}</h3>
      <Chart mini title="Hours slept this week" data={slept} unit="hours" show={(n) => String(+n.toFixed(1))} why={(d) => whyPoint(db.days, p, 'sleep', d)} />
      <p class="row num" title={plan.why}><Moon size={16} /><strong>{plan.bed}</strong><Sunrise size={17} style="margin-left:10px" /><strong>{plan.wake}</strong></p>
    </section>
    <section class="panel stats c3 half" data-tour="food">
      <h3 class="row"><Utensils size={18} /><span class="grow">Food</span>{@render go('food', 'Food')}</h3>
      <div class="dial" role="img" aria-label="{kcal} of {p.kcalGoal || 'no set'} kcal">
        <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" /><circle class="fill" cx="50" cy="50" r="42" pathLength="1" stroke-dasharray="{p.kcalGoal ? Math.max(0.001, Math.min(1, kcal / p.kcalGoal)) : 0.001} 2" /></svg>
        <p><strong class="num">{kcal.toLocaleString('en-GB')}</strong><span class="soft small">{p.kcalGoal ? `of ${p.kcalGoal.toLocaleString('en-GB')}` : 'kcal'}</span></p>
      </div>
    </section>

    <section class="panel stats c3 half">
      <h3 class="row"><ICON.focus size={18} /><span class="grow">Focus</span><button class="btn main round" data-tour="focus" aria-label="Start a focus session" onclick={() => (nav.focus = true)}><Play size={18} fill="currentColor" /></button></h3>
      <Chart mini title="Focus minutes this week" data={focused} unit="min" why={(d) => whyPoint(db.days, p, 'focus', d)} />
      <p><strong class="num">{L.span(focused.at(-1)!.value ?? 0)}</strong> <span class="soft small">today</span></p>
    </section>
    <section class="panel c5">
      <h3 class="row"><ICON.goals size={18} /><span class="grow">Next 7 days</span>{@render go('plan', 'Plan')}</h3>
      <div class="days">{#each next as d}{@const n = L.tasksOn(db.data, d, db.today).filter((t) => !t.done).length}<button aria-label="{L.long(d)}, {n} to do" onclick={() => nav.go('plan')}><span class="soft small">{L.day(d).toLocaleDateString('en-GB', { weekday: 'narrow' })}</span><strong class="num" class:now={d === db.today}>{+d.slice(8)}</strong><span class="pips">{#each Array(Math.min(3, n)) as _}<i></i>{/each}</span></button>{/each}</div>
      {#each goals as g}<div class="goal"><span class="row small"><span class="grow">{g.title}</span><span class="soft num">{+g.progress.toFixed(1)}/{g.target}</span></span><span class="bar"><i style:width="{Math.min(100, (g.progress / g.target) * 100)}%"></i></span></div>{/each}
    </section>
    <section class="panel c4">
      <h3 class="row"><Mic size={18} /><span class="grow">Journal</span>{@render go('journal', 'Journal')}</h3>
      <div class="days moods">{#each week as d}{@const m = MOODS[(db.data.journal.findLast((j) => j.date === d && j.mood)?.mood ?? 0) - 1]}<span title="{L.long(d)}: {m ? m[1] : 'no mood saved'}"><span class="soft small">{L.day(d).toLocaleDateString('en-GB', { weekday: 'narrow' })}</span>{#if m}{@const Icon = m[0]}<Icon size={23} aria-label={m[1]} />{:else}<i></i>{/if}</span>{/each}</div>
      <button class="btn" class:main={hour >= 19 && !db.data.journal.some((j) => j.date === db.today)} onclick={() => nav.go('journal')}><Mic size={18} />Talk about today</button>
    </section>
    <section class="panel c12">
      <div class="rewards">{#each db.rewards as r (r.id)}{@const Icon = REWARD[r.id]}<button class:ready={r.ready} title={r.how} onclick={() => nav.go('progress')}><span class="dot"><Icon size={19} /></span><span class="grow"><strong class="small">{r.title}</strong>{#if r.ready}<span class="small row" style:gap="5px"><Gift size={14} />Ready to use</span>{:else}<span class="bar"><i style:width="{(r.have / r.of) * 100}%"></i></span>{/if}</span></button>{/each}</div>
    </section>
  </div>
</div>

<style>
  h3 { gap: 8px; min-height: 32px; } .on { font-weight: 560; } .go { width: 36px; height: 36px; margin: -4px -8px -4px 0; }
  .level { display: flex; align-items: center; gap: 12px; padding: 7px 20px 7px 8px; border-radius: 37px; min-width: 250px; } .level:active { scale: 0.97; } .level .bar { margin-top: 6px; } .level :global(.lucide-flame) { color: var(--habits); }
  .bento { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); grid-auto-flow: dense; gap: 18px; }
  .bento > section { display: flex; flex-direction: column; gap: 12px; } .c3 { grid-column: span 3; } .c4 { grid-column: span 4; } .c5 { grid-column: span 5; } .c8 { grid-column: span 8; } .c12 { grid-column: span 12; }
  .bento > .c8 { gap: 0; } .tall { grid-row: span 2; } .mid { justify-content: center; }
  .ideas { margin-top: auto; padding-top: 8px; } .ideas button { font-size: 0.84rem; min-height: 38px; }
  .dial { position: relative; width: min(100%, 132px); margin: auto; } .dial svg { display: block; rotate: -90deg; } .dial circle { fill: none; stroke: var(--accent); stroke-width: 11; opacity: 0.2; } .dial .fill { opacity: 1; stroke-linecap: round; transition: stroke-dasharray 1s var(--ease); }
  .dial p { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; line-height: 1.15; } .dial strong { font: 680 1.35rem/1 var(--display); }
  .days { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; } .days > * { display: grid; justify-items: center; align-content: start; gap: 5px; padding: 6px 0; border-radius: 16px; } .days button:hover { background: var(--fill); }
  .days strong { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; } .now { background: var(--accent); color: var(--on-accent); } .pips { display: flex; gap: 3px; height: 5px; } .pips i { width: 5px; height: 5px; border-radius: 50%; background: var(--tasks); }
  .moods { margin-block: auto; } .moods :global(svg) { color: var(--accent); } .moods i { width: 7px; height: 7px; margin: 8px; border-radius: 50%; background: var(--line); }
  .goal { display: grid; gap: 5px; }
  .rewards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px 22px; } .rewards button { display: flex; align-items: center; gap: 11px; min-height: 48px; } .rewards .dot { width: 42px; height: 42px; } .rewards .grow { display: grid; gap: 5px; } .ready .dot { background: var(--accent); color: var(--on-accent); }
  @media (max-width: 1080px) { .c3, .c4, .c5, .c8 { grid-column: span 6; } .c8 { grid-column: span 12; } .mid { grid-column: span 12; } .tall { grid-row: auto; } }
  @media (max-width: 860px) {
    .level { width: 100%; }
    .bento { gap: 12px; } .c3, .c4, .c5, .c8 { grid-column: span 12; } .half { grid-column: span 6; }
    .bento > .half:has([data-tour='focus']) { grid-column: span 12; }
    .rewards { grid-template-columns: 1fr 1fr; }
  }
</style>
