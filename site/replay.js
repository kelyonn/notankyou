// Turns a finished battle into something that can be drawn at any moment T, counted in moves.
import { clamp, lerp, ease, turnTo } from './util.js';
const ANG = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; export const SHOT = 0.3, FLY = 0.03;
export class Replay {
  constructor(r) {
    this.r = r; this.w = r.w; this.h = r.h; this.n = r.names.length; this.last = r.slots.length - 1; this.end = this.last + 5; this.fx = []; this.deadAt = new Array(this.n).fill(Infinity); this.deaths = []; this.cells = []; this.items = []; this.zones = [];
    this.gun = r.slots.map(() => new Array(this.n).fill(null)); this.pos = []; this.glow = r.names.map(() => []); this.sayings = [];
    let c = r.start, hearts = [], mines = [];
    r.slots.forEach((s, i) => {
      const at = i - 1, land = {}; this.pos.push(s.t.map((t, id) => t || (i ? this.pos[i - 1][id] : [0, 0, 1, 0])));
      for (const e of s.ev) if (e.e === 'fire') { const d = Math.hypot(e.x - e.x0, e.y - e.y0), a = Math.atan2(e.ay - e.y0, e.ax - e.x0), hit = at + SHOT + Math.min(0.55, d * FLY); this.fx.push({ k: 'fire', t: at + SHOT, land: hit, a, id: e.id, x: e.x, y: e.y, x0: e.x0, y0: e.y0 }); this.gun[i][e.id] = a; land[e.id] = [hit, a]; if (e.hit !== 1) this.fx.push({ k: e.hit ? 'chip' : 'miss', t: hit, x: e.x, y: e.y, a, by: e.id }); }
      for (const e of s.ev) {
        if (e.e === 'hurt') { const l = e.why === 'shell' && land[e.by]; this.fx.push({ k: 'hurt', t: l ? l[0] : at + (e.why === 'ice' ? 0.9 : 0.6), a: l ? l[1] : 0, id: e.id, by: e.by, why: e.why, x: e.x, y: e.y }); }
        if (e.e === 'dead') { const t = at + 0.92; this.fx.push({ k: 'dead', t, id: e.id, by: e.by, why: e.why, x: e.x, y: e.y }); this.deadAt[e.id] = t; this.deaths.push({ t, id: e.id, by: e.by, why: e.why }); }
        if (e.e === 'break') { this.fx.push({ k: 'break', t: at + 0.88, x: e.x, y: e.y }); c = c.slice(); c[e.y * r.w + e.x] = 0; }
        if (e.e === 'boom') { this.fx.push({ k: 'boom', t: at + 0.6, x: e.x, y: e.y }); mines = mines.filter(m => m.x !== e.x || m.y !== e.y); }
        if (e.e === 'mine') mines = [...mines, { x: e.x, y: e.y, t: at + 0.5 }];
        if (e.e === 'heart') hearts = [...hearts, { x: e.x, y: e.y, t: at }];
        if (e.e === 'heal') { hearts = hearts.filter(m => m.x !== e.x || m.y !== e.y); this.fx.push({ k: 'heal', t: at + 0.6, id: e.id, x: e.x, y: e.y }); }
        if (e.e === 'say') this.sayings.push({ t: at, id: e.id, text: e.text }); if (e.e === 'glow') this.glow[e.id].push([at, e.c]);
        if (e.e === 'stall') this.fx.push({ k: 'stall', t: at, id: e.id, why: e.why });
      }
      const z = s.z, p = this.zones[this.zones.length - 1]; if (!i) this.zones.push({ t: -9, z: [z[0] - 9, z[1] - 9, z[2] + 9, z[3] + 9] }); else if (p.raw ? p.raw.join() !== z.join() : z.join() !== [0, 0, r.w, r.h].join()) this.zones.push({ t: at, z, raw: z });
      const zz = s.z; hearts = hearts.filter(m => m.x >= zz[0] && m.y >= zz[1] && m.x < zz[2] && m.y < zz[3]); this.cells.push(c); this.items.push({ hearts, mines });
    });
    this.fx.sort((a, b) => a.t - b.t);
    for (let i = 0; i <= this.last; i++) for (let id = 0; id < this.n; id++) if (this.gun[i][id] === null) this.gun[i][id] = (this.gun[i + 1] && this.gun[i + 1][id]) ?? (i ? this.gun[i - 1][id] : ANG[this.pos[0][id][2]]);
  }
  zone(T) { let k = this.zones.length - 1; while (k > 0 && this.zones[k].t > T) k--; const a = this.zones[Math.max(0, k - 1)].z, b = this.zones[k].z, f = ease(clamp((T - this.zones[k].t) / 2.4)); return b.map((v, i) => lerp(a[i], v, f)); }
  at(T) {
    const i = clamp(Math.floor(T), 0, this.last), j = Math.min(i + 1, this.last), f = i === this.last ? 0 : clamp(T - i), P0 = this.pos[Math.max(0, i - 1)], P1 = this.pos[i], P2 = this.pos[j], P3 = this.pos[Math.min(j + 1, this.last)], tanks = [], f2 = f * f, f3 = f2 * f;
    for (let id = 0; id < this.n; id++) {
      const alive = T < this.deadAt[id]; if (!alive && T > this.deadAt[id] + 1) { tanks.push({ id, alive: false, x: P1[id][0], y: P1[id][1], hp: 0, hull: 0, gun: 0, v: 0, recoil: 0, hit: 9 }); continue; }
      const p0 = P0[id], p1 = P1[id], p2 = P2[id], p3 = P3[id], S = (a, b, c, d) => { const u = b === c ? 0 : (c - a) / 2, v = b === c ? 0 : (d - b) / 2; return (2 * f3 - 3 * f2 + 1) * b + (f3 - 2 * f2 + f) * u + (3 * f2 - 2 * f3) * c + (f3 - f2) * v; }; // no stopping and starting between squares
      const still = p1[0] === p2[0] && p1[1] === p2[1], x = still ? p1[0] : S(p0[0], p1[0], p2[0], p3[0]), y = still ? p1[1] : S(p0[1], p1[1], p2[1], p3[1]);
      tanks.push({ id, x, y, alive, hp: p1[3], v: still ? 0 : 1, hull: turnTo(ANG[p1[2]], ANG[p2[2]], ease(clamp(f / 0.55))), gun: turnTo(this.gun[i][id], this.gun[j][id], ease(clamp(f / 0.28))), recoil: 0, hit: 9 });
    }
    const fx = this.near(T, 1.6);
    for (const e of fx) { const a = T - e.t; if (e.k === 'hurt') { const t = tanks[e.id]; if (a < t.hit) { t.hit = a; t.hitA = e.a; } if (e.t >= i) t.hp = P2[e.id] && this.deadAt[e.id] > j ? P2[e.id][3] : 0; } if (e.k === 'fire' && a < 0.3) tanks[e.id].recoil = 1 - a / 0.3; if (e.k === 'stall') tanks[e.id].stall = true; }
    const I = this.items[i], J = this.items[j]; let left = 0; for (const d of this.deadAt) if (d > T) left++;
    return { T, i, f, tanks, cells: f > 0.88 ? this.cells[j] : this.cells[i], hearts: f > 0.6 ? J.hearts : I.hearts.concat(J.hearts.filter(m => !I.hearts.includes(m))), mines: f > 0.6 ? J.mines : I.mines, zone: this.zone(T), fx, over: T >= this.last, left, winner: this.r.place[0] };
  }
  near(T, back) { const F = this.fx; let lo = 0, hi = F.length; while (lo < hi) { const m = (lo + hi) >> 1; if (F[m].t < T - back) lo = m + 1; else hi = m; } const o = []; for (let k = lo; k < F.length && F[k].t <= T; k++) o.push(F[k]); return o; }
  between(a, b) { return this.near(b, b - a).filter(e => e.t > a); }
  glowOf(id, T) { let c = null; for (const [t, v] of this.glow[id]) if (t <= T) c = v; return c; }
  saying(T) { const m = new Map(); for (const s of this.sayings) if (s.t <= T && T - s.t < 5) m.set(s.id, s); return [...m.values()]; }
}
