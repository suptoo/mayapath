// The real-looking mouth of Patalpuri: photographed rock (Poly Haven, CC0, loaded from their site)
// and what gathers round a real cave - stalactites, hanging creepers, leaf litter, scree, mist, drips, bats.
// Offline, the materials simply keep their painted textures.
import * as THREE from 'three';
import { RockPile, rand, fbm, noise3, stoneTextures, fernsAndShrubs } from './nature.js';

const loader = new THREE.TextureLoader();
const shots = new Map();
export function photoTex(name) {
  if (!shots.has(name)) {
    shots.set(name, new Promise((ok) => {
      loader.load(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${name}/${name}_diff_1k.jpg`, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
        ok(t);
      }, undefined, () => ok(null));
    }));
  }
  return shots.get(name);
}

// the matching relief map of a photograph
export function photoNormal(name) {
  const key = name + ':n';
  if (!shots.has(key)) {
    shots.set(key, new Promise((ok) => {
      loader.load(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${name}/${name}_nor_gl_1k.jpg`, (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
        ok(t);
      }, undefined, () => ok(null));
    }));
  }
  return shots.get(key);
}

// lay a flat photograph over a ground plane
export function photoGround(mat, name, rx, ry, tint = 0xffffff) {
  photoTex(name).then((t) => {
    if (!t) return;
    const map = t.clone();
    map.needsUpdate = true;
    map.repeat.set(rx, ry);
    mat.map = map; mat.bumpMap = map; mat.bumpScale = 2.4;
    mat.color.setHex(tint);
    mat.needsUpdate = true;
  });
  photoNormal(name).then((t) => {
    if (!t) return;
    const nor = t.clone();
    nor.needsUpdate = true;
    nor.repeat.set(rx, ry);
    mat.normalMap = nor; mat.normalScale.set(1.3, 1.3);
    mat.needsUpdate = true;
  });
}

// boulders: the photo is projected from three sides so it never stretches, and moss takes the tops
export function photoRock(name, { tint = 0xffffff, scale = 0.2, moss = 0.6, rough = 0.86 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x8c8580, vertexColors: true, roughness: rough, metalness: 0, bumpScale: 2.2, ...stoneTextures() });
  Promise.all([photoTex(name), photoTex('mossy_rock'), photoNormal(name)]).then(([rock, green, relief]) => {
    if (!rock || !green) return;
    mat.map = mat.bumpMap = null;
    mat.color.setHex(tint);
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uNor: { value: relief || rock }, uRelief: { value: relief ? 1 : 0 }, uRock: { value: rock }, uMoss: { value: green }, uScale: { value: scale }, uMossAmt: { value: moss } });
      sh.vertexShader = 'varying vec3 vOP; varying vec3 vON;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position; vON = normal;');
      sh.fragmentShader = `varying vec3 vOP; varying vec3 vON;
        uniform sampler2D uRock, uMoss, uNor; uniform float uScale, uMossAmt, uRelief;
        vec3 tri(sampler2D tx, vec3 p, vec3 w) { return texture2D(tx, p.zy).rgb * w.x + texture2D(tx, p.xz).rgb * w.y + texture2D(tx, p.xy).rgb * w.z; }
      ` + sh.fragmentShader
        .replace('#include <map_fragment>', `
          vec3 wT = pow(abs(normalize(vON)), vec3(5.0)); wT /= (wT.x + wT.y + wT.z);
          vec3 stone = tri(uRock, vOP * uScale, wT);
          vec3 green = tri(uMoss, vOP * uScale * 1.35, wT);
          float patchy = dot(tri(uMoss, vOP * uScale * 0.23, wT), vec3(0.333));
          float m = smoothstep(0.25, 0.8, normalize(vON).y + (patchy - 0.2) * 1.6) * uMossAmt;
          float height = dot(stone, vec3(0.333));
          // beds of warmer and colder limestone, dark wet runs down the faces, shade where rock meets floor
          float bed = dot(tri(uRock, vec3(vOP.x * 0.02, vOP.y * 0.23, vOP.z * 0.02), wT), vec3(0.333));
          stone *= mix(vec3(0.8, 0.84, 0.94), vec3(1.22, 1.03, 0.8), smoothstep(0.12, 0.34, bed));
          float run = texture2D(uMoss, vec2((vOP.x + vOP.z) * 0.21, vOP.y * 0.022)).g;
          float wet = smoothstep(0.16, 0.34, run) * (1.0 - abs(normalize(vON).y));
          stone *= 1.0 - wet * 0.42;
          stone *= mix(0.5, 1.0, smoothstep(0.0, 1.7, vOP.y));
          stone = mix(vec3(dot(stone, vec3(0.299, 0.587, 0.114))), stone, 0.72);   // less candy orange
          stone *= mix(0.8, 1.4, smoothstep(0.03, 0.3, height));                     // deeper cracks, brighter ridges
          stone *= 0.82 + 0.36 * smoothstep(0.1, 0.4, patchy);                       // no two boulders one shade
          diffuseColor.rgb *= mix(stone * 1.85, green * vec3(0.85, 1.15, 0.6), m);
        `)
        .replace('#include <roughnessmap_fragment>', `
          #include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.48, wet);
        `)
        .replace('#include <normal_fragment_maps>', `
          if (uRelief > 0.5) {
            vec3 oN = normalize(vON);
            vec3 pT = vOP * uScale;
            vec3 tx = texture2D(uNor, pT.zy).xyz * 2.0 - 1.0, ty = texture2D(uNor, pT.xz).xyz * 2.0 - 1.0, tz = texture2D(uNor, pT.xy).xyz * 2.0 - 1.0;
            tx = vec3(tx.xy * 1.5 + oN.zy, abs(tx.z) * oN.x);
            ty = vec3(ty.xy * 1.5 + oN.xz, abs(ty.z) * oN.y);
            tz = vec3(tz.xy * 1.5 + oN.xy, abs(tz.z) * oN.z);
            vec3 nW = normalize(tx.zyx * wT.x + ty.xzy * wT.y + tz.xyz * wT.z);
            normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz) * (gl_FrontFacing ? 1.0 : -1.0);
          } else {
            vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp);
            vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
            float det = dot(sx, r1);
            vec3 g = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2) * 0.35;
            normal = normalize(abs(det) * normal - g);
          }
        `);
    };
    mat.customProgramCacheKey = () => 'photo-rock';
    mat.needsUpdate = true;
  });
  return mat;
}

