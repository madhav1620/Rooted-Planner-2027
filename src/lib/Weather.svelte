<script lang="ts">
  import { db } from './db.svelte';
  import { TREES } from './extras';
  import { LAND } from './sky';

  let { amount = 1, season = db.season }: { amount?: number; season?: typeof db.season } = $props();
  let canvas: HTMLCanvasElement;
  let wake = () => {};
  $effect(() => {
    const kind = season, leaves = TREES[db.tree] ?? LAND[kind].leaves;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const g = canvas.getContext('2d')!;
    const many = Math.round({ winter: 46, spring: 18, summer: 0, monsoon: 90, autumn: 18 }[kind] * amount);
    if (!many) return;
    const colours = kind === 'winter' ? ['#ffffff'] : kind === 'monsoon' ? ['#dcebf2'] : leaves;
    const drops = Array.from({ length: many }, (_, i) => ({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.6, c: colours[i % colours.length], a: Math.random() * 6 }));
    let frame = 0, last = 0, shown = false;
    wake = () => { cancelAnimationFrame(frame); if (shown) frame = requestAnimationFrame(draw); };
    const seen = new IntersectionObserver(([e]) => { shown = e.isIntersecting; wake(); });
    function draw(t: number) {
      if (document.hasFocus() || !last) frame = requestAnimationFrame(draw); // hangs still while another window is in use
      if (t - last < 32 || document.querySelector('dialog[open], .roulette.open')) return; // 30 frames a second is plenty for weather, and it waits while something is open on top
      const step = Math.min(0.1, (t - last) / 1000);
      last = t;
      const [w, h] = [canvas.clientWidth, canvas.clientHeight];
      if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
      g.clearRect(0, 0, w, h);
      for (const d of drops) {
        d.y += step * d.z * { winter: 0.07, spring: 0.06, summer: 0, monsoon: 1.5, autumn: 0.08 }[kind];
        d.a += step;
        d.x += step * (kind === 'monsoon' ? -0.08 : Math.sin(d.a) * 0.02 + 0.008);
        if (d.y > 1) [d.y, d.x] = [-0.03, Math.random() * 1.1];
        d.x = d.x < -0.05 ? 1.05 : d.x > 1.08 ? -0.03 : d.x;
        g.globalAlpha = kind === 'monsoon' ? 0.28 * d.z : 0.85 * d.z;
        g.fillStyle = g.strokeStyle = d.c;
        g.beginPath();
        if (kind === 'monsoon') { g.moveTo(d.x * w, d.y * h); g.lineTo(d.x * w - 2, d.y * h + 13 * d.z); g.stroke(); }
        else if (kind === 'winter') { g.arc(d.x * w, d.y * h, 2.2 * d.z, 0, 7); g.fill(); }
        else { g.ellipse(d.x * w, d.y * h, 4.5 * d.z, 2.4 * d.z, d.a, 0, 7); g.fill(); }
      }
    }
    seen.observe(canvas);
    return () => { wake = () => {}; cancelAnimationFrame(frame); seen.disconnect(); g.clearRect(0, 0, canvas.width, canvas.height); };
  });
</script>

<svelte:window onfocus={() => wake()} />
<canvas bind:this={canvas}></canvas>

<style>canvas { position: absolute; inset: 0; width: 100%; height: 100%; }</style>
