<script lang="ts">
  import { puff } from './celebrate';
  import { play } from './sound';
  let { done, label, onclick }: { done: boolean; label: string; onclick: () => unknown } = $props();
  let el: HTMLButtonElement, filling = $state(false);
  /** The bowl fills first and the list moves after, or the row would be gone before you saw it. */
  function tap() {
    if (filling) return;
    if (done || matchMedia('(prefers-reduced-motion: reduce)').matches) return onclick();
    filling = true;
    play('drop', 0, 1.35, 0.6);
    setTimeout(() => { if (el) puff(el); }, 230);
    setTimeout(async () => { await onclick(); filling = false; }, 480);
  }
</script>

<button bind:this={el} role="checkbox" class:full={done || filling} aria-checked={done || filling} aria-label={label} onclick={tap}>
  <span class="bowl"><svg viewBox="0 0 24 24" width="17"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" pathLength="1" /></svg></span>
</button>

<style>
  button { width: 44px; height: 44px; margin-left: -9px; display: grid; place-items: center; flex: none; border-radius: 50%; }
  span { width: 28px; height: 28px; color: var(--on-pearl); }
  svg { filter: drop-shadow(0 1px 1px #0b2a5a80); }
  path { stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; transition: stroke-dashoffset 0.12s, opacity 0.12s; }
  button:hover span { scale: 1.08; } button:active span { scale: 0.88; }
  .full path { stroke-dashoffset: 0; opacity: 1; transition: stroke-dashoffset 0.24s 0.3s, opacity 0.01s 0.3s; }
</style>
