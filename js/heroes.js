// Prince Arindam and the Rakkhos, modelled in smooth clay (see sculpt.js). Both keep the same joints
// as every other character (hips, spine, neck, head, two legs, two arms) so animate() drives them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sculpt, field, ell, cap, both } from './sculpt.js';
import { noise3, fbm, rand, reseed } from './nature.js';

const geos = new Map(), mats = new Map();
export { mats };
export const cached = (map, key, make) => (map.has(key) ? map.get(key) : map.set(key, make()).get(key));
export const clay = (key, forms, opts) => cached(geos, key, () => sculpt(forms, opts));

// ------------------------------------------------------------------ surfaces
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
// what polished metal and eyes reflect: a night sky above, firelight round the sides
let env = null;
export const envTex = () => (env ||= (() => {
  const t = canvasTex(256, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#9fb8ee'); gr.addColorStop(0.42, '#3a3040'); gr.addColorStop(0.55, '#c8702c'); gr.addColorStop(1, '#1a0e0a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (const [x, y, r] of [[40, 50, 18], [150, 30, 24], [215, 72, 14]]) {
      const l = g.createRadialGradient(x, y, 1, x, y, r);
      l.addColorStop(0, '#fff6e0'); l.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
})());

// a cool edge light so figures stand out from dark rock
const rim = (mat, strength = 1) => {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
      outgoingLight += fr * vec3(0.20, 0.24, 0.42) * ${strength.toFixed(2)} * (0.3 + diffuseColor.rgb);
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'hero-rim' + strength;
  return mat;
};
export const std = (key, o, edge = 1) => cached(mats, key, () => rim(new THREE.MeshStandardMaterial(o), edge));
export const metal = (key, color, roughness = 0.28) => std(key, { color, metalness: 0.95, roughness, envMap: envTex(), envMapIntensity: 1.15 }, 0.5);
const pores = () => cached(mats, 'pores', () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  reseed(91);
  for (let i = 0; i < 5200; i++) { const v = rand() < 0.5 ? 96 : 164; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(0.5, 1.8), 0, 7); g.fill(); }
}, false));
export const skinMat = (key, bump = 0.5, rough = 0.56) => cached(mats, key, () => {
  const t = pores().clone(); t.needsUpdate = true; t.repeat.set(5, 9);
  return rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, bumpMap: t, bumpScale: bump }), 1);
});
export const painted = () => std('painted', { vertexColors: true, roughness: 0.66 });

export function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const node = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// a tapering curved strand: a lock of hair, a brow, a horn, a tusk
export function strand(points, r0, r1, { seg = 16, radial = 6, ridge = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial);
  const p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    curve.getPointAt(t, c);
    const r = (r0 + (r1 - r0) * t) * (1 + (ridge ? Math.abs(Math.sin(t * 34)) * ridge * (1 - t) : 0));
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
export const strands = (parent, list, mat) => add(parent, mergeGeometries(list), mat);
export const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// beads strung along a curve
export function beads(parent, pts, r, count, mat) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const list = [];
  for (let i = 0; i < count; i++) {
    const q = curve.getPointAt(i / (count - 1));
    list.push(new THREE.SphereGeometry(r, 8, 6).translate(q.x, q.y, q.z));
  }
  return add(parent, mergeGeometries(list), mat);
}
// front surface of a clay form at (x, y), so jewels sit on the chest and not inside it
export function frontZ(forms, x, y) {
  for (let z = 0.45; z > -0.1; z -= 0.004) if (field(forms, x, y, z) < 0) return z + 0.006;
  return 0.05;
}

export function eye(parent, x, y, z, r, iris, glow = 0) {
  const map = cached(mats, 'iris' + iris, () => canvasTex(256, 128, (g, w, h) => {
    const [white, outer, inner, slit] = iris.split('|');
    g.fillStyle = white; g.fillRect(0, 0, w, h);
    const cx = 64, cy = 64;                                     // u = .25 faces forward
    const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 22);
    gr.addColorStop(0, inner); gr.addColorStop(0.75, outer); gr.addColorStop(1, '#140806');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 22, 0, 7); g.fill();
    g.fillStyle = '#060203'; g.beginPath();
    if (slit) g.ellipse(cx, cy, 4, 15, 0, 0, 7); else g.arc(cx, cy, 9, 0, 7);
    g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + 8, cy - 8, 4, 0, 7); g.fill();
  }));
  const mat = std('eye' + iris, { map, roughness: 0.12, envMap: envTex(), envMapIntensity: 0.35, emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? map : null, emissiveIntensity: glow }, 0.2);
  return add(parent, new THREE.SphereGeometry(r, 20, 14), mat, x, y, z);
}

export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const sat = (v) => Math.max(0, Math.min(1, v));
export const near = (x, y, z, cx, cy, cz, rx, ry, rz) => sat(1.6 - Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz) * 1.6);

// ================================================================== রাজপুত্র অরিন্দম
const SKIN = [0.80, 0.57, 0.40];
const princeSkin = (x, y, z) => mix(SKIN, [0.74, 0.47, 0.32], sat(fbm(x * 30, y * 30, z * 30, 3) + 0.2) * 0.45);

