<script lang="ts">
  import { shower } from './celebrate';
  import { db } from './db.svelte';
  import Globe from './Globe.svelte';
  import * as L from './logic';
  import { cheer } from './sound';

  const c = $derived(db.celebrations[0]);
  const reward = $derived(c?.type === 'reward' ? db.rewards.find((r) => r.id === c.id) : null);
  let el: HTMLDialogElement;
  $effect(() => {
    if (c && !el.open) el.showModal();
    if (c) { shower(); cheer(); } else el.close();
  });
</script>

<!-- Closing with Escape or the back button counts as seen. -->
<dialog class="lens" bind:this={el} aria-labelledby="party" oncancel={(e) => { e.preventDefault(); db.celebrations.shift(); }}>
  {#if c}
    <Globe size={210} level={c.type === 'level' ? c.level : db.level.n} />
    <div class="body">
      {#if c.type === 'level'}
        <h1 id="party">Level {c.level}: {L.LEVELS[c.level - 1] ?? 'Ancient tree'}</h1>
        <p>{L.UNLOCKS[c.level] ? `New in your world: ${L.UNLOCKS[c.level].toLowerCase()}` : 'Your roots go deeper'}</p>
      {:else if c.type === 'goal'}
        <h1 id="party">You did it</h1><p>“{c.title}” is finished, +150 XP</p>
      {:else}
        <h1 id="party">You earned a {reward?.title.toLowerCase()}</h1><p>It is waiting in Progress</p>
      {/if}
      <button class="btn main" onclick={() => db.celebrations.shift()}>Lovely</button>
    </div>
  {/if}
</dialog>

<style>
  dialog { position: fixed; margin: auto; padding: 34px 28px 28px; border: 0; width: min(420px, calc(100vw - 32px)); border-radius: 40px; background: var(--thick); color: var(--ink); } dialog::backdrop { background: #04121a73; }
  dialog[open] { display: grid; gap: 18px; justify-items: center; animation: pop 0.7s var(--spring); } @keyframes pop { from { scale: 0.6; opacity: 0; } }
  .body { display: grid; gap: 14px; text-align: center; justify-items: center; } .btn { min-width: 170px; }
</style>
