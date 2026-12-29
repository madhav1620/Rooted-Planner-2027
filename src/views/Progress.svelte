<script lang="ts">
  import { ArrowDown, ArrowUp, Clapperboard, Flame, Gamepad2, Gift, Lock, Pizza, Plus, Repeat, Sparkle, Sunrise, Trash2, Zap } from '@lucide/svelte';
  import { shower } from '../lib/celebrate';
  import Chart from '../lib/Chart.svelte';
  import { db } from '../lib/db.svelte';
  import Donut from '../lib/Donut.svelte';
  import { gains, ideas } from '../lib/extras';
  import Globe from '../lib/Globe.svelte';
  import { ICON } from '../lib/icons';
  import { NAME, patterns, score, trend, whyDay, whyPart, whyPoint, type Key } from '../lib/insight';
  import * as L from '../lib/logic';
  import Momentum from '../lib/Momentum.svelte';
  import Sheet from '../lib/Sheet.svelte';
  import Why from '../lib/Why.svelte';

  const REWARD: Record<string, typeof Pizza> = { cheat: Pizza, lazy: Sunrise, movie: Clapperboard, play: Gamepad2, saver: Flame, double: Zap, swap: Repeat };
  let year = $state(+db.today.slice(0, 4));
  let using = $state<L.Reward | null>(null);
  let look = $state<string | null>(null);

  const water = $derived(L.waterDays(db.data));
  const months = $derived(Array.from({ length: 12 }, (_, m) => {
    const n = new Date(year, m + 1, 0).getDate();
    return { name: new Date(year, m, 1).toLocaleDateString('en-GB', { month: 'short' }), days: Array.from({ length: n }, (_, d) => {
      const date = `${year}-${String(m + 1).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`;
      return { date, step: date > db.today ? -1 : Math.ceil((score(db.days, db.profile, date) ?? 0) * 4) };
    }) };
  }));
  const days = $derived(Array.from({ length: 14 }, (_, i) => L.addDays(db.today, i - 13)));
  const per = (f: (d: string) => number) => days.map((d) => ({ date: d, label: L.short(d), value: f(d) || null }));
  const why = (k: Key) => (d: string) => whyPoint(db.days, db.profile, k, d);
  const t = $derived(trend(db.days, db.profile, db.today));
  const found = $derived(patterns(db.days, db.profile, db.today));
  const points = $derived(Object.entries(L.xpBySource(db.data)).map(([k, value]) => ({ name: NAME[k as Key], value, color: `var(--${k})`, icon: ICON[k as Key] })));
  const focus = $derived.by(() => {
    const m = new Map<string, number>();
    for (const f of db.data.focus) if (L.daysBetween(f.date, db.today) < 30) m.set(f.label || 'No to-do picked', (m.get(f.label || 'No to-do picked') ?? 0) + f.minutes);
    const top = [...m].sort((a, b) => b[1] - a[1]), rest = top.slice(4).reduce((n, x) => n + x[1], 0);
    return [...top.slice(0, 4), ...(rest ? [['Everything else', rest] as [string, number]] : [])].map(([name, value], i) => ({ name, value, color: ['var(--tasks)', 'var(--habits)', 'var(--water)', 'var(--food)', 'var(--soft)'][i] }));
  });
  let part = $state<Key | null>(null);
  let tip = $state<{ date: string; step: number; x: number; y: number } | null>(null);
  function point(e: Event & { currentTarget: HTMLElement }, d: { date: string; step: number }) {
    const el = e.currentTarget, box = el.closest<HTMLElement>('.year')!.getBoundingClientRect(), r = el.getBoundingClientRect();
    tip = { ...d, x: Math.min(box.width - 118, Math.max(118, r.left + r.width / 2 - box.left)), y: r.top - box.top - 8 };
  }
  const inYear = <T extends { date: string }>(x: T[]) => x.filter((r) => r.date.startsWith(String(year)));
  const totals = $derived([
    [db.data.task.filter((t) => t.done && (t.doneOn ?? t.date).startsWith(String(year))).length, 'to-dos done'],
    [[...L.workoutDays(db.data)].filter((d) => d.startsWith(String(year))).length, 'workout days'],
    [new Set(inYear(db.data.journal).map((j) => j.date)).size, 'journal nights'],
    [Math.round(inYear(db.data.focus).reduce((n, f) => n + f.minutes, 0) / 60), 'hours focused'],
    [[...water].filter((d) => d.startsWith(String(year))).length, 'days well watered'],
  ] as [number, string][]);
  const unlocks = Object.entries(L.UNLOCKS).map(([l, name]) => ({ l: +l, name }));
  const day = $derived(look && { tasks: db.data.task.filter((t) => (t.doneOn ?? t.date) === look && t.done), habits: L.dueHabits(db.data, look).filter((h) => L.isChecked(db.data, h.id, look!)), kcal: L.eaten(db.data, look), ml: L.drunk(db.data, look), journal: db.data.journal.filter((j) => j.date === look) });

  const next = $derived(gains(db.data, db.level.n, db.level.n + 1));
  const run = $derived(L.streaks(db.data, db.today));
  const twice = $derived(L.claimed(db.data, 'double', db.today));
  let give = $state(''), get = $state('');
  const spare = $derived(db.rewards.filter((r) => r.ready));
  const nDays = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
  /** A power is saved under the day it is for, so pressing on two devices spends one. */
  async function power() {
    const id = using!.id, date = id === 'saver' ? run.missed! : db.today, saved = run.saved;
    if (!(await db.add('claim', id === 'swap' ? { reward: id, date, from: give, to: get } : { reward: id, date }, id === 'swap' ? undefined : `claim:${id}:${date}`))) return;
    shower();
    db.say(id === 'saver' ? `Your streak is ${nDays(saved)}` : id === 'double' ? 'Everything counts twice until midnight' : `You have a ${db.rewards.find((r) => r.id === get)!.title.toLowerCase()} now`);
    using = null;
  }

  /** The treat being written, with an empty id while it is new. */
  let treat = $state<L.Row<L.Treat> | null>(null);
  const old = $derived(db.treats.find((t) => t.id === treat?.id));
  /** A treat has to be earned, so only levels still ahead can be picked. One that is already here keeps its level. */
  const least = $derived(old && old.level <= db.level.n ? old.level : db.level.n + 1);
  async function saveTreat(e: SubmitEvent) {
    e.preventDefault();
    const { id, ...t } = treat!, data = { ...t, title: t.title.trim(), level: Math.round(t.level) };
    if (data.title && (await (id ? db.edit('treat', { ...t, id }, data) : db.add('treat', data)))) treat = null;
  }
  function enjoy(t: L.Row<L.Treat>) {
    db.edit('treat', t, { usedOn: db.today }).then((ok) => { if (ok) { shower(); db.say(`Enjoy: ${t.title}`, () => db.edit('treat', t, { usedOn: null })); } });
  }

  function claim() {
    db.add('claim', { reward: using!.id, date: db.today });
    shower();
    db.say(`Enjoy your ${using!.title.toLowerCase()}`);
    using = null;
  }
