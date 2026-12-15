// solver.mjs — checks the puzzle: optimum over the whole game, myopic and greedy players, random players.
// node tools/solver.mjs [config.json]
import { NEEDS, starve, letterCount } from '../src/rules.js';
import { readFileSync } from 'node:fs';
const cfg = JSON.parse(readFileSync(process.argv[2] || new URL('./config.json', import.meta.url), 'utf8'));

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
function optimum(valley, reqs, BEAM = 600) {
  let states = [{ alive: new Set(valley), spare: {}, lost: 0, path: [] }]; let nodes = 0;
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
function policyRun(valley, reqs, pick, rng) {
  let alive = new Set(valley), spare = {}, lost = 0, path = [];
  for (const r of reqs) { const nd = need(r); const sets = killSets(valley, alive, spare, nd); if (!sets.length) return { lost: Infinity, path };
    const s = pick(sets, alive, spare, nd, rng); [alive, spare] = apply(valley, alive, spare, nd, s); lost += s.length; path.push(s); }
  return { lost, path, alive };
}
const myopic = (sets) => sets.slice().sort((a, b) => a.length - b.length)[0];
// "greedy": a player who keeps taking from the living word with the most letters still missing (tile by tile)
function greedyRun(valley, reqs) {
  let alive = new Set(valley), spare = {}, lost = 0, path = [];
  for (const r of reqs) {
    const nd = need(r); const killed = [];
    while (!covers(spare, nd)) {
      const miss = missing(spare, nd); let bw = null, bv = 0;
      for (const w of valley) if (alive.has(w)) { const c = letterCount(w); let v = 0; for (const k in miss) v += Math.min(miss[k], c[k] || 0); if (v > bv) { bv = v; bw = w; } }
      if (!bw) return { lost: Infinity, path };
      const dead = starve(valley, new Set([...valley.filter(w => !alive.has(w)), bw]));
      for (const w of valley) if (alive.has(w) && dead.has(w)) { alive.delete(w); spare = add(spare, letterCount(w)); killed.push(w); }
    }
    spare = sub(spare, nd); lost += killed.length; path.push(killed);
  }
  return { lost, path, alive };
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// a random player: picks a random missing letter, takes it from a random word that has it (spare first if present)
function randomRun(valley, reqs, rng) {
  let alive = new Set(valley), spare = {}, lost = 0;
  for (const r of reqs) { const nd = need(r); const got = {};
    for (const [k, v] of Object.entries(nd)) for (let n = 0; n < v; n++) {
      if ((spare[k] || 0) > 0 && rng() < 0.7) { spare[k]--; continue; }
      const ws = valley.filter(w => alive.has(w) && w.includes(k));
      if (!ws.length) { if ((spare[k] || 0) > 0) { spare[k]--; continue; } return { lost: Infinity }; }
      const w = ws[Math.floor(rng() * ws.length)];
      const dead = starve(valley, new Set([...valley.filter(x => !alive.has(x)), w]));
      for (const x of valley) if (alive.has(x) && dead.has(x)) { alive.delete(x); spare = add(spare, letterCount(x)); lost++; }
      spare[k]--;
    } }
  return { lost, alive };
}

for (const c of cfg.configs) {
  const { valley, reqs } = c;
  const t0 = Date.now();
  const opt = optimum(valley, reqs);
  const my = policyRun(valley, reqs, myopic);
  const gr = greedyRun(valley, reqs);
  const rng = mulberry(7); const rs = []; let kfAlive = 0;
  for (let i = 0; i < 300; i++) { const r = randomRun(valley, reqs, rng); rs.push(r.lost); if (r.alive && r.alive.has('KINGFISHER')) kfAlive++; }
  rs.sort((a, b) => a - b);
  // can the kingfisher survive at optimum? and what is the best with kingfisher alive
  const kfOpt = opt.bestPath ? !opt.bestPath.flat().includes('KINGFISHER') : false;
  console.log(JSON.stringify({ name: c.name, words: valley.length, letters_needed: reqs.join('').length,
    optimum: opt.best, kingfisher_alive_at_optimum: kfOpt, best_with_kingfisher: opt.bestWithKingfisher, kf_path: opt.bestKfPath, optimum_path: opt.bestPath, nodes: opt.nodes,
    myopic: my.lost, myopic_path: my.path, greedy: gr.lost, greedy_kf_alive: gr.alive ? gr.alive.has('KINGFISHER') : false, greedy_path: gr.path,
    random_p10_med_p90: [rs[30], rs[150], rs[270]], random_kf_alive_pct: kfAlive / 3, ms: Date.now() - t0 }));
}
