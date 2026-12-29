<script lang="ts">
  import { Music2, Pause, Play, SkipBack, SkipForward } from '@lucide/svelte';
  import { db } from './db.svelte';
  import { music } from './music.svelte';

  let { mini = false }: { mini?: boolean } = $props();
  const t = $derived(music.now);
  const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
</script>

{#if t}
  <div class="player" class:slim={mini} role="group" aria-label="Music">
    <button class="art" aria-label="Open {db.status.mobile ? t.app : 'Spotify'}" onclick={() => music.do('open')}>{#if t.art}<img src={t.art} alt="" />{:else}<Music2 size={mini ? 20 : 30} />{/if}</button>
    <div class="what"><strong>{t.title}</strong><span>{t.artist || t.app}</span></div>
    <div class="keys">
      {#if !mini}<button aria-label="Previous song" onclick={() => music.do('back')}><SkipBack size={20} fill="currentColor" /></button>{/if}
      <button class="play" aria-label={t.playing ? 'Pause' : 'Play'} onclick={() => music.do('toggle')}>{#if t.playing}<Pause size={mini ? 20 : 24} fill="currentColor" />{:else}<Play size={mini ? 20 : 24} fill="currentColor" />{/if}</button>
      <button class="next" aria-label="Next song" onclick={() => music.do('next')}><SkipForward size={20} fill="currentColor" /></button>
    </div>
    {#if !mini && t.length > 0}<div class="time num"><span>{time(Math.min(t.at, t.length))}</span><i><b style:width="{Math.min(100, (t.at / t.length) * 100)}%"></b></i><span>{time(t.length)}</span></div>{/if}
  </div>
{/if}

<style>
  .player { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px 16px; }
  .art { width: 72px; height: 72px; padding: 0; border-radius: 18px; overflow: hidden; display: grid; place-items: center; color: #fff; background: linear-gradient(140deg, #5db7ff, #2468d8); box-shadow: inset 0 0 0 1px #ffffff59, 0 10px 24px -6px #0b2f73a6; transition: scale 0.5s var(--spring); } .art:active { scale: 0.93; }
  img { width: 100%; height: 100%; object-fit: cover; }
  .what { display: grid; gap: 2px; } .what > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } strong { font: 680 1.1rem/1.25 var(--display); letter-spacing: -0.015em; } .player:not(.slim) strong { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow-wrap: anywhere; } .what span { opacity: 0.85; font-size: 0.9rem; }
  /* The three buttons do one job, so they are one piece of glass. */
  .keys { display: flex; align-items: center; padding: 4px; border-radius: 30px; background: linear-gradient(#ffffff66, #ffffff26); box-shadow: inset 0 1px 1px #ffffffb3, inset 0 0 0 1px #ffffff33, 0 6px 18px -6px #0b2f7380; }
  .keys button { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; transition: scale 0.5s var(--spring), background-color 0.2s; } .keys button:hover { background: #ffffff33; } .keys button:active { scale: 0.86; }
  .player:not(.slim) .play { width: 52px; height: 52px; background: #fff; color: #17479c; box-shadow: inset 0 -8px 12px -8px #8fc1ff, 0 4px 12px #0b2f7359; }
  .time { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; font-size: 0.76rem; } .time i { flex: 1; height: 6px; border-radius: 3px; background: #ffffff47; overflow: hidden; } .time b { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, #bfe3ff, #fff); }
  .slim { height: 58px; gap: 10px; padding: 0 7px; } .slim .art { width: 44px; height: 44px; border-radius: 22px; } .slim strong { font-size: 0.92rem; } .slim .what span { font-size: 0.78rem; } .slim .keys { padding: 0; background: none; box-shadow: none; }
  :global(.mini.small) :is(.what span, .next) { display: none; }
  @media (max-width: 420px) { .player:not(.slim) .art { width: 60px; height: 60px; border-radius: 16px; } .player:not(.slim) { gap: 12px; } .keys button:not(.play) { width: 40px; } }
</style>
