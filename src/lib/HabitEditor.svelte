<script lang="ts">
  import { Plus, Trash2 } from '@lucide/svelte';
  import { HABIT } from './icons';
  import { db } from './db.svelte';
  import type { Habit, Row } from './logic';
  import Sheet from './Sheet.svelte';

  const KIND = { workout: 'Exercise', food: 'Eating well', social: 'People', study: 'Learning', other: 'Something else' };
  let editing = $state<(Habit & { id?: string }) | null>(null);

  function save(e: SubmitEvent) {
    e.preventDefault();
    const { id, ...h } = editing!;
    const data = { ...h, title: h.title.trim(), time: h.time || null };
    id ? db.edit('habit', { ...data, id }, {}) : db.add('habit', data);
    editing = null;
  }
  const when = (h: Habit) => (h.days.length === 7 ? 'Every day' : [1, 2, 3, 4, 5, 6, 0].filter((d) => h.days.includes(d)).map((d) => 'Sun Mon Tue Wed Thu Fri Sat'.split(' ')[d]).join(', ')) + (h.time ? `, ${h.time}` : '');
</script>

<ul class="list">
  {#each db.data.habit as h (h.id)}{@const Icon = HABIT[h.kind]}<li><span class="dot"><Icon size={17} /></span><button class="grow" style:padding="9px 0" onclick={() => (editing = { ...h, days: [...h.days] })}>{h.title}<br /><span class="soft small">{when(h)}</span></button></li>{/each}
</ul>
<button class="btn" style:justify-self="start" onclick={() => (editing = { title: '', kind: 'other', days: [0, 1, 2, 3, 4, 5, 6], time: null })}><Plus size={18} />Add habit</button>

<Sheet title={editing?.id ? 'Edit habit' : 'New habit'} bind:open={() => !!editing, (v) => { if (!v) editing = null; }}>
  {#if editing}
    <form class="stack" onsubmit={save}>
      <label class="field">Habit<input bind:value={editing.title} placeholder="Stretch for 10 minutes" required maxlength="60" /></label>
      <label class="field">What kind?<select bind:value={editing.kind}>{#each Object.entries(KIND) as [k, n]}<option value={k}>{n}</option>{/each}</select></label>
      <div class="choices days" role="group" aria-label="Days">{#each [1, 2, 3, 4, 5, 6, 0] as d}<button type="button" aria-pressed={editing.days.includes(d)} onclick={() => (editing!.days = editing!.days.includes(d) ? editing!.days.filter((x) => x !== d) : [...editing!.days, d])}>{'Sun Mon Tue Wed Thu Fri Sat'.split(' ')[d]}</button>{/each}</div>
      <label class="field">Remind me at<input type="time" bind:value={editing.time} /></label>
      <div class="row">
        {#if editing.id}<button type="button" class="btn bad" onclick={() => { db.remove('habit', editing as Row<Habit>, 'Habit'); editing = null; }}><Trash2 size={18} />Delete</button>{/if}
        <button class="btn main grow" disabled={!editing.days.length}>Save</button>
      </div>
    </form>
  {/if}
</Sheet>

<style>.days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; } .days button { padding: 0; text-align: center; font-size: 0.85rem; }</style>
