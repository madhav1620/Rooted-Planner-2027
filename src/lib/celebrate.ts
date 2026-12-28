import confetti from 'canvas-confetti';
import { db } from './db.svelte';
import { LAND } from './sky';

// Without a worker, because the app's security policy only runs its own files.
const fire = confetti.create(undefined, { resize: true, useWorker: false, disableForReducedMotion: true });
const leaf = confetti.shapeFromPath('M0 10C0 4 5 0 12 0 12 7 7 11 0 10Z');
const colors = () => (db.season === 'winter' ? ['#8fbdea', '#dcebf7', '#f3c969'] : [...LAND[db.season].leaves, '#f3c969']);

/** The same few leaves for a phone. Each is a small picture the graphics chip moves alone, where confetti repaints the whole screen for every frame. */
function leaves(r: DOMRect) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 9; i++) {
    const el = document.createElement('i'), a = (i / 9) * Math.PI * 2, far = 36 + Math.random() * 34, turn = Math.random() * 360;
    el.style.cssText = `position:fixed;z-index:90;pointer-events:none;left:${r.left + r.width / 2 - 6}px;top:${r.top + r.height / 2 - 5}px;width:12px;height:9px;border-radius:0 100% 0 100%;background:${colors()[i % colors().length]}`;
    (document.querySelector('dialog[open]') ?? document.body).append(el); // an open sheet covers everything outside it
    const [x, y] = [Math.cos(a) * far, Math.sin(a) * far];
    el.animate([{ transform: `rotate(${turn}deg) scale(0.3)`, opacity: 1 }, { transform: `translate(${x}px, ${y}px) rotate(${turn + 140}deg)`, opacity: 1, offset: 0.45 }, { transform: `translate(${x * 1.15}px, ${y + 46}px) rotate(${turn + 260}deg)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(0.15, 0.8, 0.4, 1)' }).onfinish = () => el.remove();
  }
}

/** A few leaves from the thing you just ticked. */
export function puff(from: Element) {
  const r = from.getBoundingClientRect();
  if (db.status.mobile) return leaves(r);
  fire({ particleCount: 14, spread: 70, startVelocity: 16, gravity: 0.7, ticks: 70, scalar: 0.9, shapes: [leaf], colors: colors(), origin: { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight } });
}

export function shower() {
  for (const [x, angle] of [[0, 60], [1, 120]]) fire({ particleCount: 70, angle, spread: 65, startVelocity: 48, gravity: 0.8, ticks: 260, scalar: 1.3, shapes: [leaf, 'circle'], colors: colors(), origin: { x, y: 0.65 } });
  // A popover is the only thing that can sit above an open dialog.
  const canvas = document.querySelector<HTMLElement>('body > canvas');
  if (!canvas) return; // reduced motion
  canvas.popover = 'manual';
  canvas.hidePopover();
  canvas.showPopover();
}
