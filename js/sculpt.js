// A small clay modeller: blend rounded forms together (signed distance fields) and skin the result
// into one smooth mesh, so limbs, torsos and faces read as flesh instead of stacked balls and tubes.
import * as THREE from 'three';
import { noise3 } from './nature.js';

// forms: ell(centre, radii) and cap(a, b, ra, rb). `k` is how softly a form melts into the rest;
// `cut` carves it out instead.
export const ell = (c, r, k = 0.03, cut = false) => ({ t: 0, c, r, k, cut });
export const cap = (a, b, ra, rb = ra, k = 0.03, cut = false) => ({ t: 1, a, b, ra, rb, k, cut });
// the same form mirrored left and right
export const both = (f) => {
  const flip = (p) => [-p[0], p[1], p[2]];
  return f.t === 0 ? [f, { ...f, c: flip(f.c) }] : [f, { ...f, a: flip(f.a), b: flip(f.b) }];
};

function dist(f, x, y, z) {
  if (f.t === 0) {
    const [cx, cy, cz] = f.c, [rx, ry, rz] = f.r;
    const px = x - cx, py = y - cy, pz = z - cz;
    const ax = px / rx, ay = py / ry, az = pz / rz, bx = ax / rx, by = ay / ry, bz = az / rz;
    const k0 = Math.sqrt(ax * ax + ay * ay + az * az), k1 = Math.sqrt(bx * bx + by * by + bz * bz);
    return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz);
  }
  const [ax, ay, az] = f.a, [bx, by, bz] = f.b;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const h = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
  const qx = x - ax - dx * h, qy = y - ay - dy * h, qz = z - az - dz * h;
  return Math.sqrt(qx * qx + qy * qy + qz * qz) - (f.ra + (f.rb - f.ra) * h);
}

// a sphere round each form, worked out once
function bound(f) {
  if (f.t === 0) return (f.s = [f.c[0], f.c[1], f.c[2], Math.max(...f.r)]);
  const half = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1], f.b[2] - f.a[2]) / 2;
  return (f.s = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2, (f.a[2] + f.b[2]) / 2, half + Math.max(f.ra, f.rb)]);
}

export function field(forms, x, y, z) {
  let d = 1e9;
  for (const f of forms) {
    const s = f.s || bound(f);
    // it can only change the result if it comes within k of the surface found so far
    const lim = (f.cut ? f.k - d : d + f.k) + s[3];
    const sx = x - s[0], sy = y - s[1], sz = z - s[2];
    if (d < 1e8 && (lim < 0 || sx * sx + sy * sy + sz * sz > lim * lim)) continue;
    let e = dist(f, x, y, z);
    if (f.cut) {
      e = -e;
      const h = Math.max(f.k - Math.abs(d - e), 0) / f.k;
      d = Math.max(d, e) + h * h * f.k * 0.25;
    } else {
      const h = Math.max(f.k - Math.abs(d - e), 0) / f.k;
      d = Math.min(d, e) - h * h * f.k * 0.25;
    }
  }
  return d;
}

// surface nets over a grid. paint(x, y, z) gives each vertex its [r, g, b] in 0..1 (sRGB).
export function sculpt(forms, { cell = 0.015, paint = null, rough = 0, roughScale = 30 } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const f of forms) {
    if (f.cut) continue;
    const pts = f.t === 0 ? [[f.c, f.r]] : [[f.a, [f.ra, f.ra, f.ra]], [f.b, [f.rb, f.rb, f.rb]]];
    for (const [c, r] of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i] - r[i]); hi[i] = Math.max(hi[i], c[i] + r[i]); }
  }
  const pad = cell * 3;
  const [nx, ny, nz] = [0, 1, 2].map((i) => { lo[i] -= pad; return Math.ceil((hi[i] + pad - lo[i]) / cell) + 1; });
  const val = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  const f = rough
    ? (x, y, z) => field(forms, x, y, z) + noise3(x * roughScale, y * roughScale, z * roughScale) * rough
    : (x, y, z) => field(forms, x, y, z);
  // only the shell near the surface needs sampling point by point: a block far from it shares one value
  const B = 4, far = cell * 4.2 + Math.abs(rough);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const centre = f(lo[0] + (i + 1.5) * cell, lo[1] + (j + 1.5) * cell, lo[2] + (k + 1.5) * cell);
    const skip = Math.abs(centre) > far;
    for (let c = k; c < Math.min(k + B, nz); c++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) {
      val[at(a, b, c)] = skip ? centre : f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
    }
  }

  const pos = [], col = [], uv = [], index = [];
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const c = new THREE.Color(), v = new Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0;
    for (let q = 0; q < 8; q++) { v[q] = val[at(i + corner[q][0], j + corner[q][1], k + corner[q][2])]; if (v[q] < 0) inside++; }
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
      sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
      sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
      cnt++;
    }
    const x = lo[0] + (i + sx / cnt) * cell, y = lo[1] + (j + sy / cnt) * cell, z = lo[2] + (k + sz / cnt) * cell;
    vert[at(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
    const rgb = paint ? paint(x, y, z) : [1, 1, 1];
    c.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
    col.push(c.r, c.g, c.b);
    uv.push(Math.atan2(x, z) / (Math.PI * 2) + 0.5, y);
  }
  // one quad around every grid edge that crosses the surface
  const axes = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    for (const [d, u, w] of axes) {
      const a = val[at(i, j, k)], b = val[at(i + d[0], j + d[1], k + d[2])];
      if ((a < 0) === (b < 0)) continue;
      const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => vert[at(i - u[0] * s - w[0] * t, j - u[1] * s - w[1] * t, k - u[2] * s - w[2] * t)]);
      if (q.includes(-1)) continue;
      if (a < 0) index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      else index.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
