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
  const c = new THREE.Group(); const k = opts.blobs || 5;
  for (let i = 0; i < k; i++) { const r = (opts.r || 0.8) * (0.7 + R() * 0.5); const b = mesh(new THREE.IcosahedronGeometry(r, 1), M(color)); b.position.set((R() - 0.5) * (opts.w || 1.2), (R() - 0.2) * (opts.hh || 0.8), (R() - 0.5) * (opts.d || 0.9)); c.add(b); }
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
  else if (kind === 'tree-willow') { g.add(trunk(1.5, 0.2, '#6a5a44')); can = new THREE.Group(); const top = canopy('#a8c46a', R, { blobs: 4, r: 0.6, w: 1.2, hh: 0.3 }); can.add(top); for (let i = 0; i < 26; i++) { const a = R() * Math.PI * 2, r = 0.5 + R() * 0.7; const len = 0.9 + R() * 0.8; const s = mesh(new THREE.BoxGeometry(0.05, len, 0.05), M('#a8c46a')); s.position.set(Math.cos(a) * r, -len / 2 + 0.2, Math.sin(a) * r * 0.8); can.add(s); } can.position.y = 1.9; }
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

function animal(kind, R) {
  const g = new THREE.Group(); let upd;
  if (kind === 'bird-kingfisher') {
    const perch = mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.6, 5), M('#5a4430')); perch.rotation.z = Math.PI / 2.4; perch.position.set(0, 0.5, 0); g.add(perch);
    const b = birdBody('#1a8fd0', '#e8782a', 0.9, '#1a1a1a', 0.12); b.position.set(0.2, 0.95, 0); g.add(b);
    upd = (t, life, away) => { const dive = Math.max(0, Math.sin(t * 0.7) - 0.92) * 12; b.position.y = 0.95 - dive * 0.5 + away * 3; b.position.x = 0.2 + away * 6; b.rotation.z = -dive * 0.8; b.userData.wings.forEach((w, i) => w.rotation.x = (dive > 0 || away > 0 ? Math.sin(t * 40) * 0.8 : 0) * (i ? -1 : 1)); };
  } else if (kind === 'bird-wren') {
    const log = mesh(new THREE.CylinderGeometry(0.15, 0.18, 1.0, 7), M('#6a5038')); log.rotation.z = Math.PI / 2; log.position.y = 0.15; g.add(log);
    const b = birdBody('#8a5a32', '#c09a70', 0.6, '#4a3a2a', 0.1); b.position.set(0, 0.42, 0); b.children[4].rotation.z = 1.0; g.add(b);
    upd = (t, life, away) => { const hop = Math.abs(Math.sin(t * 3.1)) * 0.08; b.position.set(Math.sin(t * 0.5) * 0.3 + away * 5, 0.42 + hop + away * 2.5, 0); b.rotation.y = Math.sin(t * 0.5) > 0 ? 0 : Math.PI; };
  } else if (kind === 'bird-magpie') {
    const post = mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), M('#6a5038')); post.position.y = 0.4; g.add(post);
    const b = birdBody('#1a1e2a', '#f2f2ee', 0.9, '#1a1a1a', 0.45); b.position.set(0, 0.95, 0); g.add(b);
    upd = (t, life, away) => { b.rotation.y = Math.sin(t * 0.4) * 0.8; b.position.set(away * 6, 0.95 + away * 3, 0); b.userData.wings.forEach((w, i) => w.rotation.x = away > 0 ? Math.sin(t * 30) * (i ? -1 : 1) : 0); };
  } else if (kind === 'bird-lark') {
    const b = birdBody('#a8865a', '#d8c0a0', 0.7, '#5a4a3a', 0.14); g.add(b);
    upd = (t, life, away) => { b.position.set(Math.sin(t * 0.3) * 0.6 + away * 4, 3.6 + Math.sin(t * 1.7) * 0.25 + away * 4, 0); b.userData.wings.forEach((w, i) => w.rotation.x = Math.sin(t * 22) * 0.9 * (i ? -1 : 1)); };
  } else if (kind === 'bird-heron') {
    const b = new THREE.Group();
    for (const sz of [-0.06, 0.06]) { const leg = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.8, 4), M('#a89a6a')); leg.position.set(0, 0.4, sz); b.add(leg); }
    const body = mesh(new THREE.SphereGeometry(0.22, 8, 6), M('#9aa4b2')); body.scale.set(1.5, 0.9, 0.9); body.position.y = 0.95; b.add(body);
    const neck = mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.6, 5), M('#c4ccd4')); neck.position.set(0.25, 1.25, 0); neck.rotation.z = -0.35; b.add(neck);
    const head = mesh(new THREE.SphereGeometry(0.07, 6, 5), M('#e8ecef')); head.position.set(0.36, 1.55, 0); b.add(head);
    const bk = mesh(new THREE.ConeGeometry(0.025, 0.3, 5), M('#d8a83a')); bk.rotation.z = -Math.PI / 2; bk.position.set(0.53, 1.55, 0); b.add(bk);
    const crest = mesh(new THREE.BoxGeometry(0.18, 0.015, 0.015), M('#1a1a1a')); crest.position.set(0.24, 1.6, 0); crest.rotation.z = 0.3; b.add(crest);
    g.add(b);
    upd = (t, life, away) => { b.position.set(away * 7, away * 4, 0); head.position.y = 1.55 + Math.max(0, Math.sin(t * 0.3) - 0.9) * -2; };
  } else if (kind === 'otter') {
    const b = new THREE.Group(); const body = mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 8), M('#5a3e24')); body.rotation.z = Math.PI / 2; b.add(body);
    const head = mesh(new THREE.SphereGeometry(0.11, 8, 6), M('#6a4a2c')); head.position.set(0.38, 0.05, 0); b.add(head);
    const muzzle = mesh(new THREE.SphereGeometry(0.06, 6, 5), M('#c8b090')); muzzle.position.set(0.47, 0.02, 0); b.add(muzzle);
    const tail = mesh(new THREE.ConeGeometry(0.06, 0.45, 5), M('#5a3e24')); tail.rotation.z = Math.PI / 2; tail.position.set(-0.5, 0, 0); b.add(tail);
    g.add(b);
    upd = (t, life, away) => { const a = t * 0.5; b.position.set(Math.cos(a) * 1.0 + away * 8, WATER_Y - g.position.y + 0.04 + Math.sin(t * 3) * 0.02, Math.sin(a) * 0.5); b.rotation.y = -a - Math.PI / 2; };
  } else if (kind === 'fish') {
    const school = []; for (let i = 0; i < 9; i++) { const f = mesh(new THREE.ConeGeometry(0.05, 0.22, 5), M('#9ab8b0', { roughness: 0.3, metalness: 0.2 })); f.rotation.z = Math.PI / 2; f.userData.o = [R() * 6, 0.3 + R() * 0.6, (R() - 0.5) * 0.4]; g.add(f); school.push(f); }
    upd = (t, life, away) => { school.forEach((f, i) => { const [p, r, dz] = f.userData.o; const a = t * 0.8 + p; f.position.set(Math.cos(a) * r * 1.6 + away * 8, WATER_Y - g.position.y - 0.1, Math.sin(a) * r * 0.7 + dz); f.rotation.y = -a; }); };
  } else if (kind === 'newt') {
    const b = new THREE.Group(); const body = mesh(new THREE.CapsuleGeometry(0.05, 0.25, 4, 6), M('#5a4a3a')); body.rotation.z = Math.PI / 2; b.add(body);
    const belly = mesh(new THREE.CapsuleGeometry(0.045, 0.22, 4, 6), M('#e06a1a')); belly.rotation.z = Math.PI / 2; belly.position.y = -0.02; b.add(belly);
    const tail = mesh(new THREE.ConeGeometry(0.04, 0.3, 4), M('#5a4a3a')); tail.rotation.z = Math.PI / 2; tail.position.x = -0.28; b.add(tail);
    b.scale.setScalar(1.6); g.add(b); upd = (t, life, away) => { b.position.set(Math.sin(t * 0.4) * 0.4 + away * 4, 0.06, away * 2); b.rotation.y = Math.cos(t * 0.4) > 0 ? 0 : Math.PI; };
  } else if (kind === 'cygnet') {
    const kids = []; for (let i = 0; i < 3; i++) { const k = new THREE.Group(); const body = mesh(new THREE.SphereGeometry(0.16, 8, 6), M('#a49e92')); body.scale.set(1.3, 0.8, 1); k.add(body); const nk = mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.22, 5), M('#a49e92')); nk.position.set(0.14, 0.14, 0); k.add(nk); const hd = mesh(new THREE.SphereGeometry(0.06, 6, 5), M('#9a948a')); hd.position.set(0.17, 0.26, 0); k.add(hd); const bk = mesh(new THREE.ConeGeometry(0.02, 0.07, 4), M('#3a3a3a')); bk.rotation.z = -Math.PI / 2; bk.position.set(0.24, 0.25, 0); k.add(bk); g.add(k); kids.push(k); }
    upd = (t, life, away) => { kids.forEach((k, i) => { const a = t * 0.25 - i * 0.35; k.position.set(Math.cos(a) * 1.0 + away * 8, WATER_Y - g.position.y + 0.06, Math.sin(a) * 0.6); k.rotation.y = -a - Math.PI / 2; }); };
  } else if (kind === 'adder') {
    const pts = []; for (let i = 0; i < 30; i++) { const a = i / 29 * Math.PI * 3.2; const r = 0.42 - i / 29 * 0.3; pts.push(new THREE.Vector3(Math.cos(a) * r, 0.05 + i * 0.002, Math.sin(a) * r)); }
    const curve = new THREE.CatmullRomCurve3(pts); const tube = mesh(new THREE.TubeGeometry(curve, 60, 0.05, 6), M('#7a7448'));
    g.add(tube); const zz = []; for (let i = 2; i < 28; i += 2) { const p = curve.getPoint(i / 29); const d = mesh(new THREE.BoxGeometry(0.06, 0.02, 0.06), M('#2a2618')); d.position.copy(p); d.position.y += 0.045; d.rotation.y = i; g.add(d); zz.push(d); }
    const hd = mesh(new THREE.SphereGeometry(0.07, 6, 5), M('#7a7448')); hd.position.copy(pts[29]).add(new THREE.Vector3(0, 0.03, 0)); hd.scale.set(1.3, 0.7, 1); g.add(hd);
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

// Build the model for one word; returns a controller with update(t), setLife(target) and kill().
export function buildCreature(word, kind, seed) {
  const R = rnd(seed + 1);
  let c;
  if (kind.startsWith('flower-')) c = flower(kind, R);
  else if (kind.startsWith('tree-')) c = tree(kind, R);
  else if (['bird-kingfisher', 'bird-wren', 'bird-magpie', 'bird-lark', 'bird-heron', 'otter', 'fish', 'newt', 'cygnet', 'adder'].includes(kind)) c = animal(kind, R);
  else c = misc(kind, R);
  const leaves = kind.startsWith('animal') ? false : true;
  const mobile = /^(bird-|otter|fish|newt|cygnet|adder)/.test(kind) || kind === 'nectar';
  const ctrl = {
    group: c.g, kind, life: 1, away: 0, dead: false, mobile,
    update(t, dt) {
      if (this.dead) { if (mobile) this.away = Math.min(1.2, this.away + dt * 0.35); else this.life = Math.max(0, this.life - dt * 0.5); }
      c.update(t, mobile ? 1 : this.life, mobile ? this.away * this.away : 0);
      if (!mobile && this.dead) {
        // grey and brown out the living colours
        c.g.traverse(o => { if (o.isMesh && o.userData.base) o.material.color.copy(o.userData.base).lerp(o.userData.leaf ? DEAD_PLANT : GREY, 1 - this.life); });
      }
      if (mobile && this.away > 1.1) c.g.visible = false;
    },
    kill() { this.dead = true; },
  };
  return ctrl;
}
