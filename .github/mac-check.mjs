// node mac-check.mjs <dmg> <pictures folder>: installs Rooted on a clean Mac, opens every page and takes pictures.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const [dmg, out] = process.argv.slice(2);
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', timeout: 60_000 }).trim();
const must = (ok, what) => { console.log(ok ? 'ok  ' : 'BAD ', what); if (!ok) process.exitCode = 1; };
mkdirSync(out, { recursive: true });

run('hdiutil', 'attach', dmg, '-nobrowse', '-mountpoint', '/tmp/rooted-dmg');
run('cp', '-R', '/tmp/rooted-dmg/Rooted.app', '/Applications/');
run('hdiutil', 'detach', '/tmp/rooted-dmg');
const exe = '/Applications/Rooted.app/Contents/MacOS/' + run('defaults', 'read', '/Applications/Rooted.app/Contents/Info', 'CFBundleExecutable');
run('codesign', '--verify', '--deep', '--strict', '/Applications/Rooted.app');
const kinds = run('lipo', '-archs', exe);
must(kinds.includes('arm64') && kinds.includes('x86_64'), `runs on Apple and Intel chips: ${kinds}`);

const data = join(tmpdir(), 'rooted-check'), settings = join(homedir(), 'Library/Application Support/app.rooted.planner');
mkdirSync(data, { recursive: true });
mkdirSync(settings, { recursive: true });
writeFileSync(join(settings, 'local.json'), JSON.stringify({ mcp_on: true, mcp_token: 'check', keep_running: true }));
writeFileSync(join(data, 'rooted.json'), JSON.stringify({ store_id: 'check', seq: 1, records: [{ id: 'profile', kind: 'profile', updated: 1, deleted: false, seq: 1, data: { name: 'Sam', height: 175, birthYear: 2000, sex: '', activity: 1.375, aim: 'keep', diet: 'any', wake: '06:30', sleepHours: 8, region: 'auto', theme: 'dark', tint: 'photo', backdrop: 'photo', waterOwn: 0, waterGoal: 2500, kcalGoal: 2250, remind: { habits: true, water: false, sleep: true }, toured: true } }] }));

const app = spawn(exe, [], { env: { ...process.env, ROOTED_DATA: data }, stdio: 'inherit' });
let ended = false;
app.on('exit', () => (ended = true));
await nap(8000);
must(!ended, 'opens and stays open');

// The same door an outside assistant uses, so this checks that too.
const door = spawn(exe, ['--mcp'], { stdio: ['pipe', 'pipe', 'inherit'] });
const waiting = new Map();
createInterface({ input: door.stdout }).on('line', (l) => { const m = JSON.parse(l); waiting.get(m.id)?.(m); });
let id = 0;
const ask = (method, params) => new Promise((ok, no) => { waiting.set(++id, ok); door.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); setTimeout(() => no(new Error(`${method} did not answer`)), 15_000).unref(); });
const tool = async (name, args = {}) => { const r = await ask('tools/call', { name, arguments: args }); must(r.result && !r.result.isError, `${name} ${JSON.stringify(args)}${r.result?.isError || r.error ? ' ' + JSON.stringify(r) : ''}`); };
const shot = (name) => run('screencapture', '-x', join(out, `${name}.png`));

await tool('add_task', { title: 'Call Dad', time: '18:30' });
await tool('add_habit', { title: 'Read ten pages', kind: 'study' });
await tool('log_water', { ml: 750 });
await tool('log_food', { name: 'Poha', kcal: 250, meal: 'breakfast' });
await tool('log_weight', { kg: 70 });
for (const page of ['today', 'plan', 'food', 'journal', 'body', 'progress', 'settings']) { await tool('open_page', { page }); await nap(2500); shot(page); }
await tool('open_page', { page: 'today' });
for (const look of [{ backdrop: 'glass' }, { backdrop: 'glass', tint: '#d4527f', theme: 'light' }, { backdrop: 'plain', tint: '#6f9079' }]) { await tool('change_settings', look); await nap(2500); shot('look-' + Object.values(look).join('-').replace('#', '')); }

// Closing hides the window, and the Dock icon brings it back.
const windows = () => +run('osascript', '-e', 'tell application "System Events" to count windows of (first process whose bundle identifier is "app.rooted.planner")');
try {
  run('osascript', '-e', 'tell application "System Events" to tell (first process whose bundle identifier is "app.rooted.planner") to click button 1 of window 1');
  await nap(1500);
  must(!ended && windows() === 0, 'closing the window keeps Rooted running');
  run('open', '-a', 'Rooted');
  await nap(1500);
  must(windows() === 1, 'the Dock icon brings the window back');
  shot('reopened');
} catch (e) { must(false, `could not check closing and reopening: ${e.message}`); }
console.log('processor use', run('sh', '-c', "ps -Ao %cpu,comm | grep -iE 'rooted|WebContent|WebKit.GPU' | grep -v grep"));
must(!ended, 'still open at the end');
door.kill();
app.kill();
process.exit();
