// The rules. Plain data in, plain data out: no clock, no network, no real randomness,
// so the same tanks and the same seed always give the same battle.
export const SLOTS = 3, HEART = 30, MINE = 35, COLD = 25;
export const OPEN = 0, ROCK = 1, TREE = 2;
export const POINTS = 6; // to share between armour, engine, gun and eyes, 0 to 3 each
export const build = b => ({ hp: 100 + b.armour * 6, dash: b.engine, dmg: 18 + b.gun * 9, sight: Math.round(8 + b.eyes * 2.5) });
export function fairBuild(b) { // never trust the numbers that came with an entry
  const o = {}; let left = POINTS;
  for (const k of ['armour', 'engine', 'gun', 'eyes']) { const v = Math.max(0, Math.min(3, left, Math.floor(+(b && b[k]) || 0))); o[k] = v; left -= v; }
  return o;
}
const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] }, DN = ['up', 'right', 'down', 'left'];
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// The field grows with the crowd.
export function field(n, seed) {
  const h = Math.max(12, Math.round(Math.sqrt((n * 23 * 3) / 5))), w = Math.max(18, Math.round((h * 5) / 3)), R = rng(seed * 977 + 5), c = new Array(w * h).fill(OPEN);
  const stamps = [[[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0]], [[0, 0]], [[0, 0], [1, 0], [1, 1], [2, 1]]];
  let left = Math.round((w * h) / 24);
  for (let i = 0; i < 4000 && left; i++) {
    const s = stamps[(R() * stamps.length) | 0], x = (R() * w) | 0, y = (R() * h) | 0, kind = R() < 0.22 ? ROCK : TREE;
    if (s.some(([a, b]) => { for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const X = x + a + j, Y = y + b + k; if (X < 0 || Y < 0 || X >= w || Y >= h || c[Y * w + X]) return true; } return false; })) continue;
    for (const [a, b] of s) c[(y + b) * w + x + a] = kind; left--;
  }
  return { w, h, c };
}
// The safe part of the ice shrinks towards a spot nobody knows in advance.
function zones(w, h, R) {
  const fw = 7, fh = 5, fx = Math.round((0.25 + R() * 0.5) * (w - fw)), fy = Math.round((0.25 + R() * 0.5) * (h - fh));
  return s => { const f = Math.min(1, s / 9), g = Math.max(0, s - 11); return { x0: Math.round(fx * f) + g, y0: Math.round(fy * f) + g, x1: Math.round(w + (fx + fw - w) * f) - g, y1: Math.round(h + (fy + fh - h) * f) - g }; };
}
export function flight(w, h, x0, y0, tx, ty, range) {
  const dx = tx - x0, dy = ty - y0, n = Math.max(Math.abs(dx), Math.abs(dy)), out = []; if (!n) return out;
  const sx = dx / n, sy = dy / n, st = Math.sqrt(sx * sx + sy * sy);
  for (let i = 1; i * st <= range; i++) { const x = Math.round(x0 + sx * i), y = Math.round(y0 + sy * i); if (x < 0 || y < 0 || x >= w || y >= h) break; out.push([x, y]); }
  return out;
}
const COLOR = /^#[0-9a-f]{6}$/i;
export function clean(raw) { // whatever a bot answers is junk until proven otherwise
  const o = { moves: [], say: null, glow: null }, m = raw && Array.isArray(raw.m) ? raw.m : [];
  for (const q of m.slice(0, SLOTS)) {
    const k = q && q.do, x = Math.round(+(q && q.x)), y = Math.round(+(q && q.y)), ok = Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) < 999 && Math.abs(y) < 999;
    if (k === 'drive' && Object.hasOwn(DIRS, q.dir)) o.moves.push({ do: k, dir: q.dir });
    else if ((k === 'to' || k === 'from' || k === 'round' || k === 'fire') && ok) o.moves.push({ do: k, x, y });
    else o.moves.push({ do: k === 'mine' ? 'mine' : 'wait' });
  }
  while (o.moves.length < SLOTS) o.moves.push({ do: 'wait' });
  if (raw && typeof raw.say === 'string') o.say = raw.say.replace(/[\p{C}<>]/gu, '').slice(0, 24) || null;
  if (raw && typeof raw.glow === 'string' && COLOR.test(raw.glow)) o.glow = raw.glow;
  return o;
}

