// main.js — the game: scene, words as tiles, taking letters, the town's requests, the ending.
import * as THREE from '../vendor/three.module.js';
import { buildWorld, setupLight, heightAt, WATER_Y, TOWN, buildGrowth, RIVER } from './world.js';
import { buildCreature } from './creatures.js';
import { FIELD, REFUSE } from './data.js';
import { WORDS, REQUESTS as REQ6, NEEDS_WHY, SOURCES, PAR as PAR6, CELEBRITY_REQ, PAR_HARD, LEVELS, EXTRA_REQ, GUPTA, BEST_CUM, BEST_CUM_HARD } from './data.js';
let PUZZLE = -1; // index into LEVELS when playing a small valley
let HARD = false; let REQUESTS = REQ6; let PAR = PAR6;
import { NEEDS, newState, wouldDie, take, letterCount } from './rules.js';
import * as A from './audio.js';

const Q = new URLSearchParams(location.search);
const DEBUG = Q.has('debug');
const LOWQ = Q.has('lowq');
const $ = s => document.querySelector(s);
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(LOWQ ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 300);
const { sun } = setupLight(scene, renderer);
const world = buildWorld(scene);
if (LOWQ) { renderer.shadowMap.enabled = false; }
const growth = buildGrowth(scene); const growing = [];
function growTown(i) { const g = growth[i]; if (!g) return; g.visible = true; g.scale.setScalar(0.01); growing.push({ g, t0: performance.now() }); refreshShadows(2); }
// shadows are drawn once and again only while something is dying
renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; let shadowFrames = 0;
function refreshShadows(seconds = 3) { shadowFrames = Math.max(shadowFrames, Math.round(seconds * 30)); }

// ---------- camera ----------
const HOME = new THREE.Vector3(0.3, 0, -1.0);
const CAM = { yaw: 0, pitch: 1.1, dist: 50, target: HOME.clone(), wantYaw: 0, wantDist: 50, wantTarget: HOME.clone(), wantPitch: 1.1 };
function placeCamera(dt) {
  const k = 1 - Math.exp(-dt * 3);
  CAM.yaw += (CAM.wantYaw - CAM.yaw) * k; CAM.dist += (CAM.wantDist - CAM.dist) * k; CAM.pitch += (CAM.wantPitch - CAM.pitch) * k;
  CAM.target.lerp(CAM.wantTarget, k);
  const y = Math.sin(CAM.pitch) * CAM.dist, h = Math.cos(CAM.pitch) * CAM.dist;
  camera.position.set(CAM.target.x + Math.sin(CAM.yaw) * h, CAM.target.y + y, CAM.target.z + Math.cos(CAM.yaw) * h);
  camera.lookAt(CAM.target);
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  // keep the whole valley in view on narrow screens
  PHONE = camera.aspect < 0.9;
  CAM.wantDist = PHONE ? 46 : 57 * Math.max(1, 1.62 / camera.aspect); if (state && state.ending) CAM.wantDist = endDist;
  scene.fog.near = CAM.wantDist + 10; scene.fog.far = CAM.wantDist + 70;
  if (!resized) { CAM.dist = CAM.wantDist; resized = true; }
  camera.updateProjectionMatrix();
  if (state && !state.ending && PUZZLE >= 0 && LEVELS[PUZZLE]) fitLevel(LEVELS[PUZZLE]);
}
let endDist = 20; let PHONE = false; let resized = false;

// ---------- letters ----------
const TILE_W = 0.62, TILE_H = 0.74, GAP = 0.06;
// one atlas: 26 letters + a blank paper cell; each letter gets its own box geometry with the right UVs
const ATL = (() => {
  const cols = 9, rows = 3, cw = 128, ch = 152; const c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch; const g = c.getContext('2d');
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; const cells = {};
  for (let k = 0; k < 27; k++) {
    const x = (k % cols) * cw, y = Math.floor(k / cols) * ch;
    g.fillStyle = '#f7f1e3'; g.fillRect(x, y, cw, ch);
    if (k < 26) { g.strokeStyle = 'rgba(90,70,40,0.22)'; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, cw - 10, ch - 10); g.fillStyle = '#2b2620'; g.font = '600 104px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(L[k], x + cw / 2, y + 82); }
    cells[k < 26 ? L[k] : '_'] = [x / c.width, 1 - (y + ch) / c.height, cw / c.width, ch / c.height];
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return { tex, cells };
})();
// one instanced mesh for every tile; front face shows a cell of the atlas chosen per instance
const tileGeo = new THREE.BoxGeometry(TILE_W, TILE_H, 0.1);
{ const n = tileGeo.attributes.position.count; const fr = new Float32Array(n); for (let i = 0; i < n; i++) fr[i] = (i >= 16 && i < 20) ? 1 : 0; tileGeo.setAttribute('aFront', new THREE.BufferAttribute(fr, 1)); }
const tileMat = new THREE.MeshStandardMaterial({ map: ATL.tex, roughness: 0.85 });
const BL = ATL.cells._;
tileMat.onBeforeCompile = sh => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFront;\nattribute vec4 aUvOff;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = mix(vec2(' + (BL[0] + BL[2] / 2).toFixed(4) + ', ' + (BL[1] + BL[3] / 2).toFixed(4) + '), aUvOff.xy + uv * aUvOff.zw, aFront);');
};
const GREYC = new THREE.Color('#8a857a');
const tiles = []; // {mesh, word, letter, i, state:'alive'|'spare'|'used', base: Vector3}
const wordObjs = {}; // word -> {def, tiles, creature, row, band}
const tileGroup = new THREE.Group(); scene.add(tileGroup);

