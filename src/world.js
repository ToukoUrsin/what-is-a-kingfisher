// world.js — the valley: terrain, river, pond, town on the hill, sky and light.
import * as THREE from '../vendor/three.module.js';

export const RIVER = [[-1.0, -15], [-1.6, -9.5], [-3.6, -6.8], [-5.6, -3.4], [-6.2, 0.4], [-7.4, 3.6], [-10.6, 6.6], [-14.2, 9.4], [-19, 12.5]];
export const POND = { x: -12.4, z: -3.6, r: 2.3 };
export const TOWN = { x: -14.5, z: -10.5 };
const HALF_W = 21, HALF_D = 15.5;

function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, wx = px - ax, wz = pz - az;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz)));
  const dx = px - (ax + t * vx), dz = pz - (az + t * vz);
  return Math.sqrt(dx * dx + dz * dz);
}
export function riverDist(x, z) {
  let d = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) d = Math.min(d, segDist(x, z, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]));
  return d;
}
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function heightAt(x, z) {
  let h = 0.35 * vnoise(x * 0.18, z * 0.18) + 0.18 * vnoise(x * 0.45 + 7, z * 0.45 + 3);
  // town hill
  const th = Math.hypot(x - TOWN.x, z - TOWN.z); h += 3.2 * Math.exp(-(th * th) / 30);
  // wood rises gently at the back right
  h += 0.9 * Math.exp(-((x - 11) ** 2 + (z + 7) ** 2) / 60);
  // heath knoll
  h += 0.6 * Math.exp(-((x - 12) ** 2 + (z - 4) ** 2) / 14);
  // river channel
  const rd = riverDist(x, z); if (rd < 2.4) h -= 1.05 * (1 - (rd / 2.4) ** 2);
  const pd = Math.hypot(x - POND.x, z - POND.z); if (pd < POND.r + 1.2) h -= 1.0 * (1 - (pd / (POND.r + 1.2)) ** 2);
  // soft rounded island edge
  const ex = Math.max(0, Math.abs(x) - (HALF_W - 2.5)) / 2.5, ez = Math.max(0, Math.abs(z) - (HALF_D - 2.5)) / 2.5;
  h -= 0.5 * (ex * ex + ez * ez);
  return h;
}
export const WATER_Y = -0.42;

function groundColor(x, z, h) {
  const c = new THREE.Color();
  const meadow = new THREE.Color('#b6d27a'), wood = new THREE.Color('#7fa85c'), heath = new THREE.Color('#b0907c'), bank = new THREE.Color('#d6c294'), hill = new THREE.Color('#acca74');
  c.copy(meadow);
  const wt = Math.exp(-((x - 10) ** 2 + (z + 6) ** 2) / 70); c.lerp(wood, Math.min(1, wt * 1.4));
  const ht = Math.exp(-((x - 12) ** 2 + (z - 4.5) ** 2) / 16); c.lerp(heath, Math.min(0.85, ht * 1.2));
  const hl = Math.exp(-((x - TOWN.x) ** 2 + (z - TOWN.z) ** 2) / 40); c.lerp(hill, hl);
  if (h < WATER_Y + 0.25) c.lerp(bank, 0.75);
  const n = vnoise(x * 0.9, z * 0.9) - 0.5, n2 = vnoise(x * 0.25 + 3, z * 0.25 + 9) - 0.5; c.offsetHSL(n2 * 0.03, n2 * 0.08, n * 0.07 + n2 * 0.05);
  return c;
}

