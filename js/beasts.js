// The khokkhos, the forest archer, the fairy of Mayapuri, the giant bee and the crocodile.
// The first three share the human joints; the bee and crocodile keep the joints animateCreature() moves.
import * as THREE from 'three';
import { cached, clay, canvasTex, envTex, std, metal, skinMat, painted, add, node, strand, strands, lathe, beads, frontZ, eye, mix, sat, near, copy } from './heroes.js';
import { gold, pearl, hairMat, skinPaint, brocade, clothMat, torsoTex, skirt, torsoForms, arms, legs, face, hair, scalp, beard, nose, rig, frame, chestLine, jewel, belt } from './cast.js';
import { turban } from './folk.js';
import { ell, cap, both } from './sculpt.js';
import { fbm, noise3, rand, reseed } from './nature.js';

const ivory = () => std('ivory', { color: 0xe8d8ae, roughness: 0.34, envMap: envTex(), envMapIntensity: 0.35 });
const claw = (a, b, c, r) => strand([a, b, c], r, 0.0008, { seg: 8, radial: 5 });

// ================================================================== খোক্ষস
const goblin = (x, y, z) => {
  const n = fbm(x * 14, y * 14, z * 14, 4), wart = noise3(x * 42, y * 42, z * 42);
  let c = mix([0.46, 0.56, 0.2], [0.22, 0.3, 0.11], sat(n * 1.7 + 0.35));
  c = mix(c, [0.55, 0.42, 0.2], sat(-n * 2 - 0.15) * 0.7);
  return c.map((v) => sat(v * (1 + wart * 0.3)));
};