// spread the words so no two signs overlap (simple relaxation, deterministic)
function layout() {
  // each word is a box in x/z: its sign in front, its creature behind (trees reach further back over the rows behind them)
  const R = WORDS.map(d => { const tall = /^(tree-|mistletoe)/.test(d.kind); return { d, x: d.x, z: d.z, hw: (d.w.length * (TILE_W + GAP)) / 2 + 0.45, back: tall ? 3.6 : 1.1, front: 2.0 }; });
  for (let it = 0; it < 500; it++) {
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
      const a = R[i], b = R[j]; const ox = a.hw + b.hw - Math.abs(a.x - b.x);
      const [f, r] = a.z < b.z ? [a, b] : [b, a]; // f is further back
      const oz = (f.z + f.front) - (r.z - r.back);
      if (ox > 0 && oz > 0) { if (ox < oz * 1.4) { const s = Math.sign(a.x - b.x) || 1; a.x += s * ox / 2; b.x -= s * ox / 2; } else { f.z -= oz / 2; r.z += oz / 2; } }
    }
    for (const r of R) {
      r.x = Math.max(-19.6 + r.hw, Math.min(19.6 - r.hw, r.x)); r.z = Math.max(-13.6, Math.min(12.6, r.z));
      const dx = r.x - (TOWN.x + 1), dz = r.z - (TOWN.z + 1); const d = Math.hypot(dx, dz); if (d < 6.2) { r.x = TOWN.x + 1 + dx / d * 6.2; r.z = TOWN.z + 1 + dz / d * 6.2; }
      r.x += (r.d.x - r.x) * 0.008; r.z += (r.d.z - r.z) * 0.008;
    }
  }
  for (const r of R) { r.d.x = r.x; r.d.z = r.z; }
}
layout();
function buildWords() {
  WORDS.forEach((def, wi) => {
    const n = def.w.length; const width = n * TILE_W + (n - 1) * GAP;
    const wx = def.x, wz = def.z + 1.25;
    const gy = Math.max(heightAt(wx, wz), WATER_Y + 0.05);
    const ts = [];
    const row = new THREE.Group(); row.position.set(wx, gy + 0.62, wz); tileGroup.add(row);
    // a thin wooden rail under the word
    const rail = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.06, 0.16), new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.9 }));
    rail.position.y = -TILE_H / 2 - 0.12; rail.castShadow = true; row.add(rail);
    { const parts = [rail.geometry.clone().translate(0, rail.position.y, 0)]; for (const sx of [-width / 2 + 0.05, width / 2 - 0.05]) parts.push(new THREE.BoxGeometry(0.06, 0.7, 0.06).translate(sx, -TILE_H / 2 - 0.45, 0));
      const P = []; const N = []; for (const g of parts) { const ng = g.toNonIndexed(); P.push(...ng.attributes.position.array); N.push(...ng.attributes.normal.array); }
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); mg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); rail.geometry = mg; rail.position.y = 0; }
    const band = new THREE.Mesh(new THREE.BoxGeometry(width, 0.1, 0.12), new THREE.MeshStandardMaterial({ color: def.col, roughness: 0.6 }));
    band.position.y = -TILE_H / 2 - 0.02; row.add(band);
    for (let i = 0; i < n; i++) {
      const ch = def.w[i];
      const m = new THREE.Object3D(); m.position.set(-width / 2 + TILE_W / 2 + i * (TILE_W + GAP), 0, 0); row.add(m);
      const t = { mesh: m, word: def.w, letter: ch, i, state: 'alive', base: m.position.clone(), lift: 0, tint: 0, shake: 0, idx: tiles.length, col: new THREE.Color('#ffffff') };
      m.userData.tile = t; ts.push(t); tiles.push(t);
    }
    const cr = buildCreature(def.w, def.kind, wi * 13 + 5);
    const swims = /^(otter|fish|cygnet)$/.test(def.kind);
    let ax = def.x, az = def.z, ry = 0;
    if (swims) { // swimmers live in the nearest deep water, swimming along the river
      let best = 1e9;
      for (let dx = -6; dx <= 6; dx += 0.25) for (let dz = -6; dz <= 6; dz += 0.25) { const x = def.x + dx, z = def.z + dz; if (heightAt(x, z) > WATER_Y - 0.25) continue;
        const d = dx * dx + dz * dz - 4 * Math.min(0.5, WATER_Y - heightAt(x, z)); if (d < best) { best = d; ax = x; az = z; } }
      let bi = 0, bd = 1e9; for (let i = 0; i < RIVER.length - 1; i++) { const mx = (RIVER[i][0] + RIVER[i + 1][0]) / 2, mz = (RIVER[i][1] + RIVER[i + 1][1]) / 2, d = (mx - ax) ** 2 + (mz - az) ** 2; if (d < bd) { bd = d; bi = i; } }
      ry = -Math.atan2(RIVER[bi + 1][1] - RIVER[bi][1], RIVER[bi + 1][0] - RIVER[bi][0]);
    }
    const cy = swims ? WATER_Y : heightAt(def.x, def.z);
    cr.group.position.set(ax, cy, az); if (swims) cr.group.rotation.y = ry; cr.group.scale.setScalar(def.s || (/^(tree-|mistletoe)/.test(def.kind) ? 1.15 : 1.7)); scene.add(cr.group);
    cr.group.traverse(o => { if (o.isMesh) { o.castShadow = !cr.mobile; o.receiveShadow = true; } });
    wordObjs[def.w] = { def, tiles: ts, creature: cr, row, band };
  });
}
buildWords();
const inst = new THREE.InstancedMesh(tileGeo, tileMat, tiles.length); inst.castShadow = true; inst.frustumCulled = false;
{ const off = new Float32Array(tiles.length * 4); tiles.forEach((t, k) => { const c = ATL.cells[t.letter]; off.set(c, k * 4); inst.setColorAt(k, t.col); }); inst.geometry = tileGeo.clone(); inst.geometry.setAttribute('aUvOff', new THREE.InstancedBufferAttribute(off, 4)); }
scene.add(inst);
inst.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 80); inst.boundingBox = new THREE.Box3(new THREE.Vector3(-60, -20, -60), new THREE.Vector3(60, 40, 60));
const _m = new THREE.Matrix4(), _zero = new THREE.Matrix4().makeScale(0, 0, 0);
function syncTiles() {
  tileGroup.updateMatrixWorld(true);
  for (const t of tiles) { inst.setMatrixAt(t.idx, (t.state === 'used' && !t.flying) || !t.mesh.visible || !t.mesh.parent.visible ? _zero : t.mesh.matrixWorld); inst.setColorAt(t.idx, t.col); }
  inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true;
}
function faceRows() { const rs = PUZZLE >= 0 ? 1.25 : 1.3; for (const w of Object.values(wordObjs)) { w.row.rotation.order = 'YXZ'; w.row.rotation.x = -(CAM.pitch * 0.62); w.row.rotation.y = CAM.yaw; w.row.scale.setScalar(rs); } }

