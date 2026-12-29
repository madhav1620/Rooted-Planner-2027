// The planner's rules. Pure functions of the saved records, so both devices always agree.

export type Task = { title: string; date: string; time: string | null; done: boolean; doneOn?: string | null; goal?: string };
export type HabitKind = 'workout' | 'food' | 'social' | 'study' | 'other';
export type Habit = { title: string; kind: HabitKind; days: number[]; time: string | null };
export type Check = { habit: string; date: string; kind: HabitKind };
export type Meal = 'breakfast' | 'lunch' | 'snack' | 'dinner';
export type Food = { name: string; kcal: number; protein: number; meal: Meal; date: string; time: string };
export type Water = { ml: number; goal: number; date: string; time: string };
export type Workout = { type: string; minutes: number; date: string };
export type Body = { date: string; weight?: number; waist?: number; fat?: number };
export type Vital = {
  date: string; steps?: number; sleepMin?: number; bed?: string; wake?: string;
  deepMin?: number; remMin?: number; lightMin?: number; awakeMin?: number;
  hr?: number; hrMin?: number; hrMax?: number; hrRest?: number; glucose?: number;
};
export type Journal = { date: string; time: string; text: string; mood: number; prompt: string; audio?: string; seconds?: number; video?: boolean };
export type Goal = { title: string; target: number; unit: string; due: string; progress: number; created: string; doneOn?: string | null };
export type Focus = { date: string; minutes: number; label: string };
/** `from` and `to` are the two rewards of a swap. A streak saver's date is the day it covers. */
export type Claim = { reward: string; date: string; from?: string; to?: string };
/** Something the person promised themselves for reaching a level. */
export type Treat = { level: number; title: string; usedOn?: string | null };
export type Region = 'auto' | 'india' | 'north' | 'south';
export type Season = 'winter' | 'spring' | 'summer' | 'monsoon' | 'autumn';
export type Profile = {
  name: string; height: number; birthYear: number; sex: 'm' | 'f' | ''; activity: number;
  aim: 'lose' | 'keep' | 'gain'; diet: 'veg' | 'egg' | 'any'; wake: string; sleepHours: number;
  region: Region; theme: 'auto' | 'light' | 'dark'; tint: string; backdrop: 'photo' | 'blend' | 'glass' | 'colour' | 'plain'; /** The person's own daily target in ml, or 0 to work it out. */ waterOwn: number; waterGoal: number; kcalGoal: number;
  remind: { habits: boolean; water: boolean; sleep: boolean }; toured: boolean;
  /** Extras earned with levels (extras.ts), or empty for the usual ones. */ ticks: string; photos: string; tree: string;
};
export type Kinds = {
  task: Task; habit: Habit; check: Check; food: Food; water: Water; workout: Workout; body: Body;
  vital: Vital; journal: Journal; goal: Goal; focus: Focus; claim: Claim; treat: Treat; profile: Profile;
};
export type Row<T> = T & { id: string };
export type Data = { [K in keyof Kinds]: Row<Kinds[K]>[] };

export const newProfile: Profile = {
  name: '', height: 0, birthYear: 0, sex: '', activity: 1.375, aim: 'keep', diet: 'any', wake: '06:30', sleepHours: 8,
  region: 'auto', theme: 'auto', tint: 'photo', backdrop: 'photo', waterOwn: 0, waterGoal: 2000, kcalGoal: 0,
  remind: { habits: true, water: true, sleep: true }, toured: false, ticks: '', photos: '', tree: '',
};

