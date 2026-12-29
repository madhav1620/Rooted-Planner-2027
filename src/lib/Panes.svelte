<script lang="ts">
  import { untrack } from 'svelte';
  import { db } from './db.svelte';
  import { startPanes } from './panes';

  document.documentElement.dataset.gl = ''; // before the cards are built, so they are styled once
  let canvas: HTMLCanvasElement;
  let panes: ReturnType<typeof startPanes> = null;
  $effect(() => {
    panes = untrack(() => startPanes(canvas, () => ({ phone: db.status.mobile, clear: db.profile.backdrop === 'glass' })));
    return () => panes?.stop();
  });
  $effect(() => { void [db.dark, db.tint, db.profile.backdrop, db.profile.tint]; panes?.repaint(); });
</script>

<div aria-hidden="true"><canvas bind:this={canvas}></canvas></div>

<style>
  div { position: absolute; inset: 0; z-index: -1; overflow: clip; pointer-events: none; }
  canvas { position: absolute; left: 0; top: 0; }
</style>
