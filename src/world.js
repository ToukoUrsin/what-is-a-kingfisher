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
function house(w, h, d, wall, roof) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: wall, roughness: 0.9 })); b.position.y = h / 2; b.castShadow = b.receiveShadow = true; g.add(b);
  const r = prism(w + 0.2, h * 0.7, d + 0.2, roof); r.position.y = h; r.castShadow = true; g.add(r);
  const win = new THREE.MeshStandardMaterial({ color: '#f6d98a', emissive: '#f2c060', emissiveIntensity: 0.15 });
  for (const sx of [-w / 4, w / 4]) { const wi = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h * 0.22, 0.04), win); wi.position.set(sx, h * 0.55, d / 2 + 0.01); g.add(wi); g.userData.windows = (g.userData.windows || []).concat(wi); }
  return g;
}
function buildTown() {
  const t = new THREE.Group(); t.name = 'town';
  const specs = [[-2.2, 0.6, 1.3, 1.1, 1.0, '#efe3cf', '#9a4a3a'], [-0.4, 1.4, 1.1, 0.9, 1.0, '#e9dcc4', '#5a5f6a'], [1.6, 0.4, 1.4, 1.0, 1.1, '#f1e6d4', '#8a4a3a'],
    [0.2, -1.4, 1.2, 1.0, 1.0, '#e6d6bc', '#6a5048'], [2.4, -1.6, 1.0, 0.9, 0.9, '#efe4d2', '#9a5a40'], [-2.0, -1.8, 1.2, 1.1, 1.0, '#e8ddc8', '#7a4a3a']];
  for (const [x, z, w, h, d, wall, roof] of specs) { const hs = house(w, h, d, wall, roof); hs.position.set(x, 0, z); hs.rotation.y = (x * 0.3) % 0.6; t.add(hs); }
  // church with spire
  const ch = new THREE.Group();
  const nave = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 2.2), new THREE.MeshStandardMaterial({ color: '#d8ccb4', roughness: 0.9 })); nave.position.y = 0.7; nave.castShadow = true; ch.add(nave);
  const rf = prism(1.35, 0.9, 2.3, '#5a5f6a'); rf.position.y = 1.4; ch.add(rf);
  const tw = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.6, 0.8), new THREE.MeshStandardMaterial({ color: '#d2c6ae', roughness: 0.9 })); tw.position.set(0, 1.3, 1.4); tw.castShadow = true; ch.add(tw);
  const sp = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.8, 4), new THREE.MeshStandardMaterial({ color: '#4a5058', roughness: 0.7 })); sp.position.set(0, 3.5, 1.4); sp.rotation.y = Math.PI / 4; sp.castShadow = true; ch.add(sp);
  ch.position.set(-0.6, 0, -3.4); t.add(ch);
  // school: low long building with a bell
  const sc = house(2.4, 0.9, 1.1, '#f0e2c6', '#7a3a2a'); sc.position.set(3.4, 0, -0.2); sc.rotation.y = -0.4; sc.name = 'school'; t.add(sc);
  // noticeboard
  const nb = new THREE.Group(); nb.name = 'noticeboard';
  const post = new THREE.MeshStandardMaterial({ color: '#5a3a22' });
  for (const sx of [-0.45, 0.45]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), post); p.position.set(sx, 0.55, 0); nb.add(p); }
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.06), new THREE.MeshStandardMaterial({ color: '#7a5232' })); board.position.y = 1.0; nb.add(board);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshStandardMaterial({ color: '#f6f0e0' })); paper.position.set(0, 1.0, 0.04); nb.add(paper);
  nb.position.set(1.4, 0, 2.6); nb.rotation.y = 0.5; t.add(nb);
  // little trees around the town
  for (const [x, z] of [[-3.2, 1.6], [3.8, 2.2], [-3.4, -3.2]]) { const tr = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 6), new THREE.MeshStandardMaterial({ color: '#4f7f3a', flatShading: true })); tr.position.set(x, 0.7, z); tr.castShadow = true; t.add(tr); }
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
