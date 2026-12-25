import { fairBuild } from './engine.js';
import { house } from './house.js';
import { Replay } from './replay.js';
import { Snow } from './snow.js';
import { Garage, fresh, portrait } from './garage.js';
import { pack, unpack, niceName } from './code.js';
import { cleanArt, sprite } from './art.js';
import { clamp, lerp, esc } from './util.js';
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const S = { T: 0, play: !calm, follow: -1, yours: -1, cam: null, wait: 0, entries: null, pals: [], hold: false };
let arena, rep, garage, held = false, was = 0;
const crowd = n => { const h = house(), out = []; for (let k = 0; out.length < n; k++) for (const t of h) { if (out.length >= n) break; out.push(k ? { ...t, name: `${t.name} ${k + 1}` } : t); } return out; };

function open(r, entries, yours, title, from = 0) {
  rep = new Replay(r); S.entries = entries; S.yours = yours; S.follow = -1; S.T = from; S.cam = null; S.wait = 0; S.n = entries.length; if (arena) arena.load(rep, entries.map(e => e.art), r.names);
  const top = r.place[0]; $('line').textContent = `${S.n} tanks go in. One comes out.`; $('won').textContent = `${r.names[top]} ${title}`;
  const O = $('order'); O.replaceChildren(); r.place.slice(0, 60).forEach((id, i) => { const b = document.createElement('button'); b.dataset.id = id; if (id === yours) b.className = 'me'; b.append(portrait(entries[id].art, i ? 150 : 420)); b.insertAdjacentHTML('beforeend', `<span>${esc(r.names[id])}</span><small>${th(i + 1)}${r.kills[id] ? `, got ${r.kills[id]}` : ''}</small>`); O.append(b); });
}
$('order').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.follow = +b.dataset.id; S.T = 0; S.wait = 0; play(true); $('arena').scrollIntoView(); };
function play(p) { S.play = p; $('play').setAttribute('aria-label', p ? 'Pause' : 'Play'); $('play').innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="${p ? 'M6 4h4.500v16H6zM13.500 4H18v16h-4.500z' : 'M7 3.500 20 12 7 20.500z'}"/></svg>`; }
$('play').onclick = () => { if (!S.play && S.T >= rep.end - 0.01) S.T = 0; play(!S.play); };
$('scrub').oninput = e => { S.T = (e.target.value / 1000) * rep.end; S.wait = 0; S.cam = null; }; $('scrub').onpointerdown = () => (held = true); addEventListener('pointerup', () => (held = false));
$('sky').onclick = e => { if (!S.cam) return; const P = rep.at(S.T), b = $('sky').getBoundingClientRect(), x = (e.clientX - b.left - arena.pw / 2) / S.cam.cell + S.cam.x - 0.5, y = (e.clientY - b.top - arena.ph / 2) / S.cam.cell + S.cam.y - 0.5; let best = -1, d = 1.4; for (const t of P.tanks) { const q = Math.hypot(t.x - x, t.y - y); if (t.alive && q < d) { d = q; best = t.id; } } S.follow = best; };

// the nights that were fought for real
const HOUSE = house(), get = async f => { const r = await fetch(`./data/${f}`); if (!r.ok) throw new Error(f); return r.json(); }, artOf = q => (q.by ? cleanArt(q.art) : HOUSE[q.h].art), th = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const day = (d, o = { day: 'numeric', month: 'short' }) => new Date(d + 'T12:00Z').toLocaleDateString(undefined, { ...o, timeZone: 'UTC' }); let B = null, shown = null;
const when = d => { const ago = Math.round((Date.parse(new Date().toLocaleDateString('en-CA')) - Date.parse(d)) / 864e5); return ago <= 0 ? 'won tonight' : ago === 1 ? 'won last night' : `won on ${day(d)}`; };
async function night(d, from) { const N = await get(`nights/${d}.json`); shown = N; open(N.r, N.who.map(q => ({ ...q, art: artOf(q) })), -1, when(d), from); document.querySelectorAll('#nights button').forEach(b => b.setAttribute('aria-pressed', b.dataset.d === d)); }
async function watch(key) { // someone's own battle: the last one, or the heat they went out in
  const mine = q => (q.by ? q.by.toLowerCase() : `:${q.h}`) === key; if (!shown || shown.d !== B.d || shown.heat != null || !shown.who.some(mine)) { await night(B.d); if (!shown.who.some(mine)) { const p = (await get('people.json'))[key]; if (!p || p.heat == null || p.heat === 'final') return false; const N = { ...(await get(`heats/${p.heat}.json`)), heat: p.heat }; shown = N; open(N.r, N.who.map(q => ({ ...q, art: artOf(q) })), -1, 'won that heat'); } }
  S.follow = shown.who.findIndex(mine); S.yours = S.follow; S.T = 0; S.wait = 0; play(true); $('arena').scrollIntoView(); return true;
}
$('find').onsubmit = async e => {
  e.preventDefault(); const k = $('who').value.trim().replace(/^@/, '').toLowerCase(), out = t => ($('found').textContent = t); if (!k) return $('who').focus();
  try { const p = (await get('people.json'))[k]; if (!p) return out('No tank under that name in the last battle.'); if (p.at) await watch(k); out((p.at ? `${p.name} came ${th(p.at)} of ${B.n}.` : '') + (p.trouble ? ` It had trouble. ${p.trouble}` : '')); } catch { out('That did not load. Try again in a minute.'); }
};
function ranks(all) {
  const top = B.board[0].pts || 1; $('ranks').replaceChildren(...B.board.slice(0, all ? 100 : 10).map((t, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), a = artOf(t), way = document.createElement('i'); b.dataset.k = t.by ? t.by.toLowerCase() : `:${t.h}`; way.className = 'way'; way.style.setProperty('--w', t.pts / top); const tr = document.createElement('i'); tr.style.backgroundImage = `url(${sprite(a.track, 64, '#a08fae').toDataURL()})`; way.append(tr, portrait(a, 128));
    b.innerHTML = `<b>${i + 1}</b><span>${esc(t.name)}<small>${t.by ? esc(t.by) : 'house tank'}${t.wins ? `, won ${t.wins === 1 ? 'once' : t.wins === 2 ? 'twice' : t.wins + ' times'}` : ''}</small></span>`; b.append(way); b.insertAdjacentHTML('beforeend', `<em>${t.pts}</em>`); li.append(b); return li;
  })); $('more').hidden = all || B.board.length <= 10;
}
$('ranks').onclick = e => { const b = e.target.closest('button'); if (b) watch(b.dataset.k).catch(() => {}); }; $('more').onclick = () => ranks(true);
$('nights').onclick = e => { const b = e.target.closest('button'); if (b) night(b.dataset.d).then(() => { $('found').textContent = ''; play(true); $('arena').scrollIntoView(); }).catch(() => {}); };
function front() {
  $('nights').replaceChildren(...B.nights.slice().reverse().map(q => { const b = document.createElement('button'); b.dataset.d = q.d; b.append(portrait(artOf(q), 160)); b.insertAdjacentHTML('beforeend', `<span>${esc(q.won)}</span><small>${day(q.d)}</small>`); return b; })); ranks(false);
  $('foot').innerHTML = B.repo ? `<p>Every tank runs on its own code. House tanks fill the empty spots.</p><p><a href="https://github.com/${esc(B.repo)}">The code</a></p>` : '<p>Preview. These nights were really fought, but only by sample tanks.</p>';
}
// entering means opening an issue on GitHub with the tank inside
const WHEN = () => { const d = new Date(); d.setUTCHours(15, 30, 0, 0); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }; let text = '';
async function ticket(me) { text = await pack({ ...me, name: niceName(me.name) }).catch(() => ''); if (!B || !B.repo) return $('enter').removeAttribute('href'); const go = b => `https://github.com/${B.repo}/issues/new?title=${encodeURIComponent(`Tank: ${niceName(me.name)}`)}&body=${encodeURIComponent(b)}`, whole = go(`My tank for tonight. To change it, enter again. To pull it out, close this.\n\n\`\`\`\n${text}\n\`\`\``); $('enter').dataset.long = whole.length > 7500 ? 1 : ''; $('enter').href = whole.length > 7500 ? go('Paste your tank here. It is already copied.') : whole; }
$('enter').onclick = e => {
  const no = t => { e.preventDefault(); say(t, true); }; if (niceName(garage.me.name) === 'Yours') { no('Give it a name first.'); return $('name').focus(); } if (text.length > 24000) return no('That is too much for one tank. Use fewer strokes or shorter code.'); if (!B.repo) return no('Entering opens once the arena is online. You can practise now.');
  if ($('enter').dataset.long) navigator.clipboard.writeText(text).catch(() => {}); say(`Submit it on GitHub and it fights at ${WHEN()} or a bit after.`);
};

// the view closes in as the ice does, or sticks with one tank
function camera(P, dt) {
  const w = arena.pw, h = arena.ph, top = 84, foot = 78, H = h - top - foot, z = P.zone, x0 = Math.max(-1, z[0] - 1), y0 = Math.max(-1, z[1] - 1), x1 = Math.min(rep.w + 1, z[2] + 1), y1 = Math.min(rep.h + 1, z[3] + 1); let cell = Math.min(w / (x1 - x0), H / (y1 - y0), 92), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const t = S.follow >= 0 && P.tanks[S.follow];
  if (t && t.alive) { cell = Math.max(cell, Math.min(w, H * 1.5) / 13); cx = t.x + 0.5; cy = t.y + 0.5; }
  else if (cell < 23) { cell = Math.min(23, H / (y1 - y0) > 23 ? 23 : Math.max(16, H / (y1 - y0))); let sx = 0, sy = 0, k = 0; for (const e of rep.near(P.T + 3, 7)) if (e.x != null) { const q = e.k === 'dead' ? 4 : 1; sx += e.x * q; sy += e.y * q; k += q; } if (k) { const hw = w / cell / 2, hh = H / cell / 2; cx = x1 - x0 > hw * 2 ? clamp(sx / k, x0 + hw, x1 - hw) : cx; cy = y1 - y0 > hh * 2 ? clamp(sy / k, y0 + hh, y1 - hh) : cy; } }
  const want = { x: cx, y: cy + (foot - top) / 2 / cell, cell }; if (!S.cam) return (S.cam = want); const k = Math.min(1, dt * (t ? 5 : 2.4)); for (const q in want) S.cam[q] = lerp(S.cam[q], want[q], k);
  let shake = 0; if (!calm) for (const e of P.fx) if (e.k === 'dead' && P.T - e.t < 0.5) shake = Math.max(shake, 0.5 - (P.T - e.t)); return { ...S.cam, x: S.cam.x + Math.sin(P.T * 90) * shake * 0.12, y: S.cam.y + Math.cos(P.T * 77) * shake * 0.12 };
}
const VERB = { shell: 'got', mine: 'blew up' }; let said = '', dark = null;
function hud(P, G) {
  let s = ''; const N = rep.r.names; for (const d of rep.deaths) if (d.t <= P.T && P.T - d.t < 3) s = d.by != null ? `${N[d.by]} ${VERB[d.why] || 'got'} ${N[d.id]}` : `${N[d.id]} fell through the ice`; if (S.follow >= 0 && P.tanks[S.follow].alive && !P.over) s = `Watching ${N[S.follow]}`; if (P.over) s = `${N[P.winner]} wins`;
  if (s !== said) { said = s; if (s) $('call').textContent = s; $('call').dataset.on = !!s; } $('left').textContent = `${P.left} left`; if (!held) $('scrub').value = (P.T / rep.end) * 1000; $('track').style.setProperty('--at', (P.T / rep.end) * 100 + '%');
  const dk = G && (G.dark || P.zone[1] > -4); if (G && dk !== dark) { dark = dk; const q = $('arena').style; q.setProperty('--on', dark ? '#fff' : '#101a35'); q.setProperty('--off', dark ? '#101a35' : '#fff'); q.setProperty('--halo', dark ? '#0c1430' : '#fff'); }
}
function draw(now, dt) { const P = rep.at(S.T); if (arena && arena.pw) hud(P, arena.draw(P, now, dt, camera(P, dt), { follow: S.follow, yours: S.yours })); }
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (ms - was) / 1000 || 0), now = ms / 1000; was = ms; if (S.hold || document.hidden || !rep) return;
  const on = $('arena').getBoundingClientRect().bottom > 0; if (S.play && !held && on) { S.T += dt * 3.9; if (S.T >= rep.end) { S.T = rep.end; S.wait += dt; if (S.wait > 2.5) { S.wait = 0; S.T = 0; S.cam = null; S.follow = -1; } } }
  if (on) draw(now, dt); garage && garage.tick(now, dt);
}

