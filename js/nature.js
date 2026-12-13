// Natural rock, earth and foliage for the realistic lands (Patalpuri): noise-shaped meshes,
// painted stone textures with bump, and physically based materials instead of toon shading.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ------------------------------------------------------------------ noise
let s = 1;
export const rand = (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); };
export const reseed = (n) => { s = n; };

const P = new Uint8Array(512);
{ const p = [...Array(256).keys()]; let k = 99; for (let i = 255; i > 0; i--) { k = (k * 16807) % 2147483647; const j = k % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;
function grad(h, x, y, z) { const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); }
export function noise3(x, y, z) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
  x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
  const u = fade(x), v = fade(y), w = fade(z);
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  return lerp(lerp(lerp(grad(P[AA] & 15, x, y, z), grad(P[BA] & 15, x - 1, y, z), u), lerp(grad(P[AB] & 15, x, y - 1, z), grad(P[BB] & 15, x - 1, y - 1, z), u), v),
    lerp(lerp(grad(P[AA + 1] & 15, x, y, z - 1), grad(P[BA + 1] & 15, x - 1, y, z - 1), u), lerp(grad(P[AB + 1] & 15, x, y - 1, z - 1), grad(P[BB + 1] & 15, x - 1, y - 1, z - 1), u), v), w);
}
export function fbm(x, y, z, oct = 5) {
  let a = 0.5, f = 1, sum = 0;
  for (let i = 0; i < oct; i++) { sum += a * noise3(x * f, y * f, z * f); f *= 2.03; a *= 0.5; }
  return sum;
}

// ------------------------------------------------------------------ textures
function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
// a tileable value field painted from 3D noise on a torus, so textures repeat without seams
function tileField(size, scale, oct, fn) {
  const img = new ImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = (x / size) * Math.PI * 2, b = (y / size) * Math.PI * 2;
    const n = fbm(Math.cos(a) * scale, Math.sin(a) * scale + Math.cos(b) * scale, Math.sin(b) * scale, oct);
    const [r, g, bl] = fn(n, x, y);
    const i = (y * size + x) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = bl; img.data[i + 3] = 255;
  }
  return img;
}
const cache = {};
function texPair(key, size, scale, colorFn, repeat) {
  if (cache[key]) return cache[key];
  const fields = [];
  const color = canvas(size, size, (g) => g.putImageData(tileField(size, scale, 6, (n, x, y) => { fields.push(n); return colorFn(n, x, y); }), 0, 0));
  const bump = canvas(size, size, (g) => {
    const img = g.createImageData(size, size);
    fields.forEach((n, i) => { const v = Math.max(0, Math.min(255, 128 + n * 300)); img.data.set([v, v, v, 255], i * 4); });
    g.putImageData(img, 0, 0);
  });
  const map = new THREE.CanvasTexture(color), bumpMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bumpMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; }
  return (cache[key] = { map, bumpMap });
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// weathered grey-brown stone with cracks and lichen
export function stoneTextures() {
  return texPair('stone', 256, 2.2, (n, x, y) => {
    const crack = Math.abs(noise3(x * 0.06, y * 0.06, 3.1)) < 0.035 ? 0.45 : 1;
    const strata = 0.5 + 0.5 * Math.sin(y * 0.09 + n * 6);
    let c = mix([62, 56, 58], [128, 118, 112], clamp01(0.5 + n * 1.6));
    c = mix(c, [96, 84, 76], strata * 0.25);
    if (n > 0.18) c = mix(c, [84, 96, 70], clamp01((n - 0.18) * 4) * 0.5);      // lichen
    return c.map((v) => v * crack);
  }, 1);
}
// earth path with pebbles, used outside the cave
export function earthTextures() {
  return texPair('earth', 256, 3, (n, x, y) => {
    let c = mix([58, 46, 38], [104, 86, 66], clamp01(0.5 + n * 1.8));
    const peb = noise3(x * 0.35, y * 0.35, 7.7);
    if (peb > 0.32) c = mix(c, [138, 128, 118], clamp01((peb - 0.32) * 5));
    return c;
  }, 1);
}
// short grass and moss
export function grassTextures() {
  return texPair('grass', 256, 3.5, (n, x, y) => {
    const blade = noise3(x * 0.9, y * 0.25, 1.3);
    let c = mix([22, 36, 22], [62, 84, 44], clamp01(0.5 + n * 1.5 + blade * 0.4));
    if (n < -0.22) c = mix(c, [58, 46, 36], clamp01((-0.22 - n) * 4));            // bare earth
    return c;
  }, 1);
}
// damp dark cave floor
export function caveFloorTextures() {
  return texPair('cave', 256, 2.6, (n) => mix([30, 24, 26], [84, 70, 66], clamp01(0.5 + n * 1.7)), 1);
}

