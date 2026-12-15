import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core')); }
import { readFileSync, existsSync, statSync } from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const [,, ROOT] = process.argv;
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1&lowq=1'); await p.waitForTimeout(1500); await p.click('#begin'); await p.evaluate(() => window.__step(30, 50));
const r = await p.evaluate(() => { const g = window.__game; const out = []; let ok = 0, n = 0; for (const t of g.tilesInfo()) { if (n++ % 3) continue; const s = g.screenOf(t.word, t.i); const got = g.pickAt(s.x, s.y); if (got === t.word + ':' + t.i) ok++; else out.push(t.word + ':' + t.i + ' -> ' + got + ' @' + Math.round(s.x) + ',' + Math.round(s.y)); } return { ok, total: Math.ceil(n / 3), bad: out.slice(0, 15) }; });
console.log(JSON.stringify(r)); await b.close(); srv.close();