// ---------- game state ----------
let state = null; let reqIndex = 0; let slots = []; let busy = false;
const lostLog = [];
function startGame() {
  const lv = PUZZLE >= 0 ? LEVELS[PUZZLE] : null;
  const valley = lv ? lv.pool : WORDS.map(d => d.w);
  state = newState(valley); reqIndex = 0; lostLog.length = 0;
  if (lv) { REQUESTS = lv.reqs.map(w => REQ6.find(r => r.word === w) || EXTRA_REQ[w]).map(r => ({ ...r, alt: undefined })); PAR = lv.par; }
  else REQUESTS = REQUESTS.slice(); // choices replace entries in this copy
  for (const t of tiles) { t.state = 'alive'; t.mesh.visible = valley.includes(t.word); t.col.set('#ffffff'); t.mesh.position.copy(t.base); }
  for (const w of Object.values(wordObjs)) { w.creature.dead = false; const on = valley.includes(w.def.w); w.row.visible = on; w.creature.group.visible = on; }
  if (lv) fitLevel(lv);
  refreshShadows(1); renderer.shadowMap.needsUpdate = true;
  showRequest();
}
// frame a small valley: grow the distance until every word row (both ends) is inside the safe frame
function fitLevel(lv) {
  const xs = lv.pool.map(w => wordObjs[w].def.x), zs = lv.pool.map(w => wordObjs[w].def.z);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const top = PHONE ? 0.2 : 0.19, bottom = PHONE ? 0.9 : 0.91, side = PHONE ? 0.02 : 0.04;
  // on a phone also try looking across the river (rows still face the camera) and keep whichever view is closer
  const views = PHONE ? [[1.0, 0], [1.0, -Math.PI / 2]] : [[0.92, 0]];
  let best = null;
  for (const [pitch, yaw] of views) {
    CAM.pitch = CAM.wantPitch = pitch; CAM.yaw = CAM.wantYaw = yaw; CAM.target.set(cx, 0, cz + 0.6); CAM.wantTarget.copy(CAM.target);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw); // screen right and toward the camera
    const pts = []; for (const w of lv.pool) { const o = wordObjs[w]; const half = (o.def.w.length * (TILE_W + GAP)) / 2 * 1.15;
      for (const s of [-half, half]) pts.push(new THREE.Vector3(o.def.x + s * rx + 1.25 * fx, o.row.position.y - 0.6, o.def.z + s * rz + 1.25 * fz)); }
    let d = 14;
    for (; d < 140; d += 1) { CAM.dist = CAM.wantDist = d; placeCamera(10); camera.updateMatrixWorld(true);
      const ok = pts.every(p => { const v = p.clone().project(camera); const sx = (v.x + 1) / 2, sy = (1 - v.y) / 2; return sx > side && sx < 1 - side && sy > top && sy < bottom; });
      if (ok) break; }
    if (!best || d < best[2]) best = [pitch, yaw, d];
  }
  CAM.pitch = CAM.wantPitch = best[0]; CAM.yaw = CAM.wantYaw = best[1]; CAM.dist = CAM.wantDist = best[2]; placeCamera(10);
  scene.fog.near = CAM.dist + 10; scene.fog.far = CAM.dist + 70;
}
// the fewest words that can pay this request from where the valley is now (searches sets of up to 5 words)
function fewestNow(word) {
  const need = letterCount(word); const spare = { ...state.spare };
  const miss = Object.entries(need).filter(([k, v]) => (spare[k] || 0) < v); if (!miss.length) return 0;
  const cands = state.valley.filter(w => state.alive.has(w) && miss.some(([k]) => w.includes(k)));
  const covers = set => { let pool = { ...spare }; const dead = new Set(state.valley.filter(w => !state.alive.has(w))); for (const w of set) dead.add(w);
    const all = starveAll(dead); for (const w of all) if (state.alive.has(w)) for (const [k, v] of Object.entries(letterCount(w))) pool[k] = (pool[k] || 0) + v;
    return [Object.entries(need).every(([k, v]) => (pool[k] || 0) >= v), all.filter(w => state.alive.has(w)).length]; };
  let best = Infinity; const n = cands.length; const tEnd = performance.now() + 350;
  for (let size = 1; size <= 5 && size < best; size++) {
    const idx = []; (function rec(start) { if (performance.now() > tEnd) return; if (idx.length === size) { const [ok, cost] = covers(idx.map(i => cands[i])); if (ok) best = Math.min(best, cost); return; } for (let i = start; i < n; i++) { idx.push(i); rec(i + 1); idx.pop(); } })(0);
  }
  if (performance.now() > tEnd) return Infinity; // ran out of time: claim nothing
  return best;
}
function starveAll(dead) { let ch = true; while (ch) { ch = false; for (const w of state.valley) { if (dead.has(w)) continue; const nd = (NEEDS[w] || []).filter(x => state.valley.includes(x)); if (nd.length && nd.every(x => dead.has(x))) { dead.add(w); ch = true; } } } return [...dead]; }
let reqStartLost = 0, reqFewest = 0;
let choosing = false;
function showRequest(keepStart = false) {
  const r = REQUESTS[reqIndex];
  if (!keepStart) { reqStartLost = state.lost.length; reqStartMove = moves.length; }
  const el = $('#req');
  if (r.alt) { // two asks, one order: the player chooses which to make
    choosing = true; slots = []; $('#slots').innerHTML = ''; $('#toast').classList.remove('show');
    $('#req-count').textContent = 'Request ' + (reqIndex + 1) + ' of ' + REQUESTS.length;
    $('#req-who').textContent = 'Two asks at once. Make one; the other goes without.';
    const box = $('#choice'); box.innerHTML = ''; box.style.display = '';
    [r, r.alt].forEach((o, i) => { const b = document.createElement('button'); b.className = 'pick'; b.id = 'choice-' + i; b.innerHTML = o.who + ' ' + o.want.replace(o.word, '<b>' + o.word + '</b>'); b.addEventListener('click', () => choose(i)); box.appendChild(b); });
    $('#req-note').textContent = 'Choose before you take a letter. What each one costs depends on what you have left.';
    const next = REQUESTS.slice(reqIndex + 1).map(x => x.alt ? x.word + ' or ' + x.alt.word : x.word);
    $('#req-next').textContent = next.length ? 'Then: ' + next.join(', ') : 'Last one.';
    $('#undo').style.display = reqIndex > 0 ? '' : 'none';
    el.classList.remove('done'); el.classList.add('show'); updateLost();
    return;
  }
  choosing = false; $('#choice').style.display = 'none';
  reqFewest = fewestNow(r.word);
  slots = r.word.split('').map(ch => ({ ch, filled: null }));
  $('#req-count').textContent = 'Request ' + (reqIndex + 1) + ' of ' + REQUESTS.length;
  $('#req-who').innerHTML = r.who + ' ' + r.want.replace(r.word, '<b>' + r.word + '</b>');
  const box = $('#slots'); box.innerHTML = '';
  for (const s of slots) { const d = document.createElement('div'); d.className = 'slot'; d.dataset.ch = s.ch; d.textContent = ''; box.appendChild(d); s.el = d; }
  $('#toast').classList.remove('show');
  const lvh = PUZZLE >= 0 && reqIndex === 0 ? LEVELS[PUZZLE].hint + ' ' : '';
  $('#req-count').textContent = PUZZLE >= 0 ? (PHONE ? (PUZZLE + 1) + '/' + LEVELS.length + ' ' + LEVELS[PUZZLE].name + (REQUESTS.length > 1 ? ' · order ' + (reqIndex + 1) + '/' + REQUESTS.length : '') : 'Small valley ' + (PUZZLE + 1) + ' of ' + LEVELS.length + ': ' + LEVELS[PUZZLE].name + (REQUESTS.length > 1 ? ' · order ' + (reqIndex + 1) + ' of ' + REQUESTS.length : '')) : $('#req-count').textContent;
  const parLine = PUZZLE >= 0 && reqIndex === 0 ? 'Fewest possible here: ' + LEVELS[PUZZLE].par + ' words. ' : '';
  $('#req-note').textContent = (PUZZLE < 0 && reqIndex === 0 ? 'Who needs whom here is a simplified version of real ecology. ' : '') + lvh + parLine + (r.passed ? 'No ' + r.passed.word + ': ' + r.passed.who.replace(/^The/, 'the') + (/s$/.test(r.passed.who) ? ' go' : ' goes') + ' without. ' : '') + (r.note ? r.note + ' ' : '') + (reqFewest === 0 ? 'The letters are lying loose. This one is free.' : '');
  const next = REQUESTS.slice(reqIndex + 1).map(x => x.alt ? x.word + ' or ' + x.alt.word : x.word);
  $('#req-next').textContent = next.length ? 'Then: ' + next.join(', ') : 'Last one.';
  $('#undo').style.display = reqIndex > 0 || moves.length > reqStartMove ? '' : 'none';

  el.classList.remove('done'); el.classList.add('show');
  updateLost();
  autoFill(); checkDone(1400);
}
function needIndex(ch) { return slots.findIndex(s => s.ch === ch && !s.filled); }
function updateLost() {
  const n = state.lost.length;
  $('#lost-n').textContent = n === 0 ? 'Nothing lost yet' : n === 1 ? '1 word lost' : n + ' words lost';
  // a benchmark, not advice: what the best path we found had lost after the same number of orders
  const cum = PUZZLE >= 0 ? null : HARD ? BEST_CUM_HARD : BEST_CUM; const done = reqIndex + (slots.length && slots.every(s => s.filled) ? 1 : 0);
  $('#lost-best').textContent = cum && done > 0 ? 'Best path found: ' + cum[Math.min(done, cum.length) - 1] + ' after ' + done + (done === 1 ? ' order' : ' orders') : '';
  const ls = state.lost; $('#lost-list').innerHTML = ls.map(l => '<span style="--c:' + wordObjs[l.word].def.col + '">' + l.word + '</span>').join('');
}
// how a word dies when what it needs is gone: not every loss is hunger
const LOSS = { ADDER: 'loses its home', LARK: 'loses its home', WREN: 'loses its cover', MISTLETOE: 'loses its host', CATKIN: 'goes with its tree', NECTAR: 'goes with its flowers' };
const lossOf = w => LOSS[w] || 'starves';
const lossPast = w => ({ ADDER: 'lost its home', LARK: 'lost its home', WREN: 'lost its cover', MISTLETOE: 'lost its host', CATKIN: 'went with its tree', NECTAR: 'went with its flowers' })[w] || 'starved';
// dependency threads: on hover, a line from the word you would take to every word that would die with it
const threadMat = new THREE.MeshBasicMaterial({ color: '#c0392b', transparent: true, opacity: 0.8, depthTest: false });
const threads = new THREE.Group(); threads.renderOrder = 999; scene.add(threads); let threadKey = '';
function drawThreads(from, die) {
  const key = from ? from + ':' + die.join(',') : ''; if (key === threadKey) return; threadKey = key;
  for (const c of threads.children) c.geometry.dispose(); threads.clear();
  if (!from) return;
  const a = new THREE.Vector3(), b = new THREE.Vector3(); wordObjs[from].row.getWorldPosition(a); a.y += 0.55;
  for (const w of die) { if (w === from) continue; wordObjs[w].row.getWorldPosition(b); b.y += 0.55;
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += 0.6 + a.distanceTo(b) * 0.18;
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone()), 24, 0.06, 5, false), threadMat); tube.renderOrder = 999; threads.add(tube);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), threadMat); dot.position.copy(b); dot.renderOrder = 999; threads.add(dot); }
}
function preview(t) {
  // tint tiles that would die
  for (const x of tiles) x.tint = 0;
  if (!t || t.state !== 'alive' || !state || state.ending) { drawThreads(null, []); return []; }
  const die = wouldDie(state, t.word); drawThreads(t.word, die);
  for (const w of die) for (const x of wordObjs[w].tiles) if (x.state === 'alive') x.tint = 1;
  return die;
}
function tipFor(t) {
  if (!t) return '';
  const need = needIndex(t.letter) >= 0;
  if (t.state === 'spare') return need ? '<b>' + t.letter + '</b> lies loose from ' + t.word + '. Free to take.' : 'A loose <b>' + t.letter + '</b>. The town does not need it now.';
  if (!need) return '<b>' + t.word + '</b>' + whyLine(t.word) + '<div class="muted">The town needs no ' + t.letter + ' now.</div>';
  const die = wouldDie(state, t.word);
  let s = 'Take the <b>' + t.letter + '</b> from <b>' + t.word + '</b>?';
  s += '<div class="cost">' + [t.word + ' dies', ...die.filter(w => w !== t.word).map(w => w + ' ' + lossOf(w))].join(' · ') + '</div>';
  // look ahead: which loose letters this would leave that the next orders need
  const later = PUZZLE >= 0 ? REQUESTS.slice(reqIndex + 1).map(r => r.word).join('') : '';
  if (later) {
    const pool = {}; for (const w of die) for (const ch of w) pool[ch] = (pool[ch] || 0) + 1; pool[t.letter]--;
    const need = {}; for (const ch of later) need[ch] = (need[ch] || 0) + 1;
    for (const [k, v] of Object.entries(state.spare)) if (need[k]) need[k] = Math.max(0, need[k] - v);
    const helps = Object.keys(pool).filter(k => pool[k] > 0 && need[k] > 0).sort();
    s += '<div class="muted">' + (helps.length ? 'Leaves loose letters later orders need: ' + helps.join(' ') : 'Leaves no letters later orders need.') + '</div>';
  }
  return s;
}
function whyLine(w) { const n = NEEDS[w]; if (!n) return ''; return '<div class="muted">' + (NEEDS_WHY[w] || '') + '</div>'; }