const matCache = {};
export function rockMaterial(tint = 0xffffff, key = 'rock') {
  return (matCache[key + tint] ||= new THREE.MeshStandardMaterial({ color: tint, vertexColors: true, roughness: 0.94, metalness: 0, bumpScale: 2.2, ...stoneTextures() }));
}
export function groundMaterial(kind, repeatX, repeatY) {
  const t = { earth: earthTextures, grass: grassTextures, cave: caveFloorTextures }[kind]();
  const map = t.map.clone(), bumpMap = t.bumpMap.clone();
  for (const x of [map, bumpMap]) { x.needsUpdate = true; x.repeat.set(repeatX, repeatY); }
  return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 1.6, roughness: 1, metalness: 0 });
}

// ------------------------------------------------------------------ rocks
// a boulder: an icosphere pushed out by layered noise, with darker crevices and pale tops
export function rockGeometry(seed, detail = 3, rough = 0.42, moss = 0) {
  // weld the icosphere so the rock gets smooth, rounded shading instead of flat facets
  const ico = new THREE.IcosahedronGeometry(1, detail);
  ico.deleteAttribute('uv'); ico.deleteAttribute('normal');
  const g = mergeVertices(ico);
  ico.dispose();
  const p = g.attributes.position, n = new THREE.Vector3(), colors = [], uvs = [];
  const o = seed * 13.37;
  // a few flat breaks, where lumps of the boulder have split away
  const cuts = [0, 1, 2, 3, 4].map((c) => ({
    dir: new THREE.Vector3(noise3(o + c * 7.3, 1.1, 2.2), noise3(3.3, o + c * 5.1, 4.4), noise3(5.5, 6.6, o + c * 3.7)).addScalar(1e-3).normalize(),
    at: 0.72 + Math.abs(noise3(c * 2.9, o, 0.5)) * 0.5,
  }));
  const q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    n.fromBufferAttribute(p, i).normalize();
    const d = fbm(n.x * 1.6 + o, n.y * 1.6 + o, n.z * 1.6, 5);
    const ridge = 1 - Math.abs(noise3(n.x * 3 + o, n.y * 3, n.z * 3 - o));
    const k = 1 + d * rough * 2 + ridge * rough * 0.35;
    q.set(n.x * k, n.y * k * 0.9, n.z * k);
    let broken = 0;
    for (const cut of cuts) {
      const over = q.dot(cut.dir) - cut.at;
      if (over > 0) { q.addScaledVector(cut.dir, -over * 0.9); broken = Math.min(1, broken + over * 2); }
    }
    q.y += (Math.round(q.y * 3.4) / 3.4 - q.y) * 0.5;
    q.addScaledVector(n, noise3(n.x * 8 + o, n.y * 8, n.z * 8) * rough * 0.12);
    p.setXYZ(i, q.x, q.y, q.z);
    const shade = clamp01(0.55 + d * 1.4 - broken * 0.12);
    let c = [shade, shade * 0.96, shade * 0.95];
    if (moss && n.y > 0.35) c = mix(c, [0.32, 0.4, 0.24], clamp01((n.y - 0.35) * 2.2) * moss);
    colors.push(...c);
    uvs.push(Math.atan2(n.z, n.x) / Math.PI + 1, n.y + 1);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

// rocks collected per material and merged into single meshes
// shaping a boulder is slow, so a dozen of each kind are moulded and then copied
const moulds = new Map();
function castRock(seed, detail, rough, moss) {
  const shape = Math.abs(Math.floor(seed * 7)) % 12, key = [shape, detail, rough, moss].join();
  if (!moulds.has(key)) moulds.set(key, rockGeometry(shape * 29 + 3, detail, rough, moss));
  return moulds.get(key).clone();
}

export class RockPile {
  constructor() { this.parts = new Map(); }
  add(mat, x, y, z, sx, sy = sx, sz = sx, ry = 0, opts = {}) {
    const g = castRock(this.parts.size * 31 + x * 7.1 + z * 3.3 + y, opts.detail ?? 3, opts.rough ?? 0.42, opts.moss ?? 0);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(opts.rx || 0, ry, opts.rz || 0)), new THREE.Vector3(sx, sy, sz)));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
  }
  // a pointed stalactite or stalagmite, rough and wet looking
  spike(mat, x, y, z, r, h, down) {
    const g = new THREE.ConeGeometry(1, 1, 10, 6, true);
    const p = g.attributes.position, colors = [];
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const k = 1 + fbm(vx * 2 + x, vy * 3, vz * 2 + z, 3) * 0.6;
      p.setXYZ(i, vx * k, vy, vz * k);
      const sh = 0.5 + (vy + 0.5) * 0.4;
      colors.push(sh, sh * 0.92, sh * 0.9);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(down ? Math.PI : 0, rand(0, 3), 0)), new THREE.Vector3(r, h, r)));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
  }
  build(parent, shadows = true) {
    for (const [mat, list] of this.parts) {
      // cones and cylinders come indexed, icospheres do not: unify before merging
      const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
      const mesh = new THREE.Mesh(mergeGeometries(flat), mat);
      mesh.castShadow = shadows; mesh.receiveShadow = true;
      parent.add(mesh);
      list.forEach((g) => g.dispose());
    }
  }
}

