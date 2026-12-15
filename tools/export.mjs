// export.mjs ROOT OUTDIR — plays states and exports the valley as GLB + meta for the Blender film
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core');
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import http from 'node:http'; import path from 'node:path';
const [,, ROOT, OUT] = process.argv; mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage();
p.on('pageerror', e => console.log('PAGEERROR ' + e.message));
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1&lowq=1');
await p.waitForTimeout(1500); await p.click('#begin'); await p.evaluate(() => window.__step(10, 50));
async function dump(name) { const r = await p.evaluate(() => window.__game.exportGLB()); writeFileSync(OUT + '/' + name + '.glb', Buffer.from(r.b64, 'base64')); writeFileSync(OUT + '/' + name + '.json', JSON.stringify(r.meta, null, 1)); console.log('wrote', name, (r.b64.length * 0.75 / 1e6).toFixed(1), 'MB'); }
await dump('alive');
// the bluebell beat: take B and L from BLUEBELL for the BLOG
await p.evaluate(() => { const g = window.__game; g.takeLetter('BLUEBELL', 0); g.takeLetter('BLUEBELL', 1); }); await p.evaluate(() => window.__step(120, 50));
await dump('bluebell');
// a greedy whole game: the valley at the end
const order = ["KINGFISHER","COWSLIP"];
await b.close(); srv.close();
