// The witch, the old king, the pirate Kalo Dari and Princess Mayabati, modelled like the prince and the
// rakkhos in heroes.js, on the same joints so animate() drives them.
import * as THREE from 'three';
import {
  mats, cached, clay, canvasTex, envTex, std, metal, skinMat, painted, add, node, strand, strands,
  lathe, beads, frontZ, eye, mix, sat, near, copy, talwar,
} from './heroes.js';
import { ell, cap, both } from './sculpt.js';
import { fbm, noise3, rand, reseed } from './nature.js';

export const gold = () => metal('gold', 0xffc548);
export const ruby = () => std('ruby', { color: 0xc4102c, roughness: 0.08, metalness: 0.4, envMap: envTex(), emissive: 0x40000a });
export const pearl = () => std('pearl', { color: 0xfff3dc, roughness: 0.2, envMap: envTex(), envMapIntensity: 0.9 });
export const hairMat = (key, color) => std(key, { color, roughness: 0.45, metalness: 0.08 }, 1.3);
export const skinPaint = (base, shade) => (x, y, z) => mix(base, shade, sat(fbm(x * 30, y * 30, z * 30, 3) + 0.2) * 0.5);

// ------------------------------------------------------------------ cloth
// woven silk: u goes round the body with the front in the middle, the hem band sits at the bottom
export function brocade(key, { top, bottom, motif, centre = '#c4122a', band = true, placket = false, step = 64, grime = 0 }) {
  return cached(mats, 'broc' + key, () => canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, top); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.05)';
    for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
    if (motif) for (let y = 34; y < h - 50; y += step) for (let x = ((y / step) | 0) % 2 ? step / 2 : 0; x < w; x += step) {
      g.fillStyle = motif;
      for (let i = 0; i < 6; i++) { const a = i * 1.05; g.beginPath(); g.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4, 2, a, 0, 7); g.fill(); }
      g.fillStyle = centre; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill();
    }
    reseed(19);
    for (let i = 0; i < grime; i++) { g.fillStyle = rand() < 0.6 ? 'rgba(0,0,0,.22)' : 'rgba(120,130,90,.12)'; g.beginPath(); g.ellipse(rand(0, w), rand(0, h), rand(3, 26), rand(8, 60), 0, 0, 7); g.fill(); }
    const zari = (y, wide) => {
      for (const [c, k] of [['#8a5a12', 1], ['#f2c455', 0.72], [centre, 0.2]]) { g.fillStyle = c; g.fillRect(0, y - (wide * k) / 2, w, wide * k); }
      g.fillStyle = '#8a5a12'; for (let x = 8; x < w; x += 20) { g.beginPath(); g.arc(x, y - wide * 0.2, 3.5, 0, 7); g.arc(x + 10, y + wide * 0.2, 3.5, 0, 7); g.fill(); }
    };
    if (band) { zari(h - 26, 48); zari(h - 66, 12); zari(10, 18); }
    if (placket) for (const [c, lw] of [['#8a5a12', 34], ['#f2c455', 24], [centre, 8]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(512, 40); g.lineTo(512, h); g.stroke(); g.beginPath(); g.moveTo(450, 0); g.lineTo(512, 90); g.lineTo(574, 0); g.stroke(); }
  }));
}
export const clothMat = (key, map, o = {}) => std(key, { map, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide, envMap: envTex(), envMapIntensity: 0.2, ...o });
// the torso's v coordinate is its height, so the texture is stretched over waist to collar
export function torsoTex(tex, key) {
  return cached(mats, 'tt' + key, () => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(1, 1 / 0.68); t.offset.set(0, 0.05 / 0.68); return t; });
}

// a flared garment from the waist down. profile runs from hem to waist: [[radius, y], ...]
export function skirt(parent, profile, mat, { folds = 14, depth = 0.07, ragged = 0, flat = 0.78 } = {}) {
  const g = lathe(profile, 96);
  const p = g.attributes.position, low = profile[0][1], high = profile[profile.length - 1][1];
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i)), t = sat((high - p.getY(i)) / (high - low));
    const k = 1 + (Math.sin(a * folds) + Math.sin(a * folds * 0.53 + 2)) * 0.5 * depth * t;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) + (ragged && t > 0.96 ? (Math.abs(Math.sin(a * 8)) + noise3(a * 6, 2, 1)) * ragged : 0), p.getZ(i) * k * flat);
  }
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 0.5);
  g.computeVertexNormals();
  return add(parent, g, mat);
}

// a hanging cloth from the shoulders; its origin is at the top so it swings from there
export function drape(parent, key, map, { top = 0.42, bottom = 0.8, len = 1.15, x = 0, y = 0.54, z = -0.04, wrap = 0.2 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, 36, 22);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = 0.5 - p.getY(i);
    p.setXYZ(i, u * (top + v * (bottom - top)), -v * len, -0.085 - Math.sqrt(sat(v * 2)) * 0.09 + u * u * (wrap - v * 0.08) + Math.sin(u * 30) * 0.026 * sat(v * 1.6));
  }
  g.computeVertexNormals();
  return add(parent, g, std('drape' + key, { map, roughness: 0.62, side: THREE.DoubleSide }, 1.1), x, y, z);
}

// ------------------------------------------------------------------ the body underneath
export function torsoForms(wide, deep, { female = false, belly = 0, hump = 0 } = {}) {
  const f = [
    ell([0, 0.37, 0], [0.165 * wide, 0.14, 0.105 * deep], 0.08),
    ell([0, 0.19, 0], [(female ? 0.098 : 0.122) * wide, 0.15, (female ? 0.074 : 0.086) * deep], 0.09),
    ell([0, 0.035, 0], [(female ? 0.14 : 0.136) * wide, 0.085, 0.096 * deep], 0.08),
    cap([-0.18 * wide, 0.468, 0], [0.18 * wide, 0.468, 0], female ? 0.052 : 0.07, female ? 0.052 : 0.07, 0.09),
    ...both(cap([0.03, 0.57, -0.012], [0.18 * wide, 0.495, -0.012], 0.032, female ? 0.035 : 0.046, 0.06)),
    cap([0, 0.5, -0.008], [0, 0.605, -0.01], female ? 0.052 : 0.07, female ? 0.042 : 0.056, 0.045),
  ];
  if (female) f.push(...both(ell([0.056, 0.375, 0.07], [0.058, 0.056, 0.05], 0.04)));
  else f.push(...both(ell([0.068 * wide, 0.4, 0.05 * deep], [0.082 * wide, 0.062, 0.056 * deep], 0.05)));
  if (belly) f.push(ell([0, 0.15, 0.05 * belly], [0.15 * wide, 0.13, 0.11 * belly], 0.07));
  if (hump) f.push(ell([0, 0.44, -0.09], [0.14, 0.13, hump], 0.08));
  return f;
}