// ------------------------------------------------------------------ plants
const barkMat = () => (matCache.bark ||= new THREE.MeshStandardMaterial({ color: 0x3a2e26, roughness: 1, bumpScale: 3, ...stoneTextures() }));
const leafMat = () => (matCache.leaf ||= new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9, flatShading: false }));
const bladeMat = () => (matCache.blade ||= new THREE.MeshStandardMaterial({ color: 0x3c5a32, roughness: 0.85, side: THREE.DoubleSide }));

// a gnarled tree: bent trunk, a few limbs and clumps of foliage
// a twig with a dozen pointed leaves, painted once and cut out by its alpha
const sprayMat = () => (matCache.spray ||= (() => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, r = Math.sqrt((i + 1) / 46) * 100, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
    g.save();
    g.translate(x, y); g.rotate(a + ((i * 7) % 5) * 0.3);
    g.fillStyle = `hsl(${92 + (i * 13) % 28}, ${42 + (i % 4) * 6}%, ${20 + (i * 11) % 17}%)`;
    g.beginPath(); g.moveTo(-28, 0); g.quadraticCurveTo(0, -15, 28, 0); g.quadraticCurveTo(0, 15, -28, 0); g.fill();
    g.strokeStyle = 'rgba(200,220,140,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-26, 0); g.lineTo(24, 0); g.stroke();
    g.restore();
  }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.82 });
})());
export function addTree(pile, x, z, h = 6) {
  const trunk = new THREE.CylinderGeometry(0.18, 0.42, 1, 8, 8);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin((y + 0.5) * 2.4 + x) * 0.18); p.setZ(i, p.getZ(i) + fbm(y * 3, x, z, 2) * 0.12); }
  trunk.computeVertexNormals();
  trunk.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, h * 0.42, z), new THREE.Quaternion(), new THREE.Vector3(1.3, h * 0.84, 1.3)));
  if (!pile.parts.has(barkMat())) pile.parts.set(barkMat(), []);
  pile.parts.get(barkMat()).push(trunk);
  // branches carrying sprays of real-shaped leaves
  const mat = sprayMat();
  if (!pile.parts.has(mat)) pile.parts.set(mat, []);
  for (let k = 0; k < 7; k++) {
    const tip = new THREE.Vector3(x + rand(-1.9, 1.9), h * 0.82 + rand(-0.8, 1.3), z + rand(-1.6, 1.6));
    const root = new THREE.Vector3(x, h * rand(0.55, 0.75), z), dir = tip.clone().sub(root);
    const limb = new THREE.CylinderGeometry(0.03, 0.12, dir.length(), 5, 1);
    limb.applyMatrix4(new THREE.Matrix4().compose(root.clone().add(tip).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), new THREE.Vector3(1, 1, 1)));
    pile.parts.get(barkMat()).push(limb);
    for (let i = 0; i < 24; i++) {
      const q = new THREE.PlaneGeometry(1, 1), sc = rand(0.7, 1.25), shade = rand(0.55, 1);
      q.setAttribute('color', new THREE.Float32BufferAttribute(Array(4).fill([shade * rand(0.85, 1.1), shade, shade * 0.85]).flat(), 3));
      q.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(tip.x + rand(-0.9, 0.9), tip.y + rand(-0.55, 0.55), tip.z + rand(-0.9, 0.9)),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(-1.3, 0.5), rand(0, 6.3), rand(-0.6, 0.6))),
        new THREE.Vector3(sc, sc, sc)));
      pile.parts.get(mat).push(q);
    }
  }
}