// sending a tank in
let worker = null, dog = 0; const say = (t, bad) => { $('note').textContent = t; $('note').dataset.bad = !!bad; }, DOWN = 'The arena did not start in this browser. The battle above still plays.';
function send() {
  const me = garage.me, size = +$('crowd').value, names = new Set(), one = n => { let k = n, i = 2; while (names.has(k.toLowerCase())) k = `${n.slice(0, 13)} ${i++}`; names.add(k.toLowerCase()); return k; };
  const entries = [{ name: niceName(me.name), art: cleanArt(me.art), build: fairBuild(me.build), code: me.code, own: true }, ...S.pals.map(p => ({ ...p, own: true }))].map(e => ({ ...e, name: one(e.name) })); entries.push(...crowd(size).slice(0, size - entries.length).map(e => ({ ...e, name: one(e.name) })));
  const seed = 1 + ((Math.random() * 1e6) | 0); let asked = '', direct = false; worker && worker.terminate(); $('go').disabled = true; say('Fighting…');
  const stop = (t, bad) => { clearTimeout(dog); worker && worker.terminate(); worker = null; $('go').disabled = false; say(t, bad); }, feed = ms => { clearTimeout(dog); dog = setTimeout(() => stop(asked ? `${asked} froze the arena, so it was pulled out.` : DOWN, true), ms); };
  const hear = d => { if (!direct) feed(4000); if (d.asking) asked = d.asking; if (d.failed) stop(DOWN, true); if (d.bad) stop(`${d.bad.name}: ${d.bad.line ? `line ${d.bad.line}, ` : ''}${d.bad.msg}`, true);
    if (d.r) { const r = d.r, at = r.place.indexOf(0) + 1, f = r.slots.flatMap(q => q.ev).find(e => e.e === 'stall' && e.id === 0); stop(`${r.names[0]} came ${th(at)} of ${size}.${f ? ` It lost turns: ${f.line ? `line ${f.line}, ` : ''}${f.msg}` : ''}`, !!f); open(r, entries, 0, 'won your practice'); play(true); $('arena').scrollIntoView(); } };
  const plain = entries.map(({ name, build, code, own }) => ({ name, build, code, own })), here = async () => { if (direct || asked) return; direct = true; worker = null; clearTimeout(dog); try { (await import('./worker.js')).fight({ entries: plain, seed }, hear); } catch { stop(DOWN, true); } };
  try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); worker.onerror = here; worker.onmessage = e => hear(e.data); feed(20000); worker.postMessage({ entries: plain, seed }); } catch { here(); }
}
$('go').onclick = send;
$('copy').onclick = () => { pack(garage.me).then(t => navigator.clipboard.writeText(t)).then(() => say('Copied. Send it to a friend, and they can add it to their battle.')).catch(async () => { $('friend').hidden = false; $('fcode').value = await pack(garage.me).catch(() => ''); $('fcode').select(); say('Copy the text in the box below.'); }); };
$('paste').onclick = () => { $('friend').hidden = !$('friend').hidden; if (!$('friend').hidden) { $('fcode').value = ''; $('fcode').focus(); } };
const pals = () => { $('pals').innerHTML = S.pals.map((p, i) => `<button data-i="${i}" aria-label="Remove ${esc(p.name)}">${esc(p.name)} ×</button>`).join(''); };
$('fadd').onclick = async () => { try { if (S.pals.length > 20) throw 0; const p = await unpack($('fcode').value); S.pals.push(p); store.set('tank-pals', S.pals); pals(); $('friend').hidden = true; say(`${p.name} is in the next battle.`); } catch { say('There is no tank in that text. Ask your friend to press Copy my tank.', true); } };
$('pals').onclick = e => { const b = e.target.closest('button'); if (b) { S.pals.splice(+b.dataset.i, 1); store.set('tank-pals', S.pals); pals(); } };