function princeHead(head) {
  const forms = [
    ell([0, 0.022, -0.016], [0.132, 0.155, 0.152]),
    ...both(cap([0.092, -0.035, 0.0], [0.012, -0.125, 0.082], 0.048, 0.034, 0.055)),
    ell([0, -0.052, 0.062], [0.094, 0.078, 0.076], 0.055),
    ...both(ell([0.066, -0.022, 0.078], [0.044, 0.034, 0.046], 0.04)),
    ell([0, -0.128, 0.095], [0.032, 0.026, 0.028], 0.03),
    ...both(cap([0.016, 0.048, 0.126], [0.08, 0.044, 0.104], 0.016, 0.012, 0.03)),
    ...both(ell([0.049, 0.01, 0.146], [0.033, 0.019, 0.032], 0.012, true)),
    cap([0, 0.03, 0.132], [0, -0.032, 0.166], 0.01, 0.015, 0.022),
    ...both(ell([0.014, -0.038, 0.15], [0.013, 0.01, 0.012], 0.012)),
    ...both(cap([0.035, -0.074, 0.13], [0.005, -0.069, 0.148], 0.0055, 0.009, 0.012)),
    ...both(cap([0.025, -0.087, 0.132], [0.002, -0.09, 0.144], 0.006, 0.011, 0.012)),
    ...both(cap([0, -0.0805, 0.152], [0.039, -0.076, 0.14], 0.0032, 0.0026, 0.005, true)),
    ...both(ell([0.134, -0.004, -0.014], [0.015, 0.038, 0.026], 0.014)),
    ...both(ell([0.143, -0.002, -0.006], [0.008, 0.022, 0.012], 0.006, true)),
    cap([0, -0.09, -0.02], [0, -0.21, -0.022], 0.062, 0.06, 0.045),
  ];
  const paint = (x, y, z) => {
    let c = princeSkin(x, y, z);
    c = mix(c, [0.78, 0.40, 0.32], near(Math.abs(x), y, z, 0.072, -0.03, 0.11, 0.04, 0.035, 0.05) * 0.4);      // cheeks
    c = mix(c, [0.62, 0.29, 0.27], near(x, y, z, 0, -0.08, 0.142, 0.036, 0.016, 0.022));                       // lips
    c = mix(c, [0.45, 0.31, 0.25], sat((-0.055 - y) * 14) * sat(z * 8) * 0.28 * (1 - near(x, y, z, 0, -0.08, 0.142, 0.04, 0.02, 0.03))); // shaved jaw
    c = mix(c, [0.55, 0.34, 0.24], near(Math.abs(x), y, z, 0.049, 0.014, 0.125, 0.038, 0.026, 0.03) * 0.5);    // eyelid shade
    if (y > 0.085 && z < 0.11 - (y - 0.085) * 0.4) c = [0.10, 0.065, 0.055];
    return c;
  };
  add(head, clay('p-head', forms, { cell: 0.0062, paint }), skinMat('p-face', 0.25));

  const lidMat = std('p-lid', { color: 0xb87f58, roughness: 0.55 });
  const dark = std('p-hair', { color: 0x140d0b, roughness: 0.42, metalness: 0.1 }, 1.4);
  const lids = [];
  for (const s of [-1, 1]) {
    eye(head, s * 0.048, 0.011, 0.107, 0.0235, '#f4ece2|#3a1c0c|#8a4c22');
    const lid = add(head, new THREE.SphereGeometry(0.0258, 16, 8, 0, Math.PI, 0, Math.PI * 0.52), lidMat, s * 0.048, 0.011, 0.107);
    lid.rotation.x = lid.userData.rest = -0.38; lid.castShadow = false;
    lids.push(lid);
  }
  const lines = [];
  for (const s of [-1, 1]) {
    lines.push(strand([[s * 0.022, 0.014, 0.13], [s * 0.048, 0.029, 0.137], [s * 0.076, 0.017, 0.122], [s * 0.089, 0.024, 0.108]], 0.0034, 0.001));   // kohl
    lines.push(strand([[s * 0.026, 0.006, 0.129], [s * 0.05, -0.006, 0.134], [s * 0.074, 0.006, 0.122]], 0.0014, 0.001));
    for (let i = 0; i < 4; i++) lines.push(strand([[s * 0.017, 0.044 + i * 0.003, 0.143], [s * 0.05, 0.057 + i * 0.002, 0.14 - i * 0.002], [s * 0.088, 0.048 - i * 0.001, 0.112]], 0.0042, 0.0006));
    // the young prince's moustache
    for (let i = 0; i < 3; i++) lines.push(strand([[s * 0.003, -0.058 + i * 0.002, 0.162 - i * 0.002], [s * 0.028, -0.064 - i * 0.002, 0.152], [s * 0.052, -0.071, 0.132], [s * 0.066, -0.062 + i * 0.003, 0.118]], 0.0042, 0.0005));
  }
  strands(head, lines, dark);

  // hair: a cap underneath, then long wavy locks over it
  const capForms = [
    ell([0, 0.04, -0.03], [0.142, 0.15, 0.158]),
    ell([0, -0.035, -0.075], [0.125, 0.11, 0.095], 0.06),
    ell([0, -0.03, 0.12], [0.14, 0.145, 0.115], 0.012, true),
  ];
  add(head, clay('p-scalp', capForms, { cell: 0.009, paint: () => [0.07, 0.045, 0.04], rough: 0.005, roughScale: 60 }), painted());
  reseed(311);
  const locks = [];
  for (let i = 0; i < 150; i++) {
    const a = 1.2 + (i / 149) * (Math.PI * 2 - 2.4) + rand(-0.06, 0.06);   // 0 is straight ahead
    const sa = Math.sin(a), ca = Math.cos(a), w = rand(0, 6), k = rand(0.95, 1.07), end = -rand(0.12, 0.2) - (ca < -0.3 ? 0.04 : 0);
    locks.push(strand([
      [sa * 0.05, 0.188 * k, ca * 0.06 - 0.02], [sa * 0.128 * k, 0.13, ca * 0.145 * k - 0.025], [sa * 0.152 * k, 0.02, ca * 0.168 * k - 0.03],
      [sa * 0.142 + Math.sin(w) * 0.022, -0.085, ca * 0.158 - 0.03], [sa * 0.156 + Math.sin(w + 2) * 0.028, end, ca * 0.14 - 0.035],
    ], rand(0.007, 0.012), 0.0012, { seg: 14, radial: 5 }));
  }
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1, o = rand(0, 0.02);
    locks.push(strand([[s * o, 0.165, 0.09 - o], [s * 0.065, 0.152 + rand(-0.006, 0.01), 0.108], [s * 0.118, 0.092, 0.08 - o], [s * 0.14, 0.012, 0.03 - o], [s * 0.15, -0.08 - o * 2, -0.01]], 0.0085, 0.001, { radial: 5 }));
  }
  strands(head, locks, dark);

  // the mukut
  const gold = metal('gold', 0xffc548), pearl = std('pearl', { color: 0xfff3dc, roughness: 0.2, envMap: envTex(), envMapIntensity: 0.9 });
  const ruby = std('ruby', { color: 0xc4102c, roughness: 0.08, metalness: 0.4, envMap: envTex(), emissive: 0x40000a });
  const crown = node(head, 0, 0.012, -0.022);
  crown.rotation.x = -0.14;
  add(crown, lathe([[0.138, 0.098], [0.15, 0.104], [0.146, 0.112], [0.143, 0.14], [0.15, 0.148], [0.136, 0.154]]), gold);
  const leaf = (w, h) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w, 0);
    sh.bezierCurveTo(-w * 1.25, h * 0.45, -w * 0.15, h * 0.55, 0, h);
    sh.bezierCurveTo(w * 0.15, h * 0.55, w * 1.25, h * 0.45, w, 0);
    return new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 });
  };
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2, front = Math.max(0, Math.cos(a));
    const h = i === 0 ? 0.13 : 0.05 + front * 0.035 + (i % 2) * 0.012, holder = node(crown, Math.sin(a) * 0.141, 0.146, Math.cos(a) * 0.141);
    holder.rotation.y = a;
    add(holder, leaf(i === 0 ? 0.036 : 0.025, h), gold).rotation.x = 0.1;
    add(holder, new THREE.SphereGeometry(i === 0 ? 0.016 : 0.007, 10, 8), i === 0 || i % 3 === 0 ? ruby : pearl, 0, h * 0.42, 0.014);
    add(holder, new THREE.SphereGeometry(0.006, 8, 6), pearl, 0, h + 0.006, h * 0.1);
  }
  beads(crown, Array.from({ length: 13 }, (_, i) => [Math.sin((i / 12) * Math.PI * 2) * 0.152, 0.098, Math.cos((i / 12) * Math.PI * 2) * 0.152]), 0.0062, 56, pearl);
  add(crown, new THREE.SphereGeometry(0.014, 12, 10), ruby, 0, 0.125, 0.152).scale.set(1.3, 1.1, 0.7);
  const plume = canvasTex(128, 256, (g) => {
    g.strokeStyle = '#2f7a46'; g.lineWidth = 1.6;
    for (let i = 0; i < 70; i++) { const y = 250 - i * 2.8, s = 58 * Math.sin((i / 70) * Math.PI) + 4; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + d * s * 0.6, y - 12, 64 + d * s, y - 34); g.stroke(); } }
    for (const [r, col] of [[30, '#c9a23a'], [23, '#1f8f7a'], [15, '#163a9c'], [8, '#0a1030']]) { g.fillStyle = col; g.beginPath(); g.ellipse(64, 80, r, r * 1.25, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#e8d9a0'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 256); g.lineTo(64, 96); g.stroke();
  });
  const feather = add(crown, new THREE.PlaneGeometry(0.09, 0.2), std('feather', { map: plume, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6 }), -0.006, 0.3, 0.135);
  feather.rotation.set(-0.18, 0, 0.07);

  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.011, 10, 8), gold, s * 0.143, -0.04, -0.006);
    add(head, new THREE.TorusGeometry(0.018, 0.0045, 8, 20), gold, s * 0.145, -0.062, -0.006).rotation.y = Math.PI / 2;
    add(head, new THREE.SphereGeometry(0.008, 10, 8), pearl, s * 0.145, -0.084, -0.006);
  }
  strands(head, [strand([[0, 0.052, 0.143], [0, 0.085, 0.137], [0, 0.106, 0.124]], 0.0062, 0.001)], std('tilak', { color: 0xb3121a, roughness: 0.6 }));
  return lids;
}