// a field of thin grass blades as one mesh
export function grassField(parent, x0, x1, zBands, count) {
  const blades = [];
  for (let i = 0; i < count; i++) {
    const [za, zb] = zBands[i % zBands.length];
    const x = rand(x0, x1), z = rand(za, zb), h = rand(0.25, 0.7);
    for (let k = 0; k < 3; k++) {
      const g = new THREE.PlaneGeometry(0.05, h, 1, 3);
      const pp = g.attributes.position;
      for (let j = 0; j < pp.count; j++) { const y = pp.getY(j) + h / 2; pp.setX(j, pp.getX(j) * (1 - y / h)); pp.setZ(j, (y / h) ** 2 * rand(0.05, 0.2)); }
      g.translate(0, h / 2, 0);
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x + rand(-0.15, 0.15), 0, z + rand(-0.15, 0.15)), new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(-0.25, 0.25), rand(0, 6.28), rand(-0.25, 0.25))), new THREE.Vector3(1, 1, 1)));
      blades.push(g);
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(blades), bladeMat());
  mesh.receiveShadow = true;
  parent.add(mesh);
  blades.forEach((g) => g.dispose());
}

// a heavy carved stone slab for the cave door
export function doorMaterial() {
  return (matCache.door ||= new THREE.MeshStandardMaterial({ color: 0x9a8a80, roughness: 0.9, bumpScale: 3, ...stoneTextures() }));
}

// ------------------------------------------------------------------ materials for ordinary props
// planks with grain and knots
export function woodTextures() {
  return texPair('wood', 256, 1.4, (n, x, y) => {
    const grain = 0.5 + 0.5 * Math.sin(x * 0.35 + n * 18 + noise3(x * 0.02, y * 0.2, 2) * 6);
    const plank = (y % 64) < 2 ? 0.45 : 1;
    return mix([70, 46, 28], [150, 108, 70], clamp01(grain * 0.7 + n)).map((v) => v * plank);
  }, 1);
}
// neutral weathering: soft dirt and scratches, multiplied over the prop's own colour
export function grimeTextures() {
  return texPair('grime', 256, 2.8, (n, x, y) => {
    const v = clamp01(0.82 + n * 0.7 + (noise3(x * 0.5, y * 0.05, 9) > 0.42 ? -0.15 : 0));
    return [v * 255, v * 250, v * 244];
  }, 1);
}
export function sandTextures() {
  return texPair('sand', 256, 4, (n, x, y) => {
    const ripple = 0.5 + 0.5 * Math.sin(y * 0.22 + n * 10);
    return mix([150, 124, 86], [214, 190, 146], clamp01(0.45 + n * 1.3 + ripple * 0.15));
  }, 1);
}
export function marbleTextures() {
  return texPair('marble', 256, 1.8, (n, x, y) => {
    const vein = Math.abs(Math.sin((x + y) * 0.03 + n * 9));
    const tile = (x % 64 < 2 || y % 64 < 2) ? 0.72 : 1;
    return mix([142, 128, 146], [228, 218, 226], clamp01(vein)).map((v) => v * tile);
  }, 1);
}
export function thatchTextures() {
  return texPair('thatch', 256, 2.4, (n, x, y) => {
    const straw = 0.5 + 0.5 * Math.sin(x * 1.4 + noise3(x * 0.15, y * 0.08, 4.2) * 5);
    const layer = (y % 32) < 3 ? 0.62 : 1;
    return mix([112, 84, 34], [196, 158, 76], clamp01(straw * 0.65 + n + 0.2)).map((v) => v * layer);
  }, 2);
}
export function mudTextures() {
  return texPair('mud', 256, 2.6, (n, x, y) => {
    const sweep = 0.5 + 0.5 * Math.sin(x * 0.05 + y * 0.04 + n * 7);
    return mix([122, 82, 52], [186, 136, 94], clamp01(0.45 + n * 1.3 + sweep * 0.18));
  }, 1);
}
export function terracottaTextures() {
  return texPair('terracotta', 256, 2.2, (n, x, y) => {
    const brick = (y % 32 < 2 || ((x + (Math.floor(y / 32) % 2) * 32) % 64) < 2) ? 0.58 : 1;
    return mix([118, 46, 30], [192, 88, 56], clamp01(0.5 + n * 1.5)).map((v) => v * brick);
  }, 2);
}

