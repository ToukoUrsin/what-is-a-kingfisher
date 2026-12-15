// capture.mjs ROOT OUTDIR — records gameplay frame by frame (24 fps game clock) with real mouse input and a drawn cursor
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core');
import { mkdirSync, readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http'; import path from 'node:path';
const [,, ROOT, OUT] = process.argv; mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1');
await p.waitForTimeout(1500); await p.click('#begin'); await p.evaluate(() => window.__step(20, 50));
// requests 1-3 the careful way (not filmed)
const plan = [['DANDELION','BEECH','MAGPIE']];
for (const give of plan) {
  for (let g = 0; g < 30; g++) {
    const need = await p.evaluate(() => window.__game.needed()); if (!need.length) break;
    const info = await p.evaluate(() => window.__game.tilesInfo()); const lost = await p.evaluate(() => window.__game.lost);
    let t = info.find(x => x.state === 'spare' && x.letter === need[0]) || info.find(x => x.state === 'alive' && x.letter === need[0] && give.includes(x.word) && !lost.includes(x.word));
    await p.evaluate(([w, i]) => window.__game.takeLetter(w, i), [t.word, t.i]); await p.evaluate(() => window.__step(2, 50));
  }
  await p.evaluate(() => window.__step(80, 50));
}
// a drawn cursor
await p.evaluate(() => { const c = document.createElement('div'); c.id = 'fakecur'; c.style.cssText = 'position:fixed;left:0;top:0;width:22px;height:22px;z-index:99;pointer-events:none;transform:translate(-2px,-2px)'; c.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 2 L2 18 L6.5 13.5 L9.5 20 L12 19 L9 12.5 L15 12.5 Z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>'; document.body.appendChild(c); addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }); });
let f = 0; const dt = 1000 / 24;
async function frame(n = 1) { for (let i = 0; i < n; i++) { await p.evaluate(dt => window.__step(1, dt), dt); await p.screenshot({ path: OUT + '/f' + String(++f).padStart(4, '0') + '.png', timeout: 120000 }); } }
let cur = { x: 900, y: 600 }; await p.mouse.move(cur.x, cur.y);
async function glide(x, y, frames) { const x0 = cur.x, y0 = cur.y; for (let i = 1; i <= frames; i++) { const u = i / frames, e = u * u * (3 - 2 * u); cur = { x: x0 + (x - x0) * e + Math.sin(u * Math.PI) * 18, y: y0 + (y - y0) * e - Math.sin(u * Math.PI) * 10 }; await p.mouse.move(cur.x, cur.y); await frame(); } cur = { x, y }; }
const pos = async (w, i) => p.evaluate(([w, i]) => window.__game.screenOf(w, i), [w, i]);
await frame(18);
const m = await pos('MINNOW', 0); await glide(m.x, m.y, 26); await p.mouse.move(m.x + 1, m.y); await frame(60);           // the tooltip: MINNOW dies, KINGFISHER starves
await p.mouse.down(); await p.mouse.up(); await frame(84);                                 // it happens
const sp = await p.evaluate(() => window.__game.tilesInfo().find(t => t.state === 'spare' && t.letter === 'O'));
if (sp) { const q = await pos(sp.word, sp.i); await glide(q.x, q.y, 22); await frame(12); await p.mouse.down(); await p.mouse.up(); await frame(40); }
writeFileSync(OUT + '/meta.json', JSON.stringify({ frames: f, fps: 24 }));
console.log('frames', f); await b.close(); srv.close();
