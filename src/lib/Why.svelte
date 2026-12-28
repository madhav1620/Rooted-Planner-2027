<script lang="ts">
  import { ArrowDown, ArrowUp } from '@lucide/svelte';
  import { ICON } from './icons';
  import type { Reason } from './insight';
  let { reasons }: { reasons: Reason[] } = $props();
</script>

{#each reasons as r}
  {@const Icon = ICON[r.key]}
  <span class="why" style:--c="var(--{r.key})"><Icon size={15} /><span class="grow">{r.text}</span>{#if r.up === true}<ArrowUp size={15} class="up" aria-label="helped" />{:else if r.up === false}<ArrowDown size={15} class="down" aria-label="held back" />{/if}</span>
{/each}

<style>.why { display: flex; align-items: start; gap: 7px; line-height: 1.3; } .why > :global(svg) { margin-top: 1px; } .why > :global(svg:first-child) { color: var(--c); }</style>