export function arms(spine, key, { x, thick = 1, skin, sleeve, fore = null, nails = null, long = 0 }) {
  return [-1, 1].map((s) => {
    const t = thick;
    const shoulder = node(spine, s * x, 0.47, -0.006);
    add(shoulder, clay(key + 'up', [ell([0, -0.02, 0], [0.066 * t, 0.07, 0.064 * t]), cap([0, -0.02, 0], [0, -0.32, 0], 0.054 * t, 0.038 * t, 0.04), ell([0, -0.14, 0.01], [0.047 * t, 0.085, 0.047 * t], 0.04)],
      { cell: 0.012, rough: 0.003, paint: sleeve }), painted());
    const elbow = node(shoulder, 0, -0.32, 0);
    add(elbow, clay(key + 'fore', [ell([0, -0.07, 0.002], [0.042 * t, 0.09, 0.04 * t]), cap([0, 0, 0], [0, -0.31, 0], 0.038 * t, 0.024 * t, 0.05)], { cell: 0.01, paint: fore || skin }), fore ? painted() : skinMat('s' + key, 0.35));
    const hand = node(elbow, 0, -0.33, 0);
    const u = 0.5 + t / 2;
    const forms = [ell([0, 0.006, 0], [0.024 * u, 0.04 * u, 0.034 * u], 0.02), cap([0, 0.05, 0], [0, 0.02, 0], 0.022 * u, 0.025 * u, 0.02)];
    for (let i = 0; i < 4; i++) { const z = (-0.026 + i * 0.0175) * u; forms.push(cap([s * 0.019 * u, -0.022 * u, z], [-s * 0.006, -0.042 * u, z], 0.009 * u, 0.0085 * u, 0.006), cap([-s * 0.006, -0.042 * u, z], [-s * 0.027 * u, -0.018, z], 0.0085 * u, 0.0072 * u, 0.006)); }
    forms.push(cap([-s * 0.021 * u, 0.014, 0.012], [-s * 0.027 * u, -0.01, 0.036 * u], 0.012 * u, 0.009 * u, 0.012));
    add(hand, clay(key + 'hand' + s, forms, { cell: 0.007, paint: skin }), skinMat('s' + key, 0.35));
    if (long) strands(hand, [-0.026, -0.008, 0.009, 0.027].map((z) => strand([[-s * 0.027 * u, -0.016, z * u], [-s * (0.04 + long * 0.3), -0.002, z * u], [-s * (0.036 + long * 0.2), long, z * u * 1.1]], 0.0065, 0.0008, { seg: 8, radial: 5 })), nails);
    return { shoulder, elbow, hand };
  });
}

export function legs(hips, key, { x, thick = 1, thigh, shin, shoe, shoeColor = [0.45, 0.07, 0.07], tall = false }) {
  return [-1, 1].map((s) => {
    const hip = node(hips, s * x, 0, 0);
    add(hip, clay(key + 'th', [cap([0, 0, 0], [0, -0.43, 0], 0.08 * thick, 0.05 * thick, 0.05)], { cell: 0.016, paint: thigh }), painted());
    const knee = node(hip, 0, -0.43, 0);
    add(knee, clay(key + 'sh', [cap([0, 0, 0], [0, -0.14, -0.012], 0.05 * thick, 0.056 * thick, 0.03), cap([0, -0.14, -0.01], [0, -0.42, 0], 0.05 * thick, 0.03 * thick, 0.05)], { cell: 0.012, paint: shin }), painted());
    const foot = node(knee, 0, -0.43, 0.04);
    const forms = [cap([0, 0, -0.045], [0, -0.01, 0.065], 0.046 * thick, 0.04 * thick, 0.03), cap([0, -0.014, 0.07], [0, -0.008, 0.125], 0.03 * thick, 0.016, 0.025)];
    if (shoe === 'boot') forms.push(cap([0, 0.01, -0.01], [0, tall ? 0.24 : 0.1, -0.012], 0.045 * thick, 0.064 * thick, 0.03));
    else if (shoe === 'nagra') forms.push(cap([0, -0.008, 0.122], [0, 0.04, 0.142], 0.012, 0.003, 0.012));
    add(foot, clay(key + 'ft', forms, { cell: 0.009, paint: (px, py, pz) => (shoe === 'boot' && tall && py > 0.2 ? shoeColor.map((v) => v * 1.9) : shoeColor) }), std('shoe', { vertexColors: true, roughness: 0.36, envMap: envTex(), envMapIntensity: 0.3 }));
    return { hip, knee };
  });
}

