<script lang="ts">
  import { Plus } from '@lucide/svelte';
  import { puff } from './celebrate';
  import { db } from './db.svelte';
  import { HABIT, ICON } from './icons';
  import * as L from './logic';
  import { nav } from './nav.svelte';

  const habits = $derived(L.dueHabits(db.data, db.today));
</script>

<h3 class="row"><ICON.habits size={18} /><span class="grow">Habits</span><span class="soft small num">{habits.filter((h) => L.isChecked(db.data, h.id, db.today)).length}/{habits.length}</span></h3>
<div class="habits">
  {#each habits as h (h.id)}
    {@const on = L.isChecked(db.data, h.id, db.today)}{@const Icon = HABIT[h.kind]}
    <button aria-pressed={on} class:full={on} onclick={(e) => { if (!on) puff(e.currentTarget.firstElementChild!); db.toggleHabit(h, db.today); }}><span class="bowl"><Icon size={22} /></span>{h.title}</button>
  {:else}<button onclick={() => nav.go('settings')}><span class="bowl"><Plus size={22} /></span>Choose habits</button>{/each}
</div>

<style>
  h3 { gap: 8px; min-height: 32px; }
  .habits { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 12px 6px; margin-block: auto; }
  .habits button { display: grid; justify-items: center; align-content: start; gap: 6px; font-size: 0.82rem; font-weight: 560; text-align: center; line-height: 1.2; overflow-wrap: anywhere; }
  .habits span { width: 54px; height: 54px; transition: background-size 0.2s, scale 0.5s var(--spring), color 0.15s 0.12s; }
  .habits button:hover span { scale: 1.07; } .habits button:active span { scale: 0.86; }
  .habits [aria-pressed='true'] span { color: var(--on-pearl); }
</style>
