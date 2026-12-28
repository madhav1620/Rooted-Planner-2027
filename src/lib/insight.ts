// Reads the planner's own records and says how it is going, and what went with it.
import * as L from './logic';
import type { Data, Profile } from './logic';

export type Key = 'tasks' | 'habits' | 'water' | 'food' | 'sleep' | 'journal' | 'focus' | 'workout' | 'weight' | 'hr' | 'glucose' | 'goals';
/** One line of a tooltip. `up` marks it as helping (true), hurting (false) or neither. */
export type Reason = { key: Key; text: string; up?: boolean };
export type Part = { key: Key; name: string; value: number; text: string; missed?: string };

export const NAME: Record<Key, string> = { tasks: 'To-dos', habits: 'Habits', water: 'Water', food: 'Food', sleep: 'Sleep', journal: 'Journal', focus: 'Focus', workout: 'Workouts', weight: 'Weight', hr: 'Heart rate', glucose: 'Blood sugar', goals: 'Goals' };

type Day = { tasks: L.Task[]; checks: Set<string>; food: L.Food[]; water: L.Water[]; journal: L.Journal[]; focus: L.Focus[]; workout: L.Workout[]; vital: L.Vital[] };
export type Index = { days: Map<string, Day>; start: string; data: Data };

const EMPTY: Day = { tasks: [], checks: new Set(), food: [], water: [], journal: [], focus: [], workout: [], vital: [] };
const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
const mean = (x: number[]) => (x.length ? sum(x) / x.length : 0);
const litres = (ml: number) => `${+(ml / 1000).toFixed(2)} L`;
const kcal = (n: number) => `${Math.round(n).toLocaleString('en-GB')} kcal`;

/** Sorts every record into its day once, so a year of charts does not search everything 365 times. */
export function index(data: Data): Index {
  const days = new Map<string, Day>();
  const at = (date: string) => {
    let d = days.get(date);
    if (!d) days.set(date, (d = { tasks: [], checks: new Set(), food: [], water: [], journal: [], focus: [], workout: [], vital: [] }));
    return d;
  };
  for (const t of data.task) { at(t.date).tasks.push(t); if (t.doneOn && t.doneOn !== t.date) at(t.doneOn).tasks.push(t); }
  for (const c of data.check) at(c.date).checks.add(c.habit);
  for (const k of ['food', 'water', 'journal', 'focus', 'workout', 'vital'] as const) for (const r of data[k]) (at(r.date)[k] as unknown[]).push(r);
  const first = [...data.check, ...data.food, ...data.water, ...data.journal, ...data.focus, ...data.workout, ...data.task.filter((t) => t.done)].map((r) => r.date);
  return { days, start: first.reduce((a, b) => (b < a ? b : a), '9999'), data };
}
const on = (ix: Index, date: string) => ix.days.get(date) ?? EMPTY;

/** Everything that counted that day, each from 0 to 1. Things with nothing to measure are left out, not scored as zero. */
export function parts(ix: Index, p: Profile, date: string): Part[] {
  const d = on(ix, date), out: Part[] = [];
  const add = (key: Key, value: number, text: string, missed?: string) => out.push({ key, name: NAME[key], value: Math.max(0, Math.min(1, value)), text, missed });
  if (d.tasks.length) { const n = d.tasks.filter((t) => t.done).length; add('tasks', n / d.tasks.length, `${n} of ${d.tasks.length} to-dos done`); }
  const due = L.dueHabits(ix.data, date);
  if (due.length) {
    const missed = due.filter((h) => !d.checks.has(h.id));
    add('habits', 1 - missed.length / due.length, missed.length ? `${due.length - missed.length} of ${due.length} habits done` : 'Every habit done', missed.length ? `Missed: ${missed.map((h) => h.title).join(', ')}` : undefined);
  }
  const ml = sum(d.water.map((w) => w.ml)), goal = Math.max(0, ...d.water.map((w) => w.goal)) || p.waterGoal;
  add('water', ml / goal, `${litres(ml)} of ${litres(goal)}`);
  add('journal', +!!d.journal.length, d.journal.length ? 'Journal written' : 'No journal entry');
  const slept = Math.max(0, ...d.vital.map((v) => v.sleepMin ?? 0));
  if (slept) add('sleep', slept / (p.sleepHours * 60), `Slept ${L.span(slept)}`);
  const ate = sum(d.food.map((f) => f.kcal));
  if (ate && p.kcalGoal) add('food', 1 - Math.max(0, Math.abs(ate - p.kcalGoal) / p.kcalGoal - 0.1) * 2, `${kcal(ate)} of ${kcal(p.kcalGoal)}`);
  return out;
}