// pick a believable PBR material for architectural & prop colours: gold, iron, wood, thatch, mud, terracotta, stone
export function realMaterial(color, opts = {}) {
  const { kind = '', ...rest } = opts;
  const key = `real:${kind}:${color}:${rest.side || 0}`;
  if (matCache[key]) return matCache[key];
  const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
  const gold = kind === 'gold' || (!kind && r > 190 && g > 140 && b < 110);
  const iron = kind === 'iron' || (!kind && r < 55 && g < 55 && b < 65);
  const thatch = kind === 'thatch';
  const mud = kind === 'mud';
  const terra = kind === 'terracotta';
  const wood = kind === 'wood' || (!kind && !gold && !iron && r > g && g > b && r - b > 28 && r < 200);
  const t = thatch ? thatchTextures() : mud ? mudTextures() : terra ? terracottaTextures() : wood ? woodTextures() : grimeTextures();
  return (matCache[key] = new THREE.MeshStandardMaterial({
    color: thatch || mud || terra ? 0xffffff : color,
    map: t.map,
    bumpMap: t.bumpMap,
    bumpScale: thatch ? 2.2 : terra ? 1.8 : wood ? 1.5 : mud ? 1.2 : 0.85,
    roughness: gold ? 0.28 : iron ? 0.38 : wood ? 0.82 : thatch ? 0.95 : 0.88,
    metalness: gold ? 0.86 : iron ? 0.78 : 0.02,
    ...rest,
  }));
}
export function surfaceMaterial(kind, rx, ry, extra = {}) {
  const t = { sand: sandTextures, marble: marbleTextures, wood: woodTextures, stone: stoneTextures, mud: mudTextures, terracotta: terracottaTextures }[kind]();
  const map = t.map.clone(), bumpMap = t.bumpMap.clone();
  for (const x of [map, bumpMap]) { x.needsUpdate = true; x.repeat.set(rx, ry); }
  return new THREE.MeshStandardMaterial({
    map, bumpMap,
    bumpScale: kind === 'marble' ? 0.65 : 1.35,
    roughness: kind === 'marble' ? 0.26 : kind === 'wood' ? 0.78 : 0.94,
    metalness: kind === 'marble' ? 0.08 : 0,
    ...extra,
  });
}