// embroidered silk for the coat: u goes round the body (front in the middle), v from waist to collar
const coatTex = () => cached(mats, 'coatTex', () => {
  const t = canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2457ae'); gr.addColorStop(1, '#12306c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.05)';
    for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
    const buti = (x, y, r) => { g.fillStyle = '#e8b840'; for (let i = 0; i < 6; i++) { const a = i * 1.05; g.beginPath(); g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.7, r * 0.34, a, 0, 7); g.fill(); } g.fillStyle = '#c4122a'; g.beginPath(); g.arc(x, y, r * 0.45, 0, 7); g.fill(); };
    for (let y = 40; y < h; y += 62) for (let x = ((y / 62) | 0) % 2 ? 30 : 0; x < w; x += 64) buti(x, y, 5.5);
    // zari placket and collar
    const band = (pts, wide) => { g.lineCap = g.lineJoin = 'round'; for (const [col, lw] of [['#8a5a12', wide], ['#f2c455', wide * 0.72], ['#b8121f', wide * 0.22]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } };
    band([[512, 90], [512, h]], 34);
    band([[455, 0], [512, 100], [569, 0]], 30);
    band([[0, 12], [w, 12]], 22);
    band([[0, h - 20], [w, h - 20]], 38);
    for (let y = 130; y < h - 40; y += 56) { g.fillStyle = '#fff0c8'; g.beginPath(); g.arc(512, y, 6, 0, 7); g.fill(); }
    for (const d of [-1, 1]) for (let i = 0; i < 7; i++) buti(512 + d * (58 + Math.sin(i * 0.9) * 12), 130 + i * 40, 8);
  });
  t.repeat.set(1, 1 / 0.68); t.offset.set(0, 0.05 / 0.68);
  return t;
});

const princeTorsoForms = [
  ell([0, 0.37, -0.002], [0.168, 0.14, 0.106], 0.08),
  ell([0, 0.19, 0], [0.122, 0.15, 0.086], 0.09),
  ell([0, 0.035, 0], [0.136, 0.085, 0.096], 0.08),
  ...both(ell([0.068, 0.4, 0.05], [0.082, 0.062, 0.056], 0.05)),
  cap([-0.19, 0.468, -0.006], [0.19, 0.468, -0.006], 0.07, 0.07, 0.09),
  ...both(cap([0.035, 0.575, -0.014], [0.19, 0.495, -0.012], 0.036, 0.048, 0.06)),
  cap([0, 0.5, -0.008], [0, 0.605, -0.01], 0.07, 0.056, 0.045),
];

export function talwar(hand) {
  const gold = metal('gold', 0xffc548), steel = metal('steel', 0xe8f0ff, 0.14);
  const grip = std('grip', { color: 0x5a1414, roughness: 0.7 });
  const w = node(hand);
  add(w, new THREE.CylinderGeometry(0.019, 0.022, 0.17, 12).rotateX(Math.PI / 2), grip, 0, 0, -0.005);
  for (let i = 0; i < 6; i++) add(w, new THREE.TorusGeometry(0.0225, 0.0035, 6, 16), gold, 0, 0, -0.07 + i * 0.026);
  add(w, new THREE.CylinderGeometry(0.045, 0.03, 0.02, 18).rotateX(Math.PI / 2), gold, 0, 0, -0.1);
  add(w, new THREE.SphereGeometry(0.02, 12, 10), gold, 0, 0, -0.12);
  strands(w, [strand([[0, -0.085, 0.098], [0, -0.03, 0.09], [0, 0.03, 0.09], [0, 0.085, 0.098]], 0.012, 0.012), strand([[0, -0.035, 0.09], [0, -0.085, 0.01], [0, -0.05, -0.09]], 0.009, 0.007)], gold);
  const sh = new THREE.Shape();                                  // x runs along the blade, y is its curve
  sh.moveTo(0, -0.028);
  sh.quadraticCurveTo(0.55, -0.075, 0.98, 0.062);
  sh.quadraticCurveTo(0.6, 0.008, 0, 0.026);
  const blade = new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 1, curveSegments: 24 });
  blade.translate(0, 0, -0.0025).rotateY(-Math.PI / 2);
  add(w, blade, steel, 0, 0, 0.1).name = 'blade';
}

// the sword in the prince's hand: already a broad war blade, and each better one is longer and glows
const BLADES = [
  { wide: 2.1, long: 1.22 },
  { wide: 2.9, long: 1.36, color: 0xffc48a, glow: 0xff5a10 },
  { wide: 2.7, long: 1.55, color: 0xe4f4ff, glow: 0x3c9cff },
];
export function forge(hand, tier) {
  const blade = hand.getObjectByName('blade');
  if (!blade) return;
  const look = BLADES[tier] || BLADES[0];
  blade.scale.set(2.2, look.wide, look.long);      // thickness, breadth of the curve, length
  if (look.glow) {
    blade.material = blade.material.clone();
    blade.material.color.setHex(look.color);
    blade.material.emissive.setHex(look.glow);
    blade.material.emissiveIntensity = 0.9;
  }
}