const moves = []; let reqStartMove = 0; let replaying = false;
function takeTile(t, auto = false) {
  if (!replaying && !auto && (busy || !state || state.ending)) return;
  if (choosing) { if (!auto && !replaying) toast('Choose one of the two orders first.'); return; }
  if (t.state === 'used') return;
  const si = needIndex(t.letter);
  if (si < 0) { t.shake = 1; A.nope(); toast('The town needs no ' + t.letter + ' right now.'); return; }
  const wasAlive = t.state === 'alive';
  const res = take(state, t.word, t.letter, reqIndex);
  if (!res.ok) return;
  if (!auto) moves.push(t.idx);
  if (!replaying && !auto) A.pluck();
  // the tile flies to the slot
  t.state = 'used';
  if (replaying) { t.mesh.visible = false; slots[si].el.textContent = t.letter; slots[si].el.classList.add('full'); slots[si].el.style.setProperty('--c', wordObjs[t.word].def.col); }
  else flyToSlot(t, slots[si]);
  slots[si].filled = t;
  if (wasAlive) {
    for (const w of res.died) {
      const wo = wordObjs[w]; wo.creature.kill();
      for (const x of wo.tiles) if (x.state === 'alive') { x.state = 'spare'; }
      lostLog.push({ word: w, request: reqIndex, by: t.word, letter: t.letter, starved: w !== t.word });
    }
    if (!replaying) A.loss(res.died.length); refreshShadows(3);
    const starved = res.died.filter(w => w !== t.word);
    const note = res.died.map(w => FIELD[w]).find(Boolean);
    if (!replaying) toast((res.died.length === 1 ? t.word + ' is gone.' : t.word + ' is gone. ' + starved.map(w => w + ' ' + lossOf(w)).join(', ') + '.') + (note ? ' ' + note : ''), note ? 5200 : 2200);
    updateLost();
  }
  $('#undo').style.display = '';
  if (!auto) autoFill();
  if (!auto) checkDone(900);
}
function choose(i) {
  if (!choosing || (!replaying && busy)) return;
  const r = REQUESTS[reqIndex]; const pick = i ? r.alt : r; const other = i ? r : r.alt;
  REQUESTS[reqIndex] = { ...pick, alt: undefined, passed: other };
  moves.push(-1 - i); choosing = false; if (!replaying) A.pluck();
  showRequest(true);
}
function checkDone(ms) { if (choosing || !slots.length) return;
  // a dead end: a letter the order still needs is nowhere in the valley (loose or living)
  const gone = slots.filter(s => !s.filled).map(s => s.ch).find(ch => !tiles.some(x => x.letter === ch && x.state !== 'used' && x.mesh.visible && x.mesh.parent.visible));
  if (gone && !replaying) { const r = REQUESTS[reqIndex]; refused.push(r.word); toast('There is no ' + gone + ' left in the valley. ' + r.who + ' goes without.', 4200); busy = true;
    later(4200, () => { busy = false; reqIndex++; if (reqIndex < REQUESTS.length) showRequest(); else if (PUZZLE >= 0) puzzleEnd(); else beginEnding(); }); return; }
  if (slots.every(s => s.filled)) { if (replaying) { if (PUZZLE < 0) growTown(reqIndex); reqIndex++; if (reqIndex < REQUESTS.length) showRequest(); } else { busy = true; later(ms, requestDone); } } }
