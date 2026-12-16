import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.HOME + '/hk/pwmod/node_modules/playwright-core')); }
import { readFileSync, existsSync, statSync } from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const [,, ROOT, Q, X, Y] = process.argv;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?debug=1&still=1&' + Q); await p.waitForTimeout(2500); await p.evaluate(() => window.__step(40, 50));
const out = await p.evaluate(([x, y]) => { const { scene, THREE, camera } = window.__game; const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), camera);
  const hits = rc.intersectObjects(scene.children, true).slice(0, 8);
  return hits.map(h => { const o = h.object; let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false; const chain = []; for (let q = o; q; q = q.parent) chain.push((q.name || q.type) + (q.visible ? '' : '(hidden)')); return chain.join('<') + ' d=' + h.distance.toFixed(1) + ' vis=' + vis + ' col=' + (o.material && o.material.color ? o.material.color.getHexString() : '?') + ' tr=' + (o.material && o.material.transparent) + ' op=' + (o.material && o.material.opacity) + ' geo=' + o.geometry.type; }); }, [+X, +Y]);
console.log(JSON.stringify(out)); await b.close(); srv.close();
