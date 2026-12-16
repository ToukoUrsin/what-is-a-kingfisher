// capture_ui.mjs ROOT OUTDIR — films the interface: the two-ask choice at order 3, then a take and the loose letters flying in (24 fps game clock)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core')); }
import { mkdirSync, readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http'; import path from 'node:path';
const [,, ROOT, OUT] = process.argv; mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1&mode=valley');
await p.waitForTimeout(2500); await p.evaluate(() => window.__step(20, 50));
// orders 1 and 2 the careful way (not filmed)
async function pay(words) { for (let k = 0; k < 30; k++) { const need = await p.evaluate(() => window.__game.needed()); if (!need.length) break;
  const info = await p.evaluate(() => window.__game.tilesInfo()); const t = info.find(x => x.state === 'alive' && need.includes(x.letter) && words.includes(x.word));
  if (!t) break; await p.evaluate(([w, i]) => window.__game.takeLetter(w, i), [t.word, t.i]); await p.evaluate(() => window.__step(3, 50)); } }
const waitReq = async n => { for (let k = 0; k < 60 && (await p.evaluate(() => window.__game.req)) < n; k++) await p.evaluate(() => window.__step(10, 50)); };
await pay(['DANDELION', 'BEECH', 'MAGPIE']); await waitReq(1);
await pay(['MISTLETOE', 'SYCAMORE']); await waitReq(2);
await p.evaluate(() => window.__step(40, 50));
console.log('req now', await p.evaluate(() => window.__game.req), 'lost', await p.evaluate(() => window.__game.lost.join(',')));
await p.evaluate(() => { const c = document.createElement('div'); c.id = 'fakecur'; c.style.cssText = 'position:fixed;left:0;top:0;width:22px;height:22px;z-index:99;pointer-events:none;transform:translate(-2px,-2px)'; c.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 2 L2 18 L6.5 13.5 L9.5 20 L12 19 L9 12.5 L15 12.5 Z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>'; document.body.appendChild(c); addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }); });
let f = 0; const dt = 1000 / 24;
async function frame(n = 1) { for (let i = 0; i < n; i++) { await p.evaluate(dt => window.__step(1, dt), dt); await p.screenshot({ path: OUT + '/f' + String(++f).padStart(4, '0') + '.png', timeout: 120000 }); } }
let cur = { x: 760, y: 420 }; await p.mouse.move(cur.x, cur.y);
async function glide(x, y, frames) { const x0 = cur.x, y0 = cur.y; for (let i = 1; i <= frames; i++) { const u = i / frames, e = u * u * (3 - 2 * u); cur = { x: x0 + (x - x0) * e, y: y0 + (y - y0) * e - Math.sin(u * Math.PI) * 14 }; await p.mouse.move(cur.x, cur.y); await frame(); } cur = { x, y }; }
await p.evaluate(() => { for (const s of ['#undo', '#hint', '#mute', '#lost', '#req-note', '#req-next', '#req-count']) { const e = document.querySelector(s); if (e) e.style.visibility = 'hidden'; } });
await frame(14);
const bx = await p.evaluate(() => { const r = document.querySelector('#choice-1').getBoundingClientRect(); return { x: r.left + r.width * 0.55, y: r.top + r.height / 2 }; });
await glide(bx.x, bx.y, 22); await frame(40);
await p.mouse.down(); await p.mouse.up(); await frame(30); console.log('part a ends at frame', f);            // CELEBRITY chosen: slots appear, loose letters fly in
const info = await p.evaluate(() => window.__game.tilesInfo()); const need = await p.evaluate(() => window.__game.needed());
const t = info.find(x => x.state === 'alive' && x.word === 'BUTTERCUP' && need.includes(x.letter));
console.log('need', need.join(''), 'take', t && t.word + t.letter);
if (t) { const q = await p.evaluate(([w, i]) => window.__game.screenOf(w, i), [t.word, t.i]); await glide(q.x, q.y, 24); await p.mouse.move(q.x + 1, q.y); await frame(30); await p.mouse.down(); await p.mouse.up(); await frame(40); }
writeFileSync(OUT + '/meta.json', JSON.stringify({ frames: f, fps: 24 }));
console.log('frames', f); await b.close(); srv.close();
