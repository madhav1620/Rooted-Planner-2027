<script lang="ts">
  import { X } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { nav } from './nav.svelte';
  import { play } from './sound';

  let { open = $bindable(), title, children }: { open: boolean; title: string; children: Snippet } = $props();
  let el: HTMLDialogElement;
  $effect(() => { if (open && !el.open) { el.showModal(); play('glass'); } else if (!open && el.open) el.close(); });
  $effect(() => { if (open) return nav.over(() => (open = false)); });
</script>

<!-- A click on the dialog itself, not its content, is a click on the backdrop. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={el} class="lens" aria-label={title} onclose={() => (open = false)} onclick={(e) => e.target === el && (open = false)}>
  {#if open}
    <div class="body">
      <div class="row"><h2 class="grow">{title}</h2><button class="icon" aria-label="Close" onclick={() => (open = false)}><X size={20} /></button></div>
      {@render children()}
    </div>
  {/if}
</dialog>

<style>
  dialog { position: fixed; border: 0; padding: 0; margin: auto; width: min(500px, calc(100vw - 32px)); max-height: 86vh; border-radius: 34px; background: var(--thick); color: var(--ink); overflow: hidden; }
  dialog::backdrop { background: #04121a59; }
  /* minmax lets a long page be shorter than what is in it, so that it scrolls. Without it the end is cut off. */
  dialog[open] { display: grid; grid-template-rows: minmax(0, 1fr); animation: rise 0.55s var(--spring); }
  dialog[open]::backdrop { animation: dim 0.3s; }
  @keyframes rise { from { opacity: 0; translate: 0 60px; scale: 0.9; } }
  @keyframes dim { from { opacity: 0; } }
  .body { padding: 18px 22px 24px; display: grid; grid-auto-rows: max-content; gap: 16px; overflow-y: auto; overscroll-behavior: contain; align-content: start; } h2 { font-size: 1.35rem; }
  @media (max-width: 600px) { dialog { width: calc(100vw - 16px); max-width: none; margin: auto 8px calc(8px + var(--safe-b)); } }
</style>