/** 0 to 1, or null for days before the first entry. */
export function score(ix: Index, p: Profile, date: string): number | null {
  return date < ix.start ? null : mean(parts(ix, p, date).map((x) => x.value));
}

const before = (date: string, n: number) => Array.from({ length: n }, (_, i) => L.addDays(date, i - n));
const valueOf = (ix: Index, p: Profile, date: string, key: Key) => (date < ix.start ? undefined : parts(ix, p, date).find((x) => x.key === key)?.value);

/** What moved a day's score away from this person's own last two weeks. */
export function whyDay(ix: Index, p: Profile, date: string): Reason[] {
  if (date < ix.start) return [];
  const now = parts(ix, p, date), past = before(date, 14).filter((d) => d >= ix.start).map((d) => parts(ix, p, d));
  const moved = now.map((x) => {
    const usual = past.map((d) => d.find((y) => y.key === x.key)?.value).filter((v): v is number => v !== undefined);
    return { ...x, by: usual.length >= 3 ? x.value - mean(usual) : x.value - 0.5 };
  });
  return moved.filter((x) => Math.abs(x.by) >= 0.1).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).slice(0, 4).map((x) => ({ key: x.key, text: (x.by < 0 && x.missed) || x.text, up: x.by > 0 }));
}

export type Trend = { ready: boolean; need: number; now: number; before: number; delta: number; word: 'up' | 'down' | 'steady'; parts: { key: Key; name: string; now: number; before: number; delta: number }[] };

/** The last `n` finished days against the `n` before. Today is left out, because an unfinished day always looks bad. */
export function trend(ix: Index, p: Profile, today: string, n = 7): Trend {
  const a = before(today, n), b = before(L.addDays(today, -n), n);
  const of = (days: string[]) => days.map((d) => score(ix, p, d)).filter((v): v is number => v !== null);
  const [x, y] = [of(a), of(b)];
  const least = Math.min(3, n);
  const ready = y.length >= least;
  const now = Math.round(mean(x) * 100), was = Math.round(mean(y) * 100), delta = ready ? now - was : 0;
  const part = (key: Key, days: string[]) => days.map((d) => valueOf(ix, p, d, key)).filter((v): v is number => v !== undefined);
  const list = (['tasks', 'habits', 'water', 'food', 'sleep', 'journal'] as const).flatMap((key) => {
    const [s, t] = [part(key, a), part(key, b)];
    if (!s.length || !t.length) return [];
    const [u, v] = [Math.round(mean(s) * 100), Math.round(mean(t) * 100)];
    return [{ key, name: NAME[key], now: u, before: v, delta: u - v }];
  });
  return { ready, need: ready ? 0 : n + least - x.length - y.length, now, before: was, delta, word: delta >= 3 ? 'up' : delta <= -3 ? 'down' : 'steady', parts: list.sort((q, r) => Math.abs(r.delta) - Math.abs(q.delta)) };
}

export type Pattern = { key: Key; when: string; withIt: number; without: number; days: number };

/** Days with something against days without it. The thing itself is left out of the score, or it would always win. */
export function patterns(ix: Index, p: Profile, today: string): Pattern[] {
  const days = before(today, 60).filter((d) => d >= ix.start);
  const tests: [Key, string, (d: Day) => boolean | null][] = [
    ['sleep', `${+(p.sleepHours - 0.5).toFixed(1)}h+ sleep`, (d) => { const s = Math.max(0, ...d.vital.map((v) => v.sleepMin ?? 0)); return s ? s >= p.sleepHours * 60 - 30 : null; }],
    ['workout', 'a workout', (d) => d.workout.length > 0],
    ['water', 'enough water', (d) => sum(d.water.map((w) => w.ml)) >= p.waterGoal],
    ['focus', '30+ min focus', (d) => sum(d.focus.map((f) => f.minutes)) >= 30],
  ];
  return tests.flatMap(([key, when, test]) => {
    const own = key === 'workout' ? 'habits' : key;
    const yes: number[] = [], no: number[] = [];
    for (const d of days) {
      const t = test(on(ix, d));
      if (t !== null) (t ? yes : no).push(mean(parts(ix, p, d).filter((x) => x.key !== own).map((x) => x.value)) * 100);
    }
    if (yes.length < 5 || no.length < 5) return [];
    const [withIt, without] = [Math.round(mean(yes)), Math.round(mean(no))];
    return Math.abs(withIt - without) >= 4 ? [{ key, when, withIt, without, days: yes.length + no.length }] : [];
  }).sort((a, b) => Math.abs(b.withIt - b.without) - Math.abs(a.withIt - a.without));
}