// sculpting is slow work, so each hero is modelled once and copied afterwards
const originals = new Map();
export function copy(name, build, spec) {
  const made = cached(originals, name, () => build(spec));
  const from = [], to = [];
  const root = made.root.clone(true);
  made.root.traverse((o) => from.push(o));
  root.traverse((o) => to.push(o));
  const twin = (o) => to[from.indexOf(o)];
  return {
    ...made, root, body: twin(made.body), hips: twin(made.hips), spine: twin(made.spine), neck: twin(made.neck), head: twin(made.head),
    legs: made.legs.map((l) => ({ hip: twin(l.hip), knee: twin(l.knee) })),
    arms: made.arms.map((a) => ({ shoulder: twin(a.shoulder), elbow: twin(a.elbow), hand: twin(a.hand) })),
    eyelids: made.eyelids.map(twin), capeMesh: made.capeMesh && twin(made.capeMesh), anchalTrail: made.anchalTrail && twin(made.anchalTrail), wings: made.wings.map(twin),
    phase: Math.random() * 7,
  };
}
export const makeArindam = (spec) => copy('arindam', buildArindam, spec);
export const makeDemon = (spec) => copy('demon', buildDemon, spec);

function buildArindam(spec) {
  const root = new THREE.Group(), body = node(root), hips = node(body, 0, 0.9, 0);
  const gold = metal('gold', 0xffc548), ruby = std('ruby', { color: 0xc4102c, roughness: 0.08, metalness: 0.4, envMap: envTex() });
  const skin = skinMat('p-skin', 0.35), pearl = std('pearl', { color: 0xfff3dc, roughness: 0.2, envMap: envTex(), envMapIntensity: 0.9 });
  const silk = std('p-red', { color: 0xa80f22, roughness: 0.45, metalness: 0.15, envMap: envTex(), envMapIntensity: 0.35, side: THREE.DoubleSide });

  // legs: ivory dhoti gathered at the knee, fitted churidar, curled nagra
  const ivory = (x, y, z) => mix([0.95, 0.91, 0.82], [0.72, 0.66, 0.56], sat(Math.sin(Math.atan2(x, z) * 11 + y * 9) * 0.55));
  const legs = [-1, 1].map((s) => {
    const hip = node(hips, s * 0.105, 0, 0);
    add(hip, clay('p-thigh', [cap([0, 0.0, 0], [0, -0.21, 0], 0.085, 0.096, 0.05), cap([0, -0.2, 0.004], [0, -0.43, 0], 0.09, 0.055, 0.05)],
      { cell: 0.012, rough: 0.012, roughScale: 14, paint: (x, y, z) => (y < -0.39 ? (y < -0.425 ? [0.9, 0.68, 0.22] : [0.66, 0.05, 0.1]) : ivory(x, y, z)) }), painted());
    const knee = node(hip, 0, -0.43, 0);
    add(knee, clay('p-shin', [cap([0, 0, 0], [0, -0.14, -0.012], 0.053, 0.058, 0.03), cap([0, -0.14, -0.01], [0, -0.42, 0], 0.052, 0.03, 0.05)],
      { cell: 0.009, paint: (x, y, z) => (y < -0.36 && Math.sin(y * 260) > 0 ? [0.9, 0.68, 0.22] : ivory(x, y * 3, z)) }), painted());
    const foot = node(knee, 0, -0.43, 0.04);
    add(foot, clay('p-foot', [cap([0, 0.0, -0.045], [0, -0.01, 0.065], 0.046, 0.04, 0.03), cap([0, -0.014, 0.07], [0, -0.008, 0.125], 0.03, 0.014, 0.025), cap([0, -0.008, 0.122], [0, 0.04, 0.142], 0.012, 0.003, 0.012)],
      { cell: 0.007, paint: (x, y, z) => (y > 0.022 && z < 0.06 ? [0.9, 0.68, 0.22] : Math.abs(x) < 0.006 || z > 0.115 ? [0.92, 0.72, 0.28] : [0.45, 0.07, 0.07]) }), std('p-shoe', { vertexColors: true, roughness: 0.38, envMap: envTex(), envMapIntensity: 0.3 }));
    return { hip, knee };
  });
  add(hips, clay('p-pelvis', [ell([0, -0.035, 0], [0.165, 0.105, 0.115])], { cell: 0.012, paint: ivory }), painted());
  // the coat's skirt, falling over the hips in pleats
  const skirt = lathe([[0.236, -0.2], [0.222, -0.11], [0.176, -0.02], [0.14, 0.07]], 72);
  { const p = skirt.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + Math.sin(a * 16) * 0.05 * sat((0.05 - p.getY(i)) * 6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * 0.76); } skirt.computeVertexNormals(); }
  const skirtTex = cached(mats, 'skirtTex', () => { const t = coatTex().clone(); t.needsUpdate = true; t.repeat.set(1, 0.55); t.offset.set(0, 0); return t; });
  add(hips, skirt, std('p-skirt', { map: skirtTex, roughness: 0.55, side: THREE.DoubleSide }));
  add(hips, lathe([[0.241, -0.215], [0.246, -0.2], [0.236, -0.19]], 72), gold).scale.z = 0.76;

  const spine = node(hips, 0, 0.06, 0);
  add(spine, clay('p-torso', princeTorsoForms, { cell: 0.011 }), std('p-coat', { map: coatTex(), roughness: 0.52, metalness: 0.08, envMap: envTex(), envMapIntensity: 0.25 }));
  // cummerbund and sash
  add(spine, lathe([[0.135, -0.02], [0.148, 0.0], [0.138, 0.022], [0.146, 0.045], [0.132, 0.075]], 48), silk).scale.z = 0.73;
  for (const y of [-0.018, 0.072]) add(spine, new THREE.TorusGeometry(0.136, 0.006, 8, 56).rotateX(Math.PI / 2), gold, 0, y, 0).scale.z = 0.73;
  add(spine, new THREE.CylinderGeometry(0.036, 0.036, 0.016, 20).rotateX(Math.PI / 2), gold, 0, 0.028, 0.112);
  add(spine, new THREE.SphereGeometry(0.018, 12, 10), ruby, 0, 0.028, 0.122);
  const tail = new THREE.PlaneGeometry(0.085, 0.4, 10, 10);
  { const p = tail.attributes.position; for (let i = 0; i < p.count; i++) { const v = 0.2 - p.getY(i); p.setXYZ(i, p.getX(i) * (0.7 + v), p.getY(i), Math.sin(p.getX(i) * 190) * 0.008 + v * 0.11); } tail.computeVertexNormals(); }
  add(spine, tail, silk, -0.065, -0.2, 0.125);
  // strings of pearls and the royal collar
  const chestLine = (half, top, drop) => Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1, x = u * half, y = top - drop * (1 - u * u); return [x, y, frontZ(princeTorsoForms, x, y)]; });
  beads(spine, chestLine(0.07, 0.585, 0.055), 0.0095, 30, gold);
  beads(spine, chestLine(0.098, 0.57, 0.135), 0.0075, 46, pearl);
  beads(spine, chestLine(0.11, 0.555, 0.21), 0.0062, 62, pearl);
  for (const [y, r] of [[0.515, 0.02], [0.425, 0.016]]) { const z = frontZ(princeTorsoForms, 0, y) + 0.004; add(spine, new THREE.TorusGeometry(r, 0.005, 8, 20), gold, 0, y, z); add(spine, new THREE.SphereGeometry(r * 0.75, 12, 10), ruby, 0, y, z).scale.z = 0.6; }

  // the cape, hung from the shoulders so it swings from the top
  const cg = new THREE.PlaneGeometry(1, 1, 40, 24);
  { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = 0.5 - p.getY(i); p.setXYZ(i, u * (0.4 + v * 0.4), -v * 1.16, -0.085 - Math.sqrt(sat(v * 2)) * 0.08 + u * u * (0.2 - v * 0.08) + Math.sin(u * 30) * 0.024 * sat(v * 1.6)); } cg.computeVertexNormals(); }
  const capeTex = cached(mats, 'capeTex', () => canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#8c0c1e'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,190,90,.3)'; for (let y = 40; y < h - 90; y += 72) for (let x = ((y / 72) | 0) % 2 ? 36 : 0; x < w; x += 72) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    for (const [x, y, bw, bh] of [[0, h - 64, w, 64], [0, 0, 24, h], [w - 24, 0, 24, h]]) { g.fillStyle = '#d8a32c'; g.fillRect(x, y, bw, bh); g.fillStyle = '#6a0812'; g.fillRect(x + 6, y + 6, bw - 12, bh - 12); g.fillStyle = '#f0c250'; for (let k = 12; k < Math.max(bw, bh) - 8; k += 22) { g.beginPath(); g.arc(x + (bw > bh ? k : bw / 2), y + (bw > bh ? bh / 2 : k), 6, 0, 7); g.fill(); } }
  }));
  const capeMesh = add(spine, cg, std('p-cape', { map: capeTex, roughness: 0.6, side: THREE.DoubleSide }, 1.3), 0, 0.54, -0.035);

  const neck = node(spine, 0, 0.61, 0);
  const head = node(neck, 0, 0.175, 0.004);
  const eyelids = princeHead(head);
  head.scale.setScalar(1.04);

  const arms = [-1, 1].map((s) => {
    const shoulder = node(spine, s * 0.232, 0.47, -0.006);
    add(shoulder, clay('p-upper', [ell([0, -0.02, 0], [0.066, 0.07, 0.064]), cap([0, -0.02, 0], [0, -0.32, 0], 0.056, 0.04, 0.04), ell([0, -0.14, 0.01], [0.048, 0.085, 0.048], 0.04)],
      { cell: 0.01, rough: 0.003, roughScale: 30, paint: (x, y) => (y < -0.285 ? [0.92, 0.7, 0.22] : y < -0.265 ? [0.66, 0.05, 0.1] : [0.12, 0.27, 0.56]) }), painted());
    // three overlapping plates on the shoulder
    for (let i = 0; i < 3; i++) {
      const plate = node(shoulder, s * (0.004 + i * 0.012), 0.012 - i * 0.032, 0);
      plate.rotation.z = -s * (0.38 + i * 0.16);
      const r = 0.098 - i * 0.01;
      add(plate, new THREE.SphereGeometry(r, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.36), gold).scale.set(1, 0.72, 1.04);
      add(plate, new THREE.TorusGeometry(r * 0.905, 0.0052, 6, 40).rotateX(Math.PI / 2), gold, 0, r * 0.31, 0).scale.z = 1.04;
      if (!i) add(plate, new THREE.SphereGeometry(0.019, 12, 10), ruby, 0, r * 0.71, 0);
    }
    const elbow = node(shoulder, 0, -0.32, 0);
    add(elbow, clay('p-fore', [ell([0, -0.07, 0.002], [0.044, 0.09, 0.042]), cap([0, 0, 0], [0, -0.31, 0], 0.04, 0.026, 0.05)], { cell: 0.008, paint: princeSkin }), skin);
    add(elbow, lathe([[0.034, -0.285], [0.037, -0.27], [0.044, -0.205], [0.046, -0.19]], 28), gold);
    for (const y of [-0.28, -0.195]) add(elbow, new THREE.TorusGeometry(y < -0.25 ? 0.035 : 0.046, 0.005, 6, 28).rotateX(Math.PI / 2), ruby, 0, y, 0);
    const hand = node(elbow, 0, -0.33, 0);
    const forms = [ell([0, 0.006, 0], [0.026, 0.042, 0.036], 0.02), cap([0, 0.05, 0], [0, 0.02, 0], 0.024, 0.026, 0.02)];
    for (let i = 0; i < 4; i++) { const z = -0.027 + i * 0.018; forms.push(cap([s * 0.02, -0.022, z], [-s * 0.006, -0.042, z], 0.0095, 0.009, 0.006), cap([-s * 0.006, -0.042, z], [-s * 0.028, -0.018, z], 0.009, 0.008, 0.006)); }
    forms.push(cap([-s * 0.022, 0.014, 0.012], [-s * 0.028, -0.01, 0.036], 0.013, 0.0095, 0.012));
    add(hand, clay('p-hand' + s, forms, { cell: 0.0055, paint: princeSkin }), skin);
    return { shoulder, elbow, hand };
  });
  talwar(arms[0].hand);

  return {
    root, body, hips, spine, neck, head, legs, arms, wings: [], eyelids, capeMesh, anchalTrail: null,
    spec, phase: Math.random() * 7, blinkT: 1.5 + Math.random() * 3, blink: 0, height: 1.95,
  };
}