export function buildWorld(scene) {
  const root = new THREE.Group(); scene.add(root);
  // terrain top
  const SEG_X = 168, SEG_Z = 124;
  const geo = new THREE.PlaneGeometry(HALF_W * 2, HALF_D * 2, SEG_X, SEG_Z); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position; const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i); const h = heightAt(x, z); pos.setY(i, h);
    const c = groundColor(x, z, h); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: false }));
  ground.receiveShadow = true; ground.name = 'ground'; root.add(ground);
  // diorama sides: earth slab
  const sideMat = new THREE.MeshStandardMaterial({ color: '#6b4a32', roughness: 1 });
  const strata = new THREE.MeshStandardMaterial({ color: '#4c3424', roughness: 1 });
  const edges = [];
  const N = 120;
  for (let s = 0; s < 4; s++) {
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N; let x, z;
      if (s === 0) { x = -HALF_W + t * HALF_W * 2; z = HALF_D; }
      if (s === 1) { x = HALF_W; z = HALF_D - t * HALF_D * 2; }
      if (s === 2) { x = HALF_W - t * HALF_W * 2; z = -HALF_D; }
      if (s === 3) { x = -HALF_W; z = -HALF_D + t * HALF_D * 2; }
      pts.push([x, z, heightAt(x, z)]);
    }
    const g = new THREE.BufferGeometry(); const v = []; const idx = [];
    pts.forEach(([x, z, h]) => { v.push(x, h, z, x, -3.2 - 0.4 * vnoise(x, z), z); });
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, sideMat); m.material.side = THREE.DoubleSide; root.add(m); edges.push(m);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, 0.3, HALF_D * 2), strata); base.position.y = -3.5; root.add(base);
  // water
  const wgeo = new THREE.PlaneGeometry(HALF_W * 2 - 0.05, HALF_D * 2 - 0.05, 1, 1); wgeo.rotateX(-Math.PI / 2);
  const wmat = new THREE.MeshStandardMaterial({ color: '#5aa6c4', roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.86 });
  const water = new THREE.Mesh(wgeo, wmat); water.position.y = WATER_Y; water.receiveShadow = true; root.add(water);
  // front water face where the river leaves the island
  // town on the hill
  const town = buildTown(); town.position.set(TOWN.x, heightAt(TOWN.x, TOWN.z), TOWN.z); root.add(town);
  // a footbridge where the lane from the town crosses the river, and a few stones
  stones(root);
  return { root, ground, water, town };
}

