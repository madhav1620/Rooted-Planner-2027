import { describe, expect, it } from 'vitest';
import { extra, gains, ideas } from './extras';
import * as L from './logic';

const empty = (): L.Data => ({ task: [], habit: [], check: [], food: [], water: [], workout: [], body: [], vital: [], journal: [], goal: [], focus: [], claim: [], treat: [], profile: [] });
let n = 0;
const row = <T,>(x: T) => ({ ...x, id: `r${n++}` });
const workouts = (...dates: string[]) => dates.map((date) => row({ type: 'Gym', minutes: 40, date }));
const p = { ...L.newProfile, height: 175, birthYear: 2005, sex: 'm' as const };

describe('dates', () => {
  it('crosses months, years and leap days', () => {
    expect(L.addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(L.addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(L.daysBetween('2027-01-01', '2027-12-31')).toBe(364);
    expect(L.fromMins(-30)).toBe('23:30');
  });
});

describe('seasons', () => {
  it('follows the region', () => {
    expect(L.region('auto', 'Asia/Calcutta')).toBe('india');
    expect(L.region('auto', 'Australia/Sydney')).toBe('south');
    expect(['01', '03', '05', '08', '10', '12'].map((m) => L.season(`2027-${m}-15`, 'india'))).toEqual(['winter', 'spring', 'summer', 'monsoon', 'autumn', 'winter']);
    expect(L.season('2027-07-01', 'north')).toBe('summer');
    expect(L.season('2027-07-01', 'south')).toBe('winter');
  });
  it('has longer days in summer', () => {
    const [june, dec] = ['2027-06-21', '2027-12-21'].map((x) => L.sun(x, 'india'));
    expect(june.set - june.rise).toBeGreaterThan(dec.set - dec.rise + 120);
    expect(dec.rise).toBeGreaterThan(400);
  });
});

describe('body targets', () => {
  it('matches the published formula', () => {
    // 10*70 + 6.25*175 - 5*22 + 5 = 1688.75 at rest, times 1.375 = 2322
    expect(L.calorieGoal(p, 70, 2027)).toBe(2300);
    expect(L.calorieGoal({ ...p, aim: 'lose' }, 70, 2027)).toBe(1900);
    expect(L.calorieGoal(p, 0, 2027)).toBe(0);
  });
  it('never puts a minor or an underweight person on a deficit', () => {
    const minor = { ...p, birthYear: 2011 };
    expect(L.calorieGoal({ ...minor, aim: 'lose' }, 70, 2027)).toBe(L.calorieGoal(minor, 70, 2027));
    expect(L.calorieGoal({ ...p, aim: 'lose' }, 50, 2027)).toBe(L.calorieGoal(p, 50, 2027));
  });
  it('keeps water sensible', () => {
    expect(L.waterGoal(70, 'winter')).toBe(2500);
    expect(L.waterGoal(0, 'summer')).toBe(2250);
    expect(L.waterGoal(200, 'summer')).toBe(4000);
  });
});

describe('levels', () => {
  it('starts and changes exactly at the thresholds', () => {
    expect([0, 99, 100, 299, 300, 4500].map((x) => L.level(x).n)).toEqual([1, 1, 2, 2, 3, 10]);
    for (let l = 1; l < 60; l++) {
      expect(L.level(L.levelStart(l)).n).toBe(l);
      expect(L.level(L.levelStart(l + 1) - 1).n).toBe(l);
    }
    expect(L.level(0)).toMatchObject({ name: 'Seed', into: 0, need: 100 });
  });
  it('caps task points per day and counts a workout day once', () => {
    const d = empty();
    d.task = Array.from({ length: 30 }, () => row({ title: 'x', date: '2027-01-01', time: null, done: true, doneOn: '2027-01-01' }));
    expect(L.xp(d)).toBe(100);
    d.workout = workouts('2027-01-02', '2027-01-02');
    expect(L.xp(d)).toBe(120);
  });
});

describe('rewards', () => {
  const cheat = (d: L.Data, today: string) => L.rewards(d, today).find((r) => r.id === 'cheat')!;
  it('gives a cheat meal after 3 workouts, allowing a rest day between them', () => {
    const d = empty();
    d.workout = workouts('2027-01-04', '2027-01-05');
    expect(cheat(d, '2027-01-05')).toMatchObject({ ready: 0, have: 2 });
    d.workout.push(...workouts('2027-01-07'));
    expect(cheat(d, '2027-01-07')).toMatchObject({ ready: 1, have: 0 });
    d.claim = [row({ reward: 'cheat', date: '2027-01-07' })];
    expect(cheat(d, '2027-01-07').ready).toBe(0);
  });
  it('starts over after two rest days, and keeps what was earned', () => {
    const d = empty();
    d.workout = workouts('2027-01-04', '2027-01-05', '2027-01-08');
    expect(cheat(d, '2027-01-08')).toMatchObject({ ready: 0, have: 1 });
    d.workout = workouts('2027-01-01', '2027-01-02', '2027-01-03');
    expect(cheat(d, '2027-02-01')).toMatchObject({ ready: 1, have: 0 });
  });
});

describe('powers and treats', () => {
  it('lets a streak saver cover one missed day, and offers it only when it joins two runs', () => {
    const d = empty();
    d.workout = workouts('2027-01-01', '2027-01-02', '2027-01-04', '2027-01-05');
    expect(L.streaks(d, '2027-01-05')).toEqual({ now: 2, missed: '2027-01-03', saved: 5 });
    expect(L.streaks(d, '2027-01-07')).toEqual({ now: 0, missed: '2027-01-06', saved: 3 }); // yesterday was missed, today is not over
    expect(L.streaks(d, '2027-01-08').missed).toBe(null); // two days in a row are gone
    d.claim = [row({ reward: 'saver', date: '2027-01-03' })];
    expect(L.streaks(d, '2027-01-05')).toEqual({ now: 5, missed: null, saved: 5 });
    expect(L.powers(d, 9)[0]).toMatchObject({ got: 2, ready: 1, have: 1 });
    expect(L.xp(d)).toBe(80); // a covered day earns nothing
  });
  it('counts a double day twice, and no other day', () => {
    const d = empty();
    d.workout = workouts('2027-01-01', '2027-01-02');
    d.task = Array.from({ length: 30 }, () => row({ title: 'x', date: '2027-01-02', time: null, done: true, doneOn: '2027-01-02' }));
    d.focus = [row({ date: '2027-01-02', minutes: 25, label: '' })];
    d.goal = [row({ title: 'g', target: 1, unit: 'x', due: '2027-02-01', progress: 1, created: '2027-01-01', doneOn: '2027-01-02' }), row({ title: 'h', target: 1, unit: 'x', due: '2027-02-01', progress: 0, created: '2027-01-01', doneOn: null })];
    expect(L.xp(d)).toBe(20 + 20 + 100 + 5 + 150);
    d.claim = [row({ reward: 'double', date: '2027-01-02' })];
    expect(L.xp(d)).toBe(20 + 2 * (20 + 100 + 5 + 150));
  });
  it('swaps one earned reward for another', () => {
    const d = empty(), ready = () => Object.fromEntries(L.rewards(d, '2027-01-03').map((r) => [r.id, r.ready]));
    d.workout = workouts('2027-01-01', '2027-01-02', '2027-01-03');
    expect(ready()).toEqual({ cheat: 1, lazy: 0, movie: 0, play: 0 });
    d.claim = [row({ reward: 'swap', date: '2027-01-03', from: 'cheat', to: 'play' })];
    expect(ready()).toEqual({ cheat: 0, lazy: 0, movie: 0, play: 1 });
    d.claim.push(row({ reward: 'play', date: '2027-01-03' }));
    expect(ready()).toEqual({ cheat: 0, lazy: 0, movie: 0, play: 0 });
    expect(L.powers(d, 6)[2].ready).toBe(0);
  });
  it('lists all that new levels bring, also when two come at once', () => {
    const d = empty();
    d.treat = [row({ level: 4, title: 'New shoes' }), row({ level: 6, title: 'Later' }), row({ level: 5, title: 'Had it', usedOn: '2027-01-01' })];
    expect(gains(d, 3, 5)).toEqual({ treats: ['New shoes'], more: ['A bench under the tree', 'A pond', 'A streak saver', 'A double XP day', 'Sea and lake photos', 'Water drop sounds'] });
    expect(gains(d, 5, 5)).toEqual({ treats: [], more: [] });
    for (let l = 1; l < 30; l++) expect(gains(empty(), l, l + 1).more.length, `level ${l + 1}`).toBeGreaterThan(0);
  });
  it('has treat ideas for any level someone types', () => {
    for (const l of [-5, 0, 1, 10, 34, 1000]) expect(ideas(l).length).toBeGreaterThan(0);
  });
  it('gives back the usual look when an extra is not earned or unknown', () => {
    expect([extra('tree', 'cherry', 6), extra('tree', 'cherry', 5), extra('tree', 'sunset', 30), extra('ticks', '', 30)]).toEqual(['cherry', '', '', '']);
  });
});

describe('a day', () => {
  it('carries unfinished tasks forward, but not finished ones', () => {
    const d = empty();
    d.task = [
      row({ title: 'late', date: '2027-01-01', time: null, done: false }),
      row({ title: 'old', date: '2027-01-01', time: null, done: true, doneOn: '2027-01-01' }),
      row({ title: 'now', date: '2027-01-03', time: '09:00', done: false }),
    ];
    expect(L.tasksOn(d, '2027-01-03', '2027-01-03').map((t) => t.title)).toEqual(['now', 'late']);
    expect(L.tasksOn(d, '2027-01-04', '2027-01-03')).toEqual([]);
  });
  it('counts a streak through yesterday until today is started', () => {
    const d = empty();
    d.workout = workouts('2027-01-01', '2027-01-02');
    expect(L.streak(d, '2027-01-02')).toBe(2);
    expect(L.streak(d, '2027-01-03')).toBe(2);
    expect(L.streak(d, '2027-01-04')).toBe(0);
  });
});

describe('steps', () => {
  it('sets how active you are from a week of finished days', () => {
    const d = empty(), walk = (n: number, steps: number) => Array.from({ length: n }, (_, i) => row({ date: L.addDays('2027-03-20', -1 - i), steps }));
    d.vital = walk(6, 12_000);
    expect(L.measured(d, '2027-03-20').activity).toBe(0);
    d.vital = [...walk(7, 8000), row({ date: '2027-03-20', steps: 90_000 })]; // today is left out
    expect(L.measured(d, '2027-03-20')).toEqual({ steps: 8000, activity: 1.55 });
    d.vital = walk(7, 3000);
    expect(L.measured(d, '2027-03-20').activity).toBe(1.2);
    d.workout = workouts(...[1, 3, 5, 7, 9, 11].map((n) => L.addDays('2027-03-20', -n)));
    expect(L.measured(d, '2027-03-20').activity).toBe(1.375);
  });
  it('lets what you typed beat the watch, without its sleep stages', () => {
    const d = empty(), date = '2027-03-20';
    d.vital = [{ id: 'a:me', date, sleepMin: 300 }, { id: 'a:watch', date, sleepMin: 420, deepMin: 90, steps: 5000 }];
    expect(L.vitals(d).get(date)).toEqual({ date, sleepMin: 300, steps: 5000 });
  });
});

describe('sleep and reminders', () => {
  it('wakes you earlier for an early start', () => {
    const d = empty();
    expect(L.sleepPlan(d, p, '2027-01-01')).toMatchObject({ wake: '06:30', bed: '22:30' });
    d.task = [row({ title: 'Train', date: '2027-01-02', time: '06:00', done: false })];
    expect(L.sleepPlan(d, p, '2027-01-01')).toMatchObject({ wake: '05:00', bed: '21:00' });
  });
  it('moves bedtime earlier after short nights', () => {
    const d = empty();
    d.vital = [row({ date: '2027-01-01', sleepMin: 300 })];
    expect(L.sleepPlan(d, p, '2027-01-01').bed).toBe('22:00');
  });
  it('leaves out what is done, and keeps every reminder on its own date', () => {
    const d = empty();
    d.habit = [row({ title: 'Gym', kind: 'workout' as const, days: [0, 1, 2, 3, 4, 5, 6], time: '18:30' })];
    const titles = () => L.reminders(d, p, '2027-01-01').map((r) => r.title);
    expect(titles()).toEqual(['Water', 'Water', 'Water', 'Gym', 'How was today?', 'Time to sleep']);
    d.check = [row({ habit: d.habit[0].id, date: '2027-01-01', kind: 'workout' as const })];
    expect(titles()).not.toContain('Gym');
    const late = L.reminders(d, { ...p, wake: '09:00' }, '2027-01-01').at(-1)!;
    expect(late).toMatchObject({ time: '23:45', title: 'Time to sleep' });
  });
});

describe('suggestions', () => {
  it('offers three, reacts to the day, and never repeats what is planned', () => {
    const d = empty();
    const first = L.suggest(d, p, '2027-08-04', 'monsoon');
    expect(first).toHaveLength(3);
    expect(first[0].title).toContain('home workout');
    d.task = [row({ title: first[0].title, date: '2027-08-04', time: null, done: false })];
    expect(L.suggest(d, p, '2027-08-04', 'monsoon').map((s) => s.title)).not.toContain(first[0].title);
  });
});

describe('the More wheel', () => {
  it('opens what the finger slides towards', () => {
    expect([[-60, -20], [-25, -60], [25, -60], [60, -20]].map(([x, y]) => L.sector(x, y, -90))).toEqual([0, 1, 2, 3]); // phone, opening up
    expect([[20, -60], [60, -25], [60, 25], [20, 60]].map(([x, y]) => L.sector(x, y, 0))).toEqual([0, 1, 2, 3]); // laptop, opening right
    expect([L.sector(5, -10, -90), L.sector(0, 60, -90)]).toEqual([-1, -1]); // a twitch, or away from it
  });
});

describe('quick add', () => {
  const q = (s: string) => L.parseQuick(s, '2027-01-06'); // a Wednesday
  it('finds a time and a day', () => {
    expect(q('Call Dad tomorrow 6:30 pm')).toEqual({ title: 'Call Dad', date: '2027-01-07', time: '18:30' });
    expect(q('Gym at 7am')).toEqual({ title: 'Gym', date: null, time: '07:00' });
    expect(q('Submit lab on Friday at 23:59')).toEqual({ title: 'Submit lab', date: '2027-01-08', time: '23:59' });
    expect(q('Meet next wednesday')).toEqual({ title: 'Meet', date: '2027-01-13', time: null });
    expect(q('Lunch 12 pm').time).toBe('12:00');
    expect(q('Sleep 12 am').time).toBe('00:00');
  });
  it('leaves ordinary words and numbers alone', () => {
    for (const s of ['Read 20 pages', "Buy today's paper", 'Watch Friday night lights', 'Run 5 km', 'tomorrow', 'Pay 13 pm bill']) expect(q(s)).toEqual({ title: s, date: null, time: null });
  });
});
