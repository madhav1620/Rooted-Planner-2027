<script lang="ts">
  import { db } from './db.svelte';
  import { frost } from './glass';
  import { lookAt } from './panes';
  import { sky } from './sky';
  import Weather from './Weather.svelte';

  const look = $derived(db.profile.backdrop);
  // The photo is taken once, so the hour is painted over it: gold near sunset, blue at night.
  const s = $derived(sky(db.minute - (db.minute % 5), db.sun.rise, db.sun.set, db.season));
  let photo = $state.raw<HTMLImageElement>();
  let flat = $state<HTMLCanvasElement>();
  $effect(() => {
    const src = db.scene.src;
    if (!db.scenic) return;
    const img = new Image();
    img.src = src;
    img.decode().then(() => { if (src === db.scene.src) { photo = img; if (db.status.mobile) frost(img); } }, () => {}); // decoded aside, so nothing waits for it
  });
  /** The photo, the hour and the veil are painted into one picture, so there is nothing to mix while things move. */
  $effect(() => {
    if (!flat || !photo) return;
    const g = flat.getContext('2d', { alpha: look === 'blend' })!, k = Math.min(2, devicePixelRatio);
    const w = (flat.width = screen.width * k), h = (flat.height = screen.height * k), z = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
    const wash = (stops: [number, string][], mode: GlobalCompositeOperation = 'source-over', alpha = 1) => {
      const c = g.createLinearGradient(0, 0, 0, h);
      for (const [at, colour] of stops) c.addColorStop(at, colour);
      [g.globalCompositeOperation, g.globalAlpha, g.fillStyle] = [mode, alpha, c];
      g.fillRect(0, 0, w, h);
    };
    g.drawImage(photo, (w - photo.naturalWidth * z) / 2, (h - photo.naturalHeight * z) / 2, photo.naturalWidth * z, photo.naturalHeight * z);
    wash([[0, s.top], [0.6, s.mid], [1, s.low]], 'soft-light', 0.45);
    if (db.dark) { const n = `rgba(6, 16, 30, ${0.08 + s.dark * 0.32})`; wash([[0, n], [1, n]]); wash([[0, '#04121a80'], [0.4, '#04121a52'], [1, '#04121a52']]); }
    else wash([[0, '#04121a66'], [0.34, '#04121a1f'], [0.6, '#04121a00'], [1, '#04121a00']]);
    if (look === 'blend') wash([[0, '#000'], [0.3, '#000'], [0.92, '#0000'], [1, '#0000']], 'destination-in');
    lookAt(flat);
  });
</script>

{#if db.scenic}
  <div class="scene" aria-hidden="true">{#key look}<canvas bind:this={flat} class:on={photo}></canvas>{/key}{#if !db.status.mobile}<Weather amount={1.4} />{/if}</div>
{/if}

<style>
  .scene { position: fixed; inset: 0; z-index: -1; overflow: hidden; background: var(--bg); }
  .scene > canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity 0.6s; } .scene > .on { opacity: 1; }
</style>