function buildKhokkhos(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const skin = skinMat('kk-skin', 1.3, 0.55), nail = std('kk-nail', { color: 0x241808, roughness: 0.3, envMap: envTex() });
  const l = [-1, 1].map((s) => {
    const hip = node(hips, s * 0.15, 0, 0);
    add(hip, clay('kk-th', [cap([0, 0, 0], [0, -0.42, 0], 0.085, 0.048, 0.05), ell([0, -0.15, 0.015], [0.07, 0.15, 0.07], 0.04)], { cell: 0.015, paint: goblin, rough: 0.006, roughScale: 25 }), skin);
    const knee = node(hip, 0, -0.43, 0);
    add(knee, clay('kk-sh', [ell([0, 0, 0.015], [0.055, 0.055, 0.052]), cap([0, 0, 0], [0, -0.41, 0], 0.045, 0.028, 0.04), ell([0, -0.12, -0.025], [0.052, 0.1, 0.052], 0.03)], { cell: 0.011, paint: goblin }), skin);
    const foot = node(knee, 0, -0.43, 0.04);
    const toes = [cap([0, 0.012, -0.05], [0, -0.008, 0.05], 0.046, 0.042, 0.03)];
    for (let i = -1; i <= 1; i++) toes.push(cap([i * 0.022, -0.012, 0.05], [i * 0.055, -0.02, 0.15], 0.022, 0.015, 0.012));
    add(foot, clay('kk-ft', toes, { cell: 0.009, paint: goblin }), skin);
    strands(foot, [-1, 0, 1].map((i) => claw([i * 0.055, -0.016, 0.15], [i * 0.063, -0.008, 0.19], [i * 0.068, -0.038, 0.205], 0.012)), nail);
    return { hip, knee };
  });
  const hide = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#5a2c16'; g.fillRect(0, 0, w, h);
    reseed(41);
    for (let i = 0; i < 700; i++) { g.strokeStyle = rand() < 0.5 ? 'rgba(150,90,45,.45)' : 'rgba(20,8,2,.5)'; const x = rand(0, w), y = rand(0, h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-3, 3), y + rand(4, 12)); g.stroke(); }
  });
  skirt(hips, [[0.24, -0.34], [0.22, -0.2], [0.19, -0.04], [0.165, 0.07]], std('kk-hide', { map: hide, roughness: 0.95, side: THREE.DoubleSide }), { folds: 11, depth: 0.14, ragged: 0.075 });

  const forms = [
    ell([0, 0.36, -0.01], [0.19, 0.14, 0.12], 0.08), ell([0, 0.16, 0.04], [0.165, 0.15, 0.14], 0.09), ell([0, 0.03, 0], [0.15, 0.085, 0.1], 0.08),
    ...both(ell([0.085, 0.4, 0.06], [0.085, 0.06, 0.055], 0.04)), cap([-0.23, 0.47, -0.02], [0.23, 0.47, -0.02], 0.072, 0.072, 0.09),
    ...both(cap([0.04, 0.58, -0.04], [0.22, 0.5, -0.03], 0.045, 0.05, 0.07)), ell([0, 0.45, -0.1], [0.15, 0.13, 0.11], 0.08), cap([0, 0.5, 0], [0, 0.62, 0.03], 0.075, 0.062, 0.05),
    ...[0.12, 0.2, 0.28, 0.36].map((y) => ell([0, y, -0.14], [0.025, 0.025, 0.03], 0.03)), ell([0, 0.13, 0.19], [0.013, 0.015, 0.018], 0.01, true),
  ];
  add(spine, clay('kk-torso', forms, { cell: 0.014, rough: 0.008, roughScale: 22, paint: (x, y, z) => mix(goblin(x, y, z), [0.62, 0.6, 0.3], sat(z * 7 - 0.3) * sat(1 - Math.hypot(x / 0.14, (y - 0.17) / 0.17)) * 0.8) }), skin);
  const teethLine = chestLine(forms, 0.12, 0.57, 0.14);
  beads(spine, teethLine, 0.008, 36, std('kk-cord', { color: 0x2a1608, roughness: 0.9 }));
  strands(spine, [1, 2, 3, 4, 5, 6, 7].map((i) => { const [x, y, z] = teethLine[i]; return claw([x, y - 0.006, z + 0.006], [x, y - 0.04, z + 0.022], [x * 0.95, y - 0.072, z + 0.012], 0.011); }), ivory());

  const mouth = [0, -0.085, 0.165];
  const h = [
    ell([0, 0.03, -0.02], [0.158, 0.148, 0.152]),
    ...both(cap([0.008, 0.066, 0.13], [0.12, 0.092, 0.07], 0.034, 0.022, 0.03)),
    ...both(ell([0.095, -0.035, 0.08], [0.052, 0.042, 0.052], 0.035)),
    ell([0, -0.13, 0.07], [0.1, 0.05, 0.095], 0.05), ell([0, -0.155, 0.125], [0.032, 0.03, 0.036], 0.025),
    ...both(ell([0.058, 0.026, 0.156], [0.043, 0.034, 0.042], 0.012, true)),
    cap([0, 0.035, 0.14], [0, -0.03, 0.215], 0.014, 0.024, 0.022), ...both(ell([0.022, -0.036, 0.185], [0.02, 0.016, 0.02], 0.014)),
    ell(mouth, [0.085, 0.024, 0.07], 0.01, true), ...both(cap([0.085, -0.066, 0.115], [0.008, -0.064, 0.165], 0.011, 0.012, 0.014)), ...both(cap([0.085, -0.082, 0.115], [0.008, -0.114, 0.156], 0.012, 0.015, 0.014)),
    ...both(cap([0.135, 0.005, -0.015], [0.33, 0.085, -0.075], 0.042, 0.003, 0.022)), ...both(ell([0.185, 0.026, -0.018], [0.05, 0.022, 0.014], 0.01, true)),
    ...[[0.05, 0.12, 0.085, 0.013], [-0.085, -0.05, 0.115, 0.009], [0.012, -0.012, 0.212, 0.008], [-0.03, 0.15, 0.04, 0.011]].map(([x, y, z, r]) => ell([x, y, z], [r, r, r], 0.008)),
    cap([0, -0.09, -0.03], [0, -0.2, -0.01], 0.072, 0.068, 0.04),
  ];
  add(head, clay('kk-head', h, { cell: 0.0085, paint: (x, y, z) => {
    let c = goblin(x, y, z);
    c = mix(c, [0.16, 0.2, 0.06], near(Math.abs(x), y, z, 0.058, 0.028, 0.125, 0.055, 0.045, 0.05) * 0.7);
    c = mix(c, [0.3, 0.14, 0.1], near(Math.abs(x), y, z, 0.035, -0.088, 0.155, 0.1, 0.04, 0.06) * 0.7);
    if (near(x, y, z, ...mouth, 0.085, 0.026, 0.075) > 0.12 && z < 0.162) c = [0.13, 0.02, 0.02];
    return c;
  } }), skinMat('kk-face', 1.4, 0.5));
  for (const s of [-1, 1]) eye(head, s * 0.058, 0.026, 0.12, 0.03, '#f4d23a|#c85008|#ffc820|1', 0.8);
  const teeth = [];
  for (let i = 0; i < 11; i++) {
    const u = i / 5 - 1, x = u * 0.068, z = 0.165 - u * u * 0.035, long = i === 3 || i === 7 ? 0.036 : 0.018;
    teeth.push(new THREE.ConeGeometry(0.0072, long, 6).rotateX(Math.PI).translate(x, -0.064 - long / 2, z));
    teeth.push(new THREE.ConeGeometry(0.0062, 0.015 + (i % 3) * 0.004, 6).translate(x * 0.95, -0.108 + u * u * 0.012, z - 0.012));
  }
  strands(head, teeth, ivory());
  strands(head, [-1, 1].map((s) => strand([[s * 0.072, 0.13, 0.05], [s * 0.11, 0.2, 0.05], [s * 0.105, 0.25, 0.095]], 0.03, 0.002, { seg: 30, radial: 9, ridge: 0.18 })), std('kk-horn', { color: 0x6a5434, roughness: 0.45 }, 1.3));
  reseed(177);
  const tufts = [];
  for (let i = 0; i < 90; i++) { const a = rand(0.9, Math.PI * 2 - 0.9), sa = Math.sin(a), ca = Math.cos(a), y = rand(0.08, 0.17); tufts.push(strand([[sa * 0.11, y, ca * 0.11 - 0.02], [sa * 0.2 + rand(-0.04, 0.04), y + rand(0, 0.09), ca * 0.21 - 0.05], [sa * 0.24 + rand(-0.06, 0.06), y + rand(-0.05, 0.14), ca * 0.25 - 0.08]], rand(0.008, 0.014), 0.0006, { seg: 8, radial: 4 })); }
  strands(head, tufts, hairMat('kk-hair', 0x6a1e08));
  add(head, new THREE.TorusGeometry(0.02, 0.0045, 6, 18), gold(), -0.19, 0.002, -0.035).rotation.y = Math.PI / 2;
  head.scale.setScalar(1.1);

  const a = [-1, 1].map((s) => {
    const shoulder = node(spine, s * 0.29, 0.47, -0.02);
    add(shoulder, clay('kk-up', [ell([0, -0.01, 0], [0.072, 0.068, 0.068]), cap([0, -0.02, 0], [0, -0.32, 0], 0.046, 0.032, 0.04), ell([0, -0.14, 0.012], [0.046, 0.07, 0.046], 0.03)], { cell: 0.012, paint: goblin, rough: 0.004 }), skin);
    const elbow = node(shoulder, 0, -0.32, 0);
    add(elbow, clay('kk-fore', [ell([0, -0.1, 0], [0.058, 0.1, 0.052]), cap([0, 0, 0], [0, -0.31, 0], 0.036, 0.028, 0.05)], { cell: 0.01, paint: goblin }), skin);
    add(elbow, new THREE.TorusGeometry(0.036, 0.009, 6, 24).rotateX(Math.PI / 2), std('kk-cord', {}), 0, -0.27, 0);
    const hand = node(elbow, 0, -0.33, 0);
    const f = [ell([0, -0.005, 0], [0.032, 0.05, 0.045], 0.03)];
    for (let i = 0; i < 4; i++) { const z = -0.036 + i * 0.024; f.push(cap([0, -0.035, z], [s * 0.006, -0.085, z * 1.3], 0.012, 0.01, 0.008), cap([s * 0.006, -0.085, z * 1.3], [-s * 0.024, -0.115, z * 1.4], 0.01, 0.008, 0.008)); }
    add(hand, clay('kk-hand' + s, f, { cell: 0.008, paint: goblin }), skin);
    strands(hand, [-0.05, -0.017, 0.017, 0.05].map((z) => claw([-s * 0.024, -0.115, z], [-s * 0.055, -0.135, z * 1.1], [-s * 0.085, -0.12, z * 1.1], 0.0085)), nail);
    return { shoulder, elbow, hand };
  });
  return rig(spec, root, body, hips, spine, neck, head, l, a, []);
}

