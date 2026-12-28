<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { flushSync, untrack } from 'svelte';
  import Bubble from './lib/Bubble.svelte';
  import { chat } from './lib/chat.svelte';
  import Celebration from './lib/Celebration.svelte';
  import { db } from './lib/db.svelte';
  import Dock from './lib/Dock.svelte';
  import Focus from './lib/Focus.svelte';
  import { startGlass } from './lib/glass';
  import { nav } from './lib/nav.svelte';
  import { startSound } from './lib/sound';
  import { startReminders } from './lib/reminders';
  import Scene from './lib/Scene.svelte';
  import Tour from './lib/Tour.svelte';
  import { readWatch } from './lib/watch';
  import Welcome from './lib/Welcome.svelte';
  import Body from './views/Body.svelte';
  import Food from './views/Food.svelte';
  import Home from './views/Home.svelte';
  import Journal from './views/Journal.svelte';
  import Plan from './views/Plan.svelte';
  import Progress from './views/Progress.svelte';
  import Settings from './views/Settings.svelte';
  import Today from './views/Today.svelte';

  const VIEW = { today: Today, plan: Plan, food: Food, body: Body, journal: Journal, progress: Progress, settings: Settings };
  let broken = $state('');
  let shown = $state(nav.view);
  const Page = $derived(shown === 'today' && db.status.mobile ? Home : VIEW[shown]);
  // Building a page takes a moment. A frame later, so the tab bar answers the finger first.
  $effect(() => {
    const next = nav.view;
    if (next === untrack(() => shown)) return;
    const frame = requestAnimationFrame(() => setTimeout(() => { shown = next; flushSync(); scrollTo(0, 0); }));
    return () => cancelAnimationFrame(frame);
  });

  db.start().then(() => {
    startGlass(db.status.mobile);
    startSound();
    chat.start();
    const again = startReminders();
    db.refreshTargets();
    if (again) $effect.root(() => { $effect(() => { void [db.data, db.profile, db.today]; again(); }); });
    if (db.status.mobile) {
      const refresh = () => { if (!document.hidden) readWatch(false).catch(() => {}); }; // quiet: it only fails when nothing is connected yet
      refresh();
      document.addEventListener('visibilitychange', refresh);
    }
    if (localStorage.getItem('focus')) nav.focus = true;
  }, (e) => (broken = String(e)));

  $effect(() => {
    const d = document.documentElement.dataset;
    d.theme = db.dark ? 'dark' : 'light';
    d.backdrop = db.profile.backdrop;
    document.documentElement.style.setProperty('--tint', db.tint);
    if (db.ready && db.status.mobile) invoke('set_bars', { dark: db.dark || nav.focus || db.profile.backdrop !== 'colour' });
  });
</script>

<svelte:window onblur={() => (document.documentElement.dataset.away = '')} onfocus={() => delete document.documentElement.dataset.away} />
{#if broken}
  <main class="page"><h1>Rooted could not open your data</h1><p>{broken}</p><p class="soft">Your files are untouched. Close Rooted, check that the disk is not full, and open it again.</p></main>
{:else if db.ready}
  <Scene />
  {#if !db.profile.toured}
    <Welcome />
  {:else}
    <Dock />
    <main>{#key shown}<Page />{/key}</main>
    <Bubble />
    {#if nav.focus}<Focus />{/if}
    {#if nav.tour}<Tour />{:else}<Celebration />{/if}
  {/if}
{/if}
<div class="toast" role="status" class:on={db.toast}>{#if db.toast}<span class="grow">{db.toast}</span>{#if db.undo}<button onclick={() => { db.undo?.(); db.toast = ''; }}>Undo</button>{/if}{/if}</div>

<style>
  main { min-height: 100dvh; padding-inline: 82px; }
  .toast { position: fixed; left: 50%; bottom: calc(26px + var(--safe-b)); translate: -50% 40px; scale: 0.8; opacity: 0; pointer-events: none; width: max-content; max-width: min(520px, calc(100vw - 32px)); display: flex; align-items: center; gap: 16px; padding: 12px 20px; border-radius: 24px; background: #0f2028e6; color: #f1f6f7; box-shadow: inset 0 1px 0 #ffffff40, 0 10px 30px #0005; z-index: 80; transition: translate 0.5s var(--spring), scale 0.5s var(--spring), opacity 0.2s; } .toast.on { translate: -50% 0; scale: 1; opacity: 1; pointer-events: auto; } .toast button { font-weight: 700; color: #f6d489; min-height: 32px; }
  @media (max-width: 860px) {
    main { padding-inline: 0; }
    .toast { bottom: calc(90px + var(--safe-b)); }
  }
</style>