const hot = window.claude && window.claude.hot; hot && hot.snapshot && hot.snapshot(() => ({ me: garage && garage.me, T: S.T }));
const good = m => { try { if (!m || !m.art || !m.brain || typeof m.code !== 'string') return null; return { ...fresh(), ...m, art: cleanArt(m.art), build: fairBuild(m.build) }; } catch { return null; } };
async function boot(d) {
  try { arena = new Snow($('sky')); } catch { $('call').textContent = 'This needs a browser with WebGL.'; $('call').dataset.on = true; }
  if (arena) new ResizeObserver(() => { arena.size($('sky').clientWidth, $('sky').clientHeight, Math.min(devicePixelRatio || 1, 2)); S.cam = null; }).observe($('sky'));
  try { B = await get('board.json'); await night(B.d, (d && d.T) || 9); front(); } catch { $('call').textContent = 'Last night did not load. Try again in a minute.'; $('call').dataset.on = true; }
  garage = new Garage(good(d && d.me) || good(store.get('tank-me')) || fresh(), me => { store.set('tank-me', me); ticket(me); }); say(`Fought every night around ${WHEN()}. Entering opens GitHub, where your tank and its code are public.`); S.pals = (store.get('tank-pals') || []).slice(0, 20).map(p => ({ name: niceName(p.name), art: cleanArt(p.art), build: fairBuild(p.build), code: String(p.code) })); pals(); play(S.play); requestAnimationFrame(frame);
}
window.__dusk = { S, go: T => { S.hold = true; S.T = T; S.cam = null; draw(12.3, 1); }, garage: () => garage, rep: () => rep, arena: () => arena };
hot && hot.ready ? hot.ready(boot) : boot(hot && hot.data);