// loose letters are free and all alike, so they fly into the order by themselves (no choice is lost)
function autoFill() {
  for (const s of slots) { if (s.filled) continue; const x = tiles.find(x => x.state === 'spare' && x.letter === s.ch && x.mesh.visible && x.mesh.parent.visible); if (x) takeTile(x, true); }
}
// Undo this request: reload and replay every move made before it (the game has no randomness)
function keepQ() { return ['debug', 'still', 'lowq'].filter(k => Q.has(k)).map(k => '&' + k + '=1').join(''); }
function modeParams() { return PUZZLE >= 0 ? 'small=' + (PUZZLE + 1) : HARD ? 'mode=hard' : 'mode=valley'; }
const refused = [];
function refuseRequest() {
  if (busy || state.ending || moves.length > reqStartMove) return;
  const r = REQUESTS[reqIndex]; refused.push(r.word);
  toast('You said no. ' + (REFUSE[r.word] || 'The town goes without.'), 4200); A.nope();
  busy = true; later(2200, () => { busy = false; reqIndex++; if (reqIndex < REQUESTS.length) showRequest(); else if (PUZZLE >= 0) puzzleEnd(); else beginEnding(); });
}
function undoRequest() { if (busy || state.ending) return; location.href = location.pathname + '?' + modeParams() + '&moves=' + moves.slice(0, reqStartMove).join('.') + keepQ(); }
const flying = [];
function flyToSlot(t, slot) {
  const start = new THREE.Vector3(); t.mesh.getWorldPosition(start);
  const r = slot.el.getBoundingClientRect();
  t.flying = true; flying.push({ t, slot, start, t0: T, sx: r.left + r.width / 2, sy: r.top + r.height / 2 });
}
function requestDone() {
  const r = REQUESTS[reqIndex];
  $('#req').classList.add('done'); A.done(); if (PUZZLE < 0) growTown(reqIndex); updateLost();
  const cost = state.lost.length - reqStartLost;
  toast(r.done + ' It cost ' + (cost === 1 ? '1 word' : cost + ' words') + (reqFewest === Infinity ? '.' : cost > reqFewest ? '. It could have cost ' + reqFewest + '.' : '.') + (state.lost.slice(reqStartLost).some(l => l.word === 'KINGFISHER') ? ' One of them was the kingfisher.' : ''), 3600);
  if (!replaying) try { history.replaceState(null, '', location.pathname + '?' + modeParams() + '&moves=' + moves.join('.') + keepQ()); } catch (e) {}
  busy = true;
  later(3600, () => { busy = false; reqIndex++; if (reqIndex < REQUESTS.length) showRequest(); else if (PUZZLE >= 0) puzzleEnd(); else beginEnding(); });
}

