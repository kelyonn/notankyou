// Every tank thinks inside its own tiny JavaScript engine (QuickJS, compiled to WebAssembly).
// In there: no network, no files, no clock, no page. Only the helpers below.
export const LIMITS = { memory: 4 << 20, stack: 128 << 10, fuel: 24, code: 8000, reply: 2000 };
const HELPERS = seed => `
{
  let a = ${seed >>> 0}, q = [], V = null, M = null, spot = null, say_ = null, glow_ = null;
  Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const J = JSON.stringify, P = JSON.parse, S = String, p = (x, y) => (typeof x === 'object' && x ? { x: x.x, y: x.y } : { x, y }), G = globalThis, go = k => (x, y) => { q.push({ do: k, ...p(x, y) }); };
  G.drive = dir => { q.push({ do: 'drive', dir }); }; G.driveTo = go('to'); G.driveFrom = go('from'); G.driveRound = go('round'); G.fireAt = go('fire');
  G.mine = () => { q.push({ do: 'mine' }); }; G.wait = () => { q.push({ do: 'wait' }); };
  G.say = t => { say_ = S(t).slice(0, 24); }; G.glow = c => { glow_ = S(c); };
  G.at = (x, y) => x < 0 || y < 0 || x >= V.width || y >= V.height ? 'edge' : ['open', 'rock', 'tree'][V.map[y * V.width + x]];
  const ok = s => s.x >= V.zone.left && s.x <= V.zone.right && s.y >= V.zone.top && s.y <= V.zone.bottom;
  G.wander = () => { if (!spot || !ok(spot) || Math.random() < .12) spot = { x: V.zone.left + Math.floor(Math.random() * (V.zone.right - V.zone.left + 1)), y: V.zone.top + Math.floor(Math.random() * (V.zone.bottom - V.zone.top + 1)) }; driveTo(spot); };
  G.hide = () => { let b = null, s = -99; for (let x = M.x - 6; x <= M.x + 6; x++) for (let y = M.y - 6; y <= M.y + 6; y++) if (at(x, y) === 'open' && ok({ x, y })) { let n = -(Math.abs(x - M.x) + Math.abs(y - M.y)) * .5; for (const [i, j] of [[1,0],[-1,0],[0,1],[0,-1]]) if (at(x + i, y + j) !== 'open') n += 3; if (n > s) { s = n; b = { x, y }; } } driveTo(b || V.middle); };
  G.__ask = s => { const v = P(s); V = v.seen; M = v.me; q = []; say_ = glow_ = null; turn(v.me, v.seen); return J({ m: q.slice(0, 3), say: say_, glow: glow_ }); };
}`;
export function makeBot(QuickJS, { name, code, seed = 1, onAsk }) {
  const rt = QuickJS.newRuntime(); rt.setMemoryLimit(LIMITS.memory); rt.setMaxStackSize(LIMITS.stack);
  let fuel = 0, out = false, dead = false, bad = null; rt.setInterruptHandler(() => (++fuel > LIMITS.fuel ? (out = true) : false));
  const vm = rt.newContext({ intrinsics: { BaseObjects: true, Eval: true, JSON: true, MapSet: true } });
  const run = (src, file) => {
    fuel = 0; out = false; let r; try { r = vm.evalCode(src, file); } catch { dead = true; return { fault: 'crash', msg: 'It broke its own engine.' }; }
    if (r.error) { const e = vm.dump(r.error); r.error.dispose(); if (out) return { fault: 'slow', msg: 'It got stuck thinking.' }; const l = e && /:(\d+)/.exec(String(e.stack || '').split('\n').find(s => s.includes('bot.js')) || ''); return { fault: 'error', msg: String((e && e.message) || e).slice(0, 160), line: l ? +l[1] : null }; }
    const v = vm.typeof(r.value) === 'string' ? vm.getString(r.value) : null; r.value.dispose(); return { v };
  };
  const need = r => { if (!bad && r.fault) bad = r; };
  if (typeof code !== 'string' || code.length > LIMITS.code) bad = { fault: 'error', msg: `Code can be ${LIMITS.code} characters at most.` };
  if (!bad) need(run(HELPERS(seed), 'helpers.js')); if (!bad) need(run(code, 'bot.js'));
  if (!bad && run('if (typeof turn !== "function") throw 1', 'check.js').fault) bad = { fault: 'error', msg: 'There is no function called turn.' };
  return {
    name, bad,
    ask(view) {
      if (bad || dead) return bad || { fault: 'crash' }; onAsk && onAsk(name);
      const r = run(`__ask(${JSON.stringify(JSON.stringify(view))})`, 'turn.js'); if (r.fault) return r;
      if (r.v === null || r.v.length > LIMITS.reply) return { fault: 'error', msg: 'Its answer made no sense.' };
      try { return { orders: JSON.parse(r.v) }; } catch { return { fault: 'error', msg: 'Its answer made no sense.' }; }
    },
    free() { try { vm.dispose(); rt.dispose(); } catch {} },
  };
}
