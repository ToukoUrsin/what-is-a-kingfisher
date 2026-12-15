import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core')); }
import { readFileSync, existsSync, statSync } from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const ROOT = process.argv[2];
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const log = []; p.on('pageerror', e => log.push('PAGEERROR ' + e.message));
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1&lowq=1'); await p.waitForTimeout(1500);
await p.click('#begin'); await p.evaluate(() => window.__step(20, 50));
const g = (f, a) => p.evaluate(f, a);
for (const [w, i] of [['BEECH', 0], ['DANDELION', 5], ['DANDELION', 7], ['MAGPIE', 2]]) { await g(([w, i]) => window.__game.takeLetter(w, i), [w, i]); await g(() => window.__step(3, 50)); }
await g(() => window.__step(100, 50));
log.push('req before: ' + await g(() => window.__game.req) + ' lost ' + await g(() => window.__game.lost.join(',')));
await g(() => window.__game.takeLetter('MISTLETOE', 0)); await g(() => window.__step(10, 50));
log.push('after a take: lost ' + await g(() => window.__game.lost.join(',')) + ' undo visible ' + await g(() => getComputedStyle(document.querySelector('#undo')).display));
await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.click('#undo')]); await p.waitForTimeout(2500); await g(() => window.__step(20, 50));
log.push('after undo: url ' + p.url().split('?')[1] + ' req ' + await g(() => window.__game.req) + ' lost ' + await g(() => window.__game.lost.join(',')) + ' needed ' + await g(() => window.__game.needed().join('')));
console.log(log.join('\n')); await b.close(); srv.close();
