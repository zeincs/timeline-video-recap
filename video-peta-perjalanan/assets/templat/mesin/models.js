import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Kumpulkan segitiga datar berwarna menjadi satu mesh.
export class Kit {
  constructor(seed = 1) { this.p = []; this.c = []; this.r = rng(seed); this.m = new THREE.Matrix4(); this.stack = []; }
  push(x = 0, y = 0, z = 0, s = 1, ry = 0) {
    this.stack.push(this.m.clone());
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0));
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)));
    return this;
  }
  pop() { this.m = this.stack.pop(); return this; }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, vary = 0.05) {
    if (g.index) g = g.toNonIndexed();
    const M = this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    const a = g.attributes.position, v = new THREE.Vector3(), base = new THREE.Color(color);
    for (let i = 0; i < a.count; i += 3) {
      const k = 1 + (this.r() - 0.5) * 2 * vary;
      for (let j = 0; j < 3; j++) { v.fromBufferAttribute(a, i + j).applyMatrix4(M); this.p.push(v.x, v.y, v.z); this.c.push(base.r * k, base.g * k, base.b * k); }
    }
    return this;
  }
  tri(a, b, c, color) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); return this.add(g, color); }
  box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, 0, ry, 0, 1, 1, 1, 0.025); }
  cyl(r1, r2, h, n, color, x = 0, y = 0, z = 0, ry = 0) { return this.add(new THREE.CylinderGeometry(r2, r1, h, n), color, x, y + h / 2, z, 0, ry, 0, 1, 1, 1, 0.025); }
  dome(r, color, x, y, z, onion = 1) {
    const pts = []; for (let i = 0; i <= 9; i++) { const a = i / 9 * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r * (1 + 0.13 * Math.sin(a * 2))), Math.sin(a) * r * 1.12 * onion + (i === 9 ? r * 0.12 : 0))); }
    this.add(new THREE.LatheGeometry(pts, 18), color, x, y, z, 0, 0, 0, 1, 1, 1, 0.03);
    return this.cyl(r * 0.05, r * 0.01, r * 0.5, 5, '#d8a63c', x, y + r * 1.15, z);
  }
  roof(w, h, d, color, x, y, z, ry = 0, over = 1.15) { // pelana
    const a = w / 2 * over, b = d / 2 * over;
    const V = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-a, h, 0], [a, h, 0]];
    const F = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [0, 3, 4], [2, 1, 5], [0, 1, 2], [0, 2, 3]];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(F.flatMap(f => f.flatMap(i => V[i])), 3));
    return this.add(g, color, x, y, z, 0, ry, 0);
  }
  hip(w, h, d, color, x, y, z, ry = 0, top = 0.02) { // limas
    const g = new THREE.CylinderGeometry(top * Math.SQRT1_2, Math.SQRT1_2, 1, 4); g.rotateY(Math.PI / 4);
    return this.add(g, color, x, y + h / 2, z, 0, ry, 0, w, h, d);
  }
  house(x, z, s, ry, wall, roof) { this.push(x, 0, z, s, ry); this.box(1, 0.6, 0.75, wall); this.roof(1, 0.5, 0.75, roof, 0, 0.6, 0); this.box(0.16, 0.3, 0.02, '#6b4a32', 0.1, 0, 0.38); this.box(0.15, 0.16, 0.02, '#4d6570', -0.25, 0.25, 0.38); return this.pop(); }
  tower(x, z, w, h, color, ry = 0) {
    this.push(x, 0, z, 1, ry); this.box(w, h, w * 0.85, color);
    const n = Math.max(3, Math.floor(h / (w * 0.3)));
    for (let i = 0; i < n; i++) { const y = (i + 0.35) * h / n; this.box(w * 0.8, h / n * 0.42, w * 0.88, '#55727c', 0, y, 0); this.box(w * 1.03, h / n * 0.42, w * 0.62, '#4b6670', 0, y, 0); }
    this.box(w * 0.5, w * 0.2, w * 0.4, color, 0, h, 0); return this.pop();
  }
  palm(x, z, s) {
    this.push(x, 0, z, s, this.r() * 6); this.cyl(0.06, 0.035, 1, 5, '#8a6a45');
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, c = Math.cos(a), n = Math.sin(a), g = i % 2 ? '#4f7d3c' : '#3d6b35';
      const P = (r, y, w) => [c * r - n * w, y, n * r + c * w];
      this.tri(P(0, 1, 0), P(0.3, 1.13, 0.1), P(0.3, 1.13, -0.1), g); this.tri(P(0.3, 1.13, 0.1), P(0.62, 0.85, 0), P(0.3, 1.13, -0.1), g);
      this.tri(P(0, 1, 0), P(0.3, 1.13, -0.1), P(0.3, 1.13, 0.1), g); this.tri(P(0.3, 1.13, 0.1), P(0.3, 1.13, -0.1), P(0.62, 0.85, 0), g); }
    return this.pop();
  }
  tree(x, z, s, color = '#5c8f45') { this.cyl(0.07 * s, 0.05 * s, 0.4 * s, 5, '#7c5b3c', x, 0, z); const g = new THREE.IcosahedronGeometry(0.34 * s, 0); this.add(g, color, x, 0.6 * s, z, 0, this.r() * 6, 0, 1, 0.95, 1, 0.09); return this.add(g, color, x + 0.17 * s, 0.48 * s, z + 0.1 * s, 0, this.r() * 6, 0, 0.7, 0.7, 0.7, 0.09); }
  pine(x, z, s, color = '#3f6f47') { this.cyl(0.05 * s, 0.05 * s, 0.25 * s, 5, '#76563a', x, 0, z); for (let i = 0; i < 3; i++) this.add(new THREE.ConeGeometry((0.32 - i * 0.08) * s, 0.42 * s, 7), color, x, (0.4 + i * 0.25) * s, z, 0, this.r() * 6, 0, 1, 1, 1, 0.09); return this; }
  peak(x, z, r, h, cols, n = 9, y0 = -0.02, crater = 0) { // gunung lipat: lereng dengan lipatan naik-turun
    const R = this.r, rings = [1, 0.66, 0.36, crater || 0.06], ys = [0, 0.27, 0.62, 1], ring = [];
    const ph = R() * 6.28;
    rings.forEach((q, k) => { const row = []; for (let i = 0; i < n * 2; i++) { const a = ph + i / (n * 2) * 6.283 + (R() - 0.5) * 0.12, f = k === 3 ? 1 : (i % 2 ? 0.8 : 1.08) * (0.9 + R() * 0.2);
      row.push([x + Math.cos(a) * r * q * f, y0 + h * ys[k] * (k === 0 ? 0 : 0.95 + R() * 0.1), z + Math.sin(a) * r * q * f]); } ring.push(row); });
    for (let k = 0; k < 3; k++) for (let i = 0; i < n * 2; i++) { const j = (i + 1) % (n * 2), c = cols[Math.min(cols.length - 1, k)];
      this.tri(ring[k][i], ring[k + 1][i], ring[k][j], c); this.tri(ring[k][j], ring[k + 1][i], ring[k + 1][j], c); }
    const mid = [x, y0 + h * (crater ? 0.8 : 1.04), z];
    for (let i = 0; i < n * 2; i++) this.tri(ring[3][i], mid, ring[3][(i + 1) % (n * 2)], crater ? '#6d5443' : cols[cols.length - 1]);
    return this;
  }
  boat(x, z, s, ry, hull = '#8a5a38', sail = '#f4ead6') {
    this.push(x, 0, z, s, ry);
    const A = [-0.5, 0.16, 0], B = [0.55, 0.2, 0], C = [0, 0.13, 0.17], D = [0, 0.13, -0.17], E = [-0.3, 0, 0], F = [0.35, 0, 0];
    [[A, E, C], [E, F, C], [F, B, C], [A, D, E], [E, D, F], [F, D, B], [A, C, D], [C, B, D]].forEach(t => this.tri(...t, hull));
    this.cyl(0.012, 0.012, 0.75, 4, '#6b4a32', 0, 0.1, 0);
    const S = [[0.02, 0.85, 0], [0.02, 0.22, 0], [0.42, 0.24, 0.07]], T = [[-0.02, 0.75, 0], [-0.32, 0.24, 0.05], [-0.02, 0.24, 0]];
    for (const q of [S, T]) { this.tri(...q, sail); this.tri(q[0], q[2], q[1], sail); } return this.pop();
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}

