// creatures.js — a small model for every word in the valley, with life and death animations.
import * as THREE from '../vendor/three.module.js';
import { heightAt, WATER_Y, RIVER } from './world.js';

const matCache = new Map();
function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...o }));
  return matCache.get(k);
}
// every creature gets its own materials so it can fade/grey alone
function own(mesh) { mesh.material = mesh.material.clone(); mesh.userData.base = mesh.material.color.clone(); return mesh; }
function rnd(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
function mesh(geo, mat) { const m = own(new THREE.Mesh(geo, mat)); m.castShadow = true; m.receiveShadow = true; return m; }
const DEAD_PLANT = new THREE.Color('#8a7a62');
const GREY = new THREE.Color('#9a9a94');
const DEAD_TINT = new THREE.Color('#8f8478');


const TAU = Math.PI * 2;
// faceted loft along +x through rings [x, y, halfHeight, halfWidth, z]; a ring of size 0 closes to a point
function loftGeo(rings, n = 8, rot = 0.5, caps = true) {
  const P = []; const pt = r => r[2] === 0 && r[3] === 0;
  const R = rings.map(([x, y, hy, hz, z = 0]) => { const o = []; for (let j = 0; j < n; j++) { const a = (j + rot) / n * TAU; o.push([x, y + Math.cos(a) * hy, z + Math.sin(a) * hz]); } return o; });
  const tri = (a, b, c) => P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (let i = 0; i < rings.length - 1; i++) { const A = R[i], B = R[i + 1], pa = pt(rings[i]), pb = pt(rings[i + 1]);
    for (let j = 0; j < n; j++) { const j2 = (j + 1) % n; if (!pb) tri(A[j], A[j2], B[j]); if (!pa) tri(A[j2], B[j2], B[j]); } }
  if (caps) { const f = rings[0], l = rings[rings.length - 1];
    if (!pt(f)) { const c = [f[0], f[1], f[4] || 0]; for (let j = 0; j < n; j++) tri(c, R[0][(j + 1) % n], R[0][j]); }
    if (!pt(l)) { const c = [l[0], l[1], l[4] || 0], B = R[R.length - 1]; for (let j = 0; j < n; j++) tri(c, B[j], B[(j + 1) % n]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
// colour every face of a geometry: fn(centroid, normal, faceIndex) -> colour; returns a flat-shaded mesh
const _pc = new THREE.Color(), _pce = new THREE.Vector3(), _pn = new THREE.Vector3();
function painted(geo, fn, o = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('normal'); g.computeVertexNormals();
  const p = g.attributes.position, nn = g.attributes.normal, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    _pce.set((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3);
    _pn.set(nn.getX(i), nn.getY(i), nn.getZ(i)); _pc.set(fn(_pce, _pn, i / 3));
    for (let k = 0; k < 3; k++) { col[(i + k) * 3] = _pc.r; col[(i + k) * 3 + 1] = _pc.g; col[(i + k) * 3 + 2] = _pc.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return mesh(g, M('#ffffff', { vertexColors: true, ...o }));
}
const solid = c => () => c;
// a tapered rod from a to b (arrays), n sides
const _up = new THREE.Vector3(0, 1, 0);
function rod(a, b, r0, r1, color, n = 5, o = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, n); geo.translate(0, len / 2, 0);
  const m = mesh(geo, M(color, o)); m.position.copy(A); m.quaternion.setFromUnitVectors(_up, d.normalize()); return m;
}
// a faceted gem/blob
function gem(r, color, sx = 1, sy = 1, sz = 1, detail = 0, o = {}) { const m = mesh(new THREE.IcosahedronGeometry(r, detail), M(color, o)); m.scale.set(sx, sy, sz); return m; }
function hsh(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function shade(base, n, up = 0.06, down = 0.07) { const c = new THREE.Color(base); if (n.y > 0.55) c.offsetHSL(-0.005, 0.02, up); else if (n.y < -0.3) c.offsetHSL(0.01, -0.02, -down); return c; }
// a beady eye with a glint
function eye(parent, x, y, z, r, color = '#0d0b0a') { const e = gem(r, color, 1, 1, 1, 1, { roughness: 0.15 }); e.position.set(x, y, z); parent.add(e); const hl = gem(r * 0.32, '#ffffff', 1, 1, 1, 0); hl.position.set(x + r * 0.55, y + r * 0.5, z + Math.sign(z) * r * 0.55); parent.add(hl); }

function stem(h, color = '#4f8a3a') { const g = new THREE.CylinderGeometry(0.012, 0.018, h, 4); g.translate(0, h / 2, 0); return mesh(g, M(color)); }

function flower(kind, R) {
  const g = new THREE.Group(); const heads = []; const n = kind === 'flower-heather' ? 9 : 11;
  const conf = {
    'flower-bluebell': ['#5a62d6', 'bell'], 'flower-buttercup': ['#f2cc10', 'cup'], 'flower-cowslip': ['#efc23a', 'cluster'],
    'flower-dandelion': ['#f0b020', 'disc'], 'flower-heather': ['#b25aa8', 'spike'], 'flower-clover': ['#d87090', 'ball'], 'flower-violet': ['#7a46c0', 'low'],
  }[kind];
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, r = 0.25 + R() * 0.95; const x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 0.7;
    const f = new THREE.Group(); f.position.set(x, 0, z);
    const h = conf[1] === 'low' ? 0.12 : conf[1] === 'spike' ? 0.18 : 0.34 + R() * 0.22;
    if (conf[1] !== 'spike') { const s = stem(h); f.add(s); }
    let head;
    if (conf[1] === 'bell') {
      head = new THREE.Group();
      for (let b = 0; b < 4; b++) { const bell = mesh(new THREE.ConeGeometry(0.05, 0.1, 6, 1, true), M(conf[0], { side: THREE.DoubleSide })); bell.position.set(0.04 + b * 0.025, h - b * 0.06, 0); bell.rotation.z = 0.4; head.add(bell); }
      head.position.y = 0; f.add(head); f.rotation.z = -0.15;
    } else if (conf[1] === 'cup') { head = mesh(new THREE.SphereGeometry(0.07, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), M(conf[0], { side: THREE.DoubleSide, roughness: 0.35 })); head.rotation.x = Math.PI; head.position.y = h + 0.05; f.add(head); }
    else if (conf[1] === 'cluster') { head = new THREE.Group(); for (let b = 0; b < 5; b++) { const c = mesh(new THREE.ConeGeometry(0.035, 0.09, 5), M(conf[0])); const aa = b / 5 * Math.PI * 2; c.position.set(Math.cos(aa) * 0.05, h - 0.02, Math.sin(aa) * 0.05); c.rotation.z = Math.PI * 0.8; head.add(c); } f.add(head); }
    else if (conf[1] === 'disc') { head = mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.04, 10), M(conf[0])); head.position.y = h; f.add(head); }
    else if (conf[1] === 'spike') { head = new THREE.Group(); const bush = mesh(new THREE.IcosahedronGeometry(0.16, 0), M('#5f5a3a')); bush.scale.y = 0.6; bush.position.y = 0.08; head.add(bush); for (let b = 0; b < 7; b++) { const p = mesh(new THREE.SphereGeometry(0.035, 5, 4), M(conf[0])); p.position.set((R() - 0.5) * 0.24, 0.13 + R() * 0.12, (R() - 0.5) * 0.2); head.add(p); } f.add(head); }
    else if (conf[1] === 'ball') { head = mesh(new THREE.IcosahedronGeometry(0.07, 1), M(conf[0])); head.position.y = h; f.add(head); const lf = mesh(new THREE.CircleGeometry(0.06, 6), M('#4f8a3a', { side: THREE.DoubleSide })); lf.rotation.x = -Math.PI / 2; lf.position.y = 0.05; f.add(lf); }
    else if (conf[1] === 'low') { head = new THREE.Group(); for (let p = 0; p < 5; p++) { const pe = mesh(new THREE.SphereGeometry(0.035, 5, 4), M(conf[0])); const aa = p / 5 * Math.PI * 2; pe.position.set(Math.cos(aa) * 0.04, h, Math.sin(aa) * 0.04); pe.scale.set(1, 0.4, 1); head.add(pe); } const lf = mesh(new THREE.CircleGeometry(0.08, 6), M('#3f7a32', { side: THREE.DoubleSide })); lf.rotation.x = -Math.PI / 2.2; lf.position.y = 0.06; head.add(lf); f.add(head); }
    f.userData.phase = R() * 6; heads.push(f); g.add(f);
  }
  return { g, update(t, life) { for (const f of heads) { f.rotation.z = (kind === 'flower-bluebell' ? -0.15 : 0) + Math.sin(t * 1.3 + f.userData.phase) * 0.06 * life + (1 - life) * 0.9; f.scale.setScalar(0.4 + 0.6 * life); } } };
}

function canopy(color, R, opts = {}) {
  // clustered, slightly squashed faceted blobs: one big crown with smaller ones around and below it,
  // each blob in three tones (sunlit top, mid, shaded underside) with a little hue drift between blobs
  const c = new THREE.Group(); const k = opts.blobs || 5; const w = opts.w || 1.2, hh = opts.hh || 0.8, d = opts.d || 0.9, r0 = opts.r || 0.8;
  for (let i = 0; i < k; i++) {
    const big = i === 0; const r = r0 * (big ? 1.12 : 0.72 + R() * 0.32);
    const a = (i / Math.max(1, k - 1)) * TAU + R() * 0.7, rad = big ? 0 : 0.42 * (0.75 + R() * 0.35);
    const base = new THREE.Color(color).offsetHSL((R() - 0.5) * 0.035, (R() - 0.5) * 0.06, (R() - 0.5) * 0.07);
    const top = base.clone().offsetHSL(-0.012, 0.03, 0.075), low = base.clone().offsetHSL(0.015, -0.05, -0.1);
    const geo = new THREE.IcosahedronGeometry(r, 1); geo.rotateY(R() * 3); geo.scale(1, 0.8, 1);
    const b = painted(geo, (cc, n) => n.y > 0.45 ? top : (n.y < -0.25 ? low : base));
    b.position.set(Math.cos(a) * rad * w, big ? hh * 0.12 : (R() - 0.45) * hh * 0.9, Math.sin(a) * rad * d);
    c.add(b);
  }
  return c;
}
function trunk(h, r = 0.12, color = '#6a5038') { const g = new THREE.CylinderGeometry(r * 0.7, r, h, 6); g.translate(0, h / 2, 0); return mesh(g, M(color)); }

function tree(kind, R) {
  const g = new THREE.Group(); let can, extra = new THREE.Group();
  if (kind === 'tree-ash') { g.add(trunk(2.4, 0.13, '#8a8478')); can = canopy('#8fb85a', R, { blobs: 6, r: 0.65, w: 1.6, hh: 0.9 }); can.position.y = 2.6; }
  else if (kind === 'tree-beech') { g.add(trunk(1.9, 0.16, '#9a9488')); can = canopy('#a8823a', R, { blobs: 6, r: 0.85, w: 1.6 }); can.position.y = 2.3; }
  else if (kind === 'tree-sycamore') { g.add(trunk(2.0, 0.15, '#7a6a58')); can = canopy('#4f8f3f', R, { blobs: 6, r: 0.9, w: 1.8 }); can.position.y = 2.4; }
  else if (kind === 'tree-hazel') { for (let i = 0; i < 4; i++) { const t = trunk(1.3, 0.05, '#7a5a3a'); t.rotation.z = (i - 1.5) * 0.18; g.add(t); } can = canopy('#7fa64a', R, { blobs: 4, r: 0.55, w: 1.2, hh: 0.4 }); can.position.y = 1.4; }
  else if (kind === 'tree-oak') { g.add(trunk(1.6, 0.2, '#6a5038')); can = canopy('#5f8a38', R, { blobs: 7, r: 0.85, w: 2.2, hh: 0.6 }); can.position.y = 2.0; for (let i = 0; i < 9; i++) { const a = mesh(new THREE.SphereGeometry(0.06, 6, 5), M('#8a6a2a')); a.scale.y = 1.4; a.position.set((R() - 0.5) * 1.8, 0.06, (R() - 0.2) * 1.0); extra.add(a); const cup = mesh(new THREE.SphereGeometry(0.062, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), M('#6a5a2a')); cup.position.copy(a.position); cup.position.y += 0.05; extra.add(cup); } }
  else if (kind === 'tree-chestnut') { g.add(trunk(1.8, 0.18, '#5a4434')); can = canopy('#3f7a34', R, { blobs: 7, r: 0.85, w: 2.0 }); can.position.y = 2.2; for (let i = 0; i < 6; i++) { const cn = mesh(new THREE.SphereGeometry(0.08, 7, 6), M('#7a2e12', { roughness: 0.25 })); cn.position.set((R() - 0.5) * 1.6, 0.08, (R() - 0.1) * 0.9); extra.add(cn); const husk = mesh(new THREE.IcosahedronGeometry(0.09, 0), M('#7fa04a')); husk.position.copy(cn.position).add(new THREE.Vector3(0.12, 0, 0.05)); extra.add(husk); } }
  else if (kind === 'tree-willow') { g.add(trunk(1.5, 0.2, '#6a5a44')); can = new THREE.Group(); const top = canopy('#a8c46a', R, { blobs: 4, r: 0.6, w: 1.2, hh: 0.3 }); can.add(top); for (let i = 0; i < 26; i++) { const a = R() * Math.PI * 2, r = 0.5 + R() * 0.7; const len = 0.9 + R() * 0.8; const sg = new THREE.ConeGeometry(0.07, len, 3); sg.rotateX(Math.PI); sg.rotateY(R() * 2); const s = mesh(sg, M(i % 3 ? '#a8c46a' : (i % 2 ? '#98b85c' : '#b4cc78'))); s.position.set(Math.cos(a) * r, -len / 2 + 0.2, Math.sin(a) * r * 0.8); can.add(s); } can.position.y = 1.9; }
  if (/ash|beech|sycamore|oak|chestnut/.test(kind)) { const top = can.position.y, bc = '#' + g.children[0].material.color.getHexString(); for (const s of [-1, 1]) g.add(rod([0, top * 0.62, 0], [s * 0.45, top + 0.1, s * 0.15], 0.07, 0.03, bc, 5)); g.add(rod([0, top * 0.7, 0], [0.05, top + 0.35, -0.3], 0.06, 0.025, bc, 5)); }
  g.add(can); g.add(extra);
  can.traverse(o => { if (o.isMesh) o.userData.leaf = true; });
  return { g, update(t, life) { can.rotation.z = Math.sin(t * 0.6 + g.id) * 0.015; can.scale.setScalar(0.55 + 0.45 * life); extra.visible = life > 0.3; } , leafy: can };
}

function birdBody(c1, c2, size = 1, beak = '#2a2a2a', tail = 0.2) {
  const b = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.16 * size, 8, 6), M(c1)); body.scale.set(1.4, 1, 1); b.add(body);
  const belly = mesh(new THREE.SphereGeometry(0.13 * size, 8, 6), M(c2)); belly.position.set(0.02 * size, -0.04 * size, 0); belly.scale.set(1.2, 0.8, 0.95); b.add(belly);
  const head = mesh(new THREE.SphereGeometry(0.1 * size, 8, 6), M(c1)); head.position.set(0.2 * size, 0.09 * size, 0); b.add(head);
  const bk = mesh(new THREE.ConeGeometry(0.025 * size, 0.14 * size, 5), M(beak)); bk.rotation.z = -Math.PI / 2; bk.position.set(0.33 * size, 0.08 * size, 0); b.add(bk);
  const tl = mesh(new THREE.BoxGeometry(tail * size, 0.03 * size, 0.08 * size), M(c1)); tl.position.set(-0.27 * size - tail * size / 3, 0.02 * size, 0); b.add(tl);
  const eye = mesh(new THREE.SphereGeometry(0.018 * size, 5, 4), M('#111')); eye.position.set(0.25 * size, 0.12 * size, 0.07 * size); b.add(eye);
  const eye2 = eye.clone(); eye2.position.z *= -1; b.add(eye2);
  const wL = mesh(new THREE.BoxGeometry(0.22 * size, 0.02 * size, 0.18 * size), M(c1)); wL.position.set(-0.02, 0.06 * size, 0.12 * size); b.add(wL);
  const wR = wL.clone(); wR.position.z *= -1; b.add(wR);
  b.userData.wings = [wL, wR]; return b;
}

// the hero: a proper common kingfisher, cut from facets (big head, dagger bill, cobalt back with an electric cyan stripe,
// orange breast and cheek, white throat and neck patch, stubby tail, tiny red feet)
function kingfisherModel() {
  const k = new THREE.Group(); const pose = new THREE.Group(); pose.rotation.z = 0.3; k.add(pose);
  const blue = '#1a7cc0', cob = '#16589e', cyan = '#52e8f6', turq = '#2fb0da', orange = '#ee6e22', rust = '#c9531c', white = '#f8f2e4', ink = '#16120f';
  const gloss = { roughness: 0.4 };
  const body = loftGeo([[-0.2, 0.03, 0.035, 0.045], [-0.13, 0.0, 0.1, 0.1], [-0.04, -0.015, 0.142, 0.128], [0.05, -0.005, 0.148, 0.132], [0.12, 0.03, 0.122, 0.116], [0.17, 0.075, 0.085, 0.092]], 10);
  pose.add(painted(body, (c, n) => {
    if (n.y > 0.72 && Math.abs(c.z) < 0.05 && c.x < 0.13) return cyan;
    if (c.y < -0.03 + 0.3 * Math.max(0, c.x) && n.y < 0.6) return c.x < -0.13 ? rust : orange;
    return n.y > 0.3 ? blue : cob;
  }, gloss));
  // big head, tipped forward a little against the upright body
  const hd = new THREE.Group(); hd.position.set(0.15, 0.085, 0); hd.rotation.z = -0.36; pose.add(hd);
  const head = loftGeo([[-0.065, 0.0, 0.075, 0.08], [-0.02, 0.03, 0.118, 0.108], [0.05, 0.036, 0.122, 0.106], [0.11, 0.026, 0.086, 0.076], [0.145, 0.018, 0.042, 0.042]], 10);
  hd.add(painted(head, (c, n, f) => {
    const side = Math.abs(n.z) > 0.5;
    if (n.y < -0.45 && c.x > -0.03) return white;
    if (side && c.x < -0.012 && c.x > -0.075 && c.y > -0.035 && c.y < 0.05) return white;
    if (side && c.y > -0.035 && c.y < 0.058 && c.x > -0.012) return orange;
    if (n.y > 0.35) return ((f >> 1) + ((f >> 1) / 10 | 0)) % 2 ? turq : blue;
    return cob;
  }, gloss));
  eye(hd, 0.06, 0.048, 0.098, 0.024); eye(hd, 0.06, 0.048, -0.098, 0.024);
  const bill = painted(loftGeo([[0.13, 0.014, 0.034, 0.028], [0.22, 0.004, 0.021, 0.017], [0.35, -0.014, 0, 0]], 4, 0), (c, n) => n.y < -0.3 && c.x < 0.22 ? '#3a1f18' : ink, { roughness: 0.3 }); hd.add(bill);
  // stubby tail, angled down
  pose.add(painted(loftGeo([[-0.31, -0.065, 0.01, 0.036], [-0.25, -0.03, 0.017, 0.042], [-0.18, 0.0, 0.024, 0.044]], 4), (c, n) => n.y > 0.3 ? '#1b6aa8' : '#114a80'));
  // folded wings hugging the flanks, coverts speckled turquoise, dark tips
  const wing = s => { const g = loftGeo([[-0.27, 0.0, 0, 0], [-0.19, 0.0, 0.045, 0.02], [-0.07, 0.008, 0.072, 0.028], [0.02, 0.005, 0.058, 0.026], [0.07, 0.0, 0, 0]], 6, 0); g.rotateX(-s * 0.42); g.rotateY(-s * 0.14);
    const w = painted(g, (c, n, f) => c.x < -0.18 ? '#0f3664' : (c.x > -0.1 && n.y > -0.1 && f % 3 === 0 ? turq : (n.y > 0.2 ? '#1a6fb4' : cob)), gloss); w.position.set(0.05, 0.03, s * 0.112); pose.add(w); return w; };
  const wL = wing(1), wR = wing(-1);
  // tiny red feet gripping the twig
  for (const z of [0.036, -0.036]) { const leg = rod([0.0, -0.13, z], [0.025, -0.165, z], 0.011, 0.009, '#e2453a', 4); k.add(leg); for (const a of [-0.5, 0, 0.5]) { const toe = rod([0.025, -0.165, z], [0.025 + Math.cos(a) * 0.035, -0.172, z + Math.sin(a) * 0.022], 0.006, 0.004, '#e2453a', 4); k.add(toe); } }
  mergeStatic(k, o => o !== wL && o !== wR, { roughness: 0.45 });
  k.userData.wings = [wL, wR];
  return k;
}
// a small faceted songbird; spec gives colours and proportions
function birdModel(s) {
  const k = new THREE.Group(); const pose = new THREE.Group(); pose.rotation.z = s.tilt || 0.15; k.add(pose);
  const z0 = s.size || 1, back = s.back, head = s.head || s.back, belly = s.belly, wingC = s.wing || s.back;
  const mo = s.gloss ? { roughness: 0.32, metalness: 0.15 } : { roughness: 0.7 };
  const streak = (c, f, base) => s.streak && hsh(c.x, c.y, c.z) < 0.4 ? s.streak : base;
  const front = s.bellyFront ?? 0.2;
  const body = loftGeo([[-0.19, 0.03, 0.04, 0.05], [-0.12, 0.0, 0.11, 0.105], [-0.03, -0.012, 0.15, 0.135], [0.06, 0.0, 0.145, 0.128], [0.13, 0.04, 0.105, 0.1], [0.16, 0.07, 0.07, 0.075]], 9);
  pose.add(painted(body, (c, n, f) => {
    const low = c.y < -0.02 + 0.25 * Math.max(0, c.x) && n.y < 0.55;
    if (low && c.x < front) return s.breastStreak && c.x > -0.02 && f % 3 === 0 ? s.breastStreak : belly;
    if (s.bars && f % 4 < 2 && n.y > 0) return s.bars;
    return streak(c, f, n.y > 0.4 ? back : (s.flank || back));
  }));
  const hd = new THREE.Group(); hd.position.set(0.15, 0.08, 0); hd.rotation.z = -(s.tilt || 0.15) * 0.8; pose.add(hd);
  const hg = loftGeo([[-0.055, 0.0, 0.06, 0.065], [-0.02, 0.022, 0.092, 0.085], [0.04, 0.026, 0.092, 0.082], [0.085, 0.016, 0.06, 0.055], [0.11, 0.01, 0.03, 0.03]], 9);
  hd.add(painted(hg, (c, n, f) => {
    if (s.throat && n.y < -0.4 && c.x > -0.02) return s.throat;
    if (s.brow && Math.abs(n.z) > 0.45 && c.y > 0.04 && c.y < 0.075 && c.x > -0.04) return s.brow;
    if (s.cheek && Math.abs(n.z) > 0.5 && c.y < 0.04 && c.y > -0.02) return s.cheek;
    if (n.y < -0.4 && c.x < front) return belly;
    return streak(c, f, head);
  }));
  eye(hd, 0.05, 0.04, 0.075, 0.019); eye(hd, 0.05, 0.04, -0.075, 0.019);
  const bl = s.bill || 0.1, bw = s.billW || 0.022;
  hd.add(painted(loftGeo([[0.1, 0.01, bw * 1.25, bw * 1.15], [0.1 + bl * 0.5, 0.0, bw * 0.7, bw * 0.6], [0.1 + bl, -0.008, 0, 0]], 4, 0), solid(s.billC || '#2a2420'), { roughness: 0.35 }));
  if (s.crest) { const cr = painted(loftGeo([[-0.09, 0.0, 0, 0], [-0.05, 0.004, 0.018, 0.012], [0.0, 0.0, 0.012, 0.01]], 4, 0), solid(s.crest)); cr.position.set(0.0, 0.1, 0); cr.rotation.z = -0.5; hd.add(cr); }
  // tail
  const tl = s.tail || 0.18, tw = (s.tailW || 0.08) / 2; const tg = new THREE.Group(); tg.position.set(-0.15, 0.03, 0); tg.rotation.z = -(s.cock || 0); pose.add(tg);
  tg.add(painted(loftGeo([[-tl, 0.0, 0.008, s.taper ? tw * 0.45 : tw], [-tl * 0.5, 0.0, 0.014, tw * 0.95], [0.02, 0.0, 0.026, tw * 0.75]], 4), (c, n, f) => s.bars && f % 4 < 2 ? s.bars : (n.y > 0.3 ? (s.tailC || back) : (s.tailU || s.tailC || back)), s.gloss ? { roughness: 0.3, metalness: 0.2 } : {}));
  // wings: folded on a perched bird, spread on a bird in the air
  const wing = sd => { let g;
    if (s.fly) { g = loftGeo([[0, 0, 0.02, 0.09], [0.15, 0, 0.015, 0.1], [0.3, -0.005, 0.01, 0.08], [0.43, -0.01, 0, 0]], 4); g.rotateY(-sd * Math.PI / 2); g.rotateY(-sd * 0.25); }
    else { g = loftGeo([[-0.25, 0.0, 0, 0], [-0.17, 0.0, 0.04, 0.018], [-0.06, 0.006, 0.065, 0.026], [0.02, 0.004, 0.052, 0.024], [0.06, 0.0, 0, 0]], 6, 0); g.rotateX(-sd * 0.42); g.rotateY(-sd * 0.14); }
    const w = painted(g, (c, n, f) => { const tip = s.fly ? Math.abs(c.z) > 0.2 : c.x < -0.16;
      if (tip) return s.tip || '#2a221c'; if (s.patch && (s.fly ? Math.abs(c.z) < 0.1 : c.x > -0.08) && n.y > -0.2) return s.patch; if (s.bars && f % 4 < 2) return s.bars; return streak(c, f, wingC); }, s.gloss ? { roughness: 0.3, metalness: 0.2 } : {});
    w.position.set(s.fly ? -0.02 : 0.04, s.fly ? 0.07 : 0.03, sd * (s.fly ? 0.07 : 0.1)); pose.add(w); return w; };
  const wL = wing(1), wR = wing(-1);
  if (!s.fly) for (const zz of [0.035, -0.035]) { k.add(rod([0.0, -0.12, zz], [0.02, -0.19, zz], 0.008, 0.007, s.legs || '#8a6a4a', 4)); for (const a of [-0.5, 0, 0.5, Math.PI]) k.add(rod([0.02, -0.19, zz], [0.02 + Math.cos(a) * 0.035, -0.195, zz + Math.sin(a) * 0.02], 0.005, 0.004, s.legs || '#8a6a4a', 4)); }
  mergeStatic(k, o => o !== wL && o !== wR, mo);
  k.scale.setScalar(z0); k.userData.wings = [wL, wR]; return k;
}
function animal(kind, R) {
  const g = new THREE.Group(); let upd;
  if (kind === 'bird-kingfisher') {
    // a dead branch stuck in the bank, with a side twig right under the bird's feet
    const perch = new THREE.Group(); perch.userData.stay = true; perch.name = 'perch';
    const bark = '#5e4630', barkL = '#7a5c3e';
    perch.add(rod([-0.62, -0.05, 0.05], [0.66, 0.82, -0.05], 0.05, 0.022, bark, 6));
    perch.add(rod([0.47, 0.69, 0.0], [-0.12, 0.82, 0.0], 0.026, 0.014, barkL, 5));
    perch.add(rod([-0.3, 0.16, 0.02], [-0.45, 0.48, 0.1], 0.02, 0.01, barkL, 4));
    perch.add(rod([0.36, 0.62, -0.02], [0.52, 0.9, -0.1], 0.016, 0.008, bark, 4));
    for (const [x, y, z, r] of [[-0.46, 0.5, 0.11, 0.05], [0.53, 0.92, -0.1, 0.04], [0.62, 0.79, 0.04, 0.035]]) { const lf = gem(r, '#6f9a40', 1.4, 0.45, 1); lf.position.set(x, y, z); lf.rotation.y = x * 3; perch.add(lf); }
    mergeStatic(perch); g.add(perch);
    const b = kingfisherModel(); b.name = 'kfbird'; b.position.set(0.2, 0.95, 0); g.add(b);
    let diveT = -1;
    upd = (t, life, away, ctl) => { if (ctl && ctl.dive) { diveT = t; ctl.dive = 0; } let dive = Math.max(0, Math.sin(t * 0.7) - 0.92) * 12; if (diveT >= 0 && t - diveT < 2.4) { const u = (t - diveT) / 2.4; dive = Math.sin(u * Math.PI) * 1.6; b.position.z = Math.sin(u * Math.PI) * 0.4; } b.position.y = 0.95 - dive * 0.5 + away * 9; b.position.x = 0.2 + away * 3; b.rotation.z = -dive * 0.8; b.userData.wings.forEach((w, i) => w.rotation.x = (dive > 0 || away > 0 ? Math.sin(t * 40) * 0.8 : 0) * (i ? -1 : 1)); };
  } else if (kind === 'bird-wren') {
    const log = new THREE.Group(); log.userData.stay = true;
    const lg = loftGeo([[-0.5, 0, 0.16, 0.17], [-0.48, 0, 0.18, 0.19], [0.0, 0.0, 0.17, 0.18], [0.48, 0, 0.15, 0.16], [0.5, 0, 0.13, 0.14]], 8);
    log.add(painted(lg, (c, n) => Math.abs(n.x) > 0.8 ? (Math.abs(c.y) + Math.abs(c.z) < 0.08 ? '#a8865a' : '#c9a878') : (n.y > 0.5 ? '#6f8a3a' : (hsh(c.x, c.y, c.z) < 0.5 ? '#6a5038' : '#5a4230'))));
    log.add(rod([0.1, 0.12, 0.1], [0.32, 0.3, 0.22], 0.03, 0.012, '#5a4230', 4));
    for (const x of [-0.25, 0.3]) { const mo = gem(0.07, '#7fa040', 1.6, 0.5, 1.1); mo.position.set(x, 0.16, -0.04); log.add(mo); }
    log.position.y = 0.15; mergeStatic(log); g.add(log);
    const b = birdModel({ back: '#8a5a30', belly: '#d8b488', flank: '#7a4e2a', bars: '#4e3018', brow: '#ecd8b0', bill: 0.07, billW: 0.013, tail: 0.12, tailW: 0.07, cock: 1.25, tilt: 0.05, size: 0.62, legs: '#c09a78', bellyFront: 0.25 }); b.position.set(0, 0.42, 0); g.add(b);
    upd = (t, life, away) => { const hop = Math.abs(Math.sin(t * 3.1)) * 0.08; b.position.set(Math.sin(t * 0.5) * 0.3 + away * 5, 0.42 + hop + away * 2.5, 0); b.rotation.y = Math.sin(t * 0.5) > 0 ? 0 : Math.PI; };
  } else if (kind === 'bird-magpie') {
    const post = new THREE.Group(); post.userData.stay = true;
    post.add(painted(loftGeo([[0, 0, 0.065, 0.06], [0.7, 0, 0.06, 0.055], [0.78, 0.0, 0.04, 0.035]], 6), (c, n) => n.x > 0.8 ? '#b89a70' : (hsh(c.x, c.y, c.z) < 0.5 ? '#6a5038' : '#5c4430')));
    post.children[0].rotation.z = Math.PI / 2; post.add(rod([0.03, 0.5, 0.02], [0.2, 0.68, 0.1], 0.015, 0.006, '#5c4430', 4));
    const lich = gem(0.05, '#a8b878', 1.3, 0.5, 1); lich.position.set(-0.05, 0.3, 0.04); post.add(lich);
    mergeStatic(post); g.add(post);
    const b = birdModel({ back: '#14171f', head: '#101218', belly: '#f4f2ec', bellyFront: 0.1, patch: '#f4f2ec', gloss: true, wing: '#1d2c4c', tip: '#e8ecef', tail: 0.52, tailW: 0.075, taper: true, cock: 0.12, tailC: '#173a4a', tailU: '#101218', bill: 0.09, billW: 0.024, billC: '#141414', size: 0.95, legs: '#1a1a1a' }); b.position.set(0, 0.95, 0); g.add(b);
    upd = (t, life, away) => { b.rotation.y = Math.sin(t * 0.4) * 0.8; b.position.set(away * 6, 0.95 + away * 3, 0); b.userData.wings.forEach((w, i) => w.rotation.x = away > 0 ? Math.sin(t * 30) * (i ? -1 : 1) : 0); };
  } else if (kind === 'bird-lark') {
    const b = birdModel({ fly: true, back: '#9a7a52', streak: '#5e4428', belly: '#ecdcba', breastStreak: '#8a6a44', head: '#8e704a', brow: '#e2d0a8', crest: '#6e5234', tip: '#5a4630', bill: 0.07, billW: 0.016, billC: '#8a7a6a', tail: 0.16, tailW: 0.1, tailC: '#7a5c3a', tilt: 0.05, size: 0.75 }); g.add(b);
    upd = (t, life, away) => { b.position.set(Math.sin(t * 0.3) * 0.6 + away * 4, 3.6 + Math.sin(t * 1.7) * 0.25 + away * 4, 0); b.userData.wings.forEach((w, i) => w.rotation.x = Math.sin(t * 22) * 0.9 * (i ? -1 : 1)); };
  } else if (kind === 'bird-heron') {
    const b = new THREE.Group(); const leg = '#b8a468';
    for (const sz of [-0.055, 0.055]) { b.add(rod([0.02, 0.0, sz], [0.0, 0.46, sz], 0.014, 0.015, leg, 5)); b.add(rod([0.0, 0.46, sz], [-0.03, 0.86, sz * 0.8], 0.017, 0.024, leg, 5)); for (const a of [-0.6, 0, 0.6, Math.PI]) b.add(rod([0.02, 0.01, sz], [0.02 + Math.cos(a) * 0.12, 0.0, sz + Math.sin(a) * 0.07], 0.008, 0.005, leg, 4)); }
    // hunched grey body, pale breast, black shoulder bar, dark flight feathers, drooping breast plumes
    const bodyG = loftGeo([[-0.42, 0.84, 0.0, 0.0], [-0.3, 0.88, 0.07, 0.1], [-0.12, 0.94, 0.15, 0.16], [0.08, 1.0, 0.17, 0.16], [0.24, 1.06, 0.13, 0.12], [0.32, 1.1, 0.07, 0.07]], 10);
    b.add(painted(bodyG, (c, n) => { if (Math.abs(n.z) > 0.6 && c.y > 1.03 && c.x > 0.12 && c.x < 0.24) return '#1e2024'; if (n.y < -0.2) return c.x > 0.0 ? '#e6e6e2' : '#b4bac2'; return n.y > 0.6 ? '#9aa4b2' : '#8a94a2'; }));
    for (const sd of [1, -1]) { const wg = loftGeo([[-0.48, 0.0, 0, 0], [-0.32, 0.0, 0.05, 0.02], [-0.08, 0.0, 0.11, 0.03], [0.14, 0.0, 0.1, 0.03], [0.22, 0.0, 0, 0]], 6, 0); wg.rotateX(-sd * 0.35);
      const wgm = painted(wg, (c, n) => c.x < -0.26 ? '#2a2e36' : (n.y > 0.3 ? '#8c97a6' : '#76808e')); wgm.position.set(0.0, 1.0, sd * 0.13); wgm.rotation.z = 0.12; b.add(wgm); }
    for (let i = 0; i < 4; i++) { const pl = rod([0.27, 1.12 - i * 0.012, (i - 1.5) * 0.025], [0.32 - i * 0.01, 0.9, (i - 1.5) * 0.04], 0.018, 0.004, '#eceae4', 4); b.add(pl); }
    const neckC = new THREE.CatmullRomCurve3([new THREE.Vector3(0.24, 1.06, 0), new THREE.Vector3(0.36, 1.22, 0), new THREE.Vector3(0.27, 1.37, 0), new THREE.Vector3(0.31, 1.52, 0)]);
    const neck = painted(new THREE.TubeGeometry(neckC, 10, 0.043, 6), (c, n) => n.x > 0.6 && c.y < 1.45 && hsh(c.x, c.y, 0) < 0.6 ? '#3a3c44' : (n.x > 0.2 ? '#f2f2ee' : '#d8dce2')); b.add(neck);
    mergeStatic(b);
    // the head moves on its own (the strike); bill, eyes and crest ride on it
    const head = new THREE.Group(); head.position.set(0.33, 1.55, 0);
    head.add(painted(loftGeo([[-0.07, 0.0, 0.04, 0.04], [-0.03, 0.012, 0.058, 0.052], [0.04, 0.008, 0.05, 0.044], [0.09, 0.0, 0.028, 0.026]], 8), (c, n) => Math.abs(n.z) > 0.45 && n.y > -0.2 && c.y > 0.018 && c.x < 0.035 ? '#16161a' : '#f4f4f2'));
    head.add(painted(loftGeo([[0.08, -0.002, 0.024, 0.02], [0.2, -0.01, 0.014, 0.011], [0.33, -0.02, 0, 0]], 4, 0), (c, n) => n.y > 0.3 ? '#e8b030' : '#d08a20', { roughness: 0.4 }));
    head.add(painted(loftGeo([[-0.27, -0.05, 0, 0], [-0.16, -0.02, 0.008, 0.012], [-0.05, 0.03, 0.016, 0.02]], 4), solid('#141418')));
    for (const z of [0.042, -0.042]) eye(head, 0.035, 0.025, z, 0.011, '#e8c030');
    mergeStatic(head); b.add(head);
    b.name = 'heronbird'; g.add(b);
    upd = (t, life, away) => { b.position.set(away * 7, away * 4, 0); head.position.y = 1.55 + Math.max(0, Math.sin(t * 0.3) - 0.9) * -2; };
  } else if (kind === 'otter') {
    // a sleek swimming otter: flat wide head, small ears, pale chin, thick tapering tail, a little bow wave
    const b = new THREE.Group(); const fur = '#5a3c22', furD = '#46301a', chin = '#d2bc96';
    const og = loftGeo([[-0.86, -0.01, 0.0, 0.0], [-0.62, 0.0, 0.035, 0.05], [-0.38, 0.0, 0.075, 0.09], [-0.16, 0.01, 0.115, 0.125], [0.08, 0.02, 0.12, 0.13], [0.26, 0.04, 0.09, 0.1], [0.33, 0.05, 0.085, 0.1], [0.43, 0.05, 0.08, 0.1], [0.52, 0.035, 0.05, 0.065], [0.565, 0.025, 0.025, 0.035]], 8);
    b.add(painted(og, (c, n) => { if (n.y < -0.25 && c.x > 0.24) return chin; if (n.y < -0.4) return '#6e5030'; return n.y > 0.5 ? (hsh(c.x, c.y, c.z) < 0.3 ? '#664628' : fur) : furD; }, { roughness: 0.45 }));
    const nose = gem(0.024, '#151010', 1.2, 0.8, 1.3, 0, { roughness: 0.2 }); nose.position.set(0.565, 0.04, 0); b.add(nose);
    for (const z of [0.07, -0.07]) { const ear = gem(0.022, furD, 0.8, 1, 0.6); ear.position.set(0.34, 0.125, z); b.add(ear); eye(b, 0.47, 0.085, z * 0.86, 0.015); for (const d of [-1, 1]) b.add(rod([0.53, 0.035, z * 0.5], [0.58, 0.035 + d * 0.012, z * 1.5], 0.003, 0.002, '#e8dcc8', 3)); }
    for (const [x, z] of [[0.14, 0.12], [0.14, -0.12], [-0.34, 0.1], [-0.34, -0.1]]) { const p = gem(0.035, furD, 1.6, 0.5, 1); p.position.set(x, -0.08, z); p.rotation.y = z > 0 ? 0.5 : -0.5; b.add(p); }
    const wake = new THREE.Shape(); wake.moveTo(0.62, 0); wake.lineTo(0.2, 0.24); wake.lineTo(0.12, 0.22); wake.lineTo(0.52, 0); wake.lineTo(0.12, -0.22); wake.lineTo(0.2, -0.24); wake.lineTo(0.62, 0);
    const wg = new THREE.ShapeGeometry(wake); wg.rotateX(-Math.PI / 2); const wm = mesh(wg, M('#e6f2f2', { roughness: 0.3 })); wm.position.y = -0.03; b.add(wm);
    mergeStatic(b, () => true, { roughness: 0.5 });
    g.add(b);
    upd = (t, life, away) => { const a = t * 0.5; b.position.set(Math.cos(a) * 1.0 + away * 8, WATER_Y - g.position.y + 0.04 + Math.sin(t * 3) * 0.02, Math.sin(a) * 0.5); b.rotation.y = -a - Math.PI / 2; };
  } else if (kind === 'fish') {
    // minnows: olive back, a dark stripe of blotches down a silver flank, forked tail; nose along +z, the way they swim
    const fg = loftGeo([[-0.15, 0.0, 0.05, 0.004], [-0.11, 0.0, 0.012, 0.006], [-0.05, 0.0, 0.03, 0.018], [0.03, 0.005, 0.042, 0.026], [0.09, 0.004, 0.03, 0.02], [0.12, 0.0, 0.0, 0.0]], 6, 0);
    fg.rotateY(-Math.PI / 2);
    const fishGeo = painted(fg, (c, n, f) => { if (c.z < -0.105) return '#6a7a62'; if (n.y > 0.55) return '#4e5e48'; if (n.y < -0.5) return '#e6e2d0'; return Math.abs(c.y) < 0.014 && f % 2 ? '#3a4636' : '#b4c8bc'; }, { roughness: 0.3, metalness: 0.2 }).geometry;
    const school = []; for (let i = 0; i < 9; i++) { const f = mesh(fishGeo, M('#ffffff', { vertexColors: true, roughness: 0.3, metalness: 0.2 })); f.scale.setScalar(0.9 + R() * 0.3); f.userData.o = [R() * 6, 0.3 + R() * 0.6, (R() - 0.5) * 0.4]; g.add(f); school.push(f); }
    upd = (t, life, away) => { school.forEach((f, i) => { const [p, r, dz] = f.userData.o; const a = t * 0.8 + p; f.position.set(Math.cos(a) * r * 1.6 + away * 8, WATER_Y - g.position.y - 0.1, Math.sin(a) * r * 0.7 + dz); f.rotation.y = -a; }); };
  } else if (kind === 'newt') {
    // a smooth newt: flat head, spotted olive back with a wavy crest, orange belly, splayed toes
    const b = new THREE.Group(); const back = '#7a6a46', spot = '#2e261a', belly = '#ec7a1e';
    const ng = loftGeo([[-0.45, 0.02, 0.0, 0.0], [-0.34, 0.02, 0.03, 0.008], [-0.22, 0.02, 0.042, 0.016], [-0.12, 0.015, 0.045, 0.03], [-0.04, 0.0, 0.04, 0.045], [0.06, 0.0, 0.04, 0.05], [0.13, 0.005, 0.03, 0.038], [0.17, 0.01, 0.03, 0.045], [0.23, 0.005, 0.02, 0.036], [0.26, 0.0, 0.006, 0.012]], 8);
    b.add(painted(ng, (c, n, f) => { if (n.y < -0.15 && c.x > -0.15) return hsh(c.x, c.z, 1) < 0.3 ? spot : belly; if (n.y < -0.5) return c.y < 0.0 ? '#e0a040' : back; return hsh(c.x, c.y, c.z) < 0.28 ? spot : back; }, { roughness: 0.35 }));
    const crest = new THREE.Shape(); crest.moveTo(-0.44, 0.02); for (let i = 0; i <= 12; i++) { const x = -0.44 + i * 0.045; crest.lineTo(x, 0.045 + (i % 2 ? 0.018 : 0) - Math.abs(x + 0.15) * 0.05); } crest.lineTo(0.1, 0.03); crest.lineTo(-0.44, 0.02);
    const cg = new THREE.ExtrudeGeometry(crest, { depth: 0.006, bevelEnabled: false }); cg.translate(0, 0, -0.003); const cm = mesh(cg, M('#5a4a30')); b.add(cm);
    for (const [x, sd] of [[0.08, 1], [0.08, -1], [-0.1, 1], [-0.1, -1]]) { const fr = x > 0 ? 0.03 : -0.03; b.add(rod([x, -0.005, sd * 0.035], [x + fr, -0.03, sd * 0.09], 0.012, 0.009, back, 4)); for (const a of [-0.5, 0.0, 0.5]) b.add(rod([x + fr, -0.03, sd * 0.09], [x + fr + Math.sin(a) * 0.03, -0.035, sd * (0.09 + Math.cos(a) * 0.025)], 0.005, 0.003, '#c08a40', 3)); }
    for (const z of [0.034, -0.034]) eye(b, 0.2, 0.028, z, 0.008);
    mergeStatic(b, () => true, { roughness: 0.35 });
    b.scale.setScalar(1.6); g.add(b); upd = (t, life, away) => { b.position.set(Math.sin(t * 0.4) * 0.4 + away * 4, 0.06, away * 2); b.rotation.y = Math.cos(t * 0.4) > 0 ? 0 : Math.PI; };
  } else if (kind === 'cygnet') {
    // three fluffy grey-brown cygnets: downy faceted bodies, a short soft neck, dark bills
    const fluff = (geo, amt) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const s = 1 + (hsh(Math.round(x * 1e3), Math.round(y * 1e3), Math.round(z * 1e3)) - 0.5) * amt; p.setXYZ(i, x * s, y * s, z * s); } return geo; };
    const kids = []; for (let i = 0; i < 3; i++) { const k = new THREE.Group();
      const body = painted(fluff(new THREE.IcosahedronGeometry(0.16, 1), 0.22), (c, n) => n.y > 0.4 ? '#958d80' : (n.y < -0.2 ? '#c4beb2' : '#aca598'), { roughness: 0.95 }); body.scale.set(1.3, 0.8, 1); k.add(body);
      const tuft = gem(0.06, '#8a8276', 1.2, 0.8, 1, 0); tuft.position.set(-0.2, 0.06, 0); tuft.rotation.z = 0.5; k.add(tuft);
      for (const sd of [1, -1]) { const wg = gem(0.07, '#8e877a', 1.5, 0.6, 0.5, 0); wg.position.set(-0.03, 0.06, sd * 0.13); k.add(wg); }
      const nc = new THREE.CatmullRomCurve3([new THREE.Vector3(0.12, 0.04, 0), new THREE.Vector3(0.16, 0.14, 0), new THREE.Vector3(0.17, 0.24, 0)]);
      k.add(painted(new THREE.TubeGeometry(nc, 4, 0.045, 6), solid('#a8a194')));
      const hd = painted(fluff(new THREE.IcosahedronGeometry(0.062, 1), 0.15), (c, n) => n.y > 0.5 ? '#8a8276' : '#a49d90'); hd.scale.set(1.25, 1, 1); hd.position.set(0.19, 0.27, 0); k.add(hd);
      k.add(painted(loftGeo([[0.24, 0.26, 0.022, 0.024], [0.29, 0.25, 0.014, 0.018], [0.315, 0.244, 0, 0]], 4, 0), solid('#3a3836'), { roughness: 0.4 }));
      for (const z of [0.045, -0.045]) eye(k, 0.225, 0.29, z, 0.011);
      mergeStatic(k, () => true, { roughness: 0.9 });
      k.scale.setScalar(1 - i * 0.06); g.add(k); kids.push(k); }
    upd = (t, life, away) => { kids.forEach((k, i) => { const a = t * 0.25 - i * 0.35; k.position.set(Math.cos(a) * 1.0 + away * 8, WATER_Y - g.position.y + 0.06, Math.sin(a) * 0.6); k.rotation.y = -a - Math.PI / 2; }); };
  } else if (kind === 'adder') {
    const pts = []; for (let i = 0; i < 30; i++) { const a = i / 29 * Math.PI * 3.2; const r = 0.42 - i / 29 * 0.3; const lift = Math.max(0, (i - 24) / 5); pts.push(new THREE.Vector3(Math.cos(a) * r, 0.05 + i * 0.002 + lift * lift * 0.09, Math.sin(a) * r)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 32; const cg = cv.getContext('2d'); cg.fillStyle = '#a89a62'; cg.fillRect(0, 0, 512, 32); cg.strokeStyle = '#231e12'; cg.lineWidth = 7; cg.beginPath(); for (let x = 0; x <= 512; x += 16) cg.lineTo(x, (x / 16) % 2 ? 6 : 26); cg.stroke();
    const zt = new THREE.CanvasTexture(cv); zt.colorSpace = THREE.SRGBColorSpace; zt.wrapS = THREE.RepeatWrapping; zt.repeat.set(1, 1);
    // the body tapers to a thin tail on the outside of the coil and narrows a little at the neck
    const tg = new THREE.TubeGeometry(curve, 90, 0.05, 10); const tp = tg.attributes.position, ctr = new THREE.Vector3();
    for (let i = 0; i <= 90; i++) { const u = i / 90; const s = u < 0.28 ? 0.18 + 0.82 * Math.pow(u / 0.28, 0.75) : (u > 0.95 ? 0.85 : 1); curve.getPointAt(u, ctr); for (let j = 0; j <= 10; j++) { const v = i * 11 + j; tp.setXYZ(v, ctr.x + (tp.getX(v) - ctr.x) * s, ctr.y + (tp.getY(v) - ctr.y) * s, ctr.z + (tp.getZ(v) - ctr.z) * s); } }
    tg.computeVertexNormals();
    const tube = mesh(tg, new THREE.MeshStandardMaterial({ map: zt, roughness: 0.5 })); g.add(tube);
    // a flat, broad arrow head held up off the coil, with the dark V on top, copper eyes and a forked tongue
    const hd = new THREE.Group(); const dir = curve.getTangentAt(1); hd.position.copy(pts[29]); hd.rotation.y = Math.atan2(-dir.z, dir.x);
    hd.add(painted(loftGeo([[-0.06, 0.0, 0.035, 0.045], [-0.01, 0.006, 0.036, 0.066], [0.05, 0.004, 0.028, 0.055], [0.1, -0.004, 0.016, 0.026], [0.115, -0.006, 0.0, 0.0]], 8), (c, n) => n.y > 0.5 && Math.abs(Math.abs(c.z) - (0.045 - (c.x + 0.06) * 0.45)) < 0.016 && c.x < 0.06 ? '#231e12' : (n.y < -0.4 ? '#d8cc98' : '#9a8c58'), { roughness: 0.45 }));
    for (const z of [0.042, -0.042]) eye(hd, 0.05, 0.02, z, 0.011, '#a8381a');
    for (const z of [0.012, -0.012]) hd.add(rod([0.105, -0.01, 0], [0.17, -0.016, z], 0.004, 0.0025, '#b02a2a', 3));
    mergeStatic(hd, () => true, { roughness: 0.45 }); g.add(hd);
    const zz = [];
    upd = (t, life, away) => { g.children.forEach(c => { c.position.x += 0; }); g.rotation.y = Math.sin(t * 0.2) * 0.1 + away * 2; g.scale.setScalar(1 - away * 0.8); };
  }
  return { g, update: upd };
}

function misc(kind, R) {
  const g = new THREE.Group(); let upd = () => {};
  if (kind === 'catkin') {
    const tw = mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.4, 5), M('#6a5038')); tw.position.y = 0.7; g.add(tw);
    const br = []; for (let i = 0; i < 5; i++) { const b = mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.7, 4), M('#6a5038')); b.position.set(0, 0.8 + i * 0.12, 0); b.rotation.z = (i % 2 ? 1 : -1) * (0.9 + R() * 0.3); g.add(b); }
    const cats = []; for (let i = 0; i < 12; i++) { const c = mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.22, 6), M('#d6c04a')); c.position.set((R() - 0.5) * 0.9, 0.75 + R() * 0.6, (R() - 0.5) * 0.3); g.add(c); cats.push(c); }
    upd = (t, life) => cats.forEach((c, i) => { c.rotation.z = Math.sin(t * 2 + i) * 0.15; c.scale.y = 0.3 + 0.7 * life; });
  } else if (kind === 'mistletoe') {
    g.add(trunk(1.4, 0.13, '#7a6a58')); const bare = canopy('#7f9a5a', R, { blobs: 4, r: 0.6, w: 1.4, hh: 0.4 }); bare.position.y = 1.7; g.add(bare);
    const ball = mesh(new THREE.IcosahedronGeometry(0.32, 1), M('#a8c26a')); ball.position.set(0.3, 1.9, 0.55); g.add(ball);
    for (let i = 0; i < 6; i++) { const be = mesh(new THREE.SphereGeometry(0.04, 5, 4), M('#f4f2e6', { roughness: 0.3 })); be.position.copy(ball.position).add(new THREE.Vector3((R() - 0.5) * 0.4, (R() - 0.5) * 0.4, 0.25)); g.add(be); }
    upd = (t, life) => { ball.scale.setScalar(0.2 + 0.8 * life); };
  } else if (kind === 'ivy') {
    const wall = mesh(new THREE.BoxGeometry(1.8, 0.9, 0.35), M('#b0a690')); wall.position.y = 0.45; g.add(wall);
    const leaves = []; for (let i = 0; i < 60; i++) { const l = mesh(new THREE.CircleGeometry(0.07, 5), M('#2f6f3a', { side: THREE.DoubleSide })); l.position.set((R() - 0.5) * 1.8, R() * 0.95, 0.18 + R() * 0.03); l.rotation.z = R() * 6; g.add(l); leaves.push(l); }
    upd = (t, life) => leaves.forEach((l, i) => { l.scale.setScalar(life > (i % 10) / 10 ? 1 : 0.01); });
  } else if (kind === 'fern') {
    const fr = []; for (let i = 0; i < 8; i++) { const f = new THREE.Group(); const a = i / 8 * Math.PI * 2; for (let s = 0; s < 6; s++) { const seg = mesh(new THREE.BoxGeometry(0.16 - s * 0.02, 0.012, 0.06), M('#5c9a46')); seg.position.set(0.12 + s * 0.11, 0.1 + s * 0.06 - s * s * 0.012, 0); f.add(seg); } f.rotation.y = a; g.add(f); fr.push(f); }
    upd = (t, life) => fr.forEach((f, i) => { f.rotation.z = -(1 - life) * 0.8 + Math.sin(t + i) * 0.03; });
  } else if (kind === 'bramble') {
    const arcs = []; for (let i = 0; i < 7; i++) { const pts = []; const a = R() * Math.PI * 2; for (let s = 0; s < 8; s++) { const u = s / 7; pts.push(new THREE.Vector3(Math.cos(a) * u * 0.9, Math.sin(u * Math.PI) * 0.6, Math.sin(a) * u * 0.6)); } const tb = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.025, 4), M('#5a3a3a')); g.add(tb); arcs.push(tb); }
    const bush = canopy('#3f6a34', R, { blobs: 5, r: 0.45, w: 1.4, hh: 0.2, d: 0.7 }); bush.position.y = 0.35; g.add(bush);
    const berries = []; for (let i = 0; i < 18; i++) { const b = mesh(new THREE.IcosahedronGeometry(0.05, 1), M(i % 3 ? '#2a1030' : '#a02a3a', { roughness: 0.2 })); b.position.set((R() - 0.5) * 1.4, 0.3 + R() * 0.5, (R() - 0.1) * 0.6); g.add(b); berries.push(b); }
    upd = (t, life) => berries.forEach(b => b.visible = life > 0.4);
  } else if (kind === 'nectar') {
    const fl = flower('flower-clover', R); fl.g.scale.setScalar(0.8); g.add(fl.g);
    const bees = []; for (let i = 0; i < 6; i++) { const b = new THREE.Group(); const body = mesh(new THREE.SphereGeometry(0.05, 6, 5), M('#e8b020')); body.scale.set(1.4, 1, 1); b.add(body); const band = mesh(new THREE.SphereGeometry(0.051, 6, 5), M('#2a2010')); band.scale.set(0.5, 1, 1); b.add(band); const w = mesh(new THREE.PlaneGeometry(0.08, 0.05), M('#ffffff', { transparent: true, opacity: 0.6, side: THREE.DoubleSide })); w.position.y = 0.05; w.rotation.x = Math.PI / 2; b.add(w); b.userData.o = [R() * 6, 0.4 + R() * 0.6]; g.add(b); bees.push(b); }
    upd = (t, life, away) => { fl.update(t, life); bees.forEach((b, i) => { const [p, r] = b.userData.o; const a = t * (1.2 + i * 0.1) + p; b.position.set(Math.cos(a) * r + away * 6 * (i % 2 ? 1 : -1), 0.55 + Math.sin(t * 3 + i) * 0.12 + away * 3, Math.sin(a) * r * 0.6); b.rotation.y = -a; }); };
    return { g, update: upd };
  } else if (kind === 'pasture') {
    const fence = new THREE.Group(); for (let i = 0; i < 6; i++) { const p = mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), M('#8a6a48')); p.position.set(-1.6 + i * 0.64, 0.25, -0.6); fence.add(p); } for (const yy of [0.2, 0.38]) { const r = mesh(new THREE.BoxGeometry(3.3, 0.04, 0.03), M('#8a6a48')); r.position.set(0, yy, -0.6); fence.add(r); } g.add(fence);
    const grass = []; for (let i = 0; i < 70; i++) { const gr = mesh(new THREE.ConeGeometry(0.04, 0.4 + R() * 0.25, 3), M('#8fbf4a')); gr.position.set((R() - 0.5) * 3.2, 0.2, (R() - 0.5) * 1.0); g.add(gr); grass.push(gr); }
    upd = (t, life) => grass.forEach((gr, i) => { gr.rotation.z = Math.sin(t * 1.2 + i) * 0.1; gr.scale.y = 0.3 + 0.7 * life; });
  }
  return { g, update: upd };
}

