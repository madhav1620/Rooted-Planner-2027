<script lang="ts">
  import { puff } from './celebrate';
  let { done, label, onclick }: { done: boolean; label: string; onclick: () => unknown } = $props();
  let el: HTMLButtonElement;
</script>

<button bind:this={el} role="checkbox" aria-checked={done} aria-label={label} onclick={() => { if (!done) puff(el); onclick(); }}>
  <span><svg viewBox="0 0 24 24" width="16"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="1" /></svg></span>
</button>

<style>
  button { width: 44px; height: 44px; margin-left: -9px; display: grid; place-items: center; flex: none; border-radius: 50%; }
  span { width: 26px; height: 26px; border-radius: 50%; border: 2px solid var(--soft); display: grid; place-items: center; color: var(--on-accent); transition: background-color 0.2s, scale 0.5s var(--spring); }
  path { stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 0.22s; }
  button:hover span { border-color: var(--accent); }
  button:active span { scale: 0.85; }
  [aria-checked='true'] span { background: var(--accent); border-color: var(--accent); box-shadow: inset 0 1px 0 #ffffff80, inset 0 -5px 8px -5px #ffffff66; }
  [aria-checked='true'] path { stroke-dashoffset: 0; }
</style>
