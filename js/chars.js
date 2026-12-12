// Procedural 3D characters: jointed toon figures with painted faces, dressed the Bengali way.
import * as THREE from 'three';

const gradient = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 160, 225, 255]), 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const matCache = new Map();
export function toon(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!opts.map && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...opts });
  if (!opts.map) matCache.set(key, m);
  return m;
}
const inkMat = new THREE.MeshBasicMaterial({ color: 0x120a0a, side: THREE.BackSide });

// a mesh with a pat-painting style ink outline
function part(parent, geo, mat, x = 0, y = 0, z = 0, ink = 0.022) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  if (ink) {
    geo.computeBoundingBox();
    const size = geo.boundingBox.getSize(new THREE.Vector3());
    const o = new THREE.Mesh(geo, inkMat);
    o.scale.set(1 + (2 * ink) / Math.max(size.x, 0.08), 1 + (2 * ink) / Math.max(size.y, 0.08), 1 + (2 * ink) / Math.max(size.z, 0.08));
    const c = geo.boundingBox.getCenter(new THREE.Vector3());
    o.position.set(c.x * (1 - o.scale.x), c.y * (1 - o.scale.y), c.z * (1 - o.scale.z));
    m.add(o);
  }
  return m;
}

const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
const tube = (r0, r1, len, seg = 10) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg); g.translate(0, -len / 2, 0); return g; };
const lathe = (pts, seg = 18) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

