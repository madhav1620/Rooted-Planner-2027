import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { extra } from './extras';
import * as L from './logic';
import { note, play, saved } from './sound';
import type { Data, Kinds, Profile, Row } from './logic';
import { index } from './insight';
import { sceneFor } from './scenes';

type Rec = { id: string; kind: keyof Kinds; data: unknown; deleted: boolean; updated: number };
export type Status = {
  mobile: boolean; dataDir: string; exe: string; syncOn: boolean; pairing: string; mcpOn: boolean; keepRunning: boolean;
  paired: string | null; autostart: boolean; ai: { provider: string; model: string; hasKey: boolean };
};
type Celebration = { type: 'level'; level: number; from: number } | { type: 'reward'; id: string } | { type: 'goal'; title: string };

const KINDS: (keyof Kinds)[] = ['task', 'habit', 'check', 'food', 'water', 'workout', 'body', 'vital', 'journal', 'goal', 'focus', 'claim', 'treat', 'profile'];

class Planner {
  #recs = $state.raw(new Map<string, Rec>());
  ready = $state(false);
  now = $state(new Date());
  status = $state<Status>()!;
  toast = $state('');
  celebrations = $state<Celebration[]>([]);
  syncing = $state(false);
  lastSync = $state('');

  data: Data = $derived.by(() => {
    const out = Object.fromEntries(KINDS.map((k) => [k, []])) as unknown as Record<string, Row<object>[]>;
    for (const r of this.#recs.values()) out[r.kind]?.push({ ...(r.data as object), id: r.id });
    return out as unknown as Data;
  });
  today = $derived(L.iso(this.now));
  profile: Profile = $derived({ ...L.newProfile, ...this.data.profile[0] });
  region = $derived(L.region(this.profile.region));
  season = $derived(L.season(this.today, this.region));
  sun = $derived(L.sun(this.today, this.region));
  minute = $derived(this.now.getHours() * 60 + this.now.getMinutes());
  /** Whether the week's photo is behind everything. */
  scenic = $derived(['photo', 'blend', 'glass'].includes(this.profile.backdrop));
  dark = $derived(this.profile.theme === 'auto' ? this.minute < this.sun.rise || this.minute > this.sun.set : this.profile.theme === 'dark');
  xp = $derived(L.xp(this.data));
  level = $derived(L.level(this.xp));
  photos = $derived(extra('photos', this.profile.photos, this.level.n));
  scene = $derived(sceneFor(this.today, this.region, this.photos));
  tree = $derived(extra('tree', this.profile.tree, this.level.n));
  ticks = $derived(extra('ticks', this.profile.ticks, this.level.n));
  tint = $derived(this.profile.tint === 'photo' ? `oklch(0.6 0.13 ${this.scene.hue})` : this.profile.tint);
  days = $derived(index(this.data));
  rewards = $derived(L.rewards(this.data, this.today));
  powers = $derived(L.powers(this.data, this.level.n));
  treats = $derived(this.data.treat.toSorted((a, b) => a.level - b.level || a.id.localeCompare(b.id)));
  weight = $derived(L.latestWeight(this.data.body));

  async start() {
    await Promise.all([listen<Rec[]>('changed', (e) => this.#change(() => this.#apply(e.payload))), listen<string>('trouble', (e) => this.say(e.payload))]); // before loading, so no change slips between
    const [status, recs] = await Promise.all([invoke<Status>('status'), invoke<Rec[]>('load')]);
    this.status = status;
    this.#apply(recs);
    this.ready = true;
    setInterval(() => (this.now = new Date()), 10_000);
    document.addEventListener('visibilitychange', () => { this.now = new Date(); this.sync(); }); // leaving too, so the last edit is not stuck here overnight
    this.sync();
    setInterval(() => this.sync(), 60_000);
  }

  #apply(recs: Rec[]) {
    const next = new Map(this.#recs);
    for (const r of recs) r.deleted ? next.delete(r.id) : next.set(r.id, r);
    this.#recs = next;
  }

  /** Runs an edit, then celebrates whatever it reached. */
  #change(edit: () => void) {
    if (!this.ready || !this.profile.toured) return edit();
    const [level, ready] = [this.level.n, Object.fromEntries(this.rewards.map((r) => [r.id, r.got]))];
    edit();
    for (const r of this.rewards) if (r.got > ready[r.id]) this.celebrations.push({ type: 'reward', id: r.id });
    if (this.level.n > level) this.celebrations.push({ type: 'level', level: this.level.n, from: level });
  }

  async #put(recs: Pick<Rec, 'id' | 'kind' | 'data' | 'deleted'>[]) {
    try {
      const saved = await invoke<Rec[]>('put', { recs });
      this.#change(() => this.#apply(saved));
      return true;
    } catch (e) {
      this.say(String(e));
      return false;
    }
  }

  add<K extends keyof Kinds>(kind: K, data: Kinds[K], id = `${kind}:${crypto.randomUUID()}`) {
    if (kind !== 'water' && kind !== 'focus') saved();
    return this.#put([{ id, kind, data, deleted: false }]);
  }
  /** Saves many rows whose ids are already known, leaving out those that did not change. */
  upsert<K extends keyof Kinds>(kind: K, rows: Row<Kinds[K]>[]) {
    const fresh = rows
      .map(({ id, ...data }) => ({ id, kind, data, deleted: false }))
      .filter((r) => JSON.stringify(this.#recs.get(r.id)?.data) !== JSON.stringify(r.data));
    return fresh.length ? this.#put(fresh) : Promise.resolve(true);
  }
  edit<K extends keyof Kinds>(kind: K, row: Row<Kinds[K]>, change: Partial<Kinds[K]>) {
    const { id, ...data } = { ...row, ...change };
    return this.#put([{ id, kind, data, deleted: false }]);
  }
  remove<K extends keyof Kinds>(kind: K, row: Row<Kinds[K]>, what: string) {
    return this.removeAll([{ kind, row }], what);
  }
  async removeAll(gone: { kind: keyof Kinds; row: Row<object> }[], what: string) {
    const recs = gone.map(({ kind, row: { id, ...data } }) => ({ id, kind, data, deleted: true }));
    if (await this.#put(recs)) this.say(`${what} removed`, () => { saved(); this.#put(recs.map((r) => ({ ...r, deleted: false }))); });
  }

  setProfile(change: Partial<Profile>) {
    const next = { ...this.profile, ...change };
    delete (next as Partial<Row<Profile>>).id;
    return this.#put([{ id: 'profile', kind: 'profile', data: next, deleted: false }]);
  }
  /** Keeps the stored targets in step with weight and season, where assistants read them too. */
  refreshTargets() {
    if (!this.profile.toured) return; // an untouched profile must not look newer than the one on another device
    const waterGoal = this.profile.waterOwn || L.waterGoal(this.weight, this.season);
    const activity = L.measured(this.data, this.today).activity || this.profile.activity;
    const kcalGoal = L.calorieGoal({ ...this.profile, activity }, this.weight, this.now.getFullYear());
    if (waterGoal !== this.profile.waterGoal || kcalGoal !== this.profile.kcalGoal) this.setProfile({ waterGoal, kcalGoal });
  }

  #ring(done: boolean) {
    play(done ? note(this.data.task.filter((t) => t.doneOn === this.today).length + this.data.check.filter((c) => c.date === this.today).length) : 'a3');
  }
  toggleTask(t: Row<L.Task>) {
    this.#ring(!t.done);
    return this.edit('task', t, { done: !t.done, doneOn: t.done ? null : this.today });
  }
  toggleHabit(h: Row<L.Habit>, date: string) {
    const id = `check:${h.id}:${date}`, on = L.isChecked(this.data, h.id, date);
    this.#ring(!on);
    const data = { habit: h.id, date, kind: h.kind };
    return this.#put([{ id, kind: 'check', data, deleted: on }]);
  }
  addWater(ml: number, date: string) {
    play('drop', 0, 0.9 + Math.random() * 0.25); // no two drops sound the same
    play('drop', 0.1, 1.3 + Math.random() * 0.2, 0.4);
    return this.add('water', { ml, goal: this.profile.waterGoal, date, time: L.clock(new Date()) });
  }
  async setGoalProgress(g: Row<L.Goal>, progress: number) {
    const done = progress >= g.target;
    const first = done && !g.doneOn;
    if ((await this.edit('goal', g, { progress, doneOn: done ? (g.doneOn ?? this.today) : null })) && first) this.celebrations.push({ type: 'goal', title: g.title });
  }

  undo: (() => void) | null = $state(null);
  #toastTimer = 0;
  say(text: string, undo: (() => void) | null = null) {
    this.toast = text;
    this.undo = undo;
    clearTimeout(this.#toastTimer);
    this.#toastTimer = window.setTimeout(() => (this.toast = ''), 6000);
  }

  async refreshStatus() {
    this.status = await invoke<Status>('status');
  }

  /** Quiet unless the person asked for it. */
  async sync(loud = false) {
    if (!this.status.paired || this.syncing) return;
    this.syncing = true;
    try {
      const n = await invoke<number>('sync_now');
      this.lastSync = L.clock(new Date());
      if (loud) this.say(n ? `Synced, ${n} ${n === 1 ? 'change' : 'changes'} from your laptop` : 'Everything is in step');
    } catch (e) {
      if (loud) this.say(String(e));
    } finally {
      this.syncing = false;
    }
  }
}

export const db = new Planner();
