import { untrack } from 'svelte';
import { CalendarDays, HeartPulse, House, Mic, Settings, Sprout, Utensils } from '@lucide/svelte';

export type View = 'today' | 'plan' | 'food' | 'body' | 'journal' | 'progress' | 'settings';
export const PAGES: [View, string, typeof House][] = [['today', 'Today', House], ['plan', 'Plan', CalendarDays], ['food', 'Food', Utensils], ['journal', 'Journal', Mic], ['body', 'Body', HeartPulse], ['progress', 'Progress', Sprout], ['settings', 'Settings', Settings]];

class Nav {
  view = $state<View>('today');
  focus = $state(false);
  /** A session an assistant was asked to start. */
  begin = $state<{ minutes: number; task: string | null } | null>(null);
  tour = $state(false);
  /** What closes each thing that is open over the page, the newest last. */
  #over = $state.raw<(() => void)[]>([]);
  covered = $derived(this.#over.length > 0);
  constructor() {
    history.replaceState('today', '');
    // The phone's back button walks through the history.
    addEventListener('popstate', (e) => { this.view = e.state ?? 'today'; this.focus = false; });
  }
  /** For an effect or a job that opens something: the phone's back button calls `close`. Returns what to call once it is closed. */
  over(close: () => void) {
    untrack(() => (this.#over = [...this.#over, close]));
    return () => { this.#over = this.#over.filter((c) => c !== close); };
  }
  back() { this.#over.at(-1)?.(); }
  go(view: View) {
    if (view !== this.view) history.pushState(view, '');
    this.view = view;
  }
}
export const nav = new Nav();
