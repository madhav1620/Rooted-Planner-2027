<script lang="ts">
  import { ArrowUp, Check, Settings, Sparkles, Trash2, X } from '@lucide/svelte';
  import { tick } from 'svelte';
  import { chat } from './chat.svelte';
  import { db } from './db.svelte';
  import { nav } from './nav.svelte';
  import { play } from './sound';

  let text = $state(''), open = $state(false);
  let box: HTMLElement, end: HTMLElement;
  const ready = $derived(!!db.status.ai.provider);
  const TRY = ['What next?', 'I had 2 rotis and dal', 'Plan my evening', 'How was my week?'];
  $effect(() => { if (open) return nav.over(() => box.hidePopover()); });
  const toEnd = async () => { await tick(); end?.scrollIntoView({ block: 'end' }); };

  async function send(q: string) {
    if (!q.trim() || chat.busy) return;
    text = '';
    const sent = chat.send(q.trim());
    await toEnd();
    if (!(await sent)) text = q; // give the words back so nothing has to be typed twice
    toEnd();
  }
</script>

<button class="orb lens" class:open data-tour="ai" popovertarget="chat" aria-label="Ask your assistant"><i class:busy={chat.busy}></i><span>{#if open}<X size={24} />{:else}<Sparkles size={24} />{/if}</span></button>

<section id="chat" class="lens" popover="auto" bind:this={box} aria-label="Assistant" ontoggle={(e) => { open = e.newState === 'open'; if (open) { play('glass'); toEnd(); } }}>
  <header class="row"><h2 class="grow">Assistant</h2><button class="icon" aria-label="Assistant settings" onclick={() => { box.hidePopover(); nav.go('settings'); }}><Settings size={19} /></button></header>
  {#if ready}
    <div class="lines" aria-live="polite">
      {#each chat.lines as l}
        <div class={l.role}><p>{l.text}</p>{#each l.did ?? [] as d}<span class="row soft small" style:gap="5px"><Check size={15} />{d}</span>{:else}{#if l.role === 'assistant'}<span class="soft small">Nothing changed</span>{/if}{/each}</div>
      {:else}<div class="choices">{#each TRY as t}<button onclick={() => send(t)}>{t}</button>{/each}</div>{/each}
      {#if chat.busy}<div class="assistant dots" role="status" aria-label="Thinking"><i></i><i></i><i></i></div>{/if}
      <span bind:this={end}></span>
    </div>
    {@render confirm()}
    <form onsubmit={(e) => { e.preventDefault(); send(text); }}><input bind:value={text} placeholder="Ask or tell" aria-label="Message" maxlength="4000" /><button class="btn main round" aria-label="Send" disabled={!text.trim() || chat.busy}><ArrowUp size={20} /></button></form>
  {:else}
    {@render confirm()}
    <div class="none"><span class="dot"><Sparkles size={26} /></span><p>Ask what’s next, or log meals by talking.</p><button class="btn main" onclick={() => { box.hidePopover(); nav.go('settings'); }}>Choose an assistant</button></div>
  {/if}
</section>

{#snippet confirm()}
  {#if chat.asks.length}
    <div class="ask" role="group" aria-label="Confirm delete">
      <strong>Delete {chat.asks.length === 1 ? 'this' : `these ${chat.asks.length}`}?</strong>
      <ul>{#each chat.asks as a (a.row.id)}<li>{a.what}</li>{/each}</ul>
      <div class="row"><button class="btn bad" onclick={() => chat.answer(true)}><Trash2 size={18} />Delete</button><button class="btn" onclick={() => chat.answer(false)}>Keep</button></div>
    </div>
  {/if}
{/snippet}

<style>
  .ask { display: grid; gap: 8px; padding: 13px 15px; border-radius: 20px; background: var(--fill); } .ask ul { max-height: 130px; overflow-y: auto; overflow-wrap: anywhere; }
  .orb { position: fixed; right: 22px; bottom: 22px; z-index: 11; width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; color: var(--ink); transition: scale 0.6s var(--spring); }
  .orb:hover { scale: 1.08; } .orb:active { scale: 0.9; }
  .orb span { position: relative; display: grid; }
  /* Colour inside the drop, which turns when it is pointed at or thinking. Turning all day kept the whole window redrawing. */
  .orb i { position: absolute; inset: 7px; border-radius: 50%; filter: blur(7px); opacity: 0.75; background: conic-gradient(var(--accent), oklch(from var(--tint) 0.8 0.13 calc(h + 60)), oklch(from var(--tint) 0.85 0.11 calc(h - 50)), var(--accent)); animation: turn 6s linear infinite paused; }
  @media (hover: hover) { .orb:hover i { animation-play-state: running; } }
  :global([data-phone]) .orb i:not(.busy) { animation: none; }
  .orb i.busy { animation: turn 1.4s linear infinite; opacity: 1; }
  @keyframes turn { to { rotate: 1turn; } }
  #chat { position: fixed; inset: auto 22px 100px auto; width: 380px; max-width: calc(100vw - 24px); height: min(560px, calc(100dvh - 130px)); padding: 16px; border: 0; border-radius: 32px; color: var(--ink); background: var(--thick); flex-direction: column; gap: 10px; transform-origin: calc(100% - 32px) calc(100% + 46px); opacity: 0; scale: 0.3; transition: scale 0.5s var(--spring), opacity 0.2s, display 0.5s allow-discrete, overlay 0.5s allow-discrete; }
  #chat:popover-open { display: flex; opacity: 1; scale: 1; }
  @starting-style { #chat:popover-open { opacity: 0; scale: 0.3; } }
  .lines { flex: 1; overflow-y: auto; display: grid; gap: 10px; align-content: start; overscroll-behavior: contain; }
  p { white-space: pre-wrap; overflow-wrap: anywhere; }
  .user { justify-self: end; max-width: 85%; padding: 10px 15px; border-radius: 20px 20px 6px; background: var(--accent); color: var(--on-accent); }
  .assistant { justify-self: start; max-width: 90%; padding: 11px 15px; border-radius: 20px 20px 20px 6px; background: var(--fill); display: grid; gap: 5px; }
  .dots { display: flex; } .dots i { width: 8px; height: 8px; border-radius: 50%; background: var(--soft); animation: wait 1s infinite alternate; } .dots i:nth-child(2) { animation-delay: 0.2s; } .dots i:nth-child(3) { animation-delay: 0.4s; } @keyframes wait { from { opacity: 0.2; } }
  form { display: flex; gap: 8px; } form input { border-radius: 23px !important; min-width: 0; }
  .none { flex: 1; display: grid; place-content: center; justify-items: center; gap: 14px; text-align: center; } .none .dot { width: 64px; height: 64px; }
  @media (max-width: 860px) {
    .orb { right: 12px; bottom: calc(12px + var(--safe-b)); }
    #chat { inset: auto 12px calc(88px + var(--safe-b)) 12px; width: auto; }
  }
</style>
