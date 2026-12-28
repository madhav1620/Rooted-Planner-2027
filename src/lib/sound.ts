// Real recordings (credits in the README). The notes and the glass are all in A minor, so sounds that overlap still agree.
export type Sound = 'wood' | 'glass' | 'drop' | 'bowl' | 'rain' | 'a3' | 'c4' | 'e4' | 'a4' | 'c5' | 'e5';

const TUNE: Sound[] = ['c4', 'e4', 'a4', 'c5', 'e5', 'c5', 'a4', 'e4'];
/** Each thing finished today plays the next note, so a good day turns into a melody. */
export const note = (done: number) => TUNE[done % TUNE.length];

// Kept on this device, so the phone can be silent while the laptop is not.
export const soundOn = () => localStorage.getItem('sound') !== 'off';
export const setSound = (on: boolean) => localStorage.setItem('sound', on ? 'on' : 'off');

const ready = new Map<Sound, Promise<AudioBuffer>>();
export function load(name: Sound) {
  if (!ready.has(name)) ready.set(name, fetch(`/sounds/${name}.ogg`).then((r) => r.arrayBuffer()).then((b) => new OfflineAudioContext(1, 1, 48000).decodeAudioData(b)));
  return ready.get(name)!;
}

let ctx: AudioContext | undefined, heard = 0, rest = 0;
export async function play(name: Sound, wait = 0, rate = 1) {
  if (!soundOn()) return;
  heard = performance.now();
  ctx ??= new AudioContext();
  ctx.resume();
  clearTimeout(rest);
  rest = window.setTimeout(() => ctx!.suspend(), 12_000); // an idle audio stream drains a phone
  const source = new AudioBufferSourceNode(ctx, { buffer: await load(name), playbackRate: rate });
  source.connect(ctx.destination);
  source.start(ctx.currentTime + wait);
}
const run = (names: Sound[], gap: number, wait = 0) => names.forEach((n, i) => play(n, wait + i * gap));
export const saved = () => run(['a3', 'e4'], 0.09);
export const cheer = () => run(['a3', 'c4', 'e4', 'a4', 'c5', 'e5'], 0.12, 0.25);

/** Every other button gets a soft wooden tap. */
export function startSound() {
  for (const n of ['wood', 'glass', 'drop', ...TUNE, 'a3'] as Sound[]) load(n);
  addEventListener('click', (e) => {
    if ((e.target as Element).closest?.('button, summary, input[type=checkbox]')) setTimeout(() => { if (performance.now() - heard > 60) play('wood'); });
  });
}