function prism(w, h, d, color) {
  const shape = new THREE.Shape(); shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(0, h); shape.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
}
const _mats = new Map();
function mat(color, o = {}) { const k = color + JSON.stringify(o); if (!_mats.has(k)) _mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o })); return _mats.get(k); }
function box(g, w, h, d, color, x, y, z, ry = 0, rz = 0, o) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? mat(color, o) : color); m.position.set(x, y, z); m.rotation.set(0, ry, rz); g.add(m); return m; }
// merge every mesh under g into one vertex-coloured mesh, and each glowing material into one mesh of its own
function mergeTown(g, rough = 0.85) {
  g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(); const tmp = new THREE.Matrix4();
  const buckets = new Map(); const kill = [];
  g.traverse(o => { if (!o.isMesh) return; const glow = o.material.emissive && o.material.emissive.getHex() !== 0; const key = glow ? o.material : 'col';
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); if (o.material.flatShading) { geo.deleteAttribute('normal'); geo.computeVertexNormals(); }
    tmp.multiplyMatrices(inv, o.matrixWorld); geo.applyMatrix4(tmp);
    if (!buckets.has(key)) buckets.set(key, { pos: [], nor: [], col: [] }); const bk = buckets.get(key); const p = geo.attributes.position, n = geo.attributes.normal, c = o.material.color;
    for (let i = 0; i < p.count; i++) { bk.pos.push(p.getX(i), p.getY(i), p.getZ(i)); bk.nor.push(n.getX(i), n.getY(i), n.getZ(i)); bk.col.push(c.r, c.g, c.b); }
    kill.push(o); });
  kill.forEach(o => o.parent.remove(o)); const out = {};
  for (const [key, bk] of buckets) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(bk.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(bk.nor, 3));
    let m; if (key === 'col') { geo.setAttribute('color', new THREE.Float32BufferAttribute(bk.col, 3)); m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough })); out.body = m; } else { m = new THREE.Mesh(geo, key); (out.glow = out.glow || []).push(m); }
    m.castShadow = m.receiveShadow = true; g.add(m); }
  return out;
}
const WIN = new THREE.MeshStandardMaterial({ color: '#f6d98a', emissive: '#f2c060', emissiveIntensity: 0.15 });
// a framed window with a cross bar, a sill and (sometimes) shutters, on the face whose outward normal is +z of (x, z, ry)
function windowAt(g, ww, wh, x, y, z, ry, shutter) {
  const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.y = ry; g.add(f);
  box(f, ww + 0.07, wh + 0.07, 0.03, '#f3ede0', 0, 0, 0.0);
  const gl = box(f, ww, wh, 0.04, WIN, 0, 0, 0.012);
  box(f, 0.018, wh, 0.05, '#f3ede0', 0, 0, 0.02); box(f, ww, 0.018, 0.05, '#f3ede0', 0, 0.02, 0.02);
  box(f, ww + 0.12, 0.03, 0.07, '#d9cfbd', 0, -wh / 2 - 0.045, 0.02);
  if (shutter) for (const s of [-1, 1]) box(f, ww * 0.42, wh + 0.04, 0.025, shutter, s * (ww / 2 + ww * 0.25), 0, 0.005);
  return gl;
}
function house(w, h, d, wall, roof, opt = {}) {
  const g = new THREE.Group(); const rh = h * 0.7, ov = 0.13, t = 0.06;
  const wallM = mat(wall, { roughness: 0.92 });
  box(g, w, h, d, wallM, 0, h / 2, 0);
  box(g, w + 0.05, 0.12, d + 0.05, '#a39782', 0, 0.06, 0);                       // stone plinth
  box(g, w + 0.03, 0.05, d + 0.03, new THREE.Color(wall).multiplyScalar(0.82).getStyle(), 0, h - 0.025, 0); // eaves band
  const gable = prism(w, rh, d, wall); gable.material = wallM; gable.position.y = h; g.add(gable);
  // a roof with a real overhang: two slabs with thickness, a ridge cap and slightly different tones per side
  const L0 = Math.hypot(w / 2, rh), L = L0 + ov, th = Math.atan2(rh, w / 2);
  const rc = new THREE.Color(roof);
  for (const s of [1, -1]) { const ux = s * (w / 2) / L0, uy = -rh / L0, nx = s * rh / L0, ny = (w / 2) / L0;
    const sl = box(g, L, t, d + 2 * ov, rc.clone().multiplyScalar(s > 0 ? 1 : 0.9).getStyle(), ux * L / 2 + nx * t / 2, h + rh + uy * L / 2 + ny * t / 2, 0, 0, -s * th);
    for (let r = 1; r < 4; r++) box(g, 0.012, 0.012, d + 2 * ov, rc.clone().multiplyScalar(0.72).getStyle(), ux * L * r / 4 + nx * (t + 0.004), h + rh + uy * L * r / 4 + ny * (t + 0.004), 0, 0, -s * th); }
  box(g, 0.1, 0.07, d + 2 * ov + 0.02, rc.clone().multiplyScalar(0.66).getStyle(), 0, h + rh + t * 0.9, 0);
  // chimney on the back slope
  if (opt.chimney !== false) { const cx = w * 0.24, cz = -d * 0.22, base = h + rh * (1 - cx / (w / 2)) - 0.05, top = h + rh + 0.16;
    box(g, 0.15, top - base, 0.15, '#9a5e48', cx, (top + base) / 2, cz); box(g, 0.2, 0.05, 0.2, '#6e4a3c', cx, top + 0.02, cz); box(g, 0.05, 0.06, 0.05, '#4a3a34', cx - 0.03, top + 0.07, cz); }
  // front: two framed windows and a door with a frame, a little hood and a step
  const fz = d / 2;
  for (const sx of [-w / 4, w / 4]) { const wi = windowAt(g, w * 0.16, h * 0.22, sx, h * 0.6, fz + 0.012, 0, opt.shutter); g.userData.windows = (g.userData.windows || []).concat(wi); }
  const dw = Math.min(0.2, w * 0.16), dh = h * 0.46;
  box(g, dw + 0.06, dh + 0.04, 0.03, '#f0e8d8', 0, dh / 2 + 0.06, fz + 0.012);
  box(g, dw, dh, 0.04, opt.door || '#5e3a26', 0, dh / 2 + 0.06, fz + 0.022);
  box(g, 0.02, 0.02, 0.03, '#d8b040', dw * 0.3, dh * 0.5 + 0.06, fz + 0.05, 0, 0, { metalness: 0.5, roughness: 0.4 });
  box(g, dw + 0.14, 0.025, 0.12, roof, 0, dh + 0.11, fz + 0.06);
  box(g, dw + 0.12, 0.05, 0.12, '#b8ad98', 0, 0.025, fz + 0.06);
  // a window on each side wall
  for (const s of [1, -1]) windowAt(g, Math.min(0.18, d * 0.18), h * 0.22, s * (w / 2 + 0.012), h * 0.6, 0, s * Math.PI / 2, opt.shutter);
  const m = mergeTown(g); g.userData.windows = m.glow;
  return g;
}
function buildTown() {
  const t = new THREE.Group(); t.name = 'town';
  const specs = [[-2.2, 0.6, 1.3, 1.1, 1.0, '#efe3cf', '#9a4a3a'], [-0.4, 1.4, 1.1, 0.9, 1.0, '#e9dcc4', '#5a5f6a'], [1.6, 0.4, 1.4, 1.0, 1.1, '#f1e6d4', '#8a4a3a'],
    [0.2, -1.4, 1.2, 1.0, 1.0, '#e6d6bc', '#6a5048'], [2.4, -1.6, 1.0, 0.9, 0.9, '#efe4d2', '#9a5a40'], [-2.0, -1.8, 1.2, 1.1, 1.0, '#e8ddc8', '#7a4a3a']];
  const shut = ['#6f8a66', null, '#5f7a8c', '#8a4e3e', null, '#6f8a66'], doors = ['#4f6a5a', '#7a3a2e', '#3e5468', '#5e3a26', '#7a5a2e', '#4a5a7a'];
  specs.forEach(([x, z, w, h, d, wall, roof], i) => { const hs = house(w, h, d, wall, roof, { shutter: shut[i], door: doors[i] }); hs.position.set(x, 0, z); hs.rotation.y = (x * 0.3) % 0.6; t.add(hs); });
  // church: nave with lancet windows and buttresses, a two-stage tower with a belfry, cornice and an octagonal spire
  const ch = new THREE.Group(); const stone = '#d8ccb4', stoneD = '#c4b89e', slate = '#5a5f6a';
  box(ch, 1.2, 1.4, 2.2, mat(stone, { roughness: 0.92 }), 0, 0.7, 0);
  box(ch, 1.26, 0.14, 2.26, '#b0a48c', 0, 0.07, 0);
  const rf = prism(1.35, 0.9, 2.3, slate); rf.position.y = 1.4; ch.add(rf);
  box(ch, 0.08, 0.06, 2.34, '#464a54', 0, 2.31, 0);
  for (const s of [1, -1]) for (const zz of [-0.7, 0.0, 0.7]) { box(ch, 0.02, 0.6, 0.18, '#3e4a60', s * 0.625, 0.82, zz); box(ch, 0.04, 0.68, 0.26, '#efe6d2', s * 0.6, 0.82, zz); const ap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.18, 4), mat('#efe6d2')); ap.position.set(s * 0.6, 1.25, zz); ap.scale.x = 0.3; ch.add(ap); }
  for (const s of [1, -1]) for (const zz of [-1.05, -0.35, 0.35]) box(ch, 0.14, 0.9, 0.12, stoneD, s * 0.65, 0.45, zz);
  box(ch, 0.36, 0.62, 0.04, '#5a3a26', 0, 0.36, -1.11); box(ch, 0.44, 0.7, 0.03, '#efe6d2', 0, 0.38, -1.105);
  // tower
  box(ch, 0.8, 1.9, 0.8, mat('#d2c6ae', { roughness: 0.92 }), 0, 0.95, 1.4);
  box(ch, 0.9, 0.16, 0.9, '#b0a48c', 0, 0.08, 1.4);
  box(ch, 0.86, 0.08, 0.86, stoneD, 0, 1.9, 1.4);
  box(ch, 0.72, 0.62, 0.72, mat('#dcd0b8', { roughness: 0.92 }), 0, 2.27, 1.4);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const f = new THREE.Group(); f.position.set(0, 2.3, 1.4); f.rotation.y = a; ch.add(f); box(f, 0.24, 0.34, 0.04, '#2e2a2a', 0, 0, 0.36); box(f, 0.3, 0.04, 0.06, '#efe6d2', 0, -0.19, 0.37); for (const y of [-0.08, 0.02, 0.12]) box(f, 0.22, 0.02, 0.03, '#6a5a48', 0, y, 0.385); }
  { const f = new THREE.Group(); f.position.set(0, 1.45, 1.4); ch.add(f); const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 12), mat('#f4efe2')); cl.rotation.x = Math.PI / 2; cl.position.z = 0.41; f.add(cl); const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12), mat('#3a3a40')); rim.rotation.x = Math.PI / 2; rim.position.z = 0.4; f.add(rim); box(f, 0.015, 0.11, 0.02, '#222', 0, 0.045, 0.43); box(f, 0.08, 0.015, 0.02, '#222', 0.03, 0, 0.43); }
  box(ch, 0.8, 0.07, 0.8, stoneD, 0, 2.6, 1.4);
  for (const [px, pz] of [[0.33, 0.33], [-0.33, 0.33], [0.33, -0.33], [-0.33, -0.33]]) { const pn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 4), mat(stoneD)); pn.position.set(px, 2.76, 1.4 + pz); pn.rotation.y = Math.PI / 4; ch.add(pn); }
  box(ch, 0.36, 0.5, 0.04, '#5a3a26', 0, 0.3, 1.81); box(ch, 0.44, 0.58, 0.03, '#efe6d2', 0, 0.32, 1.805);
  const sp = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.7, 8), mat('#4a5058', { roughness: 0.7, flatShading: true })); sp.position.set(0, 3.48, 1.4); sp.rotation.y = Math.PI / 8; ch.add(sp);
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), mat('#d8b040', { metalness: 0.6, roughness: 0.35 })); ball.position.set(0, 4.36, 1.4); ch.add(ball);
  box(ch, 0.022, 0.3, 0.022, '#c8a038', 0, 4.5, 1.4); box(ch, 0.16, 0.022, 0.022, '#c8a038', 0, 4.53, 1.4);
  mergeTown(ch);
  ch.position.set(-0.6, 0, -3.4); t.add(ch);
  // school: low long building with a bell
  const sc = house(2.4, 0.9, 1.1, '#f0e2c6', '#7a3a2a', { shutter: '#5f7a8c', door: '#3e5468', chimney: false }); sc.position.set(3.4, 0, -0.2); sc.rotation.y = -0.4; sc.name = 'school';
  { const bc = new THREE.Group(); bc.position.set(0, 0.9 + 0.63, 0.25); box(bc, 0.04, 0.3, 0.04, '#efe6d2', 0.1, 0.15, 0); box(bc, 0.04, 0.3, 0.04, '#efe6d2', -0.1, 0.15, 0); const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.11, 8), mat('#c8a038', { metalness: 0.6, roughness: 0.35 })); bl.position.y = 0.18; bc.add(bl); const br = prism(0.32, 0.14, 0.14, '#7a3a2a'); br.position.y = 0.3; bc.add(br); sc.add(bc); mergeTown(bc); }
  t.add(sc);
  // noticeboard, under a little pitched roof
  const nb = new THREE.Group(); nb.name = 'noticeboard';
  const post = new THREE.MeshStandardMaterial({ color: '#5a3a22' });
  for (const sx of [-0.45, 0.45]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), post); p.position.set(sx, 0.55, 0); nb.add(p); }
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.06), new THREE.MeshStandardMaterial({ color: '#7a5232' })); board.position.y = 1.0; nb.add(board);
  box(nb, 1.0, 0.6, 0.02, '#a8885a', 0, 1.0, 0.035);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshStandardMaterial({ color: '#f6f0e0' })); paper.position.set(0, 1.0, 0.05); nb.add(paper);
  box(nb, 0.2, 0.26, 0.01, '#f0d8b8', 0.34, 1.05, 0.05, 0, 0.08); box(nb, 0.18, 0.14, 0.01, '#d8e4f0', -0.36, 0.86, 0.05, 0, -0.06);
  const nr = prism(1.36, 0.26, 0.34, '#7a3a2a'); nr.position.y = 1.36; nb.add(nr);
  nb.position.set(1.4, 0, 2.6); nb.rotation.y = 0.5; t.add(nb);
  // little conifers around the town: three stacked tiers, each tree a slightly different green
  const firs = new THREE.Group();
  [[-3.2, 1.6, '#4f7f3a', 1.0], [3.8, 2.2, '#457a44', 0.92], [-3.4, -3.2, '#5a8a3c', 1.08]].forEach(([x, z, col, s], i) => {
    const tr = new THREE.Group(); tr.position.set(x, 0, z); tr.scale.setScalar(s); tr.rotation.y = i; firs.add(tr);
    box(tr, 0.12, 0.3, 0.12, '#6a4a32', 0, 0.15, 0);
    for (let k = 0; k < 3; k++) { const c = new THREE.Color(col).offsetHSL(0.008 * k, 0, 0.035 * k); const r = 0.56 - k * 0.14, hgt = 0.62 - k * 0.08;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, hgt, 7), mat(c.getStyle(), { flatShading: true, roughness: 0.9 })); cone.position.y = 0.2 + k * 0.36 + hgt / 2; cone.rotation.y = k * 0.45; tr.add(cone);
      const skirt = new THREE.Mesh(new THREE.ConeGeometry(r * 1.02, 0.06, 7, 1, true), mat(c.clone().offsetHSL(0, 0, -0.06).getStyle(), { flatShading: true, side: THREE.DoubleSide })); skirt.position.y = 0.2 + k * 0.36 + 0.03; skirt.rotation.y = k * 0.45; tr.add(skirt); } });
  mergeTown(firs, 0.9); t.add(firs);
  // sit every building and tree on the hill: at the ground under its middle, with a stone plinth down to the lowest corner
  const h0 = heightAt(TOWN.x, TOWN.z), bb = new THREE.Box3(), plinthMat = mat('#a39a88', { flatShading: true });
  const ground = (o, plinth) => { t.updateMatrixWorld(true); bb.setFromObject(o); if (bb.isEmpty()) return;
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, hc = heightAt(TOWN.x + cx, TOWN.z + cz) - h0; let lo = hc;
    for (const x of [bb.min.x, bb.max.x]) for (const z of [bb.min.z, bb.max.z]) lo = Math.min(lo, heightAt(TOWN.x + x, TOWN.z + z) - h0);
    o.position.y += hc;
    if (plinth && hc - lo > 0.03) { const ph = hc - lo + 0.12; const p = new THREE.Mesh(new THREE.BoxGeometry((bb.max.x - bb.min.x) * 0.92, ph, (bb.max.z - bb.min.z) * 0.92), plinthMat); p.position.set(cx, hc - ph / 2 + 0.04, cz); t.add(p); } };
  for (const o of [...t.children]) { if (o === firs) firs.children.forEach(c => ground(c, false)); else ground(o, true); }
  t.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return t;
}
function bridge(root) {
  const g = new THREE.Group(); const wood = new THREE.MeshStandardMaterial({ color: '#8a6440', roughness: 0.9 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.0), wood); deck.position.y = 0.25; g.add(deck);
  for (const z of [-0.45, 0.45]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.06), wood); rail.position.set(0, 0.6, z); g.add(rail); for (const x of [-1.5, 0, 1.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.07), wood); p.position.set(x, 0.4, z); g.add(p); } }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(-5.4, WATER_Y + 0.2, -4.1); g.rotation.y = -0.45; root.add(g);
}
function stones(root) {
  const m = new THREE.MeshStandardMaterial({ color: '#a9a294', roughness: 1, flatShading: true });
  for (let i = 0; i < 40; i++) { const x = (hash(i, 31) - 0.5) * 38, z = (hash(i, 37) - 0.5) * 27; const h = heightAt(x, z); if (h < WATER_Y + 0.1) continue; const s = 0.12 + hash(i, 41) * 0.25; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), m); st.position.set(x, h + s * 0.3, z); st.scale.y = 0.6; st.rotation.y = i; st.castShadow = st.receiveShadow = true; root.add(st); }
}
function scatter(root) {
  const tuft = new THREE.ConeGeometry(0.06, 0.32, 4); const tm = new THREE.MeshStandardMaterial({ color: '#8fb050', flatShading: true });
  const n = 520; const inst = new THREE.InstancedMesh(tuft, tm, n); const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const s = new THREE.Vector3(); let k = 0;
  for (let i = 0; i < n * 3 && k < n; i++) {
    const x = (hash(i, 3) - 0.5) * 40, z = (hash(i, 9) - 0.5) * 29; const h = heightAt(x, z);
    if (h < WATER_Y + 0.15) continue; if (Math.hypot(x - TOWN.x, z - TOWN.z) < 4) continue;
    const sc = 0.6 + hash(i, 5) * 0.9; s.set(sc, sc, sc); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(i, 7) * 6);
    m.compose(new THREE.Vector3(x, h + 0.12 * sc, z), q, s); inst.setMatrixAt(k++, m);
    const c = new THREE.Color('#93b456'); c.offsetHSL((hash(i, 2) - 0.5) * 0.05, 0, (hash(i, 4) - 0.5) * 0.12); inst.setColorAt(k - 1, c);
  }
  inst.count = k; inst.receiveShadow = true; root.add(inst);
}

