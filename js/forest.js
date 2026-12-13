// The forest of Jhantua: photographed earth, bark, clay and thatch (Poly Haven, CC0) on trees built
// leaf by leaf and on mud huts with curved do-chala roofs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { photoTex, photoNormal } from './cave.js';
import { rand, reseed, fbm } from './nature.js';

const V = THREE.Vector3;
const mats = new Map();
const cached = (key, make) => (mats.has(key) ? mats.get(key) : mats.set(key, make()).get(key));

// a material that starts as a flat colour and takes on the photograph once it has arrived
function photoMat(name, { color = 0x808080, tint = 0xffffff, rx = 1, ry = 1, rough = 0.92, relief = 1.2, side = THREE.FrontSide } = {}) {
  return cached([name, tint, rx, ry, side].join(), () => {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: rough, side });
    const lay = (t) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rx, ry); return c; };
    photoTex(name).then((t) => { if (!t) return; mat.map = lay(t); mat.color.setHex(tint); mat.needsUpdate = true; });
    photoNormal(name).then((t) => { if (!t) return; mat.normalMap = lay(t); mat.normalScale.set(relief, relief); mat.needsUpdate = true; });
    return mat;
  });
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// leaf cards are lit the same from both sides: the usual back-face flip would turn half of them black
const cutout = (key, map, o = {}) => cached(key, () => {
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.82, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.09, vertexColors: true, ...o });
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); };
  mat.customProgramCacheKey = () => 'leaf-card';
  return mat;
});

// ------------------------------------------------------------------ painted leaves
function leafShape(g, x, y, len, wide, angle, hue, light) {
  g.save();
  g.translate(x, y); g.rotate(angle);
  g.fillStyle = `hsl(${hue}, 48%, ${light}%)`;
  g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * 0.3, -wide, len * 0.75, -wide * 0.7, len, 0); g.bezierCurveTo(len * 0.75, wide * 0.7, len * 0.3, wide, 0, 0); g.fill();
  g.strokeStyle = `hsla(${hue - 12}, 55%, ${light + 18}%, .6)`; g.lineWidth = 1.3;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.92, 0); g.stroke();
  for (let i = 1; i < 5; i++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(len * i * 0.17, 0); g.lineTo(len * (i * 0.17 + 0.13), s * wide * 0.5 * (1 - i * 0.14)); g.stroke(); }
  g.restore();
}
const sprayTex = (key, { count, len, wide, hue, seed }) => cached('tex' + key, () => canvasTex(256, 256, (g) => {
  reseed(seed);
  g.strokeStyle = '#3a2a18'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(128, 250); g.quadraticCurveTo(118, 150, 128, 50); g.stroke();
  for (let i = 0; i < count; i++) {
    const t = i / count, y = 226 - t * 182, s = i % 2 ? 1 : -1;
    leafShape(g, 126 + rand(-6, 6), y, len * rand(0.75, 1.1), wide, (s > 0 ? -0.5 : Math.PI + 0.5) + s * -t * 0.7 + rand(-0.3, 0.3), hue + rand(-10, 14), 20 + rand(0, 17));
  }
  leafShape(g, 128, 58, len, wide, -Math.PI / 2, hue, 34);
}));
const broad = () => cutout('spray-broad', sprayTex('broad', { count: 17, len: 108, wide: 30, hue: 102, seed: 5 }));
const fine = () => cutout('spray-fine', sprayTex('fine', { count: 34, len: 76, wide: 11, hue: 86, seed: 8 }));

const grassTuft = () => cutout('grass', cached('texgrass', () => canvasTex(256, 128, (g, w, h) => {
  reseed(12);
  for (let i = 0; i < 90; i++) {
    const x = rand(30, w - 30), tip = x + rand(-55, 55), top = rand(4, 90);
    g.strokeStyle = `hsl(${rand(66, 112)}, ${rand(36, 58)}%, ${rand(17, 40)}%)`;
    g.lineWidth = rand(2, 5);
    g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (tip - x) * 0.25, h - (h - top) * 0.75, tip, top); g.stroke();
  }
})));

