<script lang="ts">
  import { play, saved, setSound, setTouch, soundOn, touch, type Sound } from '../lib/sound';
  import { invoke } from '@tauri-apps/api/core';
  import { Check, Copy, FolderDown, FolderUp, GraduationCap, Lock, Music2, Pipette, Volume2 } from '@lucide/svelte';
  import { db } from '../lib/db.svelte';
  import { EXTRAS, TREES, type Slot } from '../lib/extras';
  import HabitEditor from '../lib/HabitEditor.svelte';
  import type { Profile, Region } from '../lib/logic';
  import { music } from '../lib/music.svelte';
  import { nav } from '../lib/nav.svelte';
  import Pairing from '../lib/Pairing.svelte';
  import { allowNotifications } from '../lib/reminders';
  import { sceneFor } from '../lib/scenes';
  import { LAND } from '../lib/sky';

  const p = $derived(db.profile);
  const set = (c: Partial<Profile>) => db.setProfile(c).then(() => db.refreshTargets());

  const GROUNDS = [['photo', 'Scenery'], ['blend', 'Blended'], ['glass', 'Liquid glass'], ['colour', 'Solid colour'], ['plain', 'Minimal']] as const;
  // Each is only a colour and light or dark, on the minimal background.
  const MINIMAL = [['Paper', '#7c7c7c', 'light'], ['Ink', '#808080', 'dark'], ['Mist', '#5d83a6', 'light'], ['Sage', '#6f9079', 'light'], ['Sand', '#a98a5b', 'light'], ['Blush', '#b57a86', 'light'], ['Midnight', '#5f7fc4', 'dark'], ['Forest', '#5d9377', 'dark'], ['Plum', '#9a78b8', 'dark']] as const;
  const TINTS = [['#2f7fd1', 'Ocean'], ['#1f9e93', 'Lagoon'], ['#3d9a50', 'Leaf'], ['#c98a12', 'Amber'], ['#dd6a3f', 'Coral'], ['#d4527f', 'Rose'], ['#7d5fd3', 'Violet'], ['#77828a', 'Graphite']];
  const own = $derived(p.tint !== 'photo' && ![...TINTS, ...MINIMAL.map((m) => [m[1]])].some(([h]) => h === p.tint));

  const AI: Record<string, { name: string; key: boolean; note: string }> = {
    '': { name: 'None', key: false, note: '' },
    laptop: { name: 'My laptop’s assistant', key: false, note: 'Uses whatever you chose in Rooted on the laptop, while both are on the same Wi-Fi.' },
    ollama: { name: 'Ollama, on this laptop', key: false, note: 'Free and private: nothing leaves this computer. A model such as qwen3:8b works well. Much smaller ones may say they saved something when they did not.' },
    claude: { name: 'Claude', key: true, note: 'Get a key at platform.claude.com. Anthropic keeps chats with Opus 5.6 for 30 days.' },
    openai: { name: 'OpenAI', key: true, note: 'Get a key at platform.openai.com.' },
    gemini: { name: 'Gemini', key: true, note: 'Get a key at aistudio.google.com.' },
    openrouter: { name: 'OpenRouter', key: true, note: 'Get a key at openrouter.ai.' },
  };
  const offered = $derived(Object.entries(AI).filter(([id]) => (db.status.mobile ? id !== 'ollama' : id !== 'laptop')));
  let provider = $state(db.status.ai.provider), model = $state(db.status.ai.model), key = $state('');
  let models = $state<string[]>([]), busy = $state(false);

  async function saveAi(quiet = false) {
    try { await invoke('set_ai', { provider, model: provider === 'laptop' ? '' : model.trim(), key }); key = ''; await db.refreshStatus(); if (!quiet) db.say('Assistant saved'); return true; }
    catch (e) { db.say(String(e)); return false; }
  }
  async function findModels() {
    busy = true;
    if (await saveAi(true)) {
      try { models = await invoke<string[]>('list_models'); if (!models.length) db.say('No models found. In Ollama, download one first, for example: ollama pull qwen3:8b'); else if (!models.includes(model)) model = provider === 'claude' && models.includes('claude-opus-5-6') ? 'claude-opus-5-6' : models[0]; }
      catch (e) { db.say(String(e)); }
    }
    busy = false;
  }
  async function toggle(cmd: string, key: 'keepRunning' | 'autostart' | 'mcpOn', el: HTMLInputElement) {
    try { await invoke(cmd, { on: el.checked }); } catch (e) { db.say(String(e)); }
    await db.refreshStatus();
    el.checked = db.status[key]; // back to the truth if it did not work
  }
  const exe = $derived(db.status.exe);
  const connect = $derived([
    ['Claude Code', `claude mcp add --scope user rooted -- "${exe}" --mcp`],
    ['Codex', `codex mcp add rooted -- "${exe}" --mcp`],
    ['Gemini CLI', `gemini mcp add --scope user rooted "${exe}" -- --mcp`],
    ['Claude Desktop, OpenClaw and others, as JSON', JSON.stringify({ mcpServers: { rooted: { command: exe, args: ['--mcp'] } } })],
  ]);
  async function restore(e: Event & { currentTarget: HTMLInputElement }) {
    const f = e.currentTarget.files?.[0];
    if (!f) return;
    try { const n = await invoke<number>('import', { text: await f.text() }); db.say(n ? `Brought back ${n} ${n === 1 ? 'item' : 'items'}` : 'Everything in that backup is already here'); } catch (x) { db.say(String(x)); }
    e.currentTarget.value = '';
  }
  async function copyOut() { try { db.say(`Copied to ${await invoke<string>('backup_to_documents')} on this phone`); } catch (e) { db.say(String(e)); } }
  let press = $state<string>(touch());
  const usualPhoto = $derived(sceneFor(db.today, db.region).src);
  const leaf = (c: string[]) => `linear-gradient(120deg, ${c[0]} 0 34%, ${c[1]} 0 67%, ${c[2]} 0)`;
  const SLOTS: [Slot, string, string][] = [['ticks', 'Ticks', 'Ocean'], ['photos', 'Weekly photos', 'Season'], ['tree', 'Your tree', 'Season'], ['sound', 'Press sounds', 'Wood']];
  const chosen = $derived<Record<Slot, string>>({ ticks: db.ticks, photos: db.photos, tree: db.tree, sound: press === 'wood' ? '' : press });
  function choose(slot: Slot, id: string) {
    if (slot !== 'sound') return set({ [slot]: id });
    setTouch((press = id || 'wood') as Sound);
    play('wood');
  }
  const kept = $derived([['habits', 'Habits', 'At their times'], ['water', 'Water', 'Three times a day, until you hit your target'], ['sleep', 'Journal and bedtime', '45 minutes before bed, then at bedtime']] as const);
