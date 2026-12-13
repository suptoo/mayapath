// Natural 3D characters: sculpted facial anatomy, expressive portrait-painted faces,
// warm subsurface skin lighting, live blinking eyes, and authentic Bengali royal attire.
import * as THREE from 'three';
import { makeArindam, makeDemon } from './heroes.js';
import { makeWitch, makeKing, makeKalodari, makeMayabati } from './cast.js';
import { makeOporup, makeOldMaya, makePirate, makeWarrior } from './folk.js';
import { makeKhokkhos, makeArcher, makeFairy, makeBee, makeCroc } from './beasts.js';

const matCache = new Map();
const headGeoCache = new Map();

// Soft wrap-around subsurface warmth + cool moonlit rim so faces and cloth sit naturally in PBR worlds
function naturalRimAndWrap(shader, isSkin = false) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    vec3 nView = normalize(vNormal);
    vec3 vDir = normalize(vViewPosition);
    float fres = pow(1.0 - clamp(dot(nView, vDir), 0.0, 1.0), ${isSkin ? '2.8' : '3.3'});
    outgoingLight += fres * vec3(${isSkin ? '0.22, 0.24, 0.38' : '0.18, 0.23, 0.40'}) * (0.25 + diffuseColor.rgb * 0.75);
    ${isSkin ? 'outgoingLight += diffuseColor.rgb * vec3(0.08, 0.032, 0.022) * (0.55 + 0.45 * nView.y);' : ''}
    #include <opaque_fragment>`
  );
}

// Backwards-compatible material helper (upgraded from flat 4-band toon to natural physically-lit shading)
export function toon(color, opts = {}) {
  const { kind = 'cloth', ...rest } = opts;
  const key = `${kind}:${color}:${JSON.stringify(rest)}`;
  if (!rest.map && matCache.has(key)) return matCache.get(key);

  const isGold = kind === 'gold' || (!opts.kind && typeof color === 'number' && ((color >> 16) & 255) > 210 && ((color >> 8) & 255) > 155 && (color & 255) < 100);
  const isSteel = kind === 'steel';
  const isSkin = kind === 'skin';
  const isHair = kind === 'hair';

  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: isSteel ? 0.2 : isGold ? 0.26 : isSkin ? 0.56 : isHair ? 0.48 : 0.8,
    metalness: isSteel ? 0.88 : isGold ? 0.82 : isHair ? 0.08 : 0.03,
    ...rest,
  });
  m.onBeforeCompile = (sh) => naturalRimAndWrap(sh, isSkin);
  m.customProgramCacheKey = () => (isSkin ? 'nat-skin-v2' : 'nat-std-v2');
  if (!rest.map) matCache.set(key, m);
  return m;
}

