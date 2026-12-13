// Oporup, the Old Maya, the pirates and the stone soldiers of Patalpuri, built from the same parts
// as the figures in cast.js.
import * as THREE from 'three';
import { clay, canvasTex, envTex, std, metal, painted, add, node, strand, strands, lathe, beads, frontZ, mix, sat, copy, talwar } from './heroes.js';
import {
  gold, ruby, pearl, hairMat, skinPaint, brocade, clothMat, torsoTex, skirt, drape, torsoForms, arms, legs,
  face, hair, scalp, beard, nose, rig, frame, chestLine, jewel, belt,
} from './cast.js';
import { fbm, noise3, rand, reseed } from './nature.js';

// a wound cloth turban with a knot and a loose tail
export function turban(head, key, color, { jewelled = false } = {}) {
  const tex = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    reseed(23);
    for (let i = 0; i < 90; i++) { g.strokeStyle = rand() < 0.5 ? 'rgba(0,0,0,.3)' : 'rgba(255,255,255,.14)'; g.lineWidth = rand(1, 3); const y = rand(-10, h); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + rand(-8, 8)); g.stroke(); }
  });
  const cloth = std(key + 'turban', { map: tex, roughness: 0.85 }, 1);
  const wraps = [];
  for (let i = 0; i < 6; i++) {                                // coils crossing one another
    const y = 0.092 + i * 0.021, r = 0.154 - i * i * 0.0028, tip = (i % 2 ? 1 : -1) * 0.022;
    wraps.push(strand(Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return [Math.sin(a) * r, y + Math.sin(a) * tip + Math.cos(a) * 0.012, Math.cos(a) * r * 1.06 - 0.018]; }), 0.026, 0.026, { seg: 40, radial: 8 }));
  }
  strands(head, wraps, cloth);
  add(head, new THREE.SphereGeometry(0.12, 20, 14), cloth, 0, 0.175, -0.022).scale.set(1, 0.72, 1.05);
  strands(head, [strand([[-0.1, 0.13, -0.13], [-0.14, 0.02, -0.16], [-0.13, -0.11, -0.15], [-0.15, -0.2, -0.13]], 0.035, 0.012, { seg: 24, radial: 8 })], cloth);
  if (jewelled) jewel(head, 0.02, 0, 0.13, 0.15);
}

