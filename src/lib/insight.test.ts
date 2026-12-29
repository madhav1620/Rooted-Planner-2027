import { describe, expect, it } from 'vitest';
import { bend } from './glass';
import * as I from './insight';
import * as L from './logic';
import { EXTRAS } from './extras';
import { SCENES, SETS, sceneFor } from './scenes';

const p = { ...L.newProfile, waterGoal: 2000, kcalGoal: 2000 };
let n = 0;
const row = <T,>(x: T) => ({ ...x, id: `r${n++}` });
const today = '2027-03-15';
const ago = (k: number) => L.addDays(today, -k);
function data(change: Partial<L.Data> = {}): L.Data {
  return { task: [], habit: [], check: [], food: [], water: [], workout: [], body: [], vital: [], journal: [], goal: [], focus: [], claim: [], treat: [], profile: [], ...change };
}
const water = (k: number, ml: number) => row({ ml, goal: 2000, date: ago(k), time: '10:00' });
const night = (k: number, h: number, bed = '23:00') => row({ date: ago(k), sleepMin: h * 60, bed, wake: '06:30' });
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('trend', () => {
  it('says up, down or steady, and leaves out unfinished today', () => {
    const better = I.index(data({ water: [...range(1, 7).map((k) => water(k, 2000)), ...range(8, 14).map((k) => water(k, 500))] }));
    const t = I.trend(better, p, today);
    expect([t.ready, t.word, t.parts[0].key, t.parts[0].now, t.parts[0].before]).toEqual([true, 'up', 'water', 100, 25]);
    const worse = I.index(data({ water: [...range(1, 7).map((k) => water(k, 500)), ...range(8, 14).map((k) => water(k, 2000))] }));
    expect(I.trend(worse, p, today).word).toBe('down');
    expect(I.trend(I.index(data({ water: range(1, 14).map((k) => water(k, 1000)) })), p, today).word).toBe('steady');
  });
  it('waits for enough days instead of guessing', () => {
    const t = I.trend(I.index(data({ water: range(0, 4).map((k) => water(k, 2000)) })), p, today);
    expect([t.ready, t.need]).toEqual([false, 6]);
    expect(I.trend(I.index(data()), p, today).ready).toBe(false);
  });
});

describe('reasons', () => {
  it('compares a day with the person’s own usual', () => {
    const ix = I.index(data({ water: [...range(2, 12).map((k) => water(k, 2000)), water(1, 250)] }));
    expect(I.whyDay(ix, p, ago(1))).toEqual([{ key: 'water', text: '0.25 L of 2 L', up: false }]);
    expect(I.whyDay(ix, p, ago(40))).toEqual([]);
  });
  it('names the meals, the late bedtime and the weight change', () => {
    const food = [['Samosa', 300], ['Biryani', 900], ['Tea', 60]].map(([name, kcal]) => row({ name: String(name), kcal: +kcal, protein: 0, meal: 'lunch' as const, date: ago(1), time: '13:00' }));
    const ix = I.index(data({ food, vital: [...range(2, 6).map((k) => night(k, 7.5)), night(1, 5.5, '01:00')], body: [row({ date: ago(8), weight: 72 }), row({ date: ago(1), weight: 71.5 })] }));
    expect(I.whyPoint(ix, p, 'food', ago(1)).map((r) => r.text)).toEqual(['740 kcal below target', 'Biryani, 900 kcal', 'Samosa, 300 kcal']);
    expect(I.whyPoint(ix, p, 'sleep', ago(1)).map((r) => r.text)).toEqual(['01:00 to 06:30', '120 min below usual', 'To bed 2h 0m later than usual']);
    expect(I.whyPoint(ix, p, 'weight', ago(1))[0].text).toBe('−0.5 kg since 7 Mar');
  });
  it('finds what goes with good days, only with enough of both', () => {
    const good = (k: number) => k % 2 === 0;
    const ix = I.index(data({ vital: range(1, 12).map((k) => night(k, good(k) ? 8 : 5)), water: range(1, 12).map((k) => water(k, good(k) ? 1900 : 400)) }));
    expect(I.patterns(ix, p, today)[0]).toMatchObject({ key: 'sleep', withIt: 48, without: 10, days: 12 });
    expect(I.patterns(I.index(data({ vital: range(1, 4).map((k) => night(k, 8)) })), p, today)).toEqual([]);
  });
});

describe('scenery and glass', () => {
  it('has a new photo every week, with at most one coming back in a year', () => {
    for (const r of ['india', 'north', 'south'] as const) {
      const year = range(0, 51).map((w) => sceneFor(L.addDays('2027-01-04', w * 7), r).src);
      expect(new Set(year).size, r).toBeGreaterThanOrEqual(51); // a season can hold 14 Mondays
      expect(year.every((x, i) => !year.slice(Math.max(0, i - 12), i).includes(x)), r).toBe(true);
      expect(sceneFor('2027-01-04', r)).toEqual(sceneFor('2027-01-10', r));
    }
    expect(Object.values(SCENES).every((s) => s.length === 13)).toBe(true);
  });
  it('shows a chosen set, thirteen different photos in a row', () => {
    for (const set of EXTRAS.filter((x) => x.slot === 'photos').map((x) => x.id)) expect(new Set(range(0, 12).map((w) => sceneFor(L.addDays('2027-01-04', w * 7), 'india', set).src)).size, set).toBe(13);
    expect(Object.keys(SETS)).toHaveLength(4);
  });
  it('bends light most at the rim and not in the middle', () => {
    const b = bend(64, { rim: 20, depth: 40 });
    expect(b[0]).toBeGreaterThan(b[20]);
    expect(b[63]).toBeLessThan(0.5);
    expect(b.every((v) => v >= 0 && Number.isFinite(v))).toBe(true);
  });
});
