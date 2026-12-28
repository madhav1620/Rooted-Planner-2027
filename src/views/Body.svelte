<script lang="ts">
  import { Activity, Droplet, Dumbbell, Footprints, Heart, Moon, Plus, Scale, Watch, X } from '@lucide/svelte';
  import Chart from '../lib/Chart.svelte';
  import { db } from '../lib/db.svelte';
  import { whyPoint, type Key } from '../lib/insight';
  import * as L from '../lib/logic';
  import Sheet from '../lib/Sheet.svelte';
  import { readWatch } from '../lib/watch';

  const p = $derived(db.profile);
  const b = $derived(p.height && db.weight ? L.bmi(db.weight, p.height) : 0);
  const age = $derived(p.birthYear ? db.now.getFullYear() - p.birthYear : 0);
  const days = $derived(Array.from({ length: 14 }, (_, i) => L.addDays(db.today, i - 13)));
  const vitals = $derived(L.vitals(db.data));
  const usual = $derived(L.measured(db.data, db.today));
  const STAGE = [['deepMin', 'Deep', 1], ['remMin', 'Dream', 0.72], ['lightMin', 'Light', 0.44], ['awakeMin', 'Awake', 0.18]] as const;
  const night = $derived([...vitals.values()].filter((v) => v.deepMin || v.remMin).sort((a, b) => b.date.localeCompare(a.date))[0]);
  const series = (k: 'sleepMin' | 'hr' | 'hrRest' | 'glucose' | 'steps') => days.map((d) => ({ date: d, label: L.short(d), value: vitals.get(d)?.[k] ?? null }));
  const why = (k: Key) => (d: string) => whyPoint(db.days, p, k, d);
  const weights = $derived([...new Map([...db.data.body].filter((x) => x.weight).sort((a, b) => a.date.localeCompare(b.date)).map((x) => [x.date, x.weight!]))].slice(-20).map(([d, value]) => ({ date: d, label: L.short(d), value })));
  const latest = $derived([...vitals.values()].sort((a, b) => b.date.localeCompare(a.date))[0]);
  const last = (k: 'waist' | 'fat') => [...db.data.body].filter((x) => x[k]).sort((a, b) => b.date.localeCompare(a.date))[0]?.[k];
  const workouts = $derived([...db.data.workout].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6));

  let sheet = $state<'' | 'body' | 'vital' | 'workout'>('');
  let form = $state<Record<string, any>>({});
  let busy = $state(false);

  function openBody() { form = { date: db.today, weight: db.weight || null, waist: last('waist') ?? null, fat: last('fat') ?? null, height: p.height || null, birthYear: p.birthYear || null, sex: p.sex, activity: p.activity, aim: p.aim }; sheet = 'body'; }
  function openVital() {
    const v = db.data.vital.find((x) => x.id === `vital:${db.today}:me`);
    form = { date: db.today, bed: v?.bed ?? '', wake: v?.wake ?? '', hr: v?.hr ?? null, glucose: v?.glucose ?? null, steps: v?.steps ?? null };
    sheet = 'vital';
  }
  async function saveBody(e: SubmitEvent) {
    e.preventDefault();
    const { date, weight, waist, fat, ...profile } = form;
    await db.setProfile({ ...profile, height: profile.height ?? 0, birthYear: profile.birthYear ?? 0 } as Partial<L.Profile>);
    if (weight || waist || fat) await db.add('body', { date, ...(weight && { weight }), ...(waist && { waist }), ...(fat && { fat }) }, `body:${date}:me`);
    db.refreshTargets();
    sheet = '';
  }
  async function saveVital(e: SubmitEvent) {
    e.preventDefault();
    const { date, bed, wake, hr, glucose, steps } = form;
    const slept = bed && wake ? { bed, wake, sleepMin: (L.mins(wake) - L.mins(bed) + 1440) % 1440 } : {};
    await db.add('vital', { date, ...slept, ...(hr && { hr }), ...(glucose && { glucose }), ...(steps && { steps }) }, `vital:${date}:me`);
    sheet = '';
  }
  async function connect() {
    busy = true;
    try { const n = await readWatch(true); db.say(n ? `Read ${n} ${n === 1 ? 'day' : 'days'} from Health Connect` : 'Connected. Steps show up here as your phone counts them'); } catch (e) { db.say(String(e)); }
    busy = false;
  }