// ================================================================== অপরূপ
function buildOporup(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const skin = skinPaint([0.80, 0.57, 0.40], [0.66, 0.43, 0.29]);
  const green = brocade('oporup', { top: '#1f8a56', bottom: '#0e5030', motif: '#d9b450', centre: '#fff0c0', placket: true, step: 74 });
  const cream = (x, y, z) => mix([0.93, 0.89, 0.78], [0.7, 0.64, 0.52], sat(Math.sin(Math.atan2(x, z) * 10 + y * 22) * 0.5));
  const l = legs(hips, 'o', { x: 0.092, thick: 0.95, thigh: cream, shin: cream, shoe: 'nagra', shoeColor: [0.42, 0.22, 0.08] });
  skirt(hips, [[0.232, -0.46], [0.205, -0.28], [0.165, -0.08], [0.128, 0.085]], clothMat('o-kurta', green), { folds: 12, depth: 0.06 });

  const forms = torsoForms(0.96, 0.95);
  add(spine, clay('o-torso', forms, { cell: 0.012 }), clothMat('o-torso', torsoTex(green, 'oporup')));
  belt(spine, 0.13, 0.04, std('o-sash', { color: 0xe8b830, roughness: 0.55, envMap: envTex(), envMapIntensity: 0.3 }), 0.72);
  beads(spine, chestLine(forms, 0.085, 0.565, 0.16), 0.0075, 40, std('o-bead', { color: 0x7a3c14, roughness: 0.45 }));
  // the lotus satchel on a strap
  const leather = std('o-strap', { color: 0x6b3d1c, roughness: 0.7 });
  strands(spine, [strand([[-0.15, 0.55, 0.06], [-0.05, 0.42, 0.14], [0.08, 0.22, 0.14], [0.19, 0.0, 0.07]], 0.013, 0.013, { seg: 30 })], leather);
  const lotus = canvasTex(256, 256, (g) => {
    g.fillStyle = '#8a5528'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#d9a648'; g.lineWidth = 10; g.strokeRect(12, 12, 232, 232);
    for (const [n, len, wide, col] of [[9, 92, 24, '#d8567c'], [7, 66, 20, '#f08aa6'], [5, 40, 15, '#ffc4d4']]) for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.36; g.fillStyle = col; g.beginPath(); g.ellipse(128 + Math.cos(a) * len / 2, 186 + Math.sin(a) * len / 2, len / 2, wide / 2, a, 0, 7); g.fill(); }
    g.fillStyle = '#2f7a46'; g.beginPath(); g.ellipse(128, 196, 72, 17, 0, 0, 7); g.fill();
  });
  const bag = node(hips, 0.235, -0.1, 0.05);
  bag.rotation.y = 0.5;
  add(bag, new THREE.BoxGeometry(0.07, 0.17, 0.17), std('o-bag', { color: 0x6b3d1c, roughness: 0.75 }));
  add(bag, new THREE.PlaneGeometry(0.15, 0.15), std('o-lotus', { map: lotus, roughness: 0.6 }), 0.037, 0, 0).rotation.y = Math.PI / 2;
  add(bag, new THREE.PlaneGeometry(0.15, 0.15), std('o-lotus', {}), 0, 0, 0.087);

  const lids = face(head, 'oporup', {
    skin: [0.80, 0.57, 0.40], shade: [0.64, 0.41, 0.28], lips: [0.6, 0.3, 0.27], brow: 0.015, smile: 0.004, rest: -0.38,
    nose: nose(-0.033, 0.164, 0.014), iris: '#f4ece2|#321a0a|#7a461c', lid: 0xb87f58, browColor: 0x150e0c, browCount: 4, scalp: [0.09, 0.06, 0.05],
  });
  const black = hairMat('o-hair', 0x171010);
  scalp(head, 'oporup', [0.08, 0.05, 0.04]);
  hair(head, black, { n: 140, from: 1.2, len: [0.06, 0.12], wave: 0.025, seed: 131 });
  reseed(132);
  const swept = [];                                            // a side-swept forelock
  for (let i = 0; i < 40; i++) { const o = rand(0, 0.03); swept.push(strand([[0.07 - o, 0.172, 0.08 + o], [-0.02 - o, 0.19 + rand(-0.008, 0.012), 0.1 + o * 0.4], [-0.1 - o, 0.135, 0.078], [-0.142, 0.04 - o, 0.028]], 0.009, 0.001, { radial: 5 })); }
  strands(head, swept, black);

  const a = arms(spine, 'o', { x: 0.224, thick: 0.95, skin, sleeve: (x, y) => (y < -0.27 ? [0.85, 0.68, 0.26] : [0.08, 0.38, 0.23]) });
  for (const arm of a) add(arm.elbow, new THREE.TorusGeometry(0.03, 0.006, 6, 24).rotateX(Math.PI / 2), gold(), 0, -0.27, 0);
  return rig(spec, root, body, hips, spine, neck, head, l, a, lids);
}