// ------------------------------------------------------------------ faces
export function face(head, key, o) {
  const F = o.female ? 0.88 : 1;
  const forms = [
    ell([0, 0.022, -0.016], [0.132 * (o.female ? 0.96 : 1), 0.155, 0.152]),
    ...both(cap([0.092 * F, -0.035, 0], [0.012, -0.123, 0.08], 0.048 * F, 0.033 * F, 0.055)),
    ell([0, -0.052, 0.062], [0.094 * F, 0.078, 0.076], 0.055),
    ...both(ell([0.064, -0.022, 0.078], [0.044, 0.034, 0.046], 0.04)),
    ...both(cap([0.016, 0.048, 0.126], [0.08, 0.044, 0.104], o.brow ?? 0.016, (o.brow ?? 0.016) * 0.75, 0.03)),
    ...both(ell([0.049, 0.01, 0.146], [0.033, 0.019, 0.032], 0.012, true)),
    ...o.nose,
    ...both(cap([0.035, -0.078 + (o.smile ?? 0), 0.13], [0.005, -0.069, 0.148], 0.0055, 0.009 * (o.lipFull ?? 1), 0.012)),
    ...both(cap([0.031, -0.084 + (o.smile ?? 0), 0.129], [0.002, -0.09, 0.144], 0.006, 0.011 * (o.lipFull ?? 1), 0.012)),
    ...both(cap([0, -0.0805, 0.152], [0.039, -0.079 + (o.smile ?? 0), 0.14], 0.0032, 0.0026, 0.005, true)),
    ...both(ell([0.134 * F, -0.004, -0.014], [0.015, 0.038, 0.026], 0.014)),
    ...both(ell([0.143 * F, -0.002, -0.006], [0.008, 0.022, 0.012], 0.006, true)),
    cap([0, -0.09, -0.02], [0, -0.21, -0.022], o.female ? 0.048 : 0.064, o.female ? 0.046 : 0.064, 0.045),
    ...(o.extra || []),
  ];
  const base = skinPaint(o.skin, o.shade);
  const paint = (x, y, z) => {
    let c = base(x, y, z);
    c = mix(c, o.blush || o.shade, near(Math.abs(x), y, z, 0.07, -0.03, 0.11, 0.042, 0.036, 0.05) * (o.female ? 0.55 : 0.35));
    c = mix(c, o.lips, near(x, y, z, 0, -0.08, 0.142, 0.04, 0.0155, 0.03) * (o.female ? 1.05 : 0.95));
    c = mix(c, o.shade, near(Math.abs(x), y, z, 0.049, 0.014, 0.125, 0.038, 0.026, 0.03) * 0.55);
    if (o.wrinkles) {
      const line = Math.max(
        near(x, y, z, 0, 0.082, 0.13, 0.07, 0.035, 0.05) * sat(Math.sin((y + Math.abs(x) * 0.08) * 420) * 3 - 2),
        near(Math.abs(x), y, z, 0.042, -0.068, 0.13, 0.014, 0.038, 0.04) * 0.9,
        near(Math.abs(x), y, z, 0.092, 0.008, 0.105, 0.022, 0.022, 0.03) * sat(Math.sin(y * 560) * 3 - 1.8),
      );
      c = mix(c, [0.22, 0.14, 0.11], line * o.wrinkles);
    }
    if (o.scar) c = mix(c, [0.78, 0.45, 0.42], sat(1 - Math.abs(x + 0.06 + y * 0.35) * 260) * sat(z * 14 - 1) * sat(1 - Math.abs(y + 0.01) * 11));
    if (o.scalp && y > 0.085 && z < 0.11 - (y - 0.085) * 0.4) c = o.scalp;
    return c;
  };
  add(head, clay(key + 'head', forms, { cell: 0.0072, paint }), skinMat(key + 'face', o.bump ?? 0.25));

  const lids = [], lines = [];
  for (const s of [-1, 1]) {
    if (o.patch === s) continue;
    eye(head, s * 0.048, 0.011, 0.107, o.eyeR || 0.0235, o.iris, o.glow || 0);
    if (o.lid) {
      const lid = add(head, new THREE.SphereGeometry((o.eyeR || 0.0235) + 0.0022, 16, 8, 0, Math.PI, 0, Math.PI * 0.52), std(key + 'lid', { color: o.lid, roughness: 0.55 }), s * 0.048, 0.011, 0.107);
      lid.rotation.x = lid.userData.rest = o.rest ?? -0.36; lid.castShadow = false;
      lids.push(lid);
    }
    const w = o.female ? 0.0034 : 0.0028;
    lines.push(strand([[s * 0.022, 0.014, 0.13], [s * 0.048, 0.03, 0.137], [s * 0.076, 0.018, 0.122], [s * (o.female ? 0.096 : 0.089), o.female ? 0.031 : 0.024, 0.104]], w, 0.001));
    lines.push(strand([[s * 0.026, 0.006, 0.129], [s * 0.05, -0.006, 0.134], [s * 0.074, 0.006, 0.122]], 0.0013, 0.001));
  }
  strands(head, lines, std('kohl', { color: 0x140b09, roughness: 0.4 }));
  const lift = o.smile ?? 0;                                    // a clean line where the lips meet
  strands(head, [strand([[-0.033, -0.079 + lift, 0.141], [-0.015, -0.081, 0.149], [0, -0.0795, 0.1505], [0.015, -0.081, 0.149], [0.033, -0.079 + lift, 0.141]], 0.0017, 0.0017, { seg: 20, radial: 5 })], std(key + 'mouth', { color: 0x5a1c1c, roughness: 0.5 }));
  const brows = [];
  for (const s of [-1, 1]) for (let i = 0; i < (o.browCount || 3); i++) {
    brows.push(strand([[s * 0.017, 0.044 + i * 0.0035, 0.144], [s * 0.05, 0.057 + i * 0.002 + (o.arch || 0), 0.142 - i * 0.002], [s * 0.088, 0.046 - i * 0.001 + (o.tilt || 0), 0.114]], o.browR || 0.0038, 0.0005));
  }
  strands(head, brows, hairMat(key + 'brow', o.browColor));
  return lids;
}

// locks of hair falling from the crown. azimuth 0 is straight ahead
export function hair(head, mat, { n = 140, from = 1.2, len = [0.14, 0.22], wave = 0.022, r = [0.007, 0.012], out = 1, seed = 5, back = 0.05 }) {
  reseed(seed);
  const list = [];
  for (let i = 0; i < n; i++) {
    const a = from + (i / (n - 1)) * (Math.PI * 2 - from * 2) + rand(-0.06, 0.06);
    const sa = Math.sin(a), ca = Math.cos(a), w = rand(0, 6), k = rand(0.95, 1.07), end = -rand(len[0], len[1]) - (ca < -0.3 ? back : 0);
    list.push(strand([
      [sa * 0.05, 0.188 * k, ca * 0.06 - 0.02], [sa * 0.128 * k, 0.13, ca * 0.145 * k - 0.025], [sa * 0.154 * k * out, 0.02, ca * 0.17 * k - 0.03],
      [sa * 0.148 * out + Math.sin(w) * wave, end * 0.45, ca * 0.162 - 0.035], [sa * 0.162 * out + Math.sin(w + 2) * wave * 1.4, end, ca * 0.145 - 0.05],
    ], rand(r[0], r[1]), 0.0011, { seg: 14, radial: 5 }));
  }
  strands(head, list, mat);
}
export function scalp(head, key, color) {
  add(head, clay(key + 'scalp', [ell([0, 0.04, -0.03], [0.142, 0.15, 0.158]), ell([0, -0.035, -0.075], [0.125, 0.11, 0.095], 0.06), ell([0, -0.03, 0.12], [0.14, 0.145, 0.115], 0.012, true)],
    { cell: 0.011, rough: 0.005, roughScale: 60, paint: () => color }), painted());
}
// whiskers hanging from the jaw
export function beard(head, mat, { n = 170, len = [0.08, 0.2], width = 0.105, seed = 9, y = -0.1 }) {
  reseed(seed);
  const list = [];
  for (let i = 0; i < n; i++) {
    const x = rand(-width, width), edge = Math.abs(x) / width, z = 0.135 - x * x * 7 + rand(-0.022, 0.014);
    const top = y - (1 - edge) * 0.025 + edge * 0.05 + rand(-0.01, 0.01), drop = rand(len[0], len[1]) * (1 - edge * 0.6), w = rand(-0.02, 0.02);
    list.push(strand([[x, top, z], [x * 1.12 + w, top - drop * 0.45, z + 0.034], [x * 0.85 - w, top - drop, z + 0.018]], rand(0.006, 0.01), 0.0007, { seg: 10, radial: 5 }));
  }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {      // moustache
    list.push(strand([[s * 0.003, -0.056 + i * 0.0012, 0.166 - i * 0.002], [s * 0.035, -0.068 - i * 0.002, 0.158], [s * 0.07, -0.098 - i * 0.004, 0.128], [s * 0.092, -0.11 - i * 0.008, 0.102]], 0.0062, 0.0007, { seg: 10, radial: 5 }));
  }
  strands(head, list, mat);
}
export const nose = (tipY, tipZ, r = 0.015) => [cap([0, 0.03, 0.132], [0, tipY, tipZ], 0.01, r, 0.022), ...both(ell([r * 0.95, tipY - 0.006, tipZ - 0.016], [r * 0.85, r * 0.68, r * 0.8], 0.012))];

