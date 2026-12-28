<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { Clock, Coffee, Cookie, Flame, Globe, Plus, Search, Soup, Utensils, X } from '@lucide/svelte';
  import Chart from '../lib/Chart.svelte';
  import Donut from '../lib/Donut.svelte';
  import { whyPoint } from '../lib/insight';
  import { db } from '../lib/db.svelte';
  import DayStepper from '../lib/DayStepper.svelte';
  import { FOODS, mealAt, recipesFor, type Recipe } from '../lib/foods';
  import * as L from '../lib/logic';
  import { nav } from '../lib/nav.svelte';
  import Sheet from '../lib/Sheet.svelte';

  type Hit = { name: string; note: string; kcal: number; protein: number };
  type Online = { idMeal: string; strMeal: string; strMealThumb: string; strInstructions: string; [k: string]: string | null };
  const MEALS: L.Meal[] = ['breakfast', 'lunch', 'snack', 'dinner'];
  const LOOK = { breakfast: [Coffee, 'var(--food)'], lunch: [Utensils, 'var(--habits)'], snack: [Cookie, 'var(--journal)'], dinner: [Soup, 'var(--sleep)'] } as const;
  const NAMES = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snacks', dinner: 'Dinner' };

  let date = $state(db.today);
  let meal = $state<L.Meal>(mealAt(db.now.getHours()));
  let query = $state('');
  let packaged = $state<Hit[]>([]);
  let busy = $state(false);
  let picked = $state<{ name: string; kcal: number; protein: number; amount: number } | null>(null);
  let recipe = $state<Recipe | null>(null);
  let dish = $state(''), online = $state<Online[] | null>(null), dishOpen = $state<Online | null>(null);

  const p = $derived(db.profile);
  const day = $derived(db.data.food.filter((f) => f.date === date).sort((a, b) => a.time.localeCompare(b.time)));
  const total = $derived(L.eaten(db.data, date));
  const protein = $derived(day.reduce((n, f) => n + f.protein, 0));
  const left = $derived(p.kcalGoal - total);
  const ideas = $derived(recipesFor(meal, p.diet, db.season, p.kcalGoal, left).slice(0, 4));
  const slices = $derived(MEALS.map((m) => { const rows = day.filter((f) => f.meal === m).sort((a, b) => b.kcal - a.kcal); return { name: NAMES[m], value: rows.reduce((n, f) => n + f.kcal, 0), color: LOOK[m][1], icon: LOOK[m][0], note: rows.slice(0, 2).map((f) => f.name).join(', ') }; }));
  const fortnight = $derived(Array.from({ length: 14 }, (_, i) => L.addDays(db.today, i - 13)).map((d) => ({ date: d, label: L.short(d), value: L.eaten(db.data, d) || null })));
  const words = $derived(query.toLowerCase().split(/\s+/).filter(Boolean));
  const hits: Hit[] = $derived(words.length ? FOODS.filter(([n]) => words.every((w) => n.toLowerCase().includes(w))).slice(0, 7).map(([name, note, kcal, protein]) => ({ name, note, kcal, protein })) : []);

  const pick = (h: Hit) => (picked = { name: h.note ? `${h.name}, ${h.note}` : h.name, kcal: h.kcal, protein: h.protein, amount: 1 });
  async function log(name: string, kcal: number, protein: number) {
    if (await db.add('food', { name, kcal: Math.round(kcal), protein: Math.round(protein), meal, date, time: L.clock(new Date()) })) {
      db.say(`${name} added to ${NAMES[meal].toLowerCase()}`);
      [picked, recipe, query, packaged] = [null, null, '', []];
    }
  }
  async function online_(work: () => Promise<void>) {
    busy = true;
    try { await work(); } catch (e) { db.say(String(e)); }
    busy = false;
  }
  const findPackaged = () => online_(async () => {
    const r = await invoke<{ hits?: { product_name?: string; brands?: string[] | string; nutriments?: Record<string, number> }[] }>('lookup', { what: 'food', query });
    packaged = (r.hits ?? []).filter((h) => h.product_name && h.nutriments?.['energy-kcal_100g']).map((h) => ({
      name: [h.product_name, [h.brands].flat()[0]?.replace(/^\w\w:/, '')].filter(Boolean).join(', '), note: '100 g',
      kcal: Math.round(h.nutriments!['energy-kcal_100g']), protein: Math.round(h.nutriments!['proteins_100g'] ?? 0),
    }));
    if (!packaged.length) db.say('No packaged food found with that name');
  });
  const findDish = (e: SubmitEvent) => { e.preventDefault(); online_(async () => { online = (await invoke<{ meals: Online[] | null }>('lookup', { what: 'recipe', query: dish })).meals ?? []; }); };
  const needs = (d: Online) => Array.from({ length: 20 }, (_, i) => [d[`strMeasure${i + 1}`], d[`strIngredient${i + 1}`]].map((x) => x?.trim()).filter(Boolean).join(' ')).filter(Boolean);
