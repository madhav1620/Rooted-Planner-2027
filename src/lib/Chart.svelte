<script lang="ts">
  import { Table2 } from '@lucide/svelte';
  import type { Point, Reason } from './insight';
  import Why from './Why.svelte';

  const color = 'var(--accent)'; // one series is always the theme's own colour
  let { title, data, kind = 'bar', unit = '', target = 0, max = 0, height = 170, mini = false, names, why = () => [], show = (n: number) => Math.round(n).toLocaleString('en-GB') }:
    { title: string; data: Point[]; kind?: 'bar' | 'line'; unit?: string; target?: number; max?: number; height?: number; mini?: boolean; names?: [string, string]; why?: (date: string) => Reason[]; show?: (n: number) => string } = $props();

  const id = $props.id();
  let w = $state(0), at = $state(-1);
  const H = $derived(mini ? 64 : height), B = $derived(mini ? 2 : 22), T = $derived(mini ? 6 : 12), R = $derived(mini ? 0 : 10);
  const vals = $derived(data.map((d) => d.value).filter((v): v is number => v !== null));
  const axis = $derived.by(() => {
    if (max) return [0, max / 2, max];
    const hi = Math.max(target, ...vals), lo = kind === 'line' ? Math.min(...vals, ...(target ? [target] : [])) : 0;
    const raw = Math.max(hi - lo, hi * 0.02, 1) / 2;
    const p = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= raw)!;
    const base = Math.floor(lo / step) * step;
    const ticks = [base]; // enough steps to clear the highest value
    while (ticks.at(-1)! < hi) ticks.push(ticks.at(-1)! + step);
    return ticks;
  });
  const left = $derived(mini ? 0 : Math.max(...axis.map((t) => show(t).length)) * 7.4 + 10);
  const slot = $derived(Math.max(0, w - left - R) / Math.max(1, data.length));
  const x = (i: number) => left + slot * (i + 0.5);
  const y = (v: number) => T + (H - T - B) * (1 - (v - axis[0]) / (axis.at(-1)! - axis[0] || 1));
  /** A curve through every point that never swings past one, so it cannot show a peak that did not happen. */
  function curve(get: (d: Point) => number | null | undefined) {
    const p = data.map((d, i) => [x(i), get(d)] as const).filter((q): q is [number, number] => q[1] != null).map(([a, b]) => [a, y(b)]);
    if (!p.length) return '';
    const s = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0] || 1));
    const m = p.map((_, i) => (i === 0 ? (s[0] ?? 0) : i === p.length - 1 ? s[i - 1] : s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i])));
    return p.reduce((path, q, i) => { if (!i) return `M${q}`; const k = (q[0] - p[i - 1][0]) / 3; return `${path}C${p[i - 1][0] + k} ${p[i - 1][1] + m[i - 1] * k} ${q[0] - k} ${q[1] - m[i] * k} ${q}`; }, '');
  }
  const line = $derived(kind === 'line' ? curve((d) => d.value) : '');
  const ghost = $derived(names ? curve((d) => d.was) : '');
  const firstIndex = $derived(data.findIndex((d) => d.value !== null)), lastIndex = $derived(data.findLastIndex((d) => d.value !== null));
  const every = $derived(Math.ceil(data.length / Math.max(1, Math.floor((w - left) / 72))));
  const bar = $derived(Math.max(1, Math.min(mini ? 14 : 20, slot - 3)));
  const now = $derived(at >= 0 ? data[at] : null);
  function move(e: PointerEvent & { currentTarget: Element }) {
    const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / slot);
    at = i >= 0 && i < data.length ? i : -1;
  }
  function key(e: KeyboardEvent) {
    const go = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (go) { e.preventDefault(); at = Math.min(data.length - 1, Math.max(0, (at < 0 ? lastIndex : at) + go)); }
  }
</script>