// ------------------------------------------------------------------ collecting geometry by material
class Bag {
  constructor() { this.parts = new Map(); }
  add(mat, g) {
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g.index ? g.toNonIndexed() : g);
    return g;
  }
  build(root, { cast = true } = {}) {
    for (const [mat, list] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = cast; m.receiveShadow = true;
      root.add(m);
      list.forEach((g) => g.dispose());
    }
    this.parts.clear();
  }
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const place = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => g.applyMatrix4(M.compose(new V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? new V(s, s, s) : new V(...s)));
const tinted = (g, k) => { g.setAttribute('color', new THREE.Float32BufferAttribute(Array(g.attributes.position.count).fill(k).flat(), 3)); return g; };

// a tube through points, thick at the start, with its bark running along it
function limb(points, r0, r1, { seg = 16, radial = 9, knot = 0.18 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new V(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial);
  const p = g.attributes.position, uv = g.attributes.uv, c = new V(), v = new V(), length = curve.getLength();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    curve.getPointAt(t, c);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(p, k).sub(c);
      const r = (r0 + (r1 - r0) * t) * (1 + fbm(j * 0.9, t * length, c.x, 3) * knot * 2);
      v.multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
      uv.setXY(k, (j / radial) * Math.max(1, Math.round(r0 * 4)), t * length * 0.45);
    }
  }
  g.computeVertexNormals();
  return g;
}

// a cloud of leaf sprays filling an ellipsoid
function canopy(bag, mat, x, y, z, rx, ry, rz, count, size) {
  for (let i = 0; i < count; i++) {
    const u = rand(-1, 1), a = rand(0, 6.283), r = Math.sqrt(1 - u * u), d = 0.45 + Math.sqrt(rand()) * 0.6;
    const q = new THREE.PlaneGeometry(size, size), shade = 0.55 + 0.45 * ((u + 1) / 2) + rand(-0.08, 0.08);
    tinted(q, [shade * rand(0.9, 1.08), shade, shade * 0.92]);
    place(q, x + Math.cos(a) * r * rx * d, y + u * ry * d, z + Math.sin(a) * r * rz * d, rand(-1.1, 0.4), rand(0, 6.3), rand(-0.7, 0.7), rand(0.7, 1.25));
    // light it as part of one crown, not as a thousand flat cards
    const n = new V(Math.cos(a) * r, u + 0.7, Math.sin(a) * r).normalize(), nn = q.attributes.normal;
    for (let k = 0; k < nn.count; k++) nn.setXYZ(k, n.x, n.y, n.z);
    bag.add(mat, q);
  }
}

const bark = () => photoMat('tree_bark_03', { color: 0x4a3828, tint: 0xb49c84, relief: 1.6 });
const palmBark = () => photoMat('bark_brown_02', { color: 0x6a5844, tint: 0xc4ac90, ry: 2 });

