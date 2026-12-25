export const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, f) => a + (b - a) * f, ease = f => f * f * (3 - 2 * f);
export const noise = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const turnTo = (a, b, f) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * f; };
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
export const mix = (a, b, f) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * f).toString(16).padStart(2, '0')).join(''); };
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export function blob(c, x, y, r, seed = 0, squash = 1, bumps = 9, rough = 0.22) {
  c.beginPath(); const p = []; for (let i = 0; i < bumps; i++) { const k = r * (1 - rough + noise(seed + i) * rough * 2), a = (i / bumps) * TAU; p.push([x + Math.cos(a) * k, y + Math.sin(a) * k * squash]); }
  for (let i = 0; i <= bumps; i++) { const a = p[i % bumps], b = p[(i + 1) % bumps], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? c.quadraticCurveTo(a[0], a[1], m[0], m[1]) : c.moveTo(m[0], m[1]); } c.closePath();
}