// ================================================================== রাক্ষস
const hide = (x, y, z) => {
  const n = fbm(x * 11, y * 11, z * 11, 4), fine = noise3(x * 55, y * 55, z * 55);
  let c = mix([0.50, 0.15, 0.10], [0.25, 0.055, 0.075], sat(n * 1.5 + 0.35));
  c = mix(c, [0.66, 0.27, 0.13], sat(-n * 1.6 - 0.05) * 0.6);
  return c.map((v) => sat(v * (1 + fine * 0.22)));
};

const demonTorsoForms = [
  ell([0, 0.37, -0.01], [0.25, 0.165, 0.155], 0.09),
  ell([0, 0.165, 0.035], [0.205, 0.17, 0.158], 0.09),
  ell([0, 0.035, 0], [0.205, 0.1, 0.135], 0.08),
  ...both(ell([0.118, 0.425, 0.085], [0.128, 0.088, 0.082], 0.028)),
  ...both(ell([0.05, 0.255, 0.165], [0.05, 0.036, 0.035], 0.02)),
  ...both(ell([0.053, 0.175, 0.182], [0.052, 0.037, 0.035], 0.02)),
  ...both(ell([0.05, 0.095, 0.165], [0.047, 0.035, 0.032], 0.02)),
  ...both(ell([0.205, 0.27, -0.02], [0.075, 0.15, 0.1], 0.05)),
  cap([-0.33, 0.47, -0.02], [0.33, 0.47, -0.02], 0.115, 0.115, 0.11),
  ...both(cap([0.05, 0.645, -0.04], [0.31, 0.53, -0.03], 0.062, 0.078, 0.085)),
  ell([0, 0.47, -0.09], [0.2, 0.15, 0.11], 0.09),
  cap([0, 0.5, 0], [0, 0.66, 0.022], 0.125, 0.092, 0.05),
  cap([0, 0.05, -0.19], [0, 0.55, -0.215], 0.022, 0.028, 0.035, true),
  ell([0, 0.135, 0.205], [0.016, 0.02, 0.022], 0.012, true),
];

