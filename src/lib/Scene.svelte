<script lang="ts">
  import { fade } from 'svelte/transition';
  import { db } from './db.svelte';
  import { frost } from './glass';
  import { sky } from './sky';
  import Weather from './Weather.svelte';

  const look = $derived(db.profile.backdrop);
  // The photo is taken once, so the hour is painted over it: gold near sunset, blue at night.
  const s = $derived(sky(db.minute, db.sun.rise, db.sun.set, db.season));
  let x = $state(0), y = $state(0);

  let photo = $state.raw<HTMLImageElement>();
  let flat = $state<HTMLCanvasElement>();
  $effect(() => {
    const src = db.scene.src;
    if (!db.status.mobile || look === 'colour') return;
    const img = new Image();
    img.onload = () => { if (src === db.scene.src) { photo = img; frost(img); } };
    img.src = src;
  });
  /** A phone gets the photo, the hour and the veil painted into one picture, so it has nothing to mix while things move. */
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
  });
</script>

<svelte:window onpointermove={(e) => { if (e.pointerType === 'mouse') [x, y] = [e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5]; }} />
{#if look !== 'colour' && db.status.mobile}
  <div class="scene" aria-hidden="true">{#key look}<canvas bind:this={flat} class:on={photo}></canvas>{/key}</div>
{:else if look !== 'colour'}
  <div class="scene {look}" aria-hidden="true">
    {#key db.scene.src}<img src={db.scene.src} alt="" style:translate="{x * -18}px {y * -12}px" transition:fade={{ duration: 1200 }} />{/key}
    <div class="hour" style:background="linear-gradient({s.top}, {s.mid} 60%, {s.low})"></div>
    <div class="veil" style:--night={s.dark}></div>
    <Weather amount={1.4} />
  </div>
{/if}

<style>
  .scene { position: fixed; inset: 0; z-index: -1; overflow: hidden; background: var(--bg); }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity 0.8s; } .on { opacity: 1; }
  .blend { mask: linear-gradient(#000 30%, #0000 92%); }
  img { position: absolute; inset: -14px; width: calc(100% + 28px); height: calc(100% + 28px); object-fit: cover; transition: translate 0.9s cubic-bezier(0.2, 0.7, 0.2, 1); }
  .hour, .veil { position: absolute; inset: 0; }
  .hour { mix-blend-mode: soft-light; opacity: 0.45; }
  .veil { background: linear-gradient(#04121a66, #04121a1f 34%, #04121a00 60%); }
  :global([data-theme='dark']) .veil { background: linear-gradient(#04121a80, #04121a52 40%), rgb(6 16 30 / calc(0.08 + var(--night) * 0.32)); }
</style>
