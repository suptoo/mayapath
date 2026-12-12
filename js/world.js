// The four lands: village, shewra forest, sleeping palace, rakshasa lair.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from './chars.js';

export const HALF_Z = 9;

let seed = 1;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };

export const ENVS = {
  village: { sky: ['#0d1440', '#3b2f6b', '#c4624f'], fog: 0x2a2450, ground: '#5d6b32', path: '#a9784a', hemi: [0xaab8ff, 0x3a3020, 1.35], sun: [0xffd2a0, 1.7], moon: true, flies: 0xd8ff70 },
  forest:  { sky: ['#030a14', '#0c2a30', '#1f5248'], fog: 0x0d2a28, ground: '#22401f', path: '#54482f', hemi: [0x7fd8c0, 0x122010, 1.2], sun: [0xbfe8ff, 1.25], moon: true, flies: 0x8affc8 },
  palace:  { sky: ['#140b2e', '#47245c', '#d98a5a'], fog: 0x3a2350, ground: '#7a3b2e', path: '#d8c6a0', hemi: [0xffe0c0, 0x40202a, 1.4], sun: [0xffdcb0, 1.8], moon: true, flies: 0xffd070 },
  lair:    { sky: ['#0a0206', '#3a0712', '#8a1f14'], fog: 0x25070e, ground: '#2c181c', path: '#4a2a2a', hemi: [0xff9a80, 0x18060c, 1.15], sun: [0xff8a60, 1.5], moon: true, flies: 0xff5030 },
};