// Faces are painted like Bengali pat art: long kohl-lined eyes, strong brows.
function faceTexture(spec) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = hex(spec.skin);
  g.fillRect(0, 0, 512, 256);
  const cx = 128;                       // u = 0.25 is the front (+z) of the sphere
  g.lineCap = 'round';
  const monster = spec.monster;
  for (const s of [-1, 1]) {
    const ex = cx + s * 27, ey = 120;
    g.fillStyle = monster ? '#ffe14a' : '#fffdf4';
    g.beginPath();
    g.moveTo(ex - 21, ey);
    g.quadraticCurveTo(ex, ey - (spec.old ? 10 : 17), ex + 21, ey);
    g.quadraticCurveTo(ex, ey + (spec.old ? 8 : 13), ex - 21, ey);
    g.fill();
    g.strokeStyle = '#120a0a'; g.lineWidth = 4; g.stroke();
    g.fillStyle = monster ? '#b00010' : '#160c06';
    g.beginPath(); g.arc(ex, ey - 1, monster ? 6 : 9, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + 3, ey - 4, 2.5, 0, 7); g.fill();
    g.strokeStyle = '#120a0a'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(ex + s * 20, ey); g.lineTo(ex + s * 30, ey - 6); g.stroke();   // kohl tail
    g.strokeStyle = spec.old ? '#d8d4cc' : '#1a0d08'; g.lineWidth = monster ? 9 : 5;
    g.beginPath();
    if (monster) { g.moveTo(ex - s * 16, ey - 16); g.lineTo(ex + s * 22, ey - 32); }
    else { g.moveTo(ex - 20, ey - 22); g.quadraticCurveTo(ex, ey - 33, ex + 21, ey - 22); }
    g.stroke();
  }
  g.strokeStyle = '#00000055'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(cx - 2, 126); g.quadraticCurveTo(cx - 10, 152, cx + 4, 153); g.stroke();
  if (spec.mouth === 'fangs') {
    g.fillStyle = '#3a0508'; g.beginPath(); g.ellipse(cx, 178, 34, 17, 0, 0, 7); g.fill();
    g.strokeStyle = '#8a0010'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#fff6dc';
    for (const [dx, h] of [[-22, 19], [-7, 9], [7, 9], [22, 19]]) {
      g.beginPath(); g.moveTo(cx + dx - 6, 163); g.lineTo(cx + dx, 163 + h); g.lineTo(cx + dx + 6, 163); g.fill();
    }
  } else {
    g.strokeStyle = spec.lips || '#8c2f24'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(cx - 16, 176); g.quadraticCurveTo(cx, spec.frown ? 168 : 188, cx + 16, 176); g.stroke();
  }
  if (spec.mustache) {
    g.strokeStyle = spec.mustache; g.lineWidth = 9;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, 165); g.quadraticCurveTo(cx + s * 22, 160, cx + s * 40, 172); g.quadraticCurveTo(cx + s * 48, 176, cx + s * 47, 164); g.stroke(); }
  }
  if (spec.bindi) { g.fillStyle = '#c4121f'; g.beginPath(); g.arc(cx, 84, spec.bindi, 0, 7); g.fill(); }
  if (spec.tilak) { g.strokeStyle = '#f3e3b0'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, 66); g.lineTo(cx, 96); g.stroke(); }
  if (spec.old) {
    g.strokeStyle = '#00000033'; g.lineWidth = 3;
    for (const y of [70, 80]) { g.beginPath(); g.moveTo(cx - 34, y); g.quadraticCurveTo(cx, y - 6, cx + 34, y); g.stroke(); }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// woven cloth with a printed border along the hem
function clothTexture(base, border, stripes) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = hex(base); g.fillRect(0, 0, 256, 128);
  g.fillStyle = 'rgba(0,0,0,.13)';
  for (let x = 0; x < 256; x += stripes || 21) g.fillRect(x, 0, 4, 128);
  g.fillStyle = hex(border); g.fillRect(0, 100, 256, 28);
  g.fillStyle = '#f6c945';
  for (let x = 4; x < 256; x += 16) { g.beginPath(); g.moveTo(x, 114); g.lineTo(x + 6, 106); g.lineTo(x + 12, 114); g.lineTo(x + 6, 122); g.fill(); }
  g.fillRect(0, 100, 256, 3);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

export const LOOKS = {
  guard:  { skin: 0xb07848, cloth: 0xe8e0c8, border: 0x2b4c9b, top: 0x2f5a46, sash: 0x8a5a2a, hair: 'short', turban: 0x2b4c9b, mustache: '#1a0d08', weapon: 'staff', frown: true, belly: true },
  lal:    { skin: 0xc98d5f, cloth: 0xf2ead6, border: 0xb8141f, top: 0xb8141f, sash: 0xf6c945, hair: 'short', turban: 0xd0202a, mustache: '#1a0d08', tilak: true, weapon: 'sword', jewels: true },
  nil:    { skin: 0x5f7fc4, cloth: 0xf0c13c, border: 0x1d2f7a, top: null, sash: 0xd8452c, hair: 'wild', crown: 0xf6c945, tilak: true, weapon: 'gada', jewels: true, bulk: 1.14 },
  thakuma:{ skin: 0xc4946c, cloth: 0xf5f2ea, border: 0x3a3a3a, top: 0xf5f2ea, hair: 'bun', hairColor: 0xd9d6cf, sari: true, old: true },
  princess:{ skin: 0xe0a878, cloth: 0xc1121f, border: 0x7a0a12, top: 0x1f6f4a, hair: 'bun', sari: true, bindi: 8, crown: 0xf6c945, jewels: true, lips: '#b5102a' },
  queen:  { skin: 0x8d4f6a, cloth: 0x34103d, border: 0x8a0f1c, top: 0x6b0f22, hair: 'flow', sari: true, bindi: 12, crown: 0xffb21f, horns: true, monster: true, mouth: 'fangs', jewels: true, scale: 1.7 },
  mamdo:  { skin: 0x9fc9b0, cloth: 0x4c6f66, border: 0x223c38, top: null, hair: 'none', monster: true, frown: true, ghost: true, scale: 0.95 },
  petni:  { skin: 0xc7d3c2, cloth: 0xf1f4f2, border: 0xa3121d, top: 0xf1f4f2, hair: 'flow', sari: true, monster: true, mouth: 'fangs', ghost: true, bindi: 7, shankha: true },
  mecho:  { skin: 0x6fa08c, cloth: 0x8a6a3a, border: 0x4a3418, top: null, hair: 'wild', monster: true, mouth: 'fangs', weapon: 'fish', scale: 0.9, belly: true },
  khokkhos:{ skin: 0x8a9a3c, cloth: 0x6b2d17, border: 0x2e1208, top: null, hair: 'wild', hairColor: 0x3b1407, horns: true, monster: true, mouth: 'fangs', weapon: 'claw', scale: 0.82, bulk: 1.2, hunch: 0.45, ears: true },
  khokkhosBoss:{ skin: 0x6d7d24, cloth: 0x7a1010, border: 0x2e1208, top: null, sash: 0xf6c945, hair: 'wild', hairColor: 0x2a0b04, horns: true, crown: 0x9a7a2a, monster: true, mouth: 'fangs', weapon: 'gada', scale: 1.75, bulk: 1.3, hunch: 0.3, ears: true, belly: true },
  rakshas:{ skin: 0xa8442c, cloth: 0x23201c, border: 0x8a0f1c, top: null, sash: 0xd59b1f, hair: 'wild', horns: true, monster: true, mouth: 'fangs', mustache: '#120a0a', weapon: 'gada', scale: 1.4, bulk: 1.35, belly: true, ears: true },
  brahmo: { skin: 0xb8bcc8, cloth: 0xf7f4e8, border: 0xc9a227, top: null, hair: 'bun', hairColor: 0xf0eee6, mustache: '#f0eee6', tilak: true, paita: true, khorom: true, weapon: 'staff', scale: 1.9, frown: true },
};

export function makeCharacter(key) {
  const spec = LOOKS[key];
  const bulk = spec.bulk || 1;
  const root = new THREE.Group();
  const body = group(root);
  const skin = toon(spec.skin);
  const cloth = toon(0xffffff, { map: clothTexture(spec.cloth, spec.border, spec.sari ? 0 : 17), side: THREE.DoubleSide });
  const gold = toon(0xf6c945, { emissive: 0x3a2a00 });
  const hairMat = toon(spec.hairColor ?? 0x14100e);
  const topMat = spec.top != null ? toon(spec.top) : skin;

  const hips = group(body, 0, 0.9, 0);
  // legs
  const legs = [-1, 1].map((s) => {
    const hip = group(hips, s * 0.13 * bulk, 0, 0);
    part(hip, tube(0.11 * bulk, 0.085, 0.44), spec.sari ? skin : cloth);
    const knee = group(hip, 0, -0.43, 0);
    part(knee, tube(0.08, 0.055, 0.42), skin);
    part(knee, new THREE.BoxGeometry(0.14, 0.07, 0.27), spec.khorom ? toon(0x8a5a2a) : toon(0x6b2a14), 0, -0.43, 0.06);
    if (!spec.monster) part(knee, new THREE.TorusGeometry(0.066, 0.013, 6, 14).rotateX(Math.PI / 2), gold, 0, -0.36, 0, 0);
    return { hip, knee };
  });
  // lower garment
  if (spec.sari) part(hips, lathe([[0.36, -0.82], [0.29, -0.55], [0.24, -0.25], [0.22, 0], [0.17, 0.14]]), cloth);
  else {
    part(hips, lathe([[0.25 * bulk, -0.3], [0.27 * bulk, -0.14], [0.2 * bulk, 0.02], [0.17 * bulk, 0.12]]), cloth);
    const pleat = part(hips, new THREE.BoxGeometry(0.13, 0.5, 0.05), cloth, 0, -0.24, 0.23 * bulk);   // কোঁচা
    pleat.rotation.x = -0.12;
  }

  const spine = group(hips, 0, 0.06, 0);
  const chest = part(spine, lathe([[0.001, 0], [0.165, 0.02], [0.185, 0.22], [0.24, 0.42], [0.2, 0.55], [0.08, 0.6], [0.001, 0.61]]), topMat);
  chest.scale.set(1.1 * bulk, 1, 0.78 * bulk);
  if (spec.belly) part(spine, ball(0.2 * bulk), skin, 0, 0.15, 0.08);
  if (spec.sash != null) {
    const sash = part(spine, new THREE.TorusGeometry(0.19 * bulk, 0.04, 8, 20).rotateX(Math.PI / 2), toon(spec.sash), 0, 0.05, 0);
    sash.scale.z = 0.8;
    const drape = part(spine, new THREE.BoxGeometry(0.11, 0.68, 0.035), toon(spec.sash), 0.02, 0.32, 0.19 * bulk);
    drape.rotation.z = 0.62;
  }
  if (spec.sari) {   // আঁচল across the shoulder
    const anchal = part(spine, new THREE.BoxGeometry(0.17, 0.66, 0.04), cloth, 0, 0.3, 0.19);
    anchal.rotation.z = -0.55;
    part(spine, new THREE.BoxGeometry(0.2, 0.62, 0.04), cloth, -0.17, 0.2, -0.19);
  }
  if (spec.paita) {
    const thread = part(spine, new THREE.TorusGeometry(0.27, 0.012, 6, 32), toon(0xfff7d8), 0, 0.28, 0.02, 0);
    thread.rotation.set(0, 0, 0.75);
    thread.scale.set(0.75, 1.15, 1);
    thread.rotation.x = -0.25;
  }
  if (spec.jewels) {
    part(spine, new THREE.TorusGeometry(0.13, 0.018, 6, 20).rotateX(Math.PI / 2 - 0.45), gold, 0, 0.52, 0.07, 0);
    part(spine, ball(0.035, 8, 6), toon(0xc4121f, { emissive: 0x330000 }), 0, 0.42, 0.2 * bulk, 0);
  }

  // head
  const neck = group(spine, 0, 0.62, 0);
  const head = group(neck, 0, 0.17, 0);
  part(head, ball(0.21, 24, 18), toon(0xffffff, { map: faceTexture(spec) }));
  part(neck, tube(0.07, 0.075, 0.12), skin, 0, 0.08, 0, 0);
  for (const s of [-1, 1]) {
    const ear = part(head, ball(0.05, 8, 8), skin, s * 0.21, -0.01, 0);
    ear.scale.set(0.5, spec.ears ? 2.2 : 1, 1);
    if (spec.ears) ear.rotation.z = -s * 0.7;
    if (spec.jewels || spec.sari) part(head, ball(0.028, 8, 6), gold, s * 0.22, -0.07, 0.01, 0);
    if (spec.horns) { const h = part(head, new THREE.ConeGeometry(0.05, 0.24, 8), toon(0xf1e2bd), s * 0.12, 0.22, 0.02); h.rotation.z = -s * 0.45; }
  }
  const cap = () => part(head, new THREE.SphereGeometry(0.228, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), hairMat, 0, 0.005, -0.012);
  if (spec.hair !== 'none') { const c = cap(); c.rotation.x = -0.35; }
  if (spec.hair === 'short') part(head, ball(0.15), hairMat, 0, -0.03, -0.11);
  if (spec.hair === 'bun') part(head, ball(0.12), hairMat, 0, 0.02, -0.24);
  if (spec.hair === 'flow') { const h = part(head, lathe([[0.02, -0.7], [0.2, -0.45], [0.23, -0.1], [0.19, 0.08]], 14), hairMat, 0, 0, -0.08); h.scale.z = 0.55; }
  if (spec.hair === 'wild') {
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (0.45 + (i / 10) * 1.1);
      const tuft = part(head, new THREE.ConeGeometry(0.075, 0.26, 6), hairMat, Math.sin(a) * 0.19, 0.07 + (i % 2) * 0.09, Math.cos(a) * 0.19, 0);
      tuft.lookAt(tuft.position.clone().multiplyScalar(3));
      tuft.rotateX(Math.PI / 2);
    }
  }
  if (spec.turban != null) {
    const t = toon(spec.turban);
    part(head, new THREE.TorusGeometry(0.17, 0.07, 10, 24).rotateX(Math.PI / 2), t, 0, 0.14, -0.01);
    part(head, ball(0.16), t, 0, 0.19, -0.02).scale.set(1, 0.75, 1);
    part(head, ball(0.04, 8, 8), gold, 0, 0.19, 0.22, 0);
    const feather = part(head, new THREE.ConeGeometry(0.03, 0.2, 8), toon(0xffffff), 0, 0.33, 0.17);
    feather.rotation.x = 0.3;
  }
  if (spec.crown != null) {
    const c = toon(spec.crown, { emissive: 0x3a2400 });
    part(head, new THREE.CylinderGeometry(0.15, 0.17, 0.09, 16, 1, true), toon(spec.crown, { side: THREE.DoubleSide, emissive: 0x3a2400 }), 0, 0.21, -0.01);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      part(head, new THREE.ConeGeometry(0.035, i === 0 ? 0.19 : 0.11, 6), c, Math.sin(a) * 0.155, 0.3, Math.cos(a) * 0.155 - 0.01, 0.012);
    }
  }

  // arms
  const arms = [-1, 1].map((s) => {
    const shoulder = group(spine, s * 0.29 * bulk, 0.47, 0);
    part(shoulder, ball(0.095 * bulk), topMat);
    part(shoulder, tube(0.078 * bulk, 0.058, 0.33), topMat);
    const elbow = group(shoulder, 0, -0.32, 0);
    part(elbow, tube(0.06 * bulk, 0.045, 0.3), skin);
    const hand = group(elbow, 0, -0.34, 0);
    part(hand, ball(0.07), skin);
    if (spec.jewels) part(elbow, new THREE.TorusGeometry(0.057, 0.015, 6, 14).rotateX(Math.PI / 2), gold, 0, -0.24, 0, 0);
    if (spec.shankha) {
      part(elbow, new THREE.TorusGeometry(0.056, 0.017, 6, 14).rotateX(Math.PI / 2), toon(0xfffdf0), 0, -0.22, 0, 0);
      part(elbow, new THREE.TorusGeometry(0.055, 0.015, 6, 14).rotateX(Math.PI / 2), toon(0xd01520), 0, -0.26, 0, 0);
    }
    return { shoulder, elbow, hand };
  });

  const right = arms[0].hand;   // character's right side is -x when facing +z
  if (spec.weapon === 'sword') {
    const w = group(right);
    part(w, new THREE.BoxGeometry(0.05, 0.05, 0.2), toon(0x5a2a10), 0, 0, 0);
    part(w, new THREE.BoxGeometry(0.24, 0.06, 0.05), gold, 0, 0, 0.12);
    const blade = part(w, new THREE.BoxGeometry(0.11, 0.03, 0.86), toon(0xe4ecf4, { emissive: 0x22303a }), 0, 0, 0.58);
    blade.geometry.translate(0, 0, 0);
    part(w, new THREE.ConeGeometry(0.056, 0.2, 4).rotateX(Math.PI / 2), toon(0xe4ecf4), 0, 0, 1.1);
  } else if (spec.weapon === 'gada') {
    part(right, new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8).rotateX(Math.PI / 2), toon(0x6b3b16), 0, 0, 0.3);
    part(right, ball(0.19), spec.monster ? toon(0x4a3a30) : gold, 0, 0, 0.78);
  } else if (spec.weapon === 'staff') {
    part(right, new THREE.CylinderGeometry(0.035, 0.045, 1.9, 8), toon(0x6b4a20), 0, -0.1, 0.05);
    part(right, ball(0.09), toon(0xf6c945, { emissive: 0x553a00 }), 0, 0.9, 0.05);
  } else if (spec.weapon === 'fish') {
    const f = group(right, 0, 0, 0.22);
    part(f, ball(0.13), toon(0xb8c8d8)).scale.set(0.45, 0.8, 1.8);
    part(f, new THREE.ConeGeometry(0.11, 0.17, 4).rotateX(Math.PI / 2), toon(0x8aa0b8), 0, 0, -0.3);
  } else if (spec.weapon === 'claw') {
    for (const a of arms) for (const dx of [-0.04, 0, 0.04]) part(a.hand, new THREE.ConeGeometry(0.014, 0.17, 5).rotateX(Math.PI / 2), toon(0xf1e2bd), dx, -0.02, 0.11, 0);
  }

  if (spec.ghost) {   // ghosts trail off into a wisp instead of standing
    legs.forEach((l) => { l.hip.visible = false; });
    if (!spec.sari) part(hips, lathe([[0.02, -0.75], [0.1, -0.5], [0.24, -0.2], [0.18, 0.08]]), cloth);
  }
  root.scale.setScalar(spec.scale || 1);

  const rig = { root, body, hips, spine, neck, head, legs, arms, spec, phase: Math.random() * 7, height: 1.95 * (spec.scale || 1) };
  return rig;
}

