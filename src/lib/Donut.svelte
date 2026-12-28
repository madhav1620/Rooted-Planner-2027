<script lang="ts">
  import type { Component } from 'svelte';
  type Slice = { name: string; value: number; color: string; icon?: Component<any>; note?: string };
  let { title, slices, unit = '', middle = 'in all' }: { title: string; slices: Slice[]; unit?: string; middle?: string } = $props();

  let at = $state(-1);
  const all = $derived(slices.filter((s) => s.value > 0).sort((a, b) => b.value - a.value));
  const total = $derived(all.reduce((n, s) => n + s.value, 0));
  const arcs = $derived(all.map((s, i) => ({ ...s, from: all.slice(0, i).reduce((n, x) => n + x.value, 0) / total, part: s.value / total })));
  const now = $derived(arcs[at]);
  const num = (n: number) => Math.round(n).toLocaleString('en-GB');
</script>

<figure aria-label={title}>
  <h3>{title}</h3>
  {#if total}
    <div class="body">
      <div class="ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {#each arcs as a, i}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <circle class:on={i === at} class:dim={at >= 0 && i !== at} cx="60" cy="60" r="47" pathLength="1" fill="none" stroke={a.color} stroke-dasharray="{Math.max(0.004, a.part - (arcs.length > 1 ? 0.012 : 0))} 1" style:rotate="{a.from * 360 - 90}deg" onpointerenter={() => (at = i)} onpointerdown={() => (at = i)} onpointerleave={(e) => { if (e.pointerType === 'mouse') at = -1; }} onpointercancel={() => (at = -1)} />
          {/each}
        </svg>
        <p><strong class="num">{now ? `${Math.round(now.part * 100)}%` : num(total)}</strong><span class="soft small">{now ? now.name : `${unit} ${middle}`}</span></p>
      </div>
      <ul>{#each arcs as a, i}<li><button class:dim={at >= 0 && i !== at} onpointerenter={() => (at = i)} onpointerleave={(e) => { if (e.pointerType === 'mouse') at = -1; }} onpointercancel={() => (at = -1)} onfocus={() => (at = i)} onblur={() => (at = -1)}><span class="dot" style:--c={a.color}>{#if a.icon}<a.icon size={16} />{:else}<i></i>{/if}</span><span class="grow">{a.name}{#if a.note && i === at}<br /><span class="soft small">{a.note}</span>{/if}</span><span class="num soft">{num(a.value)}</span></button></li>{/each}</ul>
    </div>
  {:else}<p class="soft small">Fills in as you log.</p>{/if}
</figure>

<style>
  figure { display: grid; gap: 12px; align-content: start; } .body { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 22px; }
  .ring { position: relative; width: 168px; aspect-ratio: 1; margin-inline: auto; flex: none; } svg { width: 100%; overflow: visible; }
  circle { stroke-width: 15; transform-origin: 60px 60px; transition: stroke-width 0.4s var(--spring), opacity 0.2s; animation: sweep 1s var(--ease) backwards; cursor: pointer; } circle.on { stroke-width: 20; } .dim { opacity: 0.4; }
  @keyframes sweep { from { stroke-dasharray: 0 1; } }
  p { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; pointer-events: none; max-width: none; } figure > p { position: static; text-align: left; }
  strong { font: 680 1.6rem/1.1 var(--display); letter-spacing: -0.03em; }
  ul { flex: 1; min-width: 170px; } button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 40px; border-radius: 14px; transition: opacity 0.2s; } .dot { width: 28px; height: 28px; } .dot i { width: 10px; height: 10px; border-radius: 50%; background: var(--c); }
</style>
