<script lang="ts">
  import { db } from './db.svelte';
  import { LAND, grow, mix, sky } from './sky';
  import Weather from './Weather.svelte';

  let { level = db.level.n, still = false }: { level?: number; still?: boolean } = $props();
  const ground = 'var(--pop)';

  const s = $derived(sky(db.minute, db.sun.rise, db.sun.set, db.season));
  const night = $derived(s.dark > 0.45);
  const land = $derived.by(() => {
    const c = LAND[db.season];
    const dim = (x: string) => mix(x, '#101d30', s.dark);
    return { far: mix(dim(c.far), s.low, 0.35), mid: dim(c.mid), near: dim(c.near), leaves: c.leaves.map((x) => mix(x, '#101d30', s.dark * 0.8)), wood: mix('#6b4f3d', '#101a28', s.dark * 0.7), snow: dim('#f4f8fb') };
  });
  // A badge is 40 pixels wide. A few big leaves look the same there as four hundred small ones, and the page opens much sooner.
  const tree = $derived.by(() => {
    const t = grow(level, db.season === 'winter');
    return still ? { ...t, branches: t.branches.filter((b) => b.w > 3), leaves: t.leaves.filter((_, i) => i % 6 === 0).map((f) => ({ ...f, r: f.r * 2 })) } : t;
  });
  const has = (l: number) => level >= l;

  // The sun crosses by day, the moon by night, both as a fraction of their own arc.
  const orb = $derived.by(() => {
    const { rise, set } = db.sun;
    const day = db.minute >= rise && db.minute <= set;
    const t = day ? (db.minute - rise) / (set - rise) : ((db.minute - set + 1440) % 1440) / (1440 - (set - rise));
    return { day, x: 10 + 80 * t, y: 64 - 50 * Math.sin(Math.PI * t) };
  });

  // 0.7549 and 0.5698 spread points evenly without lining them up.
  const stars = Array.from({ length: 46 }, (_, i) => ({ x: (i * 75.49) % 100, y: ((i * 56.98) % 100) * 0.55, r: 1 + (i % 3) * 0.6 }));
  const flowers = Array.from({ length: 34 }, (_, i) => ({ x: 330 + ((i * 0.7549) % 1) * 560, y: 362 + ((i * 0.5698) % 1) * 28, c: i % 3 })).filter((f) => Math.abs(f.x - 540) > 84);
</script>

