import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core')); }
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const [,, ROOT, OUT, ...QS] = process.argv; mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const q of QS) { const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1&' + q); await p.waitForTimeout(2500); await p.evaluate(() => window.__step(40, 50));
  await p.screenshot({ path: OUT + '/' + q.replace(/[^a-z0-9]/gi, '_') + '.png' }); await p.close(); }
await b.close(); srv.close(); console.log('ok');