function part(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const ball = (r, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);
const tube = (r0, r1, len, seg = 14) => {
  const g = new THREE.CylinderGeometry(r0, r1, len, seg);
  g.translate(0, -len / 2, 0);
  return g;
};
const lathe = (pts, seg = 22) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const tint = (c, k) => {
  const [r, g, b] = rgb(c);
  const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${cl(r * k)},${cl(g * k)},${cl(b * k)})`;
};

// Sculpted 3D head mesh: cranium volume, cheekbones, eye sockets, tapered jawline, chin & soft lip contour
function headGeometry(shape = 'male') {
  if (headGeoCache.has(shape)) return headGeoCache.get(shape);
  const g = new THREE.SphereGeometry(0.215, 36, 28);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const female = shape === 'female';
  const brute = shape === 'brute';
  const old = shape === 'old';

  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const r = v.length() || 1;
    const nx = v.x / r, ny = v.y / r, nz = v.z / r; // +z is front of face, +y is crown

    // Natural head width & cranium depth instead of a round ball
    let sx = brute ? 0.98 : female ? 0.85 : 0.89;
    let sy = female ? 1.03 : brute ? 0.99 : 1.04;
    let sz = 0.96;

    // Taper temples slightly and sculpt cheekbones
    if (ny > 0.15) {
      sx *= 1 - (ny - 0.15) * 0.06;
    }
    const cheek = Math.exp(-((ny + 0.04) ** 2) / 0.05) * Math.max(0, nz + 0.1);
    sx += cheek * (female ? 0.055 : 0.045);

    // Taper lower face into jawline and chin
    if (ny < 0.02) {
      const t = Math.min(1, (-ny) / 0.95);
      const jawTaper = female ? 0.34 : brute ? 0.16 : 0.25;
      sx *= 1 - t * t * jawTaper;
      if (nz < 0) sz *= 1 - t * 0.16; // tuck back of skull into neck
    }

    // Defined chin projection at front-bottom
    if (nz > 0.25 && ny < -0.42 && ny > -0.92) {
      const chin = Math.exp(-((ny + 0.68) ** 2) / 0.035) * Math.exp(-(nx * nx) / (brute ? 0.18 : 0.09));
      sz += chin * (female ? 0.075 : brute ? 0.11 : 0.09);
      if (old) sy -= chin * 0.02;
    }

    // Gentle brow ridge & recessed eye sockets so light catches cheekbones and brows naturally
    if (nz > 0.45) {
      const brow = Math.exp(-((ny - 0.19) ** 2) / 0.012) * Math.exp(-(nx * nx) / 0.28);
      sz += brow * (brute ? 0.075 : female ? 0.022 : 0.042);

      const eyeDist = Math.min((nx - 0.24) ** 2, (nx + 0.24) ** 2);
      const socket = Math.exp(-((ny - 0.05) ** 2) / 0.014) * Math.exp(-eyeDist / 0.03);
      sz -= socket * 0.036;

      // Subtle lip volume
      const lips = Math.exp(-((ny + 0.36) ** 2) / 0.012) * Math.exp(-(nx * nx) / 0.045);
      sz += lips * (female ? 0.042 : 0.03);
    }

    p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
  }
  g.computeVertexNormals();
  headGeoCache.set(shape, g);
  return g;
}

// High-resolution portrait face texture (1024x512): multi-tone skin shading, expressive irises, eyelashes, sculpted lips & Bengali marks
function faceTexture(spec) {
  const W = 1024, H = 512;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');

  // Base skin tone
  g.fillStyle = hex(spec.skin);
  g.fillRect(0, 0, W, H);

  const cx = 256; // u = 0.25 -> front (+Z) of sphere
  const female = !!spec.female;
  const monster = !!spec.monster;
  const old = !!spec.old;

  // 1. Soft facial illumination & subsurface warmth gradients
  const glow = g.createRadialGradient(cx, 220, 12, cx, 236, 175);
  glow.addColorStop(0, 'rgba(255, 244, 228, 0.24)');
  glow.addColorStop(0.58, 'rgba(255, 225, 198, 0.07)');
  glow.addColorStop(1, 'rgba(38, 14, 10, 0.18)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  // Forehead highlight & lower jaw ambient shadow
  const jawShade = g.createLinearGradient(0, 310, 0, H);
  jawShade.addColorStop(0, 'rgba(40, 16, 12, 0)');
  jawShade.addColorStop(1, 'rgba(32, 12, 10, 0.26)');
  g.fillStyle = jawShade;
  g.fillRect(0, 310, W, H - 310);

  // Smooth high-res painted hairline & side-parted waves (eliminates 3D polygon sawtooth on forehead)
  if (spec.hair !== 'none' && !spec.turban) {
    const hCol = hex(spec.hairColor ?? 0x15100f);
    g.fillStyle = hCol;
    g.fillRect(0, 0, W, 126);
    g.beginPath();
    g.moveTo(0, 124);
    // Graceful parted Bengali hairline curve across front forehead (cx = 256)
    g.lineTo(cx - 128, 196);
    g.quadraticCurveTo(cx - 88, 152, cx - 42, 154);
    g.quadraticCurveTo(cx - 10, 156, cx, female ? 142 : 150); // subtle center/parting peak
    g.quadraticCurveTo(cx + 10, 156, cx + 42, 154);
    g.quadraticCurveTo(cx + 88, 152, cx + 128, 196);
    g.lineTo(W, 124);
    g.lineTo(W, 0);
    g.lineTo(0, 0);
    g.closePath();
    g.fill();
  }

  // Rosy cheek warmth (subsurface blush)
  if (!monster) {
    for (const s of [-1, 1]) {
      const bx = cx + s * 64, by = 282;
      const blush = g.createRadialGradient(bx, by, 4, bx, by, 44);
      blush.addColorStop(0, female ? 'rgba(212, 74, 88, 0.28)' : 'rgba(186, 78, 62, 0.14)');
      blush.addColorStop(1, 'rgba(212, 74, 88, 0)');
      g.fillStyle = blush;
      g.beginPath(); g.arc(bx, by, 44, 0, Math.PI * 2); g.fill();
    }
  }

  // Soft nose bridge highlight (complements 3D nose mesh without painted nostril dots below it)
  const noseHi = g.createLinearGradient(cx - 10, 240, cx + 10, 240);
  noseHi.addColorStop(0, 'rgba(0,0,0,0.05)');
  noseHi.addColorStop(0.5, 'rgba(255,248,236,0.2)');
  noseHi.addColorStop(1, 'rgba(0,0,0,0.06)');
  g.fillStyle = noseHi;
  g.fillRect(cx - 8, 246, 16, 48);

  // 2. Expressive lotus-shaped Bengali eyes (পদ্ম-আঁখি) — natural 1-eye-width spacing & calm heroic lid framing
  const ey = 252;
  const eyeSep = bruteEye(spec) ? 65 : female ? 58 : 61;
  for (const s of [-1, 1]) {
    const ex = cx + s * eyeSep;
    const ew = female ? 38 : monster ? 39 : 37;
    const ehTop = old ? 14 : female ? 19 : 16.5;
    const ehBot = old ? 10 : female ? 13 : 11.5;

    // Soft eye-socket warm shadow
    const sock = g.createRadialGradient(ex, ey - 2, 8, ex, ey - 4, 44);
    sock.addColorStop(0, 'rgba(52, 20, 16, 0.22)');
    sock.addColorStop(1, 'rgba(52, 20, 16, 0)');
    g.fillStyle = sock;
    g.beginPath(); g.arc(ex, ey - 3, 44, 0, Math.PI * 2); g.fill();

    // Upper eyelid crease
    g.strokeStyle = 'rgba(48, 18, 14, 0.36)';
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - s * (ew * 0.8), ey - ehTop * 0.42);
    g.quadraticCurveTo(ex, ey - ehTop * 1.42, ex + s * (ew * 0.88), ey - ehTop * 0.32);
    g.stroke();

    // Eye almond path (clipped for sclera, iris, pupil, and upper-lid shadow)
    const eyePath = () => {
      g.beginPath();
      g.moveTo(ex - ew, ey + 2);
      g.bezierCurveTo(ex - ew * 0.45, ey - ehTop, ex + ew * 0.45, ey - ehTop, ex + ew, ey - 1);
      g.bezierCurveTo(ex + ew * 0.42, ey + ehBot, ex - ew * 0.45, ey + ehBot, ex - ew, ey + 2);
      g.closePath();
    };

    g.save();
    eyePath();
    g.clip();

    // Sclera (warm ivory-white, never harsh neon white)
    g.fillStyle = monster ? '#ffe46b' : '#fbf6ee';
    g.fillRect(ex - ew - 4, ey - ehTop - 4, ew * 2 + 8, ehTop + ehBot + 8);

    // Larger, calm iris cradled slightly by upper & lower lids (eliminates "startled" white-ring look)
    const ir = monster ? 15.5 : female ? 17.5 : 16.2;
    const iy = ey - 1.5;
    const irisColors = spec.iris || (monster ? ['#ff9a1f', '#b80c14', '#2e0205'] : ['#8a4b24', '#4b2410', '#1a0b05']);
    g.fillStyle = irisColors[2]; // outer limbal ring
    g.beginPath(); g.arc(ex, iy, ir, 0, Math.PI * 2); g.fill();

    const ig = g.createRadialGradient(ex - 2, iy + 3, 2, ex, iy, ir - 1.5);
    ig.addColorStop(0, irisColors[0]);
    ig.addColorStop(0.65, irisColors[1]);
    ig.addColorStop(1, irisColors[2]);
    g.fillStyle = ig;
    g.beginPath(); g.arc(ex, iy, ir - 1.6, 0, Math.PI * 2); g.fill();

    // Subtle iris radial fibers
    g.strokeStyle = 'rgba(255, 224, 178, 0.16)';
    g.lineWidth = 1.1;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(ex + Math.cos(a) * 4, iy + Math.sin(a) * 4);
      g.lineTo(ex + Math.cos(a) * (ir - 2.5), iy + Math.sin(a) * (ir - 2.5));
      g.stroke();
    }

    // Velvet pupil
    g.fillStyle = monster ? '#240003' : '#0d0705';
    if (monster) {
      g.beginPath(); g.ellipse(ex, iy, 4.4, 10.5, 0, 0, Math.PI * 2); g.fill();
    } else {
      g.beginPath(); g.arc(ex, iy, female ? 6.8 : 6.2, 0, Math.PI * 2); g.fill();
    }

    // Upper-lid AO shadow cast across top of eyeball
    const lidAO = g.createLinearGradient(0, ey - ehTop, 0, ey + 2);
    lidAO.addColorStop(0, 'rgba(20, 8, 8, 0.56)');
    lidAO.addColorStop(0.55, 'rgba(20, 8, 8, 0.14)');
    lidAO.addColorStop(1, 'rgba(20, 8, 8, 0)');
    g.fillStyle = lidAO;
    g.fillRect(ex - ew - 2, ey - ehTop - 2, ew * 2 + 4, ehTop + 6);

    // Dual crisp catchlights
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(ex + 5.2, iy - 4.0, female ? 3.8 : 3.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255, 245, 225, 0.78)';
    g.beginPath(); g.arc(ex - 4.5, iy + 4.2, 1.8, 0, Math.PI * 2); g.fill();
    g.restore();

    // Kohl eyeliner (কাজল)
    g.strokeStyle = '#140a09';
    g.lineWidth = female ? 5.0 : 4.2;
    g.beginPath();
    g.moveTo(ex - ew, ey + 2);
    g.bezierCurveTo(ex - ew * 0.45, ey - ehTop, ex + ew * 0.45, ey - ehTop, ex + ew, ey - 1);
    g.stroke();

    // Lower soft kohl rim
    g.strokeStyle = female ? 'rgba(20, 10, 10, 0.72)' : 'rgba(28, 14, 12, 0.45)';
    g.lineWidth = female ? 2.5 : 2.0;
    g.beginPath();
    g.moveTo(ex - ew * 0.75, ey + 3);
    g.quadraticCurveTo(ex, ey + ehBot, ex + ew, ey - 1);
    g.stroke();

    // Traditional Bengali kohl tail wing
    g.strokeStyle = '#140a09';
    g.lineWidth = female ? 4.0 : 3.2;
    g.beginPath();
    g.moveTo(ex + s * (ew - 2), ey);
    g.quadraticCurveTo(ex + s * (ew + 9), ey - 3, ex + s * (ew + (female ? 16 : 10)), ey - (female ? 10 : 6));
    g.stroke();

    // Feathered outer eyelashes for female characters
    if (female) {
      g.lineWidth = 2.2;
      for (const [t, lift, out] of [[0.55, 8, 5], [0.75, 10, 8], [0.92, 9, 11]]) {
        const lx = ex + s * (ew * t), ly = ey - ehTop * (1 - t * 0.42);
        g.beginPath();
        g.moveTo(lx, ly);
        g.quadraticCurveTo(lx + s * (out * 0.5), ly - lift * 0.7, lx + s * out, ly - lift);
        g.stroke();
      }
    }

    // 3. Natural full eyebrows positioned closer to eyes (noble & composed, never surprised)
    const browCol = old ? '#dedad2' : spec.browColor || '#180d09';
    g.fillStyle = browCol;
    g.beginPath();
    if (monster || spec.frown) {
      const innerY = ey - (monster ? 18 : 22), archY = ey - (monster ? 36 : 32), tailY = ey - (monster ? 26 : 23);
      g.moveTo(ex - s * 36, innerY + 5);
      g.quadraticCurveTo(ex + s * 4, archY - 7, ex + s * 46, tailY);
      g.quadraticCurveTo(ex + s * 4, archY + 4, ex - s * 36, innerY - 5);
    } else {
      const innerY = ey - (female ? 25 : 22), archY = ey - (female ? 35 : 29), tailY = ey - (female ? 24 : 21);
      g.moveTo(ex - s * 36, innerY + (female ? 3.2 : 5));
      g.quadraticCurveTo(ex + s * 6, archY - (female ? 4.5 : 5.5), ex + s * 45, tailY);
      g.quadraticCurveTo(ex + s * 6, archY + (female ? 3.2 : 4.5), ex - s * 36, innerY - (female ? 3.5 : 5));
    }
    g.closePath();
    g.fill();
  }

  // 4. Bridal / Royal Bengali Chandan Kalka (চন্দন কল্কা) & Bindi / Tilak
  if (spec.kalka) {
    for (const s of [-1, 1]) {
      const dots = [[16, 198, 3.2, '#fff9eb'], [30, 194, 2.7, '#d41936'], [44, 192, 2.5, '#fff9eb'], [58, 194, 2.2, '#fff9eb'], [72, 199, 2.0, '#d41936'], [84, 206, 1.8, '#fff9eb']];
      for (const [dx, dy, r, col] of dots) {
        g.fillStyle = col;
        g.beginPath(); g.arc(cx + s * dx, dy, r, 0, Math.PI * 2); g.fill();
      }
    }
  }
  if (spec.bindi) {
    const br = spec.bindi * 1.45;
    g.fillStyle = '#f6c945';
    g.beginPath(); g.arc(cx, 206, br + 2.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = monster ? '#6e128a' : '#c8102e';
    g.beginPath(); g.arc(cx, 206, br, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff5d6';
    g.beginPath(); g.arc(cx, 206 - br - 4.5, 2.3, 0, Math.PI * 2); g.fill();
  }
  if (spec.tilak) {
    g.strokeStyle = '#f8ebd0';
    g.lineWidth = 4.2;
    g.beginPath();
    g.moveTo(cx - 6.5, 174);
    g.lineTo(cx - 4.5, 204);
    g.quadraticCurveTo(cx, 211, cx + 4.5, 204);
    g.lineTo(cx + 6.5, 174);
    g.stroke();
    g.fillStyle = '#c81428';
    g.beginPath();
    g.moveTo(cx, 182);
    g.quadraticCurveTo(cx + 4.2, 198, cx, 204);
    g.quadraticCurveTo(cx - 4.2, 198, cx, 182);
    g.fill();
  }

  // 5. Well-proportioned Natural Lips (wider, closer to nose for balanced heroic/graceful jaw)
  const my = 326;
  if (spec.mouth === 'fangs') {
    g.fillStyle = '#260306';
    g.beginPath(); g.ellipse(cx, my + 8, 70, 28, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#750c18'; g.lineWidth = 6; g.stroke();
    for (const [dx, h] of [[-46, 30], [-18, 16], [18, 16], [46, 30]]) {
      const tg = g.createLinearGradient(0, my - 14, 0, my - 14 + h);
      tg.addColorStop(0, '#e8d7b4'); tg.addColorStop(1, '#fffdf5');
      g.fillStyle = tg;
      g.beginPath();
      g.moveTo(cx + dx - 9, my - 14);
      g.lineTo(cx + dx, my - 14 + h);
      g.lineTo(cx + dx + 9, my - 14);
      g.closePath();
      g.fill();
    }
  } else {
    const mw = female ? 39 : 44;
    const smile = spec.frown ? -5 : female ? 5.5 : 4;
    const upperCol = spec.lips || (female ? '#a8233c' : '#8c453a');
    const lowerCol = spec.lipsLo || (female ? '#cc3752' : '#a65a4c');

    // Lower lip
    g.fillStyle = lowerCol;
    g.beginPath();
    g.moveTo(cx - mw, my - smile * 0.35);
    g.quadraticCurveTo(cx, my + (female ? 20 : 16) + smile * 0.35, cx + mw, my - smile * 0.35);
    g.quadraticCurveTo(cx, my + 1.5 + smile * 0.25, cx - mw, my - smile * 0.35);
    g.fill();

    // Upper lip with Cupid's bow
    g.fillStyle = upperCol;
    g.beginPath();
    g.moveTo(cx - mw, my - smile * 0.35);
    g.quadraticCurveTo(cx - mw * 0.45, my - (female ? 12 : 9), cx - 7, my - (female ? 10 : 7.5));
    g.quadraticCurveTo(cx, my - (female ? 6.5 : 5), cx + 7, my - (female ? 10 : 7.5));
    g.quadraticCurveTo(cx + mw * 0.45, my - (female ? 12 : 9), cx + mw, my - smile * 0.35);
    g.quadraticCurveTo(cx, my + 1.5 + smile * 0.4, cx - mw, my - smile * 0.35);
    g.fill();

    // Soft lip parting line
    g.strokeStyle = 'rgba(36, 10, 12, 0.52)';
    g.lineWidth = 2.3;
    g.beginPath();
    g.moveTo(cx - mw - 2, my - smile * 0.4);
    g.quadraticCurveTo(cx, my + 2 + smile * 0.5, cx + mw + 2, my - smile * 0.4);
    g.stroke();

    // Subtle moisture highlight on lower lip
    g.fillStyle = female ? 'rgba(255, 235, 238, 0.36)' : 'rgba(255, 230, 218, 0.18)';
    g.beginPath();
    g.ellipse(cx + 2, my + (female ? 8 : 6.5), female ? 13 : 11, 2.8, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Painted mustache & wisdom lines
  if (spec.mustache) {
    g.fillStyle = spec.mustache;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, my - 13);
      g.quadraticCurveTo(cx + s * 28, my - 21, cx + s * 58, my - 3);
      g.quadraticCurveTo(cx + s * 72, my + 3, cx + s * 74, my - 10);
      g.quadraticCurveTo(cx + s * 56, my + 12, cx + s * 28, my - 4);
      g.quadraticCurveTo(cx + s * 10, my - 6, cx, my - 8);
      g.closePath();
      g.fill();
    }
  }
  if (old) {
    g.strokeStyle = 'rgba(42, 18, 12, 0.22)';
    g.lineWidth = 2.5;
    for (const y of [146, 162]) {
      g.beginPath(); g.moveTo(cx - 58, y); g.quadraticCurveTo(cx, y - 9, cx + 58, y); g.stroke();
    }
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx + s * 20, 304);
      g.quadraticCurveTo(cx + s * 42, 326, cx + s * 38, 354);
      g.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function bruteEye(spec) {
  return spec.bulk && spec.bulk >= 1.25;
}

// Rich woven Bengali jamdani/banarasi/dhoti cloth with zari gold border
function clothTexture(base, border, stripes, rich = false) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = hex(base);
  g.fillRect(0, 0, 512, 256);

  // Subtle woven cotton/silk crosshatch
  g.fillStyle = 'rgba(255,255,255,0.045)';
  for (let y = 0; y < 256; y += 4) g.fillRect(0, y, 512, 1);
  g.fillStyle = 'rgba(0,0,0,0.07)';
  if (stripes) {
    for (let x = 0; x < 512; x += stripes * 2) g.fillRect(x, 0, 4, 200);
  }

  // Small golden jamdani buti motifs on royal saris & tunics
  if (rich) {
    g.fillStyle = 'rgba(246, 201, 69, 0.38)';
    for (let y = 26; y < 185; y += 38) {
      for (let x = (y % 76 ? 24 : 0) + 16; x < 512; x += 48) {
        g.beginPath();
        g.moveTo(x, y - 5); g.lineTo(x + 5, y); g.lineTo(x, y + 5); g.lineTo(x - 5, y);
        g.closePath(); g.fill();
      }
    }
  }

  // Ornate woven border (পাড়) with zari gold temple motifs (কল্কা/মন্দির পাড়)
  g.fillStyle = hex(border);
  g.fillRect(0, 196, 512, 60);
  g.fillStyle = '#f6c945';
  g.fillRect(0, 196, 512, 4);
  g.fillRect(0, 248, 512, 3);
  for (let x = 0; x < 512; x += 24) {
    // Temple triangle row along top of border
    g.beginPath();
    g.moveTo(x, 196); g.lineTo(x + 12, 184); g.lineTo(x + 24, 196);
    g.closePath(); g.fill();
    // Inner diamond zari weave
    g.beginPath();
    g.moveTo(x + 12, 208); g.lineTo(x + 20, 222); g.lineTo(x + 12, 236); g.lineTo(x + 4, 222);
    g.closePath(); g.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export const LOOKS = {
  arindam:  { skin: 0xd59668, cloth: 0xf5eedc, border: 0xb81422, top: 0x1c4a9c, sash: 0xc41425, hair: 'prince', hairColor: 0x171110, crown: 0xf6c945, cape: 0xa81020, tilak: true, weapon: 'sword', jewels: true, rich: true, pauldrons: true },
  oporup:   { skin: 0xcf9164, cloth: 0xf4ecda, border: 0x1b6b46, top: 0x1b7448, sash: 0xf0c242, hair: 'prince', hairColor: 0x161110, rich: true },
  oldmaya:  { skin: 0xc89670, cloth: 0xdcd2f0, border: 0x523075, top: 0xd0c4e8, hair: 'bun', hairColor: 0xe2dfd8, sari: true, female: true, old: true, weapon: 'staff', hunch: 0.2 },
  mayabati: { skin: 0xe3a97c, cloth: 0xc61226, border: 0x7a0816, top: 0xa60e26, hair: 'princess', hairColor: 0x140d0e, sari: true, female: true, bindi: 6, kalka: true, nosePin: true, crown: 0xf6c945, jewels: true, lips: '#b01c38', lipsLo: '#d63a56', shankha: true, rich: true },
  demon:    { skin: 0xb2301d, cloth: 0x1e1510, border: 0xc9a227, top: null, sash: 0xd59b1f, hair: 'wild', horns: true, crown: 0xd59b1f, monster: true, mouth: 'fangs', mustache: '#120a0a', weapon: 'gada', scale: 2.0, bulk: 1.38, belly: true, ears: true, jewels: true },
  warrior:  { skin: 0x947e76, cloth: 0x2c2432, border: 0x8a0f1c, top: 0x484254, sash: 0x8a0f1c, hair: 'short', turban: 0x625a72, frown: true, mustache: '#160d0c', weapon: 'sword', shield: true, pauldrons: true },
  khokkhos: { skin: 0x7d8f38, cloth: 0x6b2d17, border: 0x2e1208, top: null, hair: 'wild', hairColor: 0x361307, horns: true, monster: true, mouth: 'fangs', weapon: 'claw', scale: 0.88, bulk: 1.18, hunch: 0.42, ears: true },
  witch:    { skin: 0x92b07e, cloth: 0x2c123c, border: 0x721c96, top: 0x3c1654, hair: 'flow', hairColor: 0xc5bfd4, sari: true, female: true, monster: true, iris: ['#a8ff4a', '#4a9a18', '#142a06'], mouth: 'fangs', weapon: 'staff', hat: 0x1c0c2a, scale: 1.45, bindi: 6 },
  king:     { skin: 0xbd845b, cloth: 0xf6c945, border: 0x8a0f1c, top: 0x76102e, sash: 0xf6c945, hair: 'short', crown: 0xffc424, cape: 0x4c0b5c, beard: 0x221612, mustache: '#221612', frown: true, weapon: 'sword', jewels: true, pauldrons: true, rich: true, scale: 1.55, bulk: 1.24 },
  pirate:   { skin: 0xb47b4c, cloth: 0x26324c, border: 0x8a0f1c, top: 0xdad0be, sash: 0xc4121f, hair: 'short', turban: 0xc4121f, frown: true, mustache: '#1a0d08', weapon: 'sword' },
  kalodari: { skin: 0xac734c, cloth: 0x181822, border: 0xc9a227, top: 0x620e1a, sash: 0xf6c945, hair: 'flow', hat: 0x14101a, beard: 0x0e0c12, mustache: '#0e0c12', frown: true, cape: 0x14101a, weapon: 'sword', scale: 1.6, bulk: 1.28, jewels: true, pauldrons: true },
  archer:   { skin: 0xbc855c, cloth: 0x6a5a30, border: 0x2e4a1a, top: 0x2f5a30, sash: 0x8a5a2a, hair: 'bun', turban: 0x7a3a1a, weapon: 'bow' },
  fairy:    { skin: 0xf2ccc4, cloth: 0xf7c0e6, border: 0x8f3eb8, top: 0xea96d6, hair: 'princess', hairColor: 0x3b1558, sari: true, female: true, iris: ['#8cf2ff', '#4b68d8', '#1c1648'], ghost: true, wings: 0xa6eeff, crown: 0xdff4ff, bindi: 5, kalka: true, lips: '#c4366e', lipsLo: '#e45c92', scale: 0.96, rich: true },
};

function animateCreature(rig, dt, s) {
  rig.phase += dt;
  const p = rig.phase;
  const dead = s.dead >= 0 ? Math.min(s.dead / 0.5, 1) : 0;
  if (rig.kind === 'bee') {
    rig.wings.forEach((w, i) => { w.rotation.z = dead ? 0 : (i ? -1 : 1) * Math.sin(p * 70) * 0.7; });
    rig.body.position.y = dead ? 1.15 - dead * 0.9 : 1.15 + Math.sin(p * 6) * 0.1;
    rig.body.rotation.set((s.windup > 0 ? -s.windup * 0.5 : 0) + (s.attack >= 0 ? 0.6 : 0), 0, dead * 2.6);
    rig.tail.rotation.x = s.windup > 0 ? -s.windup * 0.9 : 0;
  } else {
    const open = s.windup > 0 ? s.windup : s.attack >= 0 ? 1 - s.attack : 0.08;
    rig.upper.rotation.x = -open * 0.55;
    rig.lower.rotation.x = open * 0.35;
    rig.tail.rotation.y = Math.sin(p * 4) * 0.45;
    rig.feet.forEach((f, i) => { f.rotation.x = s.speed > 0.2 ? Math.sin(p * 10 + i * 2) * 0.6 : 0; });
    rig.body.rotation.z = dead * Math.PI;
  }
}

export function makeCharacter(key) {
  if (key === 'bee') return makeBee();
  if (key === 'crocodile') return makeCroc();
  if (key === 'arindam') return makeArindam(LOOKS.arindam);
  if (key === 'demon') return makeDemon(LOOKS.demon);
  if (key === 'witch') return makeWitch(LOOKS.witch);
  if (key === 'king') return makeKing(LOOKS.king);
  if (key === 'kalodari') return makeKalodari(LOOKS.kalodari);
  if (key === 'mayabati') return makeMayabati(LOOKS.mayabati);
  if (key === 'oporup') return makeOporup(LOOKS.oporup);
  if (key === 'oldmaya') return makeOldMaya(LOOKS.oldmaya);
  if (key === 'pirate') return makePirate(LOOKS.pirate);
  if (key === 'warrior') return makeWarrior(LOOKS.warrior);
  if (key === 'khokkhos') return makeKhokkhos(LOOKS.khokkhos);
  if (key === 'archer') return makeArcher(LOOKS.archer);
  if (key === 'fairy') return makeFairy(LOOKS.fairy);
  const spec = LOOKS[key];
  const bulk = spec.bulk || 1;
  const female = !!spec.female;
  const root = new THREE.Group();
  const body = group(root);

  const skin = toon(spec.skin, { kind: 'skin' });
  const cloth = toon(0xffffff, { kind: 'cloth', map: clothTexture(spec.cloth, spec.border, spec.sari ? 0 : 16, spec.rich), side: THREE.DoubleSide });
  const gold = toon(0xf6c945, { kind: 'gold', emissive: 0x2c1e00 });
  const ruby = toon(0xc81228, { kind: 'gold', metalness: 0.35, roughness: 0.18, emissive: 0x380008 });
  const hairMat = toon(spec.hairColor ?? 0x15100f, { kind: 'hair' });
  const topMat = spec.top != null ? toon(spec.top, { kind: 'cloth' }) : skin;
  const shoeMat = toon(spec.monster ? 0x3b2218 : 0x7c2218, { roughness: 0.55 });

  const hips = group(body, 0, 0.9, 0);

  // Legs & sculpted royal Bengali Nagra (নাগরা) curled-toe footwear
  const legs = [-1, 1].map((s) => {
    const hip = group(hips, s * (female ? 0.11 : 0.13) * bulk, 0, 0);
    part(hip, tube((female ? 0.098 : 0.11) * bulk, 0.082, 0.44), spec.sari ? skin : cloth);
    const knee = group(hip, 0, -0.43, 0);
    part(knee, tube(0.078, 0.052, 0.42), skin);
    const foot = group(knee, 0, -0.43, 0.05);
    part(foot, ball(0.085, 14, 10), shoeMat).scale.set(0.82, 0.48, 1.55);
    if (!spec.monster) {
      // Curled Nagra toe tip & gold trim
      const tip = part(foot, new THREE.ConeGeometry(0.028, 0.09, 8), gold, 0, 0.025, 0.135);
      tip.rotation.x = -0.55;
      part(knee, new THREE.TorusGeometry(0.062, 0.013, 8, 18).rotateX(Math.PI / 2), gold, 0, -0.36, 0);
    }
    return { hip, knee };
  });

  // Lower garment: graceful flared sari skirt or pleated Bengali dhoti
  if (spec.sari) {
    part(hips, lathe([[0.38, -0.83], [0.31, -0.56], [0.25, -0.26], [0.215, 0], [0.165, 0.15]]), cloth);
    // Front sari pleats (কুঁচি)
    const pleats = part(hips, new THREE.BoxGeometry(0.12, 0.78, 0.045), cloth, 0, -0.42, 0.25);
    pleats.rotation.x = -0.11;
  } else {
    part(hips, lathe([[0.25 * bulk, -0.32], [0.275 * bulk, -0.14], [0.205 * bulk, 0.02], [0.175 * bulk, 0.13]]), cloth);
    const pleat = part(hips, new THREE.BoxGeometry(0.13, 0.52, 0.048), cloth, 0, -0.25, 0.23 * bulk); // ধুতির কোঁচা
    pleat.rotation.x = -0.12;
  }

  // Torso with distinct male/female proportions
  const spine = group(hips, 0, 0.06, 0);
  const torsoPts = female
    ? [[0.001, 0], [0.148, 0.03], [0.142, 0.19], [0.198, 0.38], [0.176, 0.53], [0.072, 0.6], [0.001, 0.61]]
    : [[0.001, 0], [0.165, 0.02], [0.185, 0.22], [0.245, 0.43], [0.21, 0.56], [0.082, 0.61], [0.001, 0.62]];
  const chest = part(spine, lathe(torsoPts), topMat);
  chest.scale.set((female ? 1.02 : 1.12) * bulk, 1, (female ? 0.84 : 0.78) * bulk);
  if (female) {
    // Subtle feminine bust & gold-trimmed blouse bodice
    for (const s of [-1, 1]) part(spine, ball(0.078, 14, 12), topMat, s * 0.068, 0.39, 0.105).scale.set(1, 0.92, 0.88);
  }
  if (spec.belly) part(spine, ball(0.2 * bulk), skin, 0, 0.15, 0.08);

  // Royal shoulder pauldrons & chest embroidery for warriors/princes/kings (no protruding chest spheres)
  if (spec.pauldrons) {
    for (const s of [-1, 1]) {
      const pld = part(spine, new THREE.SphereGeometry(0.112 * bulk, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), gold, s * 0.285 * bulk, 0.49, 0);
      pld.rotation.z = -s * 0.45;
    }
  }

  if (spec.sash != null) {
    const sashMat = toon(spec.sash);
    const bellyR = spec.belly ? 0.24 : 0;
    const sash = part(spine, new THREE.TorusGeometry(((female ? 0.165 : 0.19) + bellyR * 0.35) * bulk, 0.036, 10, 24).rotateX(Math.PI / 2), sashMat, 0, 0.055, spec.belly ? 0.035 : 0);
    sash.scale.z = spec.belly ? 0.96 : 0.82;
    if (!spec.belly) {
      part(spine, ball(0.042, 10, 8), gold, 0, 0.055, 0.165 * bulk); // belt clasp
    }
    if (!spec.pauldrons && !spec.belly) {
      const drape = part(spine, new THREE.BoxGeometry(0.1, 0.64, 0.032), sashMat, 0.02, 0.31, 0.185 * bulk);
      drape.rotation.z = 0.62;
    }
  }

  let anchalTrail = null;
  if (spec.sari) {
    const anchal = part(spine, new THREE.BoxGeometry(0.17, 0.62, 0.036), cloth, 0.01, 0.31, 0.165);
    anchal.rotation.set(-0.08, 0, -0.52);
    anchalTrail = part(spine, new THREE.BoxGeometry(0.22, 0.72, 0.03), cloth, 0.14, 0.16, -0.18);
    anchalTrail.rotation.set(0.16, 0, 0.08);
  }

  if (spec.jewels) {
    // Layered Bengali royal Kanthahar (গলার হার) seated cleanly on collarbone
    const nr = (female ? 0.115 : 0.13) * bulk;
    part(spine, new THREE.TorusGeometry(nr, 0.015, 8, 24).rotateX(Math.PI / 2 - 0.55), gold, 0, 0.54, 0.03);
    if (!spec.belly) {
      part(spine, new THREE.TorusGeometry(nr + 0.03, 0.012, 8, 24).rotateX(Math.PI / 2 - 0.62), gold, 0, 0.48, 0.05);
      part(spine, ball(0.022, 10, 8), ruby, 0, 0.46, (female ? 0.155 : 0.17) * bulk);
    }
  }

  let capeMesh = null;
  if (spec.cape != null) {
    capeMesh = part(
      spine,
      new THREE.CylinderGeometry(0.2 * bulk, 0.46 * bulk, 1.18, 18, 4, true, Math.PI * 0.62, Math.PI * 0.76),
      toon(spec.cape, { side: THREE.DoubleSide, roughness: 0.72 }),
      0, -0.04, -0.01
    );
    capeMesh.rotation.x = 0.12;
  }

  const wings = [];
  if (spec.wings != null) {
    const wingMat = new THREE.MeshPhysicalMaterial({
      color: spec.wings, emissive: spec.wings, emissiveIntensity: 0.35,
      transparent: true, opacity: 0.58, roughness: 0.15, depthWrite: false, side: THREE.DoubleSide,
    });
    for (const s of [-1, 1]) {
      const pivot = group(spine, s * 0.09, 0.43, -0.16);
      for (const [y, r, len, rot] of [[0.15, 0.21, 2.25, 0.52], [-0.18, 0.14, 1.7, -0.46]]) {
        const w = part(pivot, ball(r, 16, 12), wingMat, s * r * len, y, -0.02);
        w.scale.set(len, 0.88, 0.05);
        w.rotation.z = s * rot;
        w.castShadow = false;
      }
      wings.push(pivot);
    }
  }

  // Head, sculpted nose, blinking eyelids, ears, jewelry & natural hair
  const neck = group(spine, 0, 0.61, 0);
  part(neck, tube(0.064, 0.074, 0.14), skin, 0, 0.11, -0.01);
  const head = group(neck, 0, 0.185, 0);

  const headShape = spec.old ? 'old' : female ? 'female' : spec.bulk >= 1.24 ? 'brute' : 'male';
  part(head, headGeometry(headShape), toon(0xffffff, { kind: 'skin', map: faceTexture(spec) }));

  // Sculpted 3D nose seamlessly blended with face skin (aligned with ey=252, my=326)
  const nose = group(head, 0, -0.024, 0.192);
  const bridge = part(nose, new THREE.CylinderGeometry(0.01, 0.018, 0.062, 10), skin, 0, 0.016, 0.003);
  bridge.rotation.x = -0.3;
  bridge.scale.set(0.82, 1, 1.1);
  const tipR = female ? 0.017 : headShape === 'brute' ? 0.025 : 0.02;
  part(nose, ball(tipR, 12, 10), skin, 0, -0.015, 0.015).scale.set(1.06, 0.86, 1.08);
  if (spec.nosePin) {
    part(nose, ball(0.007, 8, 6), gold, -0.019, -0.014, 0.015);
  }

  // Live blinking upper eyelids (aligned with wider eyeSep and equator ey=252)
  const eyelids = [];
  if (!spec.monster) {
    const lidGeo = new THREE.SphereGeometry(0.036, 12, 8, 0, Math.PI, 0, Math.PI * 0.52);
    for (const s of [-1, 1]) {
      const lid = part(head, lidGeo, skin, s * (female ? 0.07 : 0.074), 0.004, 0.172);
      lid.scale.set(1.15, 0.82, 0.62);
      lid.rotation.x = -1.42; // tucked cleanly inside skull until blink
      lid.castShadow = false;
      eyelids.push(lid);
    }
  }

  // Sculpted ears + Jhumka / Kundal earrings
  for (const s of [-1, 1]) {
    const ex = s * (female ? 0.182 : headShape === 'brute' ? 0.21 : 0.192);
    const ear = part(head, ball(0.044, 10, 10), skin, ex, -0.01, -0.01);
    ear.scale.set(0.45, spec.ears ? 2.2 : 1.05, 0.85);
    if (spec.ears) ear.rotation.z = -s * 0.68;
    if (spec.jewels || spec.sari) {
      // Ornate Bengali Jhumka / Kundal (কানের ঝুমকা / কুণ্ডল)
      part(head, ball(0.02, 10, 8), gold, ex + s * 0.008, -0.052, 0.006);
      if (female) {
        part(head, new THREE.ConeGeometry(0.026, 0.04, 12), gold, ex + s * 0.008, -0.082, 0.006);
        part(head, ball(0.01, 8, 6), ruby, ex + s * 0.008, -0.106, 0.006);
      } else {
        part(head, new THREE.TorusGeometry(0.022, 0.006, 8, 16), gold, ex + s * 0.008, -0.072, 0.008).rotation.y = Math.PI / 2;
      }
    }
    if (spec.horns) {
      const hornMat = toon(0xf1e2bd, { roughness: 0.4 });
      const h = part(head, new THREE.ConeGeometry(0.05, 0.25, 10), hornMat, s * 0.125, 0.21, 0.02);
      h.rotation.set(0.18, 0, -s * 0.48);
    }
  }

  // Sculpted natural multi-volume hairstyles (tilted slightly back so painted hairline leads cleanly)
  if (spec.hair !== 'none') {
    const cranium = part(head, new THREE.SphereGeometry(0.222, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.54), hairMat, 0, 0.014, -0.024);
    cranium.scale.set(female ? 0.89 : 0.93, 1.03, 0.98);
    cranium.rotation.x = -0.46;
    for (const s of [-1, 1]) {
      const sideLock = part(head, ball(0.068, 12, 10), hairMat, s * (female ? 0.158 : 0.166), 0.025, 0.035);
      sideLock.scale.set(0.42, 1.22, 0.92);
      sideLock.rotation.set(0.2, 0, s * 0.18);
    }
  }

  if (spec.hair === 'short') {
    part(head, ball(0.16, 16, 12), hairMat, 0, -0.03, -0.11).scale.set(0.95, 1.05, 0.92);
  } else if (spec.hair === 'prince') {
    // Noble Rajputra wavy locks framing temples and nape smoothly (no protruding forehead bumps)
    part(head, ball(0.168, 16, 12), hairMat, 0, -0.045, -0.118).scale.set(0.98, 1.18, 0.95);
    for (const s of [-1, 1]) {
      const wave = part(head, ball(0.082, 12, 10), hairMat, s * 0.145, -0.075, -0.065);
      wave.scale.set(0.5, 1.38, 0.88);
    }
  } else if (spec.hair === 'bun') {
    const khopa = part(head, ball(0.128, 16, 14), hairMat, 0, -0.02, -0.235);
    khopa.scale.set(1.08, 0.95, 0.92);
    if (female && !spec.old) part(head, new THREE.TorusGeometry(0.105, 0.016, 8, 18), gold, 0, -0.02, -0.2);
  } else if (spec.hair === 'princess') {
    // Lush parted Bengali royal tresses framing temples + gold Tikli + long flowing cascade
    for (const s of [-1, 1]) {
      const tress = part(head, tube(0.044, 0.022, 0.36, 10), hairMat, s * 0.158, -0.01, 0.03);
      tress.rotation.set(-0.08, 0, -s * 0.08);
    }
    part(head, new THREE.BoxGeometry(0.011, 0.01, 0.15), gold, 0, 0.205, 0.075).rotation.x = 0.42;
    part(head, ball(0.016, 10, 8), gold, 0, 0.145, 0.175);
    part(head, ball(0.01, 8, 6), ruby, 0, 0.145, 0.185);
    const cascade = part(head, lathe([[0.03, -0.78], [0.18, -0.56], [0.225, -0.26], [0.215, -0.02], [0.175, 0.1]], 18), hairMat, 0, 0.01, -0.095);
    cascade.scale.set(0.95, 1, 0.62);
  } else if (spec.hair === 'flow') {
    const h = part(head, lathe([[0.025, -0.72], [0.2, -0.45], [0.23, -0.1], [0.19, 0.08]], 16), hairMat, 0, 0, -0.085);
    h.scale.z = 0.58;
  } else if (spec.hair === 'wild') {
    for (let i = 0; i < 13; i++) {
      const a = Math.PI * (0.4 + (i / 12) * 1.2);
      const tuft = part(head, new THREE.ConeGeometry(0.072, 0.27, 7), hairMat, Math.sin(a) * 0.19, 0.07 + (i % 2) * 0.09, Math.cos(a) * 0.19);
      tuft.lookAt(tuft.position.clone().multiplyScalar(3));
      tuft.rotateX(Math.PI / 2);
    }
  }

  // Headgear: folded Pagri turban, filigree Mukut crown, Witch / Captain hats
  if (spec.turban != null) {
    const t = toon(spec.turban);
    part(head, new THREE.TorusGeometry(0.168, 0.066, 12, 28).rotateX(Math.PI / 2 - 0.08), t, 0, 0.135, -0.01);
    part(head, new THREE.TorusGeometry(0.155, 0.052, 10, 24).rotateX(Math.PI / 2 + 0.12), t, 0, 0.175, -0.012);
    part(head, ball(0.155, 16, 12), t, 0, 0.195, -0.02).scale.set(0.96, 0.72, 0.96);
    part(head, ball(0.036, 10, 8), gold, 0, 0.185, 0.215);
    part(head, ball(0.022, 8, 6), ruby, 0, 0.185, 0.238);
    const plume = part(head, new THREE.ConeGeometry(0.028, 0.21, 8), toon(0xfffaf0), 0, 0.32, 0.175);
    plume.rotation.x = -0.28;
  }

  if (spec.crown != null) {
    const cMat = toon(spec.crown, { kind: 'gold', emissive: 0x321f00 });
    const rimR = female ? 0.145 : 0.158;
    if (female) {
      // Graceful Bengali tiara mukut (মুকুট) with filigree arches and central ruby
      part(head, new THREE.TorusGeometry(rimR, 0.017, 10, 28).rotateX(Math.PI / 2 - 0.12), cMat, 0, 0.195, 0.005);
      for (const [ang, h, r] of [[0, 0.15, 0.032], [-0.48, 0.105, 0.024], [0.48, 0.105, 0.024], [-0.96, 0.075, 0.02], [0.96, 0.075, 0.02]]) {
        const spire = part(head, new THREE.ConeGeometry(r, h, 8), cMat, Math.sin(ang) * rimR, 0.235 + h * 0.35, Math.cos(ang) * rimR + 0.005);
        spire.rotation.x = 0.08;
      }
      part(head, ball(0.024, 10, 8), ruby, 0, 0.225, rimR + 0.02);
    } else {
      // Royal Rajputra / Maharaja crown
      part(head, new THREE.CylinderGeometry(rimR, rimR + 0.015, 0.085, 24, 1, true), toon(spec.crown, { kind: 'gold', side: THREE.DoubleSide, emissive: 0x321f00 }), 0, 0.205, -0.008);
      part(head, new THREE.TorusGeometry(rimR + 0.008, 0.014, 8, 28).rotateX(Math.PI / 2), cMat, 0, 0.165, -0.008);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const tall = i === 0 ? 0.18 : i === 1 || i === 6 ? 0.13 : 0.1;
        part(head, new THREE.ConeGeometry(0.032, tall, 8), cMat, Math.sin(a) * rimR, 0.245 + tall * 0.42, Math.cos(a) * rimR - 0.008);
      }
      part(head, ball(0.028, 10, 8), ruby, 0, 0.215, rimR + 0.014);
    }
  }

  // Sculpted layered beard (natural tapered beard & jawline hair instead of a single round ball)
  if (spec.beard != null) {
    const bMat = toon(spec.beard, { kind: 'hair' });
    const main = part(head, ball(0.135, 16, 14), bMat, 0, -0.175, 0.095);
    main.scale.set(0.95, 1.18, 0.72);
    const tip = part(head, new THREE.ConeGeometry(0.095, 0.18, 12), bMat, 0, -0.29, 0.115);
    tip.rotation.x = Math.PI - 0.18;
    tip.scale.z = 0.65;
    for (const s of [-1, 1]) {
      const jaw = part(head, ball(0.075, 12, 10), bMat, s * 0.115, -0.1, 0.055);
      jaw.scale.set(0.55, 1.15, 0.95);
    }
  }

  if (spec.hat != null) {
    const felt = toon(spec.hat, { side: THREE.DoubleSide, roughness: 0.86 });
    if (spec.sari) {
      // Witch pointed wide-brim hat
      part(head, new THREE.CylinderGeometry(0.35, 0.37, 0.035, 24), felt, 0, 0.17, -0.01);
      const cone = part(head, new THREE.ConeGeometry(0.2, 0.56, 18), felt, 0, 0.45, -0.04);
      cone.rotation.x = -0.2;
      part(head, new THREE.TorusGeometry(0.18, 0.022, 8, 22).rotateX(Math.PI / 2), toon(0x6e1c8c), 0, 0.2, -0.015);
    } else {
      // Pirate Captain Kalo Dari's bicorn/tricorn hat with gold trim & emblem
      const brim = part(head, new THREE.TorusGeometry(0.24, 0.055, 10, 26).rotateX(Math.PI / 2), felt, 0, 0.185, 0);
      brim.scale.set(1.22, 0.88, 1.15);
      part(head, new THREE.CylinderGeometry(0.16, 0.2, 0.18, 18), felt, 0, 0.25, -0.01);
      part(head, new THREE.TorusGeometry(0.24, 0.012, 8, 26).rotateX(Math.PI / 2), gold, 0, 0.22, 0).scale.set(1.22, 0.88, 1.15);
      part(head, ball(0.042, 10, 8), gold, 0, 0.25, 0.22);
    }
  }

  // Arms, sculpted hands (palm + thumb + fingers), Bajubandh & Shankha-Pola bangles
  const arms = [-1, 1].map((s) => {
    const shoulder = group(spine, s * (female ? 0.245 : 0.29) * bulk, 0.47, 0);
    part(shoulder, ball((female ? 0.082 : 0.095) * bulk), topMat);
    part(shoulder, tube((female ? 0.068 : 0.078) * bulk, 0.055, 0.33), female && spec.sari ? skin : topMat);
    if (spec.jewels) {
      part(shoulder, new THREE.TorusGeometry(0.068 * bulk, 0.013, 8, 18).rotateX(Math.PI / 2), gold, 0, -0.16, 0); // বাজুবন্ধ
    }
    const elbow = group(shoulder, 0, -0.32, 0);
    part(elbow, tube(0.058 * bulk, 0.043, 0.3), skin);
    const hand = group(elbow, 0, -0.33, 0);
    part(hand, ball(0.058, 12, 10), skin).scale.set(0.82, 1.12, 0.65);
    part(hand, ball(0.025, 8, 8), skin, -s * 0.038, 0.012, 0.025); // sculpted thumb
    if (spec.jewels) {
      part(elbow, new THREE.TorusGeometry(0.052, 0.014, 8, 18).rotateX(Math.PI / 2), gold, 0, -0.24, 0);
    }
    if (spec.shankha) {
      // Traditional Bengali Shankha (white conch) & Pola (red coral) bangles
      part(elbow, new THREE.TorusGeometry(0.052, 0.015, 8, 18).rotateX(Math.PI / 2), toon(0xfffdf2), 0, -0.215, 0);
      part(elbow, new THREE.TorusGeometry(0.051, 0.014, 8, 18).rotateX(Math.PI / 2), toon(0xd41424), 0, -0.25, 0);
    }
    return { shoulder, elbow, hand };
  });

  // Weapons with metallic steel & gold craftsmanship
  const steel = toon(0xe8eff7, { kind: 'steel' });
  const wood = toon(0x5c3216, { roughness: 0.85 });
  const right = arms[0].hand;
  if (spec.weapon === 'sword') {
    const w = group(right);
    part(w, new THREE.CylinderGeometry(0.022, 0.026, 0.22, 10).rotateX(Math.PI / 2), wood, 0, 0, -0.01);
    part(w, ball(0.036, 10, 8), gold, 0, 0, -0.12); // pommel
    part(w, new THREE.BoxGeometry(0.24, 0.045, 0.045), gold, 0, 0, 0.11); // guard
    part(w, ball(0.022, 8, 6), ruby, 0, 0, 0.11);
    // Curved Bengali Talwar / royal blade
    part(w, new THREE.BoxGeometry(0.088, 0.022, 0.88), steel, 0, 0, 0.57);
    part(w, new THREE.ConeGeometry(0.046, 0.22, 4).rotateX(Math.PI / 2), steel, 0, 0, 1.11);
  } else if (spec.weapon === 'gada') {
    part(right, new THREE.CylinderGeometry(0.038, 0.042, 0.82, 10).rotateX(Math.PI / 2), wood, 0, 0, 0.3);
    const maceMat = spec.monster ? toon(0x463a36, { kind: 'steel', roughness: 0.45 }) : gold;
    part(right, ball(0.2, 16, 14), maceMat, 0, 0, 0.79);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = part(right, new THREE.ConeGeometry(0.035, 0.11, 6), maceMat, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.79);
      sp.rotation.z = a - Math.PI / 2;
    }
  } else if (spec.weapon === 'staff') {
    part(right, new THREE.CylinderGeometry(0.032, 0.044, 1.9, 10), wood, 0, -0.1, 0.05);
    const orbColor = spec.monster ? 0xb850ff : 0xffcc48;
    part(right, ball(0.095, 14, 12), new THREE.MeshStandardMaterial({ color: orbColor, emissive: orbColor, emissiveIntensity: 0.85, roughness: 0.2 }), 0, 0.9, 0.05);
    part(right, new THREE.TorusGeometry(0.115, 0.014, 8, 20), gold, 0, 0.9, 0.05);
  } else if (spec.weapon === 'claw') {
    const bone = toon(0xf3e5c2, { roughness: 0.35 });
    for (const a of arms) for (const dx of [-0.038, 0, 0.038]) part(a.hand, new THREE.ConeGeometry(0.014, 0.18, 6).rotateX(Math.PI / 2), bone, dx, -0.02, 0.11);
  }

  if (spec.weapon === 'bow') {
    part(arms[1].hand, new THREE.TorusGeometry(0.5, 0.024, 10, 28, Math.PI).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2), wood, 0, 0, 0.06);
    part(arms[1].hand, new THREE.BoxGeometry(0.007, 1.0, 0.007), toon(0xfff4dc), 0, 0, 0.06);
  }
  if (spec.shield) {
    const sh = group(arms[1].hand, 0, 0.02, 0.08);
    part(sh, new THREE.CylinderGeometry(0.26, 0.26, 0.04, 22).rotateX(Math.PI / 2), toon(0x5e3c1e, { roughness: 0.7 }));
    part(sh, new THREE.TorusGeometry(0.255, 0.018, 8, 24), gold, 0, 0, 0);
    part(sh, ball(0.065, 12, 10), gold, 0, 0, 0.025).scale.z = 0.55;
  }

  if (spec.ghost) {
    legs.forEach((l) => { l.hip.visible = false; });
    if (!spec.sari) part(hips, lathe([[0.02, -0.75], [0.1, -0.5], [0.24, -0.2], [0.18, 0.08]]), cloth);
  }
  root.scale.setScalar(spec.scale || 1);

  return {
    root, body, hips, spine, neck, head, legs, arms, wings, eyelids, capeMesh, anchalTrail,
    spec, phase: Math.random() * 7, blinkT: 1.5 + Math.random() * 3, blink: 0,
    height: 1.95 * (spec.scale || 1),
  };
}

const ease = (t) => t * t * (3 - 2 * t);
const lerp = THREE.MathUtils.lerp;

// s: { speed, attack (0..1 or -1), style, windup (0..1), roll (0..1 or -1), hurt, dead (seconds or -1), cast }
export function animate(rig, dt, s) {
  if (rig.kind) return animateCreature(rig, dt, s);
  const { body, hips, spine, neck, head, legs, arms, eyelids, capeMesh, anchalTrail, spec } = rig;
  rig.phase += dt * (s.speed > 0.2 ? Math.min(s.speed, 7) * 1.9 : 2.1);
  const p = rig.phase;
  const run = Math.min((s.speed || 0) / 5.5, 1);
  const breathe = Math.sin(p) * 0.024;

  body.rotation.set(0, 0, 0);
  body.position.set(0, 0, 0);
  hips.position.y = 0.9 + (run > 0.05 ? Math.abs(Math.sin(p)) * 0.068 * run : breathe * 0.42);
  spine.rotation.set((spec.hunch || 0) + run * 0.21 + breathe * 0.45, Math.sin(p) * run * 0.06, 0);
  neck.rotation.set(-(spec.hunch || 0) * 0.8, 0, 0);
  // Subtle natural head micro-motion when idle so characters feel alive in close-ups
  head.rotation.set(
    run < 0.1 ? Math.sin(p * 0.65) * 0.025 : -run * 0.08,
    run < 0.1 ? Math.sin(p * 0.42 + 1.1) * 0.045 : 0,
    run < 0.1 ? Math.sin(p * 0.53) * 0.018 : 0
  );

  // Periodic natural eye blink
  if (eyelids?.length) {
    rig.blinkT -= dt;
    if (rig.blinkT <= 0) {
      rig.blink = 0.14;
      rig.blinkT = 2.6 + Math.random() * 3.4;
    }
    if (rig.blink > 0) {
      rig.blink = Math.max(0, rig.blink - dt);
      const close = Math.sin((rig.blink / 0.14) * Math.PI);
      for (const lid of eyelids) lid.rotation.x = lerp(lid.userData.rest ?? -1.35, 0.15, close);
    } else if (s.dead >= 0) {
      for (const lid of eyelids) lid.rotation.x = 0.15;
    }
  }

  // Flowing cape & sari anchal motion
  if (capeMesh) capeMesh.rotation.x = 0.12 + run * 0.34 + Math.sin(p * 1.4) * (0.03 + run * 0.08);
  if (anchalTrail) anchalTrail.rotation.x = 0.16 + run * 0.24 + Math.sin(p * 1.2 + 0.6) * 0.035;

  legs.forEach((l, i) => {
    const sw = Math.sin(p + i * Math.PI) * run;
    l.hip.rotation.set(-sw * 0.85, 0, 0);
    l.knee.rotation.x = run > 0.05 ? Math.max(0, Math.cos(p + i * Math.PI)) * 1.1 * run + 0.05 : 0.04;
  });
  arms.forEach((a, i) => {
    const out = i === 0 ? -1 : 1;
    const sw = Math.sin(p + (1 - i) * Math.PI) * run;
    a.shoulder.rotation.set(-sw * 0.68, 0, out * ((spec.female ? 0.1 : 0.13) + breathe));
    a.elbow.rotation.set(-0.28 - run * 0.5, 0, 0);
  });
  if (spec.weapon && spec.weapon !== 'staff' && spec.weapon !== 'claw') {
    arms[0].shoulder.rotation.x = -0.28 - Math.sin(p + Math.PI) * run * 0.3;
    arms[0].shoulder.rotation.z = -0.26 - breathe;
    arms[0].elbow.rotation.set(-0.58, -0.22, 0);
  }
  if (spec.ghost) {
    body.position.y = 0.28 + Math.sin(p * 1.3) * 0.12;
    arms.forEach((a) => { a.shoulder.rotation.x = -1.2 + Math.sin(p * 1.7) * 0.14; a.elbow.rotation.x = -0.18; });
  }

  rig.wings?.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.25 + Math.sin(p * 5) * 0.45); });

  const R = arms[0], L = arms[1];
  if (spec.weapon === 'bow' && s.windup > 0) {
    L.shoulder.rotation.set(-1.55, 0, 0);
    L.elbow.rotation.x = 0;
    R.shoulder.rotation.set(-1.4, 0, -0.2);
    R.elbow.rotation.x = -1.8 * s.windup;
  }
  if (s.windup > 0 && spec.weapon !== 'bow') {
    const w = ease(Math.min(s.windup, 1));
    spine.rotation.x -= 0.35 * w;
    R.shoulder.rotation.x = lerp(R.shoulder.rotation.x, -2.9, w);
    L.shoulder.rotation.x = lerp(L.shoulder.rotation.x, -2.2, w);
  }
  if (s.attack >= 0) {
    const t = ease(Math.min(s.attack * 1.5, 1));
    if (s.style === 1) {
      spine.rotation.y = lerp(-0.9, 0.9, t);
      R.shoulder.rotation.set(-1.5, 0, lerp(-1.1, 0.7, t));
      R.elbow.rotation.x = -0.15;
    } else if (s.style === 3) {
      body.rotation.y = s.attack * Math.PI * 4;
      R.shoulder.rotation.set(-1.55, 0, -0.9);
      L.shoulder.rotation.set(-1.55, 0, 0.9);
      R.elbow.rotation.x = L.elbow.rotation.x = 0;
    } else {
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
    body.position.y = 0.7 - Math.cos(a) * 0.7;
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