const ease = (t) => t * t * (3 - 2 * t);
const lerp = THREE.MathUtils.lerp;

// s: { speed, attack (0..1 or -1), style, windup (0..1), roll (0..1 or -1), hurt, dead (seconds or -1), cast }
export function animate(rig, dt, s) {
  const { body, hips, spine, neck, legs, arms, spec } = rig;
  rig.phase += dt * (s.speed > 0.2 ? Math.min(s.speed, 7) * 1.9 : 2.2);
  const p = rig.phase;
  const run = Math.min((s.speed || 0) / 5.5, 1);
  const breathe = Math.sin(p) * 0.025;

  body.rotation.set(0, 0, 0);
  body.position.set(0, 0, 0);
  hips.position.y = 0.9 + (run > 0.05 ? Math.abs(Math.sin(p)) * 0.07 * run : breathe * 0.4);
  spine.rotation.set((spec.hunch || 0) + run * 0.22 + breathe * 0.5, 0, 0);
  neck.rotation.set(-(spec.hunch || 0) * 0.8, 0, 0);

  legs.forEach((l, i) => {
    const sw = Math.sin(p + i * Math.PI) * run;
    l.hip.rotation.set(-sw * 0.85, 0, 0);
    l.knee.rotation.x = run > 0.05 ? Math.max(0, Math.cos(p + i * Math.PI)) * 1.1 * run + 0.05 : 0.04;
  });
  arms.forEach((a, i) => {
    const out = i === 0 ? -1 : 1;
    const sw = Math.sin(p + (1 - i) * Math.PI) * run;
    a.shoulder.rotation.set(-sw * 0.7, 0, out * (0.13 + breathe));
    a.elbow.rotation.set(-0.3 - run * 0.5, 0, 0);
  });
  if (spec.weapon && spec.weapon !== 'staff' && spec.weapon !== 'claw') {
    arms[0].shoulder.rotation.x = -0.35 - Math.sin(p + Math.PI) * run * 0.3;
    arms[0].elbow.rotation.x = -0.7;
  }
  if (spec.ghost) {
    body.position.y = 0.28 + Math.sin(p * 1.3) * 0.12;
    arms.forEach((a) => { a.shoulder.rotation.x = -1.25 + Math.sin(p * 1.7) * 0.15; a.elbow.rotation.x = -0.15; });
  }

  const R = arms[0], L = arms[1];
  if (s.windup > 0) {          // enemy telegraph: rear back
    const w = ease(Math.min(s.windup, 1));
    spine.rotation.x -= 0.35 * w;
    R.shoulder.rotation.x = lerp(R.shoulder.rotation.x, -2.9, w);
    L.shoulder.rotation.x = lerp(L.shoulder.rotation.x, -2.2, w);
  }
  if (s.attack >= 0) {
    const t = ease(Math.min(s.attack * 1.5, 1));
    if (s.style === 1) {       // cross slash
      spine.rotation.y = lerp(-0.9, 0.9, t);
      R.shoulder.rotation.set(-1.5, 0, lerp(-1.1, 0.7, t));
      R.elbow.rotation.x = -0.15;
    } else if (s.style === 3) { // spinning special
      body.rotation.y = s.attack * Math.PI * 4;
      R.shoulder.rotation.set(-1.55, 0, -0.9);
      L.shoulder.rotation.set(-1.55, 0, 0.9);
      R.elbow.rotation.x = L.elbow.rotation.x = 0;
    } else {                   // overhead chop (style 2 is the heavy finisher, both hands)
      R.shoulder.rotation.x = lerp(-2.9, -0.35, t);
      R.elbow.rotation.x = lerp(-0.9, -0.15, t);
      spine.rotation.x += lerp(-0.25, s.style === 2 ? 0.55 : 0.3, t);
      if (s.style === 2) L.shoulder.rotation.x = lerp(-2.6, -0.5, t);
    }
  }
  if (s.cast >= 0) {
    R.shoulder.rotation.set(-2.6, 0, -0.5);
    L.shoulder.rotation.set(-2.6, 0, 0.5);
    spine.rotation.x = -0.25;
  }
  if (s.roll >= 0) {
    const a = s.roll * Math.PI * 2;
    body.rotation.x = a;
    body.position.y = 0.7 - Math.cos(a) * 0.7 + Math.sin(a) * 0;
    body.position.z = -Math.sin(a) * 0.7;
    legs.forEach((l) => { l.hip.rotation.x = -1.5; l.knee.rotation.x = 1.9; });
  }
  if (s.hurt > 0) { spine.rotation.x -= 0.4 * s.hurt; neck.rotation.x -= 0.3 * s.hurt; }
  if (s.dead >= 0) {
    const t = ease(Math.min(s.dead / 0.6, 1));
    body.rotation.x = -t * Math.PI / 2;
    body.position.y = t * 0.2 - Math.max(0, s.dead - 1.2) * 0.5;
  }
}