// a coconut palm: curved ringed trunk and drooping fronds made of leaflets
const frondMat = () => (matCache.frond ||= new THREE.MeshStandardMaterial({ color: 0x3d6e2c, roughness: 0.76, side: THREE.DoubleSide }));
export function addPalm(pile, x, z, h = 7) {
  const lean = rand(-0.5, 0.5), trunk = [];
  const seg = new THREE.CylinderGeometry(0.16, 0.26, 1, 9, 12);
  const p = seg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 0.5, ring = 1 + (Math.sin(y * 60) > 0.6 ? 0.11 : 0);
    p.setXYZ(i, p.getX(i) * ring + Math.sin(y * 1.6) * lean * 1.4 / h * 3, p.getY(i), p.getZ(i) * ring);
  }
  seg.computeVertexNormals();
  seg.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, h / 2, z), new THREE.Quaternion(), new THREE.Vector3(1.2, h, 1.2)));
  trunk.push(seg);
  const topX = x + Math.sin(1.6) * lean * 1.4 * 3 * 1.2 / h, top = new THREE.Vector3(topX, h, z);
  const fronds = [];
  for (let f = 0; f < 11; f++) {
    const a = (f / 11) * Math.PI * 2 + rand(0, 0.3), len = rand(2.6, 3.6);
    for (let k = 0; k < 14; k++) {
      const t = k / 14, dist = t * len, droop = -t * t * 1.8;
      for (const side of [-1, 1]) {
        const leaf = new THREE.PlaneGeometry(0.085, 0.92 * (1 - t * 0.58));
        leaf.translate(0, 0.46 * (1 - t * 0.58), 0);
        leaf.applyMatrix4(new THREE.Matrix4().compose(
          new THREE.Vector3(top.x + Math.cos(a) * dist, top.y + droop + 0.2, top.z + Math.sin(a) * dist),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(side * 1.1, -a, -0.6 - t)), new THREE.Vector3(1, 1, 1)));
        fronds.push(leaf);
      }
    }
  }
  if (!pile.parts.has(barkMat())) pile.parts.set(barkMat(), []);
  pile.parts.get(barkMat()).push(...trunk);
  if (!pile.parts.has(frondMat())) pile.parts.set(frondMat(), []);
  pile.parts.get(frondMat()).push(...fronds);
}

// Ancient Bengali Banyan / Shewra / Kadam tree with gnarled limbs, aerial hanging roots & organic canopy
export function addBanyanTree(pile, x, z, s = 1.2, tint = [0.14, 0.28, 0.14]) {
  const bMat = barkMat(), lMat = leafMat();
  if (!pile.parts.has(bMat)) pile.parts.set(bMat, []);
  if (!pile.parts.has(lMat)) pile.parts.set(lMat, []);

  const h = 3.8 * s;
  const trunk = new THREE.CylinderGeometry(0.28 * s, 0.58 * s, h, 10, 8);
  const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i);
    const flare = y < -h * 0.3 ? 1 + ((-h * 0.3 - y) / h) * 0.9 : 1;
    tp.setX(i, tp.getX(i) * flare + Math.sin(y * 1.4 + x) * 0.14 * s);
    tp.setZ(i, tp.getZ(i) * flare + fbm(y * 2, x, z, 2) * 0.14 * s);
  }
  trunk.computeVertexNormals();
  trunk.translate(x, h * 0.48, z);
  pile.parts.get(bMat).push(trunk);

  // Spreading limbs + hanging aerial roots (বটের ঝুরি)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rand(0, 0.5);
    const len = rand(1.8, 2.5) * s;
    const limb = new THREE.CylinderGeometry(0.09 * s, 0.2 * s, len, 7, 4);
    limb.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(x + Math.cos(a) * len * 0.36, h * 0.88 + len * 0.18, z + Math.sin(a) * len * 0.36),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85)),
      new THREE.Vector3(1, 1, 1)
    ));
    pile.parts.get(bMat).push(limb);

    const rx = x + Math.cos(a) * len * 0.68, rz = z + Math.sin(a) * len * 0.68;
    const rootH = h * 0.9;
    const aerial = new THREE.CylinderGeometry(0.025 * s, 0.04 * s, rootH, 5, 3);
    aerial.translate(rx, rootH * 0.5, rz);
    pile.parts.get(bMat).push(aerial);
  }

  // Multi-layered organic leaf clusters
  for (let k = 0; k < 10; k++) {
    const g = rockGeometry(x * 5 + k * 19 + z, 2, 0.5);
    const c = g.attributes.color;
    for (let i = 0; i < c.count; i++) {
      const v = c.getX(i);
      c.setXYZ(i, tint[0] + v * 0.16, tint[1] + v * 0.28, tint[2] + v * 0.14);
    }
    const r = rand(1.1, 1.85) * s;
    const ang = (k / 10) * Math.PI * 2;
    const rad = k < 2 ? rand(0, 0.6) * s : rand(1.0, 2.2) * s;
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(x + Math.cos(ang) * rad, h * 0.98 + (k < 2 ? 0.85 * s : rand(-0.2, 0.55) * s), z + Math.sin(ang) * rad),
      new THREE.Quaternion(),
      new THREE.Vector3(r * 1.15, r * 0.72, r * 1.15)
    ));
    pile.parts.get(lMat).push(g);
  }
}