export const minaret = (k, x, z, h, col, cap) => { k.box(0.1, h * 0.4, 0.1, col, x, 0, z); k.box(0.13, 0.02, 0.13, col, x, h * 0.4, z); k.cyl(0.042, 0.038, h * 0.35, 8, col, x, h * 0.42, z); k.cyl(0.065, 0.065, 0.02, 8, col, x, h * 0.77, z); k.cyl(0.028, 0.026, h * 0.14, 8, col, x, h * 0.79, z); k.dome(0.036, cap, x, h * 0.93, z, 1.3); };
export const arches = (k, x0, x1, z, y, h, n, col) => { for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * (x1 - x0) / n, w = (x1 - x0) / n * 0.5; k.box(w, h * 0.7, 0.012, col, x, y, z); k.add(new THREE.CylinderGeometry(w / 2, w / 2, 0.012, 10), col, x, y + h * 0.7, z, Math.PI / 2); } };

export const LANDMARK = {
  petronas(k) { // menara kembar Kuala Lumpur
    const a = '#c3cdcc', b = '#8fa3a6'; k.cyl(0.85, 0.82, 0.025, 20, '#8fb765'); k.box(0.85, 0.1, 0.36, '#ddd5c2', 0, 0.02, 0); k.cyl(0.16, 0.16, 0.02, 18, '#6fb7b5', 0, 0.02, 0.45);
    for (const x of [-0.23, 0.23]) { k.push(x, 0.1, 0); [[0.15, 0.55], [0.135, 0.22], [0.115, 0.16], [0.09, 0.12], [0.062, 0.09]].reduce((y, [r, h]) => { const n = Math.round(h / 0.045); for (let i = 0; i < n; i++) k.cyl(r, r, h / n, 12, i % 2 ? b : a, 0, y + i * h / n, 0); k.cyl(r * 1.05, r * 1.05, 0.012, 12, '#e6e8e0', 0, y + h, 0); return y + h; }, 0); k.cyl(0.035, 0.008, 0.1, 8, a, 0, 1.15, 0); k.cyl(0.01, 0.002, 0.2, 5, '#dfe3dc', 0, 1.24, 0); k.pop(); }
    k.box(0.34, 0.04, 0.05, '#e6e8e0', 0, 0.56, 0); for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(0.018, 0.24, 0.018), b, s * 0.055, 0.46, 0, 0, 0, s * 0.55);
    [[-0.66, -0.25, 0.14, 0.5], [-0.5, -0.5, 0.14, 0.66], [0.6, -0.35, 0.15, 0.58], [0.25, -0.6, 0.14, 0.45], [-0.1, -0.58, 0.13, 0.62]].forEach(([x, z, w, h], i) => k.tower(x, z, w, h, ['#e3d6bb', '#c6cbc4', '#d5bd97'][i % 3], i * 0.3)); for (let i = 0; i < 16; i++) { const q = 0.1 + i / 15 * 2.9; (i % 3 ? k.tree(Math.cos(q) * 0.68, Math.sin(q) * 0.66, 0.2) : k.palm(Math.cos(q) * 0.68, Math.sin(q) * 0.66, 0.24)); }
  },
  piramida(k) {
    k.cyl(0.95, 0.9, 0.03, 20, '#e2c790'); for (const [x, z, s] of [[-0.3, -0.2, 0.95], [0.38, -0.38, 0.72], [0.5, 0.2, 0.42]]) for (let i = 0; i < 9; i++) { const w = s * (1 - i / 9); k.box(w, s * 0.072, w, i % 2 ? '#d9b271' : '#cda461', x, 0.03 + i * s * 0.072, z); }
    k.push(-0.25, 0.03, 0.52, 1, 0); const c = '#d2a866'; k.box(0.42, 0.11, 0.16, c); k.box(0.2, 0.05, 0.05, c, 0.27, 0, 0.055); k.box(0.2, 0.05, 0.05, c, 0.27, 0, -0.055); k.box(0.11, 0.13, 0.12, '#dbb577', 0.16, 0.11, 0); k.box(0.07, 0.17, 0.18, '#bf9452', 0.11, 0.09, 0); k.pop();
    for (const [x, z] of [[-0.75, 0.4], [0.1, 0.72], [0.75, 0.5], [-0.85, 0.1], [0.35, 0.66]]) k.palm(x, z, 0.24);
  },
  london(k) { // Big Ben dan gedung parlemen
    const c = '#d2b27a', d = '#b8965f', r = '#6f7f83'; k.box(1.6, 0.025, 0.95, '#9cbc70'); k.push(0.42, 0.025, 0.05); k.box(0.2, 0.9, 0.2, c); for (let i = 0; i < 6; i++) k.box(0.212, 0.018, 0.212, d, 0, 0.12 + i * 0.13, 0); k.box(0.25, 0.2, 0.25, d, 0, 0.88, 0);
    for (const a of [0, 1, 2, 3]) { k.push(0, 0.98, 0, 1, a * Math.PI / 2); k.add(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 20), '#fbf6e6', 0, 0, 0.128, Math.PI / 2); k.box(0.012, 0.065, 0.006, '#2f2a25', 0, 0, 0.136); k.box(0.045, 0.012, 0.006, '#2f2a25', 0.02, -0.005, 0.136); k.pop(); }
    k.hip(0.27, 0.16, 0.27, r, 0, 1.08, 0, 0, 0.55); k.box(0.13, 0.08, 0.13, c, 0, 1.24, 0); k.hip(0.16, 0.26, 0.16, r, 0, 1.32, 0, 0, 0.04); k.pop();
    k.box(0.95, 0.3, 0.26, c, -0.2, 0.025, 0.02); k.roof(0.95, 0.1, 0.26, r, -0.2, 0.325, 0.02, 0, 1.03); arches(k, -0.66, 0.26, 0.155, 0.05, 0.2, 11, '#6f6250'); for (let i = 0; i < 8; i++) { k.box(0.03, 0.4, 0.03, d, -0.66 + i * 0.131, 0.025, 0.16); k.cyl(0.02, 0.002, 0.07, 4, r, -0.66 + i * 0.131, 0.425, 0.16); }
    k.box(0.2, 0.62, 0.2, c, -0.68, 0.025, -0.05); for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(0.028, 0.004, 0.16, 5, r, -0.68 + a * 0.085, 0.645, -0.05 + b * 0.085);
    k.push(0.02, 0.025, 0.36, 1, 0.1); k.box(0.17, 0.11, 0.06, '#c8321f', 0, 0.01, 0); k.box(0.15, 0.022, 0.064, '#54707a', 0, 0.035, 0); k.box(0.15, 0.022, 0.064, '#54707a', 0, 0.083, 0); k.pop(); for (let i = 0; i < 13; i++) k.tree(-0.75 + i * 0.125, -0.38, 0.22);
  },
  singapura(k) { // tiga menara dengan taman di atap
    k.cyl(0.85, 0.82, 0.025, 20, '#9cbc70'); for (const x of [-0.4, 0, 0.4]) { k.box(0.17, 0.85, 0.13, '#dfe3dc', x, 0.025, -0.1); k.box(0.17, 0.6, 0.1, '#cfd6d0', x, 0.025, 0); for (let i = 0; i < 9; i++) k.box(0.176, 0.03, 0.136, '#55727c', x, 0.07 + i * 0.09, -0.1); }
    k.box(1.15, 0.05, 0.2, '#f0eadb', 0.06, 0.875, -0.09); k.box(1.0, 0.012, 0.1, '#5bb3b5', 0.05, 0.925, -0.06); for (let i = 0; i < 8; i++) k.tree(-0.42 + i * 0.13, -0.15, 0.001); for (let i = 0; i < 8; i++) k.add(new THREE.IcosahedronGeometry(0.03, 0), '#5c8f45', -0.42 + i * 0.13, 0.945, -0.15);
    for (let i = 0; i < 8; i++) { const a = -0.6 + i * 0.55; k.add(new THREE.ConeGeometry(0.05, 0.24, 5), '#f7f2e6', 0.52 + Math.cos(a) * 0.1, 0.13, 0.36 + Math.sin(a) * 0.1, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); } [[-0.62, -0.42, 0.14, 0.7], [-0.3, -0.52, 0.14, 0.9], [0.15, -0.5, 0.13, 0.65], [0.5, -0.45, 0.15, 0.8]].forEach(([x, z, w, h], i) => k.tower(x, z, w, h, ['#c6cbc4', '#e3d6bb'][i % 2], 0.2 * i)); for (let i = 0; i < 12; i++) k.palm(-0.6 + i * 0.09, 0.3 + (i % 2) * 0.16, 0.18);
  },
  kastil(k) { // kastil di atas bukit batu
    const c = '#a39a88', d = '#8d8474'; k.cyl(0.95, 0.72, 0.16, 11, '#7f9257'); k.cyl(0.72, 0.6, 0.18, 9, '#8b7f6c', 0, 0.16, 0); k.push(0, 0.34, 0); const gigi = (x, z, w, dd, h) => { k.box(w, h, dd, c, x, 0, z); const a = Math.max(2, Math.round(w / 0.08)), b = Math.max(2, Math.round(dd / 0.08)); for (let i = 0; i < a; i++) for (const s of [-1, 1]) k.box(0.04, 0.045, 0.035, d, x + (-0.5 + (i + 0.5) / a) * w, h, z + s * (dd / 2 - 0.017)); for (let i = 0; i < b; i++) for (const s of [-1, 1]) k.box(0.035, 0.045, 0.04, d, x + s * (w / 2 - 0.017), h, z + (-0.5 + (i + 0.5) / b) * dd); };
    gigi(0, 0.3, 0.95, 0.07, 0.17); gigi(-0.44, 0, 0.07, 0.6, 0.17); gigi(0.44, 0, 0.07, 0.6, 0.17); gigi(-0.12, -0.14, 0.46, 0.26, 0.34); gigi(0.22, -0.16, 0.2, 0.2, 0.56); gigi(-0.38, 0.28, 0.15, 0.15, 0.3); gigi(0.38, 0.28, 0.15, 0.15, 0.3); k.roof(0.3, 0.12, 0.2, '#5f6a6e', -0.14, 0.34, -0.14); k.box(0.11, 0.13, 0.02, '#4e3c2c', 0, 0, 0.34); k.cyl(0.006, 0.006, 0.22, 4, '#6b4a32', 0.22, 0.6, -0.16); k.box(0.13, 0.075, 0.008, '#2f62a0', 0.29, 0.74, -0.16); k.pop();
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; k.pine(Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0.24); }
  },
  balaikota(k) { // balai kota bata dengan menara jam
    const c = '#c08a5e', d = '#a87249', r = '#5f6a6e'; k.box(1.45, 0.025, 1, '#d6c9ab'); k.box(1.05, 0.32, 0.4, c, 0, 0.025, -0.08); k.roof(1.05, 0.16, 0.4, r, 0, 0.345, -0.08, 0, 1.04); arches(k, -0.5, 0.5, 0.128, 0.05, 0.13, 11, '#5d4a3a'); arches(k, -0.5, 0.5, 0.128, 0.2, 0.11, 11, '#5d4a3a'); for (const x of [-0.5, 0.5]) { k.box(0.17, 0.42, 0.46, c, x, 0.025, -0.07); k.hip(0.2, 0.2, 0.5, r, x, 0.445, -0.07, 0, 0.1); }
    k.box(0.21, 0.78, 0.21, c, 0, 0.025, 0.06); k.box(0.235, 0.03, 0.235, d, 0, 0.62, 0.06); k.add(new THREE.CylinderGeometry(0.066, 0.066, 0.012, 18), '#fbf6e6', 0, 0.72, 0.17, Math.PI / 2); k.hip(0.24, 0.42, 0.24, r, 0, 0.805, 0.06, 0, 0.03); for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(0.02, 0.003, 0.15, 5, r, a * 0.09, 0.8, 0.06 + b * 0.09);
    for (const [x, z, h] of [[-0.62, -0.4, 0.4], [-0.35, -0.42, 0.5], [0.35, -0.42, 0.45], [0.62, -0.4, 0.55]]) k.tower(x, z, 0.14, h, '#cfc4ae'); for (let i = 0; i < 9; i++) k.tree(-0.6 + i * 0.15, 0.42, 0.16);
  },
  maroko(k) { // menara persegi, tembok bata merah muda
    const c = '#cf8a5c', d = '#b87448', g = '#2f8a72'; k.box(1.45, 0.03, 1.1, '#e0bd8c'); k.push(-0.25, 0.03, -0.12); k.box(0.24, 0.88, 0.24, c); for (const y of [0.2, 0.42, 0.64]) for (const a of [0, 1, 2, 3]) { k.push(0, y, 0, 1, a * Math.PI / 2); arches(k, -0.09, 0.09, 0.124, 0, 0.14, 2, '#7d4a2e'); k.pop(); } k.box(0.25, 0.05, 0.25, g, 0, 0.81, 0); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) k.box(0.04, 0.05, 0.04, d, a * 0.1, 0.88, b * 0.1); k.box(0.12, 0.17, 0.12, c, 0, 0.88, 0); k.dome(0.06, c, 0, 1.05, 0, 1.1); k.pop();
    k.box(0.72, 0.24, 0.5, '#dca274', 0.28, 0.03, -0.14); for (const z of [-0.28, -0.14, 0]) k.roof(0.72, 0.07, 0.15, g, 0.28, 0.27, z); arches(k, -0.06, 0.62, 0.115, 0.03, 0.19, 6, '#7d4a2e'); k.box(1.3, 0.11, 0.05, c, 0, 0.03, 0.48); for (let i = 0; i < 15; i++) k.box(0.045, 0.04, 0.05, d, -0.62 + i * 0.0886, 0.14, 0.48); k.box(0.17, 0.2, 0.08, c, 0, 0.03, 0.48); arches(k, -0.06, 0.06, 0.525, 0.03, 0.15, 1, '#6d3f27');
    for (let i = 0; i < 10; i++) k.palm(-0.62 + i * 0.137, 0.27 + (i % 2) * 0.07, 0.24); for (let i = 0; i < 7; i++) k.box(0.15, 0.1 + (i % 3) * 0.035, 0.13, i % 2 ? '#dca274' : '#e6c095', -0.6 + i * 0.2, 0.03, -0.47);
  },
  mercusuar(k) {
    const w = '#f5eedd'; k.cyl(0.82, 0.74, 0.07, 12, '#d9bf8e'); k.push(-0.1, 0.07, -0.1); k.box(0.5, 0.16, 0.5, '#e0c999'); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { k.box(0.05, 0.045, 0.05, '#cbb07c', -0.2 + i * 0.1, 0.16, s * 0.22); k.box(0.05, 0.045, 0.05, '#cbb07c', s * 0.22, 0.16, -0.2 + i * 0.1); } for (let i = 0; i < 6; i++) k.cyl(0.14 - i * 0.012, 0.128 - i * 0.012, 0.13, 14, i % 2 ? '#c9523c' : w, 0, 0.16 + i * 0.13, 0); k.cyl(0.11, 0.11, 0.025, 14, '#5b4a3a', 0, 0.94, 0); k.cyl(0.055, 0.055, 0.1, 10, '#ffe9a8', 0, 0.965, 0); k.dome(0.075, '#c9523c', 0, 1.065, 0); k.pop();
    for (let i = 0; i < 9; i++) { const a = 0.1 + i * 0.33; k.box(0.17, 0.12 + (i % 3) * 0.05, 0.15, i % 2 ? w : '#ead9b6', Math.cos(a) * 0.56, 0.07, Math.sin(a) * 0.52, -a); } for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.palm(Math.cos(a) * 0.7, Math.sin(a) * 0.68, 0.26); }
  },
  gedung(k) {
    k.cyl(0.8, 0.78, 0.025, 18, '#d8ccb0'); [[-0.35, -0.35, 0.17, 0.95], [0.1, -0.5, 0.16, 0.75], [0.45, -0.25, 0.16, 1.1], [-0.6, 0.05, 0.15, 0.55], [0, -0.05, 0.19, 1.3], [0.55, 0.2, 0.14, 0.5], [-0.25, 0.25, 0.15, 0.62], [0.25, 0.3, 0.14, 0.42]].forEach(([x, z, w, h], i) => k.tower(x, z, w, h, ['#e3d6bb', '#c6cbc4', '#d5bd97'][i % 3], i * 0.3));
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; k.tree(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.16); }
  },
  masjid(k) {
    const w = '#f5eedd', g = '#3f8f84'; k.box(1.4, 0.04, 1.1, '#ddcfae'); k.box(0.8, 0.32, 0.64, w, 0, 0.04, -0.08); k.box(0.84, 0.03, 0.68, '#e2d4b4', 0, 0.36, -0.08); k.cyl(0.25, 0.25, 0.09, 16, w, 0, 0.39, -0.08); k.dome(0.26, g, 0, 0.48, -0.08, 1.1);
    for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.14]) k.dome(0.08, g, x, 0.39, z); arches(k, -0.36, 0.36, 0.245, 0.04, 0.24, 5, '#8d6f4a'); for (const [x, z] of [[-0.58, 0.4], [0.58, 0.4], [-0.58, -0.42], [0.58, -0.42]]) minaret(k, x, z, 0.95, w, g);
    for (let i = 0; i < 9; i++) k.palm(-0.56 + i * 0.14, 0.64, 0.16);
  },
  mekkah(k) { // Ka'bah di pelataran Masjidil Haram
    const w = '#f4efe3'; k.cyl(0.92, 0.9, 0.03, 32, '#e6dcc6'); k.cyl(0.55, 0.55, 0.012, 32, '#fbf8f0', 0, 0.03, 0); k.box(0.28, 0.32, 0.25, '#26231f', 0, 0.042, 0, 0.5); k.box(0.285, 0.035, 0.255, '#d8a63c', 0, 0.27, 0, 0.5);
    for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283; if (Math.sin(a) > 0.72) continue; k.push(Math.cos(a) * 0.74, 0.03, Math.sin(a) * 0.74, 1, -a); k.box(0.2, 0.2, 0.17, w); k.box(0.012, 0.12, 0.08, '#a08a66', -0.1, 0.02, 0); k.dome(0.05, '#d9d3c4', 0, 0.2, 0); k.pop(); }
    for (const a of [0.5, 2.64, 3.6, 4.71, 5.8]) minaret(k, Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0.85, w, '#e0b04a');
  },
  madinah(k) { // Masjid Nabawi dengan kubah hijau
    const w = '#f1e8d6'; k.box(1.6, 0.03, 1.2, '#e9dfc9'); k.box(1.2, 0.26, 0.7, w, 0, 0.03, -0.1); k.box(1.24, 0.025, 0.74, '#dccdae', 0, 0.29, -0.1); k.cyl(0.17, 0.17, 0.1, 16, '#3c8a5b', 0.3, 0.31, 0.02); k.dome(0.18, '#2f8550', 0.3, 0.41, 0.02, 1.15); for (let i = 0; i < 4; i++) k.dome(0.075, '#cfc7b4', -0.45 + i * 0.17, 0.31, -0.2);
    arches(k, -0.58, 0.58, 0.255, 0.03, 0.2, 11, '#9a8260'); for (const [x, z] of [[-0.66, 0.3], [0.66, 0.3], [-0.66, -0.5], [0.66, -0.5]]) minaret(k, x, z, 1.05, w, '#d8a63c');
    for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) { k.cyl(0.01, 0.01, 0.15, 5, '#cbbd9c', x, 0.03, 0.47); k.hip(0.2, 0.05, 0.2, '#fbf6ea', x, 0.17, 0.47); }
  },
  kampung(k) {
    k.cyl(0.2, 0.2, 0.02, 16, '#8fb765'); for (let i = 0; i < 22; i++) { const a = i * 2.4, R = 0.3 + i * 0.024; k.house(Math.cos(a) * R, Math.sin(a) * R, 0.17 + (i % 4) * 0.014, -a + 1.57, i % 5 ? '#f4e8d0' : '#e6d3ae', i % 3 ? '#c65a3a' : '#a9482f'); }
    k.box(0.13, 0.4, 0.13, '#f4ecd8'); k.hip(0.18, 0.24, 0.18, '#a9482f', 0, 0.4, 0); for (let i = 0; i < 26; i++) { const a = k.r() * 6.283, R = 0.86 + k.r() * 0.16; k.tree(Math.cos(a) * R, Math.sin(a) * R, 0.2 + k.r() * 0.08); }
  },
  pantai(k) {
    k.cyl(0.85, 0.8, 0.03, 18, '#ecd9ae'); const pay = ['#d9573a', '#2f8f92', '#e9b04c', '#e39a8b']; for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.2, x = Math.cos(a) * 0.52, z = Math.sin(a) * 0.5; k.cyl(0.012, 0.012, 0.26, 5, '#8a6a45', x, 0.03, z); k.cyl(0.17, 0.01, 0.09, 10, pay[i % 4], x, 0.26, z); k.box(0.2, 0.03, 0.08, '#fbf3df', x + 0.06, 0.03, z + 0.1, a); }
    for (const [x, z, s] of [[-0.12, -0.15, 0.34], [0.26, -0.3, 0.28]]) { k.box(s, s * 0.6, s * 0.85, '#c99d68', x, 0.03, z); k.hip(s * 1.5, s * 0.75, s * 1.35, '#b5884f', x, 0.03 + s * 0.6, z); } for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283; k.palm(Math.cos(a) * 0.76, Math.sin(a) * 0.74, 0.42); }
  },
  gunung(k) {
    k.peak(0, 0, 0.72, 1.0, ['#6b8a4d', '#8b7f5c', '#f6f1e4'], 11); k.peak(-0.55, 0.2, 0.42, 0.55, ['#6b8a4d', '#87795a', '#a58c6c'], 9); k.peak(0.55, 0.15, 0.45, 0.62, ['#5f8d47', '#87795a', '#efe8d8'], 9); k.peak(0.15, -0.55, 0.45, 0.5, ['#6b8a4d', '#7f8a55', '#9c8a66'], 9); for (let i = 0; i < 26; i++) { const a = 0.2 + k.r() * 2.7; k.pine(Math.cos(a) * (0.7 + k.r() * 0.2), 0.3 + Math.sin(a) * 0.5, 0.17); }
  },
  candi(k) {
    const c = ['#a2967f', '#b5a88e', '#8f8470']; for (let i = 0; i < 5; i++) { const w = 1.25 - i * 0.2; k.box(w, 0.085, w, c[i % 3], 0, i * 0.085, 0); if (i < 4) for (let j = 0; j < 6; j++) for (const s of [-1, 1]) { const o = (-0.5 + (j + 0.5) / 6) * w * 0.95; k.cyl(0.03, 0.01, 0.08, 6, c[(i + 1) % 3], o, (i + 1) * 0.085, s * w * 0.455); k.cyl(0.03, 0.01, 0.08, 6, c[(i + 1) % 3], s * w * 0.455, (i + 1) * 0.085, o); } }
    k.cyl(0.17, 0.15, 0.1, 14, c[1], 0, 0.425, 0); k.dome(0.16, c[0], 0, 0.52, 0, 1.2); k.cyl(0.03, 0.006, 0.28, 8, c[1], 0, 0.7, 0); k.box(0.16, 0.43, 0.1, '#c5b99f', 0, 0, 0.58); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; k.tree(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.2); }
  },
  menara(k) {
    const c = '#b98a5a', d = '#9c7048'; k.cyl(0.75, 0.73, 0.025, 20, '#9cbc70'); for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < 9; i++) { const u = i / 9, r = 0.3 * Math.pow(1 - u, 1.8) + 0.015, w = 0.095 * (1 - u) + 0.022; k.box(w, 0.13, w, i % 2 ? c : d, a * r, 0.025 + i * 0.125, b * r); }
    k.box(0.46, 0.035, 0.46, d, 0, 0.33, 0); k.box(0.24, 0.03, 0.24, d, 0, 0.66, 0); k.box(0.1, 0.05, 0.1, c, 0, 1.14, 0); k.cyl(0.02, 0.003, 0.25, 6, d, 0, 1.19, 0);
    for (let i = 0; i < 10; i++) { const a = Math.PI + i / 9 * Math.PI; k.house(Math.cos(a) * 0.62, Math.sin(a) * 0.58, 0.19, i, '#f0e3c8', '#77858a'); } for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; k.tree(Math.cos(a) * 0.46, Math.sin(a) * 0.46 + 0.05, 0.14); }
  },
  dubai(k) {
    k.cyl(0.46, 0.44, 0.03, 20, '#cdbf9c'); k.cyl(0.3, 0.29, 0.02, 20, '#7fb7b0', 0.0, 0.02, 0.02);
    const T = 15; for (let i = 0; i < T; i++) { const y = 0.04 + i * 0.1, f = 1 - i / T, c = i % 2 ? '#8fa3a8' : '#a9babb'; k.cyl(0.075 * (0.4 + 0.6 * f), 0.07 * (0.4 + 0.6 * f), 0.1, 6, c, 0, y, 0);
      for (let w = 0; w < 3; w++) { const len = 0.23 * Math.max(0, 1 - Math.floor((i + w) / 3) * 3 / T * 1.02); if (len < 0.03) continue; const a = w * 2.094 + 0.5; k.push(0, y, 0, 1, -a); k.box(len, 0.1, 0.075, c, len / 2, 0, 0); k.cyl(0.0375, 0.0375, 0.1, 8, c, len, 0, 0); k.box(len * 1.02, 0.012, 0.083, '#5d757d', len / 2, 0.088, 0); k.pop(); } }
    k.cyl(0.03, 0.018, 0.22, 6, '#b9c6c6', 0, 1.53, 0); k.cyl(0.012, 0.002, 0.32, 5, '#d7dcd6', 0, 1.74, 0);
    [[-0.62, -0.2, 0.13, 0.62], [-0.78, 0.02, 0.12, 0.42], [-0.55, 0.2, 0.11, 0.35], [0.25, -0.88, 0.13, 0.55], [0.35, -0.6, 0.12, 0.72], [-0.3, -0.6, 0.13, 0.5], [0.05, -0.72, 0.12, 0.4], [-0.6, -0.48, 0.1, 0.33]].forEach(([x, z, w, h], i) => k.tower(x, z, w, h, ['#e3d6bb', '#d3c4a5', '#c6cbc4'][i % 3], i));
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; k.palm(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.14); }
  },
  muscat(k) {
    const w = '#efe2c6', g = '#dda32f'; k.box(1.5, 0.04, 1.1, '#d9c7a2'); k.box(1.36, 0.03, 0.98, '#e9dcc0', 0, 0.04, 0);
    k.box(0.72, 0.3, 0.6, w, 0, 0.07, -0.08); k.box(0.76, 0.03, 0.64, '#dccaa4', 0, 0.37, -0.08); k.cyl(0.25, 0.25, 0.1, 16, w, 0, 0.4, -0.08); k.dome(0.255, g, 0, 0.5, -0.08, 1.1);
    for (const x of [-0.52, 0.52]) { k.box(0.28, 0.18, 0.7, w, x, 0.07, 0); k.dome(0.09, g, x, 0.25, 0.22); k.dome(0.09, g, x, 0.25, -0.22); arches(k, x - 0.13, x + 0.13, 0.352, 0.07, 0.15, 3, '#8d6f4a'); }
    arches(k, -0.33, 0.33, 0.222, 0.07, 0.24, 5, '#8d6f4a'); k.box(0.2, 0.32, 0.05, w, 0, 0.07, 0.235); arches(k, -0.08, 0.08, 0.264, 0.07, 0.26, 1, '#6f5435');
    [[-0.66, 0.44, 0.75], [0.66, 0.44, 0.75], [-0.66, -0.44, 0.75], [0.66, -0.44, 0.75], [0.36, 0.44, 1.15]].forEach(m => minaret(k, m[0], m[1], m[2], w, g));
    for (let i = 0; i < 10; i++) k.palm(-0.6 + i * 0.133, 0.62, 0.16);
  },
  abudhabi(k) {
    const w = '#f8f4ea', s = '#e7e0d0'; k.box(1.6, 0.04, 1.3, '#d8cfba'); k.box(1.48, 0.03, 1.2, s, 0, 0.04, 0);
    k.box(1.0, 0.24, 0.42, w, 0, 0.07, -0.3); k.box(1.04, 0.025, 0.46, s, 0, 0.31, -0.3);
    k.cyl(0.19, 0.19, 0.09, 16, w, 0, 0.33, -0.3); k.dome(0.2, w, 0, 0.42, -0.3, 1.1); for (const x of [-0.35, 0.35]) { k.cyl(0.13, 0.13, 0.07, 14, w, x, 0.33, -0.3); k.dome(0.135, w, x, 0.4, -0.3, 1.1); }
    for (const x of [-0.56, 0.56]) { k.box(0.16, 0.17, 0.85, w, x, 0.07, 0.1); for (let i = 0; i < 5; i++) k.dome(0.058, w, x, 0.24, -0.2 + i * 0.16, 1.1); }
    k.box(1.28, 0.17, 0.15, w, 0, 0.07, 0.5); for (let i = 0; i < 7; i++) k.dome(0.055, w, -0.45 + i * 0.15, 0.24, 0.5, 1.1);
    arches(k, -0.6, 0.6, 0.582, 0.07, 0.14, 13, '#a89c88'); k.box(0.2, 0.25, 0.17, w, 0, 0.07, 0.51); arches(k, -0.07, 0.07, 0.6, 0.07, 0.2, 1, '#8f836f'); k.dome(0.09, w, 0, 0.32, 0.51, 1.1);
    for (const [x, z] of [[-0.68, 0.53], [0.68, 0.53], [-0.68, -0.52], [0.68, -0.52]]) minaret(k, x, z, 1.0, w, '#e0b04a');
    for (let i = 0; i < 9; i++) k.palm(-0.6 + i * 0.15, 0.76, 0.15);
  },
  hatta(k) { // danau dibuat terpisah, di sini tanggul dan perahu
    k.box(0.5, 0.12, 0.05, '#d9ccb0', 0.1, 0, 0.5, 0.25); for (let i = 0; i < 5; i++) k.box(0.04, 0.15, 0.06, '#c4b596', -0.1 + i * 0.1, 0, 0.55 - i * 0.025, 0.25);
    k.boat(-0.1, 0.1, 0.2, 0.5, '#c9523c', '#fff3dc'); k.boat(0.2, -0.05, 0.17, 2.4, '#e0a03a', '#fff3dc'); k.boat(-0.25, -0.15, 0.16, 1.2, '#3e7d86', '#fff3dc');
  },
  fujairah(k) {
    const c = '#c99d68', d = '#b58a58'; k.cyl(0.85, 0.7, 0.12, 10, '#c5a77c'); k.push(0, 0.12, 0);
    const wall = (x, z, w, dd) => { k.box(w, 0.26, dd, c, x, 0, z); const L = Math.max(w, dd), n = Math.round(L / 0.09); for (let i = 0; i < n; i++) { const o = -L / 2 + (i + 0.5) * L / n; k.box(0.045, 0.05, 0.045, d, x + (w > dd ? o : 0), 0.26, z + (w > dd ? 0 : o)); } };
    wall(0, 0.35, 0.8, 0.07); wall(0, -0.35, 0.8, 0.07); wall(-0.4, 0, 0.07, 0.7); wall(0.4, 0, 0.07, 0.7);
    for (const [x, z, r, h] of [[-0.4, 0.35, 0.13, 0.42], [0.4, 0.35, 0.12, 0.36], [0.4, -0.35, 0.15, 0.58], [-0.4, -0.35, 0.12, 0.38]]) { k.cyl(r * 1.12, r, h, 12, c, x, 0, z); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; k.box(0.04, 0.055, 0.04, d, x + Math.cos(a) * r * 0.88, h, z + Math.sin(a) * r * 0.88, -a); } }
    k.box(0.36, 0.44, 0.3, '#d3aa76', -0.05, 0, -0.1); k.box(0.14, 0.18, 0.09, '#6b4a30', 0, 0, 0.35); k.pop();
    for (const [x, z] of [[0.8, 0.5], [0.95, 0.2], [0.7, 0.75], [-0.75, 0.6]]) k.palm(x, z, 0.3);
  },
  surabaya(k) {
    k.cyl(0.36, 0.36, 0.03, 20, '#cfc8b4'); k.cyl(0.24, 0.22, 0.04, 20, '#e2dcc9', 0, 0.03, 0); k.cyl(0.1, 0.085, 0.1, 10, '#d8d0ba', 0, 0.07, 0); k.cyl(0.085, 0.03, 0.95, 10, '#f3eedf', 0, 0.17, 0); k.cyl(0.032, 0.002, 0.14, 10, '#e2b34a', 0, 1.12, 0);
    [[-0.62, -0.25, 0.13, 0.4], [-0.45, -0.5, 0.14, 0.55], [-0.15, -0.62, 0.13, 0.36], [0.5, -0.5, 0.14, 0.48], [0.2, -0.55, 0.12, 0.6], [-0.78, 0, 0.12, 0.3]].forEach(([x, z, w, h], i) => k.tower(x, z, w, h, ['#e8dcc4', '#d9c3a0', '#cdd0c2'][i % 3], i * 0.4));
    for (let i = 0; i < 12; i++) { const a = 0.3 + i / 12 * 3.0; k.house(Math.cos(a) * (0.58 + (i % 2) * 0.2), Math.sin(a) * (0.5 + (i % 2) * 0.16), 0.14, i, '#f0e3c8', '#c8603c'); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; k.tree(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.13); }
  },
  probolinggo(k) { // Bromo, Batok, lautan pasir
    k.cyl(1.0, 0.92, 0.05, 18, '#b9a284'); k.peak(0.05, 0.05, 0.62, 0.55, ['#a07c5c', '#8d6a4e', '#a98868'], 11, 0.03, 0.3);
    k.peak(-0.5, 0.35, 0.36, 0.42, ['#7f9257', '#94805a', '#a98f68'], 9, 0.03, 0.1); k.peak(-0.35, -0.55, 0.55, 0.75, ['#6b8a4d', '#87795a', '#a58c6c'], 10); k.peak(0.65, -0.5, 0.5, 0.5, ['#6b8a4d', '#7f8a55', '#9c8a66'], 10);
    for (let i = 0; i < 12; i++) k.pine(0.55 + k.r() * 0.45, 0.35 + k.r() * 0.45, 0.14);
  },
  malang(k) {
    k.cyl(0.24, 0.24, 0.02, 20, '#8fb765'); k.cyl(0.1, 0.1, 0.02, 14, '#86c0bb', 0, 0.02, 0); k.cyl(0.03, 0.015, 0.34, 8, '#4f5b5b', 0, 0.03, 0); k.cyl(0.03, 0.003, 0.07, 6, '#e2b34a', 0, 0.37, 0);
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 * 2, R = 0.38 + (i % 3) * 0.15; k.house(Math.cos(a) * R, Math.sin(a) * R, 0.15 + (i % 4) * 0.012, -a + 1.57, i % 5 ? '#f4e8d0' : '#e6d3ae', i % 3 ? '#c65a3a' : '#a9482f'); }
    k.box(0.12, 0.34, 0.12, '#f4ecd8', 0.32, 0, -0.35); k.hip(0.16, 0.22, 0.16, '#a9482f', 0.32, 0.34, -0.35);
    for (let i = 0; i < 46; i++) { const a = k.r() * 6.283, R = 0.8 + k.r() * 0.3; k.pine(Math.cos(a) * R, Math.sin(a) * R, 0.15 + k.r() * 0.08); }
  },
  cirebon(k) {
    const b = '#b5573a', t = '#8f4a33'; k.box(1.5, 0.03, 1.1, '#d6c7a3');
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) k.box(0.2 - i * 0.028, 0.08, 0.16 - i * 0.012, i % 2 ? t : b, s * (0.17 + 0 * i) + s * (0.2 - i * 0.028) / 2 - s * 0.1, 0.03 + i * 0.08, 0.5); k.box(0.42, 0.12, 0.05, b, s * 0.52, 0.03, 0.5); k.box(0.42, 0.02, 0.07, '#e6d8b8', s * 0.52, 0.15, 0.5); k.box(0.05, 0.12, 0.95, b, s * 0.72, 0.03, 0); }
    const pend = (x, z, w, d, h) => { k.box(w, 0.04, d, '#e9dcbf', x, 0.03, z); for (const i of [-1, 0, 1]) for (const j of [-1, 1]) k.cyl(0.014, 0.014, h, 6, '#6e4a2e', x + i * w * 0.42, 0.07, z + j * d * 0.42); k.hip(w * 1.2, 0.12, d * 1.25, '#a95738', x, 0.07 + h, z, 0, 0.5); k.hip(w * 0.6, 0.2, d * 0.62, '#bd6743', x, 0.18 + h, z, 0, 0.12); };
    pend(0, 0.1, 0.62, 0.36, 0.16); pend(0, -0.32, 0.9, 0.34, 0.2); pend(-0.5, 0.2, 0.24, 0.24, 0.12); pend(0.5, 0.2, 0.24, 0.24, 0.12);
    for (let i = 0; i < 16; i++) k.tree(-0.85 + (i % 2) * 1.7, -0.5 + i * 0.066, 0.17); for (let i = 0; i < 8; i++) k.palm(-0.6 + i * 0.17, -0.62, 0.22);
  },
  jakarta(k) {
    k.box(1.0, 0.025, 1.0, '#93b868'); k.box(0.16, 0.028, 1.0, '#ded4ba'); k.box(1.0, 0.028, 0.16, '#ded4ba'); k.box(0.42, 0.05, 0.42, '#e7dfca'); k.hip(0.42, 0.12, 0.42, '#efe8d6', 0, 0.17, 0, 0, 0.6); k.add(new THREE.CylinderGeometry(0.33, 0.12, 0.12, 4), '#f2ebda', 0, 0.13, 0, 0, Math.PI / 4);
    k.box(0.44, 0.03, 0.44, '#e0d7c0', 0, 0.19, 0); k.add(new THREE.CylinderGeometry(0.028, 0.065, 0.85, 4), '#f6f0e2', 0, 0.64, 0, 0, Math.PI / 4); k.box(0.11, 0.035, 0.11, '#e9e1cd', 0, 1.05, 0);
    k.cyl(0.03, 0.052, 0.05, 8, '#d99a2b', 0, 1.085, 0); k.cyl(0.052, 0.004, 0.13, 8, '#f0b637', 0, 1.135, 0);
    [[-0.68, -0.3, 0.15, 0.62], [-0.72, 0.05, 0.14, 0.45], [-0.55, -0.62, 0.16, 0.85], [-0.25, -0.7, 0.15, 0.6], [0.1, -0.72, 0.16, 0.95], [0.4, -0.68, 0.15, 0.7], [0.68, -0.6, 0.15, 0.52], [-0.7, 0.35, 0.13, 0.35], [-0.88, -0.15, 0.13, 0.5], [0.25, -0.92, 0.14, 0.6]].forEach(([x, z, w, h], i) => k.tower(x, z, w, h, ['#dfd6c2', '#c3ccc8', '#d5bd97'][i % 3], i % 2 * 0.2));
    for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; const x = Math.cos(a) * 0.44, z = Math.sin(a) * 0.44; if (Math.abs(x) > 0.1 && Math.abs(z) > 0.1) k.tree(x, z, 0.14); }
  },
  bandung(k) { // gedung kolonial beratap tumpang
    const w = '#f6efdf'; k.box(1.5, 0.025, 0.95, '#9cbc70'); k.box(0.3, 0.028, 0.45, '#ddd2b6', 0, 0, 0.25);
    k.box(1.2, 0.2, 0.28, w, 0, 0.025, -0.1); k.hip(1.28, 0.13, 0.36, '#a5573b', 0, 0.225, -0.1, 0, 0.45); for (const x of [-0.52, 0.52]) { k.box(0.24, 0.24, 0.42, w, x, 0.025, -0.06); k.hip(0.3, 0.15, 0.5, '#b5623f', x, 0.265, -0.06, 0, 0.2); arches(k, x - 0.1, x + 0.1, 0.152, 0.05, 0.14, 3, '#6f6250'); }
    arches(k, -0.4, 0.4, 0.045, 0.05, 0.13, 12, '#6f6250'); k.box(0.32, 0.34, 0.34, w, 0, 0.025, -0.08); arches(k, -0.12, 0.12, 0.095, 0.05, 0.22, 3, '#6f6250');
    k.hip(0.42, 0.1, 0.44, '#8f4a33', 0, 0.365, -0.08, 0, 0.55); k.box(0.2, 0.06, 0.2, w, 0, 0.465, -0.08); k.hip(0.28, 0.08, 0.28, '#8f4a33', 0, 0.525, -0.08, 0, 0.5); k.box(0.12, 0.04, 0.12, w, 0, 0.605, -0.08); k.hip(0.17, 0.09, 0.17, '#8f4a33', 0, 0.645, -0.08, 0, 0.1); k.cyl(0.006, 0.006, 0.16, 5, '#d9a83c', 0, 0.73, -0.08); for (let i = 0; i < 4; i++) k.add(new THREE.IcosahedronGeometry(0.014, 0), '#e2b34a', 0, 0.77 + i * 0.03, -0.08);
    for (let i = 0; i < 20; i++) k.pine(-0.8 + i * 0.084, -0.48 - (i % 3) * 0.08, 0.2); for (let i = 0; i < 10; i++) k.tree(-0.65 + i * 0.144, 0.42, 0.13);
  },
  yogya(k) {
    const spire = (x, z, s) => { k.push(x, 0, z, s); const c = ['#8f8674', '#a09580', '#857b6a']; k.box(0.5, 0.08, 0.5, c[0]); k.box(0.42, 0.06, 0.42, c[1], 0, 0.08, 0); k.box(0.28, 0.2, 0.28, c[0], 0, 0.14, 0); k.box(0.1, 0.15, 0.3, '#4e463b', 0, 0.14, 0);
      for (let i = 0; i < 5; i++) { const w = 0.34 - i * 0.055, y = 0.34 + i * 0.105; k.box(w, 0.045, w, c[i % 3], 0, y, 0); k.box(w * 0.78, 0.06, w * 0.78, c[(i + 1) % 3], 0, y + 0.045, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(0.02, 0.004, 0.07, 5, c[1], a * w * 0.43, y + 0.045, b * w * 0.43); } k.cyl(0.04, 0.004, 0.16, 6, c[1], 0, 0.865, 0); k.pop(); };
    k.box(1.5, 0.04, 0.9, '#b9ad92', 0, 0, -0.15); spire(0, -0.2, 1); spire(-0.48, -0.15, 0.72); spire(0.48, -0.15, 0.72); spire(-0.3, 0.16, 0.38); spire(0.3, 0.16, 0.38); spire(0, 0.16, 0.38);
    k.push(1.5, 0, -0.15, 1); k.box(0.2, 0.05, 0.2, '#e9e0c8'); k.box(0.12, 0.14, 0.12, '#fbf6e8', 0, 0.05, 0); k.box(0.14, 0.02, 0.14, '#dba93c', 0, 0.19, 0); k.box(0.08, 0.12, 0.08, '#fbf6e8', 0, 0.21, 0); k.box(0.1, 0.018, 0.1, '#dba93c', 0, 0.33, 0); k.cyl(0.045, 0.006, 0.2, 8, '#fbf6e8', 0, 0.348, 0); k.cyl(0.012, 0.001, 0.06, 5, '#dba93c', 0, 0.548, 0); k.pop();
    for (let i = 0; i < 22; i++) k.tree(-0.95 + i * 0.09, -0.72 - (i % 3) * 0.07, 0.2);
  },
};

