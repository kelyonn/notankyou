import test from 'node:test';
import assert from 'node:assert/strict';
import { pick } from '../nightly/collect.mjs';
import { wholeNight } from '../nightly/fight.mjs';
import { settle } from '../nightly/publish.mjs';
import { nightOf } from '../nightly/night.mjs';
import { rude } from '../nightly/words.mjs';
import { pack } from '../site/code.js';
import { dress } from '../site/art.js';
import { house } from '../site/house.js';

const good = "function turn(me, seen) {\n  const foe = seen.tanks[0]\n  if (foe && foe.clear) fireAt(foe)\n  foe ? driveRound(foe) : wander()\n}";
const tank = (name, code = good, more = {}) => pack({ name, art: dress(name.length), build: { armour: 2, engine: 1, gun: 2, eyes: 1 }, code, ...more });
const empty = () => ({ nights: [], wins: {}, art: {} }), copy = structuredClone;
const how = { cpus: 4, stuck: 1200 };

test('one tank per person, the newest, and nobody who is blocked', () => {
  const i = (login, body, more) => ({ user: { login, type: 'User' }, body, ...more });
  const got = pick([i('ann', 'hi TANK1.new there'), i('ann', 'TANK1.old'), i('bob', 'no tank'), i('cat', 'TANK1.x', { pull_request: {} }), i('Dan', 'TANK1.y'), { user: { login: 'robot[bot]', type: 'Bot' }, body: 'TANK1.z' }, i('eve', '```\nTANK1.a-b_c\n```'), i('fay', 'TANK1.' + 'a'.repeat(30000)), { user: null, body: 'TANK1.q' }], ['dan']);
  assert.deepEqual(got, [{ by: 'ann', tank: 'TANK1.new' }, { by: 'eve', tank: 'TANK1.a-b_c' }]);
});
test('a late start still counts for the same night', () => { assert.equal(nightOf(Date.parse('2026-12-25T15:07Z')), '2026-12-25'); assert.equal(nightOf(Date.parse('2026-12-26T02:00Z')), '2026-12-25'); });
test('obvious rude words are caught, ordinary names are not', () => {
  for (const s of ['F U C K', 'sh1t', 'fuuuck off', 'Shîthead', 'a55hole']) assert.ok(rude(s), s);
  for (const s of ['Scunthorpe', 'Classic', 'Assassin', 'Titanic', 'Cocktail', 'Peacock', 'Grapes', 'Quackers', ...house().map(h => h.name)]) assert.ok(!rude(s), s);
});

