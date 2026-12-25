// Step 3. Takes the result as plain data, trusts none of it, and rebuilds every file from scratch.
import fs from 'node:fs';
import { cleanArt } from '../site/art.js';
import { niceName } from '../site/code.js';
import { house } from '../site/house.js';
import { rude } from './words.mjs';
export const KEEP = 30, TOP = 100;
const bad = m => { throw new Error(`The result is not what a battle looks like: ${m}`); };
const int = (v, a, b, m) => (Number.isInteger(v) && v >= a && v <= b ? v : bad(m)), list = (v, a, b, m) => (Array.isArray(v) && v.length >= a && v.length <= b ? v : bad(m));
const text = (s, n) => String(s ?? '').replace(/[\p{C}<>]/gu, '').replace(/https?:\S*|www\.\S*/gi, '').slice(0, n);
const oneOf = (v, set, m) => (set.includes(v) ? v : bad(m)), perm = (v, n, m) => { const o = list(v, n, n, m).map(i => int(i, 0, n - 1, m)); return new Set(o).size === n ? o : bad(m); };

export function cleanBattle(r, names) {
  const n = names.length, w = int(r.w, 5, 400, 'width'), h = int(r.h, 5, 400, 'height'), id = v => int(v, 0, n - 1, 'tank'), x = v => int(v, 0, w - 1, 'x'), y = v => int(v, 0, h - 1, 'y'), far = v => int(v, -999, 999, 'aim'), by = v => (v == null ? null : id(v));
  const EV = {
    close: () => ({}), heart: e => ({ x: x(e.x), y: y(e.y) }), boom: e => ({ x: x(e.x), y: y(e.y) }), break: e => ({ x: x(e.x), y: y(e.y) }), heal: e => ({ id: id(e.id), x: x(e.x), y: y(e.y) }), mine: e => ({ id: id(e.id), x: x(e.x), y: y(e.y) }),
    hurt: e => ({ id: id(e.id), by: by(e.by), why: oneOf(e.why, ['shell', 'mine', 'ice'], 'why'), x: x(e.x), y: y(e.y) }), dead: e => ({ id: id(e.id), by: by(e.by), why: oneOf(e.why, ['shell', 'mine', 'ice'], 'why'), x: x(e.x), y: y(e.y) }),
    fire: e => ({ id: id(e.id), x0: x(e.x0), y0: y(e.y0), x: x(e.x), y: y(e.y), ax: far(e.ax), ay: far(e.ay), hit: int(e.hit, 0, 2, 'hit') }),
    glow: e => (/^#[0-9a-f]{6}$/i.test(e.c) ? { id: id(e.id), c: e.c } : bad('glow')), say: e => { const t = text(e.text, 24); return t && !rude(t) ? { id: id(e.id), text: t } : null; }, stall: e => ({ id: id(e.id), why: oneOf(e.why, ['slow', 'error', 'crash'], 'stall') }),
  };
  const slots = list(r.slots, 1, 260, 'moves').map(s => ({ z: list(s.z, 4, 4, 'zone').map(v => int(v, -50, 450, 'zone')), ev: list(s.ev, 0, n * 12 + 20, 'events').flatMap(e => { const f = e && Object.hasOwn(EV, e.e) ? EV[e.e](e) : bad('event'); return f ? [{ e: e.e, ...f }] : []; }), t: list(s.t, n, n, 'tanks').map(t => (t === 0 ? 0 : (list(t, 4, 4, 'tank'), [x(t[0]), y(t[1]), int(t[2], 0, 3, 'way'), int(t[3], 0, 300, 'health')]))) }));
  return { v: 2, seed: int(r.seed, 0, 2 ** 40, 'seed'), w, h, turns: int(r.turns, 0, 99, 'turns'), names, max: list(r.max, n, n, 'max').map(v => int(v, 1, 300, 'max')), start: list(r.start, w * h, w * h, 'field').map(v => int(v, 0, 2, 'field')), slots, place: perm(r.place, n, 'order'), kills: list(r.kills, n, n, 'kills').map(v => int(v, 0, n, 'kills')) };
}
const points = (at, n) => Math.round((100 * (n - 1 - at)) / Math.max(1, n - 1)); // the share of the field a tank outlasted

export function settle({ out, entered, state, repo = '', again = false }) {
  const inn = new Set(entered.entries.map(e => e.by)), H = house(), d = entered.night; if (!/^\d{4}-\d\d-\d\d$/.test(d)) bad('date');
  const seen = new Set(), taken = new Set(H.map(h => h.name.toLowerCase())), E = list(out.entries, 2, 10100, 'entries').map((e, i) => {
    if (e.by === undefined) { const h = int(e.h, 0, H.length - 1, 'house tank'); if (seen.has(h)) bad('house tank twice'); seen.add(h); return { h, name: H[h].name, key: `:${h}` }; }
    if (!inn.has(e.by) || seen.has(e.by)) bad('someone who did not enter'); seen.add(e.by); let name = niceName(e.name); if (rude(name)) name = 'No Name'; let k = name; for (let j = 2; taken.has(k.toLowerCase()); j++) k = `${name.slice(0, 11)} ${j}`; taken.add(k.toLowerCase());
    return { by: e.by, name: k, key: e.by, art: cleanArt(e.art) };
  }), n = E.length, order = perm(out.order, n, 'standings');
  const heats = list(out.heats, 1, 600, 'battles').map((h, i, all) => { const who = list(h.who, 2, 40, 'heat').map(k => int(k, 0, n - 1, 'heat')); if (new Set(who).size !== who.length || !!h.final !== (i === all.length - 1)) bad('heat'); return { round: int(h.round, 0, 9, 'round'), who, r: cleanBattle(h.r, who.map(k => E[k].name)) }; });
  const file = h => ({ d, r: h.r, who: h.who.map(k => (E[k].by ? { by: E[k].by, art: E[k].art } : { h: E[k].h })) }), final = heats.at(-1); if (order[0] !== final.who[final.r.place[0]]) bad('winner');
  const nights = state.nights.filter(q => q.d !== d); if (!again && nights.length !== state.nights.length) bad('this night is already fought');
  const no = state.nights.find(q => q.d === d)?.no ?? (state.nights.at(-1)?.no || 0) + 1, kills = new Map(); for (const h of heats) h.who.forEach((k, i) => kills.set(k, (kills.get(k) || 0) + h.r.kills[i]));
  nights.push({ d, no, n, all: order.map(k => [E[k].key, E[k].name, kills.get(k)]) }); nights.sort((a, b) => (a.d < b.d ? -1 : 1)); const last = nights.slice(-KEEP);
  const T = new Map(); for (const q of last) q.all.forEach(([key, name, got], at) => { const t = T.get(key) || { key, pts: 0, wins: 0, got: 0, nights: 0 }; t.name = name; t.pts += points(at, q.n); t.wins += at === 0; t.got += got; t.nights++; T.set(key, t); });
  const wins = { ...state.wins }; if (state.nights.length === nights.length - 1) wins[E[order[0]].key] = (wins[E[order[0]].key] || 0) + 1;
  const art = { ...state.art }; for (const e of E) if (e.by) art[e.by] = e.art; for (const k of Object.keys(art)) if (!T.has(k)) delete art[k];
  const board = [...T.values()].sort((a, b) => b.pts - a.pts || b.wins - a.wins || b.got - a.got || (a.key < b.key ? -1 : 1)).slice(0, TOP).map(t => ({ ...(t.key[0] === ':' ? { h: +t.key.slice(1) } : { by: t.key, art: art[t.key] }), name: t.name, pts: t.pts, wins: t.wins, got: t.got, nights: t.nights }));
  const people = {}; order.forEach((k, at) => { if (E[k].by) people[E[k].by.toLowerCase()] = { at: at + 1, name: E[k].name }; }); heats.forEach((h, i) => h.who.forEach((k, j) => { if (E[k].by) { const p = people[E[k].by.toLowerCase()]; p.heat = i === heats.length - 1 ? 'final' : i; p.id = j; } }));
  const why = new Map(); (out.heats || []).forEach(h => h.r.slots.forEach(s => s.ev.forEach(e => { if (e.e === 'stall' && !why.has(h.who[e.id])) why.set(h.who[e.id], text((e.line ? `line ${+e.line}: ` : '') + e.msg, 160)); }))); for (const [k, m] of why) if (E[k].by && m) people[E[k].by.toLowerCase()].trouble = m;
  for (const by of list(out.broken, 0, 1e4, 'broken')) if (inn.has(by) && !seen.has(by)) people[by.toLowerCase()] = { trouble: 'That tank could not be read. Enter it again from the page.' };
  return {
    state: { nights: last, wins, art }, final: file(final), heats: heats.slice(0, -1).map(file), people,
    board: { repo: /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : '', d, no, n, battles: heats.length, board, nights: last.map(q => ({ d: q.d, no: q.no, n: q.n, won: q.all[0][1], ...(q.all[0][0][0] === ':' ? { h: +q.all[0][0].slice(1) } : { by: q.all[0][0], art: art[q.all[0][0]] }) })) },
  };
}
export function save(R, dir = 'site/data', keep = 'state/nights.json') {
  const put = (f, v) => fs.writeFileSync(`${dir}/${f}`, JSON.stringify(v)); fs.mkdirSync(`${dir}/nights`, { recursive: true }); fs.rmSync(`${dir}/heats`, { recursive: true, force: true }); if (R.heats.length) fs.mkdirSync(`${dir}/heats`);
  put(`nights/${R.board.d}.json`, R.final); R.heats.forEach((h, i) => put(`heats/${i}.json`, h)); put('people.json', R.people); put('board.json', R.board); fs.writeFileSync(keep, JSON.stringify(R.state));
  const on = new Set(R.board.nights.map(q => `${q.d}.json`)); for (const f of fs.readdirSync(`${dir}/nights`)) if (!on.has(f)) fs.rmSync(`${dir}/nights/${f}`);
}
if (import.meta.main ?? process.argv[1].endsWith('publish.mjs')) {
  if (fs.statSync('out/night.json').size > 4e8) bad('far too big'); const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
  const R = settle({ out: read('out/night.json'), entered: read('in/entries.json'), state: read('state/nights.json'), repo: process.env.GITHUB_REPOSITORY, again: !!process.env.AGAIN }); save(R); console.log(`Night ${R.board.no}: ${R.board.nights.at(-1).won} won against ${R.board.n - 1} others.`);
}
