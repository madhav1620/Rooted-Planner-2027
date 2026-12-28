<script lang="ts" module>
  const ASK = ['What made you smile today?', 'What was the hardest part, and how did you get through it?', 'Who did you talk to, and how did it feel?', 'What did you learn?', 'What are you proud of, even if it is small?', 'What would you do differently?', 'What do you want tomorrow to feel like?', 'What are you thankful for tonight?', 'What gave you energy, and what took it away?'];

  // Lives outside the page, so looking at another tab does not lose tonight's entry.
  // shortcut: an unsaved recording is gone if the app is closed, write it to disk on stop if that ever hurts
  const draft = $state({ ask: Math.floor(Date.now() / 864e5) % ASK.length, text: '', mood: 0, take: null as { blob: Blob; url: string; seconds: number } | null });
</script>

<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { Mic, Play, RefreshCw, Square, Trash2 } from '@lucide/svelte';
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
  let seconds = $state(0), waves = $state<number[]>(Array(36).fill(0));
  let saveButton: HTMLButtonElement;
  let playing = $state<{ id: string; url: string } | null>(null);
  const past = $derived([...db.data.journal].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)));
  let shown = $state(20);
  const moods = $derived(Array.from({ length: 30 }, (_, i) => L.addDays(db.today, i - 29)).map((d) => { const m = db.data.journal.findLast((j) => j.date === d && j.mood)?.mood; return { date: d, label: L.short(d), value: m ? m - 1 : null }; }));

  async function record() {
    if (rec) return rec.stop();
    let mic: MediaStream;
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { return db.say('Rooted cannot use the microphone. Allow it in your system settings, or write tonight’s entry instead.'); }
    const type = ['audio/webm;codecs=opus', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(mic, { mimeType: type, audioBitsPerSecond: 32000 });
    const parts: Blob[] = [], began = Date.now();
    const audio = new AudioContext(), meter = audio.createAnalyser(), wave = new Uint8Array(meter.fftSize);
    audio.createMediaStreamSource(mic).connect(meter);
    const tick = setInterval(() => {
      seconds = Math.floor((Date.now() - began) / 1000);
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
      draft.take = { blob, url: URL.createObjectURL(blob), seconds: Math.max(1, Math.round((Date.now() - began) / 1000)) };
      [rec, waves] = [null, Array(36).fill(0)];
    };
    seconds = 0;
    r.start(1000);
    rec = r;
  }
  $effect(() => () => rec?.stop()); // leaving mid-sentence keeps what was said

  const base64 = (b: Blob) => new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok((f.result as string).split(',')[1]); f.onerror = () => no(f.error); f.readAsDataURL(b); });

  async function save() {
    saving = true;
    try {
      let audio: Partial<L.Journal> = {};
      const { take } = draft;
      if (take) {
        const name = `${date}-${crypto.randomUUID().slice(0, 8)}.${take.blob.type.includes('webm') ? 'webm' : 'm4a'}`;
        await invoke('save_audio', { name, b64: await base64(take.blob) }); // the sound first, so an entry never points at nothing
        audio = { audio: name, seconds: take.seconds };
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
    try { playing = { id: j.id, url: URL.createObjectURL(new Blob([await invoke<ArrayBuffer>('load_audio', { name: j.audio })], { type: j.audio!.endsWith('webm') ? 'audio/webm' : 'audio/mp4' })) }; }
    catch (e) { db.say(String(e)); }
  }
  const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
</script>

<div class="page narrow">
  <header><h1>Journal</h1><span class="on">{L.long(date)}</span></header>

  <section class="panel stack talk">
    <h2>{ASK[draft.ask]}</h2>
    <button class="icon" aria-label="Ask me something else" onclick={() => (draft.ask = (draft.ask + 1) % ASK.length)}><RefreshCw size={19} /></button>
    <button class="mic" class:on={rec} aria-label={rec ? 'Stop recording' : 'Record your voice'} onclick={record}>{#if rec}<Square size={34} fill="currentColor" />{:else}<Mic size={42} />{/if}</button>
    {#if rec}
      <div class="waves" aria-hidden="true">{#each waves as v}<i style:height="{6 + v * 40}px"></i>{/each}</div>
      <p class="num" role="timer">{time(seconds)}</p>
    {:else if draft.take}
      <!-- svelte-ignore a11y_media_has_caption -->
      <audio controls src={draft.take.url}></audio>
      <button class="btn bad" onclick={() => { URL.revokeObjectURL(draft.take!.url); draft.take = null; }}><Trash2 size={18} />Record again</button>
    {:else}<p class="soft small">Tap to talk</p>{/if}
  </section>

  <section class="panel stack">
    <h3>How did today feel?</h3>
    <div class="moods" role="group" aria-label="Mood">
      {#each MOODS as [Icon, name], i}<button aria-pressed={draft.mood === i + 1} onclick={() => (draft.mood = draft.mood === i + 1 ? 0 : i + 1)}><Icon size={30} />{name}</button>{/each}
    </div>
    <textarea bind:value={draft.text} placeholder="Or write a few lines" aria-label="Write your journal" maxlength="20000"></textarea>
    <button bind:this={saveButton} class="btn main" disabled={saving || !!rec || !(draft.take || draft.text.trim() || draft.mood)} onclick={save}>{saving ? 'Saving' : 'Save'}</button>
  </section>

  {#if past.length}
    <section class="panel"><Chart title="Mood" kind="line" data={moods} max={4} color="var(--journal)" show={(n) => MOODS[Math.round(n)]?.[1] ?? ''} why={(d) => whyDay(db.days, db.profile, d)} /></section>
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
              <audio controls autoplay src={playing.url}></audio>
            {:else}<button class="btn" onclick={() => play(j)}><Play size={18} />Listen, {time(j.seconds ?? 0)}</button>{/if}
          {/if}
        </article>
      {/each}
      {#if past.length > shown}<button class="btn" onclick={() => (shown += 40)}>Show older entries</button>{/if}
    </section>
  {/if}
</div>

<style>
  .talk { justify-items: center; text-align: center; padding-block: 34px; }
  .mic { width: 116px; height: 116px; margin: 12px 0 4px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 32% 22%, #ffffff8c, #fff0 38%), linear-gradient(oklch(from var(--accent) calc(l + 0.09) c h), var(--accent)); color: var(--on-accent); box-shadow: inset 0 2px 2px #ffffff80, inset 0 -14px 24px -10px #ffffff59, 0 14px 34px oklch(from var(--accent) l c h / 0.45); transition: scale 0.6s var(--spring); }
  .mic:hover { scale: 1.04; } .mic:active { scale: 0.95; }
  .mic.on { background: var(--focus); color: #fff; animation: listen 1.8s infinite; } @keyframes listen { from { box-shadow: 0 0 0 0 color-mix(in oklab, var(--focus) 50%, transparent); } to { box-shadow: 0 0 0 34px transparent; } }
  .waves { display: flex; align-items: center; gap: 4px; height: 50px; } .waves i { width: 4px; border-radius: 2px; background: var(--accent); transition: height 0.09s; }
  audio { width: min(100%, 420px); }
  .moods { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .moods button { display: grid; justify-items: center; gap: 6px; padding: 14px 2px; border-radius: 18px; font-size: 0.875rem; color: var(--soft); transition: background-color 0.2s, scale 0.5s var(--spring); } .moods button:active { scale: 0.9; }
  .moods button:hover { background: var(--fill); } .moods [aria-pressed='true'] { background: var(--accent) !important; color: var(--on-accent); }
  article { display: grid; gap: 8px; justify-items: start; padding: 14px 0; border-top: 1px solid var(--line); } article .row:first-child { width: 100%; }
  .said { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