</script>

<div class="page">
  <header><h1>Body</h1>
    <div class="row wrap"><button class="btn" onclick={openVital}><Moon size={18} />Sleep, readings</button><button class="btn" onclick={openBody}><Scale size={18} />Weight</button><button class="btn" onclick={() => { form = { type: 'Gym', minutes: 45, date: db.today }; sheet = 'workout'; }}><Dumbbell size={18} />Workout</button></div>
  </header>

  <section class="panel stack">
    {#if b}
      <div class="row wrap" style:gap="6px 40px">
        <p><span class="big">{db.weight}</span> <span class="soft">kg</span></p>
        <p><strong class="num">BMI {b.toFixed(1)}</strong>{#if age >= 18}<span class="soft">, {L.bmiWord(b).toLowerCase()}</span>{/if}</p>
        {#if last('waist')}<p><strong class="num">{last('waist')} cm</strong> <span class="soft">waist</span></p>{/if}
        {#if last('fat')}<p><strong class="num">{last('fat')}%</strong> <span class="soft">body fat</span></p>{/if}
        {#if p.kcalGoal}<p><strong class="num">{p.kcalGoal.toLocaleString('en-GB')} kcal</strong> <span class="soft">and {p.waterGoal / 1000} litres a day</span></p>{/if}
      </div>
      {#if age >= 18}
        <div class="scale" role="img" aria-label="BMI {b.toFixed(1)} on a scale from 15 to 35. The healthy range is 18.5 to 25.">
          <i style:flex="3.5"></i><i class="ok" style:flex="6.5"></i><i style:flex="5"></i><i style:flex="5"></i>
          <b style:left="{Math.min(100, Math.max(0, (b - 15) * 5))}%"></b>
        </div>
        <div class="marks soft small num"><span style:left="17.5%">18.5</span><span style:left="50%">25</span><span style:left="75%">30</span></div>
        <p class="soft small">Healthy at your height: {Math.round(18.5 * (p.height / 100) ** 2)} to {Math.round(25 * (p.height / 100) ** 2)} kg. BMI ignores muscle, and South Asian adults are often watched from 23.</p>
      {:else}<p class="soft small">Before 18, BMI is read by age. Ask a doctor what yours means.</p>{/if}
    {:else}
      <h2>Add your weight and height</h2>
      <p class="soft">For your BMI, calories and water.</p>
      <button class="btn main" style:justify-self="start" onclick={openBody}><Plus size={18} />Add</button>
    {/if}
  </section>

  <section class="panel stack">
    <div class="row wrap"><h2 class="grow">Health</h2>{#if latest}<span class="soft small">{latest.date === db.today ? 'Today' : L.short(latest.date)}</span>{/if}
      {#if db.status.mobile}<button class="btn" disabled={busy} onclick={connect}><Watch size={18} />{busy ? 'Reading' : 'Connect or refresh'}</button>{/if}
    </div>
    {#if latest}
      <div class="stats">
        {#each [[Moon, 'sleep', latest.sleepMin && L.span(latest.sleepMin), 'asleep'], [Activity, 'hr', latest.hr, 'bpm average'], [Heart, 'focus', latest.hrRest, 'bpm at rest'], [Droplet, 'glucose', latest.glucose, 'mg/dL sugar'], [Footprints, 'workout', latest.steps?.toLocaleString('en-GB'), 'steps']] as const as [Icon, c, v, name]}
          {#if v}<div><span class="dot" style:--c="var(--{c})"><Icon size={18} /></span><strong class="num">{v}</strong><span class="soft small">{name}</span></div>{/if}
        {/each}
      </div>
      {#if night}
        <div class="night">
          <p class="soft small">{night.date === db.today ? 'Last night' : `Night before ${L.short(night.date)}`}{night.bed ? `, ${night.bed} to ${night.wake}` : ''}</p>
          <div class="stages" aria-hidden="true">{#each STAGE as [k, , o]}{#if night[k]}<i style:flex={night[k]} style:opacity={o}></i>{/if}{/each}</div>
          <ul>{#each STAGE as [k, name, o]}<li><i style:opacity={o}></i><span class="soft small">{name}</span><strong class="num small">{L.span(night[k] ?? 0)}</strong></li>{/each}</ul>
        </div>
      {/if}
      {#if usual.activity}<p class="soft small">About {usual.steps.toLocaleString('en-GB')} steps a day lately. Your calorie goal follows that{p.kcalGoal ? `: ${p.kcalGoal.toLocaleString('en-GB')} kcal` : ' once your weight and height are in'}.</p>{/if}
    {:else}
      <p class="soft small">{db.status.mobile ? 'Connect to read your steps, sleep and heart rate. Sleep needs a watch or sleep app that shares with Health Connect.' : 'Connect in Rooted on your phone. Readings arrive when the two sync.'}</p>
    {/if}
  </section>

  <div class="charts">
    <section class="panel"><Chart title="Weight" kind="line" data={weights} unit="kg" color="var(--weight)" why={why('weight')} show={(n) => String(+n.toFixed(1))} /></section>
    <section class="panel"><Chart title="Sleep" data={series('sleepMin').map((d) => ({ ...d, value: d.value === null ? null : d.value / 60 }))} unit="hours" target={p.sleepHours} color="var(--sleep)" why={why('sleep')} show={(n) => String(+n.toFixed(1))} /></section>
    <section class="panel"><Chart title="Steps" data={series('steps')} unit="steps" color="var(--workout)" /></section>
    <section class="panel"><Chart title="Heart rate" kind="line" data={series('hr')} unit="bpm" color="var(--hr)" why={why('hr')} /></section>
    <section class="panel"><Chart title="Blood sugar" kind="line" data={series('glucose')} unit="mg/dL" color="var(--glucose)" why={why('glucose')} /></section>
  </div>
  <section class="panel stack">
    <h2>Workouts</h2>
    {#if workouts.length}
      <ul class="list">{#each workouts as w (w.id)}<li><span class="dot" style:--c="var(--workout)"><Dumbbell size={17} /></span><span class="grow">{w.type}<span class="soft small">, {w.minutes} min</span></span><span class="soft small">{L.short(w.date)}</span><button class="icon" aria-label="Remove {w.type} on {L.short(w.date)}" onclick={() => db.remove('workout', w, 'Workout')}><X size={18} /></button></li>{/each}</ul>
    {:else}<p class="soft small">3 workouts earn a cheat meal</p>{/if}
  </section>
  <p class="on small">Readings only, not a diagnosis. Ask a doctor about anything that worries you.</p>
</div>

<Sheet title="Weight and body" bind:open={() => sheet === 'body', (v) => { if (!v) sheet = ''; }}>
  <form class="stack" onsubmit={saveBody}>
    <div class="pair">
      <label class="field">Weight, kg<input type="number" bind:value={form.weight} min="20" max="400" step="0.1" /></label>
      <label class="field">Height, cm<input type="number" bind:value={form.height} min="90" max="250" step="0.5" /></label>
      <label class="field">Waist, cm<input type="number" bind:value={form.waist} min="30" max="250" step="0.5" placeholder="Optional" /></label>
      <label class="field">Body fat, %<input type="number" bind:value={form.fat} min="2" max="70" step="0.1" placeholder="Optional" /></label>
      <label class="field">Birth year<input type="number" bind:value={form.birthYear} min="1920" max={db.now.getFullYear() - 5} /></label>
      <label class="field">Sex, for the calorie formula<select bind:value={form.sex}><option value="">Prefer not to say</option><option value="f">Female</option><option value="m">Male</option></select></label>
    </div>
    <label class="field">How active are you?<select bind:value={form.activity}><option value={1.2}>Mostly sitting</option><option value={1.375}>Light, exercise 1 to 3 days a week</option><option value={1.55}>Active, 3 to 5 days</option><option value={1.725}>Very active, 6 to 7 days</option></select></label>
    <label class="field">Aim<select bind:value={form.aim}><option value="lose">Lose weight slowly</option><option value="keep">Stay the same</option><option value="gain">Gain weight</option></select></label>
    <button class="btn main">Save</button>
  </form>
</Sheet>

<Sheet title="Sleep or readings" bind:open={() => sheet === 'vital', (v) => { if (!v) sheet = ''; }}>
  <form class="stack" onsubmit={saveVital}>
    <label class="field">Day you woke up<input type="date" bind:value={form.date} max={db.today} required /></label>
    <div class="pair">
      <label class="field">Fell asleep<input type="time" bind:value={form.bed} /></label>
      <label class="field">Woke up<input type="time" bind:value={form.wake} /></label>
      <label class="field">Heart rate, bpm<input type="number" bind:value={form.hr} min="25" max="240" /></label>
      <label class="field">Blood sugar, mg/dL<input type="number" bind:value={form.glucose} min="20" max="700" /></label>
      <label class="field">Steps<input type="number" bind:value={form.steps} min="0" max="200000" /></label>
    </div>
    <button class="btn main">Save</button>
  </form>
</Sheet>

<Sheet title="Log workout" bind:open={() => sheet === 'workout', (v) => { if (!v) sheet = ''; }}>
  <form class="stack" onsubmit={(e) => { e.preventDefault(); db.add('workout', { type: form.type, minutes: form.minutes, date: form.date }); sheet = ''; }}>
    <div class="choices" role="group" aria-label="Kind of workout">{#each ['Gym', 'Run', 'Walk', 'Yoga', 'Cycling', 'Sport', 'Home workout'] as t}<button type="button" aria-pressed={form.type === t} onclick={() => (form.type = t)}>{t}</button>{/each}</div>
    <div class="pair"><label class="field">Minutes<input type="number" bind:value={form.minutes} min="1" max="1440" required /></label><label class="field">Day<input type="date" bind:value={form.date} max={db.today} required /></label></div>
    <button class="btn main">Save workout</button>
  </form>
</Sheet>

<style>
  .scale { position: relative; display: flex; gap: 2px; margin-top: 10px; } .scale i { height: 10px; background: var(--line); } .scale i:first-child { border-radius: 5px 0 0 5px; } .scale i:nth-child(4) { border-radius: 0 5px 5px 0; }
  .scale .ok { background: var(--accent); } .scale b { position: absolute; top: -5px; width: 20px; height: 20px; margin-left: -10px; border-radius: 50%; background: var(--ink); border: 4px solid var(--pop); transition: left 0.9s var(--spring); }
  .marks { position: relative; height: 20px; margin-top: -8px; } .marks span { position: absolute; translate: -50%; }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); gap: 12px; } .stats div { display: grid; gap: 3px; } .stats strong { font: 680 1.35rem/1.2 var(--display); letter-spacing: -0.02em; }
  .night { display: grid; gap: 9px; margin-top: 4px; } .stages { display: flex; gap: 2px; height: 16px; border-radius: 8px; overflow: hidden; } .night i { background: var(--sleep); } .night ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 4px 14px; } .night li { display: flex; align-items: center; gap: 7px; } .night li i { width: 11px; height: 11px; border-radius: 50%; }
  .on { color: var(--on); text-shadow: var(--on-shade); }
</style>
