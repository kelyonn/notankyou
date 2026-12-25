// Step 2. Fights the night. Runs in a container with no network, no secrets and nothing to write to.
// Every battle gets a process of its own, so one that hangs can be killed from outside.
import fs from 'node:fs';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { night, standings } from '../site/engine.js';
import { unpack } from '../site/code.js';
import { house } from '../site/house.js';
export const STUCK = 3000, WHOLE = 150000, FULL = 40;

// One battle. If it hangs or crashes, the tank that was thinking is switched off and the battle starts again.
export async function duel(entries, seed, { stuck = STUCK, whole = WHOLE, log = () => {} } = {}) {
  const off = new Set();
  for (;;) {
    const job = JSON.stringify({ seed, entries: entries.map((e, i) => ({ name: e.name, build: e.build, code: off.has(i) ? null : e.code })) });
    const got = await new Promise(done => {
      const p = spawn(process.execPath, ['--max-old-space-size=1024', new URL('./battle.mjs', import.meta.url).pathname], { stdio: ['pipe', 'pipe', 'ignore', 'pipe'], env: {} }), out = []; let who = -1, t, over = false;
      const end = ok => { if (over) return; over = true; clearTimeout(t); clearTimeout(cap); p.kill('SIGKILL'); done({ ok, who }); }, feed = () => { clearTimeout(t); t = setTimeout(() => end(null), stuck); }, cap = setTimeout(() => end(null), whole);
      t = setTimeout(() => end(null), 20000);
      p.stdio[3].on('data', b => { const s = b.toString().trim().split('\n').pop(); if (/^\d+$/.test(s)) who = +s; feed(); }); p.stdout.on('data', b => out.push(b)); p.stdin.on('error', () => {}); p.on('error', () => end(null));
      p.on('close', () => { try { end(JSON.parse(Buffer.concat(out).toString())); } catch { end(null); } }); p.stdin.end(job);
    });
    if (got.ok) return { r: got.ok, off: [...off] };
    if (got.who < 0 || off.has(got.who)) throw new Error('A battle broke and no tank was to blame.');
    log(`pulled out: ${entries[got.who].name}`); off.add(got.who);
  }
}
const pool = n => { let free = n; const line = []; return async f => { if (!free) await new Promise(d => line.push(d)); else free--; try { return await f(); } finally { if (line.length) line.shift()(); else free++; } }; };

export async function wholeNight(raw, { seed = randomInt(1, 2 ** 24), cpus = os.availableParallelism(), log = () => {}, ...how } = {}) {
  const E = [], names = new Set(), one = n => { let k = n, i = 2; while (names.has(k.toLowerCase())) k = `${n.slice(0, 11)} ${i++}`; names.add(k.toLowerCase()); return k; }, broken = [];
  const H = house(); H.forEach(h => names.add(h.name.toLowerCase())); // nobody can pass for a house tank
  for (const { by, tank } of raw) { try { const t = await unpack(tank); E.push({ ...t, name: one(t.name), by }); } catch { broken.push(by); } }
  H.slice(0, Math.max(0, FULL - E.length)).forEach((h, i) => E.push({ ...h, h: i }));
  const slot = pool(cpus), out = new Set(), heats = await night({ count: E.length, seed, fight: (who, s) => slot(async () => { const d = await duel(who.map(i => E[i]), s, { ...how, log }); d.off.forEach(k => out.add(who[k])); return d.r; }) });
  return { seed, broken, froze: [...out], entries: E.map(e => (e.by ? { by: e.by, name: e.name, art: e.art } : { h: e.h, name: e.name })), heats, order: standings(heats) };
}
if (import.meta.main ?? process.argv[1].endsWith('fight.mjs')) {
  const t = Date.now(), { night: d, entries } = JSON.parse(fs.readFileSync('in/entries.json', 'utf8')), N = await wholeNight(entries, { log: s => console.error(s) });
  console.error(`${N.entries.length} tanks, ${N.heats.length} battles, ${((Date.now() - t) / 1000).toFixed(1)} s`);
  process.stdout.write(JSON.stringify({ d, ...N }));
}
