<script lang="ts">
  import { db } from './db.svelte';
  import { TREES } from './extras';
  import { LAND, grow, mix, sky } from './sky';
  import Weather from './Weather.svelte';

  let { level = db.level.n, still = false }: { level?: number; still?: boolean } = $props();
  const ground = 'var(--pop)';

  const snowy = $derived(level >= 30 && db.now.getDay() === 0);
  const season = $derived(snowy ? 'winter' : db.season);
  const s = $derived(sky(db.minute, db.sun.rise, db.sun.set, season));
  const night = $derived(s.dark > 0.45);
  const land = $derived.by(() => {
    const c = LAND[season], leaves = TREES[db.tree] ?? c.leaves;
    const dim = (x: string) => mix(x, '#101d30', s.dark);
    return { far: mix(dim(c.far), s.low, 0.35), mid: dim(c.mid), near: dim(c.near), leaves: leaves.map((x) => mix(x, '#101d30', s.dark * 0.8)), wood: mix('#6b4f3d', '#101a28', s.dark * 0.7), snow: dim('#f4f8fb') };
  });
  // A badge is 40 pixels wide. A few big leaves look the same there as four hundred small ones, and the page opens much sooner.
  const tree = $derived.by(() => {
    const t = grow(level, season === 'winter' && !db.tree);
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
  <div class="clouds" class:heavy={season === 'monsoon'} style:opacity={(season === 'monsoon' ? 0.85 : 0.6) * (1 - s.dark * 0.85)}>
    {#each [0, 1, 2] as i}
      <svg viewBox="0 0 200 70" style:--i={i}><path d="M28 62a24 24 0 0 1 2-47 34 34 0 0 1 62-6 27 27 0 0 1 44 14 20 20 0 0 1 32 16 12 12 0 0 1-2 23Z" fill="#fff" /></svg>
    {/each}
  </div>

  <svg class="land" viewBox="420 -60 480 480">
    {#if has(26) && night}
      <defs><linearGradient id="aurora" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f6bff" stop-opacity="0" /><stop offset=".45" stop-color="#7f8bff" stop-opacity=".45" /><stop offset=".85" stop-color="#4df0b0" stop-opacity=".75" /><stop offset="1" stop-color="#4df0b0" stop-opacity="0" /></linearGradient></defs>
      <g fill="url(#aurora)"><path d="M400 70C490 10 560 90 640 40S790 0 920 55V155C800 90 740 150 650 130S500 120 400 175Z" opacity=".8" /><path d="M400 10C540-45 640 30 720-10S850-50 920-20V60C830 30 780 80 700 66S560 40 400 100Z" opacity=".55" /></g>
    {/if}
    <path d="M0 290 130 205 235 262 372 150 500 252 610 190 742 268 880 168 1010 246 1105 200 1200 252V420H0Z" fill={land.far} />
    {#if season === 'winter'}<path d="M372 150 418 187 396 196 374 184 350 198 334 181ZM880 168 922 193 900 203 880 192 858 206 842 193Z" fill={land.snow} />{/if}
    {#if has(21)}
      <path d="M556 220C551 246 560 262 551 286S552 312 547 330L577 330C573 312 580 288 572 264S570 236 566 215Z" fill={mix('#eef8fd', '#6f8fb0', s.dark * 0.7)} /><path d="M561 230C558 252 567 268 561 318" stroke={mix('#a9d3e6', '#4a6a8c', s.dark * 0.7)} stroke-width="2.5" fill="none" stroke-linecap="round" />
    {/if}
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
    {#if has(17)}
      <g transform="translate(572 371)"><path d="M1-4V-44L25-12Z" fill={mix('#fff7e6', '#101a28', s.dark * 0.5)} /><path d="M-3-6V-36L-19-12Z" fill={mix('#e8745a', '#101a28', s.dark * 0.5)} /><path d="M-1-3V-46" stroke={land.wood} stroke-width="2.4" stroke-linecap="round" /><path d="M-24-6H26Q20 7 10 7H-10Q-20 7-24-6Z" fill={mix('#8a4f36', '#101a28', s.dark * 0.6)} /></g>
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
          {#if has(23)}
            <path d="M-7 0V-44M7 0V-44M-7-8H7M-7-18H7M-7-28H7M-7-38H7" stroke={mix('#c89a6a', '#101a28', s.dark * 0.6)} stroke-width="2.6" stroke-linecap="round" />
            <path d="M-27-44H27V-49H-27Z" fill={mix('#6b4634', '#101a28', s.dark * 0.6)} /><path d="M-20-49V-74H20V-49Z" fill={mix('#c08a5a', '#101a28', s.dark * 0.6)} /><path d="M-27-72 0-94 27-72Z" fill={mix('#a8483a', '#101a28', s.dark * 0.6)} />
            <rect x="-13" y="-68" width="10" height="10" rx="1.5" fill={night ? '#ffd27a' : '#d6eaf1'} /><path d="M3-49V-63a5 5 0 0 1 10 0V-49Z" fill={mix('#5b3a2a', '#101a28', s.dark * 0.6)} />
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
      {#if has(19)}
        {@const coat = mix('#c98d4e', '#101a28', s.dark * 0.45)}{@const ear = mix('#7d4f2a', '#101a28', s.dark * 0.45)}
        <g transform="translate(36 -2)" fill={coat}>
          <path class="tail" d="M9-4Q20-8 19-19" stroke={coat} stroke-width="4.4" stroke-linecap="round" fill="none" /><path d="M-11 0Q-13-20 1-20T12 0Z" /><path d="M-7 0Q-8-11-2-14 4-11 3 0Z" fill={mix('#fbf0df', '#101a28', s.dark * 0.45)} />
          <circle cx="-2" cy="-26" r="9.5" /><ellipse cx="-6" cy="-22.5" rx="5.6" ry="4.2" fill={mix('#fbf0df', '#101a28', s.dark * 0.45)} /><path d="M-9-34Q-17-31-14-20-9-22-7-30ZM5-34Q13-31 10-20 5-22 3-30Z" fill={ear} />
          <circle cx="-9" cy="-24" r="1.9" fill="#2b1b12" /><circle cx="-5.5" cy="-29" r="1.3" fill="#2b1b12" /><circle cx="1.5" cy="-29" r="1.3" fill="#2b1b12" />
        </g>
      {/if}
    </g>

    {#if has(2) && season !== 'winter' && !still}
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
  {#if !still}<Weather amount={0.5} {season} />{/if}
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
