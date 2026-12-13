import { photoRock, photoGround, rockDoor, caveMouth, caveVault } from './cave.js';
import { forest, hut, undergrowth, kadamTree, forestGround, forestPath, stonePath } from './forest.js';
// Natural, physically based 3D worlds for all three chapters:
// 1. Patalpuri (moonlit mountain foothills, wet cavern & carved subterranean palace)
// 2. Seven Seas (churning moonlit ocean with whitecaps, timber ships, basalt sea-stacks & sandy Jhantua shore)
// 3. Jhantua Forest & Mayapuri (Bengali forest trail, mud-and-thatch huts, ancient Kadam-tola & marble royal courtyard)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  RockPile, rockMaterial, groundMaterial, grassField, addTree, doorMaterial,
  stoneTextures, realMaterial, surfaceMaterial, addPalm, addBanyanTree, addBananaPlant,
  fernsAndShrubs, fbm, rand, reseed,
} from './nature.js';

export const HALF_Z = 9;

export function halfWidth(chapter, x) {
  const door = chapter.gates?.door;
  if (door != null && Math.abs(x - door - 0.5) < 1.8) return 3.6;
  if (!chapter.decks) return HALF_Z;
  const d = chapter.decks.find((p) => x >= p[0] && x < p[1]);
  return d ? d[2] - 0.4 : 2;
}

let seed = 1;
const rnd = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
};