// an old spreading tree with buttress roots and hanging aerial roots
function tree(bag, x, z, s, leaves = broad(), leafCount = 190) {
  const h = 4.6 * s, lean = rand(-0.4, 0.4);
  bag.add(bark(), limb([[x, 0, z], [x + lean * 0.3, h * 0.35, z + rand(-0.15, 0.15)], [x + lean, h * 0.7, z], [x + lean * 1.3, h, z + rand(-0.2, 0.2)]], 0.46 * s, 0.22 * s, { seg: 20, radial: 14 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + rand(-0.3, 0.3), c = Math.cos(a), d = Math.sin(a);
    bag.add(bark(), limb([[x + c * 0.2 * s, 0.9 * s, z + d * 0.2 * s], [x + c * 0.6 * s, 0.22, z + d * 0.6 * s], [x + c * rand(1, 1.6) * s, 0.02, z + d * rand(1, 1.6) * s]], 0.2 * s, 0.035, { seg: 9, radial: 7 }));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + rand(-0.4, 0.4), c = Math.cos(a), d = Math.sin(a), len = rand(1.6, 2.8) * s, y = h * rand(0.62, 0.95);
    const tip = [x + lean + c * len, y + rand(0.8, 1.8) * s, z + d * len];
    bag.add(bark(), limb([[x + lean * 0.8, y, z], [x + lean + c * len * 0.5, y + 0.55 * s, z + d * len * 0.5], tip], 0.17 * s, 0.035, { seg: 10, radial: 7 }));
    canopy(bag, leaves, tip[0], tip[1] + 0.25, tip[2], 1.35 * s, 0.85 * s, 1.35 * s, leafCount / 8, 1.05 * s);
    if (i % 2 === 0) bag.add(bark(), limb([[tip[0] - c * 0.4, tip[1] - 0.3, tip[2] - d * 0.4], [tip[0] - c * 0.45, tip[1] * 0.55, tip[2] - d * 0.42], [tip[0] - c * 0.42, 0, tip[2] - d * 0.4]], 0.022, 0.035, { seg: 8, radial: 5, knot: 0.35 }));
  }
  canopy(bag, leaves, x + lean * 1.3, h + 1.3 * s, z, 2.3 * s, 1.35 * s, 2.1 * s, leafCount / 3, 1.15 * s);
}

// a coconut palm: ringed leaning trunk, fronds of separate leaflets, a bunch of nuts
function palm(bag, x, z, h) {
  const lean = rand(-1.3, 1.3), top = [x + lean, h, z + rand(-0.4, 0.4)];
  const trunk = limb([[x, 0, z], [x + lean * 0.15, h * 0.35, z], [x + lean * 0.55, h * 0.72, z], top], 0.25, 0.14, { seg: 40, radial: 12, knot: 0.04 });
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + (Math.sin(p.getY(i) * 17) > 0.55 ? 0.022 : 0); p.setX(i, x + (p.getX(i) - x) * (k > 1 ? 1.004 : 1)); }
  trunk.computeVertexNormals();
  bag.add(palmBark(), trunk);
  const leafMat = cutout('frond', cached('texfrond', () => canvasTex(512, 256, (g, w, h2) => {
    reseed(33);
    for (let i = 0; i < 62; i++) {
      const t = i / 62, x0 = 14 + t * 470, reach = Math.sin(t * 2.7 + 0.35) * 112 + 10;
      for (const s of [-1, 1]) leafShape(g, x0, h2 / 2, reach, 6, s * (1.02 - t * 0.35) + rand(-0.07, 0.07), 84 + rand(-8, 10), 22 + rand(0, 16));
    }
    g.strokeStyle = '#8a8a3a'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, h2 / 2); g.lineTo(500, h2 / 2); g.stroke();
  })));
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * 6.283 + rand(-0.25, 0.25), len = rand(2.7, 3.6), rise = rand(-0.1, 1.1);
    const f = new THREE.PlaneGeometry(len, 1.25, 14, 2);
    f.rotateX(-Math.PI / 2).translate(len / 2, 0, 0);
    const q = f.attributes.position;
    for (let j = 0; j < q.count; j++) {
      const t = q.getX(j) / len;
      q.setY(j, rise * Math.sin(t * 2.2) - t * t * 1.55 - Math.abs(q.getZ(j)) * 0.42);
    }
    f.computeVertexNormals();
    tinted(f, [rand(0.8, 1.05), rand(0.85, 1), 0.85]);
    f.rotateY(a).translate(top[0], top[1], top[2]);
    bag.add(leafMat, f);
  }
  const nut = cached('nut', () => new THREE.MeshStandardMaterial({ color: 0x5c6420, roughness: 0.55 }));
  for (let i = 0; i < 6; i++) bag.add(nut, new THREE.SphereGeometry(0.16, 10, 8).scale(1, 1.2, 1).translate(top[0] + Math.cos(i) * 0.22, h - 0.28 - (i % 2) * 0.14, top[2] + Math.sin(i) * 0.22));
}