// ================================================================== মায়া বুড়ি
function buildOldMaya(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const skin = skinPaint([0.76, 0.55, 0.42], [0.56, 0.38, 0.30]);
  const sari = brocade('oldsari', { top: '#e6def4', bottom: '#c3b4dc', motif: '#8a6cb4', centre: '#6b3f9a', step: 80 });
  const l = legs(hips, 'g', { x: 0.085, thick: 0.78, thigh: () => [0.8, 0.76, 0.88], shin: skin, shoe: 'bare', shoeColor: [0.66, 0.46, 0.36] });
  skirt(hips, [[0.31, -0.84], [0.255, -0.58], [0.2, -0.3], [0.168, -0.07], [0.125, 0.085]], clothMat('g-skirt', sari, { roughness: 0.75 }), { folds: 13, depth: 0.08 });

  const forms = torsoForms(0.9, 0.92, { female: true, hump: 0.11 });
  add(spine, clay('g-torso', forms, { cell: 0.012 }), clothMat('g-torso', torsoTex(sari, 'oldmaya'), { roughness: 0.75 }));
  const wrap = new THREE.PlaneGeometry(1, 1, 44, 14);
  { const p = wrap.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) + 0.5, v = p.getY(i), x = -0.1 + t * 0.23 - v * 0.09, y = 0.05 + t * 0.49 + v * 0.15; p.setXYZ(i, x, y, frontZ(forms, x, y) + 0.008 + Math.sin(v * 24) * 0.007); } wrap.computeVertexNormals(); }
  const sariCloth = clothMat('g-anchal', sari, { roughness: 0.75 });
  add(spine, wrap, sariCloth);
  const anchalTrail = drape(spine, 'oldmaya', sari, { top: 0.17, bottom: 0.32, len: 0.9, x: 0.13, y: 0.53, z: 0.0, wrap: 0.05 });
  beads(spine, chestLine(forms, 0.09, 0.555, 0.22), 0.0105, 34, std('g-rudraksha', { color: 0x4a2412, roughness: 0.65 }));

  const lids = face(head, 'oldmaya', {
    female: true, skin: [0.76, 0.55, 0.42], shade: [0.55, 0.37, 0.29], lips: [0.56, 0.3, 0.3], wrinkles: 0.95, bump: 0.8, brow: 0.015, smile: 0.001, rest: -0.2,
    nose: nose(-0.038, 0.168, 0.016), extra: [...[-1, 1].map((s) => ({ t: 0, c: [s * 0.07, -0.056, 0.134], r: [0.022, 0.024, 0.016], k: 0.03, cut: true }))],
    iris: '#e8ddd2|#4a3a34|#8a7a70', lid: 0xa9755a, browColor: 0xd8d4cc, browCount: 3, browR: 0.0032, tilt: 0.008, scalp: [0.7, 0.68, 0.66],
  });
  const white = hairMat('g-hair', 0xe4e0d8);
  scalp(head, 'oldmaya', [0.74, 0.72, 0.69]);
  add(head, new THREE.SphereGeometry(0.095, 20, 16), white, 0, -0.01, -0.19).scale.set(1.1, 0.95, 0.9);
  reseed(141);
  const combed = [];                                           // combed back into the knot
  for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, u = i / 90; combed.push(strand([[s * 0.004, 0.19 - u * 0.02, 0.06 - u * 0.06], [s * 0.09, 0.15 - u * 0.05, 0.085 - u * 0.1], [s * 0.142, 0.05 - u * 0.06, -0.01 - u * 0.06], [s * 0.07, -0.02 + rand(-0.03, 0.03), -0.2]], 0.007, 0.002, { radial: 4 })); }
  strands(head, combed, white);
  strands(head, [strand([[0, 0.055, 0.144], [0, 0.085, 0.138], [0, 0.105, 0.126]], 0.006, 0.001)], std('g-sandal', { color: 0xf0d8a0, roughness: 0.8 }));
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.01, 10, 8), gold(), s * 0.128, -0.04, -0.006);

  const a = arms(spine, 'g', { x: 0.19, thick: 0.72, skin, sleeve: (x, y) => (y > -0.17 ? [0.78, 0.72, 0.9] : [0.76, 0.55, 0.42]) });
  for (const arm of a) add(arm.elbow, new THREE.TorusGeometry(0.029, 0.005, 6, 24).rotateX(Math.PI / 2), std('ivory', {}), 0, -0.27, 0);
  const wood = std('g-wood', { color: 0x5a3a1c, roughness: 0.85 });
  strands(a[0].hand, [strand([[0.005, -0.82, 0.07], [-0.01, -0.45, 0.05], [0.012, -0.05, 0.036], [0, 0.22, 0.042], [0, 0.34, 0.07], [0, 0.35, 0.14], [0, 0.28, 0.17]], 0.018, 0.022, { seg: 44, radial: 9, ridge: 0.08 })], wood);
  return rig(spec, root, body, hips, spine, neck, head, l, a, lids, null, anchalTrail);
}

