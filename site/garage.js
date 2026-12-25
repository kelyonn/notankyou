// The workshop: draw it, tune it, tell it how to think.
import { START, BOOMS, sprite, paint, dress, sets, randomArt } from './art.js';
import { ASK, write } from './brains.js';
import { POINTS } from './engine.js';
import { Replay } from './replay.js';
import { Snow } from './snow.js';
import { esc, clamp } from './util.js';
export { pack, unpack, niceName } from './code.js';
const $ = id => document.getElementById(id), TABS = { whole: 'Whole', body: 'Body', gun: 'Gun', shell: 'Shell', track: 'Track' };
const INKS = ['#1b2138', '#ffffff', '#e2552b', '#ff8a1a', '#ffd21f', '#35a06a', '#8fe3ff', '#2f7fd0', '#8d4ad0', '#ff7fb2', '#b8722c'];
const STATS = { armour: ['Armour', 'takes more hits'], engine: ['Engine', 'dashes two squares'], gun: ['Gun', 'hits harder'], eyes: ['Eyes', 'sees and shoots further'] };
export const fresh = () => ({ name: 'Yours', art: dress(3, '#ff7a2f', '#ffd21f'), build: { armour: 2, engine: 1, gun: 2, eyes: 1 }, brain: { aim: 'near', move: 'dance', hurt: 'heart', idle: 'roam' }, line: 'quack', code: '', own: false });
export class Garage {
  constructor(me, changed) {
    this.me = me; this.changed = changed; this.part = 'whole'; this.tool = 'l'; this.size = 9; this.color = INKS[2]; this.mirror = true; this.past = []; this.f = $('pad').getContext('2d');
    $('tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button role="tab" data-part="${k}">${v}</button>`).join('');
    $('inks').innerHTML = INKS.map(c => `<button data-c="${c}" style="--c:${c}" aria-label="Colour ${c}"></button>`).join('') + `<input id="any" type="color" value="#e2552b" aria-label="Any colour">`;
    $('boom').innerHTML = Object.entries(BOOMS).map(([k, v]) => `<option value="${k}">${v.toLowerCase()}</option>`).join('');
    $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { this.part = b.dataset.part; this.show(); } };
    $('tools').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tool) this.tool = b.dataset.tool; if (b.dataset.size) this.size = +b.dataset.size; if (b.dataset.c) this.ink(b.dataset.c); if (b.id === 'mirror') this.mirror = !this.mirror; if (b.id === 'undo' && this.past.length) { this.me.art = this.past.pop(); this.touch(true); } if (b.id === 'clear') { this.keep(); this.me.art[this.part] = []; this.touch(); } this.buttons(); };
    $('any').oninput = e => this.ink(e.target.value);
    $('starters').onclick = e => { const b = e.target.closest('button'); if (!b) return; this.keep(); const i = b.dataset.i; if (b.dataset.any) { let s = (Math.random() * 1e9) | 0; this.me.art = randomArt(() => ((s = (s * 48271) % 2147483647) / 2147483647)); } else if (this.part === 'whole') this.me.art = dress(+i); else { const two = this.color === '#ffffff' ? '#ffd21f' : '#ffffff'; this.me.art[this.part] = START[this.part][i](this.color, two); if (this.part === 'body') this.me.art.main = this.color; } this.touch(); };
    const pad = $('pad'), at = e => { const r = pad.getBoundingClientRect(), s = 116 / r.width; return [Math.round(((e.clientX - r.left) * s - 58) * 10) / 10, Math.round(((e.clientY - r.top) * s - 58) * 10) / 10].map(v => clamp(v, -58, 58)); };
    pad.onpointerdown = e => { if (this.part === 'whole') return; pad.setPointerCapture(e.pointerId); this.keep(); this.line = at(e); this.pad(); };
    pad.onpointermove = e => { if (!this.line) return; for (const q of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { const p = at(q), n = this.line.length; if (Math.hypot(p[0] - this.line[n - 2], p[1] - this.line[n - 1]) > 1.6 && n < 380) this.line.push(...p); } this.pad(); };
    pad.onpointerup = pad.onpointercancel = () => { if (!this.line) return; const ops = this.strokes(); this.line = null; this.me.art[this.part].push(...ops); if (this.part === 'body' && this.tool === 'f') this.me.art.main = this.color; this.touch(); };
    $('name').oninput = e => { this.me.name = e.target.value; this.save(); }; $('boom').onchange = e => { this.me.art.boom = e.target.value; this.touch(); }; $('lamp').oninput = e => { this.me.art.lamp = e.target.value; this.touch(); };
    $('points').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k, v = +b.dataset.v, B = this.me.build, spent = Object.values(B).reduce((a, q) => a + q, 0); B[k] = B[k] === v ? v - 1 : Math.min(v, B[k] + POINTS - spent); this.stats(); this.save(); };
    $('says').oninput = e => { const k = e.target.dataset.k; if (k === 'line') this.me.line = e.target.value.replace(/['\\`<>\n]/g, '').slice(0, 20); else if (k) this.me.brain[k] = e.target.value; this.me.code = write(this.me.brain, this.me.line); $('code').value = this.me.code; this.colour(); this.save(); };
    $('says').onclick = e => { if (e.target.tagName === 'BUTTON') { this.me.own = false; this.me.code = write(this.me.brain, this.me.line); this.mind(); this.save(); } };
    const code = $('code'); code.oninput = () => { this.me.code = code.value; if (!this.me.own) { this.me.own = true; this.sentence(); } this.colour(); this.save(); }; code.onscroll = () => { $('ink').scrollTop = code.scrollTop; $('ink').scrollLeft = code.scrollLeft; };
    code.onkeydown = e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); code.setRangeText('  ', code.selectionStart, code.selectionEnd, 'end'); code.oninput(); } };
    try { this.mini = new Snow($('mini')); } catch { this.mini = null; } this.T = 0; this.lap = lap(); this.all();
    if (this.mini) new ResizeObserver(() => this.mini.size($('mini').clientWidth, $('mini').clientHeight, Math.min(devicePixelRatio || 1, 2))).observe($('mini'));
  }
  keep() { this.past.push(structuredClone(this.me.art)); if (this.past.length > 60) this.past.shift(); }
  strokes() { const p = this.line, flip = p.map((v, i) => (i % 2 ? -v : v)), c = this.part === 'track' ? '#000000' : this.color, op = q => (this.tool === 'f' ? ['f', c, q] : [this.tool, c, this.size, q]); if (this.tool === 'f' && p.length < 6) return []; if (this.tool === 'f' && this.mirror && this.part !== 'shell' && Math.abs(p[1]) < 14 && Math.abs(p[p.length - 1]) < 14) { const back = []; for (let i = flip.length - 2; i >= 0; i -= 2) back.push(flip[i], flip[i + 1]); return [op([...p, ...back])]; } // drawn from the middle to the middle: close it into one shape
    return this.mirror && this.part !== 'shell' ? [op(p), op(flip)] : [op(p)]; }
  ink(c) { this.color = c; if (this.tool === 'e') this.tool = 'l'; this.buttons(); if (this.part !== 'whole' && this.part !== 'track') this.show(); }
  set(me) { Object.assign(this.me, me); this.all(); }
  all() { if (!this.me.own) this.me.code = write(this.me.brain, this.me.line); $('name').value = this.me.name; this.stats(); this.mind(); this.show(); this.touch(true); }
  touch() { $('boom').value = this.me.art.boom; $('lamp').value = this.me.art.lamp; this.pad(); this.save(); if (this.mini) { this.mini.load(this.lap, [this.me.art, dress(0, '#4a5578')], [this.me.name, '']); } }
  save() { clearTimeout(this.wait); this.wait = setTimeout(() => this.changed(this.me), 200); }
  buttons() { document.querySelectorAll('#tools [data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === this.tool)); document.querySelectorAll('#tools [data-size]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.size === this.size)); document.querySelectorAll('#inks button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === this.color)); $('mirror').setAttribute('aria-pressed', this.mirror); }
  show() {
    $('draw').dataset.part = this.part; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.part === this.part)); this.buttons(); const S = $('starters'), two = this.color === '#ffffff' ? '#ffd21f' : '#ffffff'; S.replaceChildren();
    if (this.part === 'whole') { S.innerHTML = '<button class="wide" data-any="1">Surprise me</button>'; for (let i = 0; i < sets; i++) { const b = document.createElement('button'); b.dataset.i = i; b.setAttribute('aria-label', `Ready-made tank ${i + 1}`); b.append(portrait(dress(i), 120)); S.append(b); } }
    else for (const k of Object.keys(START[this.part])) { const b = document.createElement('button'); b.dataset.i = k; b.setAttribute('aria-label', k); b.title = k; if (k === 'Nothing') b.textContent = 'None'; else b.append(sprite(START[this.part][k](this.color, two), 120, this.part === 'track' ? '#5a6890' : null)); S.append(b); }
    this.pad();
  }
  pad() {
    const f = this.f, a = this.me.art, S = 800 / 116; f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, 800, 800); f.strokeStyle = '#e6ecf9'; f.lineWidth = 2; f.beginPath(); f.moveTo(0, 400); f.lineTo(800, 400); f.moveTo(400, 0); f.lineTo(400, 800); f.stroke(); f.setTransform(S, 0, 0, S, 400, 400);
    const lay = (ops, al = 1, tint) => { const c = sprite(ops, 800, tint); f.save(); f.setTransform(S, 0, 0, S, 400, 400); f.globalAlpha = al; f.drawImage(c, -50, -50, 100, 100); f.restore(); };
    if (this.part === 'whole') { lay(a.body); lay(a.gun); return; } if (this.part === 'body') lay(a.gun, 0); if (this.part === 'gun') lay(a.body, 0.28);
    const live = this.line ? [...a[this.part], ...this.strokes()] : a[this.part]; const tint = this.part === 'track' ? '#5a6890' : null; const c = document.createElement('canvas'); c.width = c.height = 928; const g = c.getContext('2d'); g.setTransform(8, 0, 0, 8, 464, 464); paint(g, live, tint); f.drawImage(c, -58, -58, 116, 116); if (this.part === 'body') lay(a.gun, 0.28);
  }
  stats() { const B = this.me.build, left = POINTS - Object.values(B).reduce((a, q) => a + q, 0); $('points').innerHTML = Object.entries(STATS).map(([k, [n, d]]) => `<div class="pt"><span>${n}</span><small>${d}</small><div>${[1, 2, 3].map(v => `<button data-k="${k}" data-v="${v}" class="${v <= B[k] ? 'on' : ''}" aria-label="${n} ${v}"></button>`).join('')}</div></div>`).join('') + `<p>${left ? `${left} ${left === 1 ? 'point' : 'points'} left to spend` : 'All 6 points spent. Take some back to move them.'}</p>`; }
  mind() { $('code').value = this.me.code; this.colour(); this.sentence(); }
  sentence() { const p = $('says'), b = this.me.brain; p.classList.toggle('off', this.me.own); if (this.me.own) { p.innerHTML = 'It runs your own code now. <button>Go back to the picks</button>'; return; } const s = k => `<select data-k="${k}" aria-label="${ASK[k][0]}">${ASK[k][1].map(([v, t]) => `<option value="${v}"${v === b[k] ? ' selected' : ''}>${t}</option>`).join('')}</select>`; p.innerHTML = `Go after ${s('aim')} and <span style="white-space:nowrap">${s('move')}.</span> When I am hurt, <span style="white-space:nowrap">${s('hurt')}.</span> When it is quiet, <span style="white-space:nowrap">${s('idle')}.</span> After a win, say <span style="white-space:nowrap">“<input data-k="line" value="${esc(this.me.line)}" maxlength="20" aria-label="What it says after a win">”.</span>`; }
  colour() { const s = $('code').value, K = /(\/\/.*|\/\*[\s\S]*?\*\/)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`|\b\d+(?:\.\d+)?\b)|\b(function|return|const|let|if|else|for|while|of|in|new|true|false|null)\b|\b([a-zA-Z]+)(?=\()/g; let o = '', i = 0; s.replace(K, (m, c, q, k, f, at) => { o += esc(s.slice(i, at)) + `<b class="${c ? 'c' : q ? 'q' : k ? 'k' : 'f'}">${esc(m)}</b>`; i = at + m.length; return m; }); $('ink').innerHTML = o + esc(s.slice(i)) + '\n'; }
  tick(now, dt) { if (!this.mini || !this.mini.pw) return; const r = $('mini').getBoundingClientRect(); if (this.T && (r.bottom < 0 || r.top > innerHeight)) return; this.T = (this.T + dt * 3.2) % this.lap.end; const P = this.lap.at(this.T); this.mini.draw(P, now, dt, { x: 6.5, y: 4, cell: Math.min(this.mini.pw / 12, this.mini.ph / 8.2) }, { day: 0.12 + 0.75 * (this.T / this.lap.end), tags: false }); }
}
export function portrait(a, px = 160) { const c = sprite(a.body, px), g = c.getContext('2d'); g.setTransform(px / 100, 0, 0, px / 100, px / 2, px / 2); paint(g, a.gun); return c; }
function lap() { // a short made-up drive for the preview: round the block, a few shots, one big exit
  const w = 13, h = 8, start = new Array(w * h).fill(0); for (const [x, y, k] of [[5, 3, 2], [6, 3, 2], [7, 4, 1], [0, 1, 2], [12, 6, 2], [11, 0, 1]]) start[y * w + x] = k; const way = []; for (let x = 2; x < 10; x++) way.push([x, 1, 1]); for (let y = 1; y < 6; y++) way.push([10, y, 2]); for (let x = 10; x > 2; x--) way.push([x, 6, 3]); for (let i = 0; i < 4; i++) way.push([3, 6, 3]);
  const slots = way.map(([x, y, d], i) => ({ z: [0, 0, w, h], ev: [], t: [[x, y, d, 100], i < 18 ? [6, 5, 0, 100] : 0] })), fire = (i, ax, ay, hit) => slots[i].ev.push({ e: 'fire', id: 0, x0: slots[i].t[0][0], y0: slots[i].t[0][1], x: ax, y: ay, ax, ay, hit });
  fire(4, 5, 3, 2); slots[4].ev.push({ e: 'break', x: 5, y: 3 }); fire(10, 7, 4, 2); fire(17, 6, 5, 1); slots[17].ev.push({ e: 'hurt', id: 1, by: 0, why: 'shell', x: 6, y: 5 }); fire(20, 1, 3, 0); slots[8].ev.push({ e: 'mine', id: 0, x: 9, y: 1 }); slots[23].ev.push({ e: 'dead', id: 0, by: null, x: 3, y: 6 }); slots[24].t[0] = 0; slots[23].t[0] = 0; slots.length = 25;
  return new Replay({ w, h, start, slots, names: ['', ''], max: [100, 100], place: [0, 1], kills: [0, 0] });
}