const HOSTILE = {
  hang: 'function turn(){new Array(4294967295).indexOf(1)}', hangLate: 'let n=0;function turn(){if(++n>4)new Array(4294967295).join("");driveTo(3,3)}', hangLoad: 'new Array(4294967295).indexOf(1);function turn(){}',
  loop: 'function turn(){for(;;){}}', memory: 'const a=[];function turn(){for(;;)a.push(new Array(1e4).fill("x"))}', typo: 'function turn(){\n  drve("up")\n}', broken: 'function turn( {', nothing: 'let a = 1', fetch: 'function turn(){fetch("https://example.com")}',
  talk: 'function turn(){say("<b>fuck</b>");wander()}', link: 'function turn(){say("https://a.example/x");wander()}', slow: 'const a=new Array(2e5).fill(1);function turn(){for(let i=0;i<40;i++)a.indexOf(2);wander()}',
};
let N, entered;
test('a night with hostile tanks still ends, and the honest ones play on', async t => {
  const raw = []; for (const [k, code] of Object.entries(HOSTILE)) raw.push({ by: k, tank: await tank(k, code) });
  raw.push({ by: 'ann', tank: await tank('Quackers') }, { by: 'bob', tank: await tank('Shit Tank') }, { by: 'cat', tank: 'TANK1.notatank' }, { by: 'greedy', tank: await tank('Greedy', good, { build: { armour: 99, gun: 99, engine: 99, eyes: 99 }, art: { body: [['c', 'url(x)', 1e99, NaN, 5], ['script', 1]], main: 'red' } }) });
  entered = { night: '2026-12-25', entries: raw }; N = JSON.parse(JSON.stringify(await wholeNight(raw, { ...how, seed: 7 })));
  assert.equal(N.entries.length, 40); assert.deepEqual(N.broken, ['cat']); assert.equal(N.heats.length, 1);
  const froze = N.froze.map(k => N.entries[k].by).sort(); for (const k of ['hang', 'hangLate', 'hangLoad']) assert.ok(froze.includes(k), k); assert.ok(N.froze.every(k => N.entries[k].by in HOSTILE), 'an honest tank was blamed: ' + froze);
  t.diagnostic(`frozen: ${froze.join(', ')}`);
});
test('the result becomes a page: names cleaned, links and rude words gone, reasons kept', () => {
  const R = settle({ out: copy(N), entered, state: empty(), repo: 'me/arena' }), names = R.final.r.names, all = JSON.stringify(R);
  assert.ok(names.includes('Quackers 2')); assert.ok(names.includes('No Name')); assert.ok(!/https?:|fuck|Shit T|url\(|script/.test(all)); assert.equal(R.board.no, 1); assert.equal(R.board.n, 40);
  assert.match(R.people.typo.trouble, /line 2: 'drve' is not defined/); assert.match(R.people.cat.trouble, /could not be read/); assert.equal(R.people.ann.heat, 'final'); assert.equal(names[R.people.ann.id], 'Quackers 2');
  assert.equal(R.board.board.length, 39 + 0 * 1 + 1); assert.equal(R.board.board[0].pts, 100); assert.equal(R.board.board.at(-1).pts, 0); assert.ok(R.board.board.every((b, i, a) => !i || a[i - 1].pts >= b.pts));
});
test('a forged result is refused', () => {
  const no = (why, change) => { const out = copy(N); change(out); assert.throws(() => settle({ out, entered, state: empty() }), undefined, why); }, p = N.entries.findIndex(e => e.by), f = o => o.heats[0].r;
  no('stranger', o => (o.entries[p].by = 'mallory')); no('twice', o => (o.entries[p].by = o.entries.find((e, i) => e.by && i !== p).by)); no('winner', o => o.order.reverse()); no('missing', o => o.order.pop()); no('event', o => f(o).slots[1].ev.push({ e: 'constructor' })); no('off the map', o => f(o).slots[1].ev.push({ e: 'boom', x: 1e9, y: 0 }));
  no('glow', o => f(o).slots[1].ev.push({ e: 'glow', id: 0, c: 'url(javascript:1)' })); no('field', o => (f(o).start[0] = '<img>')); no('health', o => (f(o).slots[0].t[0] = [1, 1, 1, '9'])); no('house', o => (o.entries.find(e => e.h != null).h = 400)); no('no battles', o => (o.heats = []));
});
test('a night counts once, and fighting it again replaces it', () => {
  const a = settle({ out: copy(N), entered, state: empty() }); assert.throws(() => settle({ out: copy(N), entered, state: a.state }));
  const b = settle({ out: copy(N), entered, state: a.state, again: true }); assert.equal(b.board.no, 1); assert.equal(b.board.nights.length, 1); assert.equal(b.board.board[0].pts, 100);
  const c = settle({ out: copy(N), entered: { ...entered, night: '2026-12-26' }, state: b.state }); assert.equal(c.board.no, 2); assert.equal(c.board.board[0].pts, 200); assert.equal(c.board.board[0].wins, 2);
});
test('only the last thirty nights count', () => { let state = empty(), r; for (let i = 0; i < 34; i++) { r = settle({ out: copy(N), entered: { ...entered, night: new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10) }, state }); state = r.state; } assert.equal(r.board.nights.length, 30); assert.equal(r.board.no, 34); assert.equal(r.board.board[0].pts, 3000); });
test('a big crowd goes through heats', async () => {
  const raw = []; for (let i = 0; i < 95; i++) raw.push({ by: `p${i}`, tank: await tank(`P${i}`, i === 50 ? HOSTILE.hang : good) });
  const e = { night: '2026-12-25', entries: raw }, big = JSON.parse(JSON.stringify(await wholeNight(raw, { ...how, seed: 3 }))), R = settle({ out: big, entered: e, state: empty() });
  assert.equal(big.entries.length, 95); assert.equal(R.heats.length, 3); assert.equal(R.final.r.names.length, 24); assert.equal(Object.keys(R.people).length, 95); assert.ok(big.entries.every(q => q.by), 'no house tanks when it is full');
  for (const [k, p] of Object.entries(R.people)) { const h = p.heat === 'final' ? R.final : R.heats[p.heat]; assert.equal(h.who[p.id].by, k); assert.equal(h.r.names[p.id], p.name); assert.equal(p.heat === 'final', p.at <= 24); }
});
