import { optimum } from '../src/plan.js';
import { readFileSync } from 'node:fs';
const cfg = JSON.parse(readFileSync(new URL('./config.json', import.meta.url), 'utf8')).configs[0];
for (const B of [600, 200, 80, 40]) { const t0 = Date.now(); const o = optimum(cfg.valley, cfg.reqs, B); console.log('full beam', B, 'best', o.best, 'kf', o.bestWithKingfisher, 'ms', Date.now() - t0); }
for (const B of [200, 80, 40]) { const t0 = Date.now(); const o = optimum(cfg.valley, cfg.reqs.slice(1), B, { alive: cfg.valley.filter(w => !['BLUEBELL','COWSLIP','KINGFISHER'].includes(w)), spare: { B:1,U:1,E:3,L:3,C:1,O:1,W:1,S:1,I:2,P:1,K:1,N:1,F:1,H:1,R:1 } }); console.log('after greedy BLOG beam', B, 'best', o.best, 'ms', Date.now() - t0); }