const ivoryMat = () => std('ivory', { color: 0xe8d8ae, roughness: 0.34, envMap: envTex(), envMapIntensity: 0.35 });
const claw = (from, mid, to, r = 0.016) => strand([from, mid, to], r, 0.001, { seg: 8, radial: 6 });

function demonHead(head) {
  const mouth = [0, -0.112, 0.19];
  const forms = [
    ell([0, 0.035, -0.022], [0.162, 0.162, 0.168]),
    ...both(cap([0.008, 0.062, 0.148], [0.128, 0.084, 0.088], 0.044, 0.03, 0.035)),
    ...both(ell([0.11, -0.022, 0.092], [0.056, 0.044, 0.06], 0.035)),
    ell([0, -0.08, 0.105], [0.098, 0.062, 0.08], 0.05),
    ell([0, -0.165, 0.076], [0.128, 0.058, 0.11], 0.04),
    ell([0, -0.18, 0.15], [0.05, 0.035, 0.045], 0.03),
    ...both(ell([0.062, 0.028, 0.176], [0.042, 0.027, 0.05], 0.014, true)),
    cap([0, 0.05, 0.15], [0, -0.022, 0.192], 0.022, 0.034, 0.028),
    ...both(ell([0.034, -0.035, 0.174], [0.029, 0.023, 0.026], 0.018)),
    ...both(ell([0.02, -0.052, 0.2], [0.012, 0.01, 0.018], 0.006, true)),
    ell(mouth, [0.092, 0.036, 0.085], 0.012, true),
    ...both(cap([0.09, -0.106, 0.128], [0.008, -0.074, 0.188], 0.016, 0.018, 0.016)),
    ...both(cap([0.092, -0.122, 0.13], [0.008, -0.15, 0.182], 0.017, 0.022, 0.016)),
    ...both(cap([0.148, -0.01, -0.02], [0.262, 0.082, -0.055], 0.038, 0.004, 0.02)),
    ...both(ell([0.176, 0.012, -0.006], [0.028, 0.024, 0.016], 0.01, true)),
    cap([0, -0.09, -0.04], [0, -0.22, -0.02], 0.115, 0.105, 0.05),
    ...[[0.06, 0.12, 0.1, 0.011], [-0.1, -0.01, 0.13, 0.01], [0.022, -0.012, 0.205, 0.008], [-0.04, 0.15, 0.08, 0.009]].map(([x, y, z, r]) => ell([x, y, z], [r, r, r], 0.008)),
  ];
  const paint = (x, y, z) => {
    let c = hide(x, y, z);
    c = mix(c, [0.2, 0.04, 0.06], near(Math.abs(x), y, z, 0.062, 0.028, 0.14, 0.055, 0.04, 0.05));           // eye pits
    c = mix(c, [0.26, 0.04, 0.07], near(Math.abs(x), y, z, 0.03, -0.11, 0.17, 0.12, 0.052, 0.07) * 0.8);     // lips
    if (near(x, y, z, ...mouth, 0.09, 0.038, 0.09) > 0.12 && z < 0.185) c = [0.14, 0.015, 0.02];
    if (y > 0.1 && z < 0.09) c = [0.08, 0.035, 0.03];
    return c;
  };
  add(head, clay('d-head', forms, { cell: 0.0072, paint }), skinMat('d-face', 0.9, 0.5));

  for (const s of [-1, 1]) {
    eye(head, s * 0.062, 0.025, 0.127, 0.021, '#d89a2c|#b02c04|#ffb020|1', 0.6);
    // heavy lids give him a glare
    const lid = add(head, new THREE.SphereGeometry(0.0238, 16, 8, 0, Math.PI, 0, Math.PI * 0.52), std('d-lid', { color: 0x4a0c10, roughness: 0.55 }), s * 0.062, 0.025, 0.127);
    lid.rotation.set(-0.3, 0, -s * 0.32, 'ZYX');
  }
  const ivory = ivoryMat(), tongue = std('tongue', { color: 0x8c1a26, roughness: 0.35 });
  add(head, new THREE.SphereGeometry(0.045, 20, 14), tongue, 0, -0.14, 0.13).scale.set(1.15, 0.3, 1.35);
  const teeth = [];
  for (let i = 0; i < 9; i++) {
    const u = i / 4 - 1, x = u * 0.066, long = Math.abs(u) === 0.5 ? 0.036 : 0.02;
    teeth.push(new THREE.ConeGeometry(0.0085, long, 8).rotateX(Math.PI).translate(x, -0.082 - long / 2 - u * u * 0.012, 0.188 - u * u * 0.04));
    if (i % 2) teeth.push(new THREE.ConeGeometry(0.008, 0.02, 8).translate(x, -0.136 + u * u * 0.008, 0.178 - u * u * 0.038));
  }
  strands(head, teeth, ivory);
  strands(head, [-1, 1].map((s) => strand([[s * 0.058, -0.148, 0.165], [s * 0.088, -0.13, 0.212], [s * 0.106, -0.078, 0.214], [s * 0.102, -0.038, 0.19]], 0.019, 0.0015, { radial: 10 })), ivory);

  // ringed horns sweeping out and forward
  strands(head, [-1, 1].map((s) => strand([[s * 0.082, 0.14, 0.035], [s * 0.168, 0.215, 0.018], [s * 0.245, 0.292, 0.012], [s * 0.262, 0.39, 0.055], [s * 0.212, 0.462, 0.128]], 0.052, 0.002, { seg: 72, radial: 12, ridge: 0.2 })),
    std('horn', { color: 0x4a3524, roughness: 0.38, envMap: envTex(), envMapIntensity: 0.4 }, 1.4));

  reseed(77);
  const mane = [];
  for (let i = 0; i < 210; i++) {
    const a = 1.25 + rand(0, Math.PI * 2 - 2.5), sa = Math.sin(a), ca = Math.cos(a), top = rand(0.04, 0.2), w = rand(-0.05, 0.05);
    const r = 0.165 * Math.sqrt(Math.max(0.15, 1 - ((top - 0.03) / 0.175) ** 2));
    mane.push(strand([[sa * r * 0.9, top, ca * r - 0.022], [sa * (r + 0.06) + w, top - 0.04, ca * (r + 0.07) - 0.04], [sa * 0.215 + w, -0.09 - rand(0, 0.05), ca * 0.2 - 0.06], [sa * 0.235 - w, -0.19 - rand(0, 0.13), ca * 0.19 - 0.06]], rand(0.007, 0.016), 0.001, { seg: 12, radial: 5 }));
  }
  for (let i = 0; i < 60; i++) {                                   // beard
    const x = rand(-0.11, 0.11), z = 0.13 - x * x * 5 + rand(-0.02, 0.02);
    mane.push(strand([[x, -0.2 + rand(-0.01, 0.015), z], [x * 1.15, -0.25, z + 0.035], [x * 1.1 + rand(-0.02, 0.02), -0.29 - rand(0, 0.08), z + 0.02]], 0.0085, 0.0008, { seg: 8, radial: 5 }));
  }
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) {          // bushy brows
    const x = 0.02 + i * 0.007;
    mane.push(strand([[s * x, 0.086 + (i / 16) * 0.012, 0.18 - x * x * 5.5], [s * (x + 0.018), 0.11 + rand(-0.008, 0.012), 0.182 - x * x * 6], [s * (x + 0.04), 0.122 + rand(-0.012, 0.014), 0.15 - x * x * 5]], 0.0065, 0.0006, { seg: 6, radial: 4 }));
  }
  strands(head, mane, std('mane', { color: 0x190b07, roughness: 0.5 }, 1.6));

  const bronze = metal('bronze', 0xb9812e, 0.42);
  add(head, new THREE.TorusGeometry(0.152, 0.016, 10, 48).rotateX(Math.PI / 2 - 0.2), bronze, 0, 0.142, -0.004).scale.z = 1.04;
  add(head, new THREE.OctahedronGeometry(0.03), std('d-gem', { color: 0x38d060, emissive: 0x108830, emissiveIntensity: 0.8, roughness: 0.1 }), 0, 0.176, 0.158).scale.set(0.8, 1.3, 0.5);
  for (const s of [-1, 1]) add(head, new THREE.TorusGeometry(0.036, 0.008, 8, 24), bronze, s * 0.172, -0.052, -0.022).rotation.y = Math.PI / 2 - s * 0.4;
}