// ================================================================== ঝন্টুয়ার তীরন্দাজ
function buildArcher(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const skin = skinPaint([0.64, 0.43, 0.29], [0.44, 0.28, 0.18]);
  const leaf = brocade('archer', { top: '#3c6a34', bottom: '#24421f', motif: '#1c3418', centre: '#6a8c3a', band: false, step: 52, grime: 90 });
  const bark = (x, y, z) => mix([0.42, 0.3, 0.16], [0.24, 0.17, 0.09], sat(Math.sin(Math.atan2(x, z) * 7 + y * 18)));
  const l = legs(hips, 'a', { x: 0.1, thick: 0.98, thigh: bark, shin: skin, shoe: 'boot', shoeColor: [0.24, 0.14, 0.07] });
  const leather = std('a-leather', { color: 0x5a3416, roughness: 0.75 });
  skirt(hips, [[0.23, -0.3], [0.2, -0.17], [0.158, -0.03], [0.13, 0.085]], clothMat('a-tunic', leaf, { roughness: 0.85 }), { folds: 12, depth: 0.09, ragged: 0.05 });
  for (const leg of l) for (const y of [-0.12, -0.19, -0.26]) add(leg.knee, new THREE.TorusGeometry(0.047 + y * 0.05, 0.008, 6, 24).rotateX(Math.PI / 2), leather, 0, y, -0.006);

  const forms = torsoForms(1, 0.98);
  add(spine, clay('a-torso', forms, { cell: 0.012, rough: 0.002 }), clothMat('a-torso', torsoTex(leaf, 'archer'), { roughness: 0.85 }));
  belt(spine, 0.133, 0.04, leather, 0.74);
  add(spine, new THREE.SphereGeometry(0.024, 12, 10), metal('brass', 0xd0a040, 0.34), 0, 0.048, 0.105).scale.z = 0.5;
  strands(spine, [strand([[0.15, 0.55, 0.06], [0.05, 0.4, 0.14], [-0.07, 0.22, 0.135], [-0.15, 0.06, 0.08]], 0.016, 0.016, { seg: 30 })], leather);
  beads(spine, chestLine(forms, 0.075, 0.575, 0.09), 0.01, 22, std('a-bead', { color: 0xb8531c, roughness: 0.5 }));
  // the quiver across the back
  const quiver = node(spine, 0.07, 0.34, -0.175);
  quiver.rotation.z = -0.42;
  add(quiver, new THREE.CylinderGeometry(0.062, 0.046, 0.46, 18), leather);
  for (const y of [-0.2, 0.21]) add(quiver, new THREE.TorusGeometry(y > 0 ? 0.062 : 0.048, 0.008, 6, 28).rotateX(Math.PI / 2), gold(), 0, y, 0);
  const shaft = std('a-shaft', { color: 0xb88a50, roughness: 0.7 }), fletch = std('a-fletch', { color: 0xc0341c, roughness: 0.8, side: THREE.DoubleSide });
  reseed(188);
  for (let i = 0; i < 6; i++) {
    const x = rand(-0.035, 0.035), z = rand(-0.035, 0.035), y = 0.27 + rand(-0.02, 0.05);
    add(quiver, new THREE.CylinderGeometry(0.006, 0.006, 0.26, 6), shaft, x, y, z);
    for (const t of [0, 1.57]) add(quiver, new THREE.PlaneGeometry(0.036, 0.085), fletch, x, y + 0.1, z).rotation.y = t;
  }

  const lids = face(head, 'archer', {
    skin: [0.64, 0.43, 0.29], shade: [0.42, 0.27, 0.18], lips: [0.44, 0.23, 0.2], wrinkles: 0.2, bump: 0.8, brow: 0.019, smile: -0.002, rest: -0.34,
    nose: nose(-0.035, 0.167, 0.017), iris: '#ece0d0|#20100a|#54321a', lid: 0x8a5a3a, browColor: 0x120c0a, browCount: 4, tilt: 0.01, scalp: [0.09, 0.06, 0.05],
  });
  // warpaint across the cheeks
  strands(head, [-1, 1].flatMap((s) => [0, 1].map((i) => strand([[s * 0.028, -0.026 - i * 0.017, 0.139], [s * 0.058, -0.03 - i * 0.018, 0.128], [s * 0.09, -0.02 - i * 0.018, 0.096]], 0.0042, 0.0016))), std('a-paint', { color: 0xe8e0c8, roughness: 0.8 }));
  const black = hairMat('a-hair', 0x140e0c);
  scalp(head, 'archer', [0.09, 0.06, 0.05]);
  hair(head, black, { n: 80, from: 1.4, len: [0.08, 0.16], wave: 0.02, seed: 189 });
  turban(head, 'archer', '#7a3a18');
  strands(head, [-1, 0, 1].map((i) => strand([[0.11, 0.18, 0.05], [0.16 + i * 0.03, 0.3, 0.02], [0.17 + i * 0.07, 0.38 - Math.abs(i) * 0.03, -0.05]], 0.022, 0.001, { seg: 14, radial: 4 })), std('a-plume', { color: 0x2f7a3a, roughness: 0.6 }, 1.5));
  for (const s of [-1, 1]) add(head, new THREE.TorusGeometry(0.02, 0.004, 6, 20), gold(), s * 0.14, -0.056, -0.006).rotation.y = Math.PI / 2;

  const a = arms(spine, 'a', { x: 0.238, thick: 1, skin, sleeve: (x, y) => (y > -0.12 ? [0.2, 0.36, 0.17] : y > -0.14 ? [0.62, 0.3, 0.12] : [0.64, 0.43, 0.29]) });
  for (const arm of a) add(arm.elbow, lathe([[0.031, -0.28], [0.036, -0.24], [0.043, -0.13], [0.045, -0.11]], 24), std('a-bracer', { color: 0x4a2810, roughness: 0.7, side: THREE.DoubleSide }));
  // the bow in the left hand, an arrow ready in the right
  const wood = std('a-wood', { color: 0x6a3a14, roughness: 0.55, envMap: envTex(), envMapIntensity: 0.25 });
  strands(a[1].hand, [strand([[0, -0.56, 0.0], [0, -0.43, 0.075], [0, -0.22, 0.125], [0, 0, 0.07], [0, 0.22, 0.125], [0, 0.43, 0.075], [0, 0.56, 0.0]], 0.019, 0.019, { seg: 48, radial: 8 })], wood);
  add(a[1].hand, new THREE.CylinderGeometry(0.0025, 0.0025, 1.12, 5), std('a-string', { color: 0xf0e4c8, roughness: 0.6 }), 0, 0, 0);
  add(a[1].hand, new THREE.CylinderGeometry(0.027, 0.027, 0.13, 10), leather, 0, 0, 0.07);
  add(a[0].hand, new THREE.CylinderGeometry(0.007, 0.007, 0.62, 6).rotateX(Math.PI / 2), shaft, 0, 0, 0.22);
  add(a[0].hand, new THREE.ConeGeometry(0.018, 0.075, 6).rotateX(Math.PI / 2), metal('steel', 0xe8f0ff, 0.14), 0, 0, 0.565);
  return rig(spec, root, body, hips, spine, neck, head, l, a, lids);
}