<div class="scene" class:still style:background="linear-gradient({s.top}, {s.mid} 55%, {s.low} 90%, {ground} 95%)" aria-hidden="true">
  <div class="stars" style:opacity={Math.max(0, (s.dark - 0.4) * 2.6)}>
    {#each still ? [] : stars as st}<i style:left="{st.x}%" style:top="{st.y}%" style:width="{st.r}px" style:height="{st.r}px"></i>{/each}
    {#if has(15)}<b class="shooting"></b>{/if}
  </div>
  <div class="orb" class:moon={!orb.day} style:left="{orb.x}%" style:top="{orb.y}%"></div>
  <div class="clouds" class:heavy={db.season === 'monsoon'} style:opacity={(db.season === 'monsoon' ? 0.85 : 0.6) * (1 - s.dark * 0.85)}>
    {#each [0, 1, 2] as i}
      <svg viewBox="0 0 200 70" style:--i={i}><path d="M28 62a24 24 0 0 1 2-47 34 34 0 0 1 62-6 27 27 0 0 1 44 14 20 20 0 0 1 32 16 12 12 0 0 1-2 23Z" fill="#fff" /></svg>
    {/each}
  </div>

  <svg class="land" viewBox="420 -60 480 480">
    <path d="M0 290 130 205 235 262 372 150 500 252 610 190 742 268 880 168 1010 246 1105 200 1200 252V420H0Z" fill={land.far} />
    {#if db.season === 'winter'}<path d="M372 150 418 187 396 196 374 184 350 198 334 181ZM880 168 922 193 900 203 880 192 858 206 842 193Z" fill={land.snow} />{/if}
    <path d="M0 318Q170 236 372 296T742 284 1200 268V420H0Z" fill={land.mid} />

    {#if has(7)}
      <g transform="translate(432 262)">
        <path d="M-3 8 26-18 55 8V34H-3Z" fill={mix('#8a5f45', '#101a28', s.dark * 0.7)} /><path d="M-10 10 26-24 62 10 55 13 26-14-3 13Z" fill={mix('#5b3e32', '#101a28', s.dark * 0.7)} />
        <rect x="19" y="12" width="14" height="13" rx="1.5" fill={night ? '#ffd27a' : '#cfe3ea'} />{#if night}<circle cx="26" cy="18" r="26" fill="#ffd27a" opacity=".16" />{/if}
      </g>
    {/if}
    <path d="M0 372Q230 292 520 344T900 334 1200 330V420H0Z" fill={land.near} />

    {#if has(5)}
      <ellipse cx="540" cy="374" rx="74" ry="12" fill={mix(s.mid, '#3f7fa5', 0.45)} /><path d="M498 372h34M546 377h40" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".5" />
    {/if}

    <g transform="translate(748 352)">
      <ellipse cx="0" cy="3" rx={16 + tree.top * 0.3} ry="5" fill="#0c1a1c" opacity=".16" />
      {#if level === 1}
        <path d="M-15 4Q0-12 15 4Z" fill={land.wood} /><path d="M0-3Q-1-9 1-13" stroke="#7cb56a" stroke-width="2.4" stroke-linecap="round" fill="none" />
      {:else if level === 2}
        <path d="M0 2Q-2-12 1-22" stroke="#6fa75f" stroke-width="3" stroke-linecap="round" fill="none" />
        <path d="M0-14C-15-13-22-22-23-32-9-32 0-26 0-14ZM1-19C2-32 11-39 24-39 24-26 14-18 1-19Z" fill={land.leaves[1]} />
      {:else}
        <g class="sway">
          {#each tree.branches as b}<path d={b.d} stroke={land.wood} stroke-width={b.w} stroke-linecap="round" fill="none" />{/each}
          {#each tree.leaves as f}<circle cx={f.x} cy={f.y} r={f.r} fill={land.leaves[f.c]} opacity=".94" />{/each}
          {#if has(10)}
            {#each [-46, -24, 0, 24, 46] as x, i}<circle cx={x} cy={-74 + Math.abs(x) * 0.35 + (i % 2) * 6} r="3.2" fill={night ? '#ffdf8e' : '#f6c453'} />{/each}
          {/if}
        </g>
      {/if}
      {#if has(4)}
        <g stroke={mix('#7a5238', '#101a28', s.dark * 0.6)} stroke-width="4" stroke-linecap="round"><path d="M-92-6h40M-92-17h40M-87-6v11M-57-6v11" /></g>
      {/if}
      {#if has(6)}
        <path d="M70 6V-34" stroke="#3d4850" stroke-width="3" stroke-linecap="round" /><rect x="63" y="-48" width="14" height="16" rx="4" fill={night ? '#ffd98a' : '#e6ecee'} stroke="#3d4850" stroke-width="2" />
        {#if night}<circle cx="70" cy="-40" r="30" fill="#ffd98a" opacity=".17" />{/if}
      {/if}
      {#if has(8)}
        <g transform="translate(-72 -8)" fill={mix('#e39a55', '#101a28', s.dark * 0.45)}>
          <path d="M-9 0Q-11-15 0-15T9 0Z" /><circle cx="0" cy="-19" r="7.5" /><path d="M-7-22-6-31-1-25ZM7-22 6-31 1-25Z" /><path class="tail" d="M8-2Q19-3 17-13" stroke={mix('#e39a55', '#101a28', s.dark * 0.45)} stroke-width="3.6" stroke-linecap="round" fill="none" />
          <path d="M-3.6-19q1.2 1.4 2.4 0M1.2-19q1.2 1.4 2.4 0" stroke="#4b2f1c" stroke-width="1" fill="none" stroke-linecap="round" />
        </g>
      {/if}
    </g>

    {#if has(2) && db.season !== 'winter' && !still}
      {#each flowers as f}<circle cx={f.x} cy={f.y} r="3" fill={mix(['#ffffff', '#f7c6d4', '#f9dd7c'][f.c], '#101d30', s.dark * 0.7)} />{/each}
    {/if}
    {#if has(3) && !night}
      <g class="birds" stroke="#33464f" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M470 118q8-8 14 0 6-8 14 0M512 98q6-6 11 0 5-6 11 0M536 128q6-6 11 0 5-6 11 0" /></g>
    {/if}
    {#if has(12)}
      <g class="balloon"><path d="M640 96c0-26-19-42-42-42s-42 16-42 42c0 22 24 40 32 52h20c8-12 32-30 32-52Z" fill="#e8745a" /><path d="M598 54c-12 0-18 18-18 42 0 22 6 40 10 52h16c4-12 10-30 10-52 0-24-6-42-18-42Z" fill="#f7d9a3" /><path d="M590 160h16v11h-16z" fill="#7a5238" /><path d="M589 148v12M607 148v12" stroke="#7a5238" /></g>
    {/if}
    {#if has(9) && night && !still}
      {#each Array(12) as _, i}<circle class="fly" style:--i={i} cx={400 + ((i * 83) % 460)} cy={300 + ((i * 47) % 76)} r="2.4" fill="#f5f0a0" />{/each}
    {/if}
    <path d="M0 402Q300 372 640 396T1200 384V421H0Z" style:fill={ground} />
  </svg>
  {#if !still}<Weather amount={0.5} />{/if}
</div>

<style>
  .scene, .stars, .clouds, .land { position: absolute; inset: 0; width: 100%; height: 100%; overflow: hidden; }
  .stars i { position: absolute; border-radius: 50%; background: #fff; }
  /* These move in small ticks, ten a second or fewer. Smooth ones redraw all the glass at the screen's full rate for a difference nobody can see. */
  .clouds svg { overflow: visible; }
  .orb { position: absolute; width: 17%; height: 17%; margin: -8.5%; border-radius: 50%; background: #fff6d9; box-shadow: 0 0 24px 8px #fff1c290; }
  .moon { width: 12%; height: 12%; margin: -6%; background: #eef2f7; box-shadow: 0 0 18px 5px #dfe9f740, inset -4px -2px 0 #cbd6e4; }
  .clouds svg { position: absolute; width: 42%; left: calc(6% + var(--i) * 30%); top: calc(7% + var(--i) * 9%); animation: drift calc(70s + var(--i) * 25s) steps(140) infinite alternate; }
  .heavy svg { width: 62%; }
  .still :global(*) { animation: none !important; }
  :global([data-phone]) .land :global(*) { animation: none; } /* one moving leaf redraws the whole drawing, every frame */
  @keyframes drift { to { translate: 24px; } }
  .sway { transform-origin: 0 0; animation: sway 7s steps(70) infinite alternate; }
  @keyframes sway { from { rotate: -0.7deg; } to { rotate: 0.9deg; } }
  .tail { transform-origin: 8px -2px; animation: tail 3.5s steps(20) infinite alternate; }
  @keyframes tail { 60% { rotate: 0deg; } to { rotate: 14deg; } }
  .balloon { animation: drift 60s steps(140) infinite alternate; }
  .fly { animation: fly calc(3s + var(--i) * 0.4s) steps(30) infinite alternate; }
  @keyframes fly { from { opacity: 0.1; } to { opacity: 1; translate: 14px -18px; } }
  .shooting { position: absolute; left: 62%; top: 12%; width: 90px; height: 2px; rotate: 155deg; background: linear-gradient(90deg, #fff, transparent); animation: shoot 14s linear infinite; }
  @keyframes shoot { 0%, 94% { opacity: 0; translate: 0; } 96% { opacity: 1; } 100% { opacity: 0; translate: -220px 100px; } }
</style>
