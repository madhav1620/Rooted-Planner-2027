// Real recordings (credits in the README). The notes and the glass are all in A minor, so sounds that overlap still agree.
export type Sound = 'wood' | 'glass' | 'drop' | 'bowl' | 'rain' | 'a3' | 'c4' | 'e4' | 'a4' | 'c5' | 'e5';

const TUNE: Sound[] = ['c4', 'e4', 'a4', 'c5', 'e5', 'c5', 'a4', 'e4'];
/** Each thing finished today plays the next note, so a good day turns into a melody. */
export const note = (done: number) => TUNE[done % TUNE.length];

// Kept on this device, so the phone can be silent while the laptop is not.
export const soundOn = () => localStorage.getItem('sound') !== 'off';
export const setSound = (on: boolean) => localStorage.setItem('sound', on ? 'on' : 'off');

/** What a press is made of. Another recording can be earned with levels (extras.ts). */
export const touch = () => (localStorage.getItem('touch') ?? 'wood') as Sound;
export const setTouch = (to: Sound) => localStorage.setItem('touch', to);

const ready = new Map<Sound, Promise<AudioBuffer>>();
export function load(name: Sound) {
  if (!ready.has(name)) ready.set(name, fetch(`/sounds/${name}.flac`).then((r) => r.arrayBuffer()).then((b) => new OfflineAudioContext(1, 1, 48000).decodeAudioData(b)));
  return ready.get(name)!;
}

// The recordings were made at different strengths. This evens them out.
const LEVEL: Record<Sound, number> = { wood: 1, glass: 1.3, drop: 0.5, bowl: 0.8, rain: 0.8, a3: 0.62, c4: 0.66, e4: 0.64, a4: 0.74, c5: 0.8, e5: 0.95 };

let ctx: AudioContext | undefined, out: AudioNode, heard = 0, rest = 0;
/** `rate` plays a recording higher or lower, and `loud` runs from 0 to 1. */
export async function play(name: Sound, wait = 0, rate = 1, loud = 1) {
  if (!soundOn()) return;
  heard = performance.now();
  if (name === 'wood') name = touch();
  if (!ctx) {
    ctx = new AudioContext();
    // Takes the hiss off the top, and keeps sounds that land together from crackling.
    const soft = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 6500, gain: -5 }), limit = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 6, attack: 0.002, release: 0.12 });
    soft.connect(limit).connect(ctx.destination);
    out = soft;
  }
  ctx.resume();
  clearTimeout(rest);
  rest = window.setTimeout(() => ctx!.suspend(), 12_000); // an idle audio stream drains a phone
  const source = new AudioBufferSourceNode(ctx, { buffer: await load(name), playbackRate: rate }), gain = new GainNode(ctx, { gain: loud * LEVEL[name] });
  source.connect(gain).connect(out);
  source.start(ctx.currentTime + wait);
}
const run = (names: Sound[], gap: number, wait = 0) => names.forEach((n, i) => play(n, wait + i * gap));
export const saved = () => run(['a3', 'e4'], 0.09);
export const cheer = () => run(['a3', 'c4', 'e4', 'a4', 'c5', 'e5'], 0.12, 0.25);

/** What each kind of press sounds like: the same few recordings, tuned up or down by whole steps of the scale. */
const TOUCH: [string, () => void][] = [
  ['.dock > button, .tabs > button, .puck', () => { play('wood', 0, 0.84, 0.9); play('e5', 0.03, 1, 0.16); }], // a new page
  ['[aria-label=Close], [aria-label^="Previous"]', () => play('wood', 0, 0.75, 0.8)],
  ['.choices button, .grounds button, .minimal button, .tints button, [aria-pressed]', () => { play('wood', 0, 1.26, 0.7); play('a4', 0.02, 2, 0.12); }], // picking one of several
  ['.btn.main, [type=submit]', () => { play('wood', 0, 1, 0.9); play('c4', 0.03, 1, 0.22); }],
  ['.btn.bad', () => { play('wood', 0, 0.67); play('a3', 0.03, 0.75, 0.3); }],
  ['summary, .icon, .round', () => play('wood', 0, 1.5, 0.6)],
  ['button', () => play('wood', 0, 1.12, 0.75)],
];
/** Every press that has no sound of its own gets one that fits it. */
export function startSound() {
  const warm = () => { for (const n of [touch(), 'drop', 'glass', ...TUNE, 'a3'] as Sound[]) load(n); };
  setTimeout(warm, 1200); // after the first page is up
  addEventListener('click', (e) => {
    const el = (e.target as Element).closest?.<HTMLElement>('button, summary, input[type=checkbox]');
    if (!el) return;
    const on = el instanceof HTMLInputElement ? el.checked : null;
    setTimeout(() => {
      if (performance.now() - heard < 60) return;
      if (on !== null) { play('wood', 0, on ? 1.12 : 0.84, 0.8); play(on ? 'e4' : 'c4', 0.05, on ? 1.5 : 1, 0.2); } // a switch goes up when it turns on
      else TOUCH.find(([which]) => el.matches(which))?.[1]();
    });
  });
}