// ================================================================== মায়াপুরীর পরী
function wingTex() {
  return cached(new Map(), 'w', () => canvasTex(256, 512, (g, w, h) => {
    const shape = (cx, cy, rx, ry, rot) => {
      g.save(); g.translate(cx, cy); g.rotate(rot);
      const gr = g.createRadialGradient(-rx * 0.7, 0, 4, 0, 0, rx);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.45, 'rgba(150,225,255,.6)'); gr.addColorStop(1, 'rgba(190,130,255,.35)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.stroke();
      g.lineWidth = 1.4;
      for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(-rx, 0); g.quadraticCurveTo(0, i * ry * 0.12, rx * 0.86, i * ry * 0.17); g.stroke(); }
      g.restore();
    };
    shape(128, 150, 138, 74, -0.55);
    shape(108, 368, 112, 56, 0.6);
  }));
}
let wingMap = null;

function buildFairy(spec) {
  const { root, body, hips, spine, neck, head } = frame();
  const skin = skinPaint([0.95, 0.80, 0.76], [0.84, 0.62, 0.66]);
  const gown = brocade('fairy', { top: '#f0a8e0', bottom: '#8a5ad0', motif: '#fff4ff', centre: '#8cf2ff', step: 60 });
  const l = legs(hips, 'f', { x: 0.07, thick: 0.7, thigh: () => [0.8, 0.6, 0.9], shin: skin, shoe: 'bare', shoeColor: [0.9, 0.7, 0.75] });
  const veil = clothMat('f-veil', gown, { transparent: true, opacity: 0.55, depthWrite: false, emissive: 0x5a2a6a, emissiveIntensity: 0.6 });
  skirt(hips, [[0.14, -1.02], [0.27, -0.8], [0.24, -0.5], [0.19, -0.22], [0.155, -0.04], [0.108, 0.085]], clothMat('f-gown', gown, { emissive: 0x3a1a4a, emissiveIntensity: 0.6, roughness: 0.4 }), { folds: 14, depth: 0.16, ragged: 0.12 });
  skirt(hips, [[0.36, -0.82], [0.31, -0.5], [0.22, -0.2], [0.13, 0.07]], veil, { folds: 9, depth: 0.22, ragged: 0.16 }).castShadow = false;

  const forms = torsoForms(0.82, 0.88, { female: true });
  add(spine, clay('f-torso', forms, { cell: 0.012, paint: (x, y, z) => (y > 0.5 && z > -0.03 && Math.abs(x) < 0.12 ? skin(x, y, z) : mix([0.93, 0.62, 0.86], [0.72, 0.45, 0.86], sat((0.4 - y) * 3))) }), painted());
  belt(spine, 0.1, 0.055, std('f-silver', { color: 0xdfeaff, metalness: 0.9, roughness: 0.22, envMap: envTex() }), 0.76);
  const glow = std('f-crystal', { color: 0xbff4ff, emissive: 0x54c8ff, emissiveIntensity: 1.3, roughness: 0.08, envMap: envTex() });
  add(spine, new THREE.OctahedronGeometry(0.022), glow, 0, 0.475, frontZ(forms, 0, 0.475) + 0.012);
  beads(spine, chestLine(forms, 0.06, 0.585, 0.06), 0.007, 26, pearl());
  beads(spine, chestLine(forms, 0.085, 0.565, 0.17), 0.0045, 56, pearl());

  const lids = face(head, 'fairy', {
    female: true, skin: [0.95, 0.80, 0.76], shade: [0.82, 0.60, 0.64], blush: [0.95, 0.55, 0.68], lips: [0.78, 0.22, 0.46], lipFull: 1.04, brow: 0.011, smile: 0.006, rest: -0.4,
    nose: nose(-0.031, 0.154, 0.01), iris: '#f4faff|#2438a0|#48d8f0', glow: 0.25, eyeR: 0.0235, lid: 0xd0a0b4, browColor: 0x3b1558, browCount: 2, browR: 0.0028, arch: 0.006, scalp: [0.23, 0.09, 0.33],
  });
  const violet = hairMat('f-hair', 0x4a2078);
  scalp(head, 'fairy', [0.23, 0.09, 0.34]);
  hair(head, violet, { n: 150, from: 1.1, len: [0.28, 0.55], wave: 0.045, out: 1.14, seed: 201, back: 0.1 });
  reseed(202);
  const front = [];
  for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1, o = rand(0, 0.018); front.push(strand([[s * 0.002, 0.178 - o, 0.072 + o], [s * 0.062, 0.147 + rand(-0.008, 0.008), 0.112], [s * 0.117, 0.078, 0.086 - o], [s * 0.139, -0.012, 0.036 - o], [s * 0.165, -0.16 - o * 3, 0.02]], 0.008, 0.001, { radial: 5 })); }
  strands(head, front, violet);
  for (let i = -3; i <= 3; i++) {                              // a crown of ice-blue crystals
    const a = i * 0.32, m = add(head, new THREE.OctahedronGeometry(0.02), glow, Math.sin(a) * 0.128, 0.165 + (3 - Math.abs(i)) * 0.008, Math.cos(a) * 0.122 - 0.012);
    m.scale.set(0.6, 2.4 - Math.abs(i) * 0.38, 0.6);
  }
  beads(head, Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 2.4; return [Math.sin(a) * 0.132, 0.148, Math.cos(a) * 0.128 - 0.012]; }), 0.0055, 36, pearl());
  for (const s of [-1, 1]) add(head, new THREE.OctahedronGeometry(0.012), glow, s * 0.13, -0.058, -0.006).scale.y = 2;

  const a = arms(spine, 'f', { x: 0.17, thick: 0.68, skin, sleeve: (x, y) => (y > -0.1 ? [0.9, 0.62, 0.88] : [0.95, 0.80, 0.76]) });
  for (const arm of a) {
    add(arm.elbow, new THREE.TorusGeometry(0.027, 0.0045, 6, 24).rotateX(Math.PI / 2), gold(), 0, -0.27, 0);
    add(arm.shoulder, lathe([[0.095, -0.3], [0.07, -0.18], [0.048, -0.08], [0.045, -0.02]], 32), veil).castShadow = false;
  }

  const map = (wingMap ||= wingTex());
  const gauze = std('f-wing', { map, transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.7, roughness: 0.2 }, 0.4);
  const wings = [-1, 1].map((s) => {
    const pivot = node(spine, s * 0.07, 0.42, -0.14);
    const sheet = new THREE.PlaneGeometry(0.78, 1.34, 8, 12);
    sheet.translate(0.39, 0, 0);
    const p = sheet.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -Math.sin((p.getX(i) / 0.78) * 2.4) * 0.07);
    if (s < 0) { for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); }
    sheet.computeVertexNormals();
    add(pivot, sheet, gauze).castShadow = false;
    return pivot;
  });
  const made = rig(spec, root, body, hips, spine, neck, head, l, a, lids);
  made.wings = wings;
  return made;
}

