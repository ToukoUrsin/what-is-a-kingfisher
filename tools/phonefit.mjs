// phonefit.mjs — screenshots of every small valley at a phone size, with where each word row lands
// node tools/phonefit.mjs ROOT OUT [w h]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core')); }
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import http from 'node:http'; import path from 'node:path';
const [,, ROOT, OUT, W = '390', H = '844'] = process.argv; mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const URL = 'http://127.0.0.1:' + srv.address().port + '/index.html';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const log = [];
const ctx = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
for (const q of ['small=1', 'small=2', 'small=3', 'small=4', 'small=5', 'mode=valley']) {
  const p = await ctx.newPage(); p.on('pageerror', e => log.push(q + ' PAGEERROR ' + e.message));
  await p.goto(URL + '?' + q + '&debug=1&lowq=1&still=1', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  await p.evaluate(() => window.__step(60, 50));
  const info = await p.evaluate(() => { const g = window.__game; const out = { iw: innerWidth, ih: innerHeight, dist: g.cam.dist, wantDist: g.cam.wantDist, rows: {} };
    for (const t of g.tilesInfo()) { if (t.i !== 0 && !t.last) {} }
    const words = [...new Set(g.tilesInfo().map(t => t.word))];
    for (const w of words) { const n = g.tilesInfo().filter(t => t.word === w).length; const a = g.screenOf(w, 0), z = g.screenOf(w, n - 1); out.rows[w] = [Math.round(a.x), Math.round(a.y), Math.round(z.x)]; }
    return out; });
  log.push(q + ' ' + JSON.stringify(info));
  await p.screenshot({ path: OUT + '/' + q.replace('=', '') + '.png' }); await p.close();
}
writeFileSync(OUT + '/log.txt', log.join('\n')); console.log(log.join('\n')); await b.close(); srv.close();
