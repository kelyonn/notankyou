// Forty tanks to fight, always the same ones, so there is a full field from day one.
import { rng } from './engine.js';
import { ASK, write } from './brains.js';
import { dress, sets, hues } from './art.js';
const NAMES = 'Quackers,Nervous Wreck,Sir Honks,Couch,Magpie,Slice,Grudge,Postman,Crosseye,Bully,Snowy,Tax Audit,Beep,Pudding,Left Shoe,Moth,Uncle Bob,Zamboni,Pickle,Doom Bunny,Wifi,Tofu,Kernel Panic,Mango,Lost Luggage,Gravy,Bandit,Pebble,Off By One,Mittens,Big Dave,Radish,Null,Captain Naps,Biscuit,Hot Mess,Turnip,Glitch,Sock'.split(',');
const LINES = ['honk', 'sorry', 'next!', 'gg', 'oops', 'mine now', 'too slow', 'hehe'];
export function house() {
  const R = rng(2027), pick = k => ASK[k][1][(R() * ASK[k][1].length) | 0][0];
  const out = NAMES.map((name, i) => {
    const b = { armour: 0, engine: 0, gun: 0, eyes: 0 }, K = Object.keys(b); for (let p = 6; p; ) { const k = K[(R() * 4) | 0]; if (b[k] < 3) { b[k]++; p--; } }
    const brain = { aim: pick('aim'), move: pick('move'), hurt: pick('hurt'), idle: pick('idle') }, art = i === 0 ? dress(3) : i === 5 ? dress(5) : i === 3 ? dress(12, '#4a5578') : dress(i * 5 + 2, [3, 4, 5, 14].includes((i * 5 + 2) % sets) || i % 3 === 0 ? null : hues[(R() * hues.length) | 0]);
    return { name, build: b, art, code: write(brain, i % 4 === 0 ? (i ? LINES[(R() * LINES.length) | 0] : 'quack') : '') };
  });
  // one of them has a famous bug
  out.push({ name: 'Halting Problem', build: { armour: 2, engine: 2, gun: 1, eyes: 1 }, art: dress(14), code: `// Fine until it gets scared. Then it never stops thinking.
function turn(me, seen) {
  while (me.hp < 60) { /* what do I do what do I do */ }
  const foe = seen.tanks[0]
  if (!foe) return driveTo(seen.middle)
  if (foe.clear) fireAt(foe)
  driveTo(foe)
}` });
  return out;
}