// ================================================================== the two animals
const originals = new Map();
function copyBeast(name, build) {
  const made = cached(originals, name, build);
  const from = [], to = [];
  const root = made.root.clone(true);
  made.root.traverse((o) => from.push(o));
  root.traverse((o) => to.push(o));
  const twin = (o) => to[from.indexOf(o)];
  const out = { ...made, root, phase: Math.random() * 7 };
  for (const key of ['body', 'tail', 'upper', 'lower']) if (made[key]) out[key] = twin(made[key]);
  for (const key of ['wings', 'feet']) if (made[key]) out[key] = made[key].map(twin);
  return out;
}

// ------------------------------------------------------------------ দৈত্যাকার মৌমাছি
function buildBee() {
  const root = new THREE.Group(), body = node(root, 0, 1.15, 0);
  const fuzzy = std('bee-body', { vertexColors: true, roughness: 0.7 }, 1.5);
  const black = std('bee-black', { color: 0x140e0a, roughness: 0.35, envMap: envTex(), envMapIntensity: 0.6 }, 1.5);
  const amber = [0.95, 0.66, 0.08], coal = [0.07, 0.05, 0.035];
  add(body, clay('bee-thorax', [ell([0, 0, 0.06], [0.23, 0.22, 0.27]), ell([0, 0.04, 0.1], [0.2, 0.19, 0.2], 0.06)], { cell: 0.022, rough: 0.012, roughScale: 24, paint: (x, y, z) => mix(amber, coal, sat((noise3(x * 30, y * 30, z * 30) - 0.05) * 2.5 + sat(-y * 6))) }), fuzzy);
  reseed(211);
  const fur = [];
  for (let i = 0; i < 520; i++) {
    const u = rand(-1, 1), a = rand(0, 6.3), r = Math.sqrt(1 - u * u), n = [r * Math.cos(a), r * Math.sin(a), u];
    const at = [n[0] * 0.215, n[1] * 0.21, n[2] * 0.25 + 0.06];
    fur.push(strand([at, [at[0] + n[0] * 0.04, at[1] + n[1] * 0.04, at[2] + n[2] * 0.02 - 0.02], [at[0] + n[0] * 0.062, at[1] + n[1] * 0.062, at[2] - 0.055]], 0.0052, 0.0005, { seg: 3, radial: 3 }));
  }
  strands(body, fur, std('bee-fur', { color: 0xd89414, roughness: 0.85 }, 1.8));

  const tail = node(body, 0, -0.04, -0.24);
  tail.rotation.order = 'XYZ';
  add(tail, clay('bee-abdomen', [ell([0, -0.02, -0.2], [0.27, 0.25, 0.3]), ell([0, -0.06, -0.42], [0.17, 0.16, 0.2], 0.1), cap([0, 0, 0], [0, -0.02, -0.12], 0.07, 0.15, 0.05)],
    { cell: 0.022, paint: (x, y, z) => mix(Math.sin((z + 0.03) * 28 + Math.abs(x) * 2) > 0.1 ? amber : coal, [0.99, 0.8, 0.3], sat(-y * 2.5) * (Math.sin((z + 0.03) * 28) > 0.1 ? 0.6 : 0)) }), std('bee-shell', { vertexColors: true, roughness: 0.3, metalness: 0.15, envMap: envTex(), envMapIntensity: 0.7 }, 1.3));
  const rings = [];
  for (let i = 0; i < 240; i++) { const a = rand(0, 6.3), k = rand(0.1, 0.55), r = 0.262 * Math.sin((0.12 + k) * 4.2) ** 0.5; const at = [Math.cos(a) * r, Math.sin(a) * r * 0.93 - 0.03, -k]; rings.push(strand([at, [at[0] * 1.12, at[1] * 1.12, at[2] - 0.03], [at[0] * 1.16, at[1] * 1.16, at[2] - 0.07]], 0.0034, 0.0004, { seg: 3, radial: 3 })); }
  strands(tail, rings, std('bee-fur', {}));
  strands(tail, [claw([0, -0.07, -0.58], [0, -0.1, -0.72], [0, -0.17, -0.84], 0.042)], black);

  const skull = node(body, 0, 0.03, 0.37);
  add(skull, clay('bee-head', [ell([0, 0, 0], [0.16, 0.15, 0.13]), ell([0, -0.08, 0.05], [0.09, 0.08, 0.08], 0.05)], { cell: 0.016, rough: 0.008, roughScale: 30, paint: (x, y, z) => mix(coal, amber, sat(noise3(x * 25, y * 25, z * 25) * 2) * sat(y * 8)) }), fuzzy);
  const lens = std('bee-eye', { color: 0x6a0c08, emissive: 0x901004, emissiveIntensity: 0.7, roughness: 0.06, metalness: 0.5, envMap: envTex(), flatShading: true });
  for (const s of [-1, 1]) {
    const e = add(skull, new THREE.IcosahedronGeometry(0.095, 3), lens, s * 0.115, 0.02, 0.055);
    e.scale.set(0.72, 1.18, 0.85); e.rotation.z = -s * 0.25;
  }
  strands(skull, [-1, 1].flatMap((s) => [
    strand([[s * 0.045, 0.11, 0.08], [s * 0.1, 0.27, 0.13], [s * 0.17, 0.31, 0.24]], 0.012, 0.007, { seg: 20, radial: 6, ridge: 0.3 }),
    claw([s * 0.07, -0.09, 0.09], [s * 0.1, -0.16, 0.15], [s * 0.012, -0.19, 0.17], 0.026),
  ]), black);
  // three pairs of jointed legs
  strands(body, [-1, 1].flatMap((s) => [[0.17, 0.16], [0.03, 0.0], [-0.11, -0.2]].flatMap(([z, lean]) => [
    strand([[s * 0.12, -0.14, z], [s * 0.3, -0.19, z + lean * 0.5], [s * 0.36, -0.3, z + lean * 0.8]], 0.032, 0.022, { seg: 14, radial: 7 }),
    strand([[s * 0.36, -0.3, z + lean * 0.8], [s * 0.34, -0.46, z + lean], [s * 0.39, -0.56, z + lean * 1.25]], 0.021, 0.006, { seg: 14, radial: 6, ridge: 0.35 }),
  ])), black);

  const vein = canvasTex(512, 256, (g) => {
    g.fillStyle = 'rgba(205,232,255,.34)'; g.beginPath(); g.moveTo(6, 128); g.bezierCurveTo(80, 30, 330, 8, 500, 80); g.bezierCurveTo(520, 150, 380, 226, 200, 196); g.bezierCurveTo(110, 184, 40, 160, 6, 128); g.fill();
    g.strokeStyle = 'rgba(70,46,20,.85)'; g.lineWidth = 4; g.stroke();
    g.lineWidth = 2.2;
    for (const [x, y, cy] of [[498, 82, 60], [490, 140, 96], [420, 196, 130], [300, 210, 148], [180, 192, 150]]) { g.beginPath(); g.moveTo(8, 128); g.quadraticCurveTo(x * 0.45, cy, x, y); g.stroke(); }
    for (let x = 140; x < 440; x += 70) { g.beginPath(); g.moveTo(x, 66); g.quadraticCurveTo(x + 30, 120, x - 6, 180); g.lineWidth = 1.4; g.stroke(); }
  });
  const gauze = new THREE.MeshPhysicalMaterial({ map: vein, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.12, envMap: envTex(), envMapIntensity: 1.2 });
  const wings = [-1, 1].map((s) => {
    const pivot = node(body, s * 0.13, 0.19, 0.02);
    for (const [len, deep, z, yaw] of [[0.82, 0.34, 0.02, 0.18], [0.58, 0.26, -0.13, 0.62]]) {
      const sheet = new THREE.PlaneGeometry(len, deep);
      sheet.translate(len / 2, 0, 0);
      sheet.rotateX(-Math.PI / 2).rotateY(yaw);
      if (s < 0) sheet.rotateY(Math.PI - yaw * 2);
      add(pivot, sheet, gauze, 0, 0, z).castShadow = false;
    }
    return pivot;
  });
  return { root, body, wings, tail, kind: 'bee', spec: { scale: 1.05 }, phase: 0 };
}