// The mouth of Patalpuri: an arch of old mossy rock, shut by two great stone leaves that grind apart
// when the words are spoken. Returns the pieces the world needs: slide(k) with k 0..1 (then on to 1.6
// while the light dies away) and tick() for the dust and for keeping the camera's view clear.
export function rockDoor(root, D) {
  const frameMat = photoRock('rock_face_03', { tint: 0x756e66, scale: 0.2, moss: 0.9, rough: 0.95 });
  const leafMat = photoRock('rock_wall_10', { tint: 0xd8d6d0, scale: 0.24, moss: 0.08, rough: 0.96 });
  const A = 4.6, B = 6.8;                                        // half width and height of the opening
  const arch = (z, y, a = A, b = B) => (z / a) ** 2 + (y / b) ** 2;

  // the standing rock round the opening, split so the camera's half can be put aside
  const farPile = new RockPile(), nearPile = new RockPile();
  const side = (z) => (z > 0 ? nearPile : farPile);
  for (let y = 0.6, row = 0; y < 10.6; y += 1.35, row++) {
    for (let z = -9 + (row % 2) * 0.8; z <= 9; z += 1.6) {
      if (arch(z, y) < 1.35 || arch(z, y, 9.6, 10.8) > 1.05) continue;
      side(z).add(frameMat, D + 0.3 + rand(-0.3, 0.3), y + rand(-0.25, 0.25), z + rand(-0.25, 0.25), rand(0.8, 1.15), rand(0.9, 1.25), rand(1, 1.35), rand(-0.5, 0.5), { detail: 3, rough: 0.45, moss: 0.6, rx: rand(-0.3, 0.3) });
    }
  }
  // wedge stones standing proud all round the arch, so it reads as a doorway from far off
  for (let i = 0; i <= 14; i++) {
    const t = (i / 14) * Math.PI, z = Math.cos(t) * (A + 0.55), y = Math.sin(t) * (B + 0.55) + 0.35;
    side(z).add(frameMat, D - 0.45 + rand(-0.15, 0.15), y, z, rand(0.75, 0.95), rand(0.8, 1.05), rand(0.8, 1.05), rand(-0.3, 0.3), { detail: 3, rough: 0.3, moss: 0.7, rx: Math.PI / 2 - t });
  }
  const far = new THREE.Group(), near = new THREE.Group();
  farPile.build(far); nearPile.build(near);
  root.add(far, near);

  // the two leaves
  const gate = new THREE.Group();
  gate.position.x = D + 1.35;
  root.add(gate);
  // each leaf is one dressed slab: straight at the seam, curved with the arch, cut into courses
  const leaf = [-1, 1].map((s) => {
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 70, 44);
    const p = g.attributes.position, colors = [];
    for (let i = 0; i < p.count; i++) {
      const th = p.getX(i), v = p.getY(i) + 0.5, u = p.getZ(i) * s + 0.5;    // u: 0 at the seam, 1 at the arch
      const y = v * (B + 0.45);
      const wide = Math.max(0.35, (A + 0.45) * Math.sqrt(Math.max(0, 1 - v * v)));
      const z = 0.045 + u * wide;
      const course = y / 1.45, row = Math.floor(course);
      const joint = Math.min(Math.abs(course - Math.round(course)) * 1.45, Math.abs(((z + (row % 2) * 1.1) / 2.2) % 1 - 0.5) * 2.2);
      const groove = Math.max(0, 1 - joint / 0.09);
      const rough = fbm(y * 1.1, z * 1.1 * s, 3.3, 4) * 0.22 + noise3(y * 0.45, z * 0.45, s * 4) * 0.12;
      p.setXYZ(i, th * 0.8 + (th < 0 ? -rough + groove * 0.13 : 0), y, s * z);
      const shade = (1 - groove * 0.62) * (0.92 + fbm(y * 0.7, z * 0.7, s, 3) * 0.3);
      colors.push(shade, shade, shade);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const slab = new THREE.Mesh(g, leafMat);
    slab.castShadow = slab.receiveShadow = true;
    const holder = new THREE.Group();
    holder.add(slab);
    gate.add(holder);
    return holder;
  });

  // a breath of cold moonlight in the door stone, so it stands out from the torch-lit rock
  leafMat.emissive.setHex(0x161f30);

  // warm light from the deep: a thread of it through the seam, a flood as the leaves part
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d'), r = c.createRadialGradient(64, 68, 0, 64, 68, 58);
  r.addColorStop(0, 'rgba(255,214,140,1)'); r.addColorStop(0.45, 'rgba(255,130,40,.55)'); r.addColorStop(1, 'rgba(255,90,20,0)');
  c.fillStyle = r; c.fillRect(0, 0, 128, 128);
  const shine = new THREE.Mesh(new THREE.PlaneGeometry(A * 2, B * 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  shine.rotation.y = -Math.PI / 2;
  shine.position.set(D + 2.3, B * 0.5, 0);
  root.add(shine);

  // grit shaken loose while the stone moves
  const N = 320, pos = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) {
    const z = rand(-A, A), top = Math.sqrt(Math.max(0, 1 - (z / A) ** 2)) * B + 0.3;
    seeds.push([D - rand(0.1, 1.4), top, z, rand(0, 1), rand(0.6, 1.3)]);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas');                  // soft round grains, not squares
  dot.width = dot.height = 32;
  const d = dot.getContext('2d'), soft = d.createRadialGradient(16, 16, 0, 16, 16, 16);
  soft.addColorStop(0, 'rgba(255,255,255,1)'); soft.addColorStop(1, 'rgba(255,255,255,0)');
  d.fillStyle = soft; d.fillRect(0, 0, 32, 32);
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: 0xb9a284, size: 0.12, transparent: true, opacity: 0.6, depthWrite: false }));
  dust.frustumCulled = false;
  dust.visible = false;
  root.add(dust);

  let k = 0;
  shine.scale.x = 0.035;

  return {
    gate,
    slide(v) {
      k = v;
      const t = Math.min(1, v), e = t * t * (3 - 2 * t);
      const shudder = t > 0 && t < 1 ? Math.sin(t * 140) * 0.045 * (1 - t) : 0;
      leaf.forEach((g, i) => { g.position.z = (i ? 1 : -1) * e * (A + 0.9); g.position.y = Math.abs(shudder); g.visible = t < 1; });
      shine.material.opacity = v < 1 ? 0.62 - e * 0.4 + Math.sin(t * Math.PI) * 0.12 : Math.max(0, 0.22 * (1 - (v - 1) / 0.6));
      shine.visible = shine.material.opacity > 0.01;
      shine.scale.x = Math.min(1, 0.035 + e * 1.2);             // a thread of light at first, then the whole mouth
    },
    tick(time, focusX, camZ) {
      near.visible = camZ < 8.5 || focusX < D - 4;               // never between the camera and the prince
      dust.visible = k > 0 && k < 1.25;
      if (k === 0) shine.material.opacity = 0.62 + Math.sin(time * 2.2) * 0.12;
      if (!dust.visible) return;
      for (let i = 0; i < N; i++) {
        const [x, top, z, p, s] = seeds[i], f = (time * s + p) % 1;
        pos[i * 3] = x; pos[i * 3 + 1] = Math.max(0.05, top * (1 - f * f)); pos[i * 3 + 2] = z + Math.sin(p * 40 + time) * 0.12;
      }
      dustGeo.attributes.position.needsUpdate = true;
    },
  };
}

