<script lang="ts">
  import { Plus, Trash2 } from '@lucide/svelte';
  import { db } from './db.svelte';
  import * as L from './logic';
  import Sheet from './Sheet.svelte';
  import Tick from './Tick.svelte';

  let { date }: { date: string } = $props();
  const tasks = $derived(L.tasksOn(db.data, date, db.today));
  let text = $state('');
  let editing = $state<L.Row<L.Task> | null>(null);

  async function add(e: SubmitEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const q = L.parseQuick(text, db.today);
    const on = q.date ?? date;
    if (await db.add('task', { title: q.title, date: on, time: q.time, done: false })) {
      text = '';
      if (on !== date) db.say(`Added to ${L.long(on)}`);
    }
  }
  function save(e: SubmitEvent) {
    e.preventDefault();
    const { id, ...t } = editing!;
    db.edit('task', { ...t, id }, { title: t.title.trim(), time: t.time || null, goal: t.goal || undefined });
    editing = null;
  }
</script>

<form class="add" onsubmit={add} data-tour="add">
  <Plus size={20} />
  <input bind:value={text} placeholder="Call Dad 6:30 pm" aria-label="Add a to-do" maxlength="200" enterkeyhint="done" />
  {#if text.trim()}<button class="btn main round" aria-label="Add"><Plus size={20} /></button>{/if}
</form>
{#if tasks.length}
  <ul class="list">
    {#each tasks as t (t.id)}
      <li class:done={t.done}>
        <Tick done={t.done} label={t.title} onclick={() => db.toggleTask(t)} />
        <button class="grow title" onclick={() => (editing = { ...t })}>
          <span>{t.title}</span>
          {#if t.date < date && !t.done}<small>from {L.short(t.date)}</small>{/if}
        </button>
        {#if t.time}<time class="num">{t.time}</time>{/if}
      </li>
    {/each}
  </ul>
{:else}
  <p class="soft small">Nothing planned yet</p>
{/if}

<Sheet title="Edit to-do" bind:open={() => !!editing, (v) => { if (!v) editing = null; }}>
  {#if editing}
    <form class="stack" onsubmit={save}>
      <label class="field">What<input bind:value={editing.title} required maxlength="200" /></label>
      <div class="pair">
        <label class="field">Day<input type="date" bind:value={editing.date} required /></label>
        <label class="field">Time<input type="time" bind:value={editing.time} /></label>
      </div>
      {#if db.data.goal.length}
        <label class="field">Part of a goal<select bind:value={editing.goal}><option value={undefined}>None</option>{#each db.data.goal as g}<option value={g.id}>{g.title}</option>{/each}</select></label>
      {/if}
      <div class="row">
        <button type="button" class="btn bad" onclick={() => { db.remove('task', editing!, 'To-do'); editing = null; }}><Trash2 size={18} />Delete</button>
        <button class="btn main grow">Save</button>
      </div>
    </form>
  {/if}
</Sheet>

<style>
  .add { display: flex; align-items: center; gap: 8px; padding: 5px 6px 5px 15px; border-radius: 27px; background: var(--chip); border: 1px solid var(--line); box-shadow: inset 0 1px 4px #00000014; color: var(--soft); min-height: 54px; transition: border-color 0.2s; }
  .add:focus-within { border-color: var(--accent); }
  .add input { border: 0 !important; background: none !important; box-shadow: none !important; outline: none; color: var(--ink); padding-inline: 4px !important; min-width: 0; }
  .title { min-height: 44px; display: grid; align-content: center; overflow-wrap: anywhere; }
  .title span { transition: color 0.2s; }
  .done .title span { color: var(--soft); text-decoration: line-through; text-decoration-thickness: 1.5px; }
  small { color: var(--soft); } time { color: var(--soft); }
</style>