// ------------------------------------------------------------------ putting one together
export const rig = (spec, root, body, hips, spine, neck, head, l, a, eyelids, capeMesh = null, anchalTrail = null) => {
  root.scale.setScalar(spec.scale || 1);
  return { root, body, hips, spine, neck, head, legs: l, arms: a, wings: [], eyelids, capeMesh, anchalTrail, spec, phase: Math.random() * 7, blinkT: 1.5 + Math.random() * 3, blink: 0, height: 1.95 * (spec.scale || 1) };
};
export const frame = () => { const root = new THREE.Group(), body = node(root), hips = node(body, 0, 0.9, 0), spine = node(hips, 0, 0.06, 0), neck = node(spine, 0, 0.61, 0); return { root, body, hips, spine, neck, head: node(neck, 0, 0.175, 0.004) }; };
export const chestLine = (forms, half, top, drop) => Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1, x = u * half, y = top - drop * (1 - u * u); return [x, y, frontZ(forms, x, y) + 0.004]; });
export const jewel = (parent, r, x, y, z) => { add(parent, new THREE.TorusGeometry(r, r * 0.26, 8, 22), gold(), x, y, z); add(parent, new THREE.SphereGeometry(r * 0.74, 12, 10), ruby(), x, y, z).scale.z = 0.6; };
export const belt = (parent, r, y, mat, flat = 0.74) => add(parent, lathe([[r, y - 0.03], [r * 1.06, y - 0.01], [r * 1.05, y + 0.03], [r * 0.97, y + 0.05]], 48), mat).scale.z = flat;

// ================================================================== জাদুকরী ডাইনি
function buildWitch(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const skin = skinPaint([0.55, 0.64, 0.45], [0.33, 0.40, 0.30]);
  const robe = brocade('witch', { top: '#341648', bottom: '#190a26', motif: '#4c2a6a', centre: '#5fae3a', band: false, step: 90, grime: 260 });
  const under = brocade('witch2', { top: '#20102c', bottom: '#0c0612', motif: null, band: false, grime: 300 });
  const l = legs(hips, 'w', { x: 0.09, thick: 0.8, thigh: () => [0.1, 0.05, 0.14], shin: () => [0.1, 0.06, 0.12], shoe: 'nagra', shoeColor: [0.1, 0.07, 0.06] });
  skirt(hips, [[0.4, -0.85], [0.31, -0.55], [0.22, -0.25], [0.16, -0.02], [0.13, 0.08]], clothMat('w-skirt', under, { roughness: 0.9 }), { folds: 15, depth: 0.16, ragged: 0.085, flat: 0.86 });
  skirt(hips, [[0.34, -0.5], [0.25, -0.28], [0.18, -0.06], [0.135, 0.085]], clothMat('w-over', robe, { roughness: 0.85 }), { folds: 9, depth: 0.2, ragged: 0.14, flat: 0.86 });

  const forms = torsoForms(0.9, 0.95, { female: true, hump: 0.13 });
  add(spine, clay('w-torso', forms, { cell: 0.013, rough: 0.004 }), clothMat('w-torso', torsoTex(robe, 'witch'), { roughness: 0.82 }));
  belt(spine, 0.112, 0.04, std('w-rope', { color: 0x6b5230, roughness: 0.95 }), 0.8);
  const bone = std('ivory', {}), rope = [[-0.052, -0.02, 0.1], [-0.07, -0.16, 0.14], [-0.06, -0.3, 0.16]];
  strands(spine, [strand(rope, 0.01, 0.004), strand(rope.map(([x, y, z]) => [x + 0.03, y + 0.02, z]), 0.008, 0.003)], std('w-rope', {}));
  const beadsLine = chestLine(forms, 0.11, 0.57, 0.17);
  beads(spine, beadsLine, 0.012, 24, std('w-seed', { color: 0x1c120c, roughness: 0.5 }));
  strands(spine, [2, 4, 6].map((i) => { const [x, y, z] = beadsLine[i]; return strand([[x, y - 0.008, z], [x, y - 0.045, z + 0.012], [x * 0.95, y - 0.085, z]], 0.012, 0.001, { seg: 8 }); }), bone);
  add(spine, new THREE.SphereGeometry(0.03, 14, 10), bone, 0, 0.37, frontZ(forms, 0, 0.37) + 0.02).scale.set(1, 1.1, 0.8);
  for (const s of [-1, 1]) add(spine, new THREE.SphereGeometry(0.007, 8, 6), std('w-socket', { color: 0x0a0604 }), s * 0.011, 0.375, frontZ(forms, 0, 0.37) + 0.044);
  const capeMesh = drape(spine, 'witch', under, { top: 0.4, bottom: 0.92, len: 1.32 });

  const lids = face(head, 'witch', {
    female: true, smile: -0.006, rest: -0.2, lid: 0x687c50, skin: [0.55, 0.64, 0.45], shade: [0.33, 0.40, 0.30], lips: [0.24, 0.16, 0.24], wrinkles: 0.85, bump: 0.9, brow: 0.021,
    nose: [cap([0, 0.034, 0.132], [0, -0.022, 0.19], 0.01, 0.016, 0.018), cap([0, -0.022, 0.19], [0, -0.066, 0.186], 0.016, 0.006, 0.012), ...both(ell([0.016, -0.034, 0.158], [0.012, 0.01, 0.012], 0.012))],
    extra: [cap([0, -0.118, 0.082], [0, -0.152, 0.152], 0.024, 0.007, 0.028), ...both(ell([0.072, -0.058, 0.134], [0.028, 0.03, 0.02], 0.03, true)), ell([0.008, -0.046, 0.192], [0.007, 0.007, 0.007], 0.004), ell([-0.055, -0.1, 0.112], [0.006, 0.006, 0.006], 0.004)],
    iris: '#e4ff70|#3f8a10|#b8ff20|1', glow: 0.7, eyeR: 0.02, browColor: 0xb9b4c4, browR: 0.0032, arch: 0.012, tilt: 0.02, scalp: [0.5, 0.48, 0.55],
  });
  const white = hairMat('w-hair', 0xb9b4c8);
  scalp(head, 'witch', [0.55, 0.53, 0.6]);
  hair(head, white, { n: 120, from: 0.95, len: [0.24, 0.46], wave: 0.05, r: [0.0035, 0.008], out: 1.12, seed: 71, back: 0.08 });

  // a tall, crooked, wide-brimmed hat
  const felt = std('w-felt', { map: brocade('hat', { top: '#1c1028', bottom: '#100818', motif: null, band: false, grime: 200 }), roughness: 0.95, side: THREE.DoubleSide }, 1.6);
  const hat = node(head, 0, 0.012, -0.03);
  hat.rotation.x = -0.14;
  const brim = lathe([[0.128, 0.128], [0.22, 0.118], [0.305, 0.104], [0.312, 0.114], [0.22, 0.135], [0.132, 0.148]], 72);
  { const p = brim.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) + Math.sin(a * 3 + 1) * 0.22 * Math.max(0, r - 0.14)); } brim.computeVertexNormals(); }
  add(hat, brim, felt);
  strands(hat, [strand([[0, 0.12, 0], [0, 0.24, -0.008], [0.012, 0.36, -0.03], [0.04, 0.44, -0.085], [0.085, 0.43, -0.16]], 0.14, 0.004, { seg: 48, radial: 24, ridge: 0.09 })], felt);
  add(hat, new THREE.TorusGeometry(0.133, 0.018, 8, 40).rotateX(Math.PI / 2), std('w-band', { color: 0x5c1a70, roughness: 0.6 }), 0, 0.163, 0);
  add(hat, new THREE.TorusGeometry(0.028, 0.007, 6, 4).rotateZ(Math.PI / 4), gold(), 0, 0.163, 0.145);

  const a = arms(spine, 'w', { x: 0.205, thick: 0.78, skin, sleeve: () => [0.17, 0.07, 0.24], nails: std('w-nail', { color: 0x1e2410, roughness: 0.3 }), long: 0.045 });
  for (const s of a) add(s.elbow, lathe([[0.096, -0.22], [0.072, -0.15], [0.044, -0.04], [0.036, 0.02]], 32), clothMat('w-sleeve', under, { roughness: 0.9 }));
  // a gnarled staff with a cold green crystal gripped in roots
  const wood = std('w-wood', { color: 0x3b2718, roughness: 0.9 }), right = a[0].hand;
  strands(right, [strand([[0, -0.92, 0.07], [0.025, -0.5, 0.05], [-0.015, -0.1, 0.035], [0.02, 0.35, 0.05], [-0.01, 0.72, 0.045], [0, 0.86, 0.05]], 0.02, 0.034, { seg: 40, radial: 9, ridge: 0.12 }),
    ...[0, 1, 2, 3].map((i) => { const c = Math.cos(i * 1.57), d = Math.sin(i * 1.57); return strand([[0, 0.82, 0.05], [c * 0.09, 0.9, 0.05 + d * 0.09], [c * 0.085, 1.02, 0.05 + d * 0.085], [c * 0.02, 1.08, 0.05 + d * 0.02]], 0.017, 0.002, { seg: 20 }); })], wood);
  add(right, new THREE.OctahedronGeometry(0.07, 0), std('w-orb', { color: 0x9cff50, emissive: 0x5cd820, emissiveIntensity: 1.5, roughness: 0.1, envMap: envTex() }), 0, 0.96, 0.05).scale.y = 1.35;

  return rig(spec, root, body, hips, spine, neck, head, l, a, lids, capeMesh);
}

