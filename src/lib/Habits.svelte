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
    <button aria-pressed={on} onclick={(e) => { if (!on) puff(e.currentTarget.firstElementChild!); db.toggleHabit(h, db.today); }}><span><Icon size={22} /></span>{h.title}</button>
  {:else}<button onclick={() => nav.go('settings')}><span><Plus size={22} /></span>Choose habits</button>{/each}
</div>

<style>
  h3 { gap: 8px; min-height: 32px; }
  .habits { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 12px 6px; margin-block: auto; }
  .habits button { display: grid; justify-items: center; align-content: start; gap: 6px; font-size: 0.82rem; font-weight: 560; text-align: center; line-height: 1.2; overflow-wrap: anywhere; }
  .habits span { width: 54px; height: 54px; border-radius: 50%; display: grid; place-items: center; background: var(--chip); box-shadow: inset 0 1px 0 var(--edge), inset 0 -5px 10px -6px #0002; transition: background-color 0.3s, scale 0.5s var(--spring); }
  .habits button:hover span { scale: 1.07; } .habits button:active span { scale: 0.86; }
  .habits [aria-pressed='true'] span { background: linear-gradient(oklch(from var(--accent) calc(l + 0.07) c h), var(--accent)); color: var(--on-accent); box-shadow: inset 0 1px 0 #ffffff80, inset 0 -8px 12px -8px #ffffff66, 0 5px 14px oklch(from var(--accent) l c h / 0.35); }
</style>