// Broad-leaved Bengali banana plant (কলাগাছ) with curved pseudostem and arching translucent green fronds
const bananaMat = () => (matCache.banana ||= new THREE.MeshStandardMaterial({ color: 0x528f34, roughness: 0.68, side: THREE.DoubleSide }));
export function addBananaPlant(pile, x, z, s = 1) {
  const m = bananaMat();
  if (!pile.parts.has(m)) pile.parts.set(m, []);
  const stem = new THREE.CylinderGeometry(0.11 * s, 0.18 * s, 1.85 * s, 8, 4);
  stem.translate(x, 0.9 * s, z);
  pile.parts.get(m).push(stem);

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand(0, 0.35);
    const len = rand(1.5, 2.1) * s;
    const leaf = new THREE.PlaneGeometry(0.46 * s, len, 3, 8);
    const lp = leaf.attributes.position;
    for (let j = 0; j < lp.count; j++) {
      const t = (lp.getY(j) + len / 2) / len;
      const arch = Math.sin(t * Math.PI * 0.82) * 0.55 * s - t * t * 0.65 * s;
      const cup = Math.abs(lp.getX(j)) * 0.28;
      lp.setZ(j, arch - cup);
      lp.setX(j, lp.getX(j) * (0.45 + Math.sin(t * Math.PI) * 0.75));
    }
    leaf.computeVertexNormals();
    leaf.translate(0, len / 2, 0);
    leaf.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(x, 1.72 * s, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.92 + rand(0, 0.28), a, 0, 'YXZ')),
      new THREE.Vector3(1, 1, 1)
    ));
    pile.parts.get(m).push(leaf);
  }
}

// Woodland ferns and wildflower tufts to enrich forest & mountain roadsides
export function fernsAndShrubs(parent, x0, x1, zBands, count, flowerHex = 0xffd27a) {
  const fronds = [], blooms = [];
  for (let i = 0; i < count; i++) {
    const [za, zb] = zBands[i % zBands.length];
    const x = rand(x0, x1), z = rand(za, zb), sc = rand(0.65, 1.25);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2 + rand(0, 0.4);
      const g = new THREE.PlaneGeometry(0.22 * sc, 0.75 * sc, 1, 4);
      const pp = g.attributes.position;
      for (let j = 0; j < pp.count; j++) {
        const t = (pp.getY(j) + 0.375 * sc) / (0.75 * sc);
        pp.setX(j, pp.getX(j) * Math.sin(t * Math.PI));
        pp.setZ(j, -t * t * 0.28 * sc);
      }
      g.computeVertexNormals();
      g.translate(0, 0.375 * sc, 0);
      g.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(x, 0.02, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0.68, a, 0)),
        new THREE.Vector3(1, 1, 1)
      ));
      fronds.push(g);
    }
    if (i % 3 === 0) {
      const b = new THREE.OctahedronGeometry(0.075 * sc, 0);
      b.translate(x + rand(-0.2, 0.2), 0.36 * sc, z + rand(-0.2, 0.2));
      blooms.push(b);
    }
  }
  if (fronds.length) {
    const fm = new THREE.Mesh(mergeGeometries(fronds), frondMat());
    fm.castShadow = fm.receiveShadow = true;
    parent.add(fm);
    fronds.forEach((g) => g.dispose());
  }
  if (blooms.length) {
    const bm = new THREE.Mesh(
      mergeGeometries(blooms),
      new THREE.MeshStandardMaterial({ color: flowerHex, emissive: flowerHex, emissiveIntensity: 0.35, roughness: 0.5 })
    );
    parent.add(bm);
    blooms.forEach((g) => g.dispose());
  }
}