// ব্যাঙ্গমা-ব্যাঙ্গমী
export function makeBird(color) {
  const g = new THREE.Group();
  part(g, ball(0.34), toon(color)).scale.set(0.8, 0.85, 1.25);
  const head = group(g, 0, 0.32, 0.34);
  part(head, ball(0.2), toon(color));
  part(head, new THREE.ConeGeometry(0.075, 0.26, 8).rotateX(Math.PI / 2), toon(0xf2a01d), 0, -0.02, 0.27);
  for (const s of [-1, 1]) {
    part(head, ball(0.055, 8, 8), toon(0xffffff), s * 0.11, 0.05, 0.14, 0);
    part(head, ball(0.028, 6, 6), toon(0x101010), s * 0.125, 0.05, 0.19, 0);
    part(g, ball(0.25), toon(0xf6c945), s * 0.3, 0.02, -0.08).scale.set(0.2, 0.55, 1.1);
  }
  for (const [x, c] of [[-0.09, 0xc4121f], [0, 0xf6c945], [0.09, 0x1f6f4a]]) {
    const t = part(g, new THREE.ConeGeometry(0.06, 0.62, 6), toon(c), x, -0.08, -0.62);
    t.rotation.x = -Math.PI / 2 - 0.35;
  }
  return g;
}

