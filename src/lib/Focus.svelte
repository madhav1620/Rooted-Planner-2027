<script lang="ts">
  import { CloudRain, Pause, Play, X } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { shower } from './celebrate';
  import { db } from './db.svelte';
  import * as L from './logic';
  import { nav } from './nav.svelte';
  import { notifyAt, stopNotify } from './reminders';
  import { load, play } from './sound';
  import Tick from './Tick.svelte';

  /** Saved as you go, so closing the app never loses a session. `left` is set while paused. */
  type Session = { minutes: number; ends: number; left: number | null; tasks: string[]; rest: boolean };
  const KEY = 'focus';
  let s = $state<Session | null>(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  let minutes = $state(25);
  let chosen = $state<string[]>([]);
  let now = $state(Date.now());
  let rain = $state(false);

  const open = $derived(L.tasksOn(db.data, db.today, db.today).filter((t) => !t.done));
  const mine = $derived(db.data.task.filter((t) => s?.tasks.includes(t.id)));
  const left = $derived(s ? Math.max(0, s.left ?? s.ends - now) : 0);
  const show = $derived(`${Math.floor(Math.ceil(left / 1000) / 60)}:${String(Math.ceil(left / 1000) % 60).padStart(2, '0')}`);

  function set(next: Session | null) {
    s = next;
    next ? localStorage.setItem(KEY, JSON.stringify(next)) : localStorage.removeItem(KEY);
    stopNotify();
    if (next && next.left === null) notifyAt(next.ends, next.rest ? 'Break is over' : 'Focus session done', next.rest ? 'Ready for another?' : 'Take five minutes away from the screen');
  }
  const log = (m: number) => m >= 1 && db.add('focus', { date: db.today, minutes: Math.round(m), label: mine.map((t) => t.title).join(', ') });

  async function finish() {
    const was = s!;
    play('bowl');
    if (was.rest) { set(null); return; }
    set(null); // first, so a slow save cannot count the same session twice
    await log(was.minutes);
    shower();
    db.say(`${was.minutes} minutes of focus. Take a break`);
    set({ minutes: 5, ends: Date.now() + 3e5, left: null, tasks: was.tasks, rest: true });
  }
  function stop() {
    const done = s!.minutes - left / 6e4;
    if (!s!.rest && done >= 1) { log(done); db.say(`${Math.floor(done)} minutes counted`); }
    set(null);
  }
  $effect(() => {
    const t = setInterval(() => { now = Date.now(); if (s && s.left === null && now >= s.ends) finish(); }, 250);
    return () => clearInterval(t);
  });

  $effect(() => {
    if (!rain) return;
    const a = new AudioContext();
    load('rain').then((buffer) => { const src = new AudioBufferSourceNode(a, { buffer, loop: true }); src.connect(a.destination); src.start(); });
    return () => a.close();
  });
  function begin(minutes: number, tasks: string[]) {
    play('bowl');
    now = Date.now();
    set({ minutes, ends: now + minutes * 6e4, left: null, tasks, rest: false });
  }
  $effect(() => {
    const b = nav.begin;
    if (!b) return;
    nav.begin = null;
    untrack(() => { if (s && !s.rest) db.say('A focus session is already running'); else begin(b.minutes, b.task ? [b.task] : []); });
  });

  let el: HTMLElement;
  $effect(() => { el.focus(); return nav.over(() => (nav.focus = false)); });
</script>

<div class="focus" role="dialog" aria-modal="true" aria-label="Focus mode" tabindex="-1" bind:this={el}>
  <img src={db.scene.src} alt="" />
  <div class="veil"></div>
  <div class="tools"><button class="icon" aria-label="Rain sound" aria-pressed={rain} onclick={() => (rain = !rain)}><CloudRain size={22} /></button><button class="icon" aria-label="Leave focus mode" onclick={() => (nav.focus = false)}><X size={22} /></button></div>
  <div class="inner">
    {#if s}
      <div class="clock lens"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="93" /><circle class="fill" cx="100" cy="100" r="93" pathLength="1" stroke-dasharray="{Math.max(0.001, left / (s.minutes * 6e4))} 2" /></svg>
        <p class="time" role="timer">{show}</p><p>{s.rest ? 'Break' : s.left === null ? 'Only this' : 'Paused'}</p></div>
      {#if !s.rest && mine.length}<ul>{#each mine as t (t.id)}<li class:done={t.done}><Tick done={t.done} label={t.title} onclick={() => db.toggleTask(t)} />{t.title}</li>{/each}</ul>{/if}
      <div class="row">
        {#if s.left === null}<button class="btn" onclick={() => set({ ...s!, left })}><Pause size={18} />Pause</button>{:else}<button class="btn main" onclick={() => set({ ...s!, ends: Date.now() + s!.left!, left: null })}><Play size={18} />Carry on</button>{/if}
        <button class="btn" onclick={stop}>{s.rest ? 'Skip break' : 'End now'}</button>
      </div>
    {:else}
      <h1>What’s the one thing?</h1>
      {#if open.length}<ul>{#each open as t (t.id)}<li><label><input type="checkbox" value={t.id} bind:group={chosen} />{t.title}</label></li>{/each}</ul>{:else}<p>No to-dos left today</p>{/if}
      <div class="choices" role="group" aria-label="Length">{#each [15, 25, 45, 60, 90] as m}<button aria-pressed={minutes === m} onclick={() => (minutes = m)}>{m} min</button>{/each}</div>
      <button class="btn main start" onclick={() => { begin(minutes, chosen); chosen = []; }}><Play size={19} fill="currentColor" />Start</button>
    {/if}
  </div>
</div>

<style>
  :global(html:has([aria-label='Focus mode'])) { overflow: hidden; }
  .focus { position: fixed; inset: 0; background: #0f2027; z-index: 40; color: #f2f7f8; overflow: hidden; outline: none; --soft: #d5e0e3; --fill: #ffffff24; --line: #ffffff38; --ink: #fff; --accent: #f6d489; --on-accent: #22303a; --chip: #ffffff2b; }
  .focus { animation: enter 0.6s var(--ease); } @keyframes enter { from { opacity: 0; } }
  .focus > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: drift 60s ease-in-out infinite alternate; } @keyframes drift { to { scale: 1.12; } }
  :global([data-phone]) .focus > img { animation: none; } /* a still picture lets the phone rest for the whole session */
  .veil { position: absolute; inset: 0; background: linear-gradient(#04121ab3, #04121a80 50%, #04121ab3); }
  .clock { width: min(330px, 78vw); aspect-ratio: 1; border-radius: 50%; display: grid; place-content: center; background: #ffffff1a; } .clock svg { position: absolute; inset: 0; rotate: -90deg; } .clock circle { fill: none; stroke: #ffffff2e; stroke-width: 5; } .clock .fill { stroke: var(--accent); stroke-linecap: round; transition: stroke-dasharray 0.3s linear; }
  .tools { position: absolute; right: 18px; top: calc(16px + var(--safe-t)); z-index: 1; display: flex; } .tools [aria-pressed='true'] { background: var(--accent); color: var(--on-accent); }
  .inner { position: relative; height: 100%; overflow-y: auto; display: grid; place-content: safe center; justify-items: center; gap: 22px; padding: 74px 22px calc(30px + var(--safe-b)); text-align: center; }
  .time { font: 640 clamp(4rem, 19vw, 5.6rem)/1.1 var(--display); letter-spacing: -0.045em; font-variant-numeric: tabular-nums; }
  ul { display: grid; gap: 4px; text-align: left; width: min(420px, 86vw); } li { display: flex; align-items: center; } li.done { opacity: 0.65; text-decoration: line-through; }
  label { display: flex; align-items: center; gap: 12px; padding: 11px 14px; border-radius: 14px; background: var(--fill); width: 100%; min-height: 48px; cursor: pointer; overflow-wrap: anywhere; } label input { width: 20px; height: 20px; accent-color: var(--accent); flex: none; }
  .choices { justify-content: center; } .start { min-height: 54px; padding-inline: 34px; font-size: 1.05rem; }
</style>
