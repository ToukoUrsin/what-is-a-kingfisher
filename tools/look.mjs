// look.mjs ROOT OUT WORDS(comma) — close-up screenshots of creatures (alive, then dead)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core');
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import http from 'node:http'; import path from 'node:path';
const [,, ROOT, OUT, WORDS, DEAD = ''] = process.argv; mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 640, height: 400 } })).newPage();
p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1');
await p.waitForTimeout(1500); await p.click('#begin'); await p.evaluate(() => { window.__step(5, 50); document.querySelector('#hud').style.display = 'none'; });
for (const w of WORDS.split(',')) {
  const [word, dist, pitch] = w.split(':');
  await p.evaluate(([word, dist, pitch]) => window.__game.look(word, +dist || 4, +pitch || 0.35), [word, dist, pitch]); await p.evaluate(() => window.__step(3, 50));
  await p.screenshot({ path: OUT + '/' + String(WORDS.split(',').indexOf(w)).padStart(2,'0') + '-' + word + '.png', timeout: 60000 }).catch(e => console.log('fail ' + word));
}
if (DEAD) { for (const w of DEAD.split(',')) await p.evaluate(w => window.__game.kill(w), w); await p.evaluate(() => window.__step(80, 50));
  for (const w of DEAD.split(',')) { await p.evaluate(w => window.__game.look(w, 5, 0.4), w); await p.evaluate(() => window.__step(2, 50)); await p.screenshot({ path: OUT + '/dead-' + w + '.png', timeout: 60000 }).catch(() => {}); } }
await b.close(); srv.close(); console.log('ok');