// ================================================================== রাজা রামমোহন
function buildKing(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const skin = skinPaint([0.72, 0.50, 0.35], [0.55, 0.35, 0.24]);
  const silk = brocade('king', { top: '#8c1430', bottom: '#56081e', motif: '#eec050', centre: '#1c7a4a', placket: true, step: 58 });
  const zariSilk = brocade('king2', { top: '#d9a83a', bottom: '#a87418', motif: '#7a0c22', centre: '#1c7a4a', step: 52 });
  const ivory = (x, y, z) => mix([0.92, 0.86, 0.72], [0.7, 0.62, 0.48], sat(Math.sin(Math.atan2(x, z) * 9 + y * 24) * 0.5));
  const l = legs(hips, 'k', { x: 0.125, thick: 1.18, thigh: ivory, shin: ivory, shoe: 'nagra', shoeColor: [0.55, 0.36, 0.08] });
  skirt(hips, [[0.33, -0.58], [0.28, -0.36], [0.22, -0.12], [0.175, 0.09]], clothMat('k-skirt', silk), { folds: 18, depth: 0.075 });
  const sashTex = brocade('ksash', { top: '#e8c060', bottom: '#b88820', motif: '#8a0f22', band: true, step: 40 });
  const tail = new THREE.PlaneGeometry(0.13, 0.52, 10, 12);
  { const p = tail.attributes.position; for (let i = 0; i < p.count; i++) { const v = 0.26 - p.getY(i); p.setXYZ(i, p.getX(i) * (0.75 + v * 0.6), p.getY(i), Math.sin(p.getX(i) * 150) * 0.01 + v * 0.16); } tail.computeVertexNormals(); }
  add(hips, tail, clothMat('k-tail', sashTex), 0, -0.2, 0.17);

  const forms = torsoForms(1.22, 1.16, { belly: 1.15 });
  add(spine, clay('k-torso', forms, { cell: 0.013 }), clothMat('k-torso', torsoTex(silk, 'king'), { metalness: 0.12, roughness: 0.5 }));
  belt(spine, 0.166, 0.045, clothMat('k-belt', sashTex, { metalness: 0.3 }), 0.84);
  jewel(spine, 0.042, 0, 0.055, 0.166);
  beads(spine, chestLine(forms, 0.09, 0.575, 0.09), 0.013, 28, gold());
  for (const [w, d] of [[0.13, 0.17], [0.15, 0.27]]) beads(spine, chestLine(forms, w, 0.565, d), 0.0085, 56, pearl());
  jewel(spine, 0.03, 0, 0.3, frontZ(forms, 0, 0.3) + 0.008);
  const velvet = brocade('kcape', { top: '#4a1260', bottom: '#2a0838', motif: '#b88a2c', centre: '#e8c060', band: true, step: 100 });
  const capeMesh = drape(spine, 'king', velvet, { top: 0.56, bottom: 0.98, len: 1.28 });
  // ermine collar
  const fur = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#efe8da'; g.fillRect(0, 0, w, h); reseed(3); for (let i = 0; i < 900; i++) { g.strokeStyle = 'rgba(170,160,140,.4)'; const x = rand(0, w), y = rand(0, h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-4, 4), y + rand(-5, 5)); g.stroke(); } g.fillStyle = '#17100c'; for (let x = 12; x < w; x += 26) { g.beginPath(); g.ellipse(x, 20 + (x % 52), 3, 9, 0, 0, 7); g.fill(); } });
  strands(spine, [strand([[0.06, 0.53, 0.13], [0.2, 0.55, 0.06], [0.2, 0.57, -0.08], [0, 0.6, -0.15], [-0.2, 0.57, -0.08], [-0.2, 0.55, 0.06], [-0.06, 0.53, 0.13]], 0.038, 0.038, { seg: 60, radial: 14, ridge: 0.05 })], std('k-fur', { map: fur, roughness: 0.95 }));

  const lids = face(head, 'king', {
    skin: [0.72, 0.50, 0.35], shade: [0.52, 0.33, 0.23], lips: [0.5, 0.27, 0.24], wrinkles: 0.6, bump: 0.6, brow: 0.022,
    nose: nose(-0.034, 0.17, 0.018), iris: '#efe4d4|#3c2410|#7a5224', lid: 0xa9734f, browColor: 0xd8d2c8, browCount: 6, browR: 0.0048, tilt: -0.006, scalp: [0.6, 0.58, 0.55],
  });
  const silver = hairMat('k-silver', 0xd6d0c6);
  scalp(head, 'king', [0.62, 0.6, 0.57]);
  hair(head, silver, { n: 120, from: 1.3, len: [0.13, 0.22], seed: 33 });
  beard(head, silver, { n: 190, len: [0.12, 0.27], width: 0.108, seed: 41 });
  strands(head, [strand([[0, 0.055, 0.144], [0, 0.085, 0.138], [0, 0.11, 0.122]], 0.009, 0.001)], std('tilak', { color: 0xb3121a, roughness: 0.6 }));
  for (const s of [-1, 1]) { add(head, new THREE.TorusGeometry(0.022, 0.0055, 8, 22), gold(), s * 0.144, -0.056, -0.006).rotation.y = Math.PI / 2; add(head, new THREE.SphereGeometry(0.01, 10, 8), ruby(), s * 0.146, -0.082, -0.006); }

  // the great crown: a jewelled band, four arches and a finial
  const g = gold(), crown = node(head, 0, 0.014, -0.022);
  crown.rotation.x = -0.12;
  add(crown, lathe([[0.14, 0.092], [0.156, 0.1], [0.15, 0.11], [0.148, 0.156], [0.158, 0.166], [0.144, 0.174]], 48), g);
  add(crown, new THREE.SphereGeometry(0.135, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), std('k-velvet', { color: 0x7a0c24, roughness: 0.8 }), 0, 0.166, 0).scale.set(1, 1.15, 1);
  strands(crown, [0, 1, 2, 3].map((i) => { const a = i * 1.571 + 0.785, c = Math.cos(a), d = Math.sin(a); return strand([[c * 0.148, 0.17, d * 0.148], [c * 0.15, 0.27, d * 0.15], [c * 0.08, 0.335, d * 0.08], [0, 0.34, 0]], 0.012, 0.009, { seg: 24 }); }), g);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, x = Math.sin(a) * 0.153, z = Math.cos(a) * 0.153;
    add(crown, new THREE.ConeGeometry(0.017, i % 2 ? 0.05 : 0.09, 8), g, x, 0.175 + (i % 2 ? 0.025 : 0.045), z);
    add(crown, new THREE.SphereGeometry(0.014, 10, 8), i % 3 ? ruby() : std('emerald', { color: 0x1c8a52, roughness: 0.08, metalness: 0.4, envMap: envTex() }), x * 1.02, 0.133, z * 1.02);
    add(crown, new THREE.SphereGeometry(0.008, 8, 6), pearl(), x, 0.175 + (i % 2 ? 0.055 : 0.095), z);
  }
  add(crown, new THREE.SphereGeometry(0.028, 14, 10), g, 0, 0.352, 0);
  add(crown, new THREE.ConeGeometry(0.016, 0.085, 10), g, 0, 0.41, 0);

  const a = arms(spine, 'k', { x: 0.29, thick: 1.22, skin, sleeve: (x, y) => (y < -0.28 ? [0.92, 0.7, 0.22] : [0.5, 0.05, 0.15]) });
  for (const [i, arm] of a.entries()) {
    const s = i ? 1 : -1;
    for (let k = 0; k < 2; k++) { const plate = node(arm.shoulder, s * (0.006 + k * 0.014), 0.018 - k * 0.04, 0); plate.rotation.z = -s * (0.4 + k * 0.18); add(plate, new THREE.SphereGeometry(0.122 - k * 0.014, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.36), g).scale.set(1, 0.72, 1.04); }
    add(arm.elbow, lathe([[0.038, -0.29], [0.042, -0.27], [0.052, -0.19], [0.055, -0.175]], 28), g);
  }
  talwar(a[0].hand);
  return rig(spec, root, body, hips, spine, neck, head, l, a, lids, capeMesh);
}