// ---------- small valleys ----------
function puzzleEnd() {
  const lv = LEVELS[PUZZLE]; const lost = state.lost.length; const key = 'wiak-p' + PUZZLE;
  let best = null; try { best = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
  if (best === null || lost < best) { try { localStorage.setItem(key, JSON.stringify(lost)); } catch (e) {} best = lost; }
  $('#req').classList.remove('show'); clearTimeout(toastT); $('#toast').classList.remove('show'); setHover(null);
  $('#p-head').textContent = lost <= lv.par ? 'The fewest possible.' : 'You lost ' + lost + '.';
  $('#p-sub').textContent = lv.name + ': you lost ' + lost + (lost === 1 ? ' word' : ' words') + '. The fewest any way of playing can lose here is ' + lv.par + '. Always taking the word with the most letters you need loses ' + lv.greedy + '.' + (best < lost ? ' Your best: ' + best + '.' : '');
  $('#p-next').textContent = PUZZLE + 1 < LEVELS.length ? 'Next small valley' : 'Now the whole valley';
  $('#puzzle-end').classList.add('show');
}
$('#p-retry').addEventListener('click', () => { location.href = location.pathname + '?small=' + (PUZZLE + 1) + keepQ(); });
$('#p-next').addEventListener('click', () => { location.href = location.pathname + (PUZZLE + 1 < LEVELS.length ? '?small=' + (PUZZLE + 2) : '?mode=valley') + keepQ(); });
function startPuzzles(lvl = 0) { PUZZLE = typeof lvl === 'number' ? lvl : 0; $('#title').classList.remove('show'); $('#end').classList.remove('show'); $('#hud').classList.add('show'); A.audioOn(); startGame(); A.startMusic(WORDS.map(d => d.w), w => !!(state && state.alive.has(w))); }
$('#puzzles').addEventListener('click', () => { PUZZLE = -1; startWhole(); });
$('#end-puzzles').addEventListener('click', () => { location.href = location.pathname + '?small=1' + keepQ(); });
function bootFromUrl() {
  const mv = (Q.get('moves') || '').split('.').filter(Boolean).map(Number);
  if (Q.has('small')) { startPuzzles(Math.max(0, (+Q.get('small') || 1) - 1)); }
  else if (Q.get('mode') === 'hard') $('#hard').click();
  else if (Q.get('mode') === 'valley') startWhole();
  else return;
  if (mv.length) { replaying = true; for (const i of mv) { if (i < 0) { choose(-1 - i); continue; } const t = tiles[i]; if (t && t.state !== 'used' && needIndex(t.letter) >= 0) takeTile(t); } replaying = false; updateLost(); }
}
setTimeout(bootFromUrl, 50);

// ---------- ending ----------
function beginEnding() {
  state.ending = true; clearTimeout(toastT); $('#toast').classList.remove('show'); $('#req').classList.remove('show'); $('#undo').style.display = 'none'; $('#hint').style.display = 'none'; $('#hud').classList.add('fade'); setHover(null);
  const kf = wordObjs.KINGFISHER; const alive = state.alive.has('KINGFISHER');
  $('#req').style.display = 'none';
  CAM.wantTarget.set(-2, 0, -1); CAM.wantDist = endDist = 40; CAM.wantPitch = 0.62; CAM.wantYaw = 0.35;
  for (const w of Object.values(wordObjs)) w.row.visible = false;
  later(1600, () => { $('#ask-q').textContent = 'What is a kingfisher?'; $('#ask-sub').textContent = 'A child at the school wants to know. Show them one: ' + (matchMedia('(hover: none)').matches ? 'tap' : 'click') + ' it in the valley.'; $('#ask').classList.add('show'); seeking = true; seekStart = T; });
  ending = { kf, alive };
}
let seeking = false, seekStart = 0, ending = null, answered = false;
function answer(found) {
  if (answered || !ending) return; answered = true; seeking = false; $('#ask').classList.remove('show');
  const { kf, alive } = ending; const kx = kf.def.x, kz = kf.def.z;
  CAM.wantTarget.set(kx + 0.5, heightAt(kx, kz) + 1.55, kz); CAM.wantDist = endDist = 4.2; CAM.wantPitch = 0.18; CAM.wantYaw = 0.35;
  if (alive) { A.ending(true); later(1800, () => { kf.creature.dive = 1; A.birdCall('kingfisher', 0, 0.14); }); } else A.ending(false);
  later(3200, () => {
    const kfLoss = lostLog.find(l => l.word === 'KINGFISHER');
    $('#ask-q').textContent = alive ? 'That is a kingfisher.' : 'There was one here.';
    $('#ask-sub').textContent = alive ? 'It is still here.' : (kfLoss.starved ? 'It ' + lossPast('KINGFISHER') + ' when ' + kfLoss.by + ' died for the ' + REQUESTS[kfLoss.request].word + '.' : 'You took its ' + kfLoss.letter + ' for the ' + REQUESTS[kfLoss.request].word + '.');
    $('#ask').classList.add('show');
  });
  // the good path still costs something: the child asks about one more word you spent
  const SECOND = ['BLUEBELL', 'HERON', 'OTTER', 'LARK', 'ADDER', 'WREN', 'CYGNET', 'NEWT', 'COWSLIP', 'VIOLET', 'HEATHER', 'DANDELION', 'BUTTERCUP', 'CLOVER', 'FERN', 'MINNOW', 'BLACKBERRY'];
  const MASS = ['HEATHER', 'CLOVER', 'IVY', 'PASTURE', 'MISTLETOE', 'NECTAR', 'FERN'];
  const second = alive ? SECOND.map(w => lostLog.find(l => l.word === w)).find(Boolean) : null;
  let endAt = 9200;
  if (second) {
    endAt = 16800; const so = wordObjs[second.word]; const sx = so.def.x, sz = so.def.z; const lc = second.word.toLowerCase();
    later(7000, () => { $('#ask').classList.remove('show'); CAM.wantTarget.set(sx, heightAt(sx, sz) + 0.5, sz); CAM.wantDist = endDist = 9; CAM.wantPitch = 0.75; CAM.wantYaw = 0.2; });
    later(7600, () => { $('#ask-q').textContent = 'And what is ' + (MASS.includes(second.word) ? '' : /^[AEIOU]/.test(second.word) ? 'an ' : 'a ') + lc + '?'; $('#ask-sub').textContent = ''; $('#ask').classList.add('show'); });
    later(10600, () => { $('#ask-q').textContent = 'There was one here.'; $('#ask-sub').textContent = second.starved ? 'It ' + lossPast(second.word) + ' when ' + second.by + ' died for the ' + REQUESTS[second.request].word + '.' : 'You took its ' + second.letter + ' for the ' + REQUESTS[second.request].word + '.'; });
  }
  later(endAt, () => { $('#ask').classList.remove('show'); $('#ask').style.display = 'none'; showEnd(alive); CAM.wantTarget.copy(HOME); CAM.wantDist = endDist = (PHONE ? 46 : 57 * Math.max(1, 1.62 / camera.aspect)); CAM.wantPitch = 1.1; CAM.wantYaw = 0; for (const w of Object.values(wordObjs)) w.row.visible = true; });
}

// timers that also advance in the test harness's stepped clock
const timers = [];
function later(ms, fn) { timers.push({ at: T + ms / 1000, fn }); }
function showEnd(alive) {
  const lost = state.lost.map(l => l.word);
  let best = null; try { best = JSON.parse(localStorage.getItem('wiak-best' + (HARD ? '-hard' : '')) || 'null'); } catch (e) {}
  const mine = { lost: lost.length, kf: alive };
  if (!best || mine.lost < best.lost || (mine.lost === best.lost && mine.kf && !best.kf)) { try { localStorage.setItem('wiak-best' + (HARD ? '-hard' : ''), JSON.stringify(mine)); } catch (e) {} best = null; } const kept = WORDS.map(d => d.w).filter(w => !lost.includes(w));
  const kfLoss = lostLog.find(l => l.word === 'KINGFISHER');
  const head = alive ? 'You kept the kingfisher.' : 'The kingfisher is gone.';
  const made = REQUESTS.length - refused.length;
  const sub = 'You lost ' + lost.length + ' of ' + WORDS.length + ' words to make ' + made + ' of the town\'s ' + REQUESTS.length + ' orders' + (refused.length ? ' (you said no to ' + refused.join(', ') + ')' : '') + '.';
  $('#end-head').textContent = head; $('#end-sub').textContent = sub + ' The best path we have found that makes them all loses ' + PAR + (alive ? '.' : ' and keeps the kingfisher.');
  $('#again').textContent = lost.length > PAR || !alive ? 'Try again: lose fewer' : 'Play again';
  if (best) $('#end-sub').textContent += ' Your best: ' + best.lost + (best.kf ? ', kingfisher kept.' : '.');
  $('#end-words').innerHTML = WORDS.map(d => '<span class="' + (lost.includes(d.w) ? 'gone' : 'kept') + '" style="--c:' + d.col + '">' + d.w.toLowerCase() + '</span>').join(' ');
  $('#end').classList.add('show');
}

// ---------- toast ----------
let toastT = 0;
function toast(msg, ms = 2200) { if (state && state.ending) return; const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms); }