function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// আলপনা: the rice-paste floor art drawn at doorsteps and ritual places
export function alpana(radius, color = '#fff6e0') {
  const tex = canvasTexture(512, 512, (g) => {
    g.translate(256, 256);
    g.strokeStyle = g.fillStyle = color;
    g.lineWidth = 7;
    for (const r of [70, 150, 172, 236]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
    for (let i = 0; i < 12; i++) {
      g.save();
      g.rotate((i / 12) * Math.PI * 2);
      g.beginPath(); g.moveTo(0, -74); g.quadraticCurveTo(34, -112, 0, -146); g.quadraticCurveTo(-34, -112, 0, -74); g.stroke();
      g.beginPath(); g.arc(0, -204, 17, 0, 7); g.stroke();
      g.beginPath(); g.arc(0, -204, 6, 0, 7); g.fill();
      g.rotate(Math.PI / 12);
      g.beginPath(); g.arc(0, -196, 7, 0, 7); g.fill();
      g.restore();
    }
    g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.75, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  return m;
}

// static scenery is collected per material and merged, so a whole land costs a few draw calls
class Batch {
  constructor() { this.map = new Map(); }
  add(geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    if (!this.map.has(color)) this.map.set(color, []);
    this.map.get(color).push(g);
  }
  build(parent) {
    for (const [color, list] of this.map) {
      const mesh = new THREE.Mesh(mergeGeometries(list), toon(color, { side: THREE.DoubleSide }));
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      list.forEach((g) => g.dispose());
    }
  }
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 9);
const TAPER = new THREE.CylinderGeometry(0.6, 1, 1, 9);
const BALL = new THREE.SphereGeometry(1, 10, 7);
const CONE = new THREE.ConeGeometry(1, 1, 9);
const LEAF = new THREE.ConeGeometry(1, 1, 4).translate(0, 0.5, 0);

function palm(b, x, z, h) {          // তালগাছ
  const lean = rnd(-0.08, 0.08);
  b.add(TAPER, 0x5a3a22, x, h / 2, z, 0, 0, lean, 0.3, h, 0.3);
  const tx = x - Math.sin(lean) * h / 2;
  b.add(BALL, 0x3a2412, tx, h, z, 0, 0, 0, 0.45);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rnd(0, 0.4);
    b.add(LEAF, i % 2 ? 0x2f6b2c : 0x3f8032, tx, h, z, Math.PI / 2 - rnd(-0.2, 0.7), a, 0, 0.42, rnd(1.8, 2.6), 0.07);
  }
}
function banana(b, x, z) {           // কলাগাছ
  b.add(TAPER, 0x6d8a3a, x, 0.9, z, 0, 0, 0, 0.17, 1.8, 0.17);
  for (let i = 0; i < 6; i++) b.add(LEAF, 0x4f9a38, x, 1.6, z, rnd(0.4, 1.1), (i / 6) * Math.PI * 2, 0, 0.5, 1.7, 0.05);
}
function tree(b, x, z, s, leaf, trunk = 0x3d2a1e) {   // শেওড়া / বট with hanging roots
  b.add(TAPER, trunk, x, 1.7 * s, z, 0, rnd(0, 6), rnd(-0.08, 0.08), 0.55 * s, 3.4 * s, 0.55 * s);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rnd();
    b.add(CYL, trunk, x + Math.cos(a) * 0.7 * s, 3.1 * s, z + Math.sin(a) * 0.7 * s, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9, 0.14 * s, 1.8 * s, 0.14 * s);
    b.add(CYL, trunk, x + Math.cos(a) * 1.3 * s, 1.9 * s, z + Math.sin(a) * 1.3 * s, 0, 0, 0, 0.035, 3.6 * s, 0.035);
  }
  for (let i = 0; i < 9; i++) b.add(BALL, i % 3 ? leaf : leaf + 0x0a1408, x + rnd(-1.8, 1.8) * s, rnd(3.6, 5) * s, z + rnd(-1.8, 1.8) * s, 0, 0, 0, rnd(0.8, 1.5) * s, rnd(0.55, 1) * s, rnd(0.8, 1.5) * s);
}
function hut(b, x, z, ry) {          // বাংলার দোচালা ঘর: curved thatched roof
  const c = Math.cos(ry), s = Math.sin(ry);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const put = (geo, col, lx, y, lz, rx, sx, sy, sz, rz = 0) => { const [px, pz] = at(lx, lz); b.add(geo, col, px, y, pz, rx, ry, rz, sx, sy, sz); };
  put(BOX, 0x8a5a3a, 0, 0.15, 0, 0, 4.4, 0.3, 3.2);                       // মাটির দাওয়া
  put(BOX, 0xc08552, 0, 1.25, -0.2, 0, 3.6, 2, 2.4);
  put(BOX, 0x3a1f12, 0, 1.0, 1.02, 0, 0.8, 1.5, 0.06);
  for (const lx of [-1.15, 1.15]) put(BOX, 0x2a1a12, lx, 1.4, 1.02, 0, 0.55, 0.55, 0.06);
  for (let i = 0; i <= 8; i++) {                                           // bowed ridge built from slats
    const t = i / 8 - 0.5, lift = -t * t * 1.5;
    for (const side of [-1, 1]) put(BOX, i % 2 ? 0xb8933f : 0xa5822f, t * 4.6, 2.85 + lift, side * 0.82 - 0.2, side * 0.62, 0.58, 0.14, 2.15, -t * 0.55);
    put(CYL, 0x6b4a1c, t * 4.6, 3.45 + lift, -0.2, 0, 0.1, 0.6, 0.1, Math.PI / 2 - t * 0.55);
  }
  for (const lx of [-1.7, 1.7]) put(CYL, 0x5a3a1e, lx, 1.2, 1.45, 0, 0.08, 2, 0.08);
  for (let i = 0; i < 9; i++) put(BALL, 0xfff2d8, -1.6 + i * 0.4, 0.33, 1.55, 0, 0.07, 0.01, 0.07);
}
function temple(b, x, z) {           // টেরাকোটা আটচালা মন্দির
  b.add(BOX, 0x8f3f2a, x, 0.3, z, 0, 0, 0, 7, 0.6, 5);
  b.add(BOX, 0xb4553a, x, 2.1, z, 0, 0, 0, 5.4, 3, 3.6);
  for (let i = -1; i <= 1; i++) {
    b.add(BOX, 0x2e120c, x + i * 1.5, 1.6, z + 1.82, 0, 0, 0, 0.9, 1.9, 0.06);
    b.add(BALL, 0x2e120c, x + i * 1.5, 2.55, z + 1.79, 0, 0, 0, 0.45, 0.4, 0.06);
  }
  for (let i = 0; i < 14; i++) for (const y of [3.25, 3.5]) b.add(BOX, (i + (y > 3.3)) % 2 ? 0xd9804f : 0x7a2f20, x - 2.5 + i * 0.385, y, z + 1.84, 0, 0, 0, 0.28, 0.17, 0.05);
  for (const [w, y, h] of [[6.4, 4.2, 1.2], [3.6, 6, 1.1]]) {
    b.add(CONE, 0x6e2a1e, x, y, z, 0, Math.PI / 4, 0, w * 0.72, h, w * 0.52);
    if (w > 4) b.add(BOX, 0xb4553a, x, 5.05, z, 0, 0, 0, 2.6, 1.1, 1.9);
  }
  b.add(BALL, 0xf6c945, x, 6.75, z, 0, 0, 0, 0.26);
  b.add(CONE, 0xf6c945, x, 7.15, z, 0, 0, 0, 0.09, 0.7, 0.09);
}
function column(b, x, z) {
  b.add(BOX, 0x9a6a50, x, 0.25, z, 0, 0, 0, 1.3, 0.5, 1.3);
  b.add(CYL, 0xe4d3b0, x, 2.4, z, 0, 0, 0, 0.38, 3.9, 0.38);
  for (const y of [0.75, 4.1]) b.add(CYL, 0xc4121f, x, y, z, 0, 0, 0, 0.45, 0.25, 0.45);
  b.add(BOX, 0xf6c945, x, 4.5, z, 0, 0, 0, 1.2, 0.3, 1.2);
}

export function buildWorld(scene, chapter) {
  seed = 7 + chapter.id * 131;
  const env = ENVS[chapter.env];
  const root = new THREE.Group();
  scene.add(root);
  const b = new Batch();
  const L = chapter.length;
  const lights = [], glows = [];

  scene.background = canvasTexture(4, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    env.sky.forEach((c, i) => gr.addColorStop([0, 0.55, 1][i], c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  scene.fog = new THREE.Fog(env.fog, 26, 70);

  // ground with a winding earthen path
  const ground = canvasTexture(2048, 512, (g, w, h) => {
    g.fillStyle = env.ground; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,220,.07)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(2, 9), rnd(2, 5)); }
    g.strokeStyle = env.path; g.lineCap = 'round';
    for (const [width, alpha] of [[120, 0.5], [86, 1]]) {
      g.globalAlpha = alpha; g.lineWidth = width;
      g.beginPath();
      for (let x = 0; x <= w; x += 32) g.lineTo(x, h / 2 + Math.sin(x * 0.009) * 34);
      g.stroke();
    }
    g.globalAlpha = 1;
    if (chapter.env === 'palace') {
      g.strokeStyle = 'rgba(60,20,20,.35)'; g.lineWidth = 3;
      for (let x = 0; x < w; x += 42) { g.beginPath(); g.moveTo(x, h / 2 - 90); g.lineTo(x, h / 2 + 90); g.stroke(); }
    }
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L + 60, 70), toon(0xffffff, { map: ground }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(L / 2, 0, -8);
  floor.receiveShadow = true;
  root.add(floor);

  const lantern = (x, z) => {
    b.add(CYL, 0x4a2a14, x, 0.6, z, 0, 0, 0, 0.07, 1.2, 0.07);
    b.add(BALL, 0x8a4a20, x, 1.22, z, 0, 0, 0, 0.24, 0.12, 0.24);
    glows.push([x, 1.45, z]);
  };

  // small stuff near the walking area
  for (let i = 0; i < L * 4; i++) {
    const x = rnd(-6, L + 8), z = (rnd() < 0.5 ? -1 : 1) * rnd(2.2, 14);
    if (chapter.env === 'palace') { if (Math.abs(z) > HALF_Z + 1) b.add(BALL, 0x35602c, x, 0.3, z, 0, 0, 0, rnd(0.3, 0.7)); }
    else if (chapter.env === 'lair') b.add(rnd() < 0.3 ? BALL : CYL, rnd() < 0.3 ? 0xd8ccb0 : 0x4a3038, x, 0.08, z, rnd(0, 3), rnd(0, 3), 1.57, rnd(0.05, 0.14), rnd(0.1, 0.5), rnd(0.05, 0.14));
    else for (let k = 0; k < 3; k++) b.add(LEAF, chapter.env === 'forest' ? 0x2a5a2a : 0x7a8a34, x + rnd(-0.3, 0.3), 0, z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0, 3), rnd(-0.3, 0.3), 0.05, rnd(0.2, 0.55), 0.02);
  }

  if (chapter.env === 'village') {
    for (let x = 4; x < L - 16; x += 13) hut(b, x + rnd(-1, 1), -13 - rnd(0, 3), rnd(-0.3, 0.3));
    for (let x = -4; x < L + 10; x += 5.5) { if (rnd() < 0.75) palm(b, x + rnd(-2, 2), -19 - rnd(0, 7), rnd(5.5, 9)); if (rnd() < 0.5) banana(b, x + rnd(-2, 2), -10.4 - rnd(0, 0.8)); }
    for (let x = 8; x < L - 14; x += 17) { lantern(x, -8.6); lantern(x + 7, 8.8); lights.push([x, 2.2, -8, 0xffa040]); }
    for (let x = 0; x < L; x += 1.1) b.add(CYL, 0x8a6a30, x, 0.45, -9.8, 0, 0, rnd(-0.1, 0.1), 0.05, 0.9, 0.05);
    temple(b, 30, -18);
    tree(b, L - 6, -10, 1.9, 0x27522a);
    for (const x of [6, 36, 62]) { const a = alpana(1.7); a.position.set(x, 0.03, -6); root.add(a); }
  } else if (chapter.env === 'forest') {
    for (let x = -6; x < L + 12; x += 3.4) {
      tree(b, x + rnd(-1.5, 1.5), -12 - rnd(0, 4), rnd(0.9, 1.35), 0x163a26);
      tree(b, x + rnd(-1.5, 1.5), -20 - rnd(0, 5), rnd(1.2, 1.9), 0x0f2a22);
      if (rnd() < 0.18) tree(b, x, 14 + rnd(0, 3), rnd(0.5, 0.7), 0x122c1c);
    }
    for (let i = 0; i < 40; i++) {                       // গোল গোল ব্যাঙের ছাতা
      const x = rnd(0, L), z = (rnd() < 0.5 ? -1 : 1) * rnd(8.6, 10);
      b.add(CYL, 0xe8dcc0, x, 0.14, z, 0, 0, 0, 0.05, 0.28, 0.05);
      b.add(BALL, 0xc4553a, x, 0.3, z, 0, 0, 0, 0.2, 0.1, 0.2);
    }
    tree(b, 45, -10, 1.6, 0x2a5a34, 0x4a3424);          // ব্রহ্মদৈত্যের বেলগাছ
    hut(b, 68, -11.5, 0.15);
    for (let x = 6; x < L; x += 19) { lantern(x, -8.8); lights.push([x, 2, -7.5, 0x60ffb0]); }
  } else if (chapter.env === 'palace') {
    for (let x = 0; x < L + 4; x += 6) { column(b, x, -10); if (x % 12 === 0) column(b, x + 3, 10.6 + 3); }
    for (let x = -4; x < L + 8; x += 1.5) {
      b.add(BOX, 0x9a4a38, x, 2.6, -13.5, 0, 0, 0, 1.5, 5.2, 1);
      b.add(BOX, 0xd8b070, x, 5.45, -13.5, 0, 0, 0, 0.8, 0.55, 1.1);
    }
    for (let x = 3; x < L; x += 6) {                     // খিলান
      b.add(BOX, 0x3a1420, x, 1.6, -12.98, 0, 0, 0, 2.2, 3.2, 0.06);
      b.add(BALL, 0x3a1420, x, 3.2, -12.98, 0, 0, 0, 1.1, 0.9, 0.06);
      lantern(x, -12.2);
    }
    for (const x of [18, 46, 66]) { const a = alpana(3.2, '#fff1c8'); a.position.set(x, 0.03, 0); root.add(a); }
    for (let x = 14; x < L; x += 18) lights.push([x, 3, -9, 0xffb050]);
    for (const [x, z] of [[30, -7.8], [58, 7.8]]) {      // ঘুমন্ত হাতি
      b.add(BALL, 0x7a7486, x, 1.1, z, 0, 0, 0, 1.7, 1.15, 1.2);
      b.add(BALL, 0x7a7486, x + 1.7, 1.0, z, 0, 0, 0, 0.8);
      b.add(TAPER, 0x6a6476, x + 2.4, 0.45, z, 0, 0, 0.7, 0.24, 1.3, 0.24);
      for (const s of [-1, 1]) b.add(BALL, 0x8a8496, x + 1.5, 1.1, z + s * 0.75, 0, 0, 0, 0.18, 0.7, 0.55);
    }
    const bed = [91.5, -0.5];                            // রাজকন্যার সোনার পালঙ্ক
    b.add(BOX, 0xd8a62c, bed[0], 0.55, bed[1], 0, 0, 0, 1.7, 0.35, 3);
    b.add(BOX, 0xc4121f, bed[0], 0.8, bed[1], 0, 0, 0, 1.55, 0.2, 2.8);
    b.add(BALL, 0xfff0d8, bed[0], 0.98, bed[1] - 1.05, 0, 0, 0, 0.5, 0.18, 0.3);
    for (const sx of [-0.8, 0.8]) for (const sz of [-1.45, 1.45]) b.add(CYL, 0xf6c945, bed[0] + sx, 1.3, bed[1] + sz, 0, 0, 0, 0.07, 2.6, 0.07);
    b.add(BOX, 0x7a0a2a, bed[0], 2.65, bed[1], 0, 0, 0, 1.9, 0.14, 3.2);
  } else {
    for (let x = -6; x < L + 12; x += 3) {
      b.add(CONE, 0x2a0e16, x + rnd(-1, 1), 2, -13 - rnd(0, 3), 0, rnd(0, 3), rnd(-0.15, 0.15), rnd(1.2, 2.4), rnd(4, 9), rnd(1.2, 2.4));
      b.add(CONE, 0x1a060c, x + rnd(-1, 1), 4, -22 - rnd(0, 6), 0, rnd(0, 3), 0, rnd(2, 4), rnd(9, 16), rnd(2, 4));
    }
    for (let x = 6; x < L; x += 11) {                    // হাড়ের পাহাড়
      const z = -9.8 - rnd(0, 1);
      for (let i = 0; i < 22; i++) b.add(rnd() < 0.3 ? BALL : CYL, 0xd8ccb0, x + rnd(-1.4, 1.4), rnd(0.1, 1), z + rnd(-0.6, 0.6), rnd(0, 3), rnd(0, 3), rnd(0, 3), rnd(0.09, 0.24), rnd(0.2, 0.8), rnd(0.09, 0.24));
      lantern(x + 4, -8.8);
      lights.push([x + 4, 2, -7, 0xff3020]);
    }
    const pond = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshPhongMaterial({ color: 0x05080f, specular: 0xff5040, shininess: 90 }));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(54, 0.04, -7);
    pond.scale.set(1.3, 0.8, 1);
    root.add(pond);
    for (let i = 0; i < 16; i++) {                       // দিঘির পদ্ম
      const a = rnd(0, 6.3), r = rnd(0.5, 5.6);
      const x = 54 + Math.cos(a) * r * 1.2, z = -7 + Math.sin(a) * r * 0.65;
      b.add(CYL, 0x1f5a3a, x, 0.08, z, 0, 0, 0, rnd(0.25, 0.5), 0.03, rnd(0.25, 0.5));
      if (i % 2) for (let k = 0; k < 6; k++) b.add(LEAF, 0xd8306a, x, 0.1, z, 0.75, (k / 6) * Math.PI * 2, 0, 0.11, 0.34, 0.05);
    }
  }
  b.build(root);

  // moon
  const moon = new THREE.Mesh(new THREE.CircleGeometry(3, 40), new THREE.MeshBasicMaterial({ color: chapter.env === 'lair' ? 0xff6a4a : 0xfff4cc, fog: false }));
  root.add(moon);

  // lamp flames and fireflies
  const flameMat = new THREE.MeshBasicMaterial({ color: chapter.env === 'forest' ? 0x9affc0 : 0xffc24a });
  const flames = glows.map(([x, y, z]) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 7), flameMat);
    f.position.set(x, y, z);
    root.add(f);
    return f;
  });
  const flyPos = new Float32Array(220 * 3);
  for (let i = 0; i < 220; i++) flyPos.set([rnd(0, L), rnd(0.3, 4), rnd(-13, 9)], i * 3);
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({ color: env.flies, size: 0.11, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  root.add(flies);

  // a few real point lights follow the hero from lamp to lamp
  const pool = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa040, 0, 16, 1.6); root.add(l); return l; });

  return {
    env, root,
    update(t, focusX) {
      moon.position.set(focusX + 16, 15, -42);
      flames.forEach((f, i) => f.scale.set(1, 0.85 + 0.25 * Math.sin(t * 11 + i * 2), 1));
      flies.position.y = Math.sin(t * 0.7) * 0.3;
      flies.position.x = Math.sin(t * 0.23) * 0.8;
      const near = [...lights].sort((a, c) => Math.abs(a[0] - focusX) - Math.abs(c[0] - focusX));
      pool.forEach((l, i) => {
        const src = near[i];
        if (!src) { l.intensity = 0; return; }
        l.position.set(src[0], src[1], src[2]);
        l.color.setHex(src[3]);
        l.intensity = 14 + Math.sin(t * 9 + i) * 2;
      });
    },
    dispose() {
      scene.remove(root);
      root.traverse((o) => { if (o.isMesh || o.isPoints) o.geometry.dispose(); });
    },
  };
}
