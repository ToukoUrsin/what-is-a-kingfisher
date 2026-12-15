// shot.mjs — headless check on oldomarchy: screenshots + console errors + a scripted play.
// node tools/shot.mjs URL OUTDIR [mode]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core');
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import http from 'node:http'; import path from 'node:path';
const [,, ROOT, OUT, MODE = 'basic'] = process.argv; mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const URL = 'http://127.0.0.1:' + srv.address().port + '/index.html';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const log = [];
async function run(w, h, tag, touch = false) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
  const p = await ctx.newPage();
  p.on('console', m => { if (['error', 'warning', 'warn'].includes(m.type())) log.push(tag + ' ' + m.type() + ': ' + m.text().slice(0, 300)); });
  p.on('pageerror', e => log.push(tag + ' PAGEERROR: ' + e.message));
  const t0 = Date.now(); await p.goto(URL + '?debug=1&lowq=1&still=1', { waitUntil: 'load' });
  await p.waitForTimeout(2500); await p.evaluate((n) => window.__step && window.__step(n, 100), 25); log.push(tag + ' load+2.5s ms=' + (Date.now() - t0));
  log.push(tag + ' info0 ' + JSON.stringify(await p.evaluate(() => window.__info)));
  await p.screenshot({ path: OUT + '/' + tag + '-01-title.png', timeout: 120000 }).catch(e => log.push('SHOT FAIL ' + e.message.split('\n')[0]));
  await p.click('#begin'); await p.waitForTimeout(2500); await p.evaluate((n) => window.__step && window.__step(n, 100), 25);
  await p.screenshot({ path: OUT + '/' + tag + '-02-start.png', timeout: 120000 }).catch(e => log.push('SHOT FAIL ' + e.message.split('\n')[0]));
  // hover the B of BEECH
  const pos = await p.evaluate(() => { const g = window.__game; const t = g.wordObjs.BEECH.tiles[0]; const v = t.mesh.getWorldPosition(new t.mesh.position.constructor()); return null; });
  // project tile to screen in page
  const sc = await p.evaluate(({ w, h }) => { const g = window.__game; const t = g.wordObjs.BEECH.tiles[0]; const V = t.mesh.position.constructor; const v = new V(); t.mesh.getWorldPosition(v); const cam = window.__cam; return null; }, { w, h });
  if (MODE === 'play') {
    // play the solver's optimum: BLOG from BEECH(B), DANDELION(L,O), MAGPIE(G)
    const seq = [['BEECH', 0], ['DANDELION', 5], ['DANDELION', 7], ['MAGPIE', 2]];
    for (const [wd, i] of seq) { await p.evaluate(([wd, i]) => window.__game.takeLetter(wd, i), [wd, i]); await p.waitForTimeout(700); await p.evaluate((n) => window.__step && window.__step(n, 100), 7); }
    await p.screenshot({ path: OUT + '/' + tag + '-03-blog.png', timeout: 120000 }).catch(e => log.push('SHOT FAIL ' + e.message.split('\n')[0]));
    await p.waitForTimeout(3500); await p.evaluate((n) => window.__step && window.__step(n, 100), 35);
    await p.screenshot({ path: OUT + '/' + tag + '-04-next.png', timeout: 120000 }).catch(e => log.push('SHOT FAIL ' + e.message.split('\n')[0]));
    await p.evaluate(() => window.__game.ending()); await p.waitForTimeout(3000); await p.evaluate((n) => window.__step && window.__step(n, 100), 30);
    await p.screenshot({ path: OUT + '/' + tag + '-05-ask.png', timeout: 120000 }).catch(e => log.push('SHOT FAIL ' + e.message.split('\n')[0]));
    await p.waitForTimeout(9500); await p.evaluate((n) => window.__step && window.__step(n, 100), 95);
    await p.screenshot({ path: OUT + '/' + tag + '-06-end.png', timeout: 120000 }).catch(e => log.push('SHOT FAIL ' + e.message.split('\n')[0]));
  }
  log.push(tag + ' info ' + JSON.stringify(await p.evaluate(() => window.__info)));
  await ctx.close();
}
if (MODE !== 'play') await run(1280, 720, 'd').catch(e => log.push('d ERR ' + e.message.split('\n')[0]));
if (MODE === 'play') await run(1280, 720, 'p', false).catch(e => log.push('play ERR ' + e.message));
if (MODE !== 'play') await run(390, 844, 'm', true).catch(e => log.push('m ERR ' + e.message.split('\n')[0]));
writeFileSync(OUT + '/log.txt', log.join('\n'));
console.log(log.join('\n'));
await b.close(); srv.close();