// ------------------------------------------------------------------ কুমির
const scales = (x, y, z) => {
  const n = fbm(x * 8, y * 8, z * 8, 4);
  const cell = Math.abs(Math.sin(x * 34 + noise3(z * 9, y * 9, 1) * 2) * Math.sin(z * 30));
  let c = mix([0.26, 0.33, 0.14], [0.12, 0.16, 0.07], sat(n * 1.8 + 0.35));
  c = mix(c, [0.36, 0.33, 0.16], sat(-n * 2 - 0.2) * 0.8);
  if (cell < 0.14) c = c.map((v) => v * 0.6);
  return mix(c, [0.68, 0.64, 0.4], sat((-y - 0.03) * 8));
};

function buildCroc() {
  const root = new THREE.Group(), body = node(root, 0, 0.3, 0);
  const hide = std('croc-hide', { vertexColors: true, roughness: 0.52, envMap: envTex(), envMapIntensity: 0.3, bumpMap: cached(originals, 'bump', () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#404040'; g.fillRect(0, 0, w, h);
    reseed(221);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { const gr = g.createRadialGradient(x + 8, y + 8, 1, x + 8, y + 8, 9); gr.addColorStop(0, '#d8d8d8'); gr.addColorStop(1, '#404040'); g.fillStyle = gr; g.fillRect(x, y, 16, 16); }
  }, false)), bumpScale: 1.4 }, 0.9);
  const ridge = std('croc-ridge', { color: 0x1e2a12, roughness: 0.5 }, 1.2), tooth = ivory();
  add(body, clay('croc-trunk', [ell([0, 0, 0], [0.39, 0.25, 0.68], 0.1), ell([0, -0.02, 0.5], [0.29, 0.21, 0.34], 0.12), ell([0, -0.02, -0.5], [0.3, 0.21, 0.36], 0.12)], { cell: 0.028, rough: 0.012, roughScale: 16, paint: scales }), hide);
  const scute = (r, h) => new THREE.ConeGeometry(r, h, 4).rotateY(Math.PI / 4).scale(0.55, 1, 1.35);
  const back = [];
  for (let i = 0; i < 12; i++) {
    const z = 0.6 - i * 0.11, top = 0.25 * Math.sqrt(sat(1 - (z / 0.82) ** 2));
    for (const x of [-0.11, 0.11]) back.push(scute(0.06, 0.11).translate(x, top, z));
    for (const x of [-0.24, 0.24]) back.push(scute(0.035, 0.055).translate(x, top * 0.78, z - 0.04));
  }
  strands(body, back, ridge);

  const jaws = node(body, 0, 0.02, 0.7), upper = node(jaws), lower = node(jaws);
  add(upper, clay('croc-snout', [ell([0, 0.07, 0.08], [0.24, 0.14, 0.2]), cap([0, 0.065, 0.14], [0, 0.04, 0.76], 0.16, 0.078, 0.08), ell([0, 0.052, 0.8], [0.105, 0.07, 0.11], 0.05), ...both(ell([0.135, 0.17, 0.12], [0.075, 0.072, 0.085], 0.045)),
    ...both(ell([0.048, 0.11, 0.85], [0.03, 0.028, 0.035], 0.02)), ...both(ell([0.048, 0.14, 0.86], [0.013, 0.02, 0.016], 0.008, true)), ell([0, -0.085, 0.45], [0.3, 0.085, 0.55], 0.015, true), ...both(ell([0.165, 0.185, 0.2], [0.05, 0.036, 0.045], 0.012, true))],
    { cell: 0.02, rough: 0.008, roughScale: 22, paint: (x, y, z) => (y < 0.012 ? [0.55, 0.26, 0.24] : scales(x, y, z)) }), hide);
  add(lower, clay('croc-jaw', [cap([0, -0.085, 0.05], [0, -0.075, 0.72], 0.125, 0.06, 0.07), ell([0, -0.08, 0.77], [0.085, 0.052, 0.09], 0.05), ell([0, 0.075, 0.42], [0.25, 0.1, 0.5], 0.015, true)],
    { cell: 0.02, rough: 0.006, roughScale: 22, paint: (x, y, z) => (y > -0.045 ? [0.62, 0.3, 0.28] : scales(x, y, z)) }), hide);
  add(lower, new THREE.SphereGeometry(0.1, 16, 12), std('croc-tongue', { color: 0xa83a44, roughness: 0.35 }), 0, -0.045, 0.34).scale.set(0.9, 0.22, 2.4);
  const up = [], down = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const z = 0.17 + i * 0.062, x = s * (0.142 - i * 0.0068), big = i % 3 === 1;
      up.push(new THREE.ConeGeometry(big ? 0.021 : 0.013, big ? 0.092 : 0.05, 6).rotateX(Math.PI).rotateZ(s * 0.18).translate(x, big ? -0.028 : -0.012, z));
      down.push(new THREE.ConeGeometry(big ? 0.018 : 0.011, big ? 0.078 : 0.045, 6).rotateZ(-s * 0.18).translate(x * 0.86, big ? -0.012 : -0.028, z + 0.032));
    }
    eye(upper, s * 0.15, 0.187, 0.175, 0.038, '#e8c022|#8a5a04|#f4d030|1', 0.55);
  }
  strands(upper, up, tooth);
  strands(lower, down, tooth);

  const tail = node(body, 0, 0, -0.7);
  add(tail, clay('croc-tail', [cap([0, -0.01, 0.02], [0, -0.04, -0.55], 0.2, 0.125, 0.06), cap([0, -0.04, -0.55], [0, -0.09, -1.05], 0.125, 0.062, 0.06), cap([0, -0.09, -1.05], [0, -0.12, -1.45], 0.062, 0.012, 0.05)],
    { cell: 0.024, rough: 0.009, roughScale: 18, paint: scales }), hide);
  const fin = [];
  for (let i = 0; i < 16; i++) {
    const k = i / 15, z = -0.06 - k * 1.32, top = 0.18 - k * 0.27, spread = 0.085 * (1 - k * 1.7);
    for (const x of spread > 0.015 ? [-spread, spread] : [0]) fin.push(scute(0.048 - k * 0.022, 0.11 - k * 0.04).translate(x, top, z));
  }
  strands(tail, fin, ridge);

  const feet = [[-1, 0.4], [1, 0.4], [-1, -0.4], [1, -0.4]].map(([s, z]) => {
    const leg = node(body, s * 0.3, -0.05, z);
    const f = [cap([0, 0, 0], [s * 0.19, -0.07, z > 0 ? -0.04 : -0.07], 0.11, 0.075, 0.05), cap([s * 0.19, -0.07, z > 0 ? -0.04 : -0.07], [s * 0.23, -0.21, 0.04], 0.072, 0.05, 0.04)];
    for (let i = -1; i <= 1; i++) f.push(cap([s * 0.23, -0.215, 0.04], [s * 0.23 + i * 0.075 + s * 0.02, -0.235, 0.17 - Math.abs(i) * 0.02], 0.038, 0.02, 0.025));
    add(leg, clay(`croc-leg${s}${z > 0 ? 'f' : 'b'}`, f, { cell: 0.016, rough: 0.006, roughScale: 24, paint: scales }), hide);
    strands(leg, [-1, 0, 1].map((i) => { const x = s * 0.25 + i * 0.075; return claw([x, -0.235, 0.17], [x + i * 0.012, -0.232, 0.21], [x + i * 0.018, -0.258, 0.232], 0.015); }), std('kk-nail', {}));
    return leg;
  });
  return { root, body, tail, upper, lower, feet, kind: 'croc', spec: { scale: 1.1 }, phase: 0 };
}

export const makeKhokkhos = (spec) => copy('khokkhos', buildKhokkhos, spec);
export const makeArcher = (spec) => copy('archer', buildArcher, spec);
export const makeFairy = (spec) => copy('fairy', buildFairy, spec);
export const makeBee = () => copyBeast('bee', buildBee);
export const makeCroc = () => copyBeast('croc', buildCroc);