export function setupLight(scene, renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.16;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const hemi = new THREE.HemisphereLight('#fff6e6', '#71814c', 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe2b0', 2.4); sun.position.set(-14, 22, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 80; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun);
  // sky gradient
  const cv = document.createElement('canvas'); cv.width = 2; cv.height = 256; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#9fc4dc'); gr.addColorStop(0.55, '#e9e2cf'); gr.addColorStop(1, '#f3dcb8');
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex; scene.fog = new THREE.Fog('#e8dfc8', 55, 110);
  return { hemi, sun };
}

// What the town gets for each request, shown when the request is done (small, honest props on the hill).
export function buildGrowth(scene) {
  const out = []; const T = new THREE.Vector3(TOWN.x, heightAt(TOWN.x, TOWN.z), TOWN.z);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
  const add = (g, x, z) => { g.position.set(T.x + x, heightAt(T.x + x, T.z + z), T.z + z); g.visible = false; g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(g); out.push(g); return g; };
  // BLOG: a lit screen in a window
  { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.05), M('#cfe8ff', { emissive: '#9fd0ff', emissiveIntensity: 1.2 })); s.position.y = 1.0; g.add(s); const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), M('#555')); st.position.y = 0.45; g.add(st); add(g, 2.6, 1.3); }
  // CHATROOM: a hall with every window lit
  { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 1.0), M('#e2d6c2')); b.position.y = 0.4; g.add(b); for (const x of [-0.5, 0, 0.5]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.04), M('#ffe08a', { emissive: '#ffc84a', emissiveIntensity: 1.4 })); w.position.set(x, 0.45, 0.52); g.add(w); } add(g, -3.6, 2.4); }
  // BROADBAND: telegraph poles down the lane, with a cable
  { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6), M('#6a5038')); p.position.set(i * 1.9, 1.1, i * 1.3); g.add(p); const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), M('#6a5038')); arm.position.set(i * 1.9, 2.05, i * 1.3); g.add(arm); } add(g, 4.2, 3.0); }
  // VOICEMAIL: a phone mast
  { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 4.2, 6), M('#9aa0a8', { metalness: 0.4 })); m.position.y = 2.1; g.add(m); for (const a of [0, 2.1, 4.2]) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.3), M('#d8dce0')); pnl.position.set(Math.cos(a) * 0.2, 3.7, Math.sin(a) * 0.2); pnl.rotation.y = -a; g.add(pnl); } add(g, -1.6, -4.6); }
  // ATTACHMENT: a dish on the school
  { const g = new THREE.Group(); const d = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), M('#e8e8e8', { side: THREE.DoubleSide })); d.rotation.x = -1.0; d.position.y = 1.5; g.add(d); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 5), M('#888')); p.position.y = 1.2; g.add(p); add(g, 3.0, -0.4); }
  // BLACKBERRY: street lamps along the lane
  { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.6, 5), M('#2a2a2a')); p.position.set(i * 1.5, 0.8, -i * 0.4); g.add(p); const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), M('#fff2c0', { emissive: '#ffe08a', emissiveIntensity: 2 })); l.position.set(i * 1.5, 1.65, -i * 0.4); g.add(l); } add(g, -0.5, 3.6); }
  return out;
}
