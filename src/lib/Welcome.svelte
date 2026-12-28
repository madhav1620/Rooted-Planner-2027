<script lang="ts">
  import { db } from './db.svelte';
  import Globe from './Globe.svelte';
  import type { Habit, Profile } from './logic';
  import { nav } from './nav.svelte';
  import Pairing from './Pairing.svelte';
  import { allowNotifications } from './reminders';

  const every = [0, 1, 2, 3, 4, 5, 6];
  const HABITS: Habit[] = [
    { title: 'Work out', kind: 'workout', days: [1, 2, 3, 4, 5, 6], time: '18:00' }, { title: 'Eat a proper meal', kind: 'food', days: every, time: '13:00' },
    { title: 'Talk to someone', kind: 'social', days: every, time: '19:30' }, { title: 'Study', kind: 'study', days: [1, 2, 3, 4, 5, 6], time: '16:00' },
    { title: 'Read', kind: 'study', days: every, time: '21:30' }, { title: 'Get some sun', kind: 'other', days: every, time: '08:00' },
  ];
  let step = $state(0), joining = $state(false);
  let name = $state(''), diet = $state<Profile['diet']>('any'), wake = $state('06:30');
  let weight = $state<number | null>(null), height = $state<number | null>(null), born = $state<number | null>(null), sex = $state<Profile['sex']>('');
  let picks = $state(HABITS.map((h, i) => ({ ...h, on: i < 3 })));
  let saving = $state(false);

  async function finish(notify: boolean) {
    saving = true;
    if (notify) await allowNotifications().catch(() => false);
    if (weight) await db.add('body', { date: db.today, weight }, `body:${db.today}:me`);
    // Fixed ids, so setting up a second device does not double the habits.
    await db.upsert('habit', picks.flatMap(({ on, ...h }, i) => (on ? [{ ...h, id: `habit:start-${i}`, time: h.time || null }] : [])));
    await db.setProfile({ name: name.trim(), diet, wake, height: height ?? 0, birthYear: born ?? 0, sex, toured: true });
    db.refreshTargets();
    nav.tour = true;
  }
</script>

<div class="welcome">
  <Globe size={170} level={[1, 3, 6, 9][step]} />
  {#if joining}
  <section class="panel body">
    <h1>Bring your planner here</h1>
    <Pairing />
    <button class="btn" onclick={() => (joining = false)}>Back</button>
  </section>
  {:else}
  <form class="panel body" onsubmit={(e) => { e.preventDefault(); step < 3 ? step++ : finish(true); }}>
    {#if step === 0}
      <h1>Plant something for 2027</h1>
      <p class="soft">Finish things, and your tree grows.</p>
      <label class="field">What should I call you?<input bind:value={name} maxlength="40" autocomplete="given-name" /></label>
      <label class="field">What do you eat?<select bind:value={diet}><option value="veg">Vegetarian</option><option value="egg">Vegetarian and eggs</option><option value="any">Everything</option></select></label>
    {:else if step === 1}
      <h1>Your body</h1>
      <p class="soft">For your BMI, calories and water. Blanks are fine.</p>
      <div class="pair" style:grid-template-columns="1fr 1fr">
        <label class="field">Weight, kg<input type="number" bind:value={weight} min="20" max="400" step="0.1" /></label>
        <label class="field">Height, cm<input type="number" bind:value={height} min="90" max="250" step="0.5" /></label>
        <label class="field">Birth year<input type="number" bind:value={born} min="1920" max={db.now.getFullYear() - 5} /></label>
        <label class="field">Sex, for calories<select bind:value={sex}><option value="">Prefer not to say</option><option value="f">Female</option><option value="m">Male</option></select></label>
      </div>
    {:else if step === 2}
      <h1>What matters every day?</h1>
      <p class="soft">Start with two or three.</p>
      <ul>{#each picks as h}<li class="row"><label class="row grow"><input type="checkbox" class="switch" bind:checked={h.on} />{h.title}</label><input type="time" aria-label="Reminder for {h.title}" bind:value={h.time} disabled={!h.on} /></li>{/each}</ul>
    {:else}
      <h1>Your rhythm</h1>
      <label class="field">When do you usually get up?<input type="time" bind:value={wake} required /></label>
      <p class="soft">Rooted works out your bedtime from this, and can send short reminders.</p>
    {/if}
    <div class="row">
      {#if step}<button type="button" class="btn" onclick={() => step--}>Back</button>{/if}
      <button class="btn main grow" disabled={saving}>{step < 3 ? 'Next' : 'Turn on reminders and start'}</button>
    </div>
    {#if step === 3}<button type="button" class="btn" disabled={saving} onclick={() => finish(false)}>Start without reminders</button>{/if}
    {#if step === 0}<button type="button" class="btn" onclick={() => (joining = true)}>I already use Rooted on another device</button>{/if}
  </form>
  {/if}
</div>

<style>
  .welcome { min-height: 100dvh; display: grid; justify-items: center; align-content: safe center; gap: 20px; padding: calc(24px + var(--safe-t)) 14px calc(24px + var(--safe-b)); }
  .body { width: min(480px, 100%); display: grid; gap: 18px; padding: 26px; border-radius: 36px; }
  ul { display: grid; gap: 6px; } li label { min-height: 48px; font-weight: 550; } li input[type='time'] { width: 126px !important; flex: none; } input:disabled { opacity: 0.45; }
</style>
