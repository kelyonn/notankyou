// Step 1. Reads the open issues and writes down who entered. It never runs or even unpacks a tank.
import fs from 'node:fs';
import { nightOf } from './night.mjs';
const { GITHUB_REPOSITORY: repo, GITHUB_TOKEN: token, GITHUB_API_URL: api = 'https://api.github.com', AGAIN } = process.env;
export const LONGEST = 24000, MOST = 10000;

export function pick(issues, blocked = []) { // newest first: one tank per person
  const no = new Set(blocked.map(s => s.toLowerCase())), seen = new Set(), out = [];
  for (const i of issues) {
    const by = i && i.user && i.user.type === 'User' && i.user.login; if (!by || i.pull_request || !/^[\w-]{1,39}$/.test(by) || seen.has(by) || no.has(by.toLowerCase())) continue;
    const m = /TANK1\.[\w-]+/.exec(String(i.body || '')); if (!m || m[0].length > LONGEST) continue;
    seen.add(by); out.push({ by, tank: m[0] }); if (out.length >= MOST) break;
  }
  return out;
}
export async function issues(get) {
  const all = []; for (let page = 1; page <= 100; page++) { const part = await get(`/repos/${repo}/issues?state=open&sort=created&direction=desc&per_page=100&page=${page}`); all.push(...part); if (part.length < 100) break; }
  return all;
}
if (import.meta.main ?? process.argv[1].endsWith('collect.mjs')) {
  const night = nightOf(), state = JSON.parse(fs.readFileSync('state/nights.json', 'utf8')), done = !AGAIN && state.nights.some(n => n.d === night);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `go=${!done}\n`);
  if (done) console.log(`${night} is already fought.`);
  else {
    const get = async (path, tries = 4) => { const r = await fetch(api + path, { headers: { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', ...(token && { authorization: `Bearer ${token}` }) } }); if (r.ok) return r.json(); if (tries > 1 && (r.status >= 500 || r.status === 429)) { await new Promise(d => setTimeout(d, 5000)); return get(path, tries - 1); } throw new Error(`GitHub said ${r.status}`); };
    const blocked = fs.readFileSync('blocked.txt', 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#')), entries = pick(await issues(get), blocked);
    fs.mkdirSync('in', { recursive: true }); fs.writeFileSync('in/entries.json', JSON.stringify({ night, entries })); console.log(`${night}: ${entries.length} tanks entered.`);
  }
}