function banana(bag, x, z, s) {
  const stem = cached('stem', () => new THREE.MeshStandardMaterial({ color: 0x6a7a34, roughness: 0.7 }));
  const leafMat = cutout('banana', cached('texbanana', () => canvasTex(512, 256, (g, w, h) => {
    reseed(44);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#3f7a26'); gr.addColorStop(0.5, '#62a034'); gr.addColorStop(1, '#3a7224');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(4, h / 2); g.bezierCurveTo(70, -14, 400, -4, 508, h / 2); g.bezierCurveTo(400, h + 4, 70, h + 14, 4, h / 2); g.fill();
    g.strokeStyle = 'rgba(20,60,10,.35)'; g.lineWidth = 2;
    for (let i = 20; i < 480; i += 9) for (const d of [-1, 1]) { g.beginPath(); g.moveTo(i, h / 2); g.quadraticCurveTo(i + 30, h / 2 + d * 70, i + 46, h / 2 + d * 128); g.stroke(); }
    g.strokeStyle = '#c0d878'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(490, h / 2); g.stroke();
    g.globalCompositeOperation = 'destination-out';      // wind tears the big leaves
    for (let i = 0; i < 12; i++) { const tx = rand(60, 450), d = rand() < 0.5 ? -1 : 1; g.beginPath(); g.moveTo(tx, h / 2 + d * rand(26, 70)); g.lineTo(tx + rand(18, 46), h / 2 + d * 150); g.lineTo(tx + rand(30, 62), h / 2 + d * 150); g.fill(); }
  })));
  for (let k = 0; k < 3; k++) {
    const ox = x + rand(-0.7, 0.7) * s, oz = z + rand(-0.6, 0.6), h = rand(1.5, 2.6) * s;
    bag.add(stem, limb([[ox, 0, oz], [ox + rand(-0.1, 0.1), h * 0.6, oz], [ox + rand(-0.2, 0.2), h, oz]], 0.14 * s, 0.06 * s, { seg: 8, knot: 0.05 }));
    for (let i = 0; i < 7; i++) {
      const a = rand(0, 6.283), len = rand(1.6, 2.5) * s, rise = rand(0.3, 1.5) * s;
      const f = new THREE.PlaneGeometry(len, 0.72 * s, 12, 4);
      f.rotateX(-Math.PI / 2).translate(len / 2 + 0.12, 0, 0);
      const q = f.attributes.position;
      for (let j = 0; j < q.count; j++) { const t = q.getX(j) / len; q.setY(j, rise * Math.sin(t * 2.4) - t * t * 0.75 * s + Math.abs(q.getZ(j)) * 0.3); }
      f.computeVertexNormals();
      tinted(f, [rand(0.85, 1.05), rand(0.9, 1.05), 0.85]);
      f.rotateY(a).translate(ox, h - rand(0, 0.35), oz);
      bag.add(leafMat, f);
    }
  }
}

function bamboo(bag, x, z) {
  const cane = cached('cane', () => new THREE.MeshStandardMaterial({ color: 0x8a9440, roughness: 0.42 }));
  const node = cached('canenode', () => new THREE.MeshStandardMaterial({ color: 0x5c5a26, roughness: 0.6 }));
  for (let i = 0; i < 9; i++) {
    const ox = x + rand(-0.7, 0.7), oz = z + rand(-0.6, 0.6), h = rand(4, 6.8), bend = (ox - x) * rand(0.6, 1.6);
    const pts = [[ox, 0, oz], [ox + bend * 0.2, h * 0.45, oz], [ox + bend * 0.6, h * 0.78, oz], [ox + bend * 1.3, h, oz + rand(-0.4, 0.4)]];
    bag.add(cane, limb(pts, 0.065, 0.028, { seg: 18, radial: 7, knot: 0.01 }));
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new V(...p)));
    for (let t = 0.08; t < 0.95; t += 0.1) { const c = curve.getPointAt(t); bag.add(node, new THREE.TorusGeometry(0.066 - t * 0.035, 0.012, 5, 10).rotateX(Math.PI / 2).translate(c.x, c.y, c.z)); }
    for (let t = 0.55; t <= 1; t += 0.09) { const c = curve.getPointAt(t); canopy(bag, fine(), c.x, c.y, c.z, 0.55, 0.3, 0.55, 3, 0.75); }
  }
}

function bush(bag, x, z, s) {
  canopy(bag, rand() < 0.5 ? broad() : fine(), x, 0.42 * s, z, 0.85 * s, 0.5 * s, 0.8 * s, 16, 0.75 * s);
}