const leafGeo = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.55, 0.12, 0, 0, 0, 1, 0, 0, -1, 0, 0, 1, -0.55, 0.12, 0], 3));
  g.computeVertexNormals();
  return g;
};

function leaves(root, count, colors, place) {
  const mesh = new THREE.InstancedMesh(leafGeo(), new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), count);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    place(o, i);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, c.setHex(colors[(rand(0, colors.length)) | 0]));
  }
  mesh.receiveShadow = true;
  root.add(mesh);
}

// everything that stays put around the mouth at x = D
export function caveMouth(root, pile, rockMat, D, anim, front = pile, frontMat = rockMat) {
  // stalactites under the lip of the arch
  for (let i = 0; i < 46; i++) {
    const a = rand(0.18, Math.PI - 0.18), z = Math.cos(a) * 8.3, y = Math.sin(a) * 8.3 * 0.9;
    const h = rand(0.35, 1.5) * Math.sin(a);
    // teeth on the camera's side go with that side of the arch
    (z > 1.4 ? front : pile).spike(z > 1.4 ? frontMat : rockMat, D - 0.6 + rand(-0.5, 0.9), y - h * 0.35, z, rand(0.09, 0.3), h, true);
  }
  // scree and broken stone at the foot of the cliff, never on the road
  for (let i = 0; i < 110; i++) {
    const side = rand() < 0.5 ? -1 : 1, s = rand(0.08, 0.45);
    pile.add(rockMat, D - rand(0.3, 6), s * 0.4, side * rand(4.3, 12), s, s * 0.7, s * rand(0.8, 1.3), rand(0, 3), { detail: 1, rough: 0.55 });
  }
  fernsAndShrubs(root, D - 4.5, D - 0.8, [[-10, -4.4], [4.4, 10]], 34, 0xcfe6c0);

  // creepers and roots hanging over the rim
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3a2e1c, roughness: 1 });
  const tips = [];
  for (let i = 0; i < 26; i++) {
    const z = rand(-11, 1.5), top = Math.abs(z) < 9 ? Math.sqrt(1 - (z / 9.6) ** 2) * 9 : rand(6, 11);
    const x = D - rand(0.7, 1.5), len = rand(1.0, Math.abs(z) < 4.5 ? 2.0 : 5);
    const pts = [0, 1, 2, 3, 4].map((k) => new THREE.Vector3(x - Math.sin(k) * 0.14, top - (k / 4) * len, z + Math.sin(k * 1.7 + i) * 0.18));
    const curve = new THREE.CatmullRomCurve3(pts);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.025, 4), stemMat));
    if (i % 4) for (let t = 0.08; t < 1; t += 0.035) tips.push(curve.getPoint(t));
  }
  leaves(root, tips.length, [0x3f6b2a, 0x55812f, 0x2f5622, 0x6f8c34], (o, i) => {
    o.position.copy(tips[i]); o.position.x -= rand(0, 0.12); o.position.z += rand(-0.14, 0.14);
    o.rotation.set(rand(-1, 1), rand(0, 6), rand(-1.6, 1.6));
    o.scale.setScalar(rand(0.08, 0.17));
  });

  // fallen leaves blown against the entrance
  leaves(root, 1400, [0x7a5226, 0x9a6a2c, 0x5c3c1e, 0x6f6a2a, 0x8a4a24], (o) => {
    const near = rand() * rand();
    o.position.set(D - 0.4 - near * 14, rand(0.02, 0.07), rand(-10, 10));
    o.rotation.set(rand(-0.3, 0.3), rand(0, 6), rand(-0.3, 0.3));
    o.scale.setScalar(rand(0.07, 0.16));
  });

  // cold breath of mist at the threshold
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const puff = new THREE.CanvasTexture(cv);
  const mist = [];
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0x9fb4c8, transparent: true, opacity: 0.09, depthWrite: false }));
    s.scale.set(rand(3, 6), rand(1, 2), 1);
    s.userData = { x: D - rand(0, 6), y: rand(0.3, 1), z: rand(-8, 8), p: rand(0, 6) };
    root.add(s); mist.push(s);
  }

  // water dripping from the lip
  const drips = [];
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.8 });
  const dropGeo = new THREE.SphereGeometry(0.035, 6, 6);
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(dropGeo, dropMat), a = rand(0.35, Math.PI - 0.35);
    m.scale.y = 2.6;
    m.userData = { top: Math.sin(a) * 7.2, p: rand(0, 3), v: rand(0.5, 0.9) };
    m.position.set(D - rand(0.4, 1.2), 0, Math.cos(a) * 8);
    root.add(m); drips.push(m);
  }

  // bats wheeling out of the dark
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.09, 0.6, 0.04, 0.05, 0.22, 0, -0.14, 0, 0, 0.09, 0.22, 0, -0.14, 0, 0, -0.09], 3));
  const batMat = new THREE.MeshBasicMaterial({ color: 0x0b0a0e, side: THREE.DoubleSide });
  const bats = [];
  for (let i = 0; i < 9; i++) {
    const bat = new THREE.Group(), l = new THREE.Mesh(wingGeo, batMat), rw = new THREE.Mesh(wingGeo, batMat);
    rw.scale.x = -1; bat.add(l, rw);
    bat.userData = { l, rw, p: rand(0, 6), r: rand(2, 6), y: rand(7.5, 11), v: rand(0.5, 1) };
    root.add(bat); bats.push(bat);
  }

  anim.push((t) => {
    for (const s of mist) { const u = s.userData; s.position.set(u.x + Math.sin(t * 0.2 + u.p) * 0.9, u.y, u.z + Math.sin(t * 0.13 + u.p) * 1.6); }
    for (const m of drips) { const u = m.userData, k = (t * u.v + u.p) % 2.2; m.visible = k < 1; m.position.y = u.top * (1 - k * k); }
    for (const b of bats) {
      const u = b.userData, a = t * u.v + u.p;
      b.position.set(D - 4 + Math.cos(a) * u.r, u.y + Math.sin(a * 2.3) * 0.7, Math.sin(a * 1.3) * u.r);
      b.rotation.y = -a;
      u.l.rotation.z = Math.sin(t * 17 + u.p) * 0.8; u.rw.rotation.z = -u.l.rotation.z;
    }
  });
}