// ---------- input ----------
const ray = new THREE.Raycaster(); const mouse = new THREE.Vector2(); let hover = null; let touchSel = null;
function pick(cx, cy) {
  mouse.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera);
  const hits = ray.intersectObject(inst, false); for (const h of hits) { const t = tiles[h.instanceId]; if (t && t.state !== 'used') return t; } return null;
}
let lastXY = [0, 0], tipKey = '';
function setHover(t, cx, cy) {
  hover = t; preview(t); lastXY = [cx, cy]; tipKey = reqIndex + ':' + (state ? state.lost.length : 0) + ':' + slots.filter(s => s.filled).length;
  const tip = $('#tip');
  if (!t || !state || state.ending) { tip.classList.remove('show'); canvas.style.cursor = 'default'; return; }
  tip.innerHTML = tipFor(t); tip.classList.add('show');
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, cx - w / 2)) + 'px';
  // below the cursor when there is room, so the threads to the words that would die (drawn above) stay visible
  tip.style.top = (cy + h + 34 < window.innerHeight - 40 ? cy + 26 : Math.max(8, cy - h - 22)) + 'px';
  canvas.style.cursor = 'pointer';
}
let drag = null;
canvas.addEventListener('pointermove', e => {
  { const rq = $('#req'); const rr = rq.getBoundingClientRect(); const over = e.clientX > rr.left - 8 && e.clientX < rr.right + 8 && e.clientY < rr.bottom + 8; rq.classList.toggle('peek', !choosing && e.pointerType === 'mouse' && over);
    if (choosing && over && rq.classList.contains('show')) { setHover(null); return; } }
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 8) drag.moved = true; setHover(null);
    if (PHONE || drag.pan) { const s = CAM.dist / 900; CAM.wantTarget.x = Math.max(-13, Math.min(13, drag.tx - dx * s)); CAM.wantTarget.z = Math.max(-8, Math.min(7, drag.tz - dy * s * 1.4)); }
    else CAM.wantYaw = Math.max(-0.45, Math.min(0.45, drag.yaw - dx * 0.004));
    return;
  }
  if (e.pointerType === 'touch') return;
  setHover(pick(e.clientX, e.clientY), e.clientX, e.clientY);
});
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: CAM.wantYaw, tx: CAM.wantTarget.x, tz: CAM.wantTarget.z, pan: e.button === 2 || e.shiftKey, moved: false, t: performance.now() }; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('pointerup', e => {
  const d = drag; drag = null; if (!d || d.moved) return;
  if (state && state.ending && seeking) {
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(Object.values(wordObjs).map(w => w.creature.group), true)[0];
    if (hit) { let o = hit.object; while (o && !Object.values(wordObjs).some(w => w.creature.group === o)) o = o.parent; const w = Object.values(wordObjs).find(w => w.creature.group === o);
      if (w && w.def.w === 'KINGFISHER' && ending.alive) answer(true);
      else if (w && w.def.w === 'KINGFISHER') answer(false);
      else if (w) { $('#ask-sub').textContent = 'That is ' + (w.creature.dead ? 'where ' : 'a ') + w.def.w.toLowerCase() + (w.creature.dead ? ' was.' : '. Not a kingfisher.'); } }
    return;
  }
  if (!state || state.ending) return;
  const t = pick(e.clientX, e.clientY);
  if (e.pointerType === 'touch') {
    if (t && touchSel === t) { takeTile(t); touchSel = null; setHover(null); }
    else { touchSel = t; setHover(t, e.clientX, e.clientY); }
    return;
  }
  const tt = t || hover;
  if (tt) { takeTile(tt); setHover(pick(e.clientX, e.clientY), e.clientX, e.clientY); }
});
canvas.addEventListener('wheel', e => { e.preventDefault(); const base = PHONE ? 46 : 57 * Math.max(1, 1.62 / camera.aspect); CAM.wantDist = Math.max(base * 0.45, Math.min(base * 1.15, CAM.wantDist * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: false });
window.addEventListener('resize', resize);

// ---------- loop ----------
let last = performance.now(), T = 0, nextBird = 3; let stillFrame = null;
if (Q.has('still')) window.__step = (n = 1, dtMs = 100) => { window.__noRender = true; for (let i = 0; i < n; i++) { if (i === n - 1) window.__noRender = false; last -= dtMs; stillFrame && stillFrame(performance.now()); } window.__noRender = false; };
const BIRDS = { KINGFISHER: 'kingfisher', LARK: 'lark', WREN: 'wren', MAGPIE: 'magpie' };
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
  placeCamera(dt); faceRows();
  for (const w of Object.values(wordObjs)) { w.creature.update(T, dt); if (w.creature.dead) w.band.material.color.lerp(GREYC, Math.min(1, dt * 2)); }
  for (const t of tiles) {
    if (t.state === 'used') continue;
    const target = (hover === t ? 1 : 0); t.lift += (target - t.lift) * Math.min(1, dt * 12);
    if (t.shake > 0) t.shake = Math.max(0, t.shake - dt * 3);
    t.mesh.position.set(t.base.x + Math.sin(T * 50) * 0.05 * t.shake, t.base.y + t.lift * 0.12, t.base.z + t.lift * 0.1); t.mesh.scale.setScalar(1 + t.lift * 0.3);
    const spare = t.state === 'spare';
    const needed = state && !state.ending && needIndex(t.letter) >= 0;
    const col = spare ? (needed ? '#f3e3a6' : '#a8a296') : (t.tint ? '#ffb3a8' : needed ? '#fff8e4' : (state && !state.ending ? '#c9c2b3' : '#eae6dc'));
    t.col.set(col);
    t.mesh.rotation.z = spare ? (t.i % 2 ? 0.08 : -0.06) : 0;
  }
  // flying tiles (they keep their instance while in the air)
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i]; const u = Math.min(1, (T - f.t0) / 0.65); const e = u * u * (3 - 2 * u);
    // screen-space target -> a point 6 units in front of the camera
    const ndc = new THREE.Vector3((f.sx / window.innerWidth) * 2 - 1, -(f.sy / window.innerHeight) * 2 + 1, 0.5).unproject(camera);
    const dir = ndc.sub(camera.position).normalize(); const end = camera.position.clone().add(dir.multiplyScalar(6));
    const p = f.start.clone().lerp(end, e); p.y += Math.sin(u * Math.PI) * 1.2;
    const parent = f.t.mesh.parent; parent.worldToLocal(p); f.t.mesh.position.copy(p); f.t.mesh.scale.setScalar(1 - e * 0.6);
    f.t.flying = u < 1;
    if (u >= 1) { f.t.mesh.visible = false; f.slot.el.textContent = f.t.letter; f.slot.el.classList.add('full'); f.slot.el.style.setProperty('--c', wordObjs[f.t.word].def.col); flying.splice(i, 1); }
  }
  // living birds call now and then
  if (state && T > nextBird) { const alive = Object.keys(BIRDS).filter(w => state.alive.has(w)); if (alive.length) { const w = alive[Math.floor(Math.random() * alive.length)]; A.birdCall(BIRDS[w], wordObjs[w].def.x / 20, 0.05); } nextBird = T + 2.5 + Math.random() * 4; }
  const r0 = performance.now(); if (!window.__noRender) renderer.render(scene, camera); if (DEBUG && (window.__nf = (window.__nf || 0) + 1) < 6) console.warn('frame ' + window.__nf + ' render ms ' + (performance.now() - r0).toFixed(0) + ' calls ' + renderer.info.render.calls);
  if (DEBUG) window.__info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, ms: dt * 1000 };
  for (let i = growing.length - 1; i >= 0; i--) { const u = Math.min(1, (performance.now() - growing[i].t0) / 900); const e = 1 - Math.pow(1 - u, 3); growing[i].g.scale.setScalar(Math.max(0.01, e)); if (u >= 1) growing.splice(i, 1); }
  syncTiles();
  if (hover && state && !state.ending && tipKey !== reqIndex + ':' + state.lost.length + ':' + slots.filter(s => s.filled).length) setHover(hover.state === 'used' ? null : hover, lastXY[0], lastXY[1]);
  if (shadowFrames > 0) { shadowFrames--; if (shadowFrames % 3 === 0) renderer.shadowMap.needsUpdate = true; }
  if (seeking && !answered && T - seekStart > (ending && ending.alive ? 25 : 9)) { if (!ending.alive) { $('#ask-sub').textContent = 'You look along the river. There isn\'t one.'; } answer(false); }
  for (let i = timers.length - 1; i >= 0; i--) if (T >= timers[i].at) { const f = timers[i].fn; timers.splice(i, 1); f(); }
  if (!(Q.has('still') && T > 0.2)) requestAnimationFrame(frame); else stillFrame = frame;
}
resize(); requestAnimationFrame(frame);