const clockGap = (a: string, b: string) => { const m = L.mins(a) - L.mins(b); return ((m + 2160) % 1440) - 720; }; // across midnight
const usually = (ix: Index, date: string, f: (d: Day) => number | undefined) => mean(before(date, 14).map((d) => f(on(ix, d))).filter((v): v is number => !!v));
const gap = (n: number, unit: string, than = 'usual') => `${Math.abs(Math.round(n)).toLocaleString('en-GB')} ${unit} ${n > 0 ? 'above' : 'below'} ${than}`;

/** What was going on behind one point of a chart. */
export function whyPoint(ix: Index, p: Profile, key: Key, date: string): Reason[] {
  const d = on(ix, date), out: Reason[] = [];
  const slept = d.vital.find((v) => v.sleepMin);
  if (key === 'food') {
    const all = sum(d.food.map((f) => f.kcal));
    if (all && p.kcalGoal) out.push({ key, text: Math.abs(all - p.kcalGoal) < p.kcalGoal * 0.05 ? 'Right on target' : gap(all - p.kcalGoal, 'kcal', 'target') });
    for (const f of [...d.food].sort((a, b) => b.kcal - a.kcal).slice(0, 2)) out.push({ key, text: `${f.name}, ${kcal(f.kcal)}` });
    if (all && d.workout.length) out.push({ key: 'workout', text: `${d.workout[0].type} that day` });
  } else if (key === 'water') {
    const ml = sum(d.water.map((w) => w.ml)), goal = Math.max(0, ...d.water.map((w) => w.goal)) || p.waterGoal;
    if (ml) {
      out.push(ml >= goal ? { key, text: 'Target reached', up: true } : { key, text: `${Math.ceil((goal - ml) / 250)} glasses short`, up: false });
      const t = d.water.map((w) => w.time).sort();
      out.push({ key, text: `First ${t[0]}, last ${t.at(-1)}` });
    }
  } else if (key === 'focus') {
    const by = new Map<string, number>();
    for (const f of d.focus) by.set(f.label || 'No to-do picked', (by.get(f.label || 'No to-do picked') ?? 0) + f.minutes);
    for (const [name, m] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 3)) out.push({ key, text: `${name}, ${L.span(m)}` });
    if (d.focus.length) out.push({ key, text: `${d.focus.length} ${d.focus.length === 1 ? 'session' : 'sessions'}` });
  } else if (key === 'workout') {
    for (const w of d.workout) out.push({ key, text: `${w.type}, ${w.minutes} min`, up: true });
  } else if (key === 'sleep' && slept) {
    if (slept.bed && slept.wake) out.push({ key, text: `${slept.bed} to ${slept.wake}` });
    const usual = usually(ix, date, (x) => x.vital.find((v) => v.sleepMin)?.sleepMin);
    if (usual && Math.abs(slept.sleepMin! - usual) >= 15) out.push({ key, text: gap(slept.sleepMin! - usual, 'min'), up: slept.sleepMin! > usual });
    const prev = before(date, 7).map((x) => on(ix, x).vital.find((v) => v.bed)?.bed).filter((b): b is string => !!b);
    if (slept.bed && prev.length >= 3) { const late = mean(prev.map((b) => clockGap(slept.bed!, b))); if (Math.abs(late) >= 20) out.push({ key, text: `To bed ${L.span(Math.abs(late))} ${late > 0 ? 'later' : 'earlier'} than usual`, up: late < 0 }); }
  } else if (key === 'hr') {
    const v = d.vital.find((x) => x.hr)?.hr, usual = usually(ix, date, (x) => x.vital.find((y) => y.hr)?.hr);
    if (v && usual && Math.abs(v - usual) >= 2) out.push({ key, text: gap(v - usual, 'bpm') });
    if (v && d.workout.length) out.push({ key: 'workout', text: `${d.workout[0].type}, ${d.workout[0].minutes} min` });
    if (v && slept?.sleepMin && slept.sleepMin < p.sleepHours * 60 - 60) out.push({ key: 'sleep', text: `Short night, ${L.span(slept.sleepMin)}` });
  } else if (key === 'glucose') {
    const v = d.vital.find((x) => x.glucose)?.glucose, usual = usually(ix, date, (x) => x.vital.find((y) => y.glucose)?.glucose);
    if (v && usual && Math.abs(v - usual) >= 3) out.push({ key, text: gap(v - usual, 'mg/dL') });
    const top = [...d.food].sort((a, b) => b.kcal - a.kcal)[0];
    if (v && top) out.push({ key: 'food', text: `Biggest meal: ${top.name}` });
  } else if (key === 'weight') {
    const all = ix.data.body.filter((b) => b.weight && b.date <= date).sort((a, b) => a.date.localeCompare(b.date)), last = all.at(-1), prev = all.findLast((b) => b.date < date);
    if (last?.date === date && prev) {
      const by = last.weight! - prev.weight!, n = L.daysBetween(prev.date, date);
      out.push({ key, text: Math.abs(by) < 0.05 ? `Same as ${L.short(prev.date)}` : `${by > 0 ? '+' : '−'}${Math.abs(by).toFixed(1)} kg since ${L.short(prev.date)}` });
      const ate = before(date, n).map((x) => sum(on(ix, x).food.map((f) => f.kcal))).filter(Boolean);
      if (ate.length >= 3) out.push({ key: 'food', text: `Ate about ${kcal(mean(ate))} a day${p.kcalGoal ? `, target ${kcal(p.kcalGoal)}` : ''}` });
      const moved = before(date, n).filter((x) => on(ix, x).workout.length).length;
      if (moved) out.push({ key: 'workout', text: `${moved} workout ${moved === 1 ? 'day' : 'days'}` });
    }
  }
  return out;
}