// ================================================================== কালো দাড়ি
function buildKalodari(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const skin = skinPaint([0.62, 0.42, 0.29], [0.42, 0.27, 0.19]);
  const coat = brocade('pirate', { top: '#661018', bottom: '#360810', motif: null, band: true, centre: '#1a0a08', grime: 130 });
  const black = brocade('pirate2', { top: '#181418', bottom: '#0a080c', motif: null, band: false, grime: 180 });
  const trousers = () => [0.1, 0.09, 0.11];
  const l = legs(hips, 'd', { x: 0.13, thick: 1.2, thigh: trousers, shin: trousers, shoe: 'boot', shoeColor: [0.09, 0.055, 0.04], tall: true });
  add(hips, clay('d-seat', [ell([0, -0.035, 0], [0.19, 0.11, 0.13])], { cell: 0.016, paint: trousers }), painted());
  skirt(hips, [[0.35, -0.55], [0.29, -0.33], [0.225, -0.1], [0.18, 0.09]], clothMat('d-tailcoat', coat, { roughness: 0.75 }), { folds: 7, depth: 0.14 });

  const forms = torsoForms(1.3, 1.2, { belly: 1.05 });
  add(spine, clay('d-torso', forms, { cell: 0.013, rough: 0.003 }), clothMat('d-coat', torsoTex(coat, 'pirate'), { roughness: 0.7 }));
  // open coat over a stained shirt
  const shirt = new THREE.PlaneGeometry(1, 1, 16, 24);
  { const p = shirt.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) + 0.5, y = 0.09 + v * 0.48, x = p.getX(i) * (0.04 + v * 0.11); p.setXYZ(i, x, y, frontZ(forms, x, y) + 0.001); } shirt.computeVertexNormals(); }
  add(spine, shirt, std('d-shirt', { color: 0xcfc3a8, roughness: 0.9 }));
  const brass = metal('brass', 0xd0a040, 0.34);
  for (const s of [-1, 1]) {
    const edge = Array.from({ length: 7 }, (_, i) => { const v = i / 6, y = 0.09 + v * 0.48, x = s * (0.02 + v * 0.055); return [x, y, frontZ(forms, x, y) + 0.008]; });
    strands(spine, [strand(edge, 0.014, 0.014, { seg: 30, radial: 8 })], brass);
    for (let i = 0; i < 5; i++) { const y = 0.13 + i * 0.09, x = s * (0.052 + i * 0.015); add(spine, new THREE.SphereGeometry(0.016, 12, 10), brass, x, y, frontZ(forms, x, y) + 0.01); }
  }
  const leather = std('d-belt', { color: 0x1c0e08, roughness: 0.6, envMap: envTex(), envMapIntensity: 0.3 });
  belt(spine, 0.178, 0.04, leather, 0.86);
  add(spine, new THREE.TorusGeometry(0.052, 0.011, 6, 4).rotateZ(Math.PI / 4), brass, 0, 0.05, 0.172);
  strands(spine, [strand([[0.17, 0.57, 0.06], [0.08, 0.42, 0.19], [-0.05, 0.25, 0.2], [-0.16, 0.08, 0.13]], 0.022, 0.022, { seg: 30, radial: 8 })], leather);
  const pistol = node(spine, -0.1, 0.075, 0.175);
  pistol.rotation.z = -0.9;
  add(pistol, new THREE.CylinderGeometry(0.017, 0.02, 0.17, 12), metal('steel', 0xe8f0ff, 0.14), 0, 0.06, 0);
  add(pistol, new THREE.BoxGeometry(0.038, 0.1, 0.034), std('d-wood', { color: 0x4a2a14, roughness: 0.7 }), 0.014, -0.06, 0).rotation.z = 0.5;
  const capeMesh = drape(spine, 'pirate', black, { top: 0.6, bottom: 1, len: 1.25 });

  const lids = face(head, 'pirate', {
    skin: [0.62, 0.42, 0.29], shade: [0.40, 0.25, 0.17], lips: [0.42, 0.22, 0.2], wrinkles: 0.45, bump: 1, brow: 0.024, scar: true, patch: 1,
    nose: [...nose(-0.034, 0.172, 0.019), ell([0, 0.004, 0.16], [0.011, 0.014, 0.011], 0.012)], iris: '#e8d8c4|#1c0e06|#4a2c14', lid: 0x8a5a3c, browColor: 0x0e0a0a, browCount: 7, browR: 0.0052, tilt: 0.018, arch: -0.004, scalp: [0.08, 0.05, 0.05],
  });
  const black2 = hairMat('d-hair', 0x0e0b0d);
  scalp(head, 'pirate', [0.07, 0.05, 0.05]);
  hair(head, black2, { n: 120, from: 1.3, len: [0.16, 0.28], wave: 0.035, seed: 57 });
  beard(head, black2, { n: 230, len: [0.1, 0.22], width: 0.118, seed: 63 });
  for (const x of [-0.052, 0, 0.052]) {                       // braided ends tied with rings
    for (let i = 0; i < 8; i++) add(head, new THREE.SphereGeometry(0.019 - i * 0.0013, 10, 8), black2, x * (1 - i * 0.02) + (i % 2 ? 0.006 : -0.006), -0.24 - i * 0.022 - (x ? 0 : 0.025), 0.15 - x * x * 7).scale.y = 0.8;
    add(head, new THREE.TorusGeometry(0.013, 0.005, 6, 16).rotateX(Math.PI / 2), brass, x * 0.85, -0.385 - (x ? 0 : 0.025), 0.15 - x * x * 7);
  }
  const patch = add(head, new THREE.SphereGeometry(0.031, 18, 12), leather, 0.049, 0.01, 0.125);
  patch.scale.set(1.1, 0.95, 0.5);
  strands(head, [strand([[0.072, 0.022, 0.13], [0.125, 0.052, 0.06], [0.135, 0.06, -0.06], [0.06, 0.08, -0.165]], 0.005, 0.005), strand([[0.028, 0.022, 0.142], [-0.02, 0.072, 0.142], [-0.11, 0.1, 0.075], [-0.14, 0.1, -0.05]], 0.005, 0.005)], leather);
  add(head, new THREE.TorusGeometry(0.03, 0.0055, 8, 24), gold(), -0.145, -0.064, -0.006).rotation.y = Math.PI / 2;

  // three-cornered hat
  const felt = std('d-felt', { map: black, roughness: 0.9, side: THREE.DoubleSide }, 1.5);
  const hat = node(head, 0, 0.014, -0.028);
  hat.rotation.x = -0.12;
  const corner = (a, r) => Math.max(0, r - 0.15) * (0.55 - 0.75 * Math.cos(a * 3));
  const brim = lathe([[0.14, 0.12], [0.2, 0.116], [0.27, 0.112], [0.305, 0.112]], 96);
  { const p = brim.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), r = Math.hypot(x, z), lift = corner(a, r); const pull = 1 - lift * 0.9; p.setXYZ(i, x * pull, p.getY(i) + lift, z * pull); } brim.computeVertexNormals(); }
  add(hat, brim, felt);
  add(hat, lathe([[0.152, 0.11], [0.15, 0.19], [0.12, 0.235], [0.001, 0.245]], 40), felt);
  strands(hat, [strand(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2, lift = corner(a, 0.305), r = 0.305 * (1 - lift * 0.9); return [Math.sin(a) * r, 0.114 + lift, Math.cos(a) * r]; }), 0.009, 0.009, { seg: 120, radial: 6 })], brass);
  add(hat, new THREE.SphereGeometry(0.032, 14, 10), std('ivory', {}), 0, 0.2, 0.155).scale.set(1, 1.1, 0.7);
  for (const s of [-1, 1]) add(hat, new THREE.SphereGeometry(0.008, 8, 6), leather, s * 0.012, 0.204, 0.178);
  strands(hat, Array.from({ length: 26 }, (_, i) => { const k = i / 25; return strand([[-0.14, 0.17, 0.08], [-0.22, 0.27 + Math.sin(k * 3) * 0.04, 0.02 - k * 0.09], [-0.25 - (i % 2) * 0.03, 0.29 - k * 0.1, -0.12 - k * 0.12]], 0.01, 0.0006, { seg: 10, radial: 4 }); }), std('d-plume', { color: 0x9a0c18, roughness: 0.7 }, 1.4));

  const a = arms(spine, 'd', { x: 0.31, thick: 1.3, skin, sleeve: () => [0.34, 0.05, 0.08] });
  for (const arm of a) {
    add(arm.elbow, lathe([[0.075, -0.2], [0.06, -0.12], [0.052, -0.05], [0.048, 0.02]], 32), clothMat('d-cuffsleeve', coat));
    add(arm.elbow, new THREE.TorusGeometry(0.072, 0.012, 8, 32).rotateX(Math.PI / 2), brass, 0, -0.2, 0);
  }
  talwar(a[0].hand);
  return rig(spec, root, body, hips, spine, neck, head, l, a, lids, capeMesh);
}