// ------------------------------------------------------------------ the ground cover
function scatter(root, geo, mat, count, put, shadow = false) {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    put(o, i);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    const k = rand(0.7, 1.1);
    mesh.setColorAt(i, c.setRGB(k * rand(0.9, 1.1), k, k * rand(0.8, 1)));
  }
  mesh.receiveShadow = true; mesh.castShadow = shadow;
  root.add(mesh);
}

export function undergrowth(root, x0, x1, { flower = 0xffcf70, density = 1 } = {}) {
  // tufts of three crossed cards
  const card = [0, 1.05, 2.1].map((a) => tinted(new THREE.PlaneGeometry(1, 0.5).translate(0, 0.25, 0).rotateY(a), [1, 1, 1]));
  const tuft = mergeGeometries(card);
  const up = tuft.attributes.normal;
  for (let i = 0; i < up.count; i++) up.setXYZ(i, 0, 1, 0);
  const off = (path) => (rand() < 0.5 ? -1 : 1) * (path + Math.pow(rand(), 1.4) * 10);
  scatter(root, tuft, grassTuft(), Math.round((x1 - x0) * 34 * density), (o) => {
    o.position.set(rand(x0, x1), -0.04, off(3.15));
    o.rotation.set(0, rand(0, 6.3), 0);
    const near = Math.abs(o.position.z) < 4.4 ? 0.55 : 1;
    o.scale.set(rand(0.55, 1.15) * near, rand(0.5, 1.2) * near, rand(0.55, 1.15) * near);
  });
  // ferns: arching fronds
  const fronds = [];
  for (let i = 0; i < 7; i++) {
    const f = tinted(new THREE.PlaneGeometry(0.95, 0.34, 8, 1).rotateX(-Math.PI / 2).translate(0.48, 0, 0), [1, 1, 1]);
    const q = f.attributes.position;
    for (let j = 0; j < q.count; j++) { const t = q.getX(j) / 0.95; q.setY(j, Math.sin(t * 2.5) * 0.42 - t * t * 0.1); }
    fronds.push(f.rotateY((i / 7) * 6.283));
  }
  const fern = mergeGeometries(fronds);
  fern.computeVertexNormals();
  scatter(root, fern, cutout('spray-fern', sprayTex('fern', { count: 40, len: 62, wide: 9, hue: 108, seed: 21 }).clone()), Math.round((x1 - x0) * 1.1), (o) => {
    o.position.set(rand(x0, x1), 0, (rand() < 0.6 ? -1 : 1) * rand(4.4, 12.5));
    o.rotation.set(0, rand(0, 6.3), 0);
    o.scale.setScalar(rand(0.5, 1.15));
  }, true);
  // little flowers
  scatter(root, new THREE.IcosahedronGeometry(0.045, 0), cached('bloom' + flower, () => new THREE.MeshStandardMaterial({ color: flower, emissive: flower, emissiveIntensity: 0.3, roughness: 0.6 })), Math.round((x1 - x0) * 2.2), (o) => {
    o.position.set(rand(x0, x1), rand(0.1, 0.32), off(3.5));
    o.scale.setScalar(rand(0.6, 1.3));
  });
  // pebbles along the edges of the path
  scatter(root, new THREE.IcosahedronGeometry(0.11, 1), photoMat('forest_floor', { color: 0x6a6258, tint: 0xb0a898 }), Math.round((x1 - x0) * 4), (o) => {
    o.position.set(rand(x0, x1), 0.02, (rand() < 0.5 ? -1 : 1) * rand(2.9, 3.8));
    o.rotation.set(rand(0, 3), rand(0, 3), 0);
    o.scale.set(rand(0.3, 1.2), rand(0.2, 0.6), rand(0.3, 1.1));
  });
}

export const forestGround = (w, h) => photoMat('forrest_ground_01', { color: 0x2c3a1c, tint: 0xa8c094, rx: w, ry: h });
export const forestPath = (w, h) => photoMat('brown_mud_leaves_01', { color: 0x5a4a34, tint: 0xa8b8a0, rx: w, ry: h });
export const stonePath = (w, h) => photoMat('cobblestone_floor_08', { color: 0x80708c, tint: 0xc8b8e0, rx: w, ry: h, rough: 0.6 });

