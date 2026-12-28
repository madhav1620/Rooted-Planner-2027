<script lang="ts">
  import { GlassWater, Minus } from '@lucide/svelte';
  import { puff } from './celebrate';
  import { db } from './db.svelte';
  import * as L from './logic';

  const ml = $derived(L.drunk(db.data, db.today)), goal = $derived(db.profile.waterGoal);
  function pour(e: MouseEvent & { currentTarget: Element }) {
    if (ml < goal && ml + 250 >= goal) puff(e.currentTarget);
    db.addWater(250, db.today);
  }
  function undo() {
    const last = db.data.water.filter((w) => w.date === db.today).sort((a, b) => a.time.localeCompare(b.time)).at(-1);
    if (last) db.remove('water', last, `${last.ml} ml of water`);
  }
</script>

<!-- The card is the glass: it fills as you drink. -->
<div class="tank" aria-hidden="true"><div class="water" style:translate="0 {100 - Math.min(1, ml / goal) * 88 - (ml ? 6 : 0)}%">{#each [0, 1] as i}<svg viewBox="0 0 400 20" preserveAspectRatio="none" class:back={i}><path d="M0 10Q50 0 100 10T200 10T300 10T400 10V20H0Z" /></svg>{/each}</div></div>
<div class="body">
  <h3 class="row"><GlassWater size={18} />Water</h3>
  <p><span class="big">{+(ml / 1000).toFixed(2)}</span> <span class="soft">of {goal / 1000} L</span></p>
  <div class="row" style:gap="8px"><button class="btn main grow" aria-label="Add 250 ml of water" onclick={pour}>+250 ml</button><button class="btn round" aria-label="Take back the last glass" disabled={!ml} onclick={undo}><Minus size={18} /></button></div>
</div>

<style>
  .tank { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; }
  .water { position: absolute; inset: 0; background: linear-gradient(color-mix(in oklab, var(--water) 50%, transparent), color-mix(in oklab, var(--water) 72%, transparent)); transition: translate 1.3s var(--spring); }
  svg { position: absolute; bottom: calc(100% - 1px); left: 0; width: 200%; height: 11px; fill: color-mix(in oklab, var(--water) 50%, transparent); animation: wave 5s linear infinite; } .back { opacity: 0.5; height: 15px; animation: wave 8s linear infinite reverse; }
  .water svg { animation-iteration-count: 2; } /* then it settles: anything that moves makes the glass redraw, at the screen's full rate */
  @keyframes wave { to { transform: translateX(-50%); } }
  .body { position: relative; height: 100%; display: grid; gap: 10px; align-content: space-between; } h3 { gap: 7px; } .btn.grow { padding-inline: 10px; white-space: nowrap; gap: 5px; }
</style>
