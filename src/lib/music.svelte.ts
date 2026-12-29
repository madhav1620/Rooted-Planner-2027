import { invoke } from '@tauri-apps/api/core';
import { db } from './db.svelte';
import { nav } from './nav.svelte';

/** What Spotify, or any other player, tells the phone or laptop it is playing. */
export type Track = { title: string; artist: string; app: string; playing: boolean; at: number; length: number; art?: string | null };
type Heard = { allowed: boolean; track: Track | null };

const REST = 5 * 60_000; // a paused song stays long enough to press play again

class Music {
  now = $state.raw<Track | null>(null);
  /** The phone needs notification access before it may ask what is playing. */
  allowed = $state(true);
  #art: string | null = null;
  #key = '';
  #played = 0;

  start() {
    this.look();
    setInterval(() => this.look(), 2000);
    document.addEventListener('visibilitychange', () => this.look());
  }
  async look() {
    if (document.hidden || (!db.status.mobile && nav.view !== 'today' && nav.view !== 'settings')) return;
    try {
      const { allowed, track } = await invoke<Heard>('music', { have: this.#key });
      this.allowed = allowed;
      if (track?.playing) this.#played = Date.now();
      if (!track || Date.now() - this.#played > REST) { this.now = null; return; }
      const key = `${track.title}\n${track.artist}`;
      // The picture only comes along when it is a new song, or was not ready yet.
      if (track.art || key !== this.#key) this.#art = track.art ?? null;
      this.#key = this.#art ? key : '';
      this.now = { ...track, art: this.#art };
    } catch { this.now = null; } // nothing to show is the right answer when the system will not say
  }
  async do(what: 'toggle' | 'next' | 'back' | 'open' | 'allow') {
    if (what === 'toggle' && this.now) this.now = { ...this.now, playing: !this.now.playing };
    try { await invoke('music_do', { what }); } catch (e) { db.say(String(e)); }
    setTimeout(() => this.look(), 350);
  }
}
export const music = new Music();
