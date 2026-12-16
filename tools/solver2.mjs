// solver2.mjs — like solver.mjs, but some orders offer a choice of two words.
// node tools/solver2.mjs '[["BLOG"],["CHATROOM"],["BROADBAND","COMMITTEE"],...]' [beam]
import { starve, letterCount } from '../src/rules.js';
import { readFileSync } from 'node:fs';
function need(req) { return letterCount(req); }
function sub(a, b) { const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = (r[k] || 0) - v; return r; }
function add(a, b) { const r = { ...a }; for (const [k, v] of Object.entries(b)) r[k] = (r[k] || 0) + v; return r; }
function covers(pool, nd) { return Object.entries(nd).every(([k, v]) => (pool[k] || 0) >= v); }
function missing(pool, nd) { const m = {}; for (const [k, v] of Object.entries(nd)) if ((pool[k] || 0) < v) m[k] = v - (pool[k] || 0); return m; }

// all minimal kill sets for one request from (alive, spare)
function killSets(valley, alive, spare, nd, cap = 4000) {
  const miss = missing(spare, nd);
  if (!Object.keys(miss).length) return [[]];
  const cands = valley.filter(w => alive.has(w) && Object.keys(miss).some(k => w.includes(k)));
  const deadBase = new Set(valley.filter(w => !alive.has(w)));
  const out = []; const seen = new Set();
  // breadth-first by size
  let frontier = [[]]; let minSize = Infinity;
  for (let size = 1; size <= 7 && out.length < cap && size <= minSize + (globalThis.EXTRA ?? 1); size++) {
    const next = [];
    for (const s of frontier) {
      const start = s.length ? cands.indexOf(s[s.length - 1]) + 1 : 0;
      for (let i = start; i < cands.length; i++) {
        const t = [...s, cands[i]];
        const dead = starve(valley, new Set([...deadBase, ...t]));
        const newly = valley.filter(w => alive.has(w) && dead.has(w));
        let pool = { ...spare }; for (const w of newly) pool = add(pool, letterCount(w));
        if (covers(pool, nd)) {
          // minimal check: no proper subset (drop one) works
          let minimal = true;
          for (let j = 0; j < t.length && minimal; j++) {
            const u = t.filter((_, k) => k !== j);
            const d2 = starve(valley, new Set([...deadBase, ...u]));
            let p2 = { ...spare }; for (const w of valley) if (alive.has(w) && d2.has(w)) p2 = add(p2, letterCount(w));
            if (covers(p2, nd)) minimal = false;
          }
          const key = newly.slice().sort().join(',');
          if (minimal && !seen.has(key)) { seen.add(key); out.push(newly); minSize = Math.min(minSize, t.length); }
        } else next.push(t);
      }
    }
    frontier = next.length > 20000 ? next.slice(0, 20000) : next;
  }
  return out;
}

function apply(valley, alive, spare, nd, killed) {
  const a = new Set(alive); let p = { ...spare };
  for (const w of killed) { a.delete(w); p = add(p, letterCount(w)); }
  return [a, sub(p, nd)];
}

// near-optimum by beam search over requests (keeps the BEAM best states per step)
function optimum(valley, reqs, BEAM = 600, start = null) {
  let states = [start ? { alive: new Set(start.alive), spare: { ...start.spare }, lost: 0, path: [] } : { alive: new Set(valley), spare: {}, lost: 0, path: [] }]; let nodes = 0;
  if (!reqs.length) return { best: 0, bestPath: [], nodes, bestWithKingfisher: states[0].alive.has('KINGFISHER') ? 0 : null };
  for (let i = 0; i < reqs.length; i++) {
    const nd = need(reqs[i]); const next = new Map();
    for (const st of states) {
      const sets = killSets(valley, st.alive, st.spare, nd, 300);
      for (const s of sets) { nodes++;
        const [a, p] = apply(valley, st.alive, st.spare, nd, s);
        const key = [...a].sort().join(',') + '|' + Object.entries(p).filter(([, v]) => v > 0).sort().map(([k, v]) => k + v).join('');
        const lost = st.lost + s.length; const prev = next.get(key);
        if (!prev || prev.lost > lost) next.set(key, { alive: a, spare: p, lost, path: [...st.path, s] });
      }
    }
    // rank: fewest lost, then most spare letters
    states = [...next.values()].sort((x, y) => x.lost - y.lost || (Object.values(y.spare).reduce((q, v) => q + Math.max(0, v), 0) - Object.values(x.spare).reduce((q, v) => q + Math.max(0, v), 0))).slice(0, BEAM);
    if (!states.length) return { best: Infinity, bestPath: null, nodes };
  }
  const kf = states.filter(s => s.alive.has('KINGFISHER'));
  return { best: states[0].lost, bestPath: states[0].path, nodes, bestWithKingfisher: kf.length ? kf[0].lost : null, bestKfPath: kf.length ? kf[0].path : null };
}

