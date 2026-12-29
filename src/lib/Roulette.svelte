<script lang="ts">
  import { untrack } from 'svelte';
  import { Ellipsis, Timer, X } from '@lucide/svelte';
  import { sector } from './logic';
  import { nav, PAGES } from './nav.svelte';
  import { play } from './sound';

  /** `facing` is the way the wheel opens, in degrees: 0 to the right, -90 up. */
  let { facing, here }: { facing: number; here: boolean } = $props();
  const STOPS: [string, typeof Timer, () => void][] = [...PAGES.slice(4).map(([id, name, Icon]) => [name, Icon, () => nav.go(id)] as [string, typeof Timer, () => void]), ['Focus', Timer, () => (nav.focus = true)]];
  const turn = (i: number) => facing - 67.5 + i * 45;

  let more: HTMLButtonElement, wheel: HTMLElement;
  let open = $state(false), aim = $state(-1), x = $state(0), y = $state(0);
  /** The one finger or mouse button that is steering. */
  let down: { id: number; x: number; y: number; timer: number; moved: boolean } | null = null, held = false, onWheel = false;

  function show(keys = false) {
    if (open) return;
    const r = more.getBoundingClientRect();
    [x, y, aim, open] = [r.left + r.width / 2, r.top + r.height / 2, -1, true];
    wheel.showPopover();
    play('glass');
    if (keys) wheel.querySelector<HTMLElement>('.stop')!.focus();
  }
  function hide() {
    if (down) { clearTimeout(down.timer); held = true; } // the click that ends this press must do nothing
    down = null;
    if (!open) return;
    [open, aim] = [false, -1];
    if (wheel.contains(document.activeElement)) more.focus({ preventScroll: true });
    wheel.hidePopover();
  }
  function pick(i: number) { hide(); play('wood', 0, 1.26); STOPS[i][2](); }
  /** What a point on the screen aims at. Past the wheel's edge is nothing. */
  const aimAt = (e: MouseEvent) => (Math.hypot(e.clientX - x, e.clientY - y) > 168 ? -1 : sector(e.clientX - x, e.clientY - y, facing));
  function turnTo(i: number) { if (i !== aim && i >= 0) play('wood', 0, 1.9, 0.3); aim = i; }

  // Tap it and tap a page, or hold it, slide towards a page and let go. Letting go anywhere else closes it.
  function press(e: PointerEvent, inside: boolean) {
    if (e.button || !e.isPrimary || down) return;
    [held, onWheel] = [false, inside];
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, timer: inside ? 0 : window.setTimeout(() => { held = true; show(); }, 220) };
    if (inside) turnTo(aimAt(e));
  }
  function slide(e: PointerEvent) {
    if (down && e.pointerId !== down.id) return;
    if (down && !down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) {
      down.moved = true;
      clearTimeout(down.timer);
      if (!open) { held = true; show(); }
    }
    if (open && (down || e.pointerType === 'mouse')) turnTo(aimAt(e));
  }
  function release(e: PointerEvent) {
    if (!down || e.pointerId !== down.id) return;
    const { moved } = down;
    clearTimeout(down.timer);
    down = null;
    if (open && moved) choose(e);
  }
  function choose(e: MouseEvent) {
    const i = aimAt(e);
    if (i >= 0) pick(i); else hide();
  }
  // Another page or a session opened some other way, such as the phone's back button.
  $effect(() => { void [nav.view, nav.focus]; untrack(hide); });
  $effect(() => { if (open) return nav.over(hide); });
</script>

<svelte:window onkeydown={(e) => { if (open && e.key === 'Escape') hide(); }} onresize={hide} onblur={hide} />
<!-- The click after a hold is that same press ending, so it must not close what the hold opened. -->
<button bind:this={more} class="more" data-tour="more" aria-label="More" aria-haspopup="menu" aria-expanded={open} aria-current={here ? 'page' : undefined}
  onpointerdown={(e) => press(e, false)} onpointermove={slide} onpointerup={release} onpointercancel={hide} oncontextmenu={(e) => e.preventDefault()}
  onclick={(e) => { if (!e.detail || !held) show(!e.detail); held = false; }}><Ellipsis size={22} /><b>More</b></button>

<!-- The wheel takes every press itself. Its buttons only answer the keyboard and screen readers, whose clicks carry no count.
  A tap waits for its click: closing any sooner would drop that click on whatever is underneath. -->