// ---------- screens ----------
$('#hard').addEventListener('click', () => { HARD = true; PUZZLE = -1; REQUESTS = [...REQ6.slice(0, 3), CELEBRITY_REQ, ...REQ6.slice(3)].map(r => ({ ...r, alt: undefined })); PAR = PAR_HARD; startWhole(); });
function startWhole() { A.audioOn(); $('#title').classList.remove('show'); $('#hud').classList.add('show'); startGame(); A.startMusic(WORDS.map(d => d.w), w => !!(state && state.alive.has(w))); }
$('#begin').addEventListener('click', () => { if (!Q.get('mode')) { startPuzzles(0); return; } A.audioOn(); $('#title').classList.remove('show'); $('#hud').classList.add('show'); startGame(); A.startMusic(WORDS.map(d => d.w), w => !!(state && state.alive.has(w))); });
$('#again').addEventListener('click', () => { location.href = location.pathname + '?' + modeParams() + keepQ(); });
$('#undo').addEventListener('click', undoRequest);

$('#mute').addEventListener('click', e => { const m = e.currentTarget.classList.toggle('off'); A.setMuted(m); });
$('#src-list').innerHTML = SOURCES.map(s => '<li><a href="' + s.url + '" target="_blank" rel="noopener">' + s.text + '</a>: ' + WORDS.filter(d => d.src === s.id).map(d => d.w.toLowerCase()).join(', ') + '</li>').join('');
document.documentElement.classList.add('ready');
try { const b = JSON.parse(localStorage.getItem('wiak-best' + (HARD ? '-hard' : '')) || 'null'); if (b) document.querySelector('#title .fine').textContent += ' Your best so far: ' + b.lost + ' words lost' + (b.kf ? ', kingfisher kept.' : '.'); } catch (e) {}
if (matchMedia('(pointer: coarse)').matches) $('#hint').textContent = 'Tap a letter to see its cost. Tap it again to take it. Drag to look around.';

if (DEBUG) {
  window.__perf = (n = 30) => { const gl = renderer.getContext(); gl.finish(); const ts = []; const t0 = performance.now(); for (let i = 0; i < n; i++) { const a = performance.now(); renderer.render(scene, camera); gl.finish(); ts.push(Math.round(performance.now() - a)); } return { ts: ts.join(','), err: gl.getError(), progs: renderer.info.programs.length, msPerFrame: (performance.now() - t0) / n, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, w: renderer.domElement.width, h: renderer.domElement.height }; };
  window.__game = {
    cam: CAM, scene, THREE, camera,
    screenOf(word, i) { const t = wordObjs[word].tiles[i]; const v = new THREE.Vector3(); t.mesh.getWorldPosition(v); v.project(camera); return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight }; },
    pickAt(x, y) { const t = pick(x, y); return t ? t.word + ':' + t.i : null; },
    tilesInfo() { return tiles.map(t => ({ word: t.word, i: t.i, letter: t.letter, state: t.state })); },
    needed() { return slots.filter(s => !s.filled).map(s => s.ch); },
    look(word, dist = 4, pitch = 0.35, yaw = 0) { const g = wordObjs[word].creature.group; for (const w of Object.values(wordObjs)) w.row.visible = false; const bx = new THREE.Box3().setFromObject(g); const c = bx.getCenter(new THREE.Vector3()); CAM.wantTarget.copy(c); CAM.target.copy(CAM.wantTarget); CAM.wantDist = CAM.dist = dist; CAM.wantPitch = CAM.pitch = pitch; CAM.wantYaw = CAM.yaw = yaw; },
    async exportGLB() {
      const { GLTFExporter } = await import('../vendor/GLTFExporter.js');
      const root = new THREE.Group(); root.name = 'valley';
      const keep = [];
      // terrain, water, town, stones: the world root; creatures: their groups; rows: rails and bands
      root.add(world.root.clone(true));
      for (const w of Object.values(wordObjs)) { const c = w.creature.group.clone(true); c.name = 'creature_' + w.def.w + (w.creature.dead ? '_dead' : ''); c.visible = w.creature.group.visible; root.add(c); }
      // tiles as real meshes with the atlas
      tileGroup.updateMatrixWorld(true);
      const atlasMat = new THREE.MeshStandardMaterial({ map: ATL.tex, roughness: 0.85 });
      for (const w of Object.values(wordObjs)) {
        const rg = new THREE.Group(); rg.name = 'word_' + w.def.w;
        rg.matrix.copy(w.row.matrixWorld); rg.matrix.decompose(rg.position, rg.quaternion, rg.scale);
        for (const ch of w.row.children) if (ch.isMesh) { const m = ch.clone(); m.material = ch.material.clone(); rg.add(m); }
        for (const t of w.tiles) {
          if (t.state === 'used') continue;
          const g = tileGeo.clone(); const uv = g.attributes.uv; const c = ATL.cells[t.letter]; const fr = g.attributes.aFront;
          for (let i = 0; i < uv.count; i++) { if (fr.getX(i) > 0.5) uv.setXY(i, c[0] + uv.getX(i) * c[2], c[1] + uv.getY(i) * c[3]); else uv.setXY(i, BL[0] + BL[2] / 2, BL[1] + BL[3] / 2); }
          g.deleteAttribute('aFront');
          const mat = atlasMat.clone(); mat.color.copy(t.col);
          const m = new THREE.Mesh(g, mat); m.name = 'tile_' + t.word + '_' + t.i + '_' + t.letter + '_' + t.state;
          m.position.copy(t.mesh.position); m.rotation.copy(t.mesh.rotation); rg.add(m);
        }
        root.add(rg);
      }
      const ex = new GLTFExporter();
      const buf = await new Promise((res, rej) => ex.parse(root, res, rej, { binary: true }));
      const bytes = new Uint8Array(buf); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      const meta = { words: WORDS.map(d => ({ w: d.w, x: d.x, z: d.z, kind: d.kind, dead: wordObjs[d.w].creature.dead, gy: heightAt(d.x, d.z) })), town: TOWN, water: WATER_Y, sun: sun.position.toArray(), cam: { pos: camera.position.toArray(), fov: camera.fov, target: CAM.target.toArray() } };
      return { b64: btoa(s), meta };
    },
    kill(word) { const t = wordObjs[word].tiles[0]; const r = take(state, word, t.letter, 0); for (const w of r.died) wordObjs[w].creature.kill(); },
    get lost() { return state.lost.map(l => l.word); }, get ending() { return !!(state && state.ending); },
    get state() { return state; }, tiles, wordObjs, takeLetter(word, idx) { const t = wordObjs[word].tiles[idx]; takeTile(t); }, start: () => { $('#begin').click(); }, CAM, get req() { return reqIndex; }, get slots() { return slots; }, ending: () => beginEnding(), showKingfisher: () => answer(true) };
}