// ================================================================== রাজকন্যা মায়াবতী
function buildMayabati(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const skin = skinPaint([0.87, 0.66, 0.50], [0.76, 0.52, 0.38]);
  const saree = brocade('saree', { top: '#d41432', bottom: '#98061c', motif: '#f0c455', centre: '#ffe9b0', step: 56 });
  const pallu = brocade('pallu', { top: '#c80e2c', bottom: '#a00820', motif: '#f0c455', centre: '#ffe9b0', step: 34 });
  const l = legs(hips, 'm', { x: 0.085, thick: 0.82, thigh: () => [0.6, 0.04, 0.1], shin: skin, shoe: 'bare', shoeColor: [0.8, 0.34, 0.3] });
  for (const leg of l) add(leg.knee, new THREE.TorusGeometry(0.032, 0.006, 6, 24).rotateX(Math.PI / 2), gold(), 0, -0.385, 0);
  skirt(hips, [[0.34, -0.865], [0.265, -0.6], [0.205, -0.32], [0.175, -0.08], [0.122, 0.085]], clothMat('m-skirt', saree, { metalness: 0.15, roughness: 0.45 }), { folds: 13, depth: 0.075 });
  // the pleats gathered at the front
  const pleats = new THREE.PlaneGeometry(0.14, 0.9, 28, 16);
  { const p = pleats.attributes.position; for (let i = 0; i < p.count; i++) { const v = 0.45 - p.getY(i), x = p.getX(i); p.setXYZ(i, x * (0.55 + v), p.getY(i), 0.108 + v * 0.17 + Math.abs(((x * 36) % 1 + 1) % 1 - 0.5) * 0.05 * (0.3 + v)); } pleats.computeVertexNormals(); }
  add(hips, pleats, clothMat('m-pleat', saree, { metalness: 0.15, roughness: 0.45 }), 0, -0.4, 0);

  const forms = torsoForms(0.86, 0.9, { female: true });
  add(spine, clay('m-torso', forms, { cell: 0.011, paint: (x, y, z) => (y > 0.53 && Math.abs(x) < 0.1 && z > -0.02 ? skin(x, y, z) : y < 0.2 && y > 0.06 ? skin(x, y, z) : [0.64, 0.02, 0.12]) }), painted());
  // the anchal crossing from the right hip to the left shoulder
  const sash = new THREE.PlaneGeometry(1, 1, 48, 14);
  { const p = sash.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) + 0.5, v = p.getY(i), x = -0.1 + t * 0.23 - v * 0.075, y = 0.05 + t * 0.49 + v * 0.12; p.setXYZ(i, x, y, frontZ(forms, x, y) + 0.008 + Math.sin(v * 24) * 0.007 * (1 - t * 0.6)); } sash.computeVertexNormals(); }
  const sareeSilk = clothMat('m-anchal', pallu, { metalness: 0.15, roughness: 0.45 });
  add(spine, sash, sareeSilk);
  const anchalTrail = drape(spine, 'saree', pallu, { top: 0.15, bottom: 0.3, len: 0.98, x: 0.14, y: 0.53, z: 0.01, wrap: 0.05 });
  add(spine, new THREE.TorusGeometry(0.106, 0.009, 8, 56).rotateX(Math.PI / 2), gold(), 0, 0.07, 0).scale.z = 0.76;
  jewel(spine, 0.017, 0, 0.07, 0.086);
  beads(spine, chestLine(forms, 0.045, 0.59, 0.03), 0.01, 18, gold());
  beads(spine, chestLine(forms, 0.075, 0.57, 0.09), 0.006, 40, gold());
  beads(spine, chestLine(forms, 0.09, 0.56, 0.2), 0.0052, 64, pearl());
  jewel(spine, 0.018, 0, 0.475, frontZ(forms, 0, 0.475) + 0.012);

  const lids = face(head, 'maya', {
    female: true, smile: 0.006, rest: -0.34, skin: [0.87, 0.66, 0.50], shade: [0.72, 0.49, 0.37], blush: [0.86, 0.46, 0.40], lips: [0.70, 0.17, 0.24], lipFull: 1.04, brow: 0.012,
    nose: nose(-0.033, 0.158, 0.011), iris: '#f8f0e8|#2c1408|#6e3a18', eyeR: 0.0232, lid: 0xc48a66, browColor: 0x160f0e, browCount: 2, browR: 0.0032, arch: 0.004, scalp: [0.07, 0.04, 0.04],
  });
  const black = hairMat('m-hair', 0x120c0c);
  scalp(head, 'maya', [0.06, 0.04, 0.04]);
  hair(head, black, { n: 150, from: 1.15, len: [0.3, 0.52], wave: 0.02, seed: 83, back: 0.1 });
  reseed(84);
  const front = [];                                            // parted in the middle
  for (let i = 0; i < 44; i++) { const s = i % 2 ? 1 : -1, o = rand(0, 0.018); front.push(strand([[s * 0.002, 0.178 - o, 0.072 + o], [s * 0.062, 0.147 + rand(-0.008, 0.008), 0.112], [s * 0.117, 0.078, 0.086 - o], [s * 0.137, -0.012, 0.036 - o], [s * 0.138, -0.13 - o * 3, 0.0]], 0.0085, 0.001, { radial: 5 })); }
  strands(head, front, black);
  // a long plait over one shoulder, wound with jasmine
  for (let i = 0; i < 26; i++) {
    const k = i / 25, y = -0.1 - k * 0.52, z = -0.03 + Math.sin(sat(k * 1.6) * 1.57) * 0.21, x = 0.125 - k * 0.03;
    add(head, new THREE.SphereGeometry(0.032 - k * 0.017, 12, 10), black, x + (i % 2 ? 0.009 : -0.009), y, z).scale.set(0.95, 0.8, 0.85);
    if (i % 3 === 1) for (let j = 0; j < 5; j++) add(head, new THREE.SphereGeometry(0.0065, 6, 5), pearl(), x + Math.cos(j * 1.26) * 0.02 * (1 - k * 0.4), y + Math.sin(j * 2.1) * 0.008, z + 0.028 - k * 0.012);
  }
  add(head, new THREE.SphereGeometry(0.085, 18, 14), black, 0, 0.02, -0.175).scale.set(1.15, 1, 0.8);
  for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2; add(head, new THREE.IcosahedronGeometry(0.0105, 0), pearl(), Math.cos(a) * 0.1, 0.02 + Math.sin(a) * 0.088, -0.2 - (i % 3) * 0.006); }
  // tikli, bindi, nose ring, jhumka
  const g = gold();
  beads(head, [[0, 0.19, 0.045], [0, 0.162, 0.108], [0, 0.118, 0.134]], 0.0042, 18, g);
  jewel(head, 0.016, 0, 0.11, 0.14);
  for (const s of [-1, 1]) beads(head, [[0, 0.172, 0.094], [s * 0.07, 0.146, 0.11], [s * 0.128, 0.06, 0.07]], 0.0034, 26, pearl());
  add(head, new THREE.SphereGeometry(0.0062, 10, 8), std('bindi', { color: 0xc00c1c, roughness: 0.4 }), 0, 0.062, 0.145);
  add(head, new THREE.TorusGeometry(0.013, 0.0017, 6, 20), g, -0.017, -0.046, 0.163).rotation.y = -0.5;
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.012, 10, 8), g, s * 0.129, -0.036, -0.006);
    add(head, new THREE.ConeGeometry(0.022, 0.032, 16, 1, true), std('m-jhumka', { color: 0xffc548, metalness: 0.95, roughness: 0.28, envMap: envTex(), side: THREE.DoubleSide }), s * 0.132, -0.066, -0.006);
    beads(head, Array.from({ length: 7 }, (_, i) => [s * 0.132 + Math.cos(i) * 0.02, -0.084, -0.006 + Math.sin(i) * 0.02]), 0.0042, 9, pearl());
  }

  const a = arms(spine, 'm', { x: 0.182, thick: 0.74, skin, sleeve: (x, y) => (y > -0.15 ? [0.64, 0.02, 0.12] : y > -0.17 ? [0.92, 0.7, 0.22] : skin(x, y, 0)) });
  const shankha = std('ivory', {}), pola = std('m-pola', { color: 0xc8101e, roughness: 0.25 });
  for (const arm of a) {
    add(arm.shoulder, new THREE.TorusGeometry(0.044, 0.006, 6, 24).rotateX(Math.PI / 2), g, 0, -0.2, 0);
    for (const [y, m] of [[-0.28, g], [-0.262, shankha], [-0.244, pola], [-0.226, g], [-0.208, g]]) add(arm.elbow, new THREE.TorusGeometry(0.029 + (y + 0.28) * 0.09, 0.0048, 6, 26).rotateX(Math.PI / 2), m, 0, y, 0);
  }
  return rig(spec, root, body, hips, spine, neck, head, l, a, lids, null, anchalTrail);
}

export const makeWitch = (spec) => copy('witch', buildWitch, spec);
export const makeKing = (spec) => copy('king', buildKing, spec);
export const makeKalodari = (spec) => copy('kalodari', buildKalodari, spec);
export const makeMayabati = (spec) => copy('mayabati', buildMayabati, spec);