</script>

<div class="page">
  <header><h1>Progress</h1></header>

  <section class="panel hero">
    <Globe size={190} />
    <div class="stack grow">
      <div class="row wrap"><h2 class="grow">Level {db.level.n}, {db.level.name}</h2><strong class="num">{db.xp.toLocaleString('en-GB')} XP</strong></div>
      <span class="bar"><i style:width="{(db.level.into / db.level.need) * 100}%"></i></span>
      <p class="soft small num">{db.level.need - db.level.into} XP to level {db.level.n + 1}{#if next.treats.length + next.more.length}, which brings: {L.listed([...next.treats, ...next.more])}{/if}</p>
      {#if twice}<p class="row small"><Zap size={16} /><strong>Double XP until midnight</strong></p>{/if}
      <ul class="unlocks">{#each unlocks as u}<li class:off={db.level.n < u.l} title="Level {u.l}">{#if db.level.n < u.l}<Lock size={13} />{:else}<Sparkle size={13} />{/if}{u.name}</li>{/each}</ul>
    </div>
  </section>

  <section class="panel stack">
    <div class="row"><h2 class="grow">Your treats</h2><button class="btn" onclick={() => (treat = { id: '', level: db.level.n + 1, title: '' })}><Plus size={18} />Add a treat</button></div>
    {#if db.treats.length}
      <ul class="rewards">
        {#each db.treats as t (t.id)}
          {@const here = db.level.n >= t.level && !t.usedOn}
          <li class:ready={here} class:had={t.usedOn}>
            <span class="dot"><Gift size={22} /></span>
            <button class="grow what" onclick={() => (treat = { ...t })}><strong>{t.title}</strong><br /><span class="soft small">{t.usedOn ? `Enjoyed on ${L.short(t.usedOn)}` : `Level ${t.level}${here ? ', you made it' : ''}`}</span></button>
            {#if here}<button class="btn main" onclick={() => enjoy(t)}>Use it</button>{/if}
          </li>
        {/each}
      </ul>
    {:else}<p class="soft">Pick a level and something you want. It is yours when you get there.</p>{/if}
  </section>

  <section class="panel stats"><Momentum /></section>

  <div class="two even">
    <section class="panel stats stack">
      <div class="row"><h2 class="grow">This week</h2><span class="key soft small"><i></i>Now<i class="old"></i>Week before</span></div>
      {#if t.ready}
        <ul>{#each t.parts as x (x.key)}{@const Icon = ICON[x.key]}
          <li class="part"><button onpointerenter={() => (part = x.key)} onpointerdown={() => (part = x.key)} onpointerleave={(e) => { if (e.pointerType === 'mouse') part = null; }} onpointercancel={() => (part = null)} onfocus={() => (part = x.key)} onblur={() => (part = null)} aria-label="{x.name}: {x.now}%, was {x.before}%">
            <span class="dot" style:--c="var(--{x.key})"><Icon size={17} /></span><span class="name">{x.name}</span>
            <span class="grow pair-bars"><span class="bar" style:--c="var(--{x.key})"><i style:width="{x.now}%"></i></span><span class="bar was"><i style:width="{x.before}%"></i></span></span>
            <strong class="num {x.delta > 0 ? 'up' : x.delta < 0 ? 'down' : ''}">{#if x.delta > 0}<ArrowUp size={15} />{:else if x.delta < 0}<ArrowDown size={15} />{/if}{Math.abs(x.delta)}</strong></button>
            {#if part === x.key}<div class="tip"><Why reasons={whyPart(db.days, db.profile, db.today, x.key)} /></div>{/if}</li>
        {/each}</ul>
      {:else}<p class="soft">Two weeks of days unlock this.</p>{/if}
    </section>
    <section class="panel stats stack">
      <h2>What moves your score</h2>
      {#each found as f (f.key)}{@const Icon = ICON[f.key]}
        <div class="found" title="From {f.days} days. They go together, which does not prove one causes the other.">
          <span class="dot" style:--c="var(--{f.key})"><Icon size={17} /></span>
          <div class="grow stack" style:gap="5px"><span class="row small"><span class="grow">With {f.when}</span><strong class="num">{f.withIt}</strong></span><span class="bar" style:--c="var(--{f.key})"><i style:width="{f.withIt}%"></i></span><span class="row small soft"><span class="grow">Without</span><span class="num">{f.without}</span></span><span class="bar was"><i style:width="{f.without}%"></i></span></div>
        </div>
      {:else}<p class="soft">Patterns show up after a couple of weeks.</p>{/each}
    </section>
  </div>

  <div class="two even">
    <section class="panel stats"><Donut title="Where your XP comes from" slices={points} unit="XP" /></section>
    <section class="panel stats"><Donut title="Focus, last 30 days" slices={focus} unit="min" /></section>
  </div>

  <div class="charts">
    <section class="panel stats"><Chart title="Calories" data={per((d) => L.eaten(db.data, d))} unit="kcal" target={db.profile.kcalGoal} why={why('food')} /></section>
    <section class="panel stats"><Chart title="Water" data={per((d) => L.drunk(db.data, d) / 1000)} unit="L" target={db.profile.waterGoal / 1000} show={(n) => String(+n.toFixed(2))} why={why('water')} /></section>
    <section class="panel stats"><Chart title="Focus, minutes" data={per((d) => db.data.focus.filter((f) => f.date === d).reduce((n, f) => n + f.minutes, 0))} unit="min" why={why('focus')} /></section>
    <section class="panel stats"><Chart title="Workouts, minutes" data={per((d) => db.data.workout.filter((w) => w.date === d).reduce((n, w) => n + w.minutes, 0))} unit="min" why={why('workout')} /></section>
  </div>

  {#snippet reward(r: L.Reward)}
    {@const Icon = REWARD[r.id]}
    <li class:ready={r.ready}>
      <span class="dot"><Icon size={22} /></span>
      <span class="grow"><strong>{r.title}{r.ready > 1 ? `, ${r.ready} saved` : ''}</strong><br /><span class="soft small">{r.how}</span></span>
      {#if r.ready}<button class="btn main" onclick={() => { give = spare[0]?.id ?? ''; get = ''; using = r; }}>Use it</button>
      {:else}<span class="pips" role="img" aria-label="{r.have} of {r.of}">{#each Array(r.of) as _, i}<i class:on={i < r.have}></i>{/each}</span>{/if}
    </li>
  {/snippet}
  <section class="panel stack">
    <h2>Rewards</h2>
    <ul class="rewards">{#each db.rewards as r (r.id)}{@render reward(r)}{/each}</ul>
    <h3>Special powers</h3>
    <ul class="rewards">{#each db.powers as r (r.id)}{@render reward(r)}{/each}</ul>
  </section>

  <section class="panel stats stack">
    <div class="row wrap"><h2 class="grow">Your {year}</h2>
      {#if +db.today.slice(0, 4) !== 2027}<div class="choices">{#each [2026, 2027, 2028].filter((y) => y === 2027 || y === year || y === +db.today.slice(0, 4)) as y}<button aria-pressed={y === year} onclick={() => (year = y)}>{y}</button>{/each}</div>{/if}
    </div>
    <p class="totals">{#each totals as [n, what]}<span><strong class="num">{n}</strong> <span class="soft small">{what}</span></span>{/each}</p>
    <div class="year" role="group" aria-label="Every day of {year}. Darker means more done.">
      {#each months as m}
        <span class="soft small">{m.name}</span>
        <div>{#each m.days as d}<button data-step={d.step} class:now={d.date === db.today} disabled={d.step < 0} aria-label="{L.long(d.date)}, {d.step < 0 ? 'not yet' : `${d.step} of 4`}" onpointerenter={(e) => point(e, d)} onfocus={(e) => point(e, d)} onpointerleave={() => (tip = null)} onblur={() => (tip = null)} onclick={() => { tip = null; look = d.date; }}></button>{/each}</div>
      {/each}
      {#if tip}<div class="tip" style:left="{tip.x}px" style:top="{tip.y}px"><span class="soft">{L.long(tip.date)}</span><strong>{tip.date < db.days.start ? 'Before you started' : `Score ${Math.round((score(db.days, db.profile, tip.date) ?? 0) * 100)}`}</strong><Why reasons={whyDay(db.days, db.profile, tip.date)} /></div>{/if}
    </div>
    <p class="row soft small key-steps">Less<i data-step="0"></i><i data-step="1"></i><i data-step="2"></i><i data-step="3"></i><i data-step="4"></i>More</p>
  </section>
</div>

<Sheet title={using?.title ?? ''} bind:open={() => !!using, (v) => { if (!v) using = null; }}>
  {@const id = using?.id}
  <p>{using?.note}</p>
  {#if id === 'saver'}
    {#if run.missed}<p>You missed {L.long(run.missed)}. Covering it takes your streak from {nDays(run.now)} to <strong>{nDays(run.saved)}</strong>.</p>
    {:else}<p class="soft">There is nothing to save now. When you miss one day, come back within a week and use it here.</p>{/if}
  {:else if id === 'double' && twice}<p class="soft">Today is already a double XP day.</p>
  {:else if id === 'swap'}
    {#if spare.length}
      <h3>Give up</h3><div class="choices">{#each spare as r}<button aria-pressed={give === r.id} onclick={() => { give = r.id; if (get === give) get = ''; }}>{r.title}</button>{/each}</div>
      <h3>Get</h3><div class="choices">{#each db.rewards.filter((r) => r.id !== give) as r}<button aria-pressed={get === r.id} onclick={() => (get = r.id)}>{r.title}</button>{/each}</div>
    {:else}<p class="soft">Earn a reward first, then you can trade it here.</p>{/if}
  {/if}
  {#if using?.id === 'cheat'}<p class="soft">Ideas: your favourite biryani, a proper pizza, chole bhature, or dessert from the place you have been avoiding. Log it like any other meal, no guilt.</p>{/if}
  <div class="row"><button class="btn grow" onclick={() => (using = null)}>Save it for later</button><button class="btn main grow" onclick={db.powers.some((x) => x.id === id) ? power : claim} disabled={(id === 'saver' && !run.missed) || (id === 'double' && twice) || (id === 'swap' && !(give && get))}>{id === 'saver' ? 'Cover that day' : id === 'swap' ? 'Swap' : 'Use it today'}</button></div>
</Sheet>

<Sheet title={treat?.id ? 'Edit treat' : 'Add a treat'} bind:open={() => !!treat, (v) => { if (!v) treat = null; }}>
  {#if treat}
    <form class="stack" onsubmit={saveTreat}>
      <label class="field">Level<input type="number" min={least} max="100" step="1" required bind:value={treat.level} /></label>
      <label class="field">Treat<input bind:value={treat.title} required maxlength="80" placeholder={ideas(treat.level)[0]} /></label>
      {#if !treat.id}<div class="choices">{#each ideas(treat.level) as x}<button type="button" aria-pressed={treat.title === x} onclick={() => (treat!.title = x)}>{x}</button>{/each}</div>{/if}
      <div class="row">
        {#if treat.id}<button type="button" class="btn bad" onclick={() => { db.remove('treat', treat!, 'Treat'); treat = null; }}><Trash2 size={18} />Delete</button>{/if}
        <button class="btn main grow">Save</button>
      </div>
    </form>
  {/if}
</Sheet>

<Sheet title={look ? L.long(look) : ''} bind:open={() => !!look, (v) => { if (!v) look = null; }}>
  {#if day}
    {#if day.tasks.length + day.habits.length}<ul class="done">{#each [...day.tasks, ...day.habits] as x}<li>{x.title}</li>{/each}</ul>{:else}<p class="soft">Nothing was ticked off this day.</p>{/if}
    <p class="soft">{day.kcal.toLocaleString('en-GB')} kcal, {day.ml / 1000} L water</p>
    {#each day.journal as j}{#if j.text}<blockquote>{j.text}</blockquote>{:else if j.audio}<p class="soft">There is a voice entry in your journal.</p>{/if}{/each}
  {/if}
</Sheet>

<style>
  .hero { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 20px 30px; } .hero .grow { min-width: min(100%, 290px); } .hero .bar { height: 14px; border-radius: 7px; }
  .even { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: stretch; }
  .unlocks { display: flex; flex-wrap: wrap; gap: 6px; } .unlocks li { display: flex; align-items: center; gap: 5px; padding: 5px 11px 5px 8px; border-radius: 15px; background: var(--fill); font-size: 0.8rem; font-weight: 560; } .unlocks li :global(svg) { color: var(--accent); } .off { color: var(--soft); background: none !important; box-shadow: inset 0 0 0 1px var(--line); } .off :global(svg) { color: inherit !important; }
  .part { position: relative; } .part button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 54px; } .name { width: 66px; font-weight: 560; font-size: 0.9rem; } .pair-bars { display: grid; gap: 4px; } .was { height: 5px; --c: var(--soft); } .was i { opacity: 0.55; } .part strong { display: flex; align-items: center; justify-content: end; width: 48px; } .tip { left: 50%; } .part .tip { top: 4px; }
  .key { display: flex; align-items: center; gap: 6px; } .key i { width: 14px; height: 7px; border-radius: 4px; background: var(--accent); } .key .old { height: 5px; margin-left: 8px; background: var(--soft); opacity: 0.55; }
  .found { display: flex; gap: 12px; align-items: center; }
  .rewards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr)); gap: 6px 34px; } .rewards li { display: flex; align-items: center; gap: 14px; min-height: 66px; } .rewards .dot { width: 48px; height: 48px; } .ready .dot { background: var(--accent); color: var(--on-accent); }
  .what { min-height: 48px; overflow-wrap: anywhere; } .had strong { color: var(--soft); text-decoration: line-through; }
  .pips { display: flex; gap: 4px; } .pips i { width: 9px; height: 9px; border-radius: 50%; background: var(--line); } .pips .on { background: var(--accent); }
  .totals { display: flex; flex-wrap: wrap; gap: 4px 30px; max-width: none; } .totals strong { font: 680 1.5rem/1.2 var(--display); }
  .year { position: relative; display: grid; grid-template-columns: 36px 1fr; gap: 3px 8px; align-items: center; } .year > div:not(.tip) { display: grid; grid-template-columns: repeat(31, minmax(0, 1fr)); gap: 3px; }
  .year button { aspect-ratio: 1; max-height: 26px; width: 100%; border-radius: 32%; padding: 0; opacity: 1; transition: scale 0.4s var(--spring); } .year button:not(:disabled):hover { scale: 1.35; }
  [data-step='-1'] { background: var(--fill); } [data-step='0'] { background: var(--line); }
  [data-step='1'] { background: color-mix(in oklab, var(--accent) 30%, var(--pop)); } [data-step='2'] { background: color-mix(in oklab, var(--accent) 52%, var(--pop)); } [data-step='3'] { background: color-mix(in oklab, var(--accent) 76%, var(--pop)); } [data-step='4'] { background: var(--accent); }
  .now { box-shadow: 0 0 0 2px var(--ink); }
  .key-steps { gap: 5px; } .key-steps i { width: 14px; height: 14px; border-radius: 32%; } .key-steps i:first-of-type { margin-left: 5px; } .key-steps i:last-of-type { margin-right: 5px; }
  .done { list-style: disc; padding-left: 20px; } blockquote { white-space: pre-wrap; padding: 14px 16px; border-radius: 18px; background: var(--fill); }
  @media (max-width: 860px) { .even { grid-template-columns: minmax(0, 1fr); } .year { grid-template-columns: 30px 1fr; gap: 3px 5px; } .year > div:not(.tip) { gap: 2px; } }
</style>
