// capture_end.mjs ROOT OUT — plays the greedy path fast, then records the real ending (no kingfisher) at 24 fps
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core')); }
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const [,, ROOT, OUT] = process.argv; mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1&mode=valley'); await p.waitForTimeout(2500); await p.evaluate(() => window.__step(20, 50));
const plan = [["BLUEBELL","COWSLIP","KINGFISHER"],["MISTLETOE","DANDELION"],["ACORN","BLACKBERRY"],["SYCAMORE","CLOVER"],["HEATHER","PASTURE","ADDER","LARK","MINNOW"],["BUTTERCUP"]];
for (const give of plan) {
  for (let k = 0; k < 40; k++) { const ch = await p.evaluate(() => { const c = document.querySelector('#choice'); return !!c && c.style.display !== 'none' && c.children.length > 0; }); if (ch) { await p.click('#choice-0'); await p.evaluate(() => window.__step(4, 50)); break; } if ((await p.evaluate(() => window.__game.needed().length))) break; await p.evaluate(() => window.__step(5, 50)); }
  for (let g = 0; g < 30; g++) {
    const need = await p.evaluate(() => window.__game.needed()); if (!need.length) break;
    const info = await p.evaluate(() => window.__game.tilesInfo()); const lost = await p.evaluate(() => window.__game.lost);
    const t = info.find(x => x.state === 'spare' && x.letter === need[0]) || info.find(x => x.state === 'alive' && x.letter === need[0] && give.includes(x.word) && !lost.includes(x.word)) || info.find(x => x.state === 'alive' && x.letter === need[0]);
    await p.evaluate(([w, i]) => window.__game.takeLetter(w, i), [t.word, t.i]); await p.evaluate(() => window.__step(2, 50));
  }
  for (let k = 0; k < 20; k++) { const r0 = await p.evaluate(() => window.__game.ending); if (r0) break; const n = await p.evaluate(() => window.__game.needed().length); if (n) break; await p.evaluate(() => window.__step(10, 50)); }
}
for (let k = 0; k < 100 && !(await p.evaluate(() => document.querySelector('#ask').classList.contains('show'))); k++) await p.evaluate(() => window.__step(5, 50));
for (let k = 0; k < 400 && !(await p.evaluate(() => /There was one/.test(document.querySelector('#ask').innerText))); k++) await p.evaluate(() => window.__step(2, 50));
await p.evaluate(() => window.__step(2, 50));
let f = 0; for (let i = 0; i < 210; i++) { await p.evaluate(() => window.__step(1, 1000 / 24)); await p.screenshot({ path: OUT + '/f' + String(++f).padStart(4, '0') + '.png', timeout: 120000 }); }
console.log('frames', f, await p.evaluate(() => document.querySelector('#ask').innerText.replace(/\s+/g, ' ')));
await b.close(); srv.close();
