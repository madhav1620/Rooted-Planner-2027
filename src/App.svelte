<script lang="ts">
  import { onBackButtonPress } from '@tauri-apps/api/app';
  import { invoke } from '@tauri-apps/api/core';
  import { flushSync, untrack } from 'svelte';
  import Bubble from './lib/Bubble.svelte';
  import { chat } from './lib/chat.svelte';
  import Celebration from './lib/Celebration.svelte';
  import { db } from './lib/db.svelte';
  import Dock from './lib/Dock.svelte';
  import Focus from './lib/Focus.svelte';
  import { startGlass } from './lib/glass';
  import { music } from './lib/music.svelte';
  import { nav } from './lib/nav.svelte';
  import { startSound } from './lib/sound';
  import { startReminders } from './lib/reminders';
  import Panes from './lib/Panes.svelte';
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
  const tune = $derived(!!music.now);
  let broken = $state('');
  let shown = $state(nav.view);
  const Page = $derived(shown === 'today' && db.status.mobile ? Home : VIEW[shown]);
  // Building a page takes a moment. A frame later, so the tab bar answers the finger first.
  $effect(() => {
    const next = nav.view;
    if (next === untrack(() => shown)) return;
    const frame = requestAnimationFrame(() => setTimeout(() => { shown = next; flushSync(); scrollTo(0, 0); arrive(); }));
    return () => cancelAnimationFrame(frame);
  });

  let main = $state<HTMLElement>();
  /** The page and its glass arrive as one piece. A dozen cards moving apart cost most of a second. */
  const arrive = () => {
    if (!main || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    main.animate([{ opacity: 0, translate: '0 22px' }, {}], { duration: 380, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' });
  };

  db.start().then(() => {
    startGlass(db.status.mobile);
    startSound();
    music.start();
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

  // Only while something is open. The rest of the time Android goes back a page or leaves the app by itself.
  $effect(() => {
    if (!nav.covered || !db.status.mobile) return; // in this order, as the status is not there at first
    const on = onBackButtonPress(() => nav.back());
    return () => { on.then((l) => l.unregister()); };
  });

  // Before the page is built, or the browser works out every style twice.
  $effect.pre(() => {
    const d = document.documentElement.dataset;
    d.theme = db.dark ? 'dark' : 'light';
    d.backdrop = db.scenic ? db.profile.backdrop : 'colour';
    if (db.profile.tint !== 'photo') d.tinted = ''; else delete d.tinted;
    if (db.profile.backdrop === 'plain') d.plain = ''; else delete d.plain;
    if (db.ticks) d.ticks = db.ticks; else delete d.ticks;
    if (tune) d.player = ''; else delete d.player;
    document.documentElement.style.setProperty('--tint', db.tint);
  });
  // Two frames later the page is on the screen, and Android can take the opening icon away.
  $effect(() => {
    if (!db.ready || !db.status.mobile) return;
    const dark = db.dark || nav.focus || db.scenic;
    requestAnimationFrame(() => requestAnimationFrame(() => invoke('set_bars', { dark })));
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
    <!-- Chromium can keep an animated element's old inherited colours. A change on the element itself makes it look again. -->
    <main bind:this={main} style:--look={`${db.tint} ${db.dark} ${db.profile.backdrop}`}>{#if db.scenic}<Panes />{/if}{#key shown}<Page />{/key}</main>
    <Bubble />
    {#if nav.focus}<Focus />{/if}
    {#if nav.tour}<Tour />{:else}<Celebration />{/if}
  {/if}
{/if}
<div class="toast" role="status" class:on={db.toast}>{#if db.toast}<span class="grow">{db.toast}</span>{#if db.undo}<button onclick={() => { db.undo?.(); db.toast = ''; }}>Undo</button>{/if}{/if}</div>

<style>
  main { position: relative; z-index: 0; min-height: 100dvh; padding-inline: 82px; }
  .toast { position: fixed; left: 50%; bottom: calc(26px + var(--safe-b)); translate: -50% 40px; scale: 0.8; opacity: 0; pointer-events: none; width: max-content; max-width: min(520px, calc(100vw - 32px)); display: flex; align-items: center; gap: 16px; padding: 12px 20px; border-radius: 24px; background: #0f2028e6; color: #f1f6f7; box-shadow: inset 0 1px 0 #ffffff40, 0 10px 30px #0005; z-index: 80; transition: translate 0.5s var(--spring), scale 0.5s var(--spring), opacity 0.2s; } .toast.on { translate: -50% 0; scale: 1; opacity: 1; pointer-events: auto; } .toast button { font-weight: 700; color: #f6d489; min-height: 32px; }
  @media (max-width: 860px) {
    main { padding-inline: 0; will-change: translate, opacity; } /* a phone drops frames if it has to lift the page afresh each time */
    main:has(:global(.finder)) { will-change: auto; } /* or the scanner fills the page and not the screen */
    .toast { bottom: calc(90px + var(--safe-b)); }
  }
</style>
