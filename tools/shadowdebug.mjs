import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core')); }
import { readFileSync, existsSync, statSync } from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const [,, ROOT] = process.argv;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1&small=2'); await p.waitForTimeout(2500); await p.evaluate(() => window.__step(30, 50));
const out = await p.evaluate(() => { const { scene, THREE } = window.__game; const res = []; const box = new THREE.Box3(), c = new THREE.Vector3();
  scene.traverse(o => { if (!o.isMesh || !o.castShadow) return; let v = true; for (let q = o; q; q = q.parent) if (!q.visible) { v = false; break; } if (!v) return;
    box.setFromObject(o); box.getCenter(c); if (Math.abs(c.x + 2.2) < 3 && Math.abs(c.z + 1) < 3) { const names = []; for (let q = o; q; q = q.parent) names.push(q.name || q.type); res.push(names.join('<') + ' @' + c.x.toFixed(1) + ',' + c.y.toFixed(1) + ',' + c.z.toFixed(1) + ' size ' + box.getSize(new THREE.Vector3()).toArray().map(x => x.toFixed(1)).join('x')); } });
  return res; });
console.log(out.join('\n')); await b.close(); srv.close();