function gada(hand) {
  const rust = cached(mats, 'rust', () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#4a3c36'; g.fillRect(0, 0, w, h);
    reseed(12);
    for (let i = 0; i < 1400; i++) { g.fillStyle = ['rgba(128,62,26,.35)', 'rgba(20,14,12,.4)', 'rgba(150,140,130,.16)'][i % 3]; g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(1, 9), 0, 7); g.fill(); }
  }));
  const iron = std('d-iron', { map: rust, bumpMap: rust, bumpScale: 2, metalness: 0.75, roughness: 0.48, envMap: envTex(), envMapIntensity: 0.8 });
  const wood = std('d-wood', { color: 0x4a2a14, roughness: 0.8 }), leather = std('d-leather', { color: 0x2a1408, roughness: 0.75 });
  add(hand, new THREE.CylinderGeometry(0.036, 0.042, 0.86, 14).rotateX(Math.PI / 2), wood, 0, 0, 0.29);
  for (let i = 0; i < 7; i++) add(hand, new THREE.TorusGeometry(0.043, 0.007, 6, 18), leather, 0, 0, -0.08 + i * 0.028);
  const bulb = new THREE.SphereGeometry(0.19, 48, 32);
  { const p = bulb.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.abs(Math.sin(Math.atan2(y, x) * 4)) * 0.1 * sat(1 - Math.abs(z) * 4.5); p.setXYZ(i, x * k, y * k, z * 1.12); } bulb.computeVertexNormals(); }
  add(hand, bulb, iron, 0, 0, 0.85);
  for (const dz of [-0.155, 0, 0.155]) add(hand, new THREE.TorusGeometry(dz ? 0.13 : 0.215, 0.015, 8, 40), iron, 0, 0, 0.85 + dz);
  for (let ring = -1; ring <= 1; ring++) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + ring * 0.4, dir = new THREE.Vector3(Math.cos(a) * (ring ? 0.75 : 1), Math.sin(a) * (ring ? 0.75 : 1), ring * 0.66).normalize();
    const spike = add(hand, new THREE.ConeGeometry(0.027, 0.11, 8), iron, dir.x * 0.24, dir.y * 0.24, 0.85 + dir.z * 0.25);
    spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }
  add(hand, new THREE.ConeGeometry(0.05, 0.15, 10).rotateX(Math.PI / 2), iron, 0, 0, 1.12);
}