export type Point = { date: string; label: string; value: number | null; was?: number | null };

/** Scores for a chart, each beside the one from the period before. Long ranges are averaged by week, or they turn into noise. */
export function scores(ix: Index, p: Profile, today: string, n: number): Point[] {
  const at = (d: string) => { const s = score(ix, p, d); return s === null ? null : Math.round(s * 100); };
  if (n <= 90) return before(L.addDays(today, 1), n).map((date) => ({ date, label: L.short(date), value: at(date), was: at(L.addDays(date, -n)) }));
  return Array.from({ length: Math.ceil(n / 7) }, (_, i) => L.addDays(today, (i + 1 - Math.ceil(n / 7)) * 7)).map((date) => {
    const v = before(L.addDays(date, 1), 7).map(at).filter((x): x is number => x !== null);
    return { date, label: L.short(date), value: v.length ? Math.round(mean(v)) : null };
  });
}

/** What changed most in the seven days up to and including this one. */
export function whyWeek(ix: Index, p: Profile, date: string): Reason[] {
  const t = trend(ix, p, L.addDays(date, 1));
  return t.ready ? t.parts.filter((x) => Math.abs(x.delta) >= 5).slice(0, 4).map((x) => ({ key: x.key, text: `${x.name} ${x.now}%, was ${x.before}%`, up: x.delta > 0 })) : [];
}

/** Why one part of the week went up or down: full days then and now, and the day that cost the most. */
export function whyPart(ix: Index, p: Profile, today: string, key: Key): Reason[] {
  const full = (days: string[]) => days.filter((d) => (valueOf(ix, p, d, key) ?? 0) >= 0.95).length;
  const days = before(today, 7), [now, was] = [full(days), full(before(L.addDays(today, -7), 7))];
  const low = days.map((d) => ({ d, x: d < ix.start ? undefined : parts(ix, p, d).find((y) => y.key === key) })).filter((y) => y.x && y.x.value < 0.95).sort((a, b) => a.x!.value - b.x!.value)[0];
  const out: Reason[] = [{ key, text: `${now} full ${now === 1 ? 'day' : 'days'}, was ${was}`, up: now === was ? undefined : now > was }];
  if (low) out.push({ key, text: `${L.day(low.d).toLocaleDateString('en-GB', { weekday: 'long' })}: ${low.x!.text}`, up: false });
  return out;
}
