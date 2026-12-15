// plan.js — the best the player can still do from here (beam search over the orders left). Same search as tools/solver.mjs.
import { starve, letterCount } from './rules.js';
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
export function optimum(valley, reqs, BEAM = 600, start = null) {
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
