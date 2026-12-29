import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { db } from './db.svelte';
import { short, type Kinds, type Row } from './logic';
import { nav, type View } from './nav.svelte';
import { setSound } from './sound';

type Line = { role: 'user' | 'assistant'; text: string; did?: string[] };

const DID: Record<string, string> = {
  add_task: 'Added a to-do', update_task: 'Changed a to-do', check_habit: 'Updated a habit', log_food: 'Logged food', log_water: 'Logged water',
  log_workout: 'Logged a workout', log_weight: 'Logged your weight', add_goal: 'Added a goal', add_treat: 'Added a treat', update_goal: 'Updated a goal',
  add_habit: 'Added a habit', update_habit: 'Changed a habit', write_journal: 'Wrote in your journal', change_settings: 'Changed your settings', open_page: 'Opened a page', start_focus: 'Started a focus timer',
};

type Kind = keyof Kinds;
type Screen = { delete?: { id: string; kind: Kind }; open?: View; focus?: { minutes: number; task: string | null }; sounds?: boolean };

/** What a row is called when asking about it. */
export function label(kind: Kind, r: Partial<Record<string, unknown>>) {
  const on = r.date ? `, ${short(r.date as string)}` : '';
  if (kind === 'water') return `${r.ml} ml of water${on}`;
  if (kind === 'workout') return `${r.type}, ${r.minutes} min${on}`;
  if (kind === 'focus') return `${r.minutes} minutes of focus${on}`;
  if (kind === 'body') return `Measurements${on}`;
  if (kind === 'journal') return `Journal entry${on}`;
  return `${r.title ?? r.name}${on}`;
}

/** Kept while the app is open, so you can leave the page and come back. */
class Chat {
  lines = $state<Line[]>([]);
  busy = $state(false);
  /** Rows an assistant wants gone. Only the person's own press deletes them. */
  asks = $state<{ kind: Kind; row: Row<object>; what: string }[]>([]);

  /** Carries out what an assistant asked this device to show. */
  screen(s: Screen) {
    const box = document.getElementById('chat');
    if (s.sounds !== undefined) setSound(s.sounds);
    if (s.delete) {
      const { id, kind } = s.delete, row = db.data[kind].find((r) => r.id === id);
      if (row && !this.asks.some((a) => a.row.id === id)) this.asks.push({ kind, row, what: label(kind, row) });
      if (row && !box?.matches(':popover-open')) box?.showPopover();
    }
    if (s.open || s.focus) box?.hidePopover();
    if (s.open) { nav.focus = false; nav.go(s.open); }
    if (s.focus) { nav.begin = s.focus; nav.focus = true; }
  }
  /** Other AI apps reach the screen this way. */
  start() { return listen<Screen>('screen', (e) => this.screen(e.payload)); }
  answer(yes: boolean) {
    if (yes) db.removeAll(this.asks, this.asks.length === 1 ? this.asks[0].what : `${this.asks.length} things`);
    this.asks = [];
  }

  async send(text: string) {
    this.lines.push({ role: 'user', text });
    this.busy = true;
    try {
      const messages = this.lines.map(({ role, text }) => ({ role, text }));
      const far = db.status.ai.provider === 'laptop'; // it works on the laptop's copy, so match the two before and after
      if (far) await db.sync();
      const r = await invoke<{ text: string; did: string[]; screen?: Screen[] }>('chat', { messages });
      if (far) await db.sync();
      db.refreshTargets(); // weight, height or aim may have changed
      this.lines.push({ role: 'assistant', text: r.text, did: [...new Set(r.did.map((d) => DID[d]).filter(Boolean))] });
      r.screen?.forEach((s) => this.screen(s));
      return true;
    } catch (e) {
      this.lines.pop();
      db.say(String(e));
      return false;
    } finally {
      this.busy = false;
    }
  }
}
export const chat = new Chat();
