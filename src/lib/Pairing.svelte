<script lang="ts">
  import { invoke } from '@tauri-apps/api/core';
  import { QrCode, RefreshCw } from '@lucide/svelte';
  import qrcode from 'qrcode-generator';
  import { db } from './db.svelte';
  import { allowNotifications } from './reminders';

  let code = $state(''), busy = $state(false), scanning = $state(false);
  const qr = $derived.by(() => {
    if (!db.status.pairing) return '';
    const q = qrcode(0, 'M');
    q.addData(db.status.pairing);
    q.make();
    return q.createSvgTag({ scalable: true, margin: 2 });
  });
  async function run(work: () => Promise<unknown>) {
    busy = true;
    try { await work(); } catch (e) { db.say(String(e)); }
    await db.refreshStatus();
    busy = false;
  }
  const host = (on: boolean, newCode = false) => run(() => invoke('set_sync', { on, newCode }));
  const join = (c: string) => run(async () => { await invoke('pair', { code: c }); await db.refreshStatus(); code = ''; await db.sync(true); await allowNotifications(); });
  async function scan() {
    const { scan, cancel, requestPermissions, Format } = await import('@tauri-apps/plugin-barcode-scanner');
    if ((await requestPermissions()) !== 'granted') return db.say('Allow the camera for Rooted in Android settings, or paste the code instead');
    scanning = true;
    document.documentElement.classList.add('scanning'); // the camera shows behind the page
    const back = () => cancel();
    addEventListener('popstate', back, { once: true });
    try { join((await scan({ windowed: true, formats: [Format.QRCode] })).content); } catch { /* cancelled */ }
    removeEventListener('popstate', back);
    document.documentElement.classList.remove('scanning');
    scanning = false;
  }
  const stopScan = async () => (await import('@tauri-apps/plugin-barcode-scanner')).cancel();
</script>

{#if db.status.mobile}
  {#if db.status.paired}
    <p>Paired with your laptop at {db.status.paired}.{db.lastSync ? ` Last synced at ${db.lastSync}.` : ''} Syncs by itself whenever both are on the same Wi-Fi.</p>
    <div class="row wrap"><button class="btn main" disabled={db.syncing} onclick={() => db.sync(true)}><RefreshCw size={18} />{db.syncing ? 'Syncing' : 'Sync now'}</button><button class="btn bad" onclick={() => run(() => invoke('unpair'))}>Unpair</button></div>
  {:else}
    <p class="soft">On your laptop, open Rooted, go to Settings, then Phone and laptop, and turn on sync. Scan the code it shows.</p>
    <button class="btn main" style:justify-self="start" disabled={busy} onclick={scan}><QrCode size={18} />{busy ? 'Pairing' : 'Scan the code'}</button>
    <details><summary class="soft">Paste the code instead</summary>
      <form class="row" style:margin-top="8px" onsubmit={(e) => { e.preventDefault(); join(code); }}><input bind:value={code} aria-label="Pairing code" placeholder="rooted:1:" required /><button class="btn" disabled={busy}>Pair</button></form>
    </details>
  {/if}
{:else}
  <label class="row"><span class="grow">Sync with my phone<br /><span class="soft small">Direct and encrypted over your own Wi-Fi. Nothing goes to a server.</span></span><input class="switch" type="checkbox" checked={db.status.syncOn} disabled={busy} onchange={async (e) => { const el = e.currentTarget; await host(el.checked); el.checked = db.status.syncOn; }} /></label>
  {#if qr}
    <div class="qr"><div class="code">{@html qr}</div>
      <div class="stack">
        <ol><li>Put your phone and laptop on the same Wi-Fi.</li><li>If the laptop asks, allow Rooted on this network.</li><li>On the phone, open Rooted, then Settings, then Scan the code.</li></ol>
        <p class="soft small">Treat this code like a password. Anyone who scans it on your Wi-Fi can read your planner.</p>
        <div class="row wrap"><button class="btn" onclick={() => navigator.clipboard.writeText(db.status.pairing).then(() => db.say('Code copied'))}>Copy code</button><button class="btn" disabled={busy} onclick={() => host(true, true)}>New code</button></div>
      </div>
    </div>
  {/if}
{/if}
{#if scanning}<div class="finder"><p>Point at the code on your laptop</p><b></b><button class="btn main" onclick={stopScan}>Cancel</button></div>{/if}

<style>
  .qr { display: flex; flex-wrap: wrap; gap: 24px; align-items: center; } .qr .stack { flex: 1 1 260px; }
  .code { width: 210px; padding: 6px; border-radius: 18px; background: #fff; } .code :global(svg) { display: block; width: 100%; height: auto; }
  ol { list-style: decimal; padding-left: 20px; display: grid; gap: 6px; } summary { cursor: pointer; padding: 8px 0; }
  .finder { position: fixed; inset: 0; z-index: 90; visibility: visible; display: grid; place-content: center; justify-items: center; gap: 24px; } .finder p { background: #0b1c25d9; color: #fff; padding: 10px 18px; border-radius: 14px; } .finder b { width: 250px; height: 250px; border: 4px solid #fff; border-radius: 32px; }
  :global(html.scanning), :global(html.scanning body) { background: transparent !important; } :global(html.scanning body) { visibility: hidden; }
</style>