// one dripstone: a ringed, tapering spire. dir -1 hangs from the roof, +1 grows from the floor
function dripstone(pile, mat, x, y, z, r, len, dir = -1) {
  const g = new THREE.CylinderGeometry(0.02, 1, 1, 11, 16, true);
  const p = g.attributes.position, colors = [];
  const bend = rand(-0.12, 0.12);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;                                  // 0 at the root, 1 at the tip
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const rings = 1 + Math.sin(t * len * 9 + x) * 0.09 + fbm(Math.cos(a) * 2 + x, t * len * 2.2, Math.sin(a) * 2 + z, 3) * 0.75;
    const rad = r * (Math.pow(1 - t, 1.5) + 0.06 * (1 - t) + 0.035) * rings;
    p.setXYZ(i, x + Math.cos(a) * rad + bend * t * t * len, y + dir * t * len, z + Math.sin(a) * rad);
    const sh = 0.62 + t * 0.5 + fbm(a * 3, t * len * 4, x, 2) * 0.3;
    colors.push(sh, sh * 0.95, sh * 0.9);
  }
  if (dir < 0) {                                                // mirrored: turn the faces back outwards
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) { const k = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = k; }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  if (!pile.parts.has(mat)) pile.parts.set(mat, []);
  pile.parts.get(mat).push(g);
}

