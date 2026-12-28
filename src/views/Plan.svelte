<script lang="ts">
  import { ChevronLeft, ChevronRight, Minus, Plus, Trash2, TrendingDown, TrendingUp } from '@lucide/svelte';
  import { db } from '../lib/db.svelte';
  import * as L from '../lib/logic';
  import Sheet from '../lib/Sheet.svelte';
  import TaskList from '../lib/TaskList.svelte';

  let date = $state(db.today);
  let month = $state(db.today.slice(0, 7));
  const cells = $derived.by(() => {
    const first = `${month}-01`;
    const start = L.addDays(first, -((L.day(first).getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => L.addDays(start, i)).filter((d, i) => i < 35 || L.addDays(start, 35).startsWith(month));
  });
  const open = $derived(new Set(db.data.task.filter((t) => !t.done).map((t) => t.date)));
  const due = $derived(new Set(db.data.goal.filter((g) => !g.doneOn).map((g) => g.due)));
  const shift = (n: number) => { const d = L.day(`${month}-15`); d.setMonth(d.getMonth() + n); month = L.iso(d).slice(0, 7); };

  const blank = () => ({ title: '', target: 10, unit: '', due: `${db.today.slice(0, 4)}-12-31` });
  let draft = $state(blank());
  let goalId = $state<string | null>(null); // '' while adding
  const goals = $derived([...db.data.goal].sort((a, b) => +!!a.doneOn - +!!b.doneOn || a.due.localeCompare(b.due)));

  function saveGoal(e: SubmitEvent) {
    e.preventDefault();
    const g = { ...draft, title: draft.title.trim(), unit: draft.unit.trim() };
    const old = db.data.goal.find((x) => x.id === goalId);
    if (old) db.edit('goal', old, { ...g, doneOn: old.progress >= g.target ? (old.doneOn ?? db.today) : null });
    else db.add('goal', { ...g, progress: 0, created: db.today });
    goalId = null;
  }
  /** How far along the goal should be by now, from 0 to 1. */
  const due_ = (g: L.Goal) => Math.min(1, Math.max(0, L.daysBetween(g.created, db.today) / Math.max(1, L.daysBetween(g.created, g.due))));
  const pace = (g: L.Goal) => {
    const left = L.daysBetween(db.today, g.due);
    if (g.doneOn) return `Done on ${L.short(g.doneOn)}`;
    if (left < 0) return `Was due ${L.short(g.due)}`;
    const perWeek = (g.target - g.progress) / Math.max(1, left / 7);
    return `${perWeek < 10 ? +perWeek.toFixed(1) : Math.round(perWeek)} a week, ${left} days left`;
  };
</script>

<div class="page">
  <header><h1>Plan</h1></header>
  <div class="two">
    <section class="panel stack">
      <div class="row">
        <h2 class="grow">{L.day(`${month}-15`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
        <button class="icon" aria-label="Previous month" onclick={() => shift(-1)}><ChevronLeft size={20} /></button>
        <button class="btn" onclick={() => { date = db.today; month = date.slice(0, 7); }}>Today</button>
        <button class="icon" aria-label="Next month" onclick={() => shift(1)}><ChevronRight size={20} /></button>
      </div>
      <div class="cal">
        {#each ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as d}<span class="soft small">{d}</span>{/each}
        {#each cells as c}
          <button class:out={!c.startsWith(month)} class:now={c === db.today} aria-pressed={c === date} onclick={() => (date = c)}
            aria-label="{L.long(c)}{open.has(c) ? ', has to-dos' : ''}{due.has(c) ? ', goal due' : ''}">
            {+c.slice(8)}<i class:task={open.has(c)} class:goal={due.has(c)}></i>
          </button>
        {/each}
      </div>
    </section>
    <section class="panel stack"><h2>{date === db.today ? 'Today' : L.long(date)}</h2><TaskList {date} /></section>
  </div>

  <section class="panel stack">
    <div class="row"><h2 class="grow">Goals for the year</h2><button class="btn main" onclick={() => { draft = blank(); goalId = ''; }}><Plus size={18} />New goal</button></div>
    {#if goals.length}
      <ul class="list">
        {#each goals as g (g.id)}
          <li class="goal">
            <button class="grow stack" style:gap="7px" onclick={() => { draft = { title: g.title, target: g.target, unit: g.unit, due: g.due }; goalId = g.id; }}>
              <span class="row"><strong class="grow">{g.title}</strong><span class="num small">{+g.progress.toFixed(2)}/{g.target} {g.unit}</span></span>
              <span class="track"><span class="bar"><i style:width="{Math.min(100, (g.progress / g.target) * 100)}%"></i></span>{#if !g.doneOn}<b style:left="{due_(g) * 100}%"></b>{/if}</span>
              <span class="row small" style:gap="6px">{#if !g.doneOn}{@const ahead = g.progress / g.target >= due_(g)}{#if ahead}<TrendingUp size={16} class="up" />{:else}<TrendingDown size={16} class="down" />{/if}{ahead ? 'On pace' : 'Behind'}{/if}<span class="soft num">{pace(g)}</span></span>
            </button>
            <button class="icon" aria-label="One less for {g.title}" disabled={g.progress <= 0} onclick={() => db.setGoalProgress(g, Math.max(0, g.progress - 1))}><Minus size={20} /></button>
            <button class="icon" aria-label="One more for {g.title}" onclick={() => db.setGoalProgress(g, g.progress + 1)}><Plus size={20} /></button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="soft">Try “Read 24 books” or “Run 300 km”</p>
    {/if}
  </section>
</div>

<Sheet title={goalId ? 'Edit goal' : 'New goal'} bind:open={() => goalId !== null, (v) => { if (!v) goalId = null; }}>
  <form class="stack" onsubmit={saveGoal}>
    <label class="field">Goal<input bind:value={draft.title} placeholder="Read 24 books" required maxlength="200" /></label>
    <div class="pair">
      <label class="field">Number to reach<input type="number" bind:value={draft.target} min="1" step="any" required /></label>
      <label class="field">Counted in<input bind:value={draft.unit} placeholder="books" required maxlength="30" /></label>
      <label class="field">By<input type="date" bind:value={draft.due} required /></label>
    </div>
    <div class="row">
      {#if goalId}<button type="button" class="btn bad" onclick={() => { db.remove('goal', db.data.goal.find((g) => g.id === goalId)!, 'Goal'); goalId = null; }}><Trash2 size={18} />Delete</button>{/if}
      <button class="btn main grow">Save goal</button>
    </div>
  </form>
</Sheet>

<style>
  .cal { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; text-align: center; }
  .cal button { aspect-ratio: 1.15; min-height: 44px; width: 100%; border-radius: 18px; display: grid; place-content: center; justify-items: center; gap: 4px; font-variant-numeric: tabular-nums; }
  .cal button:hover { background: var(--fill); }
  .out { color: var(--soft); opacity: 0.65; }
  .now { font-weight: 750; color: var(--accent); }
  .cal button { transition: scale 0.5s var(--spring), background-color 0.2s; } .cal button:active { scale: 0.88; }
  .cal button[aria-pressed='true'] { box-shadow: inset 0 1px 0 #ffffff80, 0 4px 12px oklch(from var(--accent) l c h / 0.35); background: var(--accent); color: var(--on-accent); opacity: 1; }
  .cal i { width: 6px; height: 6px; border-radius: 50%; }
  .cal i.task { background: currentColor; } .cal i.goal { border-radius: 1px; rotate: 45deg; background: var(--habits); }
  .goal { padding: 12px 0; }
  .track { position: relative; } .track b { position: absolute; top: -3px; width: 3px; height: 15px; margin-left: -1px; border-radius: 2px; background: var(--ink); }
</style>
