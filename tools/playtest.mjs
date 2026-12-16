// playtest.mjs — plays the whole game with real mouse moves and clicks, following a plan of which words to give up.
// node tools/playtest.mjs ROOT OUTDIR PLAN(json array of arrays) TAG
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core')); }
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import http from 'node:http'; import path from 'node:path';
const [,, ROOT, OUT, PLANJ, TAG = 'opt', W = '1280', H = '720'] = process.argv; mkdirSync(OUT, { recursive: true });
const PLAN = JSON.parse(PLANJ);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const log = []; const ctx = await b.newContext({ viewport: { width: +W, height: +H } }); const p = await ctx.newPage();
p.on('console', m => { if (['error'].includes(m.type())) log.push('console ' + m.text().slice(0, 300)); });
p.on('pageerror', e => log.push('PAGEERROR ' + e.message));
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1');
await p.waitForTimeout(2000); await p.evaluate(() => window.__step(20, 50));
await p.click(TAG.startsWith('hard') ? '#hard' : TAG.startsWith('small') ? '#begin' : '#puzzles'); await p.evaluate(() => window.__step(40, 50));
let lastToast = '';
const step = (n = 10) => p.evaluate(n => window.__step(n, 50), n);
// on a narrow screen, drag the valley (a real pointer drag, as a thumb would) until the tile is in view
async function panTo(w, i) { for (let k = 0; k < 6; k++) { const s = await p.evaluate(([w, i]) => window.__game.screenOf(w, i), [w, i]); const W = p.viewportSize().width, H = p.viewportSize().height;
  if (W > 640 || (s.x > 30 && s.x < W - 30 && s.y > 170 && s.y < H - 90)) return s;
  const cx = W / 2, cy = H * 0.55; const dx = Math.max(-W * 0.4, Math.min(W * 0.4, cx - s.x)), dy = Math.max(-H * 0.3, Math.min(H * 0.3, cy - s.y));
  await p.mouse.move(cx, cy); await p.mouse.down(); for (let j = 1; j <= 6; j++) { await p.mouse.move(cx + dx * j / 6, cy + dy * j / 6); await step(1); } await p.mouse.up(); await step(25); }
  return p.evaluate(([w, i]) => window.__game.screenOf(w, i), [w, i]); }
let shots = 0;
async function shot(name) { await p.screenshot({ path: OUT + '/' + TAG + '-' + String(++shots).padStart(2, '0') + '-' + name + '.png', timeout: 120000 }).catch(e => log.push('SHOT FAIL ' + name)); }
for (let r = 0; r < PLAN.length; r++) {
  let give = PLAN[r]; let pickIdx = 0;
  if (!Array.isArray(give)) { pickIdx = give.choose || 0; give = give.words; }
  const hasChoice = await p.evaluate(() => { const c = document.querySelector('#choice'); return !!c && c.style.display !== 'none' && c.children.length > 0; });
  if (hasChoice) { await step(10); await shot('r' + (r + 1) + '-choice'); log.push('r' + r + ' choice: ' + (await p.evaluate(() => document.querySelector('#choice').innerText.replace(/\n/g, ' | '))) + ' -> ' + pickIdx); await p.click('#choice-' + pickIdx); await step(20); }
  let guard = 0;
  while (guard++ < 40) {
    const need = await p.evaluate(() => window.__game.needed()); if (!need.length) break;
    const info = await p.evaluate(() => window.__game.tilesInfo());
    const ch = need[0];
    let t = info.find(x => x.state === 'spare' && x.letter === ch);
    if (!t) { const lost = await p.evaluate(() => window.__game.lost); t = info.find(x => x.state === 'alive' && x.letter === ch && give.includes(x.word) && !lost.includes(x.word)); }
    if (!t) { log.push('r' + r + ' no tile for ' + ch + ' plan ' + give.join(',')); t = info.find(x => x.state === 'alive' && x.letter === ch); }
    if (!t) { log.push('STUCK ' + ch); break; }
    const s = await panTo(t.word, t.i);
    await p.mouse.move(s.x, s.y, { steps: 3 }); await step(4);
    if (guard === 1) await shot('r' + (r + 1) + '-hover-' + t.word + '-' + t.letter);
    const tip = await p.evaluate(() => document.querySelector('#tip').innerText);
    if (guard <= 2) log.push('r' + r + ' hover ' + t.word + '[' + t.letter + '] tip: ' + tip.replace(/\n/g, ' / '));
    await p.mouse.down(); await p.mouse.up(); await step(14);
    { const tt = await p.evaluate(() => { const e = document.querySelector('#toast'); return e && e.classList.contains('show') ? e.innerText : ''; }); if (tt && tt !== lastToast) { log.push('r' + r + ' toast: ' + tt.replace(/\n/g, ' / ')); lastToast = tt; } }
    const after = await p.evaluate(() => window.__game.needed());
    if (after.length === need.length) log.push('r' + r + ' CLICK MISSED ' + t.word + ' ' + t.letter + ' at ' + JSON.stringify(s));
  }
  await step(20); await shot('req' + (r + 1) + '-done');
  if (TAG.startsWith('small') && PLAN[r].nextLevel) {}
  if (TAG.startsWith('small')) { await step(60); const pe = await p.evaluate(() => { const e = document.querySelector('#puzzle-end.show .card'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }); if (pe) { log.push('PUZZLE END: ' + pe); await shot('level-end'); await Promise.all([p.waitForNavigation({ waitUntil: 'load' }).catch(() => {}), p.click('#p-next')]); await p.waitForTimeout(2500); await step(30); } }
  await step(60);
  log.push('after r' + r + ' lost=' + (await p.evaluate(() => window.__game.lost)).join(','));
}
if (TAG === 'walk-best') { const y0 = await p.evaluate(() => window.__game.cam.yaw); await p.mouse.move(700, 560); await p.mouse.down(); for (let k = 1; k <= 8; k++) { await p.mouse.move(700 - k * 30, 560); await step(2); } await p.mouse.up(); await step(30); const y1 = await p.evaluate(() => window.__game.cam.yaw); log.push('DRAG yaw ' + y0.toFixed(3) + ' -> ' + y1.toFixed(3)); await shot('drag-turned'); }
if (!TAG.startsWith('small')) {
await step(60); await shot('ask');
const kfAlive = await p.evaluate(() => window.__game.state.alive.has('KINGFISHER'));
if (kfAlive) await p.evaluate(() => window.__game.showKingfisher());
const askText = () => p.evaluate(() => document.querySelector('#ask-q').innerText + ' / ' + document.querySelector('#ask-sub').innerText);
await step(kfAlive ? 80 : 255); log.push('ask: ' + await askText()); await shot('answer');
if (kfAlive) { await step(90); log.push('ask2: ' + await askText()); await shot('second'); await step(65); log.push('ask3: ' + await askText()); await shot('second-answer'); await step(140); } else await step(160);
await shot('end'); }
log.push('end text: ' + (await p.evaluate(() => document.querySelector('#end .card').innerText.slice(0, 300))).replace(/\n/g, ' / '));
writeFileSync(OUT + '/' + TAG + '-log.txt', log.join('\n')); console.log(log.join('\n'));
await b.close(); srv.close();