// tanks: [{name, build, ask(view) -> {orders} | {fault}}]
export function battle({ tanks: entries, seed }) {
  const R = rng(seed), { w, h, c } = field(entries.length, seed), start = c.slice(), zoneAt = zones(w, h, R), at = (x, y) => y * w + x;
  const S = { turn: 0, z: zoneAt(0), mines: [], hearts: [], stage: 0 }, inZ = (x, y, z = S.z) => x >= z.x0 && y >= z.y0 && x < z.x1 && y < z.y1, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const occ = new Int16Array(w * h).fill(-1), mineAt = new Int16Array(w * h).fill(-1);
  // spread everyone out
  const free = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!c[at(x, y)]) free.push([x, y]);
  const near = free.map(() => 1e9), T = entries.map((e, i) => {
    let b = 0, bs = -1; for (let k = 0; k < free.length; k++) { const s = (i ? near[k] : 1) + R() * 3; if (s > bs) { bs = s; b = k; } }
    const [x, y] = free[b]; for (let k = 0; k < free.length; k++) near[k] = Math.min(near[k], (free[k][0] - x) ** 2 + (free[k][1] - y) ** 2);
    const s = build(e.build); occ[at(x, y)] = i;
    return { id: i, name: e.name, x, y, dir: x < w / 2 ? 1 : 3, ...s, max: s.hp, mines: 2, hitBy: null, loud: false, kills: 0, faults: 0, off: false, last: null };
  });
  const slots = [], order = [], alive = () => T.filter(t => t.hp > 0), snap = ev => slots.push({ z: [S.z.x0, S.z.y0, S.z.x1, S.z.y1], ev, t: T.map(t => (t.hp > 0 ? [t.x, t.y, t.dir, t.hp] : 0)) });
  snap([]);
  const prev = new Int8Array(w * h), q = new Int32Array(w * h);
  const step = (t, tx, ty) => { // first step of the shortest way there
    if (t.x === tx && t.y === ty) return -1;
    prev.fill(-1); let a = 0, b = 0, best = -1, bd = 1e9; q[b++] = at(t.x, t.y); prev[at(t.x, t.y)] = 9; const safe = inZ(tx, ty);
    while (a < b) { const i = q[a++], x = i % w, y = (i / w) | 0, d = Math.abs(x - tx) + Math.abs(y - ty); if (d < bd) { bd = d; best = i; if (!d) break; }
      for (let k = 0; k < 4; k++) { const X = x + DIRS[DN[k]][0], Y = y + DIRS[DN[k]][1]; if (!on(X, Y)) continue; const j = at(X, Y); if (prev[j] !== -1 || c[j] || mineAt[j] === t.id || (occ[j] >= 0 && !(X === tx && Y === ty)) || (safe && inZ(x, y) && !inZ(X, Y))) continue; prev[j] = k; q[b++] = j; } }
    let k = -1; for (let i = best; prev[i] !== 9; ) { k = prev[i]; i -= DIRS[DN[k]][0] + DIRS[DN[k]][1] * w; } return k;
  };
  const pick = (t, score) => { let b = -1, bs = -1e9; for (let k = 0; k < 4; k++) { const x = t.x + DIRS[DN[k]][0], y = t.y + DIRS[DN[k]][1]; if (!on(x, y) || c[at(x, y)] || occ[at(x, y)] >= 0 || mineAt[at(x, y)] === t.id) continue; let s = score(x, y, k) - (inZ(x, y) ? 0 : 9); for (let j = 0; j < 4; j++) { const X = x + DIRS[DN[j]][0], Y = y + DIRS[DN[j]][1]; if (on(X, Y) && !c[at(X, Y)] && inZ(X, Y)) s += 0.3; } if (s > bs) { bs = s; b = k; } } return b; };
  const clear = (t, o) => { for (const [x, y] of flight(w, h, t.x, t.y, o.x, o.y, 99)) { if (x === o.x && y === o.y) return true; if (c[at(x, y)]) return false; } return true; };
  const gap = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const view = t => {
    const list = []; for (const o of T) { if (o === t || o.hp <= 0) continue; const d = Math.sqrt((o.x - t.x) ** 2 + (o.y - t.y) ** 2); if (d > t.sight * (o.loud ? 1.6 : 1)) continue; const see = clear(t, o); if (!see && !o.loud) continue; list.push({ name: o.name, x: o.x, y: o.y, hp: o.hp, kills: o.kills, distance: gap(o, t), clear: see && d <= t.sight }); }
    const by = (a, b) => a.distance - b.distance;
    return { me: { name: t.name, x: t.x, y: t.y, hp: t.hp, max: t.max, mines: t.mines, kills: t.kills, hitBy: t.hitBy }, seen: { turn: S.turn, left: alive().length, width: w, height: h, zone: { left: S.z.x0, top: S.z.y0, right: S.z.x1 - 1, bottom: S.z.y1 - 1 }, middle: { x: (S.z.x0 + S.z.x1) >> 1, y: (S.z.y0 + S.z.y1) >> 1 }, safe: inZ(t.x, t.y), tanks: list.sort(by).slice(0, 12), hearts: S.hearts.map(m => ({ ...m, distance: gap(m, t) })).sort(by).slice(0, 6), map: c.join('') } };
  };
  const hurt = (t, n, by, why, ev) => { if (t.hp <= 0) return; t.hp = Math.max(0, t.hp - n); t.why = why; if (by != null && by !== t.id) { t.hitBy = T[by].name; t.last = by; } ev.push({ e: 'hurt', id: t.id, by, why, x: t.x, y: t.y }); };

  while (alive().length > 1 && S.turn < 70) {
    S.turn++; const pre = [];
    if (S.turn >= 5 && S.turn % 2) { S.stage++; const z = zoneAt(S.stage); S.z = z; pre.push({ e: 'close' }); S.hearts = S.hearts.filter(m => inZ(m.x, m.y)); }
    if (S.hearts.length < Math.ceil(alive().length / 7)) for (let i = 0; i < 12; i++) { const x = (R() * w) | 0, y = (R() * h) | 0; if (!inZ(x, y) || c[at(x, y)] || occ[at(x, y)] >= 0 || mineAt[at(x, y)] >= 0 || S.hearts.some(m => m.x === x && m.y === y)) continue; S.hearts.push({ x, y }); pre.push({ e: 'heart', x, y }); break; }
    const orders = T.map(t => {
      if (t.hp <= 0 || t.off) return null; const r = entries[t.id].ask(view(t));
      if (r.fault) { t.faults++; pre.push({ e: 'stall', id: t.id, why: r.fault, msg: r.msg, line: r.line || undefined }); if (t.faults >= 4) t.off = true; return null; }
      const o = clean(r.orders); if (o.say) pre.push({ e: 'say', id: t.id, text: o.say }); if (o.glow && o.glow !== t.glow) { t.glow = o.glow; pre.push({ e: 'glow', id: t.id, c: o.glow }); } return o.moves;
    });
    for (const t of T) { t.loud = false; t.shot = false; t.dashes = t.dash; }
    for (let k = 0; k < SLOTS; k++) {
      const ev = k ? [] : pre;
      for (let leg = 0; leg < 2; leg++) { // a dash covers two squares in one move
        const want = new Map(), claim = new Map();
        for (const t of T) {
          const o = t.hp > 0 && orders[t.id] && orders[t.id][k]; if (!o || !/drive|to|from|round/.test(o.do)) continue; if (leg && !(t.dashes > 0 && t.moved === k)) continue;
          let d = -1; if (o.do === 'drive') d = DN.indexOf(o.dir); else if (o.do === 'to') d = step(t, o.x, o.y); else if (o.do === 'from') d = pick(t, (x, y) => Math.abs(x - o.x) + Math.abs(y - o.y));
          else { const r = Math.max(3, Math.min(6, Math.abs(t.x - o.x) + Math.abs(t.y - o.y))), sx = t.x - o.x, sy = t.y - o.y; d = pick(t, (x, y, j) => (-sy * DIRS[DN[j]][0] + sx * DIRS[DN[j]][1]) / (Math.abs(sx) + Math.abs(sy) + 1) * 2 - Math.abs(Math.abs(x - o.x) + Math.abs(y - o.y) - r) * 0.6); }
          if (d < 0) continue; t.dir = d; const x = t.x + DIRS[DN[d]][0], y = t.y + DIRS[DN[d]][1]; if (!on(x, y) || c[at(x, y)]) continue; const j = at(x, y); want.set(t.id, j); claim.set(j, (claim.get(j) || 0) + 1);
        }
        for (const [id, j] of want) if (claim.get(j) > 1) want.delete(id);
        for (let again = true; again; ) { again = false; for (const [id, j] of want) { const o = occ[j]; if (o < 0) continue; const g = want.get(o); if (g === undefined || g === at(T[id].x, T[id].y)) { want.delete(id); again = true; } } }
        for (const id of want.keys()) occ[at(T[id].x, T[id].y)] = -1;
        for (const [id, j] of want) { const t = T[id]; t.x = j % w; t.y = (j / w) | 0; occ[j] = id; t.moved = k; if (leg) t.dashes--;
          if (mineAt[j] >= 0) { const by = mineAt[j]; mineAt[j] = -1; S.mines = S.mines.filter(m => m.x !== t.x || m.y !== t.y); ev.push({ e: 'boom', x: t.x, y: t.y }); hurt(t, MINE, by, 'mine', ev); }
          const m = S.hearts.findIndex(m => m.x === t.x && m.y === t.y); if (m >= 0 && t.hp > 0) { S.hearts.splice(m, 1); t.hp = Math.min(t.max, t.hp + HEART); ev.push({ e: 'heal', id, x: t.x, y: t.y }); } }
      }
      const hits = [];
      for (const t of T) {
        const o = t.hp > 0 && orders[t.id] && orders[t.id][k]; if (!o) continue;
        if (o.do === 'mine' && t.mines > 0 && mineAt[at(t.x, t.y)] < 0) { t.mines--; mineAt[at(t.x, t.y)] = t.id; S.mines.push({ x: t.x, y: t.y }); ev.push({ e: 'mine', id: t.id, x: t.x, y: t.y }); }
        if (o.do !== 'fire' || t.shot || (o.x === t.x && o.y === t.y)) continue; t.shot = t.loud = true;
        const f = flight(w, h, t.x, t.y, o.x, o.y, t.sight); let end = f[f.length - 1] || [t.x, t.y], hit = 0;
        for (const [x, y] of f) { const g = occ[at(x, y)]; if (g >= 0 && g !== t.id) { end = [x, y]; hit = 1; hits.push([t.id, g, 0]); break; } if (c[at(x, y)]) { end = [x, y]; hit = 2; hits.push([t.id, -1, at(x, y)]); break; } }
        ev.push({ e: 'fire', id: t.id, x0: t.x, y0: t.y, x: end[0], y: end[1], ax: o.x, ay: o.y, hit });
      }
      for (const [by, g, j] of hits) if (g >= 0) hurt(T[g], T[by].dmg, by, 'shell', ev); else if (c[j] === TREE) { c[j] = OPEN; ev.push({ e: 'break', x: j % w, y: (j / w) | 0 }); }
      if (k === SLOTS - 1) for (const t of T) if (t.hp > 0 && !inZ(t.x, t.y)) hurt(t, COLD, null, 'ice', ev);
      const dead = T.filter(t => t.hp <= 0 && !t.gone);
      for (const t of dead) { t.gone = true; occ[at(t.x, t.y)] = -1; const by = t.last != null && t.last !== t.id && t.why !== 'ice' ? t.last : null; if (by != null) T[by].kills++; ev.push({ e: 'dead', id: t.id, by, why: t.why, x: t.x, y: t.y }); }
      if (dead.length) order.push(...dead.sort((a, b) => a.kills - b.kills).map(t => t.id));
      snap(ev); if (alive().length <= 1) break;
    }
  }
  const place = [...order, ...alive().sort((a, b) => a.hp - b.hp || a.kills - b.kills).map(t => t.id)].reverse();
  return { v: 2, seed, w, h, turns: S.turn, names: entries.map(e => e.name), max: T.map(t => t.max), start, slots, place, kills: T.map(t => t.kills) };
}

// Any number of tanks: heats of forty, the best of each go through until one battle is left.
export async function night({ count, seed, size = 40, through = 8, fight }) {
  const heats = []; let pool = Array.from({ length: count }, (_, i) => i), round = 0;
  while (pool.length > size) {
    const R = rng(seed + round * 7919), p = pool.slice(); for (let i = p.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
    const n = Math.ceil(p.length / size), all = await Promise.all(Array.from({ length: n }, async (_, g) => { const who = p.filter((_, i) => i % n === g); return { round, who, r: await fight(who, seed * 131 + round * 997 + g) }; }));
    heats.push(...all); pool = all.flatMap(h => h.r.place.slice(0, through).map(i => h.who[i])); round++;
  }
  heats.push({ round, who: pool, r: await fight(pool, seed * 131 + 77777), final: true }); return heats;
}
// Everyone in order: whoever got further is ahead, then whoever lasted longer in their battle.
export function standings(heats) {
  const far = new Map(); for (const h of heats) h.r.place.forEach((k, i) => far.set(h.who[k], [h.round, i / h.who.length]));
  return [...far].sort(([a, x], [b, y]) => y[0] - x[0] || x[1] - y[1] || a - b).map(([i]) => i);
}