const cfg = JSON.parse(readFileSync(new URL('./config.json', import.meta.url), 'utf8')).configs[0];
const valley = cfg.valley; const steps = JSON.parse(process.argv[2]); const BEAM = +(process.argv[3] || 600);
function best(steps) {
  let states = [{ alive: new Set(valley), spare: {}, lost: 0, path: [] }];
  for (const opts of steps) { const next = new Map();
    for (const st of states) for (const word of opts) { const nd = need(word);
      for (const s of killSets(valley, st.alive, st.spare, nd, 300)) { const [a, p] = apply(valley, st.alive, st.spare, nd, s);
        const key = [...a].sort().join(',') + '|' + Object.entries(p).filter(([, v]) => v > 0).sort().map(([k, v]) => k + v).join('');
        const lost = st.lost + s.length; const prev = next.get(key);
        if (!prev || prev.lost > lost) next.set(key, { alive: a, spare: p, lost, path: [...st.path, word + ':' + s.join('+')] }); } }
    states = [...next.values()].sort((x, y) => x.lost - y.lost || (Object.values(y.spare).reduce((q, v) => q + Math.max(0, v), 0) - Object.values(x.spare).reduce((q, v) => q + Math.max(0, v), 0))).slice(0, BEAM); }
  const kf = states.filter(s => s.alive.has('KINGFISHER'));
  return { best: states[0].lost, path: states[0].path, kf: kf.length ? kf[0].lost : null, kfPath: kf.length ? kf[0].path : null };
}
function covers2(pool, nd) { return Object.entries(nd).every(([k, v]) => (pool[k] || 0) >= v); }
function missing2(pool, nd) { const m = {}; for (const [k, v] of Object.entries(nd)) if ((pool[k] || 0) < v) m[k] = v - (pool[k] || 0); return m; }
// greedy: take from the living word with the most missing letters; choice rule: 'first' or 'fewest' (order missing the fewest letters now)
function greedy(steps, rule) {
  let alive = new Set(valley), spare = {}, lost = 0, path = [];
  for (const opts of steps) {
    let word = opts[0];
    if (rule === 'fewest' && opts.length > 1) word = opts.slice().sort((a, b) => Object.values(missing2(spare, need(a))).reduce((q, v) => q + v, 0) - Object.values(missing2(spare, need(b))).reduce((q, v) => q + v, 0))[0];
    const nd = need(word); const killed = [];
    while (!covers2(spare, nd)) { const miss = missing2(spare, nd); let bw = null, bv = 0;
      for (const w of valley) if (alive.has(w)) { const c = letterCount(w); let v = 0; for (const k in miss) v += Math.min(miss[k], c[k] || 0); if (v > bv) { bv = v; bw = w; } }
      if (!bw) return { lost: Infinity };
      const dead = starve(valley, new Set([...valley.filter(w => !alive.has(w)), bw]));
      for (const w of valley) if (alive.has(w) && dead.has(w)) { alive.delete(w); spare = add(spare, letterCount(w)); killed.push(w); } }
    spare = sub(spare, nd); lost += killed.length; path.push(word + ':' + killed.join('+')); }
  return { lost, path, kf: alive.has('KINGFISHER') };
}
const g1 = greedy(steps, 'first'), g2 = greedy(steps, 'fewest');
console.log(JSON.stringify({ greedyFirst: g1.lost, greedyFirstKf: g1.kf, greedyFirstPath: g1.path, greedyFewest: g2.lost, greedyFewestKf: g2.kf, greedyFewestPath: g2.path }));
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// myopic: picks the order and the kill set that cost the fewest words right now
function myopic(steps) { let alive = new Set(valley), spare = {}, lost = 0;
  for (const opts of steps) { let bestS = null, bestW = null; for (const word of opts) { const sets = killSets(valley, alive, spare, need(word)); for (const s of sets) if (!bestS || s.length < bestS.length) { bestS = s; bestW = word; } }
    if (!bestS) return { lost: Infinity }; [alive, spare] = apply(valley, alive, spare, need(bestW), bestS); lost += bestS.length; }
  return { lost, kf: alive.has('KINGFISHER') }; }
// random player: random order choice, then a random missing letter from a random word that has it (loose first 70%)
function randomRun(steps, rng) { let alive = new Set(valley), spare = {}, lost = 0;
  for (const opts of steps) { const word = opts[Math.floor(rng() * opts.length)]; const nd = need(word);
    for (const [k, v] of Object.entries(nd)) for (let n = 0; n < v; n++) {
      if ((spare[k] || 0) > 0 && rng() < 0.7) { spare[k]--; continue; }
      const ws = valley.filter(w => alive.has(w) && w.includes(k));
      if (!ws.length) { if ((spare[k] || 0) > 0) { spare[k]--; continue; } return { lost: Infinity }; }
      const w = ws[Math.floor(rng() * ws.length)];
      const dead = starve(valley, new Set([...valley.filter(x => !alive.has(x)), w]));
      for (const x of valley) if (alive.has(x) && dead.has(x)) { alive.delete(x); spare = add(spare, letterCount(x)); lost++; }
      spare[k]--; } }
  return { lost, kf: alive.has('KINGFISHER') }; }
{ const my = myopic(steps); const rng = mulberry(7); const rs = []; let kfA = 0; for (let i = 0; i < 300; i++) { const r = randomRun(steps, rng); rs.push(r.lost); if (r.kf) kfA++; } rs.sort((a, b) => a - b);
  console.log(JSON.stringify({ myopic: my.lost, myopicKf: my.kf, random_p10_med_p90: [rs[30], rs[150], rs[270]], random_players: rs.length, random_kf_alive_pct: Math.round(kfA / 3), random_stuck: rs.filter(x => x === Infinity).length })); }
if (process.env.NOBEST) process.exit(0);
const t0 = Date.now(); const r = best(steps);
// first-option-only (the fixed game) for comparison
const fixed = best(steps.map(o => [o[0]]));
console.log(JSON.stringify({ steps, best: r.best, kf: r.kf, path: r.path, fixedBest: fixed.best, ms: Date.now() - t0 }));