// Merge every mesh of a static model into one mesh with vertex colours (one draw call per model).
function mergeStatic(group, filter = () => true, mo = {}) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const pos = [], nor = [], col = []; const tmp = new THREE.Matrix4(), nm = new THREE.Matrix3();
  group.traverse(o => {
    if (!o.isMesh || o.material.transparent || o.material.map || o.userData.merged || o.userData.isMerged || !filter(o)) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (o.material.flatShading) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
    tmp.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(tmp);
    const p = g.attributes.position, n = g.attributes.normal, c = o.material.color, vc = o.material.vertexColors ? g.attributes.color : null;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); if (vc) col.push(c.r * vc.getX(i), c.g * vc.getY(i), c.b * vc.getZ(i)); else col.push(c.r, c.g, c.b); }
    o.userData.merged = true;
  });
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...mo });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.userData.isMerged = true;
  // drop the merged originals, keep anything that was skipped (transparent or textured)
  const kill = []; group.traverse(o => { if (o.userData.merged) kill.push(o); }); kill.forEach(o => o.parent.remove(o));
  group.add(m); return m;
}

// Build the model for one word; returns a controller with update(t), setLife(target) and kill().
export function buildCreature(word, kind, seed) {
  const R = rnd(seed + 1);
  let c;
  if (kind.startsWith('flower-')) c = flower(kind, R);
  else if (kind.startsWith('tree-')) c = tree(kind, R);
  else if (['bird-kingfisher', 'bird-wren', 'bird-magpie', 'bird-lark', 'bird-heron', 'otter', 'fish', 'newt', 'cygnet', 'adder'].includes(kind)) c = animal(kind, R);
  else c = misc(kind, R);
  const mobile = /^(bird-|otter|fish|newt|cygnet|adder)/.test(kind) || kind === 'nectar';
  let merged = null, leavesM = null;
  if (!mobile) { leavesM = mergeStatic(c.g, o => o.userData.leaf); merged = mergeStatic(c.g); c.update = () => {}; }
  const ctrl = {
    group: c.g, kind, life: 1, away: 0, dead: false, mobile,
    update(t, dt) {
      if (this.dead) { if (mobile) this.away = Math.min(1.2, this.away + dt * 0.35); else this.life = Math.max(0, this.life - dt * 0.5); }
      c.update(t, mobile ? 1 : this.life, mobile ? this.away * this.away : 0, this);
      if (!mobile && this.dead && merged && this.life > -0.5) {
        // fade the living colours to grey-brown and let it sag
        const ca = merged.geometry.attributes.color; if (!this.orig) this.orig = ca.array.slice();
        const k = 1 - this.life; const o = this.orig, a = ca.array;
        for (let i = 0; i < a.length; i += 3) { const l = (o[i] * 0.3 + o[i + 1] * 0.59 + o[i + 2] * 0.11); a[i] = o[i] + (l * 0.9 + 0.08 - o[i]) * k; a[i + 1] = o[i + 1] + (l * 0.85 + 0.06 - o[i + 1]) * k; a[i + 2] = o[i + 2] + (l * 0.75 + 0.04 - o[i + 2]) * k; }
        ca.needsUpdate = true;
        if (leavesM) { const la = leavesM.geometry.attributes.color; if (!this.lorig) this.lorig = la.array.slice(); const lo = this.lorig, lb = la.array; for (let i = 0; i < lb.length; i += 3) { lb[i] = lo[i] + (0.55 - lo[i]) * k; lb[i + 1] = lo[i + 1] + (0.42 - lo[i + 1]) * k; lb[i + 2] = lo[i + 2] + (0.25 - lo[i + 2]) * k; } la.needsUpdate = true;
          const fall = Math.max(0, (k - 0.35) / 0.65); leavesM.scale.setScalar(Math.max(0.001, 1 - fall)); leavesM.position.y = -fall * 1.2; }
        else merged.scale.set(1, 0.6 + 0.4 * this.life, 1);
        if (this.life <= 0) this.life = -1;
      }
      if (mobile && this.away > 1.1) for (const ch of c.g.children) if (!ch.userData.stay) ch.visible = false;
    },
    kill() { this.dead = true; },
  };
  return ctrl;
}