// a folded sheet of flowstone, like a stiff curtain
function drapery(pile, mat, x, y, z, w, h) {
  const g = new THREE.PlaneGeometry(w, h, 40, 10);
  const p = g.attributes.position, colors = [];
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5, v = 0.5 - p.getY(i) / h;      // v: 0 at the roof, 1 at the hem
    const hem = 0.55 + Math.abs(noise3(u * 7 + x, z, 0.3)) * 0.9;
    const fold = Math.sin(u * w * 4.6 + fbm(u * 3, x, 1, 2) * 4) * (0.12 + v * 0.3);
    p.setXYZ(i, x + p.getX(i), y - v * h * hem * Math.max(0, Math.sin(u * Math.PI)) ** 0.35, z + fold);
    const sh = 0.7 + (fold > 0 ? 0.35 : 0) + Math.sin(v * 14 + x) * 0.1;
    colors.push(sh, sh * 0.9, sh * 0.8);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  if (!pile.parts.has(mat)) pile.parts.set(mat, []);
  pile.parts.get(mat).push(g);
}

// The part of the cavern the player actually sees overhead. The high roof is out of frame, so a
// craggy vault comes down along the far side and everything real caves hang from it.
export function caveVault(root, D, end, anim) {
  const vault = photoRock('cliff_side', { tint: 0xb9a793, scale: 0.19, moss: 0.05, rough: 0.78 });
  const drip = photoRock('rock_face_03', { tint: 0xe4cfae, scale: 0.34, moss: 0, rough: 0.42 });
  drip.side = THREE.DoubleSide;
  const pile = new RockPile();
  const lip = (x) => 4.9 + fbm(x * 0.13, 4.2, 1.7, 3) * 2.2;    // height of the front edge along the cave
  const tips = [];

  for (let x = D + 4; x < end; x += 2.1) {
    const h = lip(x);
    // three staggered courses of broken rock: low at the wall, climbing toward the viewer
    pile.add(vault, x + rand(-0.6, 0.6), h + rand(-0.3, 0.4), -14.6 + rand(-0.8, 0.8), rand(1.7, 2.5), rand(1, 1.6), rand(1.6, 2.4), rand(0, 3), { detail: 3, rough: 0.55, rx: rand(-0.4, 0.4) });
    pile.add(vault, x + rand(-0.8, 0.8), h + 1.3 + rand(-0.4, 0.4), -12 + rand(-0.8, 0.8), rand(1.8, 2.6), rand(0.9, 1.5), rand(1.7, 2.5), rand(0, 3), { detail: 3, rough: 0.55, rz: rand(-0.3, 0.3) });
    pile.add(vault, x + rand(-0.8, 0.8), h + 3 + rand(-0.4, 0.6), -9.2 + rand(-0.8, 0.8), rand(2, 2.8), rand(0.9, 1.4), rand(1.8, 2.6), rand(0, 3), { detail: 2, rough: 0.5 });

    // stalactites: one big tooth now and then, crowds of small ones and thin straws round it
    const big = rand() < 0.55;
    if (big) {
      const z = -rand(10.8, 13), len = rand(1.6, 3.4), y = h + 0.7;
      dripstone(pile, drip, x, y, z, rand(0.35, 0.65), len);
      tips.push([x, y - len, z]);
    }
    for (let i = 0; i < 9; i++) {
      const front = rand() < 0.6;
      dripstone(pile, drip, x + rand(-1.3, 1.3), h - 0.25 + (front ? rand(0, 0.5) : 1.2), front ? -rand(12.4, 14.4) : -rand(9.6, 11.6), rand(0.07, 0.22), rand(0.35, 1.5));
    }
    if (rand() < 0.3) drapery(pile, drip, x, h + 0.4, -13.1 - rand(0, 0.6), rand(2, 3.4), rand(1.6, 2.8));
    // and their partners growing up from the floor, behind the path
    if (rand() < 0.5) dripstone(pile, drip, x + rand(-1, 1), 0, -rand(10.6, 12.6), rand(0.25, 0.7), rand(0.8, 2.4), 1);
  }

  // limestone lies in beds: broken ledges stacked along the far wall
  for (let x = D + 3; x < end; x += 2.3) {
    for (let y = 0.5 + rand(0, 0.6); y < lip(x) - 0.4; y += rand(0.75, 1.35)) {
      pile.add(vault, x + rand(-1.2, 1.2), y, -13.9 + y * -0.12 + rand(-0.7, 0.7), rand(1.3, 2.6), rand(0.18, 0.4), rand(1, 1.7), rand(-0.5, 0.5), { detail: 3, rough: 0.5, rz: rand(-0.12, 0.12) });
    }
  }
  // rubble and pebbles shed from the roof, thick by the wall and thin on the path
  for (let i = 0; i < 620; i++) {
    const edge = rand() < 0.75, side = rand() < 0.7 ? -1 : 1;
    const z = side * (edge ? rand(7.6, 11.4) : rand(1.5, 7.6)), s = edge ? rand(0.08, 0.34) * rand(0.5, 1.4) : rand(0.03, 0.09);
    pile.add(vault, rand(D + 2, end), s * 0.3, z, s, s * rand(0.45, 0.8), s * rand(0.7, 1.3), rand(0, 3), { detail: 1, rough: 0.6 });
  }

  // here and there the two have met and made a pillar
  for (let x = D + 9; x < end - 4; x += rand(9, 14)) {
    const z = -rand(11.4, 12.8), h = lip(x) + 1.4;
    dripstone(pile, drip, x, h, z, rand(0.7, 1.05), h * 0.72);
    dripstone(pile, drip, x, 0, z, rand(0.8, 1.2), h * 0.66, 1);
  }
  pile.build(root);

  // cracks in the roof let the sky down in pale shafts
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 128;
  const g = cv.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,.9)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 128);
  const shaftTex = new THREE.CanvasTexture(cv);
  const shafts = [];
  for (let x = D + 15; x < end - 6; x += 23) {
    for (let k = 0; k < 3; k++) {
      const mat = new THREE.MeshBasicMaterial({ map: shaftTex, color: 0x8fb4e8, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2 + k * 0.12, 1.1 + k * 0.55, 10, 20, 1, true), mat);
      m.position.set(x, 4.6, -9.4);
      m.rotation.z = 0.22;
      m.userData.p = x + k;
      root.add(m); shafts.push(m);
    }
  }

  // drops falling from the biggest teeth
  const dropGeo = new THREE.SphereGeometry(0.035, 6, 6), dropMat = new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.85 });
  const drops = tips.filter((_, i) => i % 2 === 0).map(([x, y, z]) => {
    const m = new THREE.Mesh(dropGeo, dropMat);
    m.scale.y = 2.4; m.position.set(x, y, z);
    m.userData = { top: y, p: rand(0, 4), v: rand(0.5, 0.9) };
    root.add(m);
    return m;
  });

  // a low warm glow that walks with the prince, so the vault is never a black lid
  const glow = new THREE.PointLight(0xffb070, 46, 19, 1.5);
  glow.position.set(D + 8, 2.6, -8.2);
  root.add(glow);

  anim.push((t, focusX = D) => {
    glow.position.x = Math.min(Math.max(focusX + 1, D + 6), end);
    glow.intensity = 46 + Math.sin(t * 3.1) * 4;
    for (const s of shafts) s.material.opacity = 0.04 + Math.sin(t * 0.8 + s.userData.p) * 0.012;
    for (const m of drops) { const u = m.userData, k = (t * u.v + u.p) % 2.6; m.visible = k < 1; m.position.y = u.top * (1 - k * k); }
  });
}
