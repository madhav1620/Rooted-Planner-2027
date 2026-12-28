import { invoke } from '@tauri-apps/api/core';
import { db } from './db.svelte';
import type { Vital, Workout } from './logic';

type Reading = { days: Vital[]; weights: { date: string; weight: number }[]; workouts: (Workout & { id: string })[] };

/** Copies the last two weeks from Health Connect. `ask` may open its permission screen. */
export async function readWatch(ask: boolean) {
  const r = await invoke<Reading>('read_watch', { days: 14, ask });
  await db.upsert('vital', r.days.map((d) => ({ ...d, id: `vital:${d.date}:watch` })));
  await db.upsert('body', r.weights.map((w) => ({ ...w, id: `body:${w.date}:watch` })));
  await db.upsert('workout', r.workouts.map(({ id, ...w }) => ({ ...w, id: `workout:watch:${id}` })));
  db.refreshTargets(); // steps decide how active you are
  return r.days.length;
}
