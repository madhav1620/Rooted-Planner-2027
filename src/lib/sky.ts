import type { Season } from './logic';

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) =>
  '#' + rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * t).toString(16).padStart(2, '0')).join('');

/** Sky colours from top to bottom, then how dark the land is. */
type Stop = [minute: number, top: string, mid: string, low: string, dark: number];

export function sky(minute: number, rise: number, set: number, season: Season) {
  const night = ['#0e1a2f', '#1c2f4c', '#34506b', 0.76] as const;
  const stops: Stop[] = [
    [0, ...night], [rise - 80, ...night],
    [rise - 20, '#2b3b60', '#7d6f95', '#e2a79a', 0.5],
    [rise + 25, '#7fa8cf', '#f2c6a8', '#fbe0b8', 0.12],
    [rise + 110, '#86bfe3', '#b9dcec', '#e8f3ee', 0],
    [(rise + set) / 2, '#6fb3df', '#a6d4ea', '#dcf0f0', 0],
    [set - 110, '#7fb4db', '#c3dbe0', '#f3e6c8', 0],
    [set - 25, '#7ba7cf', '#f0c79b', '#f8d69b', 0.08],
    [set + 12, '#51619a', '#d98b86', '#f3b27c', 0.32],
    [set + 45, '#23325a', '#5c5a86', '#b27f86', 0.58],
    [set + 90, ...night], [1440, ...night],
  ];
  const i = Math.max(0, stops.findLastIndex((s) => s[0] <= minute));
  const [a, b] = [stops[i], stops[i + 1] ?? stops[i]];
  const t = b[0] === a[0] ? 0 : (minute - a[0]) / (b[0] - a[0]);
  const dark = a[4] + (b[4] - a[4]) * t;
  // Rain clouds in the monsoon, thin haze in winter, both fading at night.
  const [veil, much] = season === 'monsoon' ? ['#93a8b0', 0.45] : season === 'winter' ? ['#dfe8ee', 0.2] : ['#ffffff', 0];
  const shade = (x: string, y: string) => mix(mix(x, y, t), veil, much * (1 - dark));
  return { top: shade(a[1], b[1]), mid: shade(a[2], b[2]), low: shade(a[3], b[3]), dark };
}

export const LAND: Record<Season, { far: string; mid: string; near: string; leaves: string[] }> = {
  winter: { far: '#b4c6da', mid: '#9db7c8', near: '#c9dae5', leaves: ['#7f9da3', '#a9c0c6', '#e4edf2'] },
  spring: { far: '#a9c9c4', mid: '#8cbd9a', near: '#6caa78', leaves: ['#f2b3c5', '#f8d5de', '#8dc283'] },
  summer: { far: '#9cc3c8', mid: '#74b08f', near: '#4f966a', leaves: ['#3f8f57', '#5fae6c', '#89c777'] },
  monsoon: { far: '#8fb0b0', mid: '#4f917a', near: '#2f765a', leaves: ['#1f6f4c', '#378a5e', '#5ca874'] },
  autumn: { far: '#cbb9b4', mid: '#c49468', near: '#a96f42', leaves: ['#c9592c', '#e08a35', '#efb549'] },
};

/** Repeatable randomness, so the tree looks the same every time you see it. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export type Tree = { branches: { d: string; w: number }[]; leaves: { x: number; y: number; r: number; c: number }[]; top: number };

/** Grows a tree from its base at 0,0. Taller and fuller with each level, up to 12. */
export function grow(level: number, bare: boolean): Tree {
  const l = Math.min(12, level);
  const size = [0, 10, 24, 44, 64, 86, 106, 124, 140, 154, 166, 176, 184][l];
  const depth = Math.min(6, Math.max(1, l - 1));
  const rnd = seeded(27);
  const tree: Tree = { branches: [], leaves: [], top: size };
  const branch = (x: number, y: number, angle: number, len: number, w: number, left: number) => {
    const bend = (rnd() - 0.5) * 0.3;
    const x2 = x + Math.sin(angle) * len, y2 = y - Math.cos(angle) * len;
    const cx = x + Math.sin(angle + bend) * len * 0.55, cy = y - Math.cos(angle + bend) * len * 0.55;
    tree.branches.push({ d: `M${x.toFixed(1)} ${y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`, w });
    if (left <= Math.min(3, depth - 1) && (!bare || rnd() < 0.3))
      tree.leaves.push({ x: x2 + (rnd() - 0.5) * 8, y: y2 + (rnd() - 0.5) * 8, r: (bare ? 3 : 6) + rnd() * (bare ? 3 : 4 + l * 0.75), c: Math.floor(rnd() * 3) });
    if (left <= 0) return;
    for (const side of left > depth - 2 || (rnd() < 0.35 && left > 1) ? [-1, 0, 1] : [-1, 1])
      branch(x2, y2, angle + side * (0.36 + rnd() * 0.26), len * (0.7 + rnd() * 0.12), w * 0.66, left - 1);
  };
  if (l > 2) branch(0, 0, 0.03, size * 0.33, 2.5 + l * 0.95, depth);
  return tree;
}