<figure>
  {#if !mini}
    <figcaption class="row"><h3 class="grow">{title}</h3>
      {#if names}<span class="key soft small" style:--c={color}><i></i>{names[0]}<i class="old"></i>{names[1]}</span>{:else if target}<span class="key soft small"><i class="aim"></i>{show(target)} {unit}</span>{/if}
    </figcaption>
  {/if}
  {#if vals.length}
    <div class="plot">
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <svg bind:clientWidth={w} width="100%" height={H} role="img" tabindex="0" aria-label="{title}. Arrow keys read each point."
        onpointermove={move} onpointerdown={move} onpointerleave={(e) => { if (e.pointerType === 'mouse') at = -1; }} onpointercancel={() => (at = -1)} onkeydown={key} onblur={() => (at = -1)}>
        <defs><linearGradient id="{id}-f" x2="0" y2="1"><stop stop-color={color} stop-opacity="0.38" /><stop offset="1" stop-color={color} stop-opacity="0.02" /></linearGradient></defs>
        {#if !mini}
          {#each axis as t}<line x1={left} x2={w - R} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={left - 8} y={y(t) + 4} text-anchor="end">{show(t)}</text>{/each}
          {#each data as d, i}{#if (data.length - 1 - i) % every === 0}<text x={x(i)} y={H - 4} text-anchor={i === data.length - 1 && slot < 40 ? 'end' : 'middle'}>{d.label}</text>{/if}{/each}
        {/if}
        {#if kind === 'bar'}
          {#each data as d, i}{#if d.value}
            {@const h = Math.max(2, y(axis[0]) - y(d.value))}{@const r = Math.min(5, h, bar / 2)}
            <path class="bar" class:dim={at >= 0 && at !== i} style:--i={i / data.length} d="M{x(i) - bar / 2} {y(axis[0])}v{-(h - r)}q0 {-r} {r} {-r}h{bar - 2 * r}q{r} 0 {r} {r}v{h - r}Z" fill={color} />
          {:else if mini}<circle cx={x(i)} cy={H - 4} r="2" fill="var(--line)" />{/if}{/each}
        {/if}
        {#if target && !mini}<line x1={left} x2={w - R} y1={y(target)} y2={y(target)} stroke="var(--soft)" stroke-width="1.5" stroke-dasharray="2 5" stroke-linecap="round" />{/if}
        {#if line}
          {#if ghost}<path d={ghost} fill="none" stroke="var(--soft)" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round" />{/if}
          <path class="area" d="{line}L{x(lastIndex)} {H - B}L{x(firstIndex)} {H - B}Z" fill="url(#{id}-f)" />
          <path class="line" d={line} pathLength="1" fill="none" stroke={color} stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
          {#if now}<line class="hair" x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke="var(--soft)" />{/if}
          {#if at < 0}<circle class="pulse" cx={x(lastIndex)} cy={y(data[lastIndex].value!)} r="5" fill={color} />{/if}
          {#each [lastIndex, at] as i}{#if i >= 0 && data[i].value !== null}<circle cx={x(i)} cy={y(data[i].value!)} r={i === at ? 6.5 : 5} fill={color} stroke="var(--pop)" stroke-width="2" />{/if}{/each}
        {/if}
      </svg>
      {#if now}
        {@const half = Math.min(118, w / 2)}
        <div class="tip" role="status" style:left="{Math.min(w - half, Math.max(half, x(at)))}px" style:top="{Math.min(y(now.value ?? axis[0]), H - B) - 12}px">
          <span class="soft">{now.label}</span>
          <strong class="num">{now.value === null ? 'Nothing logged' : `${show(now.value)} ${unit}`.trim()}{#if names && now.was != null}<span class="soft">, {names[1].toLowerCase()} {show(now.was)}</span>{/if}</strong>
          <Why reasons={why(now.date)} />
        </div>
      {/if}
    </div>
    {#if !mini}
      <details class="small"><summary class="icon" aria-label="Show {title} as a table"><Table2 size={17} /></summary>
        <table class="num"><tbody>{#each data as d}<tr><th scope="row">{d.label}</th><td>{d.value === null ? 'Nothing logged' : `${show(d.value)} ${unit}`}</td></tr>{/each}</tbody></table>
      </details>
    {/if}
  {:else}
    <p class="soft small" style:min-height="{H}px" style:align-content="center">Fills in as you log.</p>
  {/if}
</figure>

<style>
  figure { position: relative; display: grid; gap: 8px; min-width: 0; } .plot { position: relative; }
  figcaption { padding-right: 40px; min-height: 30px; }
  svg { display: block; touch-action: pan-y; border-radius: 12px; overflow: visible; cursor: crosshair; }
  text { fill: var(--soft); font-size: 12px; font-variant-numeric: tabular-nums; }
  .bar { transform-box: fill-box; transform-origin: 50% 100%; animation: grow 0.7s calc(var(--i) * 0.35s) var(--spring) backwards; transition: opacity 0.2s; } .dim { opacity: 0.4; }
  @keyframes grow { from { transform: scaleY(0); } }
  .line { stroke-dasharray: 1; animation: draw 1.3s 0.15s var(--ease) backwards; } @keyframes draw { from { stroke-dashoffset: 1; } }
  .area { animation: show 0.9s 0.7s backwards; } @keyframes show { from { opacity: 0; } }
  .pulse { transform-box: fill-box; transform-origin: center; animation: pulse 2.4s 1.4s 3; } @keyframes pulse { from { scale: 1; opacity: 0.6; } 70%, to { scale: 3.6; opacity: 0; } }
  .key { display: flex; align-items: center; gap: 6px; } .key i { width: 14px; height: 3px; border-radius: 2px; background: var(--c); } .key .old, .key .aim { background: radial-gradient(circle, var(--soft) 1.4px, #0000 1.8px) 0 / 5px 3px; } .key .old { margin-left: 8px; }
  details { position: absolute; right: -8px; top: -7px; } details[open] { position: static; justify-self: stretch; } summary { list-style: none; cursor: pointer; } details[open] summary { margin-left: auto; }
  table { border-collapse: collapse; } th, td { padding: 3px 18px 3px 0; text-align: left; font-weight: 400; }
</style>