</script>

<div class="page narrow">
  <header><h1>Settings</h1><button class="btn" onclick={() => { nav.go('today'); nav.tour = true; }}><GraduationCap size={18} />Show me around</button></header>

  <section class="panel stack">
    <h2>Theme</h2>
    <div class="grounds" role="group" aria-label="Background">
      {#each GROUNDS as [id, name]}<button aria-pressed={p.backdrop === id} onclick={() => set(id === 'glass' ? { backdrop: id, tint: 'photo' } : { backdrop: id })}><span class={id}>{#if id === 'photo' || id === 'blend' || id === 'glass'}<img src={db.scene.src} alt="" decoding="async" />{/if}<i></i></span>{name}</button>{/each}
    </div>
    <h3>Minimal themes</h3>
    <div class="minimal" role="group" aria-label="Minimal themes">
      {#each MINIMAL as [name, tint, theme]}<button class={theme} style:--t={tint} aria-pressed={p.backdrop === 'plain' && p.tint === tint && p.theme === theme} onclick={() => set({ backdrop: 'plain', tint, theme })}><span><i></i><i></i><b></b></span>{name}</button>{/each}
    </div>
    <h3>{p.backdrop === 'glass' ? 'Colour in the glass' : 'Colour'}</h3>
    <div class="tints" role="group" aria-label="Colour">
      <button class:none={p.backdrop === 'glass'} aria-pressed={p.tint === 'photo'} style:--t="oklch(0.6 0.13 {db.scene.hue})" onclick={() => set({ tint: 'photo' })}><i>{#if p.tint === 'photo'}<Check size={20} />{/if}</i>{p.backdrop === 'glass' ? 'Clear' : 'Photo'}</button>
      {#each TINTS as [hex, name]}<button aria-pressed={p.tint === hex} style:--t={hex} onclick={() => set({ tint: hex })}><i>{#if p.tint === hex}<Check size={20} />{/if}</i>{name}</button>{/each}
      <label class="own" class:on={own} title="Your own colour" style:--t={own ? p.tint : 'linear-gradient(90deg, #e5484d 0 20%, #f2a600 0 40%, #30a46c 0 60%, #0090ff 0 80%, #8e4ec6 0)'}><i><Pipette size={18} /></i>Your own<input type="color" aria-label="Your own colour" value={own ? p.tint : '#3f8fa8'} onchange={(e) => set({ tint: e.currentTarget.value })} /></label>
    </div>
    <div class="pair">
      <label class="field">Light or dark<select value={p.theme} onchange={(e) => set({ theme: e.currentTarget.value as Profile['theme'] })}><option value="auto">Follow the sun</option><option value="light">Always light</option><option value="dark">Always dark</option></select></label>
      <label class="field">Seasons<select value={p.region} onchange={(e) => set({ region: e.currentTarget.value as Region })}><option value="auto">From my time zone</option><option value="india">India, with monsoon</option><option value="north">Northern hemisphere</option><option value="south">Southern hemisphere</option></select></label>
    </div>
    <label class="row"><span class="grow">Sounds<br /><span class="soft small">On this device only</span></span><input class="switch" type="checkbox" checked={soundOn()} onchange={(e) => { setSound(e.currentTarget.checked); saved(); }} /></label>
    <p class="soft small">This week’s photo: {db.scene.by} on Unsplash</p>
  </section>

  <section class="panel stack">
    <h2>Earned with levels</h2>
    {#each SLOTS as [slot, title, usual]}
      <h3>{title}</h3>
      <div class="tints" role="group" aria-label={title}>
        {#each [{ level: 1, id: '', name: usual, look: '' }, ...EXTRAS.filter((x) => x.slot === slot)] as x (x.id)}
          {@const locked = db.level.n < x.level}
          <button aria-pressed={chosen[slot] === x.id} disabled={locked} onclick={() => choose(slot, x.id)}>
            <i class={slot === 'ticks' ? `ball ${x.look || 'ocean'}` : 'plate'} style:--t={slot === 'tree' ? leaf(TREES[x.id] ?? LAND[db.season].leaves) : 'var(--fill)'}>
              {#if slot === 'photos'}<img src={x.look || usualPhoto} alt="" loading="lazy" decoding="async" />{/if}
              {#if locked}<Lock size={18} />{:else if chosen[slot] === x.id}<Check size={20} />{:else if slot === 'sound'}<Volume2 size={18} />{/if}
            </i>{x.name}{#if locked}<span class="soft">Level {x.level}</span>{/if}
          </button>
        {/each}
      </div>
    {/each}
    <p class="soft small">Press sounds are for this device only</p>
  </section>

  <section class="panel stack">
    <h2>You</h2>
    <div class="pair">
      <label class="field">Name<input value={p.name} maxlength="40" onchange={(e) => set({ name: e.currentTarget.value.trim() })} /></label>
      <label class="field">What you eat<select value={p.diet} onchange={(e) => set({ diet: e.currentTarget.value as Profile['diet'] })}><option value="veg">Vegetarian</option><option value="egg">Vegetarian and eggs</option><option value="any">Everything</option></select></label>
      <label class="field">Usual wake-up time<input type="time" value={p.wake} required onchange={(e) => e.currentTarget.value && set({ wake: e.currentTarget.value })} /></label>
      <label class="field">Water a day, litres<input type="number" min="0.5" max="6" step="0.25" value={p.waterGoal / 1000} onchange={(e) => e.currentTarget.validity.valid && e.currentTarget.value && set({ waterOwn: +e.currentTarget.value * 1000 })} /></label>
      <label class="field">Hours of sleep<input type="number" min="5" max="12" step="0.5" value={p.sleepHours} onchange={(e) => e.currentTarget.validity.valid && set({ sleepHours: +e.currentTarget.value })} /></label>
    </div>
  </section>

  <section class="panel stack">
    <h2>Music</h2>
    {#if db.status.mobile && !music.allowed}
      <p class="soft">See what Spotify is playing on your first page, and control it there. Android asks you to allow notification access for this. Rooted never reads your notifications.</p>
      <button class="btn main" style:justify-self="start" onclick={() => music.do('allow')}><Music2 size={18} />Allow in Android settings</button>
      <p class="soft small">If the switch is greyed out: open App info for Rooted, tap the three dots, choose Allow restricted settings, then come back here.</p>
    {:else if !music.allowed}
      <p class="soft">See what Spotify or Apple Music is playing on your first page, and control it there. Your Mac needs your permission: under Automation, turn on Spotify or Music for Rooted.</p>
      <button class="btn main" style:justify-self="start" onclick={() => music.do('allow')}><Music2 size={18} />Allow in System Settings</button>
    {:else}
      <p class="soft">{music.now ? `Playing now: ${music.now.title}${music.now.artist ? `, ${music.now.artist}` : ''}` : 'Connected. Play a song in Spotify and it shows up on your first page.'}</p>
      <button class="btn" style:justify-self="start" onclick={() => music.do('open')}><Music2 size={18} />Open Spotify</button>
    {/if}
  </section>

  <section class="panel stack" data-tour="sync"><h2>Phone and laptop</h2><Pairing /></section>

  <section class="panel stack"><h2>Daily habits</h2><HabitEditor /></section>

  <section class="panel stack">
    <h2>Reminders</h2>
        {#each kept as [k, name, note]}
      <label class="row"><span class="grow">{name}<br /><span class="soft small">{note}</span></span><input class="switch" type="checkbox" checked={p.remind[k]} onchange={(e) => set({ remind: { ...p.remind, [k]: e.currentTarget.checked } })} /></label>
    {/each}
    {#if !db.status.mobile}
      <label class="row"><span class="grow">Keep running when I close the window<br /><span class="soft small">So reminders and sync still work</span></span><input class="switch" type="checkbox" checked={db.status.keepRunning} onchange={(e) => toggle('set_keep_running', 'keepRunning', e.currentTarget)} /></label>
      <label class="row"><span class="grow">Start when I sign in</span><input class="switch" type="checkbox" checked={db.status.autostart} onchange={(e) => toggle('set_autostart', 'autostart', e.currentTarget)} /></label>
    {/if}
    <button class="btn" style:justify-self="start" onclick={async () => db.say((await allowNotifications()) ? 'Notifications are on' : 'Notifications are blocked. Allow them for Rooted in your system settings')}>Check notifications</button>
  </section>

  <section class="panel stack">
    <h2>Assistant</h2>
    <label class="field">Assistant<select bind:value={provider} onchange={() => { model = provider === 'claude' ? 'claude-opus-5-6' : ''; key = ''; models = []; }}>{#each offered as [id, a]}<option value={id}>{a.name}</option>{/each}</select></label>
    {#if AI[provider]?.note}<p class="soft small">{AI[provider].note}</p>{/if}
    {#if AI[provider]?.key}
      <label class="field">API key<input type="password" bind:value={key} autocomplete="off" placeholder={db.status.ai.hasKey && provider === db.status.ai.provider ? 'Saved. Type to replace it' : 'Paste your key'} /></label>
      <p class="soft small">The key stays on this device. What you ask, and the parts of your planner needed to answer, including health readings, go to {AI[provider].name}.</p>
    {/if}
    {#if provider && provider !== 'laptop'}
      <div class="row" style:align-items="end"><label class="field grow">Model<input bind:value={model} list="models" autocomplete="off" /></label><button class="btn" disabled={busy} onclick={findModels}>{busy ? 'Looking' : 'Find models'}</button></div>
      <datalist id="models">{#each models as m}<option value={m}></option>{/each}</datalist>
      {#if models.length}<label class="field">Available<select bind:value={model}>{#each models as m}<option>{m}</option>{/each}</select></label>{/if}
    {/if}
    <button class="btn main" style:justify-self="start" disabled={!!provider && provider !== 'laptop' && !model.trim()} onclick={() => saveAi()}>Save assistant</button>
  </section>

  {#if !db.status.mobile}
    <section class="panel stack">
      <h2>Other AI apps</h2>
      <label class="row"><span class="grow">Let my assistants use Rooted<br /><span class="soft small">MCP apps can read your planner, journal included, and change it and your settings. Deleting still asks you here</span></span><input class="switch" type="checkbox" checked={db.status.mcpOn} onchange={(e) => toggle('set_mcp', 'mcpOn', e.currentTarget)} /></label>
      {#if db.status.mcpOn}
        <p class="soft small">Run the line for your assistant once in a terminal. Rooted has to be running when you use it.</p>
        {#each connect as [name, cmd]}<div><strong class="small">{name}</strong><div class="cmd"><code>{cmd}</code><button class="icon" aria-label="Copy for {name}" onclick={() => navigator.clipboard.writeText(cmd).then(() => db.say('Copied'))}><Copy size={18} /></button></div></div>{/each}
      {/if}
    </section>
  {/if}

  <section class="panel stack">
    <h2>Your data</h2>
    {#if db.status.mobile}
      <p class="soft">Removing the app removes its files. Your paired laptop keeps a full copy, or save one to Documents.</p>
      <button class="btn" style:justify-self="start" onclick={copyOut}><FolderDown size={18} />Copy to Documents</button>
    {:else}
      <p>Everything is in <code>{db.status.dataDir}</code></p>
      <p class="soft">It stays when you remove the app. The backups folder keeps the last 30 days you used it.</p>
    {/if}
    <label class="btn file"><FolderUp size={18} />Restore from a backup<input type="file" accept=".json,application/json" onchange={restore} /></label>
  </section>
</div>

<style>
  h3 { margin-top: 4px; }
  .minimal { display: grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); gap: 12px 10px; } .minimal button { display: grid; justify-items: center; gap: 6px; font-size: 0.84rem; font-weight: 560; }
  .minimal span { width: 100%; aspect-ratio: 1.25; padding: 8px 9px; border-radius: 16px; display: grid; gap: 4px; align-content: end; background: oklch(from var(--t) 0.965 min(c * 0.2, 0.014) h); box-shadow: inset 0 0 0 1px var(--line); transition: scale 0.5s var(--spring); } .minimal button:active span { scale: 0.94; } .minimal .dark span { background: oklch(from var(--t) 0.13 min(c * 0.2, 0.02) h); }
  .minimal i { height: 5px; border-radius: 3px; background: oklch(from var(--t) 0.3 min(c, 0.03) h / 0.25); } .minimal i + i { width: 60%; } .minimal .dark i { background: #ffffff40; } .minimal b { width: 14px; height: 14px; border-radius: 50%; background: oklch(from var(--t) 0.46 c h); } .minimal .dark b { background: oklch(from var(--t) 0.82 min(c, 0.12) h); }
  .minimal [aria-pressed='true'] span { outline: 3px solid var(--accent); outline-offset: 3px; }
  .grounds { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; } .grounds button { display: grid; gap: 7px; justify-items: center; font-weight: 580; font-size: 0.9rem; }
  .grounds span { position: relative; width: 100%; aspect-ratio: 1.6; border-radius: 22px; overflow: hidden; background: var(--bg); box-shadow: inset 0 0 0 1px var(--line); transition: scale 0.5s var(--spring); } .grounds button:active span { scale: 0.95; } .grounds [aria-pressed='true'] span { outline: 3px solid var(--accent); outline-offset: 3px; }
  .grounds img { width: 100%; height: 100%; object-fit: cover; } .blend img { mask: linear-gradient(#000 20%, #0000 90%); } .grounds .glass i { background: linear-gradient(135deg, #ffffff8c, #ffffff14 40%, #ffffff4d); backdrop-filter: blur(1px) brightness(1.1); box-shadow: inset 0 0 0 1px #ffffffb3, 0 4px 12px #0004; } .grounds i { position: absolute; inset: auto 14% 14%; height: 34%; border-radius: 12px; background: var(--glass); backdrop-filter: blur(4px); box-shadow: inset 0 1px 0 var(--shine); }
  /* Flat plates of the colour itself, like a paint card. */
  .tints { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 12px 10px; } .tints > * { position: relative; padding: 0; display: grid; gap: 6px; justify-items: center; font-size: 0.84rem; font-weight: 560; cursor: pointer; }
  .tints i { width: 100%; height: 52px; border-radius: 12px; display: grid; place-items: center; color: #fff; background: var(--t); transition: scale 0.4s var(--spring); } .tints > :active i { scale: 0.95; } .tints .none i { background: linear-gradient(135deg, #ffffffb3, #ffffff26 45%, #ffffff66); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }
  .tints :is([aria-pressed='true'], .on, .own:focus-within) i { outline: 3px solid var(--accent); outline-offset: 3px; } .own input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
  .tints .ball { width: 52px; border-radius: 50%; background: radial-gradient(circle at 33% 22%, #fffffff2 4%, #ffffff73 16%, #fff0 42%), var(--pearl); } .tints button { align-content: start; text-align: center; } .tints button:disabled { opacity: 1; } .tints :disabled i { opacity: 0.55; } .tints .ocean { --pearl: linear-gradient(135deg, #2f8fe6, #1b93b5 40%, #4f74e6 72%, #8a68dd); }
  .plate { position: relative; overflow: hidden; } .plate img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .tints i :global(svg) { position: relative; filter: drop-shadow(0 1px 3px #000b); }
  code { overflow-wrap: anywhere; font-size: 0.85rem; } .cmd { display: flex; align-items: center; gap: 6px; padding: 4px 4px 4px 14px; margin-top: 4px; border-radius: 13px; background: var(--fill); } .cmd code { flex: 1; user-select: all; }
  .file { justify-self: start; position: relative; cursor: pointer; } .file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; } .file:focus-within { outline: 2.5px solid var(--accent); }
</style>