// ================================================================== জলদস্যু
function buildPirate(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const skin = skinPaint([0.68, 0.46, 0.30], [0.48, 0.30, 0.20]);
  const trousers = (x, y, z) => mix([0.16, 0.2, 0.3], [0.08, 0.1, 0.16], sat(Math.sin(Math.atan2(x, z) * 8 + y * 20)));
  const l = legs(hips, 'r', { x: 0.11, thick: 1.08, thigh: trousers, shin: trousers, shoe: 'boot', shoeColor: [0.16, 0.09, 0.05] });
  add(hips, clay('r-seat', [{ t: 0, c: [0, -0.04, 0], r: [0.165, 0.11, 0.12], k: 0.03 }], { cell: 0.016, paint: trousers }), painted());
  const red = std('r-sash', { color: 0xa81420, roughness: 0.7 });
  const forms = torsoForms(1.08, 1.05);
  // a striped shirt, stained by the sea, under an open leather vest
  const stripes = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d8ceb4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8c2a24'; for (let y = 0; y < h; y += 34) g.fillRect(0, y, w, 13);
    reseed(27); for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(60,40,20,.14)'; g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(3, 20), 0, 7); g.fill(); }
  });
  stripes.repeat.set(1, 2);
  add(spine, clay('r-torso', forms, { cell: 0.013, rough: 0.003 }), std('r-shirt', { map: stripes, roughness: 0.85 }));
  const vest = lathe([[0.158, 0.06], [0.162, 0.2], [0.214, 0.38], [0.232, 0.47], [0.17, 0.55]], 60);
  { const p = vest.attributes.position, idx = vest.index.array, keep = [];
    for (let i = 0; i < idx.length; i += 3) { const a0 = Math.atan2(p.getX(idx[i]), p.getZ(idx[i])), a1 = Math.atan2(p.getX(idx[i + 1]), p.getZ(idx[i + 1])), a2 = Math.atan2(p.getX(idx[i + 2]), p.getZ(idx[i + 2])); if (Math.min(Math.abs(a0), Math.abs(a1), Math.abs(a2)) > 0.55) keep.push(idx[i], idx[i + 1], idx[i + 2]); }
    vest.setIndex(keep); vest.computeVertexNormals(); }
  add(spine, vest, std('r-vest', { color: 0x3a2112, roughness: 0.65, side: THREE.DoubleSide, envMap: envTex(), envMapIntensity: 0.25 })).scale.z = 0.72;
  belt(spine, 0.158, 0.04, red, 0.8);
  add(spine, new THREE.TorusGeometry(0.036, 0.008, 6, 4).rotateZ(Math.PI / 4), metal('brass', 0xd0a040, 0.34), 0, 0.05, 0.135);
  strands(hips, [strand([[-0.1, 0.07, 0.11], [-0.13, -0.08, 0.15], [-0.14, -0.22, 0.14]], 0.032, 0.012, { seg: 16, radial: 8 })], red);

  const lids = face(head, 'jolo', {
    skin: [0.68, 0.46, 0.30], shade: [0.46, 0.29, 0.19], lips: [0.46, 0.24, 0.21], wrinkles: 0.35, bump: 0.9, brow: 0.022, scar: true, smile: -0.003, rest: -0.3,
    nose: nose(-0.035, 0.17, 0.018), iris: '#e8d8c4|#1c0e06|#4a2c14', lid: 0x946040, browColor: 0x140c0a, browCount: 5, browR: 0.0046, tilt: 0.016, scalp: [0.1, 0.07, 0.06],
  });
  const black = hairMat('r-hair', 0x140e0c);
  scalp(head, 'jolo', [0.09, 0.06, 0.05]);
  hair(head, black, { n: 90, from: 1.45, len: [0.1, 0.18], wave: 0.03, seed: 151 });
  beard(head, black, { n: 90, len: [0.015, 0.05], width: 0.09, seed: 152 });
  turban(head, 'jolo', '#a81420');
  add(head, new THREE.TorusGeometry(0.024, 0.0048, 8, 22), gold(), -0.142, -0.058, -0.006).rotation.y = Math.PI / 2;

  const a = arms(spine, 'r', { x: 0.262, thick: 1.12, skin, sleeve: (x, y) => (y > -0.2 ? (Math.sin(y * 185) > 0.3 ? [0.55, 0.16, 0.14] : [0.84, 0.8, 0.7]) : [0.68, 0.46, 0.30]) });
  for (const arm of a) add(arm.elbow, lathe([[0.032, -0.27], [0.036, -0.2]], 24), std('r-wrist', { color: 0x2a160a, roughness: 0.7, side: THREE.DoubleSide }));
  talwar(a[0].hand);
  return rig(spec, root, body, hips, spine, neck, head, l, a, lids);
}