<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div bind:this={wheel} class="roulette" class:open popover="manual" onpointerdown={(e) => press(e, true)} onpointermove={slide} onpointerup={release} onpointercancel={hide} onclick={(e) => { if (e.detail && open && onWheel) choose(e); }} onwheel={(e) => e.preventDefault()} oncontextmenu={(e) => e.preventDefault()} ondragstart={(e) => e.preventDefault()}>
  <div class="wheel" style:left="{x}px" style:top="{y}px" role="menu" aria-label="More pages">
    <div class="disc" aria-hidden="true"><i class="rim"></i></div>
    <i class="wedge" class:on={aim >= 0} style:rotate="{turn(Math.max(0, aim))}deg" aria-hidden="true"></i>
    {#each STOPS as [name, Icon], i}
      {@const a = (turn(i) * Math.PI) / 180}
      <button role="menuitem" class="stop" class:on={aim === i} style:--x="{Math.cos(a) * 84}px" style:--y="{Math.sin(a) * 84}px" style:--i={i} onfocus={() => (aim = i)} onclick={(e) => { if (!e.detail) pick(i); }}><Icon size={22} />{name}</button>
    {/each}
    <button class="hub" aria-label="Close" onclick={(e) => { if (!e.detail) hide(); }}><X size={22} /></button>
  </div>
</div>

<style>
  .more { touch-action: none; user-select: none; -webkit-user-select: none; }
  .roulette { touch-action: none; user-select: none; -webkit-user-select: none; pointer-events: none; position: fixed; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; overflow: hidden; background: none; color: #1f2c4a; opacity: 0; transition: opacity 0.22s, display 0.22s allow-discrete, overlay 0.22s allow-discrete; }
  .roulette.open { opacity: 1; pointer-events: auto; } @starting-style { .roulette.open { opacity: 0; } }
  /* The page falls out of focus behind it. A phone gets its painted blur instead of a live one. */
  .roulette::before { content: ''; position: absolute; inset: 0; background: #0b1a2f3d; backdrop-filter: blur(9px); } :global([data-phone]) .roulette::before { backdrop-filter: none; background: linear-gradient(#0b1a2f59 0 0), var(--frost) center / cover; opacity: 0.86; }
  .wheel { position: absolute; width: 0; height: 0; }
  .wheel > * { position: absolute; }
  .disc, .wedge { left: -124px; top: -124px; width: 248px; height: 248px; border-radius: 50%; }
  .disc { background: radial-gradient(circle at 34% 14%, #ffffffe6, #fff0 36%), radial-gradient(circle, #ffffff99 24%, #ffffff1a 56%, #ffffff66), conic-gradient(#fbbfe2f0, #cdbbfff0, #aecfffee, #aeeedcee, #fde6aef0, #fbbfe2f0); box-shadow: inset 0 2px 2px #fff, inset 0 -18px 34px -14px #ffffffd9, inset 0 0 0 1px #ffffffb3, 0 24px 60px #0b1a2f73, 0 0 44px #cdbcff73; }
  .rim { position: absolute; inset: 7px; border-radius: 50%; background: repeating-conic-gradient(#8f86c480 0 1.2deg, #0000 1.2deg 9deg); mask: radial-gradient(closest-side, #0000 calc(100% - 7px), #000 calc(100% - 6px)); }
  .wedge { opacity: 0; background: conic-gradient(from 67.5deg, #ffffffe6 45deg, #0000 0); mask: radial-gradient(closest-side, #0000 36%, #000 37% 92%, #0000 93%); transition: rotate 0.35s var(--ease), opacity 0.2s; } .wedge.on { opacity: 1; }
  .stop { left: -31px; top: -31px; width: 62px; height: 62px; border-radius: 50%; display: grid; place-items: center; align-content: center; gap: 2px; font-size: 0.68rem; font-weight: 660; translate: var(--x) var(--y); transition: scale 0.4s var(--spring); } .stop:is(.on, :focus-visible) { scale: 1.16; } .stop:active { scale: 0.94; }
  .hub { left: -27px; top: -27px; width: 54px; height: 54px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(#fff, #ffffff8c); box-shadow: inset 0 1px 1px #fff, inset 0 0 0 1px #fff, 0 5px 16px #0b1a2f40; transition: scale 0.4s var(--spring); } .hub:active { scale: 0.9; }
  .roulette.open .disc { animation: spin 0.8s var(--spring); } @keyframes spin { from { rotate: -230deg; scale: 0.2; } }
  .roulette.open .stop { animation: out 0.6s calc(var(--i) * 0.035s) var(--spring) backwards; } @keyframes out { from { translate: 0 0; scale: 0.2; opacity: 0; } }
  .roulette.open .hub { animation: hub 0.5s var(--spring); } @keyframes hub { from { scale: 0.4; rotate: -90deg; } }
</style>