</script>

<div class="page">
  <header><h1>Food</h1><DayStepper bind:date /></header>

  <div class="two even">
    <section class="panel stack">
      <div class="row wrap"><p class="grow"><span class="big">{total.toLocaleString('en-GB')}</span> <span class="soft">{p.kcalGoal ? `of ${p.kcalGoal.toLocaleString('en-GB')} kcal` : 'kcal'}</span></p>{#if protein}<span class="soft small num">{protein} g protein</span>{/if}</div>
      {#if p.kcalGoal}<span class="bar" style:--c="var(--food)"><i style:width="{Math.min(100, (total / p.kcalGoal) * 100)}%"></i></span><p class="soft small">{left >= 0 ? `${left.toLocaleString('en-GB')} left` : `${(-left).toLocaleString('en-GB')} over. One day changes little`}</p>
      {:else}<button class="btn" style:justify-self="start" onclick={() => nav.go('body')}><Plus size={18} />Set a target in Body</button>{/if}
      <Donut title="By meal" {slices} unit="kcal" />
    </section>
    <section class="panel"><Chart title="Last 14 days" data={fortnight} unit="kcal" target={p.kcalGoal} color="var(--food)" height={270} why={(d) => whyPoint(db.days, p, 'food', d)} /></section>
  </div>

  <div class="two">
    <section class="panel stack">
      <h2>Add food</h2>
      <div class="choices meals" role="group" aria-label="Meal">{#each MEALS as m}{@const Icon = LOOK[m][0]}<button aria-pressed={meal === m} onclick={() => (meal = m)}><Icon size={17} />{NAMES[m]}</button>{/each}</div>
      <div class="search"><Search size={19} /><input bind:value={query} oninput={() => (packaged = [])} placeholder="Roti, dal, banana" aria-label="Search food" /></div>
      {#if words.length}
        <ul class="list">
          {#each [...hits, ...packaged] as h}
            <li><button class="grow hit" onclick={() => pick(h)}><span class="grow">{h.name} <span class="soft small">{h.note}</span></span><span class="num">{h.kcal} kcal</span><Plus size={18} /></button></li>
          {/each}
          <li class="wrap" style:padding="8px 0">
            <button class="btn" onclick={() => (picked = { name: query.trim(), kcal: 0, protein: 0, amount: 1 })}><Plus size={18} />Add “{query.trim()}” myself</button>
            <button class="btn" disabled={busy} onclick={findPackaged}><Globe size={18} />{busy ? 'Searching' : 'Packaged food'}</button>
          </li>
        </ul>
      {/if}

      {#each MEALS as m}
        {@const rows = day.filter((f) => f.meal === m)}
        {#if rows.length}
          <div>
            <div class="row"><h3 class="grow">{NAMES[m]}</h3><span class="soft small num">{rows.reduce((n, f) => n + f.kcal, 0)} kcal</span></div>
            <ul class="list">
              {#each rows as f (f.id)}<li><span class="grow">{f.name}</span><span class="num">{f.kcal}</span><button class="icon" aria-label="Remove {f.name}" onclick={() => db.remove('food', f, f.name)}><X size={18} /></button></li>{/each}
            </ul>
          </div>
        {/if}
      {/each}
    </section>

    <aside class="stack" style:gap="18px">
      <section class="panel stack">
        <h2>Ideas for {meal === 'snack' ? 'a snack' : meal}</h2>
        <ul class="list">
          {#each ideas as r (r.name)}
            <li><button class="grow idea" onclick={() => (recipe = r)}><strong>{r.name}</strong><span class="soft small row num" style:gap="5px"><Flame size={14} />{r.kcal}<Clock size={14} style="margin-left:8px" />{r.minutes} min</span></button></li>
          {/each}
        </ul>
      </section>
      <section class="panel stack">
        <h2>Find a recipe</h2>
        <form class="search" onsubmit={findDish}><Search size={19} /><input bind:value={dish} placeholder="Biryani, pasta, soup" aria-label="Search recipes online" required /><button class="btn main round" aria-label="Search" disabled={busy}><Search size={18} /></button></form>
        {#if online}
          {#if online.length}
            <ul class="list">{#each online.slice(0, 8) as d (d.idMeal)}<li><button class="grow row" style:padding="8px 0" onclick={() => (dishOpen = d)}><img src="{d.strMealThumb}/small" alt="" width="56" height="56" loading="lazy" />{d.strMeal}</button></li>{/each}</ul>
          {:else}<p class="soft">No recipe with that name. Try one main word, like “chicken”.</p>{/if}
          <p class="soft small">Recipes from TheMealDB</p>
        {/if}
      </section>
    </aside>
  </div>
</div>

<Sheet title="Add to {NAMES[meal].toLowerCase()}" bind:open={() => !!picked, (v) => { if (!v) picked = null; }}>
  {#if picked}
    <form class="stack" onsubmit={(e) => { e.preventDefault(); const x = picked!; log(x.amount === 1 ? x.name : `${x.name} × ${x.amount}`, x.kcal * x.amount, x.protein * x.amount); }}>
      <label class="field">Food<input bind:value={picked.name} required maxlength="200" /></label>
      <div class="pair">
        <label class="field">Calories each<input type="number" bind:value={picked.kcal} min="0" max="5000" required /></label>
        <label class="field">Protein each, g<input type="number" bind:value={picked.protein} min="0" max="300" required /></label>
        <label class="field">How many<input type="number" bind:value={picked.amount} min="0.25" max="50" step="0.25" required /></label>
      </div>
      <button class="btn main">Add {Math.round((picked.kcal || 0) * (picked.amount || 0))} kcal</button>
    </form>
  {/if}
</Sheet>

<Sheet title={recipe?.name ?? ''} bind:open={() => !!recipe, (v) => { if (!v) recipe = null; }}>
  {#if recipe}
    <p class="row soft"><Clock size={18} />{recipe.minutes} minutes, {recipe.kcal} kcal, {recipe.protein} g protein, serves one</p>
    <div class="stack"><h3>You need</h3><ul class="need">{#each recipe.need as n}<li>{n}</li>{/each}</ul></div>
    <div class="stack"><h3>Steps</h3><ol>{#each recipe.steps as s}<li>{s}</li>{/each}</ol></div>
    <button class="btn main" onclick={() => log(recipe!.name, recipe!.kcal, recipe!.protein)}>I ate this</button>
  {/if}
</Sheet>

<Sheet title={dishOpen?.strMeal ?? ''} bind:open={() => !!dishOpen, (v) => { if (!v) dishOpen = null; }}>
  {#if dishOpen}
    <img class="wide" src={dishOpen.strMealThumb} alt="" />
    <div class="stack"><h3>You need</h3><ul class="need">{#each needs(dishOpen) as n}<li>{n}</li>{/each}</ul></div>
    <div class="stack"><h3>Steps</h3>{#each dishOpen.strInstructions.split(/\r?\n/).filter((s) => s.trim()) as s}<p>{s}</p>{/each}</div>
    <button class="btn main" onclick={() => { picked = { name: dishOpen!.strMeal, kcal: 0, protein: 0, amount: 1 }; dishOpen = null; }}>I ate this</button>
  {/if}
</Sheet>

<style>
  @media (max-width: 480px) { .meals { display: grid; grid-template-columns: repeat(2, 1fr); } }
  .even { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: stretch; } @media (max-width: 860px) { .even { grid-template-columns: minmax(0, 1fr); } }
  .search { display: flex; align-items: center; gap: 6px; padding: 4px 5px 4px 14px; border: 1px solid var(--line); border-radius: 27px; background: var(--chip); box-shadow: inset 0 1px 4px #00000014; color: var(--soft); }
  .search:focus-within { border-color: var(--accent); }
  .search input { border: 0 !important; background: none !important; box-shadow: none !important; outline: none; color: var(--ink); padding-inline: 4px !important; min-width: 0; }
  .hit { display: flex; align-items: center; gap: 12px; min-height: 52px; } .hit :global(svg) { color: var(--accent); }
  .idea { display: grid; padding: 9px 0; }
  img { border-radius: 12px; object-fit: cover; background: var(--fill); } .wide { width: 100%; max-height: 260px; border-radius: 18px; }
  .need { display: grid; gap: 5px; padding-left: 18px; list-style: disc; }
  ol { display: grid; gap: 10px; padding-left: 22px; list-style: decimal; } ol li::marker { font-weight: 700; color: var(--accent); }
</style>