export function car(k) { // menghadap +x
  const c = '#f1ead9', d = '#4b4238', g = '#54707a'; k.box(1, 0.2, 0.46, c, 0, 0.13, 0); k.box(0.62, 0.2, 0.42, g, -0.1, 0.33, 0); k.box(0.66, 0.05, 0.45, c, -0.11, 0.51, 0); for (const x of [-0.41, -0.1, 0.2]) k.box(0.04, 0.2, 0.44, c, x, 0.33, 0);
  k.box(0.03, 0.06, 0.1, '#ffe9a8', 0.5, 0.22, 0.14); k.box(0.03, 0.06, 0.1, '#ffe9a8', 0.5, 0.22, -0.14); k.box(0.03, 0.06, 0.08, '#c4432f', -0.5, 0.22, 0.16); k.box(0.03, 0.06, 0.08, '#c4432f', -0.5, 0.22, -0.16); k.box(1.04, 0.05, 0.48, d, 0, 0.11, 0);
  k.box(0.4, 0.06, 0.3, '#a8643c', -0.12, 0.56, 0); for (const x of [-0.3, 0.3]) for (const z of [-0.22, 0.22]) k.add(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 12), '#3a332c', x, 0.12, z, Math.PI / 2);
}
export function bus(k) { // bis wisata, menghadap +x
  const c = '#f1ead9', g = '#4b6873'; k.box(1.45, 0.52, 0.46, c, 0, 0.13, 0); k.box(1.46, 0.09, 0.47, '#d9773a', 0, 0.2, 0); k.box(1.3, 0.2, 0.47, g, -0.03, 0.37, 0); k.box(0.03, 0.27, 0.4, g, 0.72, 0.33, 0); for (let i = 0; i < 6; i++) k.box(0.025, 0.2, 0.475, c, -0.55 + i * 0.22, 0.37, 0);
  k.box(0.5, 0.05, 0.3, '#ddd3bd', -0.15, 0.65, 0); for (const z of [-0.15, 0.15]) { k.box(0.02, 0.06, 0.09, '#ffe9a8', 0.73, 0.2, z); k.box(0.02, 0.07, 0.07, '#c4432f', -0.73, 0.22, z); } for (const x of [-0.46, 0.46]) for (const z of [-0.22, 0.22]) k.add(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), '#3a332c', x, 0.12, z, Math.PI / 2);
}
export function gerbong(k, depan) { // satu gerbong kereta, panjang 1,2
  const c = '#f1ead9', b = '#2f6f86', g = '#3f5661'; k.box(depan ? 0.95 : 1.14, 0.4, 0.4, c, depan ? -0.1 : 0, 0.12, 0); k.box(depan ? 0.95 : 1.15, 0.12, 0.41, b, depan ? -0.1 : 0, 0.14, 0); k.box(depan ? 0.8 : 1, 0.13, 0.41, g, depan ? -0.12 : 0, 0.32, 0); k.box(depan ? 0.9 : 1.08, 0.04, 0.32, '#cfc6b2', depan ? -0.1 : 0, 0.52, 0);
  if (depan) { const g1 = new THREE.CylinderGeometry(0.1, Math.SQRT1_2, 1, 4); g1.rotateY(Math.PI / 4); k.add(g1, b, 0.49, 0.3, 0, 0, 0, -Math.PI / 2, 0.38, 0.28, 0.4); k.box(0.03, 0.06, 0.06, '#ffe9a8', 0.56, 0.2, 0.09); k.box(0.03, 0.06, 0.06, '#ffe9a8', 0.56, 0.2, -0.09); }
  for (const x of [-0.38, 0.3]) for (const z of [-0.17, 0.17]) k.add(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 10), '#3a332c', x, 0.075, z, Math.PI / 2);
}
export function plane(k) { // pesawat kertas menghadap +x
  const n = [0.75, 0, 0], a = '#fffaf0', b = '#ece2cf'; const L = [-0.5, 0.1, -0.52], R = [-0.5, 0.1, 0.52], cl = [-0.5, 0.05, -0.07], cr = [-0.5, 0.05, 0.07], keel = [-0.48, -0.2, 0];
  for (const [p, q, r, c] of [[n, L, cl, a], [n, cr, R, a], [n, cl, keel, b], [n, keel, cr, b]]) { k.tri(p, q, r, c); k.tri(p, r, q, c); }
}
export function flower(k, col, col2, s = 1) {
  const petal = (len, wid, tilt, a, y, c) => { const N = 5, P = (i, j) => { const u = i / N, w = Math.sin(Math.PI * Math.pow(u, 0.75) * 0.93 + 0.1) * wid, r = 0.06 + u * len * Math.cos(tilt + u * 0.25), h = y + u * len * Math.sin(tilt) + 0.18 * len * Math.sin(u * 3.1) - 0.15 * len * u * u + Math.abs(j) * w * 0.28; const x = r, z = j * w; return [(x * Math.cos(a) - z * Math.sin(a)) * s, h * s, (x * Math.sin(a) + z * Math.cos(a)) * s]; };
    for (let i = 0; i < N; i++) for (const j of [-1, 0]) { const p = P(i, j), q = P(i + 1, j), r = P(i + 1, j + 1), t = P(i, j + 1); k.tri(p, t, q, c); k.tri(q, t, r, c); k.tri(p, q, t, c); k.tri(q, r, t, c); } };
  for (let i = 0; i < 5; i++) petal(1.5, 0.3, 0.05, i * 1.257 + 0.5, 0, i % 2 ? '#4c8068' : '#3d6d52');
  for (let i = 0; i < 8; i++) petal(1.05, 0.34, 0.25, i * 0.785, 0.1, col); for (let i = 0; i < 7; i++) petal(0.78, 0.28, 0.65, i * 0.898 + 0.3, 0.14, col2); for (let i = 0; i < 5; i++) petal(0.48, 0.2, 1.05, i * 1.257, 0.16, col);
  k.add(new THREE.IcosahedronGeometry(0.13 * s, 1), '#e9bd55', 0, 0.35 * s, 0);
}
export function oldCamera(k) {
  k.box(2.6, 1.35, 0.9, '#5b4030'); k.box(2.66, 0.28, 0.94, '#cfc4ae', 0, 1.35, 0); k.box(2.66, 0.14, 0.94, '#cfc4ae'); k.box(0.8, 0.3, 0.7, '#d9cfba', 0, 1.63, 0); k.box(0.45, 0.16, 0.05, '#3d5560', 0, 1.7, 0.36);
  const r = (a, b, h, c, z) => k.add(new THREE.CylinderGeometry(b, a, h, 24), c, 0, 0.78, z, Math.PI / 2, 0, 0, 1, 1, 1, 0.02); r(0.62, 0.62, 0.25, '#cfc4ae', 0.55); r(0.54, 0.52, 0.35, '#3a322b', 0.8); r(0.42, 0.42, 0.06, '#b9ad94', 0.98); r(0.34, 0.34, 0.04, '#35586a', 1.02); r(0.15, 0.15, 0.03, '#7fb0ba', 1.04);
  k.cyl(0.2, 0.2, 0.16, 14, '#b5aa92', -0.95, 1.63, 0); k.cyl(0.14, 0.14, 0.2, 14, '#b5aa92', 0.95, 1.63, 0); k.cyl(0.07, 0.07, 0.1, 10, '#c4432f', 0.6, 1.63, 0.1);
}
export function paperBoat(k, c = '#f7efdd') {
  const A = [-1, 0.62, 0], B = [1, 0.62, 0], a = [-0.5, 0, 0], b = [0.5, 0, 0], F = [0, 0.3, 0.42], G = [0, 0.3, -0.42], T = [0, 1.05, 0], l = [-0.5, 0.35, 0], r = [0.5, 0.35, 0];
  for (const [p, q, s, x] of [[A, a, F, 0], [a, b, F, 0], [b, B, F, 0], [A, G, a, 1], [a, G, b, 1], [b, G, B, 1], [l, F, T, 0], [F, r, T, 0], [l, T, G, 1], [G, T, r, 1]]) { k.tri(p, q, s, x ? '#e3d8c0' : c); k.tri(p, s, q, x ? '#e3d8c0' : c); }
}
export function pinGeometry() { // ujung di (0,0), tinggi 1
  const s = new THREE.Shape(), r = 0.33, cy = 0.67; s.moveTo(0, 0); s.bezierCurveTo(-0.07, 0.2, -r, 0.4, -r, cy); s.absarc(0, cy, r, Math.PI, 0, true); s.bezierCurveTo(r, 0.4, 0.07, 0.2, 0, 0);
  const h = new THREE.Path(); h.absarc(0, cy, 0.14, 0, Math.PI * 2, false); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.035, bevelSegments: 4, curveSegments: 28 }); g.translate(0, 0.03, -0.05); return g;
}
