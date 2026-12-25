import { loadQuickJS } from './vendor/quickjs.js';
import { makeBot } from './sandbox.js';
import { battle } from './engine.js';
let Q;
// normally in a worker, so a stuck tank can be stopped from outside
export async function fight({ entries, seed }, post) {
  try {
    Q ||= await loadQuickJS();
    const bots = entries.map((e, i) => makeBot(Q, { name: e.name, code: e.code, seed: seed * 31 + i, onAsk: e.own ? () => post({ asking: e.name }) : null })), bad = bots.findIndex((b, i) => b.bad && entries[i].own);
    if (bad >= 0) post({ bad: { ...bots[bad].bad, name: entries[bad].name } }); else post({ r: battle({ seed, tanks: entries.map((e, i) => ({ name: e.name, build: e.build, ask: v => bots[i].ask(v) })) }) });
    bots.forEach(b => b.free());
  } catch (e) { post({ failed: String((e && e.message) || e) }); }
}
if (typeof document === 'undefined') onmessage = ({ data }) => fight(data, m => self.postMessage(m));
