// levels-brute.mjs — checks every small valley's par with no pruning: at each order the player may kill ANY set of
// living words (not only minimal ones, and more than the game would even allow), as long as the order can then be paid.
// This over-counts what a player can do, so if its minimum equals the par in data.js, no way of playing loses fewer.
import { LEVELS } from '../src/data.js';
import { NEEDS } from '../src/rules.js';
const lc = s => { const c = {}; for (const ch of s) c[ch] = (c[ch] || 0) + 1; return c; };
function starve(valley, dead) { const d = new Set(dead); let ch = true; while (ch) { ch = false; for (const w of valley) { if (d.has(w)) continue; const n = (NEEDS[w] || []).filter(x => valley.includes(x)); if (n.length && n.every(x => d.has(x))) { d.add(w); ch = true; } } } return d; }
function greedyLoss(valley, reqs) { let dead = new Set(), spare = {}, lost = 0;
  for (const r of reqs) { const need = lc(r); const miss = () => { const m = {}; for (const [k, v] of Object.entries(need)) if ((spare[k] || 0) < v) m[k] = v - (spare[k] || 0); return m; };
    while (Object.keys(miss()).length) { const ms = miss(); let bw = null, bv = 0; for (const w of valley) { if (dead.has(w)) continue; const c = lc(w); let v = 0; for (const k in ms) v += Math.min(ms[k], c[k] || 0); if (v > bv) { bv = v; bw = w; } }
      if (!bw) return Infinity; const nd = starve(valley, [...dead, bw]); for (const w of valley) if (nd.has(w) && !dead.has(w)) { lost++; for (const [k, v] of Object.entries(lc(w))) spare[k] = (spare[k] || 0) + v; } dead = nd; }
    for (const [k, v] of Object.entries(need)) spare[k] -= v; }
  return lost; }
let allOk = true;
for (const lv of LEVELS) {
  const valley = lv.pool, reqs = lv.reqs; let best = Infinity, states = 0; const memo = new Map();
  const go = (i, dead, spare, lost) => {
    if (lost >= best) return;
    if (i === reqs.length) { best = lost; return; }
    const key = i + '|' + [...dead].sort().join(',') + '|' + Object.entries(spare).filter(([, v]) => v > 0).sort().map(([k, v]) => k + v).join('');
    if (memo.has(key) && memo.get(key) <= lost) return; memo.set(key, lost); states++;
    const need = lc(reqs[i]); const alive = valley.filter(w => !dead.has(w));
    for (let m = 0; m < (1 << alive.length); m++) {
      const set = alive.filter((_, k) => m >> k & 1); const nd = starve(valley, [...dead, ...set]);
      const pool = { ...spare }; for (const w of valley) if (nd.has(w) && !dead.has(w)) for (const [k, v] of Object.entries(lc(w))) pool[k] = (pool[k] || 0) + v;
      if (!Object.entries(need).every(([k, v]) => (pool[k] || 0) >= v)) continue;
      for (const [k, v] of Object.entries(need)) pool[k] -= v;
      go(i + 1, nd, pool, lost + (nd.size - dead.size));
    }
  };
  go(0, new Set(), {}, 0);
  const g = greedyLoss(valley, reqs); const ok = best === lv.par && g === lv.greedy; allOk = allOk && ok;
  console.log(JSON.stringify({ level: lv.name, words: valley.length, orders: reqs.join('+'), par_in_game: lv.par, brute_force_min: best, greedy_in_game: lv.greedy, greedy_most_useful_letters: g, states, ok }));
}
console.log(allOk ? 'ALL PARS PROVEN' : 'MISMATCH');
