// One battle, in a process that can be thrown away. Says who is thinking on pipe 3 before each thought.
import fs from 'node:fs';
import { loadQuickJS } from '../site/vendor/quickjs.js';
import { makeBot } from '../site/sandbox.js';
import { battle } from '../site/engine.js';
const PATIENCE = 2000; // milliseconds of thinking a tank gets in one battle
const { seed, entries } = JSON.parse(fs.readFileSync(0, 'utf8')), Q = await loadQuickJS(), spent = entries.map(() => 0), now = i => fs.writeSync(3, i + '\n');
const bots = entries.map((e, i) => { if (e.code === null) return { ask: () => ({ fault: 'slow', msg: 'It froze, so it was switched off.' }) }; now(i); return makeBot(Q, { name: e.name, code: e.code, seed: seed * 31 + i }); });
const r = battle({ seed, tanks: entries.map((e, i) => ({ name: e.name, build: e.build, ask: v => { if (spent[i] > PATIENCE) return { fault: 'slow', msg: 'It used up all its thinking time.' }; now(i); const t = performance.now(), a = bots[i].ask(v); spent[i] += performance.now() - t; return a; } })) });
process.stdout.write(JSON.stringify(r));
