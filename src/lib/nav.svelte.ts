import { CalendarDays, HeartPulse, House, Mic, Settings, Sprout, Utensils } from '@lucide/svelte';

export type View = 'today' | 'plan' | 'food' | 'body' | 'journal' | 'progress' | 'settings';
export const PAGES: [View, string, typeof House][] = [['today', 'Today', House], ['plan', 'Plan', CalendarDays], ['food', 'Food', Utensils], ['journal', 'Journal', Mic], ['body', 'Body', HeartPulse], ['progress', 'Progress', Sprout], ['settings', 'Settings', Settings]];

class Nav {
  view = $state<View>('today');
  focus = $state(false);
  /** A session an assistant was asked to start. */
  begin = $state<{ minutes: number; task: string | null } | null>(null);
  tour = $state(false);
  constructor() {
    history.replaceState('today', '');
    // The phone's back button walks through the history.
    addEventListener('popstate', (e) => { this.view = e.state ?? 'today'; this.focus = false; });
  }
  go(view: View) {
    if (view !== this.view) history.pushState(view, '');
    this.view = view;
  }
}
export const nav = new Nav();