// ------------------------------------------------------------------ the whole treeline
export function forest(root, x0, x1) {
  const bag = new Bag();
  for (let x = x0; x < x1; x += 4.2) {
    if (rand() < 0.7) palm(bag, x + rand(-1, 1), -13 - rand(0, 6), rand(6, 8.8));
    tree(bag, x + rand(-1.2, 1.2), -20 - rand(0, 5), rand(1, 1.5));
    if (rand() < 0.3) tree(bag, x + rand(-2, 2), -28 - rand(0, 6), rand(1.5, 2), broad(), 110);
    const pick = rand();
    if (pick < 0.3) banana(bag, x + rand(-0.6, 0.6), -11.2 - rand(0, 1.4), rand(0.85, 1.15));
    else if (pick < 0.55) bamboo(bag, x + rand(-0.6, 0.6), -13.2 - rand(0, 1.5));
    for (let i = 0; i < 3; i++) bush(bag, x + rand(-2.2, 2.2), -9.8 - rand(0, 7), rand(0.6, 1.4));
    if (rand() < 0.5) bush(bag, x + rand(-2, 2), 11.6 + rand(0, 2), rand(0.4, 0.8));
  }
  bag.build(root);
}

// ------------------------------------------------------------------ মাটির ঘর, দোচালা
export function hut(root, x, z, ry, lights) {
  const house = new THREE.Group();
  house.position.set(x, 0, z);
  house.rotation.y = ry;
  root.add(house);
  const bag = new Bag();
  const clay = photoMat('clay_plaster', { color: 0xa87048, tint: 0xd89a68, rx: 2, ry: 1 });
  const mud = photoMat('brown_mud_03', { color: 0x6a4228, tint: 0xc08c66, rx: 2 });
  const wood = photoMat('weathered_planks', { color: 0x4a2c18, tint: 0x9a7458 });
  const cane = cached('cane-dry', () => new THREE.MeshStandardMaterial({ color: 0x9a7c40, roughness: 0.55 }));
  const dark = cached('inside', () => new THREE.MeshStandardMaterial({ color: 0x140a06, emissive: 0xff9430, emissiveIntensity: 0.55, roughness: 1 }));
  const box = (mat, w, h, d, px, py, pz, r = 0.04) => bag.add(mat, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)).translate(px, py, pz));

  box(mud, 5.4, 0.42, 4.1, 0, 0.21, 0.1, 0.16);                        // দাওয়া
  box(mud, 1.3, 0.2, 0.55, 0, 0.1, 2.35, 0.08);                        // step
  box(clay, 3.9, 2.15, 2.55, 0, 1.49, -0.3, 0.14);
  for (const s of [-1, 1]) {                                            // gable ends under the roof
    const sh = new THREE.Shape();
    sh.moveTo(-1.28, 0); sh.quadraticCurveTo(-0.6, 0.55, 0, 0.98); sh.quadraticCurveTo(0.6, 0.55, 1.28, 0);
    bag.add(clay, new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.07).rotateY(Math.PI / 2).translate(s * 1.84, 2.52, -0.3));
  }
  // the door, a little open, lamplight behind it
  box(dark, 0.9, 1.6, 0.04, 0, 1.22, 0.985);
  for (let i = 0; i < 3; i++) box(wood, 0.21, 1.6, 0.06, -0.33 + i * 0.22, 1.22, 1.03, 0.01);
  for (const [w, h, px, py] of [[1.14, 0.13, 0, 2.08], [0.12, 1.72, -0.52, 1.27], [0.12, 1.72, 0.52, 1.27], [1.14, 0.1, 0, 0.45]]) box(wood, w, h, 0.16, px, py, 1.02);
  for (const s of [-1, 1]) {                                            // barred windows
    box(dark, 0.62, 0.62, 0.04, s * 1.27, 1.55, 0.985);
    for (const [w, h, px, py] of [[0.78, 0.09, 0, 0.36], [0.78, 0.11, 0, -0.36], [0.09, 0.72, -0.35, 0], [0.09, 0.72, 0.35, 0]]) box(wood, w, h, 0.14, s * 1.27 + px, 1.55 + py, 1.01);
    for (const dx of [-0.18, 0, 0.18]) bag.add(wood, new THREE.CylinderGeometry(0.022, 0.022, 0.64, 6).translate(s * 1.27 + dx, 1.55, 1.03));
  }
  // painted band of rice-paste along the foot of the wall
  const trim = canvasTex(512, 64, (g, w, h) => { g.strokeStyle = 'rgba(248,236,212,.92)'; g.lineWidth = 3; for (let i = 16; i < w; i += 40) { g.beginPath(); g.arc(i, h / 2, 12, 0, 7); g.arc(i, h / 2, 4, 0, 7); g.stroke(); g.beginPath(); g.moveTo(i + 14, h / 2); g.quadraticCurveTo(i + 20, 8, i + 26, h / 2); g.quadraticCurveTo(i + 20, h - 8, i + 14, h / 2); g.stroke(); } g.fillStyle = 'rgba(248,236,212,.92)'; g.fillRect(0, 3, w, 3); g.fillRect(0, h - 6, w, 3); });
  const trimMat = cached('trim', () => new THREE.MeshStandardMaterial({ map: trim, transparent: true, roughness: 0.9, depthWrite: false }));
  for (const s of [-1, 1]) add(house, new THREE.PlaneGeometry(1.3, 0.22), trimMat, s * 1.25, 0.66, 0.99);

  // the roof: the ridge and eaves curve down toward both ends, thatched thick
  const thatch = photoMat('thatch_roof_angled', { color: 0xa08648, tint: 0xf0d8a8, rx: 3, ry: 1.3, relief: 2, side: THREE.DoubleSide });
  const half = 2.75, ridgeY = 3.78, eaveY = 2.5, droop = (u) => u * u * 0.72;
  const surface = (s, lift, shrink) => {
    const g = new THREE.PlaneGeometry(1, 1, 40, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2, v = 0.5 - p.getY(i);                   // v: 0 ridge, 1 eave
      const y = ridgeY + (eaveY - ridgeY) * v + Math.sin(v * Math.PI) * 0.16 - droop(u) + lift + fbm(u * 6, v * 5, s, 3) * 0.09;
      p.setXYZ(i, u * (half - shrink), y, -0.3 + s * v * (2.02 - shrink));
    }
    g.computeVertexNormals();
    return g;
  };
  for (const s of [-1, 1]) {
    bag.add(thatch, surface(s, 0.16, 0));
    bag.add(thatch, surface(s, -0.02, 0.06));
  }
  // loose straw hanging from the eaves and ends
  const straw = cutout('straw', cached('texstraw', () => canvasTex(256, 128, (g, w, h) => { reseed(66); for (let i = 0; i < 260; i++) { g.strokeStyle = `hsl(${rand(34, 48)}, ${rand(40, 62)}%, ${rand(26, 58)}%)`; g.lineWidth = rand(1, 2.6); const sx = rand(0, w); g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx + rand(-12, 12), rand(30, h)); g.stroke(); } })), { emissiveIntensity: 0.05 });
  const fringe = (px, py, pz, rx, ryy, w = 0.62, h = 0.36) => bag.add(straw, place(tinted(new THREE.PlaneGeometry(w, h).translate(0, -h / 2, 0), [1, 0.96, 0.9]), px, py, pz, rx, ryy, 0));
  for (let u = -0.96; u <= 0.97; u += 0.085) for (const s of [-1, 1]) {
    fringe(u * half, eaveY - droop(u) + 0.2, -0.3 + s * 2.02, s * -0.35 + rand(-0.12, 0.12), s > 0 ? 0 : Math.PI);
    fringe(u * half, eaveY - droop(u) + 0.55, -0.3 + s * 1.55, s * -0.7, s > 0 ? 0 : Math.PI, 0.62, 0.3);
  }
  for (const e of [-1, 1]) for (let v = 0.05; v < 1; v += 0.11) for (const s of [-1, 1]) fringe(e * half, ridgeY + (eaveY - ridgeY) * v - droop(1) + 0.18, -0.3 + s * v * 2.02, rand(-0.15, 0.15), e * Math.PI / 2, 0.45, 0.3);
  // bamboo ridge, eave poles and lashings
  const ridge = (s, v, lift, r) => bag.add(cane, limb(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return [u * (half + 0.06), ridgeY + (eaveY - ridgeY) * v + Math.sin(v * Math.PI) * 0.16 - droop(u) + lift, -0.3 + s * v * 2.02]; }), r, r, { seg: 40, radial: 7, knot: 0.02 }));
  ridge(1, 0, 0.23, 0.09);
  for (const s of [-1, 1]) { ridge(s, 0.5, 0.2, 0.035); ridge(s, 0.93, 0.19, 0.035); }
  for (const px of [-2.2, -0.82, 0.82, 2.2]) bag.add(cane, limb([[px, 0.4, 1.55], [px + 0.02, 1.4, 1.56], [px, eaveY - droop(px / half) + 0.22, 1.5]], 0.065, 0.055, { seg: 8, radial: 8, knot: 0.02 }));

  // household things on the veranda and yard
  const terracotta = cached('terracotta', () => new THREE.MeshStandardMaterial({ color: 0xa4502c, roughness: 0.72 }));
  const pot = (px, py, pz, s) => bag.add(terracotta, new THREE.LatheGeometry([[0.001, 0], [0.13, 0.02], [0.24, 0.16], [0.21, 0.3], [0.09, 0.39], [0.08, 0.46], [0.13, 0.5]].map(([r, y]) => new THREE.Vector2(r, y)), 20).scale(s, s, s).translate(px, py, pz));
  pot(1.72, 0.42, 1.42, 1.1); pot(2.12, 0.42, 1.1, 0.8); pot(1.82, 0.93, 1.42, 0.62);
  for (let i = 0; i < 16; i++) bag.add(wood, new THREE.CylinderGeometry(0.05, 0.065, 0.75, 7).rotateX(Math.PI / 2).rotateY(rand(-0.15, 0.15)).translate(-2.45 + (i % 4) * 0.13 + rand(-0.02, 0.02), 0.48 + Math.floor(i / 4) * 0.11, 0.9));
  bag.build(house);
  const glow = new V(0, 1.4, 1.7).applyAxisAngle(new V(0, 1, 0), ry);
  lights?.push([x + glow.x, glow.y, z + glow.z, 0xff9a3c]);
}
function add(parent, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ------------------------------------------------------------------ মায়া বুড়ির কদমতলা
export function kadamTree(root, x, z) {
  const bag = new Bag();
  const leaves = broad();
  tree(bag, x, z, 1.75, leaves, 330);
  const ball = cached('kadam', () => new THREE.MeshStandardMaterial({ color: 0xffa81c, emissive: 0xd86a00, emissiveIntensity: 0.6, roughness: 0.7 }));
  const hair = cached('kadam-hair', () => new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffe8b0, emissiveIntensity: 0.5, roughness: 0.6 }));
  // each bloom: an orange head bristling with white threads
  const flower = (px, py, pz, r) => {
    bag.add(ball, new THREE.SphereGeometry(r, 12, 9).translate(px, py, pz));
    for (let i = 0; i < 46; i++) {
      const u = 1 - (i / 45) * 2, a = i * 2.4, q = Math.sqrt(1 - u * u), n = new V(Math.cos(a) * q, u, Math.sin(a) * q);
      const pin = new THREE.CylinderGeometry(0.004, 0.004, r * 0.55, 3).translate(0, r * 1.22, 0);
      pin.applyQuaternion(Q.setFromUnitVectors(new V(0, 1, 0), n));
      bag.add(hair, pin.translate(px, py, pz));
    }
  };
  for (let i = 0; i < 70; i++) flower(x + rand(-4, 4), rand(5.2, 9), z + rand(-1.6, 3.4), rand(0.13, 0.2));
  for (let i = 0; i < 24; i++) flower(x - 1 + rand(-3.6, 3.6), 0.11, z + 5 + rand(-3, 2.4), rand(0.07, 0.11));
  bag.build(root);
}