// প্রাণভোমরা
export function makeBhomra() {
  const g = new THREE.Group();
  part(g, ball(0.3), toon(0x15101c, { emissive: 0x30002a })).scale.set(1, 0.9, 1.35);
  part(g, ball(0.17), toon(0x221830), 0, 0.03, 0.42);
  part(g, new THREE.TorusGeometry(0.27, 0.05, 8, 18), toon(0xf6c945, { emissive: 0x664400 }), 0, 0, -0.08, 0);
  for (const s of [-1, 1]) {
    part(g, ball(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2030 }), s * 0.1, 0.08, 0.54, 0);
    const wing = part(g, ball(0.34, 10, 8), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.45, depthWrite: false }), s * 0.34, 0.24, -0.05, 0);
    wing.scale.set(1.1, 0.08, 0.6);
    g.userData[s < 0 ? 'wingL' : 'wingR'] = wing;
  }
  return g;
}

// portraits for the dialogue box are rendered from the same 3D models
export function renderPortraits(keys) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(256, 256);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff2dd, 0x503040, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(1.5, 2, 3);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  const out = {};
  for (const key of keys) {
    let obj, y, dist;
    if (key === 'byangoma' || key === 'byangomi') {
      obj = makeBird(key === 'byangoma' ? 0x2f7fb0 : 0xb04a86);
      obj.rotation.y = 0.55; y = 0.16; dist = 4;
    } else {
      const rig = makeCharacter(key);
      animate(rig, 0.01, { speed: 0, attack: -1, roll: -1, dead: -1, cast: -1 });
      obj = rig.root; obj.rotation.y = 0.28;
      const k = rig.spec.scale || 1;
      y = (rig.spec.ghost ? 1.96 : 1.7) * k; dist = 2.7 * k;
    }
    scene.add(obj);
    cam.position.set(0, y + dist * 0.03, dist);
    cam.lookAt(0, y, 0);
    renderer.render(scene, cam);
    out[key] = renderer.domElement.toDataURL('image/png');
    scene.remove(obj);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