// ---------- dates ----------
const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Noon, so that daylight saving changes never move the date. */
export const day = (s: string) => new Date(`${s}T12:00:00`);
export const addDays = (s: string, n: number) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a: string, b: string) => Math.round((+day(b) - +day(a)) / 864e5);
export const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const fromMins = (m: number) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };
// Kept, as making one takes a phone longer than drawing the date it writes.
const LONG = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
export const long = (s: string) => LONG.format(day(s));
export const short = (s: string) => SHORT.format(day(s));
export const span = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${Math.round(m % 60)}m` : `${Math.round(m)}m`);

// ---------- season and daylight ----------
export function region(r: Region, zone = Intl.DateTimeFormat().resolvedOptions().timeZone): Exclude<Region, 'auto'> {
  if (r !== 'auto') return r;
  if (/^Asia\/(Calcutta|Kolkata|Dhaka|Kathmandu|Katmandu|Colombo|Karachi|Thimphu)$/.test(zone)) return 'india';
  if (/^(Australia|Antarctica)\/|Auckland|Sao_Paulo|Buenos_Aires|Santiago|Montevideo|Johannesburg|Harare|Lima/.test(zone)) return 'south';
  return 'north';
}

export function season(date: string, r: Exclude<Region, 'auto'>): Season {
  const m = +date.slice(5, 7);
  if (r === 'india') return m === 12 || m === 1 ? 'winter' : m <= 3 ? 'spring' : m <= 6 ? 'summer' : m <= 9 ? 'monsoon' : 'autumn';
  const north = (['winter', 'spring', 'summer', 'autumn'] as const)[Math.floor((m % 12) / 3)];
  return r === 'north' ? north : ({ winter: 'summer', spring: 'autumn', summer: 'winter', autumn: 'spring' } as const)[north];
}

/** Sunrise and sunset in minutes after midnight, close enough to colour a sky. */
export function sun(date: string, r: Exclude<Region, 'auto'>) {
  const n = daysBetween(date.slice(0, 4) + '-01-01', date);
  const tilt = (-23.44 * Math.cos((2 * Math.PI * (n + 10)) / 365) * Math.PI) / 180;
  const lat = ({ india: 25, north: 42, south: -33 }[r] * Math.PI) / 180;
  const half = (Math.acos(-Math.tan(lat) * Math.tan(tilt)) / Math.PI) * 720;
  return { rise: 740 - half, set: 740 + half };
}

// ---------- body ----------
export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;
export const bmiWord = (b: number) => (b < 18.5 ? 'Underweight' : b < 25 ? 'Healthy range' : b < 30 ? 'Overweight' : 'Obese range');
export const latestWeight = (body: Body[]) => body.filter((b) => b.weight).sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.weight ?? 0;

/** One reading for each date. What you typed in beats what the watch said. */
export function vitals(d: Data): Map<string, Vital> {
  const m = new Map<string, Vital>();
  for (const { id, ...v } of [...d.vital].sort((a, b) => +b.id.endsWith(':watch') - +a.id.endsWith(':watch'))) {
    const old = m.get(v.date);
    // Stages measured for one night say nothing about a different night typed over it.
    m.set(v.date, { ...old, ...(old && v.sleepMin && { deepMin: undefined, remMin: undefined, lightMin: undefined, awakeMin: undefined }), ...v });
  }
  return m;
}
/** How active your steps say you are, from a week or more of the last two. Zero until then. Three workouts a week count as one level more. */
export function measured(d: Data, today: string): { steps: number; activity: number } {
  const last = (date: string) => date < today && daysBetween(date, today) <= 14; // today is not over yet
  const steps = [...vitals(d).values()].filter((v) => v.steps && last(v.date)).map((v) => v.steps!);
  if (steps.length < 7) return { steps: 0, activity: 0 };
  const mean = Math.round(steps.reduce((a, b) => a + b, 0) / steps.length);
  const level = [5000, 7500, 10_000].filter((n) => mean >= n).length + +([...workoutDays(d)].filter(last).length >= 6);
  return { steps: mean, activity: [1.2, 1.375, 1.55, 1.725][Math.min(3, level)] };
}

/** Mifflin-St Jeor at rest, times activity. Never suggests a deficit to under-18s, or eating below resting needs. */
export function calorieGoal(p: Profile, kg: number, year: number): number {
  if (!kg || !p.height || !p.birthYear) return 0;
  const age = year - p.birthYear;
  const rest = 10 * kg + 6.25 * p.height - 5 * age + { m: 5, f: -161, '': -78 }[p.sex];
  const aim = age < 18 || bmi(kg, p.height) < 18.5 ? Math.max(0, { lose: 0, keep: 0, gain: 300 }[p.aim]) : { lose: -400, keep: 0, gain: 300 }[p.aim];
  return Math.round(Math.max(rest, rest * p.activity + aim) / 50) * 50;
}

/** 35 ml per kg, a glass more in summer. */
export function waterGoal(kg: number, s: Season): number {
  const base = kg ? Math.round((kg * 35) / 250) * 250 : 2000;
  return Math.min(4000, Math.max(1500, base) + (s === 'summer' ? 250 : 0));
}

/** Which of the four quarter-fan slices a slide points at, or -1 when it is too short or goes backwards. `facing` in degrees, 0 is right. */
export function sector(dx: number, dy: number, facing: number): number {
  const off = (((Math.atan2(dy, dx) * 180) / Math.PI - facing + 540) % 360) - 180;
  return Math.hypot(dx, dy) < 28 || Math.abs(off) > 115 ? -1 : Math.min(3, Math.max(0, Math.floor((off + 90) / 45)));
}

// ---------- a day ----------
export const dueHabits = (d: Data, date: string) => d.habit.filter((h) => h.days.includes(day(date).getDay()));
export const isChecked = (d: Data, habit: string, date: string) => d.check.some((c) => c.habit === habit && c.date === date);
export const eaten = (d: Data, date: string) => d.food.filter((f) => f.date === date).reduce((n, f) => n + f.kcal, 0);
export const drunk = (d: Data, date: string) => d.water.filter((w) => w.date === date).reduce((n, w) => n + w.ml, 0);
/** Unfinished work follows you to today instead of getting lost. */
export const tasksOn = (d: Data, date: string, today: string) =>
  d.task
    .filter((t) => t.date === date || (date === today && !t.done && t.date < today) || (date === today && t.doneOn === today && t.date < today))
    .sort((a, b) => +a.done - +b.done || (a.time ?? '99').localeCompare(b.time ?? '99') || a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

/** Water targets stay on each entry, so a later weight change does not rewrite old days. */
export function waterDays(d: Data): Set<string> {
  const sum = new Map<string, { ml: number; goal: number }>();
  for (const w of d.water) {
    const x = sum.get(w.date) ?? { ml: 0, goal: 0 };
    sum.set(w.date, { ml: x.ml + w.ml, goal: Math.max(x.goal, w.goal) });
  }
  return new Set([...sum].filter(([, x]) => x.goal > 0 && x.ml >= x.goal).map(([k]) => k));
}

export const workoutDays = (d: Data) =>
  new Set([...d.workout.map((w) => w.date), ...d.check.filter((c) => c.kind === 'workout').map((c) => c.date)]);

// ---------- XP and levels ----------
export const XP = { task: 10, habit: 10, water: 15, food: 10, workout: 20, journal: 20, goal: 150 };
const DAILY_TASK_XP = 100;

const count = (dates: string[]) => dates.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>());

export const claimed = (d: Data, reward: string, date: string) => d.claim.some((c) => c.reward === reward && c.date === date);

/** Points from each part of the planner. Everything on a double XP day counts twice. */
export function xpBySource(d: Data) {
  const twice = new Set(d.claim.filter((c) => c.reward === 'double').map((c) => c.date));
  const add = (days: Iterable<[date: string, points: number]>) => [...days].reduce((n, [date, points]) => n + points * (twice.has(date) ? 2 : 1), 0);
  const each = (dates: Iterable<string>, points: number) => add([...dates].map((date) => [date, points]));
  const tasks = count(d.task.filter((t) => t.done).map((t) => t.doneOn ?? t.date));
  const focus = d.focus.reduce((m, f) => m.set(f.date, (m.get(f.date) ?? 0) + f.minutes), new Map<string, number>());
  return {
    tasks: add([...tasks].map(([date, n]) => [date, Math.min(DAILY_TASK_XP, n * XP.task)])),
    habits: each(d.check.map((c) => c.date), XP.habit),
    water: each(waterDays(d), XP.water),
    food: each([...count(d.food.map((f) => f.date))].filter(([, n]) => n >= 2).map(([date]) => date), XP.food),
    journal: each(new Set(d.journal.map((j) => j.date)), XP.journal),
    workout: each(workoutDays(d), XP.workout),
    goals: each(d.goal.flatMap((g) => g.doneOn ?? []), XP.goal),
    focus: add([...focus].map(([date, m]) => [date, Math.min(60, Math.floor(m / 5))])), // a point every 5 minutes, up to 5 hours a day
  };
}
export const xp = (d: Data) => Object.values(xpBySource(d)).reduce((a, b) => a + b, 0);

export const LEVELS = ['Seed', 'Sprout', 'Seedling', 'Sapling', 'Young tree', 'Leafy tree', 'Blossoming tree', 'Strong tree', 'Shade giver', 'Old friend',
  'Storm stander', 'Deep roots', 'Silver bark', 'Nesting place', 'Hilltop tree', 'Moonlit tree', 'River guardian', 'Grove keeper', 'Forest elder'];
export const levelStart = (level: number) => 50 * level * (level - 1);

export function level(points: number) {
  const n = Math.floor((1 + Math.sqrt(1 + points / 12.5)) / 2);
  return { n, name: LEVELS[n - 1] ?? 'Ancient tree', into: points - levelStart(n), need: levelStart(n + 1) - levelStart(n) };
}

/** What each level adds to the valley. */
export const UNLOCKS: Record<number, string> = {
  2: 'Wildflowers', 3: 'Songbirds', 4: 'A bench under the tree', 5: 'A pond', 6: 'A lantern for the evenings', 7: 'A cabin with a warm window',
  8: 'A cat who moves in', 9: 'Fireflies', 10: 'String lights', 12: 'A hot-air balloon', 15: 'Shooting stars',
  17: 'A boat on the pond', 19: 'A dog who joins the cat', 21: 'A waterfall', 23: 'A treehouse', 26: 'Northern lights', 30: 'Snowy Sundays',
};

/** "A pond, streak saver and glass sounds" */
export const listed = (names: string[]) => names.map((x, i) => (i ? x[0].toLowerCase() + x.slice(1) : x)).join(', ').replace(/, ([^,]*)$/, ' and $1');

// ---------- earned rewards ----------
/** Lengths of unbroken runs. `gap` is how many days apart two dates may be and still count as one run. */
export function runs(dates: Iterable<string>, gap = 1): number[] {
  const out: number[] = [];
  let last = '';
  for (const x of [...new Set(dates)].sort()) {
    if (last && daysBetween(last, x) <= gap) out[out.length - 1]++;
    else out.push(1);
    last = x;
  }
  return out;
}

export type Reward = { id: string; title: string; how: string; note: string; ready: number; got: number; have: number; of: number };

export function rewards(d: Data, today: string): Reward[] {
  const spent = (id: string) => d.claim.reduce((n, c) => n + +(c.reward === id || c.from === id) - +(c.to === id), 0);
  const make = (id: string, title: string, how: string, note: string, of: number, dates: Iterable<string>, gap: number): Reward => {
    const all = [...new Set(dates)].filter((x) => x <= today).sort();
    const r = runs(all, gap);
    const alive = all.length > 0 && daysBetween(all.at(-1)!, today) <= gap;
    const got = r.reduce((n, len) => n + Math.floor(len / of), 0);
    return { id, title, how, note, of, got, ready: Math.max(0, got - spent(id)), have: alive ? r.at(-1)! % of : 0 };
  };
  const hours = Math.floor(d.focus.reduce((n, f) => n + f.minutes, 0) / 60);
  return [
    make('cheat', 'Cheat meal', 'Work out 3 times, with at most one rest day in between', 'Pick something you love and enjoy it. One meal does not undo three workouts.', 3, workoutDays(d), 2),
    make('lazy', 'Slow morning', 'Reach your water target 7 days in a row', 'Sleep in, skip the alarm, make a proper breakfast.', 7, waterDays(d), 1),
    make('movie', 'Movie night', 'Write or record your journal 5 nights in a row', 'Phone away, lights down, popcorn allowed.', 5, d.journal.map((j) => j.date), 1),
    { id: 'play', title: 'Guilt-free break', how: 'Focus for 5 hours in total', note: 'Two hours of games, reels or nothing at all.', of: 5, got: Math.floor(hours / 5), ready: Math.max(0, Math.floor(hours / 5) - spent('play')), have: hours % 5 },
  ];
}

/** Powers come with levels. They have the shape of a reward so both can share one list. */
export function powers(d: Data, lvl: number): Reward[] {
  const make = (id: string, title: string, of: number, how: string, note: string): Reward => {
    const got = Math.floor(lvl / of);
    return { id, title, how, note, of, got, ready: Math.max(0, got - d.claim.filter((c) => c.reward === id).length), have: lvl % of };
  };
  return [
    make('saver', 'Streak saver', 4, 'One every 4 levels. Covers a day you missed', 'Your streak carries on as if you had been here that day.'),
    make('double', 'Double XP day', 5, 'One every 5 levels. Everything counts twice for a day', 'Everything you do today counts twice, also what you have already done. It ends at midnight.'),
    make('swap', 'Reward swap', 6, 'One every 6 levels. Trades one earned reward for another', 'Give up a reward you have earned and get a different one.'),
  ];
}

/** Days in a row with at least one thing done, counting back from today or yesterday, and the missed day that a streak saver would join to an older run. */
export function streaks(d: Data, today: string): { now: number; missed: string | null; saved: number } {
  const active = new Set([
    ...d.task.filter((t) => t.done).map((t) => t.doneOn ?? t.date),
    ...d.check.map((c) => c.date), ...d.journal.map((j) => j.date), ...d.water.map((w) => w.date),
    ...d.food.map((f) => f.date), ...d.workout.map((w) => w.date), ...d.focus.map((f) => f.date),
    ...d.claim.filter((c) => c.reward === 'saver').map((c) => c.date),
  ]);
  const run = (at: string) => { let n = 0; for (; active.has(at); at = addDays(at, -1)) n++; return n; };
  const from = active.has(today) ? today : addDays(today, -1);
  const now = run(from), gap = addDays(from, -now), before = run(addDays(gap, -1));
  return before && daysBetween(gap, today) <= 7 ? { now, missed: gap, saved: now + 1 + before } : { now, missed: null, saved: now };
}
export const streak = (d: Data, today: string) => streaks(d, today).now;

// ---------- sleep and wake ----------
export function sleepPlan(d: Data, p: Profile, today: string) {
  const next = addDays(today, 1);
  const times = [...d.task.filter((t) => t.date === next && !t.done), ...dueHabits(d, next)]
    .filter((x) => x.time && x.time >= '04:00')
    .sort((a, b) => a.time!.localeCompare(b.time!));
  const early = times[0] && mins(times[0].time!) - 60 < mins(p.wake) ? times[0] : null;
  const up = early ? mins(early.time!) - 60 : mins(p.wake);
  const nights = d.vital.filter((v) => v.sleepMin && daysBetween(v.date, today) < 3 && v.date <= today).map((v) => v.sleepMin!);
  const short = nights.length > 0 && nights.reduce((a, b) => a + b, 0) / nights.length < p.sleepHours * 60 - 60;
  const bed = up - p.sleepHours * 60 - (short ? 30 : 0);
  const why = short ? 'You have slept short lately, so bedtime is 30 minutes earlier.' : early ? `Leaves an hour before “${early.title}”.` : `Gives you ${p.sleepHours} hours.`;
  return { wake: fromMins(up), bed: fromMins(bed), why };
}

// ---------- suggestions ----------
export type Suggestion = { title: string; why: string; time?: string; goal?: string };

export function suggest(d: Data, p: Profile, today: string, s: Season): Suggestion[] {
  const since = (dates: string[]) => { const past = dates.filter((x) => x <= today).sort(); return past.length ? daysBetween(past.at(-1)!, today) : 99; };
  const out: Suggestion[] = [];
  const week = day(today).getDay();
  const still = since([...workoutDays(d)]), alone = since(d.check.filter((c) => c.kind === 'social').map((c) => c.date));
  if (still >= 2) {
    const why = still === 99 ? 'A good first step' : `${still} days without moving`;
    out.push(
      s === 'monsoon' ? { title: 'Do a 20 minute home workout', why: `${why}, and rain is likely` }
      : s === 'summer' ? { title: 'Walk for 30 minutes', why: `${why}. Early is cooler`, time: '06:30' }
      : { title: 'Go to the gym or walk for 30 minutes', why },
    );
  }
  for (const g of d.goal.filter((g) => !g.doneOn && g.due >= today)) {
    const passed = daysBetween(g.created, today) / Math.max(1, daysBetween(g.created, g.due));
    if (g.progress / g.target < passed - 0.05) out.push({ title: `Spend 30 minutes on: ${g.title}`, why: 'This goal is a little behind', goal: g.id });
  }
  if (alone >= 3) out.push({ title: 'Call or meet a friend', why: alone === 99 ? 'Good days have people in them' : 'It has been a few days' });
  if (week === 0) out.push({ title: 'Plan the week ahead', why: 'Ten minutes on Sunday saves an hour later' });
  if (since(d.body.filter((b) => b.weight).map((b) => b.date)) >= 7 && p.height) out.push({ title: 'Weigh yourself', why: 'Once a week is enough to see a trend' });
  if (s === 'winter') out.push({ title: 'Get 15 minutes of sun', why: 'Winter days are short', time: '12:30' });
  if (since(d.focus.map((f) => f.date)) >= 2) out.push({ title: 'Do one 25 minute focus session', why: 'Small sessions add up' });
  out.push({ title: 'Read 10 pages', why: 'A calm way to end the day', time: '21:30' }, { title: 'Tidy one small space', why: 'Five minutes, quick win' });
  const have = new Set(tasksOn(d, today, today).map((t) => t.title));
  return out.filter((x) => !have.has(x.title)).slice(0, 3);
}

// ---------- reminders ----------
export type Reminder = { date: string; time: string; title: string; body: string };

export function reminders(d: Data, p: Profile, date: string): Reminder[] {
  const out: Reminder[] = [];
  const add = (time: string, title: string, body: string) => out.push({ date, time, title, body });
  for (const t of d.task) if (t.date === date && t.time && !t.done) add(fromMins(Math.max(0, mins(t.time) - 10)), t.title, `At ${t.time}`);
  if (p.remind.habits) for (const h of dueHabits(d, date)) if (h.time && !isChecked(d, h.id, date)) add(h.time, h.title, 'Tick it off when you are done');
  if (p.remind.water && !waterDays(d).has(date)) for (const t of ['11:00', '14:30', '17:30']) add(t, 'Water', 'Time for a glass');
  if (p.remind.sleep) {
    // sleepPlan looks at the following morning, so ask it on this date
    const { bed, wake } = sleepPlan(d, p, date);
    const b = mins(bed); // under 720 means after midnight, which belongs to the next date, so remind late on this one
    if (!d.journal.some((j) => j.date === date)) add(b < 720 ? '23:00' : fromMins(b - 45), 'How was today?', 'Record your journal before bed');
    add(b < 720 ? '23:45' : bed, 'Time to sleep', `Up at ${wake}`);
  }
  return out.sort((a, b) => a.time.localeCompare(b.time));
}

// ---------- quick add ----------
/** Reads "Call Dad tomorrow 6:30 pm" as a title, a date and a time. */
export function parseQuick(text: string, today: string): { title: string; date: string | null; time: string | null } {
  let title = ` ${text} `, time: string | null = null, date: string | null = null;
  const t = title.match(/\s(?:at\s+)?(?:(\d{1,2})(?:[:.](\d{2}))?\s*([ap])\.?m\.?|([01]?\d|2[0-3]):([0-5]\d))(?=[\s,.])/i);
  if (t) {
    const hour = t[3] ? (+t[1] % 12) + (t[3].toLowerCase() === 'p' ? 12 : 0) : +t[4];
    const minute = +(t[3] ? (t[2] ?? 0) : t[5]);
    if ((!t[3] || (+t[1] >= 1 && +t[1] <= 12)) && minute < 60) {
      time = `${pad(hour)}:${pad(minute)}`;
      title = title.replace(t[0], ' ');
    }
  }
  const d = title.match(/\s(?:(today|tomorrow)|(?:on|next)\s+(sun|mon|tues|wednes|thurs|fri|satur)day)(?=[\s,.])/i);
  if (d) {
    const names = ['sun', 'mon', 'tues', 'wednes', 'thurs', 'fri', 'satur'];
    const ahead = d[2] ? ((names.indexOf(d[2].toLowerCase()) - day(today).getDay() + 6) % 7) + 1 : +(d[1].toLowerCase() === 'tomorrow');
    date = addDays(today, ahead);
    title = title.replace(d[0], ' ');
  }
  title = title.replace(/\s+/g, ' ').trim();
  return title ? { title, date, time } : { title: text.trim(), date: null, time: null };
}
