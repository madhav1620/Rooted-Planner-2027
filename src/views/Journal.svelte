<script lang="ts" module>
  const ASK = ['What made you smile today?', 'What was the hardest part, and how did you get through it?', 'Who did you talk to, and how did it feel?', 'What did you learn?', 'What are you proud of, even if it is small?', 'What would you do differently?', 'What do you want tomorrow to feel like?', 'What are you thankful for tonight?', 'What gave you energy, and what took it away?'];

  // Lives outside the page, so looking at another tab does not lose tonight's entry.
  // shortcut: an unsaved recording is gone if the app is closed, write it to disk on stop if that ever hurts
  const draft = $state({ ask: Math.floor(Date.now() / 864e5) % ASK.length, text: '', mood: 0, take: null as { blob: Blob; url: string; seconds: number; video: boolean } | null });
  const LONGEST = 5 * 60; // seconds of video, which keeps it small enough to sync to the laptop
</script>

<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { Mic, Play, RefreshCw, Square, Trash2, Video } from '@lucide/svelte';
  import Chart from '../lib/Chart.svelte';
  import { whyDay } from '../lib/insight';
  import { MOODS } from '../lib/moods';
  import { puff } from '../lib/celebrate';
  import { db } from '../lib/db.svelte';
  import * as L from '../lib/logic';

  // Before 4 am you are most likely talking about the day that just ended.
  const date = $derived(db.now.getHours() < 4 ? L.addDays(db.today, -1) : db.today);
  let saving = $state(false);
  let rec = $state.raw<MediaRecorder | null>(null);
  let film = $state(false), view = $state.raw<MediaStream | null>(null);
  let seconds = $state(0), waves = $state<number[]>(Array(36).fill(0));
  let saveButton: HTMLButtonElement;
  let playing = $state<{ id: string; url: string } | null>(null);
  const past = $derived([...db.data.journal].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)));
  let shown = $state(20);
  const moods = $derived(Array.from({ length: 30 }, (_, i) => L.addDays(db.today, i - 29)).map((d) => { const m = db.data.journal.findLast((j) => j.date === d && j.mood)?.mood; return { date: d, label: L.short(d), value: m ? m - 1 : null }; }));

  async function record() {
    if (rec) return rec.stop();
    const video = film;
    let mic: MediaStream;
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: video && { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } } }); }
    catch { return db.say(`Rooted cannot use the ${video ? 'camera and microphone' : 'microphone'}. Allow it in your system settings, or write tonight’s entry instead.`); }
    const type = (video ? ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'] : ['audio/webm;codecs=opus', 'audio/mp4']).find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(mic, { mimeType: type, audioBitsPerSecond: video ? 48000 : 32000, ...(video && { videoBitsPerSecond: 800_000 }) });
    if (video) view = mic;
    const parts: Blob[] = [], began = Date.now();
    const audio = new AudioContext(), meter = audio.createAnalyser(), wave = new Uint8Array(meter.fftSize);
    audio.createMediaStreamSource(mic).connect(meter);
    const tick = setInterval(() => {
      seconds = Math.floor((Date.now() - began) / 1000);
      if (video && seconds >= LONGEST) r.stop();
      meter.getByteTimeDomainData(wave);
      waves = [...waves.slice(1), Math.min(1, Math.max(...wave.map((v) => Math.abs(v - 128))) / 70)];
    }, 90);
    const hide = () => { if (document.hidden && db.status.mobile) r.stop(); }; // Android cuts the microphone in the background
    document.addEventListener('visibilitychange', hide);
    r.ondataavailable = (e) => parts.push(e.data);
    r.onstop = () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', hide);
      mic.getTracks().forEach((t) => t.stop());
      audio.close();
      const blob = new Blob(parts, { type: r.mimeType });
      if (draft.take) URL.revokeObjectURL(draft.take.url);
      draft.take = blob.size ? { blob, url: URL.createObjectURL(blob), seconds: Math.max(1, Math.round((Date.now() - began) / 1000)), video } : null; // stopped before anything was heard
      [rec, view, waves] = [null, null, Array(36).fill(0)];
    };
    seconds = 0;
    r.start(1000);
    rec = r;
  }
  $effect(() => () => rec?.stop()); // leaving mid-sentence keeps what was said

  const base64 = (b: Blob) => new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok((f.result as string).split(',')[1]); f.onerror = () => no(f.error); f.readAsDataURL(b); });

  /** In pieces, because a phone cannot pass a whole video to the disk at once. */
  async function store(name: string, blob: Blob) {
    const PIECE = 1 << 20;
    for (let at = 0; at < blob.size; at += PIECE) await invoke('save_audio', { name, b64: await base64(blob.slice(at, at + PIECE)), first: !at, last: at + PIECE >= blob.size });
  }

  async function save() {
    saving = true;
    try {
      let audio: Partial<L.Journal> = {};
      const { take } = draft;
      if (take) {
        const name = `${date}-${crypto.randomUUID().slice(0, 8)}.${take.blob.type.includes('webm') ? 'webm' : take.video ? 'mp4' : 'm4a'}`;
        await store(name, take.blob); // the recording first, so an entry never points at nothing
        audio = { audio: name, seconds: take.seconds, ...(take.video && { video: true }) };
      }
      if (await db.add('journal', { date, time: L.clock(new Date()), text: draft.text.trim(), mood: draft.mood, prompt: ASK[draft.ask], ...audio })) {
        puff(saveButton);
        if (take) URL.revokeObjectURL(take.url);
        [draft.text, draft.mood, draft.take] = ['', 0, null];
        db.say('Saved. Sleep well');
      }
    } catch (e) { db.say(String(e)); }
    saving = false;
  }
  async function play(j: L.Row<L.Journal>) {
    if (playing) URL.revokeObjectURL(playing.url);
    playing = null;
    try { playing = { id: j.id, url: URL.createObjectURL(new Blob([await invoke<ArrayBuffer>('load_audio', { name: j.audio })], { type: `${j.video ? 'video' : 'audio'}/${j.audio!.endsWith('webm') ? 'webm' : 'mp4'}` })) }; }
    catch (e) { db.say(String(e)); }
  }
  // Tap a mood or slide along them. Tapping the chosen one again takes it back.
  let from = 0, slid = false;
  function slide(e: PointerEvent & { currentTarget: HTMLElement }) {
    if (!e.buttons || (!slid && Math.abs(e.clientX - from) < 8)) return;
    slid = true;
    const r = e.currentTarget.getBoundingClientRect();
    draft.mood = Math.min(5, Math.max(1, Math.ceil(((e.clientX - r.left) / r.width) * 5)));
  }
  const live = (el: HTMLVideoElement, s: MediaStream) => { el.srcObject = s; };
  const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
