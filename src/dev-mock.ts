// Development only: lets the interface run in a browser. `?now=2027-07-15T17:00`, `?empty`, `?mobile`, `?music`, `?ask`.
import { mockIPC } from '@tauri-apps/api/mocks';
import * as L from './lib/logic';

const q = new URLSearchParams(location.search);
if (q.has('now')) {
  const Real = Date, shift = +new Real(q.get('now')!) - Real.now();
  window.Date = class extends Real {
    constructor(...a: any[]) { a.length ? super(...(a as [number])) : super(Real.now() + shift); }
    static now() { return Real.now() + shift; }
  } as DateConstructor;
}
type Rec = { id: string; kind: string; data: any; deleted: boolean; updated: number };
const recs = new Map<string, Rec>();
const add = (kind: string, data: any, id = `${kind}:${recs.size}`) => recs.set(id, { id, kind, data, deleted: false, updated: 1 });
const today = L.iso(new Date());
if (!q.has('empty')) {
  const all = [0, 1, 2, 3, 4, 5, 6];
  add('profile', { ...L.newProfile, name: 'Sam', height: 175, birthYear: 2003, sex: 'm', waterGoal: 2500, kcalGoal: 2300, toured: true }, 'profile');
  ([['Work out', 'workout', '18:00'], ['Eat a proper meal', 'food', '13:00'], ['Talk to someone', 'social', '19:30']] as const).forEach(([title, kind, time], i) => add('habit', { title, kind, days: all, time }, `habit:${i}`));
  for (const [level, title] of [[5, 'Dinner out'], [7, 'A new book'], [12, 'New shoes']] as const) add('treat', { level, title, usedOn: level === 5 ? today : null });
  add('goal', { title: 'Read 24 books', target: 24, unit: 'books', due: '2027-12-31', progress: 7, created: '2027-01-01' });
  for (let i = +(q.get('days') ?? 40); i >= 0; i--) {
    const date = L.addDays(today, -i), r = (n: number) => ((i * 7919 + n * 104729) % 100) / 100;
    for (let w = 0; w < (i ? 6 + Math.floor(r(1) * 5) : 4); w++) add('water', { ml: 250, goal: 2500, date, time: `${10 + w}:00`.padStart(5, '0') });
    add('food', { name: 'Vegetable poha', kcal: 290, protein: 7, meal: 'breakfast', date, time: '08:30' });
    if (i || new Date().getHours() > 13) add('food', { name: 'Rajma chawal', kcal: 480 + Math.floor(r(2) * 500), protein: 18, meal: 'lunch', date, time: '13:10' });
    if (i) add('food', { name: 'Paneer tikka wrap', kcal: 460 + Math.floor(r(3) * 500), protein: 24, meal: 'dinner', date, time: '20:10' });
    add('vital', { date, sleepMin: 380 + Math.floor(r(4) * 130), bed: '23:10', wake: '06:40', deepMin: 70 + Math.floor(r(15) * 30), remMin: 85 + Math.floor(r(16) * 30), lightMin: 210, awakeMin: 14, hr: 68 + Math.floor(r(5) * 12), hrRest: 58, glucose: 88 + Math.floor(r(6) * 18), steps: 4000 + Math.floor(r(7) * 7000) }, `vital:${date}:watch`);
    if (i % 7 === 0) add('body', { date, weight: 74 - (40 - i) * 0.05 });
    if (i && r(8) > 0.35) { add('check', { habit: 'habit:0', date, kind: 'workout' }); add('workout', { type: 'Gym', minutes: 30 + Math.floor(r(9) * 40), date }); }
    if (i && r(10) > 0.3) add('journal', { date, time: '22:30', text: 'A steady day. Finished the lab report and called home.', mood: 1 + Math.floor(r(11) * 5), prompt: 'What made you smile today?' });
    if (i && r(12) > 0.4) add('focus', { date, minutes: 25 + 25 * Math.floor(r(13) * 4), label: '' });
    if (i) add('task', { title: 'Something finished', date, time: null, done: r(14) > 0.2, doneOn: r(14) > 0.2 ? date : null });
  }
  for (const r of recs.values()) if (r.kind === 'task') r.data = { ...r.data, done: true, doneOn: r.data.date };
  add('task', { title: 'Submit the physics assignment', date: today, time: '17:00', done: false });
  add('task', { title: 'Call Dad', date: today, time: null, done: true, doneOn: today });
  add('task', { title: 'Buy running shoes', date: L.addDays(today, -1), time: null, done: false });
}
const status = { mobile: q.has('mobile'), dataDir: 'C:\\Users\\sam\\Rooted', exe: 'C:\\Users\\sam\\AppData\\Local\\Rooted\\rooted.exe', syncOn: false, pairing: '', mcpOn: false, keepRunning: true, paired: null, autostart: false, ai: { provider: '', model: '', hasKey: false } };
let song = true;
mockIPC((cmd, a: any) => {
  if (cmd === 'load') return [...recs.values()];
  if (cmd === 'status') return { ...status };
  if (cmd === 'put') return a.recs.map((r: Rec) => { recs.set(r.id, r); return r; });
  if (cmd === 'set_sync') { status.syncOn = a.on; status.pairing = a.on ? 'rooted:1:SAMPLEsampleSAMPLEsampleSAMPLEsampleSAMPLE12:192.168.1.20' : ''; }
  if (cmd === 'set_mcp') status.mcpOn = a.on;
  if (cmd === 'set_ai') status.ai = { provider: a.provider, model: a.model, hasKey: !!a.key };
  if (cmd === 'list_models') return ['qwen3:8b', 'llama3.1:8b'];
  if (cmd === 'music') return { allowed: !q.has('ask'), track: q.has('music') ? { title: 'Monsoon Evening', artist: 'Sample Artist', app: 'Spotify', playing: song, at: 74, length: 231, art: null } : null };
  if (cmd === 'music_do' && a.what === 'toggle') song = !song;
  if (cmd === 'chat') return new Promise((ok) => setTimeout(() => ok({ text: 'Done. That is about 410 kcal, so you have room for a proper dinner.', did: ['log_food'] }), 900));
}, { shouldMockEvents: true });
