<script lang="ts">
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import { db } from './db.svelte';
  import { addDays, day } from './logic';
  let { date = $bindable() }: { date: string } = $props();
  const name = $derived(date === db.today ? 'Today' : date === addDays(db.today, -1) ? 'Yesterday' : date === addDays(db.today, 1) ? 'Tomorrow' : day(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }));
</script>

<div class="row lens">
  <button class="icon" aria-label="Previous day" onclick={() => (date = addDays(date, -1))}><ChevronLeft size={20} /></button>
  <button class="now" title="Back to today" onclick={() => (date = db.today)}>{name}</button>
  <button class="icon" aria-label="Next day" onclick={() => (date = addDays(date, 1))}><ChevronRight size={20} /></button>
</div>

<style>.row { gap: 0; border-radius: 24px; padding: 2px; } .icon { color: var(--ink); } .now { min-height: 44px; min-width: 96px; text-align: center; font-weight: 620; }</style>