</script>

<div class="page narrow">
  <header><h1>Journal</h1><span class="on">{L.long(date)}</span></header>

  <section class="panel stack talk" class:filming={view}>
    <h2>{ASK[draft.ask]}</h2>
    <button class="icon" aria-label="Ask me something else" onclick={() => (draft.ask = (draft.ask + 1) % ASK.length)}><RefreshCw size={19} /></button>
    {#if !rec && !draft.take}<div class="kind" role="group" aria-label="Kind of entry"><i class:right={film}></i><button aria-pressed={!film} onclick={() => (film = false)}><Mic size={18} />Voice</button><button aria-pressed={film} onclick={() => (film = true)}><Video size={18} />Video</button></div>{/if}
    <!-- svelte-ignore a11y_media_has_caption -->
    {#if view}<video class="view" use:live={view} autoplay muted playsinline aria-label="Your camera"></video>{/if}
    {#if !draft.take || rec}<div class="halo" class:on={rec} class:beside={view}><button class="mic" aria-label={rec ? 'Stop recording' : film ? 'Record a video' : 'Record your voice'} onclick={record}>{#if rec}<Square size={view ? 24 : 34} fill="currentColor" />{:else if film}<Video size={44} />{:else}<Mic size={44} />{/if}</button></div>{/if}
    {#if rec}
      <div class="waves" aria-hidden="true">{#each waves as v}<i style:height="{6 + v * 40}px"></i>{/each}</div>
      <p class="num" role="timer">{time(seconds)}{#if view}<span class="soft">{' '}of {time(LONGEST)}</span>{/if}</p>
    {:else if draft.take}
      <!-- svelte-ignore a11y_media_has_caption -->
      {#if draft.take.video}<video class="kept" controls playsinline preload="auto" src="{draft.take.url}#t=0.01"></video>{:else}<audio controls src={draft.take.url}></audio>{/if}
      <button class="btn bad" onclick={() => { URL.revokeObjectURL(draft.take!.url); draft.take = null; }}><Trash2 size={18} />Record again</button>
    {:else}<p class="soft">{film ? 'Tap to film, up to 5 minutes' : 'Tap to talk'}</p>{/if}
  </section>

  <section class="panel stack">
    <h3>How did today feel?</h3>
    <div class="moods" class:set={draft.mood} role="group" aria-label="Mood" style:--i={Math.max(0, draft.mood - 1)} onpointerdown={(e) => { from = e.clientX; slid = false; }} onpointermove={slide}>
      <i class="knob"></i>
      {#each MOODS as [Icon, name], i}<button aria-label={name} aria-pressed={draft.mood === i + 1} onclick={() => { if (!slid) draft.mood = draft.mood === i + 1 ? 0 : i + 1; slid = false; }}><Icon size={26} /></button>{/each}
    </div>
    <p class="felt" role="status">{draft.mood ? MOODS[draft.mood - 1][1] : 'Tap or slide'}</p>
    <textarea bind:value={draft.text} placeholder="Or write a few lines" aria-label="Write your journal" maxlength="20000"></textarea>
    <button bind:this={saveButton} class="btn main" disabled={saving || !!rec || !(draft.take || draft.text.trim() || draft.mood)} onclick={save}>{saving ? 'Saving' : 'Save'}</button>
  </section>

  {#if past.length}
    <section class="panel stats"><Chart title="Mood" kind="line" data={moods} max={4} show={(n) => MOODS[Math.round(n)]?.[1] ?? ''} why={(d) => whyDay(db.days, db.profile, d)} /></section>
    <section class="panel stack">
      <h2>Earlier entries</h2>
      {#each past.slice(0, shown) as j (j.id)}
        {@const m = MOODS[j.mood - 1]}
        <article>
          <div class="row"><strong class="grow">{L.long(j.date)}</strong>{#if m}{@const Icon = m[0]}<span class="row soft small" style:gap="6px"><Icon size={19} />{m[1]}</span>{/if}
            <button class="icon" aria-label="Remove entry from {L.long(j.date)}" onclick={() => db.remove('journal', j, 'Entry')}><Trash2 size={18} /></button></div>
          {#if j.prompt && (j.text || j.audio)}<p class="soft small">{j.prompt}</p>{/if}
          {#if j.text}<p class="said">{j.text}</p>{/if}
          {#if j.audio}
            {#if playing?.id === j.id}
              <!-- svelte-ignore a11y_media_has_caption -->
              {#if j.video}<video class="kept" controls autoplay playsinline src={playing.url}></video>{:else}<audio controls autoplay src={playing.url}></audio>{/if}
            {:else}<button class="btn" onclick={() => play(j)}><Play size={18} />{j.video ? 'Watch' : 'Listen'}, {time(j.seconds ?? 0)}</button>{/if}
          {/if}
        </article>
      {/each}
      {#if past.length > shown}<button class="btn" onclick={() => (shown += 40)}>Show older entries</button>{/if}
    </section>
  {/if}
</div>

<style>
  /* Dusk light: blue from one side, pink from the other. */
  .talk { justify-items: center; text-align: center; padding-block: 34px; gap: 18px; --sheen: linear-gradient(#ffffff80, #fff0 80px), radial-gradient(100% 90% at 0 0, #6fb4ffb3, #6fb4ff00 66%), radial-gradient(100% 90% at 100% 100%, #ff9fcfb3, #ff9fcf00 66%), radial-gradient(70% 60% at 100% 0, #c9a8ff80, #c9a8ff00 70%); }
  :global([data-theme='dark']) .talk { --sheen: linear-gradient(#ffffff24, #fff0 80px), radial-gradient(100% 90% at 0 0, #2f7fe6bf, #2f7fe600 66%), radial-gradient(100% 90% at 100% 100%, #d9508fb3, #d9508f00 66%), radial-gradient(70% 60% at 100% 0, #7d5fd359, #7d5fd300 70%); }
  .kind { position: relative; display: grid; grid-template-columns: 1fr 1fr; padding: 4px; border-radius: 26px; background: linear-gradient(#ffffff4d, #ffffff26); box-shadow: inset 0 1px 1px #ffffffb3, inset 0 0 0 1px #ffffff40; }
  .kind i { position: absolute; inset: 4px 50% 4px 4px; border-radius: 22px; background: var(--raised); box-shadow: var(--raise); transition: translate 0.45s var(--spring); } .kind i.right { translate: 100%; }
  .kind button { position: relative; display: flex; align-items: center; justify-content: center; gap: 7px; min-height: 44px; padding: 0 20px; border-radius: 22px; font-weight: 620; }
  /* Three rings of glass, the inner one lit. */
  .halo { display: grid; place-items: center; width: 208px; height: 208px; border-radius: 50%; background: radial-gradient(closest-side, #ffffff80 66%, #ffffff33 67% 84%, #ffffff1f 85%); box-shadow: inset 0 0 0 1px #ffffff66, inset 0 14px 30px -14px #fff, 0 20px 50px -14px #7a6fe073; }
  :global([data-theme='dark']) .halo { background: radial-gradient(closest-side, #ffffff2e 66%, #ffffff17 67% 84%, #ffffff0d 85%); box-shadow: inset 0 0 0 1px #ffffff2e, 0 20px 50px -14px #0008; }
  .mic { width: 128px; height: 128px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: radial-gradient(ellipse 58% 34% at 50% 15%, #ffffffd9, #fff0), linear-gradient(145deg, #3f97f2, #7a72e8 52%, #e0609f); box-shadow: inset 0 2px 2px #ffffffb3, inset 0 -16px 26px -12px #ffffff80, 0 16px 34px -6px #7a6fe0a6; transition: scale 0.6s var(--spring), width 0.4s var(--ease), height 0.4s var(--ease); } .mic :global(svg) { filter: drop-shadow(0 2px 3px #2a1f6b66); }
  .mic:hover { scale: 1.04; } .mic:active { scale: 0.94; }
  .halo.on { animation: listen 1.8s infinite; } @keyframes listen { from { box-shadow: 0 0 0 0 #ff7fb880; } to { box-shadow: 0 0 0 30px #ff7fb800; } }
  .view { width: min(300px, 74vw); aspect-ratio: 1; object-fit: cover; scale: -1 1; border-radius: 50%; box-shadow: 0 0 0 8px #ffffff59, 0 0 0 9px #ffffff80, 0 24px 60px -14px #7a6fe0a6; }
  .halo.beside { width: 84px; height: 84px; margin-top: -58px; position: relative; } .halo.beside .mic { width: 60px; height: 60px; }
  .waves { display: flex; align-items: center; gap: 4px; height: 50px; } .waves i { width: 4px; border-radius: 2px; background: linear-gradient(#4a9cf5, #e0609f); transition: height 0.09s; }
  audio { width: min(100%, 420px); } .kept { width: min(100%, 460px); border-radius: 22px; background: #000; }
  /* One quiet slider, all in white and grey. */
  .moods { position: relative; display: grid; grid-template-columns: repeat(5, 1fr); padding: 6px; border-radius: 38px; touch-action: pan-y; user-select: none; -webkit-user-select: none; background: linear-gradient(#e4e7eab8, #f7f8f9b8); box-shadow: inset 0 2px 7px #1c232b2b, inset 0 0 0 1px #ffffffb3; } :global([data-theme='dark']) .moods { background: linear-gradient(#0000004d, #ffffff14); box-shadow: inset 0 2px 7px #0006, inset 0 0 0 1px #ffffff24; }
  .moods button { position: relative; height: 62px; display: grid; place-items: center; border-radius: 31px; color: #59626b; transition: color 0.25s, scale 0.5s var(--spring); } .moods button:active { scale: 0.92; } :global([data-theme='dark']) .moods button { color: #c3c9cf; } .moods button[aria-pressed='true'] { color: #20262c; scale: 1.12; }
  .knob { position: absolute; inset-block: 6px; left: 6px; width: calc((100% - 12px) / 5); border-radius: 31px; background: linear-gradient(#fff, #edf0f2); box-shadow: inset 0 1px 1px #fff, inset 0 -7px 12px -8px #aab2ba80, 0 6px 16px -3px #1c232b4d; translate: calc(var(--i) * 100%); scale: 0.5; opacity: 0; transition: translate 0.5s var(--spring), scale 0.45s var(--spring), opacity 0.2s; } .set .knob { scale: 1; opacity: 1; }
  .felt { justify-self: center; min-height: 1.5em; font-weight: 580; color: var(--soft); }
  article { display: grid; gap: 8px; justify-items: start; padding: 14px 0; border-top: 1px solid var(--line); } article .row:first-child { width: 100%; }
  .said { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