function buildDemon(spec) {
  const root = new THREE.Group(), body = node(root), hips = node(body, 0, 0.9, 0);
  const skin = skinMat('d-skin', 1.1, 0.5), bronze = metal('bronze', 0xb9812e, 0.42), ivory = ivoryMat();
  const leather = std('d-leather', { color: 0x2a1408, roughness: 0.75 });
  const nail = std('d-nail', { color: 0x1c1008, roughness: 0.25, envMap: envTex(), envMapIntensity: 0.5 });

  const legs = [-1, 1].map((s) => {
    const hip = node(hips, s * 0.165, 0, 0);
    add(hip, clay('d-thigh', [cap([0, 0, 0], [0, -0.42, 0], 0.128, 0.076, 0.05), ell([0, -0.17, 0.035], [0.108, 0.17, 0.1], 0.04), ell([0, -0.2, -0.04], [0.09, 0.14, 0.085], 0.04)], { cell: 0.013, paint: hide, rough: 0.004, roughScale: 30 }), skin);
    const knee = node(hip, 0, -0.43, 0);
    add(knee, clay('d-shin', [ell([0, -0.005, 0.02], [0.074, 0.07, 0.07]), cap([0, 0, 0], [0, -0.41, 0], 0.068, 0.046, 0.04), ell([0, -0.13, -0.035], [0.082, 0.13, 0.078], 0.035)], { cell: 0.011, paint: hide }), skin);
    add(knee, lathe([[0.058, -0.385], [0.064, -0.37], [0.06, -0.33], [0.066, -0.315]], 28), bronze);
    const foot = node(knee, 0, -0.43, 0.04);
    const toes = [cap([0, 0.02, -0.06], [0, -0.004, 0.06], 0.064, 0.056, 0.04), cap([0, 0.02, -0.02], [0, 0.07, -0.04], 0.05, 0.044, 0.04)];
    for (let i = -1; i <= 1; i++) toes.push(cap([i * 0.028, -0.008, 0.06], [i * 0.056, -0.018, 0.15], 0.031, 0.024, 0.016));
    add(foot, clay('d-foot', toes, { cell: 0.0095, paint: hide }), skin);
    strands(foot, [-1, 0, 1].map((i) => claw([i * 0.056, -0.012, 0.15], [i * 0.063, -0.004, 0.19], [i * 0.068, -0.038, 0.21])), nail);
    return { hip, knee };
  });

  // tiger-skin loincloth with a ragged hem
  const tiger = cached(mats, 'tiger', () => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#c47a22'; g.fillRect(0, 0, w, h);
    reseed(5);
    for (let i = 0; i < 900; i++) { g.strokeStyle = rand() < 0.5 ? 'rgba(255,215,140,.35)' : 'rgba(120,55,10,.35)'; const x = rand(0, w), y = rand(0, h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-3, 3), y + rand(5, 12)); g.stroke(); }
    g.fillStyle = '#170a04';
    for (let x = 0; x < w; x += 30) { const tw = rand(5, 11), lean = rand(-18, 18), len = rand(0.5, 1) * h; g.beginPath(); g.moveTo(x - tw, 0); g.quadraticCurveTo(x + lean, len * 0.5, x + lean * 0.4, len); g.quadraticCurveTo(x + lean + tw, len * 0.45, x + tw, 0); g.fill(); }
  }));
  const cloth = lathe([[0.3, -0.4], [0.285, -0.25], [0.25, -0.09], [0.21, 0.06]], 90);
  { const p = cloth.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), low = sat((-p.getY(i) - 0.2) * 6), k = 1 + Math.sin(a * 13) * 0.045 * sat(-p.getY(i) * 4); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * 0.76); if (p.getY(i) < -0.35) p.setY(i, p.getY(i) + (Math.abs(Math.sin(a * 9)) * 0.1 + noise3(a * 7, 1, 2) * 0.07) * low); } cloth.computeVertexNormals(); }
  add(hips, cloth, std('d-tiger', { map: tiger, roughness: 0.92, side: THREE.DoubleSide }));

  const spine = node(hips, 0, 0.06, 0);
  add(spine, clay('d-torso', demonTorsoForms, { cell: 0.0135, rough: 0.005, roughScale: 28, paint: (x, y, z) => {
    let c = hide(x, y, z);
    c = mix(c, [0.68, 0.33, 0.2], sat(z * 6 - 0.3) * sat(1 - Math.hypot(x / 0.17, (y - 0.17) / 0.19)) * 0.75);
    return mix(c, [0.2, 0.035, 0.05], Math.max(near(Math.abs(x), y, z, 0.12, 0.34, 0.14, 0.14, 0.028, 0.08), near(x, y, z, 0, 0.21, 0.19, 0.012, 0.13, 0.05)) * 0.8);
  } }), skin);
  add(spine, lathe([[0.212, -0.035], [0.232, -0.015], [0.228, 0.05], [0.208, 0.075]], 56), leather).scale.z = 0.76;
  const medal = node(spine, 0, 0.018, 0.178);
  add(medal, new THREE.CylinderGeometry(0.066, 0.072, 0.024, 28).rotateX(Math.PI / 2), bronze);
  add(medal, new THREE.TorusGeometry(0.05, 0.008, 8, 28), bronze, 0, 0, 0.015);
  add(medal, new THREE.SphereGeometry(0.026, 14, 10), std('ruby', { color: 0xc4102c, roughness: 0.08 }), 0, 0, 0.014).scale.z = 0.6;
  for (let i = -5; i <= 5; i++) if (i) add(spine, new THREE.SphereGeometry(0.017, 8, 6), bronze, Math.sin(i * 0.27) * 0.228, 0.018, Math.cos(i * 0.27) * 0.176);
  // a necklace of seeds and tusks
  const line = Array.from({ length: 11 }, (_, i) => { const u = i / 5 - 1, x = u * 0.17, y = 0.6 - 0.16 * (1 - u * u); return [x, y, frontZ(demonTorsoForms, x, y) + 0.012]; });
  beads(spine, line, 0.023, 27, std('seed', { color: 0x3b1c0e, roughness: 0.6 }));
  strands(spine, [2, 3, 4, 5, 6, 7, 8].map((i) => { const [x, y, z] = line[i]; return claw([x, y - 0.015, z], [x * 1.02, y - 0.06, z + 0.018], [x * 0.96, y - 0.105, z + 0.012], 0.015); }), ivory);

  const neck = node(spine, 0, 0.61, 0.01);
  const head = node(neck, 0, 0.19, 0.035);
  demonHead(head);
  head.scale.setScalar(1.08);

  const arms = [-1, 1].map((s) => {
    const shoulder = node(spine, s * 0.405, 0.47, -0.02);
    add(shoulder, clay('d-upper', [ell([0, -0.01, 0], [0.12, 0.112, 0.112]), cap([0, -0.02, 0], [0, -0.32, 0], 0.08, 0.058, 0.04), ell([0, -0.15, 0.028], [0.082, 0.105, 0.08], 0.028), ell([0, -0.14, -0.035], [0.07, 0.12, 0.062], 0.028)], { cell: 0.011, paint: hide, rough: 0.0035, roughScale: 32 }), skin);
    add(shoulder, lathe([[0.084, -0.105], [0.094, -0.092], [0.09, -0.055], [0.098, -0.042]], 36), bronze);
    for (let i = 0; i < 10; i++) add(shoulder, new THREE.ConeGeometry(0.012, 0.035, 6).rotateZ(-Math.PI / 2).rotateY(-(i / 10) * Math.PI * 2), bronze, Math.cos((i / 10) * Math.PI * 2) * 0.103, -0.073, Math.sin((i / 10) * Math.PI * 2) * 0.103);
    const elbow = node(shoulder, 0, -0.32, 0);
    add(elbow, clay('d-fore', [ell([0, -0.085, 0.006], [0.086, 0.12, 0.08]), cap([0, 0, 0], [0, -0.31, 0], 0.062, 0.043, 0.05)], { cell: 0.01, paint: hide }), skin);
    add(elbow, lathe([[0.052, -0.3], [0.062, -0.29], [0.072, -0.17], [0.08, -0.155]], 32), leather);
    for (const y of [-0.29, -0.165]) add(elbow, new THREE.TorusGeometry(y < -0.25 ? 0.062 : 0.078, 0.009, 6, 32).rotateX(Math.PI / 2), bronze, 0, y, 0);
    const hand = node(elbow, 0, -0.33, 0);
    const forms = [ell([0, 0.004, 0], [0.046, 0.07, 0.058], 0.03), cap([0, 0.075, 0], [0, 0.02, 0], 0.042, 0.046, 0.03)];
    for (let i = 0; i < 4; i++) { const z = -0.047 + i * 0.031; forms.push(cap([s * 0.034, -0.038, z], [-s * 0.012, -0.072, z], 0.017, 0.016, 0.008), cap([-s * 0.012, -0.072, z], [-s * 0.05, -0.03, z], 0.016, 0.013, 0.008)); }
    forms.push(cap([-s * 0.036, 0.024, 0.02], [-s * 0.052, -0.012, 0.062], 0.024, 0.016, 0.02));
    add(hand, clay('d-hand' + s, forms, { cell: 0.0085, paint: hide }), skin);
    strands(hand, [-0.047, -0.016, 0.015, 0.046].map((z) => claw([-s * 0.048, -0.032, z], [-s * 0.07, -0.01, z], [-s * 0.062, 0.018, z], 0.012)), nail);
    return { shoulder, elbow, hand };
  });
  gada(arms[0].hand);

  root.scale.setScalar(spec.scale || 1);
  return {
    root, body, hips, spine, neck, head, legs, arms, wings: [], eyelids: [], capeMesh: null, anchalTrail: null,
    spec, phase: Math.random() * 7, blinkT: 2, blink: 0, height: 1.95 * (spec.scale || 1),
  };
}
