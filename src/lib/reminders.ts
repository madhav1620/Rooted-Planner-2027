import { invoke } from '@tauri-apps/api/core';
import { cancel, cancelAll, createChannel, Importance, isPermissionGranted, requestPermission, Schedule, sendNotification } from '@tauri-apps/plugin-notification';
import { db } from './db.svelte';
import { addDays, clock, iso, reminders } from './logic';

const FOCUS = 1; // reserved id, everything else counts up from 100
const DAYS = 7; // the phone keeps reminding for a week without being opened
let focusTimer = 0;

export async function allowNotifications() {
  if (!(await isPermissionGranted()) && (await requestPermission()) !== 'granted') return false;
  if (db.status.mobile) {
    await createChannel({ id: 'rooted', name: 'Reminders', importance: Importance.High });
    soon();
  }
  return true;
}

export function notifyAt(at: number, title: string, body: string) {
  if (db.status.mobile) sendNotification({ id: FOCUS, channelId: 'rooted', icon: 'ic_sprout', title, body, schedule: Schedule.at(new Date(at), false, true) });
  else focusTimer = window.setTimeout(() => sendNotification({ title, body }), Math.max(0, at - Date.now()));
}
export function stopNotify() {
  if (db.status.mobile) cancel([FOCUS]).catch(() => {});
  else clearTimeout(focusTimer);
}

/** Phone: hands the coming week to Android, which reminds even while Rooted is closed. */
let planned = '';
async function schedule() {
  const now = new Date();
  const all = Array.from({ length: DAYS }, (_, i) => reminders(db.data, db.profile, addDays(iso(now), i))).flat()
    .map((r) => ({ ...r, at: new Date(`${r.date}T${r.time}:00`) })).filter((r) => r.at > now);
  const key = JSON.stringify(all);
  if (key === planned || !(await isPermissionGranted())) return;
  await cancelAll(); // not pending(), which comes back empty in release builds. Leaves the focus timer, which is not stored.
  // Only `batch` with `sourceJson` is remembered by the plugin, which cancelling and phone restarts depend on.
  await invoke('plugin:notification|batch', { notifications: all.map((r, i) => {
    const n = { id: 100 + i, channelId: 'rooted', icon: 'ic_sprout', title: r.title, body: r.body, autoCancel: true, schedule: Schedule.at(r.at, false, true) };
    return { ...n, sourceJson: JSON.stringify(n) };
  }) });
  planned = key;
}

/** Laptop: Rooted stays in the tray and checks the clock itself. */
let checked = clock(new Date()), checkedOn = iso(new Date());
function check() {
  const now = new Date(), [day, time] = [iso(now), clock(now)];
  // After sleep or midnight, start fresh instead of firing everything that was missed.
  if (day === checkedOn && time > checked && +time.slice(0, 2) * 60 + +time.slice(3) - (+checked.slice(0, 2) * 60 + +checked.slice(3)) <= 15)
    for (const r of reminders(db.data, db.profile, day)) if (r.time > checked && r.time <= time) sendNotification({ title: r.title, body: r.body });
  [checked, checkedOn] = [time, day];
}

let timer = 0;
function soon() {
  clearTimeout(timer);
  timer = window.setTimeout(() => schedule().catch((e) => db.say(`Reminders could not be set: ${e}`)), 1500);
}
/** On the phone, returns what to call when the planner changes. */
export function startReminders() {
  if (db.status.mobile) return soon;
  setInterval(check, 20_000);
}