// ================================================================== পাতালের যোদ্ধা
// cracked grey stone with moss in the hollows
const stone = (x, y, z) => {
  const n = fbm(x * 13, y * 13, z * 13, 4), crack = Math.abs(noise3(x * 17 + 3, y * 17, z * 17));
  let c = mix([0.55, 0.52, 0.5], [0.34, 0.32, 0.36], sat(n * 1.6 + 0.3));
  c = mix(c, [0.3, 0.38, 0.24], sat(-n * 2.2 - 0.25));
  return crack < 0.05 ? c.map((v) => v * 0.42) : c;
};

function buildWarrior(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const rock = std('s-stone', { vertexColors: true, roughness: 0.92 }, 1.4);
  const bronze = metal('oldbronze', 0x8a6a34, 0.5), iron = std('s-iron', { color: 0x4a4650, metalness: 0.7, roughness: 0.55, envMap: envTex(), envMapIntensity: 0.7 });
  const leather = std('s-leather', { color: 0x3a1c14, roughness: 0.75 });
  const l = legs(hips, 's', { x: 0.115, thick: 1.12, thigh: stone, shin: stone, shoe: 'boot', shoeColor: [0.2, 0.17, 0.16] });
  for (const leg of l) add(leg.knee, lathe([[0.042, -0.34], [0.05, -0.28], [0.072, -0.1], [0.07, -0.02]], 28), bronze);
  // a skirt of leather strips studded with bronze
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, strip = node(hips, Math.sin(a) * 0.172, -0.13, Math.cos(a) * 0.132);
    strip.rotation.set(0, a, 0);
    add(strip, new THREE.BoxGeometry(0.062, 0.27, 0.014), leather).rotation.x = -0.16;
    add(strip, new THREE.SphereGeometry(0.014, 8, 6), bronze, 0, -0.09, 0.028);
  }
  const forms = torsoForms(1.18, 1.14);
  add(spine, clay('s-torso', forms, { cell: 0.013, rough: 0.006, roughScale: 24, paint: stone }), rock);
  // bronze breastplate
  const plate = lathe([[0.152, 0.1], [0.166, 0.2], [0.226, 0.38], [0.232, 0.46], [0.18, 0.54], [0.1, 0.57]], 56);
  add(spine, plate, std('s-plate', { color: 0x76582a, metalness: 0.85, roughness: 0.52, envMap: envTex(), envMapIntensity: 0.9, side: THREE.DoubleSide }, 0.7)).scale.z = 0.74;
  for (const [y, r] of [[0.105, 0.154], [0.54, 0.182]]) add(spine, new THREE.TorusGeometry(r, 0.012, 8, 56).rotateX(Math.PI / 2), iron, 0, y, 0).scale.z = 0.74;
  add(spine, new THREE.SphereGeometry(0.05, 18, 12), bronze, 0, 0.38, 0.162).scale.z = 0.5;
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; add(spine, new THREE.ConeGeometry(0.012, 0.05, 6), bronze, Math.cos(a) * 0.068, 0.38 + Math.sin(a) * 0.068, 0.168).rotation.z = a - Math.PI / 2; }
  belt(spine, 0.166, 0.04, leather, 0.82);

  face(head, 'yoddha', {
    skin: [0.52, 0.49, 0.48], shade: [0.3, 0.28, 0.3], lips: [0.32, 0.29, 0.31], wrinkles: 0.7, bump: 2.2, brow: 0.026, smile: -0.006,
    nose: nose(-0.035, 0.17, 0.019), iris: '#ff7a30|#c01804|#ffb040|1', glow: 1.3, eyeR: 0.02, browColor: 0x2c2830, browCount: 3, browR: 0.005, tilt: 0.022, scalp: [0.28, 0.26, 0.28],
  });
  const moss = hairMat('s-beard', 0x3c4034);
  beard(head, moss, { n: 70, len: [0.04, 0.1], width: 0.092, seed: 161 });
  // helmet with nose guard and crest
  add(head, new THREE.SphereGeometry(0.162, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.46), iron, 0, 0.045, -0.014).scale.set(1, 1.1, 1.06);
  add(head, new THREE.TorusGeometry(0.162, 0.013, 8, 48).rotateX(Math.PI / 2), bronze, 0, 0.068, -0.014).scale.z = 1.06;
  add(head, new THREE.BoxGeometry(0.018, 0.085, 0.012), bronze, 0, 0.035, 0.17).rotation.x = -0.22;
  add(head, new THREE.ConeGeometry(0.026, 0.15, 10), bronze, 0, 0.27, -0.014);
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.07, 16, 12), iron, s * 0.137, -0.02, -0.02).scale.set(0.24, 1.15, 0.85);

  const a = arms(spine, 's', { x: 0.285, thick: 1.22, skin: stone, sleeve: stone });
  for (const [i, arm] of a.entries()) {
    const s = i ? 1 : -1, pad = node(arm.shoulder, s * 0.008, 0.015, 0);
    pad.rotation.z = -s * 0.45;
    add(pad, new THREE.SphereGeometry(0.116, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), iron).scale.y = 0.75;
    add(pad, new THREE.ConeGeometry(0.02, 0.09, 8), bronze, 0, 0.12, 0);
    add(arm.elbow, lathe([[0.038, -0.29], [0.052, -0.19], [0.056, -0.15]], 24), bronze);
  }
  talwar(a[0].hand);
  // round shield on the other arm
  const shield = node(a[1].hand, 0.02, 0.02, 0.09);
  add(shield, new THREE.SphereGeometry(0.36, 40, 10, 0, Math.PI * 2, 0, 0.82).rotateX(Math.PI / 2), std('s-shield', { color: 0x54402c, metalness: 0.55, roughness: 0.6, envMap: envTex(), side: THREE.DoubleSide }), 0, 0, -0.29);
  add(shield, new THREE.TorusGeometry(0.263, 0.018, 8, 48), bronze, 0, 0, -0.045);
  add(shield, new THREE.SphereGeometry(0.06, 18, 12), bronze, 0, 0, 0.07).scale.z = 0.6;
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; add(shield, new THREE.SphereGeometry(0.018, 10, 8), bronze, Math.cos(t) * 0.18, Math.sin(t) * 0.18, 0.026); }
  return rig(spec, root, body, hips, spine, neck, head, l, a, []);
}

export const makeOporup = (spec) => copy('oporup', buildOporup, spec);
export const makeOldMaya = (spec) => copy('oldmaya', buildOldMaya, spec);
export const makePirate = (spec) => copy('pirate', buildPirate, spec);
export const makeWarrior = (spec) => copy('warrior', buildWarrior, spec);