export const ENVS = {
  patal:    { sky: ['#020510', '#0a1630', '#1d3050'], fog: 0x0b1222, ground: '#2e1e24', path: '#5a3c34', hemi: [0xa6b8e6, 0x2c2018, 1.25], sun: [0xd2dfff, 2.5], flies: 0xff9248, moon: false },
  sea:      { sky: ['#040918', '#112a52', '#4a628e'], fog: 0x102542, ground: '#6a4424', path: '#7a5430', hemi: [0xb4d2ff, 0x162640, 1.4], sun: [0xe2eeff, 1.9], flies: 0xa6e2ff, moon: true },
  mayapuri: { sky: ['#080924', '#281c58', '#9e5c8e'], fog: 0x211844, ground: '#294830', path: '#8e7050', hemi: [0xdcc8ff, 0x243420, 1.4], sun: [0xffe0ee, 1.85], flies: 0xffb2ea, moon: true },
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

// আলপনা: traditional Bengali rice-paste floor art drawn at doorsteps, kadam-tola and royal mandaps
export function alpana(radius, color = '#fff6e0') {
  const tex = canvasTexture(512, 512, (g) => {
    g.translate(256, 256);
    g.strokeStyle = g.fillStyle = color;
    g.lineCap = 'round';
    g.lineWidth = 6;
    for (const r of [56, 74, 150, 172, 232, 244]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    for (let i = 0; i < 16; i++) {
      g.save();
      g.rotate((i / 16) * Math.PI * 2);
      g.beginPath();
      g.moveTo(0, -76);
      g.quadraticCurveTo(28, -112, 0, -146);
      g.quadraticCurveTo(-28, -112, 0, -76);
      g.stroke();
      g.beginPath(); g.arc(0, -202, 15, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(0, -202, 5.5, 0, Math.PI * 2); g.fill();
      g.rotate(Math.PI / 16);
      g.beginPath(); g.arc(0, -196, 5, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // Central lotus mandala
    for (let i = 0; i < 8; i++) {
      g.save();
      g.rotate((i / 8) * Math.PI * 2);
      g.beginPath(); g.moveTo(0, -12); g.quadraticCurveTo(14, -34, 0, -52); g.quadraticCurveTo(-14, -34, 0, -12); g.fill();
      g.restore();
    }
    g.beginPath(); g.arc(0, 0, 14, 0, Math.PI * 2); g.fill();
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.78, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.035;
  return m;
}

// Static scenery batched by physical material (stone, wood, mud, thatch, terracotta, iron, gold)
class Batch {
  constructor() { this.map = new Map(); }
  add(geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, kind = '') {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.uv) {
      // Ensure procedural cones/spheres have valid UVs for textured PBR materials
      const cnt = g.attributes.position.count;
      const uvs = new Float32Array(cnt * 2);
      for (let i = 0; i < cnt; i++) {
        uvs[i * 2] = g.attributes.position.getX(i) * 0.5 + 0.5;
        uvs[i * 2 + 1] = g.attributes.position.getY(i) * 0.5 + 0.5;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(sx, sy, sz)
    ));
    const key = `${kind}:${color}`;
    if (!this.map.has(key)) this.map.set(key, { color, kind, list: [] });
    this.map.get(key).list.push(g);
  }
  build(parent) {
    for (const { color, kind, list } of this.map.values()) {
      const mesh = new THREE.Mesh(mergeGeometries(list), realMaterial(color, { kind, side: THREE.DoubleSide }));
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      list.forEach((g) => g.dispose());
    }
  }
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const TAPER = new THREE.CylinderGeometry(0.62, 1, 1, 14);
const BALL = new THREE.SphereGeometry(1, 14, 10);
const CONE = new THREE.ConeGeometry(1, 1, 14);

// বাংলার দোচালা মাটির ঘর: mud plinth, hand-plastered earthen walls, bamboo posts, curved golden paddy-straw roof
// Carved stone & gold royal palace pillar
function royalColumn(b, x, z, shaftHex = 0xdad0be, accentHex = 0x8e202c) {
  b.add(BOX, 0x7c6e66, x, 0.24, z, 0, 0, 0, 1.38, 0.48, 1.38);
  b.add(BOX, 0x9c8c80, x, 0.56, z, 0, 0, 0, 1.08, 0.2, 1.08);
  b.add(CYL, shaftHex, x, 2.55, z, 0, 0, 0, 0.37, 3.8, 0.37);
  for (const y of [0.85, 2.55, 4.18]) b.add(CYL, accentHex, x, y, z, 0, 0, 0, 0.43, 0.18, 0.43, 'terracotta');
  for (const y of [0.96, 4.08]) b.add(CYL, 0xf2c244, x, y, z, 0, 0, 0, 0.45, 0.08, 0.45, 'gold');
  b.add(TAPER, 0xf2c244, x, 4.44, z, Math.PI, 0, 0, 0.62, 0.34, 0.62, 'gold');
  b.add(BOX, 0x8c7e74, x, 4.72, z, 0, 0, 0, 1.28, 0.24, 1.28);
}

// Recessed arched palace backdrop wall
function palaceWall(b, x0, x1, z, wallHex, trimHex) {
  for (let x = x0; x < x1; x += 3.2) {
    b.add(BOX, wallHex, x, 2.9, z, 0, 0, 0, 3.22, 5.8, 0.9);
    // Pilaster & scalloped arch frame
    b.add(BOX, trimHex, x - 1.5, 2.9, z + 0.48, 0, 0, 0, 0.36, 5.6, 0.28, 'terracotta');
    b.add(BOX, trimHex, x, 5.45, z + 0.5, 0, 0, 0, 3.24, 0.42, 0.34, 'terracotta');
    b.add(BALL, 0x1a1018, x, 2.6, z + 0.42, 0, 0, 0, 0.92, 1.65, 0.12);
    b.add(CYL, 0xf2c244, x, 5.72, z + 0.54, 0, 0, Math.PI / 2, 0.06, 3.22, 0.06, 'gold');
  }
}

function planeMesh(root, x0, x1, z0, z1, mat, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.receiveShadow = true;
  root.add(m);
  return m;
}

// Lets one ground melt into the next: opaque up to `from`, gone by `to`, with a ragged border
function meltEdge(mat, x0, x1, z0, z1, from, to, side = 0) {
  const size = 256, cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d'), img = g.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    const z = z0 + (j / size) * (z1 - z0);
    for (let i = 0; i < size; i++) {
      const x = x0 + ((i + 0.5) / size) * (x1 - x0);
      const ragged = x + fbm(x * 0.55, z * 0.55, 3.1, 4) * 2.4;
      const t = Math.min(1, Math.max(0, (ragged - from) / (to - from)));
      // `side` also frays both long edges, so a road has no ruled border
      const rim = side ? Math.min(z - z0, z1 - z) + fbm(x * 0.8, z * 0.8, 7.7, 4) * side : 1;
      const k = side ? Math.min(1, Math.max(0, rim / side)) : 1;
      const a = i === size - 1 ? 0 : Math.round(255 * (1 - t * t * (3 - 2 * t)) * k * k * (3 - 2 * k));
      img.data.set([a, a, a, 255], (j * size + i) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  mat.alphaMap = new THREE.CanvasTexture(cv);
  mat.transparent = true;
  mat.depthWrite = false;
}

export function buildWorld(scene, chapter) {
  seed = 7 + chapter.id * 131;
  const env = ENVS[chapter.env];
  const root = new THREE.Group();
  scene.add(root);
  const b = new Batch();
  const L = chapter.length;
  const lights = [], glows = [], gates = {}, anim = [];

  // Rich atmospheric painted sky with horizon glow and soft night cloud bands
  scene.background = canvasTexture(512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, env.sky[0]);
    gr.addColorStop(0.56, env.sky[1]);
    gr.addColorStop(1, env.sky[2]);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // Subtle distant atmospheric cloud wisps
    for (let i = 0; i < 22; i++) {
      const cx = (i * 97) % w, cy = h * (0.24 + ((i * 37) % 45) / 100), rw = 80 + (i % 5) * 35, rh = 14 + (i % 4) * 8;
      const cg = g.createRadialGradient(cx, cy, 2, cx, cy, rw);
      cg.addColorStop(0, 'rgba(210, 224, 255, 0.055)');
      cg.addColorStop(1, 'rgba(210, 224, 255, 0)');
      g.fillStyle = cg;
      g.save();
      g.translate(cx, cy);
      g.scale(1, rh / rw);
      g.beginPath(); g.arc(0, 0, rw, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  });
  scene.fog = new THREE.FogExp2(env.fog, chapter.env === 'patal' ? 0.017 : 0.0145);

  // Sculpted brass/iron lamp post (দীপদান) with live flame
  const lantern = (x, z, color, y = 0) => {
    b.add(CYL, 0x382416, x, y + 0.65, z, 0, 0, 0, 0.065, 1.3, 0.065, 'iron');
    b.add(TAPER, 0xd8a232, x, y + 1.3, z, Math.PI, 0, 0, 0.24, 0.16, 0.24, 'gold');
    glows.push([x, y + 1.48, z, color]);
    lights.push([x, y + 2.25, z * 0.86, color]);
  };

  // Carved stone portal door that sinks smoothly into the earth when spoken to
  const carvedGate = (id, x, stoneTint, runeHex, pile) => {
    const pMat = rockMaterial(stoneTint, 'gate' + id);
    for (const s of [-1, 1]) {
      pile.add(pMat, x + 0.4, 2.2, s * 11.2, 2.4, 3.2, 2.4, 0.2, { detail: 2, rough: 0.45, moss: 0.65 });
      pile.add(pMat, x + 0.4, 6.2, s * 10.6, 2.1, 2.8, 2.1, 0.7, { detail: 2, rough: 0.45, moss: 0.5 });
      royalColumn(b, x - 1.3, s * 9.2, 0xb8aea4, 0x5c3e68);
      lantern(x - 2.5, s * 8.3, runeHex);
    }
    // Overhead carved stone lintel arch
    for (let z = -10; z <= 10; z += 3.3) {
      pile.add(pMat, x + 0.5, 8.3 + (1 - (z / 11) ** 2) * 1.1, z, 2.0, 1.4, 2.2, 0.4, { detail: 2, rough: 0.4, moss: 0.75 });
    }
    const door = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.6, 18.8, 1, 8, 16), doorMaterial());
    const sp = slab.geometry.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      if (sp.getX(i) < 0) sp.setX(i, sp.getX(i) + fbm(sp.getY(i) * 0.4, sp.getZ(i) * 0.4, 2, 3) * 0.22);
    }
    slab.geometry.computeVertexNormals();
    slab.position.y = 3.8;
    slab.castShadow = slab.receiveShadow = true;
    door.add(slab);

    const runeMat = new THREE.MeshStandardMaterial({ color: 0x28182e, emissive: runeHex, emissiveIntensity: 1.6, roughness: 0.4 });
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75 + i * 0.55, 0.045, 8, 48), runeMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(-0.73, 3.6, 0);
      door.add(ring);
    }
    anim.push((t) => { runeMat.emissiveIntensity = 1.25 + Math.sin(t * 2.4) * 0.45; });
    door.position.x = x;
    root.add(door);
    gates[id] = { door, open: false, depth: 8.0 };
  };

  // =========================================================================
  // CHAPTER 1 — পাতালপুরী (Foothills, Damp Cavern & Underground Marble Palace)
  // =========================================================================
  if (chapter.env === 'patal') {
    const D = chapter.gates.door;
    reseed(4242);
    const pile = new RockPile();
    const rockA = photoRock('rock_face_03', { tint: 0xd4ccc0, scale: 0.17, moss: 0.75 });
    const rockB = photoRock('rock_wall_10', { tint: 0xa89ea4, scale: 0.2, moss: 0.12, rough: 0.7 });
    const rockFar = rockMaterial(0x646476, 'far');

    // Outside grass + beaten earth road; damp cave stone inside; veined dark-marble palace beyond x=106
    const grassM = groundMaterial('grass', 18, 14), roadM = groundMaterial('earth', 16, 2), floorM = groundMaterial('cave', 22, 10);
    photoGround(grassM, 'forrest_ground_01', 14, 16, 0xb8c4a8);
    photoGround(roadM, 'brown_mud_leaves_01', 12, 2, 0xc8b8a4);
    photoGround(floorM, 'rock_face_03', 20, 14, 0x6c6466);
    // the cave floor runs out a little under the grass and road, which thin away over it: no hard line
    meltEdge(grassM, -40, D + 3, -60, 20, D - 2.5, D + 2);
    meltEdge(roadM, -40, D + 3, -4.2, 4.2, D - 1.5, D + 2.6, 1.6);
    planeMesh(root, -40, D + 3, -60, 20, grassM, 0.006).renderOrder = -2;
    planeMesh(root, -40, D + 3, -4.2, 4.2, roadM, 0.014).renderOrder = -1;
    planeMesh(root, D - 3, 106, -40, 20, floorM);
    planeMesh(root, 106, L + 32, -34, 18, surfaceMaterial('marble', 24, 14, { color: 0x5c4654, roughness: 0.3 }));
    planeMesh(root, 106, L + 28, -3.2, 3.2, surfaceMaterial('stone', 22, 2, { color: 0xc2a278, roughness: 0.62 }), 0.016);

    // Specular damp water puddles reflecting torchlight on the cave floor
    const puddleMat = new THREE.MeshStandardMaterial({ color: 0x14161e, roughness: 0.42, metalness: 0.08, transparent: true, opacity: 0.6 });
    for (const [px, pz, rx, rz] of []) {                 // flat discs read as plates, not water
      const pud = new THREE.Mesh(new THREE.CircleGeometry(1, 24), puddleMat);
      pud.rotation.x = -Math.PI / 2;
      pud.scale.set(rx, rz, 1);
      pud.position.set(px, 0.018, pz);
      root.add(pud);
    }

    grassField(root, -30, D - 0.5, [[-16, -3.7], [3.7, 13]], 1700);
    fernsAndShrubs(root, -28, D - 1.2, [[-13, -4.2], [4.2, 11]], 44, 0xd8e6ff);

    // Distant mountain ridge
    for (let x = -40; x < D; x += 9) {
      pile.add(rockFar, x + rand(-3, 3), 2, -52 - rand(0, 10), rand(10, 16), rand(8, 16), rand(8, 12), rand(0, 3), { detail: 2, rough: 0.5 });
    }
    for (let x = -26; x < D - 4; x += rand(5, 8)) addTree(pile, x, -14 - rand(0, 7), rand(5.5, 8.5));
    for (let x = -24; x < D - 1; x += rand(2, 3.8)) {
      const side = rand() < 0.5 ? -1 : 1;
      pile.add(rockA, x, 0.1, side * rand(9.2, 13), rand(0.45, 1.35), rand(0.3, 0.9), rand(0.45, 1.25), rand(0, 3), { detail: 2, moss: 1 });
    }

    // Weathered cliff & natural arch framing the cave mouth
    // the camera's side of the cliff is its own mesh with its own rock: it melts away as the prince
    // comes up to the mouth, so the door (and the prince) are never hidden behind it
    const front = new RockPile(), frontGroup = new THREE.Group();
    const frontRock = photoRock('rock_face_03', { tint: 0xd4ccc0, scale: 0.17, moss: 0.75 });
    frontRock.transparent = true;
    root.add(frontGroup);
    anim.push((t, focusX = 0) => {
      const o = THREE.MathUtils.clamp((D - 4 - focusX) / 3, 0, 1);
      frontRock.opacity = o;
      frontRock.depthWrite = o > 0.98;
      frontGroup.visible = o > 0.02;
    });
    for (let z = -46; z <= 14; z += 2.6) {
      if (Math.abs(z) < 9.6) continue;
      const top = 11 + rand(0, 8) + Math.max(0, -z - 12) * 0.3;
      for (let y = 1.5; y < top; y += rand(3, 4.5)) {
        (z > 0 ? front : pile).add(z > 0 ? frontRock : rockA, D + 2.5 + rand(-0.8, 1.2), y, z + rand(-0.6, 0.6), rand(2.6, 3.6), rand(2, 2.8), rand(2, 2.6), rand(0, 3), { detail: 2, rough: 0.5, moss: 0.6 });
      }
    }
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI, r = 9.2;
      (Math.cos(a) > 0.15 ? front : pile).add(Math.cos(a) > 0.15 ? frontRock : rockA, D + 1 + rand(-0.4, 0.4), Math.sin(a) * r * 0.9 + 0.3, Math.cos(a) * r, rand(1.8, 2.6), rand(1.6, 2.2), rand(1.6, 2.2), rand(0, 3), { detail: 3, rough: 0.48, moss: 0.5 });
    }
    for (let z = -11; z <= 11; z += 3) (z > 0 ? front : pile).add(z > 0 ? frontRock : rockA, D + 2.5, 12.5 + rand(0, 3), z, rand(3, 4), rand(2.6, 3.6), rand(2.4, 3), rand(0, 3), { detail: 2, rough: 0.5, moss: 0.8 });
    pile.add(rockA, D + 22, 10, -38, 24, 26, 16, 0.4, { detail: 3, rough: 0.5, moss: 0.3 });
    pile.add(rockA, D + 6, 8, -28, 14, 18, 10, 1.2, { detail: 3, rough: 0.5, moss: 0.3 });
    for (let x = D + 8; x < D + 90; x += 12) {
      pile.add(rockB, x + rand(-3, 3), 16, -30 - rand(0, 10), rand(12, 18), rand(10, 16), rand(10, 14), rand(0, 3), { detail: 2, rough: 0.5 });
    }

    // the mouth of Patalpuri, shut by two stone leaves until "চিচিং ফাঁক!"
    const mouth = rockDoor(root, D);
    anim.push((t, focusX, camZ) => mouth.tick(t, focusX, camZ));
    gates.door = { door: mouth.gate, open: false, k: 0, slide: mouth.slide };
    caveMouth(root, pile, rockA, D, anim, front, frontRock);

    const stickMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.95 });
    const torch = (x, z, y = 0) => {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.1, 7), stickMat);
      st.position.set(x, y + 1.05, z); st.castShadow = true; root.add(st);
      b.add(TAPER, 0x2c201c, x, y + 2.08, z, Math.PI, 0, 0, 0.16, 0.22, 0.16, 'iron');
      glows.push([x, y + 2.28, z, 0xff8a2a]);
      lights.push([x, y + 2.75, z * 0.9, 0xff7a24]);
    };
    for (const z of [-6.4, 6.4]) torch(D - 1.8, z);

    // Subterranean rock ceiling
    const roofGeo = new THREE.PlaneGeometry(L + 34 - D, 60, 140, 40);
    const rp = roofGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) rp.setZ(i, fbm(rp.getX(i) * 0.12, rp.getY(i) * 0.12, 5, 4) * 5);
    roofGeo.computeVertexNormals();
    const roofTex = stoneTextures();
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x685e68, roughness: 0.98,
      map: roofTex.map.clone(), bumpMap: roofTex.bumpMap.clone(), bumpScale: 3, side: THREE.DoubleSide,
    });
    for (const tx of [roofMat.map, roofMat.bumpMap]) { tx.needsUpdate = true; tx.repeat.set(30, 10); }
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.rotation.x = Math.PI / 2;
    roof.position.set((D + 2 + L + 36) / 2, 14, -18);
    roof.castShadow = roof.receiveShadow = true;
    root.add(roof);

    for (let x = D + 3; x < L + 20; x += 2.8) {
      pile.add(rockB, x + rand(-0.6, 0.6), 1.6, -12.5 - rand(0, 2), rand(2, 3), rand(1.6, 3), rand(1.6, 2.4), rand(0, 3), { detail: 2, rough: 0.5 });
      pile.add(rockB, x + rand(-0.8, 0.8), 6.5, -17 - rand(0, 3), rand(3, 4.4), rand(4, 6), rand(2.6, 3.4), rand(0, 3), { detail: 2, rough: 0.55 });
      if (rand() < 0.8) pile.spike(rockB, x + rand(-1, 1), 14 - rand(1, 2.4), -6 - rand(0, 14), rand(0.25, 0.6), rand(2, 4.6), true);
      if (rand() < 0.45 && x < 106) pile.spike(rockB, x + rand(-1, 1), 0.9, -10.4 - rand(0, 1.5), rand(0.3, 0.7), rand(1.4, 3), false);
      if (x < 106) pile.add(rockB, x + rand(-1, 1), 0.05, (rand() < 0.5 ? -1 : 1) * rand(9.5, 12.5), rand(0.2, 0.7), rand(0.15, 0.4), rand(0.2, 0.6), rand(0, 3), { detail: 1 });
    }
    pile.build(root);
    front.build(frontGroup);

    caveVault(root, D, 106, anim);
    for (let x = 20; x < 106; x += 11) torch(x, -10.3);

    // Physical faceted amethyst crystal formations
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xc896ff, emissive: 0x7c34e8, emissiveIntensity: 0.95, roughness: 0.16, metalness: 0.15,
    });
    for (let x = 30; x < 106; x += 14) {
      for (let k = 0; k < 6; k++) {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(rnd(0.22, 0.48), 0), crystalMat);
        m.position.set(x + rnd(-1, 1), rnd(0.25, 0.95), -10.7 + rnd(-0.6, 0.6));
        m.scale.set(0.75, 2.35, 0.75);
        m.rotation.set(rnd(-0.3, 0.3), rnd(0, 3), rnd(-0.55, 0.55));
        root.add(m);
      }
      lights.push([x, 1.65, -9, 0x9858ff]);
    }

    // Subterranean Royal Palace of King Rammohon (x = 108..190)
    for (let x = 108; x < L + 6; x += 7) {
      royalColumn(b, x, -10.4, 0xd8cab2, 0x8e1826);
      if (x % 14 < 7) lantern(x + 3.5, -9.3, 0xffc248);
    }
    palaceWall(b, 108, L + 8, -14.5, 0x4c2432, 0x7a303e);
    for (const x of [150, 174]) {
      const a = alpana(4.2, x === 150 ? '#dfb0ff' : '#ffe082');
      a.position.set(x + 4, 0.04, 0);
      root.add(a);
    }
    // Ornate Maharaja Throne (সিংহাসন)
    for (const [y, w] of [[0.25, 5.4], [0.68, 4.3], [1.1, 3.2]]) {
      b.add(BOX, 0x8a6436, 186, y, -6, 0, 0, 0, w, 0.42, w);
      b.add(BOX, 0xf2c244, 186, y + 0.2, -6, 0, 0, 0, w + 0.08, 0.06, w + 0.08, 'gold');
    }
    b.add(BOX, 0xf2c244, 186, 2.65, -6.85, 0, 0, 0, 2.0, 2.7, 0.32, 'gold');
    b.add(BALL, 0xf2c244, 186, 4.1, -6.85, 0, 0, 0, 1.0, 0.8, 0.2, 'gold');
    b.add(BOX, 0x8e1222, 186, 1.56, -6.1, 0, 0, 0, 1.65, 0.32, 1.3);
    for (const sx of [-0.9, 0.9]) b.add(BOX, 0xf2c244, 186 + sx, 1.9, -6.1, 0, 0, 0, 0.24, 0.48, 1.35, 'gold');
    lantern(183.2, -4.4, 0xffcc52, 0.9);
    lantern(188.8, -4.4, 0xffcc52, 0.9);

  // =========================================================================
  // CHAPTER 2 — সাত সমুদ্র (Stormy Specular Ocean, Wooden Ships & Jhantua Beach)
  // =========================================================================
  } else if (chapter.env === 'sea') {
    reseed(7171);
    const pile = new RockPile();
    const seaRock = rockMaterial(0x525a68, 'searock');
    const beachRock = rockMaterial(0x9c9286, 'beachrock');

    // Weathered timber ship decks, curved prows, railings, rigging & billowing canvas sails
    const sailMatLight = new THREE.MeshStandardMaterial({ color: 0xe6dbc4, roughness: 0.86, side: THREE.DoubleSide });
    const sailMatDark = new THREE.MeshStandardMaterial({ color: 0x261a24, roughness: 0.84, side: THREE.DoubleSide });

    for (const [from, to, half] of chapter.decks) {
      const len = to - from, mid = (from + to) / 2;
      // Textured plank deck surface
      const deck = planeMesh(root, from, to, -half, half, surfaceMaterial('wood', Math.max(2, Math.round(len / 3)), Math.max(1, Math.round(half / 1.5)), { color: 0xab7e52 }), 0.01);
      deck.castShadow = true;

      // Hull sides, keel & timber ribs
      b.add(BOX, 0x4c2d16, mid, -0.92, 0, 0, 0, 0, len, 1.82, half * 1.98, 'wood');
      b.add(BOX, 0xd8a63a, mid, -0.18, half + 0.02, 0, 0, 0, len - 0.2, 0.12, 0.08, 'gold');
      b.add(BOX, 0xd8a63a, mid, -0.18, -half - 0.02, 0, 0, 0, len - 0.2, 0.12, 0.08, 'gold');

      // Sculpted ship bow & stern prows on full ships (half > 4)
      if (half > 4) {
        for (const dir of [-1, 1]) {
          const px = dir < 0 ? from - 1.3 : to + 1.3;
          b.add(CONE, 0x4c2d16, px, -0.35, 0, 0, 0, -dir * (Math.PI / 2 - 0.25), 0.95, 2.8, half * 1.45, 'wood');
          // Curved Bengali boat figurehead / galui (গলুই) finial
          b.add(CYL, 0x5c361a, px + dir * 1.2, 1.05, 0, 0, 0, -dir * 0.38, 0.22, 2.2, 0.22, 'wood');
          b.add(BALL, 0xf2c244, px + dir * 1.6, 2.05, 0, 0, 0, 0, 0.3, 0.3, 0.3, 'gold');
        }
      }

      // Turned timber balusters & gunwale rails
      for (const s of [-1, 1]) {
        for (let x = from + 0.6; x < to; x += 1.6) {
          b.add(CYL, 0x3b2110, x, 0.45, s * (half + 0.04), 0, 0, 0, 0.08, 0.9, 0.08, 'wood');
        }
        if (half > 4) {
          b.add(BOX, 0x7c502a, mid, 0.92, s * (half + 0.04), 0, 0, 0, len, 0.13, 0.22, 'wood');
        } else {
          // Rope handrails along narrow boarding gangplanks
          b.add(CYL, 0xb89660, mid, 0.78, s * (half + 0.03), 0, 0, Math.PI / 2, 0.035, len, 0.035, 'thatch');
        }
      }

      if (half > 4) {
        // Main mast, crow's nest, yardarms & rigging stays
        const mx = mid, mz = -half + 0.85;
        b.add(TAPER, 0x5a3818, mx, 5.4, mz, 0, 0, 0, 0.34, 10.8, 0.34, 'wood');
        b.add(CYL, 0x4a2c12, mx, 9.2, mz, 0, 0, 0, 0.72, 0.35, 0.72, 'wood'); // crow's nest
        b.add(CYL, 0x5a3818, mx, 8.4, mz, 0, 0, Math.PI / 2, 0.12, 7.4, 0.12, 'wood');
        b.add(CYL, 0x5a3818, mx, 3.2, mz, 0, 0, Math.PI / 2, 0.1, 7.0, 0.1, 'wood');
        for (const side of [-1, 1]) {
          b.add(CYL, 0x9c8258, mx + side * 3.1, 4.6, mz, 0, 0, side * 0.34, 0.024, 9.2, 0.024, 'thatch');
        }

        // Billowing cloth sail animated by sea wind
        const sailGeo = new THREE.PlaneGeometry(6.8, 5.1, 16, 8);
        const sail = new THREE.Mesh(sailGeo, half > 7 ? sailMatDark : sailMatLight);
        const sp = sailGeo.attributes.position;
        const baseX = Float32Array.from({ length: sp.count }, (_, i) => sp.getX(i));
        const baseY = Float32Array.from({ length: sp.count }, (_, i) => sp.getY(i));
        anim.push((t) => {
          for (let i = 0; i < sp.count; i++) {
            const billow = Math.cos(baseX[i] * 0.44) * Math.cos(baseY[i] * 0.26) * (0.95 + Math.sin(t * 2.1 + mid) * 0.18);
            sp.setZ(i, billow);
          }
          sp.needsUpdate = true;
          sailGeo.computeVertexNormals();
        });
        sail.position.set(mx, 5.8, mz - 0.15);
        sail.castShadow = true;
        root.add(sail);

        // Iron-banded oak barrels & cast-iron naval cannons
        for (let x = from + 3.2; x < to - 2.5; x += 7.2) {
          const bx = x + rnd(-0.8, 0.8), bz = -half + 0.65;
          b.add(CYL, 0x7a4c26, bx, 0.46, bz, 0, 0, 0, 0.44, 0.92, 0.44, 'wood');
          for (const by of [0.22, 0.7]) b.add(CYL, 0x22262e, bx, by, bz, 0, 0, 0, 0.455, 0.06, 0.455, 'iron');

          const cx = x + 2.5, cz = half - 0.75;
          b.add(TAPER, 0x1e222a, cx, 0.54, cz, Math.PI / 2, 0, 0, 0.32, 1.38, 0.32, 'iron');
          b.add(BALL, 0x1e222a, cx, 0.54, cz - 0.68, 0, 0, 0, 0.24, 0.24, 0.24, 'iron');
          b.add(BOX, 0x523018, cx, 0.25, cz - 0.12, 0, 0, 0, 0.78, 0.44, 0.94, 'wood');
        }
        lantern(from + 1.6, -half + 0.45, 0xffb448);
        lantern(to - 1.6, half - 0.45, 0xffb448);
      }
    }

    // Jhantua Island sandy shore (x = 156..196) with surf, boulders & real coconut palms
    planeMesh(root, 156, 198, -42, 22, surfaceMaterial('sand', 16, 16), -0.05);
    grassField(root, 162, 192, [[-18, -9.5], [8.5, 14]], 650);
    for (let x = 161; x < 190; x += 4.6) addPalm(pile, x + rand(-0.8, 0.8), -11.5 - rand(0, 6), rand(5.8, 8.8));
    for (let x = 158; x < 188; x += 5.5) {
      pile.add(beachRock, x, -0.1, rand() < 0.5 ? -10 - rand(0, 4) : 9 + rand(0, 4), rand(0.7, 1.8), rand(0.5, 1.1), rand(0.7, 1.6), rand(0, 3), { detail: 2, moss: 0.4 });
    }

    // Rugged basalt sea stacks rising from the ocean (replacing flat cartoon cones!)
    for (let i = 0; i < 16; i++) {
      const sx = rand(-24, L + 34), sz = -rand(32, 62), sh = rand(5, 14), sr = rand(2.5, 6.2);
      pile.add(seaRock, sx, sh * 0.32 - 1.4, sz, sr, sh, sr * 0.85, rand(0, 3), { detail: 2, rough: 0.56, moss: 0.2 });
    }
    pile.build(root);

    // Realistic dynamic ocean with vertex-colored deep troughs, moonlit teal slopes & frothy whitecap crests
    const waterGeo = new THREE.PlaneGeometry(L + 180, 160, 170, 76);
    const wp = waterGeo.attributes.position;
    const wColors = new Float32Array(wp.count * 3);
    waterGeo.setAttribute('color', new THREE.BufferAttribute(wColors, 3));
    const waterMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.16, metalness: 0.3, transparent: true, opacity: 0.94,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(L / 2, -1.22, -20);
    water.receiveShadow = true;
    root.add(water);

    const wBaseX = Float32Array.from({ length: wp.count }, (_, i) => wp.getX(i));
    const wBaseY = Float32Array.from({ length: wp.count }, (_, i) => wp.getY(i));
    anim.push((t) => {
      for (let i = 0; i < wp.count; i++) {
        const x = wBaseX[i], y = wBaseY[i];
        const h1 = Math.sin(x * 0.38 + t * 1.85) * 0.32;
        const h2 = Math.cos(y * 0.52 + t * 1.42) * 0.26;
        const h3 = Math.sin((x + y) * 0.25 - t * 2.3) * 0.16;
        const h = h1 + h2 + h3;
        wp.setZ(i, h);
        // Crest foam & deep trough color blend
        const foam = Math.max(0, (h - 0.34) * 2.3);
        const mid = Math.max(0, Math.min(1, (h + 0.65) * 0.85));
        wColors[i * 3]     = 0.025 + mid * 0.06 + foam * 0.72;
        wColors[i * 3 + 1] = 0.095 + mid * 0.19 + foam * 0.76;
        wColors[i * 3 + 2] = 0.18  + mid * 0.28 + foam * 0.78;
      }
      wp.needsUpdate = true;
      waterGeo.attributes.color.needsUpdate = true;
      waterGeo.computeVertexNormals();
    });

  // =========================================================================
  // CHAPTER 3 — ঝন্টুয়ার বন ও মায়াপুরী (Forest, Kadam-tola & Marble Courtyard)
  // =========================================================================
  } else {
    reseed(9393);
    const pile = new RockPile();
    const forestRock = rockMaterial(0x8e887e, 'frock');
    const G = chapter.gates.maya;

    // 1. Jhantua lush forest floor & beaten earth trail (-30 .. 60)
    planeMesh(root, -34, G + 1, -48, 22, forestGround(26, 19));
    planeMesh(root, -34, G + 1, -3.3, 3.3, forestPath(24, 2), 0.014);
    undergrowth(root, -22, G - 1, { flower: 0xffcf70 });

    // 2. Mayapuri enchanted twilight garden & Kadam-tola (60 .. 142)
    planeMesh(root, G, 142, -48, 22, forestGround(22, 19));
    planeMesh(root, G, 142, -3.4, 3.4, stonePath(24, 2), 0.016);
    undergrowth(root, G + 2, 140, { flower: 0xff92e6, density: 0.8 });

    // 3. Mayapuri Royal Marble Courtyard & Mayabati's Pavilion (142 .. L+32)
    planeMesh(root, 142, L + 32, -42, 22, surfaceMaterial('marble', 20, 14, { color: 0xe6d8e4, roughness: 0.24 }), 0.012);
    planeMesh(root, 142, L + 26, -3.1, 3.1, surfaceMaterial('marble', 18, 2, { color: 0xf5ead6, roughness: 0.2 }), 0.02);

    // Ancient stone gateway to Mayapuri
    carvedGate('maya', G, 0x82749c, 0xff8ae6, pile);

    // the forest: palms, old spreading trees, plantain and bamboo clumps, then the two mud huts
    forest(root, -22, G - 4);
    for (const hx of [8, 31]) hut(root, hx, -13.8, rnd(-0.26, 0.26), lights);
    for (let x = -18; x < G - 4; x += 4.2) {
      if (rand() < 0.4) pile.add(forestRock, x, 0.08, (rand() < 0.5 ? -1 : 1) * rand(9.2, 12.8), rand(0.45, 1.2), rand(0.3, 0.8), rand(0.45, 1.1), rand(0, 3), { detail: 2, moss: 0.9 });
    }
    for (let x = 6; x < G - 4; x += 13) lantern(x, -9.5, 0xffa848);

    // Mayapuri palace colonnades, chhatri minarets & floating rose-quartz lanterns
    const roseCrystal = new THREE.MeshStandardMaterial({
      color: 0xffb8f0, emissive: 0xe056c8, emissiveIntensity: 1.0, roughness: 0.15, metalness: 0.12,
    });
    for (let x = G + 5; x < 139; x += 7.5) {
      royalColumn(b, x, -10.8, 0xe4dcf0, 0x6a3c94);
      const h = rnd(7.5, 13.5), z = -20 - rnd(0, 8);
      b.add(CYL, 0x6e569c, x + 3.2, h / 2, z, 0, 0, 0, 1.25, h, 1.25);
      b.add(CYL, 0xf2c244, x + 3.2, h - 0.3, z, 0, 0, 0, 1.42, 0.22, 1.42, 'gold');
      b.add(BALL, 0xc886d8, x + 3.2, h + 0.65, z, 0, 0, 0, 1.65, 1.35, 1.65);
      b.add(CONE, 0xf2c244, x + 3.2, h + 2.4, z, 0, 0, 0, 0.28, 2.0, 0.28, 'gold');

      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), roseCrystal);
      m.position.set(x + 3.2, 2.8, -9.5);
      m.scale.y = 1.85;
      root.add(m);
      anim.push((t) => { m.position.y = 2.45 + Math.sin(t * 1.5 + x) * 0.32; m.rotation.y = t * 0.9; });
      lights.push([x + 3.2, 2.6, -8.6, 0xd06aff]);
    }

    // মায়া বুড়ির কদমতলা (Grand Kadam tree laden with glowing golden-saffron Kadam blossoms!)
    pile.build(root);
    kadamTree(root, 116, -8.4);
    lights.push([115, 4.2, -5.5, 0xffc858]);

    const kadamAlpana = alpana(3.8, '#ffe6a8');
    kadamAlpana.position.set(114, 0.04, -2);
    root.add(kadamAlpana);

    // Royal Courtyard Arcades & Mayabati's Ornate Chhatri Pavilion (মায়াবতীর রাজমণ্ডপ)
    for (let x = 144; x < L + 6; x += 6) {
      royalColumn(b, x, -10.6, 0xf2eae6, 0x9c2448);
      if (x % 12 < 6) lantern(x + 3, -9.4, 0xffc64a);
    }
    palaceWall(b, 144, L + 8, -14.5, 0x6e2c52, 0x9c3c68);

    // Stepped marble platform & four golden chhatri pillars for Mayabati's Pavilion
    for (const [y, w] of [[0.14, 6.4], [0.34, 5.6]]) {
      b.add(BOX, 0xf0e4dc, 182, y, -1, 0, 0, 0, w, 0.2, w);
      b.add(BOX, 0xf2c244, 182, y + 0.1, -1, 0, 0, 0, w + 0.06, 0.04, w + 0.06, 'gold');
    }
    for (const sx of [-2.4, 2.4]) {
      for (const sz of [-3.4, 1.4]) {
        b.add(BOX, 0xf2c244, 182 + sx, 0.58, sz, 0, 0, 0, 0.48, 0.28, 0.48, 'gold');
        b.add(CYL, 0xf4ece2, 182 + sx, 2.25, sz, 0, 0, 0, 0.16, 3.2, 0.16);
        b.add(TAPER, 0xf2c244, 182 + sx, 3.92, sz, Math.PI, 0, 0, 0.34, 0.28, 0.34, 'gold');
      }
    }
    b.add(BOX, 0xf2c244, 182, 4.14, -1, 0, 0, 0, 5.4, 0.22, 5.4, 'gold');
    b.add(CONE, 0xb81428, 182, 4.85, -1, 0, Math.PI / 4, 0, 4.4, 1.35, 4.4, 'terracotta');
    b.add(BALL, 0xd82848, 182, 5.35, -1, 0, 0, 0, 1.55, 1.1, 1.55);
    b.add(BALL, 0xf2c244, 182, 6.45, -1, 0, 0, 0, 0.28, 0.28, 0.28, 'gold');
    b.add(CONE, 0xf2c244, 182, 6.95, -1, 0, 0, 0, 0.09, 0.8, 0.09, 'gold');
    const mandapAlpana = alpana(3.4, '#fff4dc');
    mandapAlpana.position.set(180.5, 0.46, -1);
    root.add(mandapAlpana);
    lantern(178.4, -3.8, 0xffcc58, 0.4);
    lantern(178.4, 1.8, 0xffcc58, 0.4);
  }
  b.build(root);

  // Realistic cratered full moon, soft atmospheric halo & multi-brightness starfield
  const moonTex = canvasTexture(256, 256, (g) => {
    const gr = g.createRadialGradient(112, 108, 12, 128, 128, 124);
    gr.addColorStop(0, '#fffdf2');
    gr.addColorStop(0.75, '#f5e8c8');
    gr.addColorStop(0.96, '#d6c49e');
    gr.addColorStop(1, 'rgba(214,196,158,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
    // Subtle lunar mare patches
    g.fillStyle = 'rgba(135, 124, 108, 0.18)';
    for (const [mx, my, mr] of [[96, 98, 34], [146, 86, 26], [156, 134, 30], [108, 152, 22], [78, 132, 18]]) {
      g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
    }
  });
  const moon = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 6.8),
    new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, fog: false, depthWrite: false })
  );
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTexture(128, 128, (g) => {
      const r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,244,218,0.52)');
      r.addColorStop(0.45, 'rgba(210,226,255,0.16)');
      r.addColorStop(1, 'rgba(210,226,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    }),
    fog: false, transparent: true, depthWrite: false,
  }));
  halo.scale.setScalar(24);

  const starPos = new Float32Array(760 * 3);
  for (let i = 0; i < 760; i++) starPos.set([rnd(-75, 75), rnd(2, 50), -52 - rnd(0, 6)], i * 3);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xdce8ff, size: 1.75, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.88 })
  );
  const fixedSky = chapter.env === 'patal';
  if (env.moon || fixedSky) root.add(moon, halo, stars);

  // Layered live lamp flames (inner white-gold core + outer warm amber tongue) & drifting fireflies
  const flameOuterGeo = new THREE.ConeGeometry(0.115, 0.36, 8);
  const flameInnerGeo = new THREE.ConeGeometry(0.06, 0.22, 6);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xfff8d8 });
  const flames = glows.map(([x, y, z, color]) => {
    const f = new THREE.Group();
    const outer = new THREE.Mesh(flameOuterGeo, new THREE.MeshBasicMaterial({ color }));
    const inner = new THREE.Mesh(flameInnerGeo, innerMat);
    inner.position.y = -0.04;
    f.add(outer, inner);
    f.position.set(x, y, z);
    root.add(f);
    return f;
  });

  const flyTex = canvasTexture(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,0.65)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
  const flyPos = new Float32Array(340 * 3);
  for (let i = 0; i < 340; i++) flyPos.set([rnd(-6, L + 6), rnd(0.4, 4.4), rnd(-12.5, 6.5)], i * 3);
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  const flies = new THREE.Points(
    flyGeo,
    new THREE.PointsMaterial({ map: flyTex, color: env.flies, size: 0.24, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  root.add(flies);

  // Dynamic point-light pool following the hero from lamp to lamp
  const pool = [0, 1, 2, 3].map(() => {
    const l = new THREE.PointLight(0xffa040, 0, 18, 1.55);
    root.add(l);
    return l;
  });

  return {
    env, root,
    openGate(id) { if (gates[id]) gates[id].open = true; },
    // finish the fall at once, so a skipped shot never leaves rock lying across the path
    clearGate(id) {
      const g = gates[id];
      if (g?.slide) g.slide(g.k = 1.6);
      else if (g) g.door.position.y = -(g.depth || 7.5);
    },
    gateShut(id) { return gates[id] && !gates[id].open; },
    update(t, focusX, dt = 0.016, camZ = 11) {
      const mx = fixedSky ? Math.min(focusX + 16, 6) : focusX + 16;
      moon.position.set(mx, 15.5, -46);
      halo.position.set(mx, 15.5, -46.2);
      stars.position.x = fixedSky ? Math.min(focusX, -20) : focusX;
      for (const id in gates) {
        const g = gates[id];
        if (g.slide) { if (g.open && g.k < 1.6) g.slide(g.k = Math.min(1.6, g.k + dt / 2.8)); }
        else if (g.open && g.door.position.y > -(g.depth || 7.5)) g.door.position.y -= dt * 3.2;
      }
      anim.forEach((f) => f(t, focusX, camZ));
      flames.forEach((f, i) => {
        f.scale.set(1 + 0.08 * Math.sin(t * 14 + i), 0.86 + 0.24 * Math.sin(t * 11 + i * 2), 1);
        f.rotation.z = Math.sin(t * 7 + i) * 0.08;
      });
      flies.position.y = Math.sin(t * 0.7) * 0.32;
      flies.position.x = Math.sin(t * 0.23) * 0.85;
      const near = [...lights].sort((a, c) => Math.abs(a[0] - focusX) - Math.abs(c[0] - focusX));
      pool.forEach((l, i) => {
        const src = near[i];
        if (!src) { l.intensity = 0; return; }
        l.position.set(src[0], src[1], src[2]);
        l.color.setHex(src[3]);
        l.intensity = 15.5 + Math.sin(t * 9 + i) * 2.2;
      });
    },
    dispose() {
      scene.remove(root);
      root.traverse((o) => { if (o.isMesh || o.isPoints) o.geometry.dispose(); });
    },
  };
}
