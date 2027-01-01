import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Kit, LANDMARK, rng, car, bus, gerbong, plane, flower, oldCamera, paperBoat, pinGeometry } from './models.js';
import './ikon.js';

const RUTE = await (await fetch('rute.json')).json(), { T, te, legs: LEGS, stops: STOPS, kota: CITY } = RUTE;
const TEGAK = RUTE.rasio === '9:16', W = TEGAK ? 1080 : 1920, H = TEGAK ? 1920 : 1080, FOV = TEGAK ? 50 : 32, TOP = 0.035;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = t => t * t * t * (t * (6 * t - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;
// ---------- Rute dari timeline.txt (lihat buat.py) ----------
const PS = Object.values(CITY).map(q => q.p), rentang = j => [Math.min(...PS.map(p => p[j])), Math.max(...PS.map(p => p[j]))];
const [lo0, lo1] = rentang(0), [la0, la1] = rentang(1), F = clamp(Math.max((lo1 - lo0) / 54, (la1 - la0) / 27), .2, 5); // besar lembar peta
const CX = (lo0 + lo1) / 2, CY = (la0 + la1) / 2 - 5 * F, HX = TEGAK ? 31 : 43, HY = TEGAK ? clamp(Math.min(84 - CY, CY + 62) / F, 26, 38) : 26, L0 = CX - HX * F, L1 = CX + HX * F, B0 = CY - HY * F, B1 = CY + HY * F;
const X = lon => lon - CX, Z = lat => CY - lat, jarak = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const GURUN = [[-17, 70, 13, 33, 3], [45, 72, 28, 41, 3], [41, 52, 3, 13, 2], [76, 110, 31, 44, 3], [117, 143, -31, -19, 3], [-118, -103, 26, 38, 2], [13, 21, -29, -18, 2], [-72, -68, -28, -15, 1]];
const HIJAU = [[30.1, 32, 30.3, 31.6, .25], [-10, -1, 32.9, 36, .5], [-1, 11, 35, 37.5, .5], [34.8, 36.5, 31.5, 37, .4]]; // delta Nil, Maroko utara, Aljazair-Tunisia, Syam
const acak = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }, halus = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return lerp(lerp(acak(i, j), acak(i + 1, j), a), lerp(acak(i, j + 1), acak(i + 1, j + 1), a), b); };
const liku = (x, y) => halus(x * .13, y * .13) * .55 + halus(x * .4, y * .4) * .3 + halus(x * 1.1, y * 1.1) * .15 - .5;
const kotak = ([a, b, c, d, s], lo, la) => smooth(a - s, a + s, lo) * (1 - smooth(b - s, b + s, lo)) * smooth(c - s, c + s, la) * (1 - smooth(d - s, d + s, la));
const gurun = (lo, la) => { const x = lo + liku(lo, la) * 13, y = la + liku(lo + 50, la + 20) * 9, u = lo + liku(lo * 5, la * 5) * .5; return Math.max(...GURUN.map(q => kotak(q, x, y)), la > 15 && la < 28 && lo > 33 && lo < 59 ? 1 : 0) * (1 - Math.max(...HIJAU.map(q => kotak(q, u, la)))); };
// wilayah yang memang berbukit: [bujur, bujur, lintang, lintang, tinggi, kerapatan]
const BUKIT = [[-6, -3.4, 56.4, 58.5, .1, 2.5], [-4.6, -2.6, 55, 55.55, .055, 1.2], [-2.4, -1.75, 53.75, 55, .045, 1], [-4.4, -3.2, 51.8, 53.1, .07, 1.6], [-5.6, -3.6, 34.8, 35.35, .07, 1.5], [101.5, 102.1, 3.3, 5.6, .085, 2.5], [38.6, 42, 17, 21.1, .1, 1.6], [37.2, 39.9, 23.3, 27, .08, 1.5], [39.9, 40.8, 21, 22, .09, 2], [33.4, 34.6, 28, 29.5, .1, 2], [30.5, 42, 39.5, 41.3, .07, 1], [99, 102, 14, 20, .08, 1], [126.5, 129, 35, 38, .07, 1.2], [13, 17, 43, 46.5, .08, 1.2], [9, 15, 41.5, 44.3, .06, 1], [-8, -1, 42.3, 43.3, .08, 1.5], [119, 121, -4, 1, .08, 1.5]];
// luas dan gaya kota
const LUAS = { london: .58, jakarta: .48, istanbul: .46, kairo: .42, singapura: .34, kualalumpur: .42, dubai: .4, abudhabi: .32, manchester: .4, edinburgh: .3, mekkah: .34, madinah: .36, rabat: .26, tangier: .22, marrakesh: .3, alexandria: .3, tokyo: .6, paris: .5 };
const LUAS_IKON = { besar: .42, sedang: .28, kecil: .14, gedung: .42, menara: .42, petronas: .4, london: .5, balaikota: .32, masjid: .26, maroko: .26, mercusuar: .2, kampung: .14, pantai: .1, candi: .12, gunung: 0, kastil: .25, piramida: .3, surabaya: .34, bandung: .32, yogya: .26, malang: .22, cirebon: .2, muscat: .24, fujairah: .14, hatta: 0, probolinggo: 0 };
const gaya = (k, [lo, la]) => /^(mekkah|madinah)$/.test(k) ? 'haram' : /^(dubai|abudhabi|sharjah|doha|kuwait|manama|riyadh)$/.test(k) ? 'teluk' : lo > 26 && lo < 45 && la > 36 && la < 42 ? 'turki' : lo < 46 && la > 36.3 ? 'eropa' : lo < 0 && la > 27 ? 'maroko' : lo < 62 && la > 12 ? 'arab' : 'tropis';
const SUNGAI = [[.028, [[-1.9, 51.66], [-1.25, 51.68], [-1, 51.46], [-.72, 51.5], [-.5, 51.36], [-.28, 51.31], [-.08, 51.36], [.12, 51.42], [.32, 51.44], [.55, 51.47]]], [.032, [[32.9, 24], [32.7, 25.9], [31.8, 26.6], [30.9, 27.8], [30.95, 29], [31.42, 29.6], [31.46, 30.05], [31.25, 30.3]]], [.024, [[31.25, 30.3], [30.85, 30.65], [30.72, 31], [30.45, 31.4]]], [.024, [[31.25, 30.3], [31.4, 30.75], [31.55, 31.1], [31.82, 31.42]]], [.05, [[103.46, 1.33], [103.56, 1.43], [103.67, 1.5], [103.8, 1.535], [103.93, 1.505], [104.06, 1.465], [104.2, 1.4]]]];
const FOKUS = PS.slice(); for (const g of LEGS) if (g.mode !== 'pesawat') { const a = CITY[g.dari].p, b = CITY[g.ke].p, n = Math.ceil(jarak(a, b) / .7); for (let i = 1; i < n; i++) FOKUS.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); }
let isLand, CAM;

// Letakkan pin dan bangunan di darat, tidak saling menindih.
function tempatkan(polys) {
  const penuh = (p, r) => { let n = 0; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; n += isLand(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r) ? 1 : 0; } return n / 12; };
  const jadi = Object.values(CITY).filter(q => q.l); let pulau = 0;
  for (const q of Object.values(CITY)) { if (q.l) continue; const o = q.p; let ok = null;
    for (let r = 0; r < .75 && !ok; r += .03) for (let i = 0; i < (r ? 20 : 1); i++) { const a = i / 20 * 6.283, p = [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r]; if (isLand(...p) && penuh(p, .045) === 1 && jadi.every(z => jarak(z.p, p) > .27 && (!z.l || jarak(z.l, p) > z.s * .85 + .05))) { ok = p; break; } }
    if (!ok) { ok = o; pulau++; polys.push([[...Array(26)].map((_, i) => { const a = -i / 26 * 6.283, r = .3 + .05 * Math.sin(i * 1.9) + .03 * Math.sin(i * 4.1); return [o[0] - .1 + Math.cos(a) * r * 1.15, o[1] + Math.sin(a) * r * .8]; })]); q.pulau = true; }
    q.p = ok; jadi.push(q); }
  return { pulau, bangunan() { for (const q of Object.values(CITY)) { if (q.l) continue; const lain = jadi.filter(z => z !== q), dk = Math.min(9, ...lain.map(z => jarak(z.p, q.p))); let best = null;
    for (let s = clamp(dk * .42, .09, .22); s > .06; s *= .86) { for (const [a, k] of [[180, .5], [165, .45], [195, .3], [0, .4], [15, .35], [145, .3], [35, .2], [90, .1], [120, .2], [60, .15], [215, 0], [-35, 0]]) { const r = s * 1 + .035, l = [q.p[0] + Math.cos(a / 57.3) * r, q.p[1] + Math.sin(a / 57.3) * r]; if (!lain.every(z => jarak(z.p, l) > s * .9 + .06 && (!z.l || jarak(z.l, l) > (s + z.s) * .85))) continue; const v = penuh(l, s * .8) * 4 + penuh(l, s * .4) * 2 + k + s * 3; if (!best || v > best.v) best = { v, l, s }; } }
    if (!best) best = { l: [q.p[0] - .1, q.p[1]], s: .07 }; q.l = best.l; q.s = best.s; } } };
}
// Cari jalan darat (atau laut untuk kapal) di atas peta.
function cariJalan(A, B, laut) {
  const m = Math.max(.8, jarak(A, B) * .35), x0 = Math.min(A[0], B[0]) - m, y0 = Math.min(A[1], B[1]) - m, w = Math.abs(A[0] - B[0]) + 2 * m, h = Math.abs(A[1] - B[1]) + 2 * m, st = Math.max(.025, Math.max(w, h) / 190), nx = Math.ceil(w / st) + 1, ny = Math.ceil(h / st) + 1;
  const C = Object.values(CITY), cost = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = [x0 + i * st, y0 + j * st], d = isLand(...p), e = .05, tepi = [[e, 0], [-e, 0], [0, e], [0, -e]].filter(o => isLand(p[0] + o[0], p[1] + o[1]) !== d).length; let c = laut ? (d ? 14 : 1 + tepi * .5) : d ? 1 + tepi * .7 : 1e9; if (c < 1e8) for (const q of C) if (jarak(q.l, p) < q.s * .85) c += 6; cost[j * nx + i] = c; }
  const id = p => Math.round((p[1] - y0) / st) * nx + Math.round((p[0] - x0) / st), s = id(A), e = id(B), D = new Float64Array(nx * ny).fill(Infinity), dari = new Int32Array(nx * ny).fill(-1), H = [[0, s]]; D[s] = 0; cost[e] = Math.min(cost[e], 3);
  const masuk = x => { let i = H.push(x) - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, keluar = () => { const r = H[0], z = H.pop(); if (H.length) { H[0] = z; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return r; };
  while (H.length) { const [d, u] = keluar(); if (u === e) break; if (d > D[u]) continue; const ux = u % nx, uy = u / nx | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = ux + a, y = uy + b; if ((!a && !b) || x < 0 || y < 0 || x >= nx || y >= ny) continue; const v = y * nx + x; if (cost[v] > 1e8) continue; const q = d + cost[v] * Math.hypot(a, b); if (q < D[v]) { D[v] = q; dari[v] = u; masuk([q, v]); } } }
  if (D[e] === Infinity) return null; const P = []; for (let u = e; u !== -1; u = dari[u]) P.unshift([x0 + (u % nx) * st, y0 + (u / nx | 0) * st]); P[0] = A; P[P.length - 1] = B;
  const darat = Q => Q.filter(p => isLand(...p)).length / Q.length, awal = darat(P); let Q = P; for (let k = 0; k < 40; k++) { const N = Q.map((p, i) => i && i < Q.length - 1 ? [(Q[i - 1][0] + 2 * p[0] + Q[i + 1][0]) / 4, (Q[i - 1][1] + 2 * p[1] + Q[i + 1][1]) / 4] : p); if (!laut && darat(N) < awal) break; Q = N; }
  const lompat = Math.max(1, Math.round(.09 / st), Math.floor(Q.length / 60)), R = Q.filter((_, i) => i % lompat === 0 && i < Q.length - lompat * .6); R.push(B); return R.length > 2 ? R : [A, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], B];
}
function susunRute() {
  LEGS.forEach((g, i) => { g[0] = g.a; g[1] = g.b; const a = CITY[g.dari].p, b = CITY[g.ke].p; let P = null; g.L = jarak(a, b);
    if (g.mode !== 'pesawat') { P = cariJalan(a, b, g.mode === 'kapal'); if (!P) { console.log(`CATATAN: tidak ada jalan darat ${CITY[g.dari].n} - ${CITY[g.ke].n}, diganti pesawat`); g.mode = 'pesawat'; } }
    g.air = g.mode === 'pesawat';
    if (g.air) { const A = new THREE.Vector3(X(a[0]), TOP, Z(a[1])), B = new THREE.Vector3(X(b[0]), TOP, Z(b[1])), h = clamp(g.L * .1, .2, 7), n = [(b[1] - a[1]) / g.L, (b[0] - a[0]) / g.L]; const V = []; for (let k = 0; k <= 160; k++) { const u = k / 160, v = A.clone().lerp(B, u), s = Math.sin(Math.PI * u); v.y = TOP + .01 + h * Math.pow(s, 1.15); v.x += n[0] * s * g.L * .07; v.z += n[1] * s * g.L * .07; V.push(v); } g.curve = new THREE.CatmullRomCurve3(V); }
    else g.curve = new THREE.CatmullRomCurve3(P.map(q => new THREE.Vector3(X(q[0]), TOP + .004, Z(q[1]))), false, 'centripetal');
    g.curve.arcLengthDivisions = 600; });
  // kamera: geser bujur, geser lintang, jarak, pitch, yaw
  const K = [[0, -.04, .05, 3, 31, -20], [LEGS[0].a, -.05, .06, 2, 31, -12]];
  LEGS.forEach((g, i) => { const d = g.b - g.a, s = i % 2 ? -1 : 1, akhir = i === LEGS.length - 1 ? te : LEGS[i + 1].a;
    if (g.air) for (const [u, k, m, p] of [[.29, .23, 2.4, 40], [.52, .53, 2.9, 46], [.77, .19, 2.3, 40]]) K.push([g.a + d * u, 0, .05, Math.max(m, g.L * k), g.L > 12 ? p : 38, s * 4]);
    else K.push([(g.a + g.b) / 2, 0, .1, clamp(1.35 + g.L * .55, 1.5, 15), 39, 0]);
    K.push([g.b, -.07, .06, 1.95, 32, s * 7], [akhir, -.08, .06, 1.65, 30, s * 15]); });
  K.push([te + 1, 0, 0, Math.max(3, 12 * F), 42, -4], [te + 2.3, 0, 0, 62 * F, 55, 0], [te + 3.9, 0, 0, 92 * F, 60, 0], [T, 0, 0, 110 * F, 57, 0]); if (TEGAK) { const n = K.length; K.forEach((k, i) => { const j = n - 1 - i; if (j > 2) { k[3] *= 1.28; k[4] += 5; } else k[3] = [124, 108, 80][j] * F; }); } CAM = K;
}
function pchip(col, t, f = x => x) {
  const K = CAM; if (t <= K[0][0]) return f(K[0][col]); const n = K.length; let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++;
  const y = j => f(K[j][col]), h = j => K[j + 1][0] - K[j][0], s = j => (y(j + 1) - y(j)) / h(j);
  const m = j => { if (j === 0 || j === n - 1) return 0; const a = s(j - 1), b = s(j); return a * b <= 0 ? 0 : 3 * (h(j - 1) + h(j)) / ((2 * h(j) + h(j - 1)) / a + (h(j) + 2 * h(j - 1)) / b); };
  const u = clamp((t - K[i][0]) / h(i)), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y(i) + (u3 - 2 * u2 + u) * h(i) * m(i) + (-2 * u3 + 3 * u2) * y(i + 1) + (u3 - u2) * h(i) * m(i + 1);
}

// ---------- Renderer ----------
const out = document.getElementById('out'); out.width = W; out.height = H; for (const e of [out, document.getElementById('main')]) { e.style.width = W + 'px'; e.style.height = H + 'px'; }
const g2 = out.getContext('2d');
const gl = document.createElement('canvas');
const R = new THREE.WebGLRenderer({ canvas: gl, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
R.setSize(W, H, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = true;
const scene = new THREE.Scene(), glow = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 500);
scene.background = new THREE.Color('#c9a878');
const sun = new THREE.DirectionalLight('#ffdba6', 3.5); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 3; scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight('#dfe6ee', '#b98f5e', 1.15));
const SUN = new THREE.Vector3(-0.78, 0.6, 0.22).normalize();

// ---------- Data pantai (Natural Earth 1:10 juta) ----------
async function landRings() {
  const T = await (await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/land-10m.json')).json();
  const { scale: s, translate: o } = T.transform;
  const arcs = T.arcs.map(a => { let x = 0, y = 0; return a.map(d => [(x += d[0]) * s[0] + o[0], (y += d[1]) * s[1] + o[1]]); });
  const ring = ids => { const r = []; for (const i of ids) { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; for (let k = r.length ? 1 : 0; k < a.length; k++) r.push(a[k]); } return r; };
  const clip = r => { for (const [ax, v, sg] of [[0, L0, 1], [0, L1, -1], [1, B0, 1], [1, B1, -1]]) { const o = []; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], a = (p[ax] - v) * sg, b = (q[ax] - v) * sg; if (a >= 0) o.push(p); if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); o.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } } r = o; if (r.length < 3) return r; } return r; };
  const near = p => FOKUS.some(q => Math.abs(q[0] - p[0]) < 3 && Math.abs(q[1] - p[1]) < 3);
  const thin = r => { const o = []; for (const p of r) { const q = o[o.length - 1], m = near(p) ? 0.014 : 0.09; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > m) o.push(p); } return o; };
  const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
  // garis pantai yang melintasi bujur 180 disambung lurus; Antartika ditutup lewat kutub
  const lurus = r => { let k = 0; const o = r.map((p, i) => { if (i) { const d = p[0] - r[i - 1][0]; if (d > 180) k -= 360; else if (d < -180) k += 360; } return [p[0] + k, p[1]]; }); const a = o[0], z = o[o.length - 1]; if (Math.abs(z[0] - a[0]) > 180) o.push([z[0], -90], [a[0], -90]); return o; };
  const polys = []; const geoms = T.objects.land.geometries || [T.objects.land];
  for (const g of geoms) for (const P of g.type === 'Polygon' ? [g.arcs] : g.arcs) { const utuh = P.map(ring).map(lurus), bj = utuh[0].map(p => p[0]), bmin = bj.reduce((a, b) => Math.min(a, b)), bmax = bj.reduce((a, b) => Math.max(a, b)); for (const g360 of [-360, 0, 360]) { if (bmax + g360 < L0 || bmin + g360 > L1) continue; const rs = utuh.map((r, i) => { let k = g360; if (i) { while (r[0][0] + k < bmin + g360 - .01) k += 360; while (r[0][0] + k > bmax + g360 + .01) k -= 360; } return r.map(p => [p[0] + k, p[1]]); }).map(clip).map(thin).filter((r, i) => r.length > 3 && area(r) > (near(r[0]) ? 0.006 : 0.02)); if (rs.length) polys.push(rs); } }
  return polys;
}

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+3.7));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .5*vn(p)+.3*vn(p*2.1+7.)+.2*vn(p*4.3+3.);}
vec3 facet(vec2 p){vec2 i=floor(p),f=fract(p);float d=9.;vec2 b=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h22(i+g);float e=length(g+o-f);if(e<d){d=e;b=i+g;}}return vec3(h22(b+9.)*2.-1.,h21(b+2.));}
`;
const U = { uDist: { value: 2 }, uMask: { value: null }, uWide: { value: null }, uBio: { value: null }, uT: { value: 0 } };
function patch(mat, body, normal = '') {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform float uDist,uT;uniform sampler2D uMask,uWide,uBio;' + NOISE + `
      vec2 mUV(vec2 p){return vec2((p.x+${(CX - L0).toFixed(5)})/${(L1 - L0).toFixed(5)},(${(CY - B0).toFixed(5)}-p.y)/${(B1 - B0).toFixed(5)});}
      float lev(vec2 p){vec2 u=mUV(p);float w=(vn(p*6.)-.5)*.02;float a=texture2D(uMask,u).r+w,b=texture2D(uWide,u).r+w*.8*smoothstep(0.,.1,texture2D(uWide,u).r);return step(.33,a)+step(.12,a)+step(.3,b)+step(.15,b)+step(.06,b);}
      vec3 lin(vec3 c){return pow(c,vec3(2.2));}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + body).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal);
  }; mat.customProgramCacheKey = () => body + normal; return mat;
}
const GRAIN = `{float gk=900./max(uDist,.6);float n=vn(vWP.xz*gk+vWP.y*gk*.7)*.5+vn(vWP.xz*gk*.37-vWP.y*gk)*.5;diffuseColor.rgb*=.93+.14*n;}`;
const paper = patch(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.94, metalness: 0 }), GRAIN);
const landMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), `
  vec2 q=vWP.xz;float lon=q.x+(${CX.toFixed(5)}),lat=(${CY.toFixed(5)})-q.y;
  vec3 f1=facet(q*3.1),f2=facet(q*.42+11.);float far=smoothstep(4.,25.,uDist);
  vec2 wob=(vec2(fbm(q*.55),fbm(q*.55+9.))-.5)*5.;lon+=wob.x;lat+=wob.y;
  float ge=texture2D(uBio,mUV(q+wob*.05)).r;float green=1.-smoothstep(.35,.65,ge);
  vec3 sand=mix(lin(vec3(.93,.84,.67)),lin(vec3(.86,.73,.53)),fbm(q*1.3)),gr=mix(lin(vec3(.63,.73,.42)),lin(vec3(.42,.58,.32)),smoothstep(.3,.7,fbm(q*2.3+4.)));
  vec3 col=mix(sand,gr,green);
  col*=1.+mix(f1.z-.5,f2.z-.5,far)*.17;
  float panel=mod(floor((q.x+43.)/10.75)+floor((q.y+26.)/13.),2.);col*=mix(.97,1.04,panel);
  float top=step(${(TOP - 0.002).toFixed(3)},vWP.y);col=mix(lin(vec3(.97,.92,.8)),col,top);
  diffuseColor.rgb=col;${GRAIN}`, `
  if(vWP.y>${(TOP - 0.002).toFixed(3)}){vec3 a=facet(vWP.xz*3.1),b=facet(vWP.xz*.42+11.);vec2 k=mix(a.xy,b.xy,smoothstep(4.,25.,uDist))*.16;normal=normalize((viewMatrix*vec4(normalize(vec3(k.x,1.,k.y)),0.)).xyz);}`);
const seaMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.8 }), `
  vec2 q=vWP.xz;float l=lev(q);vec2 sh=vec2(-.021,.006)*clamp(uDist*.45,1.,9.);float up=lev(q+sh);
  vec3 C[6];C[0]=lin(vec3(.11,.32,.42));C[1]=lin(vec3(.15,.41,.50));C[2]=lin(vec3(.21,.52,.58));C[3]=lin(vec3(.31,.64,.66));C[4]=lin(vec3(.47,.76,.73));C[5]=lin(vec3(.68,.86,.79));
  int i=int(l+.5);vec3 col=i==0?C[0]:i==1?C[1]:i==2?C[2]:i==3?C[3]:i==4?C[4]:C[5];
  vec3 f=facet(q*.9+3.),f2=facet(q*.2+5.);float far=smoothstep(4.,25.,uDist);col*=1.+(mix(f.z,f2.z,far)-.5)*.1;
  if(up>l+.5)col*=.68;float dn=lev(q-sh*.35);if(dn<l-.5)col=mix(col,vec3(.9,.95,.9),.28);
  float panel=mod(floor((q.x+43.)/10.75)+floor((q.y+26.)/13.),2.);col*=mix(.96,1.04,panel);
  vec2 e=abs(q)-vec2(${((L1 - L0) / 2).toFixed(5)},${((B1 - B0) / 2).toFixed(5)});if(max(e.x,e.y)>0.)col=lin(vec3(.95,.89,.77));
  diffuseColor.rgb=col;${GRAIN}`, `{vec3 a=facet(vWP.xz*.9+3.);normal=normalize((viewMatrix*vec4(normalize(vec3(a.x*.06,1.,a.y*.06)),0.)).xyz);}`);
const woodMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.75 }), `
  vec2 q=vWP.xz/${F.toFixed(4)};float pl=floor(q.y/11.);float s=h21(vec2(pl,3.));float gr=fbm(vec2(q.x*.05+s*40.,q.y*1.3+s*9.+fbm(q*.07)*3.)),fi=vn(vec2(q.x*.35,q.y*9.));
  vec3 col=mix(lin(vec3(.50,.33,.20)),lin(vec3(.74,.54,.35)),gr*.8+fi*.25)*(.88+.2*s);float e=abs(fract(q.y/11.)-.5);col*=1.-.65*smoothstep(.492,.499,e);diffuseColor.rgb=col;`);

// ---------- Dunia ----------
let anim = {}, pins = {}, trails = [], carM, busM, rel = [], planeM, boatM, confetti, clouds = [], smoke = [], hero = [], finale;
async function build() {
  await Promise.all([document.fonts.load('80px "Young Serif"'), document.fonts.load('700 50px Figtree'), document.fonts.load('600 30px Figtree')]);
  const polys = await landRings(); if (CITY.singapura) polys.push([[[103.52, 1.27], [103.6, 1.39], [103.72, 1.455], [103.82, 1.465], [103.94, 1.435], [104.08, 1.4], [104.16, 1.31], [104.1, 1.21], [103.97, 1.16], [103.82, 1.14], [103.66, 1.17]]]); // diperbesar sedikit agar terbaca
  const MW = TEGAK ? 5904 : 8192, MH = Math.round(MW * (B1 - B0) / (L1 - L0));
  const draw = (w, h, blur) => { const cv = new OffscreenCanvas(w, h), x = cv.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; for (const P of polys) { x.beginPath(); for (const r of P) { r.forEach((p, i) => x[i ? 'lineTo' : 'moveTo']((p[0] - L0) / (L1 - L0) * w, (B1 - p[1]) / (B1 - B0) * h)); x.closePath(); } x.fill('evenodd'); } if (blur) { const c2 = new OffscreenCanvas(w, h), y = c2.getContext('2d'); y.drawImage(cv, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.filter = `blur(${blur}px)`; x.drawImage(c2, 0, 0); x.filter = 'none'; } const d = x.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; return o; };
  const tex = (d, w, h) => { const f = new Uint8Array(d.length); for (let y = 0; y < h; y++) f.set(d.subarray(y * w, (y + 1) * w), (h - 1 - y) * w); const t = new THREE.DataTexture(f, w, h, THREE.RedFormat); t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  let raw = draw(MW, MH, 0); const pd = MW / (L1 - L0);
  isLand = (lon, lat) => lon > L0 && lon < L1 && lat > B0 && lat < B1 && raw[clamp(Math.round((B1 - lat) / (B1 - B0) * MH), 0, MH - 1) * MW + clamp(Math.round((lon - L0) / (L1 - L0) * MW), 0, MW - 1)] > 127;
  const tp = tempatkan(polys); if (tp.pulau) raw = draw(MW, MH, 0); tp.bangunan(); susunRute();
  U.uMask.value = tex(draw(MW, MH, .0945 * pd), MW, MH); U.uWide.value = tex(draw(MW / 4, MH / 4 | 0, .924 * pd / 4), MW / 4, MH / 4 | 0);

  { const bw = 1024, bh = Math.round(bw * (B1 - B0) / (L1 - L0)), d = new Uint8Array(bw * bh); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) d[y * bw + x] = 255 * gurun(lerp(L0, L1, (x + .5) / bw), lerp(B1, B0, (y + .5) / bh)); U.uBio.value = tex(d, bw, bh); }

  const shapes = polys.map(P => { const s = new THREE.Shape(P[0].map(p => new THREE.Vector2(X(p[0]), p[1] - CY))); s.holes = P.slice(1).map(h => new THREE.Path(h.map(p => new THREE.Vector2(X(p[0]), p[1] - CY)))); return s; });
  const lg = new THREE.ExtrudeGeometry(shapes, { depth: TOP, bevelEnabled: false, curveSegments: 1 }); lg.rotateX(-Math.PI / 2);
  const land = new THREE.Mesh(lg, landMat); land.castShadow = land.receiveShadow = true; scene.add(land);
  const MWd = L1 - L0 + 2.4 * F, MHt = B1 - B0 + 2.4 * F;
  const sea = new THREE.Mesh(new THREE.BoxGeometry(MWd, 0.3, MHt), seaMat); sea.position.y = -0.15; sea.receiveShadow = sea.castShadow = true; scene.add(sea);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(400 * F, 300 * F), woodMat); table.rotation.x = -Math.PI / 2; table.position.y = -Math.max(.4, .9 * F); table.receiveShadow = true; scene.add(table);

  // jarak dari jalan & landmark agar dekorasi tidak menutupi rute
  const road = []; for (const g of LEGS) if (!g.air) for (let i = 0; i <= 120; i++) { const p = g.curve.getPointAt(i / 120); road.push([p.x, p.z]); }
  const free = (x, z, r, rl = r) => road.every(p => Math.hypot(p[0] - x, p[1] - z) > r) && Object.values(CITY).every(q => Math.hypot(X(q.l[0]) - x, Z(q.l[1]) - z) > q.s * (q.ikon === 'hatta' ? .62 : 1.05) + rl && Math.hypot(X(q.p[0]) - x, Z(q.p[1]) - z) > 0.07 + r);

  for (const [k, q] of Object.entries(CITY)) { q.r = LUAS[k] ?? LUAS_IKON[q.jenis ?? q.ikon] ?? .25; q.gaya = gaya(k, q.p); q.c = [(q.p[0] * .6 + q.l[0] * .4), (q.p[1] * .6 + q.l[1] * .4)]; if (k === 'singapura') q.c = [103.86, 1.35]; }
  const padat = (lo, la, m = 0) => Object.values(CITY).some(q => q.r && jarak(q.c, [lo, la]) < q.r * (.8 + .4 * halus(lo * 7, la * 7)) + m);
  const air = []; for (const [w, pts] of SUNGAI) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(X(p[0]), TOP + .0032, Z(p[1]))), false, 'centripetal'), N = pts.length * 14, pos = [], idx = []; for (let i = 0; i <= N; i++) { const p = c.getPoint(i / N), t = c.getTangent(i / N), h = w / 2 * (.85 + .3 * halus(i * .5, w * 99)); air.push([p.x, p.z, h]); pos.push(p.x - t.z * h, p.y, p.z + t.x * h, p.x + t.z * h, p.y, p.z - t.x * h); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx); b.computeVertexNormals(); const m = new THREE.Mesh(b, new THREE.MeshStandardMaterial({ color: '#57a9a6', roughness: .6, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m); }
  const kering = (x, z, r) => air.every(a => Math.hypot(a[0] - x, a[1] - z) > a[2] + r);

  // landmark
  for (const [k, q] of Object.entries(CITY)) { const kit = new Kit(k.length * 7 + k.charCodeAt(0)); LANDMARK[q.ikon](kit); const m = kit.mesh(paper); m.scale.setScalar(q.s); m.position.set(X(q.l[0]), TOP, Z(q.l[1])); scene.add(m); q.mesh = m; }
  if (CITY.hatta?.ikon === 'hatta') { // danau Hatta
    const s = new THREE.Shape(), r = rng(5); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, q = 0.1 * (0.8 + r() * 0.35) * (1 + 0.25 * Math.cos(a * 2)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q * 0.85); }
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); const sh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#dcc79d', roughness: 1 })), la = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#2f9c97', roughness: 0.35 }));
    sh.scale.set(1.15, 1, 1.15); sh.position.set(X(55.98), TOP + 0.002, Z(24.85)); la.position.set(X(55.98), TOP + 0.004, Z(24.85)); sh.receiveShadow = la.receiveShadow = true; scene.add(sh, la);
  }
  // pegunungan
  const Mt = new Kit(77), r = Mt.r, rock = [['#c49a6c', '#b3875a', '#d0ab7d'], ['#b98d62', '#a87b50', '#c99f72'], ['#cda577', '#b98f62', '#ddbb90']], gm = [['#6f9a4c', '#5d8a45', '#87a35c'], ['#5f8d47', '#527d40', '#7d9a55'], ['#7aa354', '#689248', '#96a868']];
  const range = (pts, n, w, s0, s1, pal, snow = 0) => { for (let i = 0; i < n; i++) { const u = r() * (pts.length - 1), a = Math.floor(u), f = u - a, lon = lerp(pts[a][0], pts[a + 1][0], f) + (r() - 0.5) * w, lat = lerp(pts[a][1], pts[a + 1][1], f) + (r() - 0.5) * w, s = Math.min(lerp(s0, s1, r()), .05 + .13 * Math.min(...Object.values(CITY).map(q => jarak(q.p, [lon, lat])))); if (!isLand(lon, lat) || !isLand(lon + s * 0.8, lat) || !isLand(lon - s * 0.8, lat) || !isLand(lon, lat + s * .8) || !isLand(lon, lat - s * .8) || !free(X(lon), Z(lat), s * 1.02 + 0.03, s * 0.55) || padat(lon, lat, s + .06) || !kering(X(lon), Z(lat), s)) continue; const p = pal[r() * pal.length | 0]; Mt.peak(X(lon), Z(lat), s, s * lerp(0.75, 1.15, r()), snow && r() < snow ? [p[0], p[1], '#f6f1e4'] : p, 6 + (r() * 4 | 0), TOP - 0.01); } };
  range([[56.2, 26.1], [56.2, 25.5], [56.15, 25.1], [56.15, 24.7], [56.45, 24.1], [57.0, 23.55], [57.6, 23.15], [58.4, 23.15], [59.1, 22.8]], 620, 0.36, 0.05, 0.15, rock);
  if (CITY.hatta) { range([[56.13, 24.95], [56.0, 24.98], [55.86, 24.95], [55.81, 24.87]], 420, 0.1, 0.032, 0.075, rock); range([[55.85, 24.6], [56.1, 24.6]], 60, 0.08, 0.03, 0.06, rock); }
  range([[57.0, 23.3], [57.8, 23.0], [58.6, 22.9]], 90, 0.5, 0.08, 0.16, rock);
  range([[46, 34], [49, 32], [52, 29.5], [55, 27.9], [58, 27.3], [61, 27]], 300, 2.4, 0.14, 0.42, rock, 0.15);
  range([[43, 14.5], [42, 18], [40, 21.5]], 60, 1.2, 0.3, 0.7, rock);
  range([[62, 30], [66, 32], [70, 35]], 80, 4, 0.4, 1, rock, 0.3);
  range([[74, 34.5], [78, 31.5], [82, 29.5], [86, 28.3], [91, 28.3], [95, 29.2]], 210, 2.6, 0.5, 1.5, rock, 0.85);
  range([[73.5, 20], [74.5, 15], [76.5, 10.5]], 70, 0.9, 0.2, 0.5, gm); range([[94, 26], [94, 21], [98, 18], [99, 13]], 80, 2, 0.3, 0.7, gm); range([[102, 21], [105, 17], [108, 13]], 70, 2, 0.3, 0.7, gm);
  range([[96, 4.8], [98.5, 2.4], [100.4, -0.5], [102, -3.2], [104, -5]], 120, 0.7, 0.16, 0.42, gm); range([[110, 0.5], [114, 1], [116, 4], [117, 6]], 90, 2.5, 0.25, 0.6, gm); range([[120, -1], [120.5, -3]], 30, 1, 0.2, 0.5, gm);
  range([[6, 45], [8, 46.4], [11, 46.8], [14, 47]], 70, 1, .2, .55, rock, .85); range([[28, 37], [32, 37], [36, 38], [41, 39.5]], 70, 1.6, .2, .5, rock, .2); range([[42, 43], [46, 42]], 30, .7, .3, .6, rock, .8); range([[37.2, 27.5], [38.2, 25.4], [39.1, 23.2]], 60, .8, .08, .2, rock); range([[40.4, 21], [41.5, 19.5], [42.8, 17.5]], 70, .8, .12, .3, rock); range([[-9.2, 30.6], [-8, 30.9], [-6.5, 31.45], [-5, 32.3]], 190, .36, .08, .2, rock, .75); range([[136, 35.5], [138.3, 36.2], [140, 38.5], [140.7, 40.5]], 60, .7, .15, .35, gm, .5); range([[-72, -30], [-69, -18], [-77, -8], [-78, 0], [-74, 6]], 90, 2, .4, 1, rock, .5); range([[-106, 35], [-107, 40], [-112, 46], [-120, 53]], 110, 4, .4, 1, rock, .5); range([[137, -4], [141, -5], [146, -7]], 60, 1, .25, .6, gm); range([[148, -36.5], [151, -32]], 30, 1, .2, .4, gm);
  // gunung api Jawa pada letak aslinya
  const volcano = [[105.99, -6.27], [106.73, -6.72], [106.98, -6.79], [107.6, -6.77], [107.4, -7.16], [107.73, -7.32], [108.07, -7.25], [108.41, -6.89], [109.21, -7.24], [109.9, -7.21], [110.07, -7.38], [110.34, -7.18], [110.44, -7.45], [110.44, -7.54], [111.19, -7.63], [111.76, -7.81], [112.31, -7.93], [112.58, -7.73], [112.45, -7.92], [112.92, -8.11], [113.57, -7.97], [114.05, -8.12], [114.24, -8.06], [115.38, -8.34], [115.5, -8.35]];
  for (const [lo, la] of volcano) { const s = 0.1 + r() * 0.06; if (free(X(lo), Z(la), s + 0.02, s * 0.4) && !padat(lo, la, s * .6)) Mt.peak(X(lo), Z(la), s, s * 1.25, ['#5f8d47', '#6f8550', r() < 0.5 ? '#a58d6b' : '#8d8a5c'], 10, TOP - 0.01, 0.13); }
  range([[106.3, -6.85], [107.2, -7.2], [108.2, -7.45], [109.5, -7.3], [110.8, -7.95], [111.8, -8.1], [113, -8.15], [114.2, -8.2]], 420, 0.5, 0.035, 0.1, gm);
  scene.add(Mt.mesh(paper));

  // hiasan di sekitar kota dan jalan
  const D = new Kit(31), q = D.r; D.push(0, TOP, 0);
  const sel = new Map(); for (const g of LEGS) if (!g.air) for (let i = 0; i <= 60; i++) { const p = g.curve.getPointAt(i / 60); FOKUS.push([p.x + CX, CY - p.z]); } for (const p of [...PS, ...Object.values(CITY).map(z => z.p), ...FOKUS]) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (a * a + b * b < 11) { const i = Math.floor(p[0] * 2) + a, j = Math.floor(p[1] * 2) + b; sel.set(i + ',' + j, [i / 2, j / 2]); }
  const rapat = Math.min(1, 300 / sel.size), ada = (lo, la, mg) => [[0, 0], [mg, 0], [-mg, 0], [0, mg], [0, -mg]].every(o => isLand(lo + o[0], la + o[1]));
  const isi = (n, syarat, rad, mg, fn) => { for (const [a, b] of sel.values()) { let k = n * rapat; k = Math.floor(k) + (q() < k % 1 ? 1 : 0); for (let i = 0; i < k; i++) { const lo = a + q() * .5, la = b + q() * .5; if (syarat(lo, la) && ada(lo, la, mg) && free(X(lo), Z(la), rad)) fn(X(lo), Z(la)); } } };
  const luar = f => (a, b) => !padat(a, b, .03) && kering(X(a), Z(b), .05) && f(a, b), ker = luar((a, b) => gurun(a, b) > .5), hij = luar((a, b) => gurun(a, b) <= .5), er = (a, b) => a < 46 && b > 36.3, mag = (a, b) => a < 62 && b < 36.3 && b > 12, trop = (a, b) => !er(a, b) && !mag(a, b), ut = (a, b) => b > 54.6;
  isi(4.6, ker, .045, .05, (x, z) => { for (let i = 0; i < 2 + q() * 3; i++) D.palm(x + (q() - .5) * .07, z + (q() - .5) * .07, 0.035 + q() * 0.025); });
  isi(1.5, ker, .08, .08, (x, z) => { for (let i = 0; i < 4; i++) D.box(0.02 + q() * 0.015, 0.014 + q() * 0.016, 0.02, ['#eadbbd', '#dcc8a0', '#f3e8d0'][i % 3], x + (q() - .5) * .1, 0, z + (q() - .5) * .08, q()); });
  // ladang: petak di dataran Eropa, delta Nil, dan Maroko
  isi(15, (a, b) => hij(a, b) && !trop(a, b), .1, .08, (x, z) => { const w = .075 + q() * .06, h = .06 + q() * .05, a = .25 + (q() - .5) * .3, m = mag(x + CX, CY - z); D.box(w, .004 + q() * .003, h, (m ? ['#8fb455', '#a8bd62', '#c9c07a', '#7da24c'] : ['#9dbb62', '#86ab55', '#c8c478', '#b3c56f', '#749c4e'])[q() * (m ? 4 : 5) | 0], x, 0, z, a); if (!m) for (let i = 0; i < 4; i++) { const t = (i / 3 - .5) * w; D.tree(x + t * Math.cos(a) + h / 2 * Math.sin(a), z - t * Math.sin(a) + h / 2 * Math.cos(a), .026, '#5f8746'); } });
  isi(9, (a, b) => hij(a, b) && mag(a, b), .05, .05, (x, z) => { for (let i = 0; i < 2; i++) { const a = x + (q() - .5) * .08, b = z + (q() - .5) * .08; q() < .5 ? D.palm(a, b, .035 + q() * .02) : D.tree(a, b, .034 + q() * .02, '#7f9459'); } });
  isi(9, (a, b) => hij(a, b) && er(a, b), .055, .05, (x, z) => { const p = ut(x + CX, CY - z) ? .6 : .12; for (let i = 0; i < 3; i++) { const a = x + (q() - .5) * .08, b = z + (q() - .5) * .08; q() < p ? D.pine(a, b, .045 + q() * .025) : D.tree(a, b, .038 + q() * .025, ['#6a9650', '#5c8a48', '#7da35a'][q() * 3 | 0]); } });
  isi(22, (a, b) => hij(a, b) && trop(a, b), .06, .05, (x, z) => { const n = 2 + q() * 4; for (let i = 0; i < n; i++) { const a = x + (q() - .5) * .09, b = z + (q() - .5) * .09, c = q(); c < .18 ? D.palm(a, b, .045 + q() * .02) : c < .34 ? D.pine(a, b, 0.045 + q() * .03) : D.tree(a, b, 0.04 + q() * .03, ['#5c8f45', '#73a04f', '#4f8043'][q() * 3 | 0]); } });
  isi(3, (a, b) => hij(a, b) && a > 95 && a < 120 && b < -2, .11, .05, (x, z) => { const R0 = 0.05 + q() * 0.05, n = 5, a = q() * 6; for (let i = 0; i < n; i++) { const g = new THREE.CylinderGeometry(1, 1.03, 1, 11); D.add(g, i % 2 ? '#a9c266' : '#86ab50', x + i * R0 * 0.06 * Math.cos(a), 0.007 + i * 0.012, z + i * R0 * 0.06 * Math.sin(a), 0, a, 0, R0 * (1 - i * .17), 0.012, R0 * (1 - i * .17) * .8); } });
  isi(2.4, hij, .075, .07, (x, z) => { const e = er(x + CX, CY - z), u = ut(x + CX, CY - z) || (e && x + CX < 3); for (let i = 0; i < 5; i++) { const a = x + (q() - .5) * .11, b = z + (q() - .5) * .1; mag(x + CX, CY - z) ? D.box(.024, .016 + q() * .012, .022, ['#e2b88c', '#eadbbd'][i % 2], a, 0, b, q()) : D.house(a, b, 0.022 + q() * .01, q() * 6, e ? '#e6d8bd' : '#f2e6cc', (u ? ['#7b6a5e', '#6c6f70', '#96604a'] : ['#c65a3a', '#b04c31', '#d0764a'])[i % 3]); } });
  for (const [a, b, c, d, t, n] of BUKIT) isi(n, (lo, la) => lo > a && lo < b && la > c && la < d && !padat(lo, la, .1), .1, .08, (x, z) => { const s = t * (.7 + q() * .7), k = gurun(x + CX, CY - z) > .5; D.peak(x, z, s, s * (k ? 1 : .75), k ? rock[q() * 3 | 0] : gm[q() * 3 | 0], 8, -.01); });
  for (const v of Object.values(CITY)) if ((v.jenis ?? v.ikon) === 'gunung') for (let i = 0; i < 26; i++) { const a = q() * 6.283, r = .25 + q() * .7, lo = v.p[0] + Math.cos(a) * r, la = v.p[1] + Math.sin(a) * r, s = .06 + q() * .08; if (ada(lo, la, s) && free(X(lo), Z(la), s + .02)) D.peak(X(lo), Z(la), s, s * 1.05, gurun(lo, la) > .5 ? rock[i % 3] : gm[i % 3], 8, -.01); }
  // kota: blok bangunan rapat, makin tinggi ke pusat, gaya mengikuti wilayah
  const gd = (x, z, w, h, c, ry, kaca) => { D.box(w, h, w * .85, c, x, 0, z, ry); const n = Math.min(5, Math.max(1, Math.round(h / .022))); for (let i = 0; i < n; i++) D.box(w * 1.04, h / n * .38, w * .89, kaca ? '#5f8390' : '#6a7f84', x, (i + .32) * h / n, z, ry); D.box(w * .45, .006, w * .4, c, x, h, z, ry); };
  const GAYA = { eropa: [['#d29b78', '#e2bd9a', '#f0e0c4', '#c48a68', '#f5ead4'], ['#9aa6aa', '#b39a85', '#c98a6a', '#aab3b2'], .3], turki: [['#efe0c4', '#f4ead6', '#e6cfa8'], ['#c8643c', '#b5553a', '#d57d4f'], .1], maroko: [['#d79a6e', '#e0ae82', '#c98558', '#ecd0a8'], null, .03], arab: [['#e8d6b0', '#dcc59a', '#f0e4c8', '#d2b888'], null, .12], haram: [['#efe3ca', '#e2d0aa', '#f5eddb', '#d5c096'], null, .22], teluk: [['#efe4cc', '#e0cfa9', '#f5eddc'], null, .4], tropis: [['#f2e6cc', '#e6dcc6', '#f6efdf'], ['#c65a3a', '#b04c31', '#c9744e'], .38] };
  for (const [nk, v] of Object.entries(CITY)) { if (!v.r) continue; const [dd, at, tg0] = GAYA[v.gaya], tg = ({ london: .62, singapura: .8, manchester: .42, edinburgh: .1, dubai: .6 })[nk] ?? tg0, st = .046, n = Math.ceil(v.r * 1.3 / st), kecil = ['kampung', 'pantai', 'candi', 'kecil'].includes(v.jenis ?? v.ikon), put = nk === 'dubai' || nk === 'singapura';
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const lo = v.c[0] + (i + (q() - .5) * .25) * st, la = v.c[1] + (j + (q() - .5) * .25) * st, r = jarak(v.c, [lo, la]) / v.r, x = X(lo), z = Z(la); if (r > .8 + .4 * halus(lo * 7, la * 7) || (nk === 'singapura' && la < 1.19) || !ada(lo, la, .024) || !free(x, z, .032, -.01) || !kering(x, z, .024)) continue;
      const u = q(), ry = Math.round(q() * 4) * 1.5708 + (v.gaya === 'eropa' || v.gaya === 'turki' ? .12 : 0), c = dd[q() * dd.length | 0], dp = jarak(v.p, [lo, la]), batas = .022 + (la < v.p[1] ? .2 : .6) * dp; D.box(st * 1.04, .0024, st * 1.04, v.gaya === 'eropa' ? '#c9c3b2' : v.gaya === 'tropis' ? '#d3cbb6' : '#dccbaa', x, 0, z);
      if (u < (v.gaya === 'eropa' ? .13 : v.gaya === 'tropis' ? .16 : .06)) { for (let t = 0; t < 3; t++) { const a = x + (q() - .5) * .032, b = z + (q() - .5) * .032; v.gaya === 'eropa' || v.gaya === 'turki' || (v.gaya === 'tropis' && q() < .6) ? D.tree(a, b, .03 + q() * .014, '#6a9650') : D.palm(a, b, .036 + q() * .014); } continue; }
      if (!kecil && q() < tg * 1.5 * (1 - r)) { gd(x, z, .024 + q() * .01, Math.min(batas, (v.gaya === 'eropa' ? .05 : .065) + q() * (put ? .13 : .08) * (1.2 - r)), v.gaya === 'eropa' ? ['#c6cbc4', '#b9a58a', '#a9b6b8'][q() * 3 | 0] : c, ry, v.gaya !== 'haram'); continue; }
      if (at) { const w = .013 + q() * .003, h = Math.min(batas, .015 + q() * .013 * (1.5 - r)); for (const o of [-1, 1]) { const cs = Math.cos(ry), sn = Math.sin(ry), a = x + o * .0115 * sn, b = z + o * .0115 * cs; D.box(.036, h, w, c, a, 0, b, ry); D.roof(.036, .009, w, at[q() * 3 | 0], a, h, b, ry, 1.08); } if (v.gaya === 'eropa' && q() < .35) D.box(.004, .012, .004, '#8a5f48', x + .008, h + .004, z + .008); }
      else for (let t = 0; t < 3; t++) { const a = x + (t % 2 - .5) * .021, b = z + ((t >> 1) - .5) * .021, h = Math.min(batas, .013 + q() * (v.gaya === 'haram' ? .04 : .025) * (1.5 - r)); D.box(.0185, h, .0185, dd[q() * dd.length | 0], a, 0, b, ry); if (q() < .5) D.box(.006, .005, .006, '#cdbb94', a, h, b); } } }
  D.pop(); D.push(0, 0.002, 0);
  const layar = (lo, la, s) => { if (![[0, 0], [.07, 0], [-.07, 0], [0, .07], [0, -.07]].some(o => isLand(lo + o[0], la + o[1])) && road.every(p => Math.hypot(p[0] - X(lo), p[1] - Z(la)) > .07)) D.boat(X(lo), Z(la), s * (.8 + q() * .6), q() * 6.28, ['#8a5a38', '#3e7d86', '#b5573a'][q() * 3 | 0]); };
  for (const [a, b] of sel.values()) for (let i = 0; i < 2; i++) layar(a + q() * .5, b + q() * .5, .068);
  if (F > .6) for (let i = 0; i < 130; i++) { const lo = lerp(L0, L1, q()), la = lerp(B0, B1, q()); if (FOKUS.every(p => jarak(p, [lo, la]) > 4)) layar(lo, la, .55); }
  D.pop(); scene.add(D.mesh(paper)); console.log('titik hiasan:', D.p.length / 9 | 0);
  let lost = 0; for (const p of road) if (!isLand(p[0] + CX, CY - p[1])) lost++; console.log('titik jalan di laut:', lost, '/', road.length);

  // awan kertas di jalur terbang
  const cl = new Kit(9); for (const [x, y, z, s] of [[-.7, 0, 0, .6], [0, .15, 0, .85], [.75, 0, .05, .55], [.3, -.05, .35, .5], [-.3, -.05, .3, .5]]) cl.add(new THREE.IcosahedronGeometry(s, 1), '#fffaf0', x, y, z, 0, x, 0, 1, .62, .8, .03);
  const cm = cl.mesh(paper), cr = rng(4); for (const g of LEGS) if (g.air && g.L > 12) { const e = clamp(g.L / 57, .25, 1.4), A = g.curve.getPointAt(0), B = g.curve.getPointAt(1), nx = -(B.z - A.z) / g.L, nz = (B.x - A.x) / g.L; for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(cm.geometry, paper); m.castShadow = true; const u = cr(), sg = cr() < .5 ? -1 : 1, sd = sg * (2.5 + cr() * 9) * e; m.position.set(lerp(A.x, B.x, u) + nx * sd, (1.4 + cr() * 2.5) * e, lerp(A.z, B.z, u) + nz * sd); m.rotation.y = cr() - .5; m.userData = { x: m.position.x, s: (.5 + cr() * .8) * e, g, e }; scene.add(m); clouds.push(m); } }
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#f3ead9', flatShading: true, roughness: 1 })); m.castShadow = true; scene.add(m); smoke.push(m); }

  // pin, kendaraan
  const pg = pinGeometry(), pm = new THREE.MeshStandardMaterial({ color: '#d0311f', roughness: .38 }); for (const [k, v] of Object.entries(CITY)) { const m = new THREE.Mesh(pg, pm); m.castShadow = true; m.position.set(X(v.p[0]), TOP, Z(v.p[1]) - v.s * .2); scene.add(m); pins[k] = m; }
  let k = new Kit(2); car(k); carM = k.mesh(paper); k = new Kit(3); plane(k); planeM = k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .8, emissive: '#4a4032' })); k = new Kit(4); paperBoat(k); boatM = k.mesh(paper); k = new Kit(5); bus(k); busM = k.mesh(paper); for (let i = 0; i < 4; i++) { k = new Kit(6 + i); gerbong(k, !i); rel.push(k.mesh(paper)); } scene.add(carM, busM, planeM, boatM, ...rel);

  // jejak cahaya
  LEGS.forEach((g, gi) => {
    const N = g.air ? 400 : 260, pos = [], tan = [], uv = [], idx = []; for (let i = 0; i <= N; i++) { const u = i / N, p = g.curve.getPointAt(u), t = g.curve.getTangentAt(u); for (const s of [-1, 1]) { pos.push(p.x, p.y + .006, p.z); tan.push(t.x, t.y, t.z); uv.push(u, s); } if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('tan', new THREE.Float32BufferAttribute(tan, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.setIndex(idx);
    const m = new THREE.Mesh(b, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { head: { value: 0 }, w: { value: .02 }, k: { value: 1 }, len: { value: g.curve.getLength() }, t: U.uT, dep: { value: null }, nf: { value: new THREE.Vector2() } },
      vertexShader: `attribute vec3 tan;uniform float w;varying vec2 vu;varying float vz;void main(){vu=uv;vec3 v=normalize(cameraPosition-position);vec3 s=normalize(cross(tan,v));vec4 p=viewMatrix*vec4(position+s*uv.y*w,1.);vz=-p.z;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform float head,k,len,t,w;uniform sampler2D dep;uniform vec2 nf;varying vec2 vu;varying float vz;void main(){float d=texture2D(dep,gl_FragCoord.xy/vec2(${W}.,${H}.)).r;float z=nf.x*nf.y/(nf.y-d*(nf.y-nf.x));float vis=smoothstep(-w*1.5,w*.5,z-vz+w*1.2);float a=abs(vu.y);float core=exp(-a*a*60.),hal=exp(-a*a*7.)*(1.-smoothstep(.7,1.,a));float behind=(head-vu.x)*len;if(behind<0.)discard;float hot=exp(-behind/(w*55.));float fl=.9+.1*sin(vu.x*len/w*.35-t*9.);vec3 c=vec3(1.,.86,.5)*core*(1.5+3.5*hot)+vec3(1.,.55,.12)*hal*(.5+1.*hot);gl_FragColor=vec4(c*fl*k*vis,1.);}` }));
    m.frustumCulled = false; glow.add(m); trails.push(m);
  });
  const sg = new THREE.BufferGeometry(), SN = 260; sg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SN * 3), 3)); sg.setAttribute('a', new THREE.Float32BufferAttribute(new Float32Array(SN), 1));
  anim.spark = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);gl_PointSize=3.+9.*a;}`, fragmentShader: `varying float v;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.78,.35)*exp(-d*d*5.)*v*3.,1.);}` })); anim.spark.frustumCulled = false; glow.add(anim.spark);
  anim.ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { u: { value: 0 } }, vertexShader: `varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform float u;varying vec2 v;void main(){float r=length(v),q=u*.95;float a=exp(-pow((r-q)/.035,2.))+.5*exp(-pow((r-q*.7)/.03,2.));gl_FragColor=vec4(vec3(1.,.7,.28)*a*(1.-u)*1.6,1.);}` })); glow.add(anim.ring);

  // penutup: meja, bunga, kamera, perahu kertas, confetti, landmark besar
  finale = new THREE.Group(); finale.scale.setScalar(F); scene.add(finale);
  const put = (fn, x, z, s, ry, seed, y = .01) => { const kk = new Kit(seed); fn(kk); const m = kk.mesh(paper); m.userData = { x: x * HX / 43, z: z * HY / 26, s, y, ry, d: seed % 7 * .09 }; finale.add(m); };
  const FL = [['#e0793f', '#eb9a5c'], ['#2f8f92', '#58b0ab'], ['#e39a8b', '#f0bba9'], ['#c9543a', '#de7d55'], ['#e9b04c', '#f2cb7c']];
  [[-43, 23, 5.2, 0], [-35.5, 27, 4, 1], [-47, 15, 3.8, 2], [-27, 28.5, 3.4, 4], [44, 23, 5.2, 3], [36.5, 27.5, 4, 2], [47.5, 14.5, 3.9, 1], [28.5, 29, 3.3, 0], [-46, -21, 4.6, 2], [-39, -26.5, 3.6, 0], [46, -21, 4.6, 1], [39.5, -26.5, 3.6, 4], [-48.5, -12, 3, 1], [48.5, -12, 3, 3]].forEach(([x, z, s, i], j) => put(kk => flower(kk, ...FL[i]), x, z, s, j, j + 1));
  put(oldCamera, -46.5, 1, 2.7, .5, 40, 0);
  [[35, 19, 2.6, .5], [37, 12, 2.2, -.4], [-33, 8, 2.4, 2.7], [47.5, 1, 3.2, .5]].forEach(([x, z, s, a], i) => put(kk => paperBoat(kk, ['#f7efdd', '#f2c9a8', '#cfe3dc', '#f7efdd'][i]), x, z, s, a, 50 + i, 0));
  const aw = LEGS[0].dari, jh = Object.keys(CITY).sort((a, b) => jarak(CITY[b].p, CITY[aw].p) - jarak(CITY[a].p, CITY[aw].p))[0]; for (const [z, s] of [[aw, 4], [jh, 3.4]]) { if (CITY[z].ikon === 'hatta' || (z === jh && jarak(CITY[z].p, CITY[aw].p) < 9 * F)) continue; const hb = new Kit(11); LANDMARK[CITY[z].ikon](hb); const m = hb.mesh(paper); m.position.set(X(CITY[z].p[0]) - 2.6 * F, TOP, Z(CITY[z].p[1]) + .3 * F); m.userData.s = s * F; scene.add(m); hero.push(m); }
  for (const [z, v] of Object.entries(CITY)) v.besar = (z === aw || z === jh ? 3.8 : clamp(Math.min(99, ...Object.values(CITY).filter(o => o !== v).map(o => jarak(o.p, v.p))) * .5 / F, .5, 2.6)) * F;
  confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(.75, .42), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 260); const fr = rng(8); confetti.userData.p = []; const cc = ['#e0793f', '#2f8f92', '#f0bba9', '#e9b04c', '#fff3dc', '#c9543a'].map(a => new THREE.Color(a)); for (let i = 0; i < 260; i++) { confetti.userData.p.push([...Array(8)].map(() => fr())); confetti.setColorAt(i, cc[i % 6]); } confetti.castShadow = true; confetti.frustumCulled = false; confetti.scale.setScalar(F); scene.add(confetti);
}

// ---------- Pascaproses: AO, kabut hangat, tilt-shift, bloom, gradasi ----------
const mkRT = (o = {}) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, ...o });
const rtS = mkRT({ samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }), rtA = mkRT(), rtB = mkRT(), rtC = mkRT(), rtD = mkRT();
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), quadS = new THREE.Scene(); quadS.add(quad); quad.frustumCulled = false;
const PU = { tC: { value: null }, tD: { value: rtS.depthTexture }, tAO: { value: null }, nf: { value: new THREE.Vector2() }, foc: { value: 2 }, dof: { value: 1 }, dir: { value: new THREE.Vector2() }, time: { value: 0 }, fade: { value: 1 } };
const pass = f => new THREE.ShaderMaterial({ uniforms: PU, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D tC,tD,tAO;uniform vec2 nf,dir;uniform float foc,dof,time,fade;const vec2 px=1./vec2(${W}.,${H}.);const float tf=${Math.tan(FOV * Math.PI / 360).toFixed(6)};
float lz(vec2 u){float d=texture2D(tD,u).r;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}vec3 vp(vec2 u){float z=lz(u);return vec3((u*2.-1.)*vec2(tf*${(W / H).toFixed(5)},tf)*z,-z);}bool rusak(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;}vec3 ok(vec3 c){return rusak(c.r)||rusak(c.g)||rusak(c.b)?vec3(0.):clamp(c,0.,60.);}float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\n` + f });
const pAO = pass(`void main(){vec3 p=vp(v);vec3 dx=vp(v+vec2(px.x,0.))-p,dx2=p-vp(v-vec2(px.x,0.)),dy=vp(v+vec2(0.,px.y))-p,dy2=p-vp(v-vec2(0.,px.y));dx=abs(dx.z)<abs(dx2.z)?dx:dx2;dy=abs(dy.z)<abs(dy2.z)?dy:dy2;vec3 n=normalize(cross(dx,dy));float R=foc*.055;float rot=hh(gl_FragCoord.xy)*6.283;float o=0.;float sr=R/(-p.z*tf*2.);for(int i=0;i<22;i++){float f=(float(i)+.5)/22.,a=rot+float(i)*2.39996;vec2 u=v+vec2(cos(a)*${(H / W).toFixed(5)},sin(a))*sr*f;vec3 d=vp(u)-p;float l=length(d);o+=max(0.,dot(d/max(l,1e-5),n)-.12)*(1.-smoothstep(R*.6,R*1.6,l));}gl_FragColor=vec4(vec3(clamp(1.-o/22.*2.3,0.,1.)),1.);}`);
const pMix = pass(`void main(){float z=lz(v),a=0.,w=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 u=v+vec2(x,y)*px*1.5;float k=exp(-abs(lz(u)-z)/(foc*.02));a+=texture2D(tAO,u).r*k;w+=k;}a=w>1e-6?a/w:1.;if(rusak(a))a=1.;vec3 c=ok(texture2D(tC,v).rgb)*mix(vec3(.34,.22,.16),vec3(1.),a);float fog=(1.-exp(-max(0.,z/foc-1.25)*.33))*(1.-smoothstep(${(30 * F).toFixed(2)},${(80 * F).toFixed(2)},foc));c=mix(c,vec3(.90,.77,.58),fog*.5);gl_FragColor=vec4(c,1.);}`);
const pDof = pass(`float coc(float z){return clamp(abs(z-foc)/z*34.-1.6,0.,17.)*dof;}void main(){float z=lz(v),c0=coc(z);vec3 s=ok(texture2D(tC,v).rgb);float w=1.,rot=hh(gl_FragCoord.xy)*1.2;for(int i=0;i<72;i++){float r=sqrt((float(i)+.5)/72.)*17.*max(dof,.01),a=float(i)*2.39996+rot;vec2 u=v+vec2(cos(a),sin(a))*r*px;float zz=lz(u),c=coc(zz);if(zz>z)c=min(c,c0*1.3);float k=smoothstep(r-1.5,r+.5,c);vec3 q=min(ok(texture2D(tC,u).rgb),vec3(6.));s+=q*k;w+=k;}gl_FragColor=vec4(ok(s/w),1.);}`);
const pFin = pass(`vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}void main(){vec3 c=texture2D(tC,v).rgb*.76;c=aces(c);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.1);c*=mix(vec3(.96,.98,1.03),vec3(1.03,1.,.95),smoothstep(.15,.8,l));vec2 q=v-.5;c*=1.-.42*smoothstep(.3,.95,length(q*vec2(1.15,1.)));c+=vec3(1.,.72,.4)*.07*exp(-length((v-vec2(.02,.98))*vec2(1.3,1.))*2.2);c+=(hh(gl_FragCoord.xy+fract(time)*91.)-.5)*.018;gl_FragColor=vec4(c*fade,1.);}`);
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.42, 0.55, 1.05);
const run = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(quadS, quadCam); };

// ---------- Satu frame ----------
function where(t) { // posisi kendaraan
  let g = LEGS[0]; for (const q of LEGS) if (t >= q[0]) g = q; const u = t < g[0] ? 0 : ease(clamp((t - g[0]) / (g[1] - g[0])));
  return { g, u, p: g.curve.getPointAt(u), d: g.curve.getTangentAt(clamp(u, .001, .999)) };
}
const popIn = (t, a) => { const x = clamp((t - a) / .55); return x <= 0 ? 0 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); };
function drawAt(t) {
  const w = where(t), dist = pchip(3, t, Math.log), d = Math.exp(dist), pit = pchip(4, t) * Math.PI / 180, yaw = pchip(5, t) * Math.PI / 180;
  const fin = smooth(te + .5, te + 2.9, t), tg = new THREE.Vector3(w.p.x + pchip(1, t), TOP, w.p.z - pchip(2, t)); tg.lerp(new THREE.Vector3(0, 0, 1.2 * F), fin);
  cam.position.set(tg.x + Math.sin(yaw) * Math.cos(pit) * d, tg.y + Math.sin(pit) * d, tg.z + Math.cos(yaw) * Math.cos(pit) * d); cam.near = d * .08; cam.far = d * 9 + 5; cam.lookAt(tg); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const S = d * 1.5 * (d > 40 * F ? .75 : 1); sun.target.position.copy(tg); sun.position.copy(tg).addScaledVector(SUN, S * 3); Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: S * .5, far: S * 6 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = d * .0012; sun.shadow.bias = -.0004;
  U.uDist.value = d; U.uT.value = t;

  // kendaraan
  const car2air = w.g.air, sc = clamp(d * .07, .085, .15); const kpl = w.g.mode === 'kapal'; const jln = !car2air && !kpl && fin < .5; carM.visible = jln && w.g.mode === 'mobil'; busM.visible = jln && w.g.mode === 'bis'; busM.position.copy(w.p); busM.position.y += Math.abs(Math.sin(t * 17)) * .001; busM.scale.setScalar(sc * .95); busM.rotation.y = Math.atan2(-w.d.z, w.d.x);
  const pj = w.g.curve.getLength(), sr = sc * .8; rel.forEach((m, i) => { m.visible = jln && w.g.mode === 'kereta'; if (!m.visible) return; const s = w.u * pj - i * 1.24 * sr, u = clamp(s / pj, 0, 1), v = w.g.curve.getTangentAt(clamp(u, .001, .999)); m.position.copy(w.g.curve.getPointAt(u)); if (s < 0) m.position.addScaledVector(v, s); m.scale.setScalar(sr); m.rotation.y = Math.atan2(-v.z, v.x); });
  boatM.visible = kpl && fin < .5; planeM.visible = car2air && fin < .99; boatM.position.copy(w.p); boatM.position.y += .002 + .002 * Math.sin(t * 5); boatM.scale.setScalar(sc * .55); boatM.rotation.set(Math.sin(t * 3) * .07, Math.atan2(-w.d.z, w.d.x), 0, 'YXZ');
  carM.position.copy(w.p); carM.scale.setScalar(sc); carM.rotation.y = Math.atan2(-w.d.z, w.d.x); carM.position.y += Math.abs(Math.sin(t * 17)) * .0015;
  if (car2air) { const grow = smooth(0, .03, w.u) * (1 - smooth(.985, 1, w.u) * .6); planeM.position.copy(w.p); planeM.position.y += .05 * grow; planeM.scale.setScalar(clamp(d * .085, .16, 5) * grow * (1 - smooth(0, .5, fin)) + .001); planeM.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), w.d, new THREE.Vector3(0, 1, 0))).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 2.3) * .14, Math.PI / 2, 0, 'YXZ'))); }

  // pin
  const first = {}; for (const [k, a] of STOPS) if (!(k in first)) first[k] = a;
  for (const k in pins) { const q = popIn(t, first[k] - (k === LEGS[0].dari ? 1 : .1)), m = pins[k]; const s = lerp(clamp(d * .092, .085, .22), CITY[k].besar, fin); m.visible = q > .001; m.scale.setScalar(Math.max(.001, s * q)); m.position.y = TOP + (1 - clamp(q)) * .25 + .006 * Math.sin(t * 3); m.rotation.y = yaw + (1 - clamp(q)) * 2.5 + Math.sin(t * 1.3) * .12; }
  for (const m of hero) { m.visible = fin > .01; m.scale.setScalar(.001 + m.userData.s * smooth(.35, 1, fin)); }

  // jejak: kaki baru terang, kaki lama meredup
  LEGS.forEach((g, i) => { const m = trails[i], u = m.material.uniforms, on = t > g[0]; m.visible = on; if (!on) return; u.head.value = ease(clamp((t - g[0]) / (g[1] - g[0]))); u.head.value -= (1 - smooth(g[1], g[1] + .8, t)) * (g.air ? .3 * planeM.scale.x : sc * (g.mode === 'kereta' && fin < .01 ? 3.5 : g.mode === 'bis' ? .7 : .45)) / u.len.value; u.w.value = clamp(d * .017, .014, 1.3 * Math.max(F, .2)) * lerp(1, g.air ? .5 : .35, fin); u.k.value = lerp(.2, 1, Math.exp(-Math.max(0, t - g[1] - .8) * .8)) * lerp(1, g.air ? .9 : .7, fin); if (g.air && t > g[1]) u.k.value = Math.max(u.k.value, .8 * fin); u.dep.value = rtS.depthTexture; u.nf.value.set(cam.near, cam.far); });
  const sp = anim.spark.geometry, pa = sp.attributes.position, aa = sp.attributes.a; for (let i = 0; i < pa.count; i++) { const h = n => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); }; const life = .5 + h(1) * .7, born = Math.floor(t / life + h(2)) * life - h(2) * life, age = t - born, b = where(Math.max(0, born + h(3) * .1)); const mv = born > b.g[0] && born < b.g[1], r = d * .035; pa.setXYZ(i, b.p.x + (h(4) - .5) * r * (1 + age * 2), b.p.y + d * .006 + h(5) * r * age * 1.4, b.p.z + (h(6) - .5) * r * (1 + age * 2)); aa.setX(i, mv && b.g === w.g ? Math.pow(1 - age / life, 1.5) * (.4 + .6 * h(7)) : 0); } pa.needsUpdate = aa.needsUpdate = true;
  let rg = null; for (const [k, a] of STOPS) if (t >= a + .1 && t < a + 1.3) rg = [k, (t - a - .1) / 1.2]; anim.ring.visible = !!rg; if (rg) { const p = CITY[rg[0]].p; anim.ring.position.set(X(p[0]), TOP + .012, Z(p[1])); anim.ring.scale.setScalar(d * .13); anim.ring.material.uniforms.u.value = rg[1]; }

  // awan, asap Bromo, penutup
  for (const m of clouds) { const { g, e } = m.userData, cv = smooth(g.a + .7, g.a + 1.5, t) * (1 - smooth(g.b - 1, g.b - .3, t)); m.visible = cv > .01; if (!m.visible) continue; m.position.x = m.userData.x + (t - g.a) * .15 * e;
    const jauh = smooth(.5, .85, m.position.distanceTo(cam.position) / d), halang = new THREE.Line3(cam.position, w.p).closestPointToPoint(m.position, true, new THREE.Vector3()).distanceTo(m.position);
    m.scale.setScalar(Math.max(.001, m.userData.s * cv * jauh * smooth(1.1, 2.6, (halang - planeM.scale.x * .7) / m.userData.s))); }
  const br = CITY.probolinggo?.ikon === 'probolinggo'; smoke.forEach((m, i) => { m.visible = br && d < 9; if (!br) return; const a = (t * .22 + i / 9) % 1, q = CITY.probolinggo; m.position.set(X(q.l[0]) + .01 + a * a * .13, TOP + .1 + a * .19, Z(q.l[1]) + .01 - a * .03); m.scale.setScalar(.011 + .03 * Math.sin(a * Math.PI) * (.6 + .4 * ((i * 7) % 3) / 2)); m.rotation.set(i, a * 2, i); });
  finale.visible = t > te + 1.3; for (const m of finale.children) { const q = m.userData, k = popIn(t, te + 2 + q.d); m.position.set(q.x, q.y, q.z); m.rotation.y = q.ry + .05 * Math.sin(t + q.x); m.scale.setScalar(Math.max(.001, q.s * k)); }
  confetti.visible = t > te + 2.5; if (confetti.visible) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1); confetti.userData.p.forEach((h, i) => { const y = 34 - (t - te - 2.5 - h[0] * 2.4) * (6 + h[1] * 5); Q.setFromEuler(new THREE.Euler(t * (1 + h[2] * 4) + h[3] * 6, t * (1 + h[4] * 3), h[5] * 6)); const vis = y < 34 && y > 0 ? 1 : .0001; M.compose(new THREE.Vector3((h[6] - .5) * 104 + Math.sin(t * 1.4 + h[3] * 6) * 1.3, y, (h[7] - .5) * 66 + 4), Q, s1.clone().multiplyScalar(vis)); confetti.setMatrixAt(i, M); }); confetti.instanceMatrix.needsUpdate = true; }

  // render
  PU.nf.value.set(cam.near, cam.far); PU.foc.value = d; PU.dof.value = lerp(1, .35, smooth(40 * F, 90 * F, d)); PU.time.value = t; PU.fade.value = smooth(-.05, .5, t) * (1 - smooth(T - .6, T, t));
  R.setRenderTarget(rtS); R.render(scene, cam); run(pAO, rtA); PU.tC.value = rtS.texture; PU.tAO.value = rtA.texture; run(pMix, rtB);
  R.autoClear = false; R.setRenderTarget(rtB); R.render(glow, cam); R.autoClear = true;
  PU.tC.value = rtB.texture; run(pDof, rtC); bloom.renderToScreen = false; bloom.render(R, rtD, rtC, 0, false); PU.tC.value = rtC.texture; run(pFin, null);
  g2.drawImage(gl, 0, 0); text(t);
}

// ---------- Teks ----------
function text(t) {
  for (const [k, a, b, tgl, nama] of STOPS) {
    const o = smooth(a, a + .35, t) * (1 - smooth(b - .3, b, t)) * (1 - smooth(te + .3, te + .6, t)); if (o < .01) continue; const q = { n: nama, d: tgl }, m = pins[k], v = new THREE.Vector3(m.position.x, TOP + m.scale.y * 1.08, m.position.z).project(cam);
    g2.save(); g2.globalAlpha = o; g2.textAlign = 'center'; g2.textBaseline = 'alphabetic'; g2.font = '700 70px Figtree'; const nw = g2.measureText(q.n).width; g2.font = '600 32px Figtree'; const dw = q.d ? g2.measureText(q.d).width + 44 : 0, hw = Math.max(nw, dw) / 2 + 50;
    const x = clamp((v.x + 1) / 2 * W, hw, W - hw), y = clamp((1 - v.y) / 2 * H - 22, TEGAK ? 330 : 190, H - 60) + (1 - smooth(a, a + .45, t)) * 26; let base = y;
    if (q.d) { g2.fillStyle = 'rgba(52,38,26,.82)'; g2.shadowColor = 'rgba(30,18,8,.35)'; g2.shadowBlur = 16; g2.shadowOffsetY = 5; g2.beginPath(); g2.roundRect(x - dw / 2, y - 54, dw, 52, 26); g2.fill(); g2.shadowColor = 'transparent'; g2.fillStyle = '#fff6e3'; g2.fillText(q.d, x, y - 17); base = y - 74; }
    g2.font = '700 70px Figtree'; g2.shadowColor = 'rgba(38,22,8,.85)'; g2.shadowBlur = 20; g2.shadowOffsetY = 4; g2.fillStyle = '#fff'; g2.fillText(q.n, x, base); g2.fillText(q.n, x, base); g2.restore();
  }
  if (t > te + 2.2) { // judul
    const end = 1 - smooth(T - .6, T, t), kata = RUTE.judul.split(/\s+/), lebar = (s, z) => { g2.font = `${z}px "Young Serif"`; return g2.measureText(s).width; }; const LT = TEGAK ? 950 : 1250; let lines = RUTE.judul.split(/\s+\/\s+/), sz = 128; const pisah = lines.length > 1; if (!pisah && lebar(RUTE.judul, 128) > 900) { let best = 1e9; for (let i = 1; i < kata.length; i++) { const c = [kata.slice(0, i).join(' '), kata.slice(i).join(' ')], m = Math.max(...c.map(s => lebar(s, 128))) * (/[,:]$/.test(c[0]) ? .7 : 1); if (m < best) { best = m; lines = c; } } } sz = Math.min(128, 128 * LT / Math.max(...lines.map(s => lebar(s, 128)))); const ukur = lines.map(s => pisah ? Math.min(138, 128 * LT / lebar(s, 128)) : sz), rata = ukur.reduce((a, b) => a + b) / ukur.length; g2.save(); g2.textBaseline = 'alphabetic';
    for (const sh of [1, 0]) { let n = 0; lines.forEach((s, li) => { const z = ukur[li]; g2.font = `${z}px "Young Serif"`; let x = W / 2 - g2.measureText(s).width / 2; const y0 = (TEGAK ? 1285 : RUTE.ringkas?.length ? 742 : 826) + (li - (lines.length - 1) / 2) * rata * 1.08; for (let i = 0; i < s.length; i++) { const ch = s[i], a = te + 2.3 + n++ * .03, p = clamp((t - a) / .7), e = 1 - Math.pow(1 - p, 3); const xx = x + g2.measureText(s.slice(0, i)).width; g2.globalAlpha = e * end; g2.shadowColor = sh ? 'rgba(20,18,14,.85)' : 'transparent'; g2.shadowBlur = 30; g2.shadowOffsetY = 6; g2.fillStyle = '#fbeccb'; if (p > 0) { g2.fillText(ch, xx, y0 + (1 - e) * 46); } } }); } g2.restore();
    // ringkasan: kartu kertas dengan angka yang menghitung naik
    const kartu = (RUTE.ringkas || []).map(([n, s]) => { g2.font = '108px "Young Serif"'; const a = g2.measureText(String(n)).width; g2.font = '700 50px Figtree'; return { n, s, a, w: a + g2.measureText(s).width + 20 + 92 }; });
    let kx = W / 2 - (kartu.reduce((a, c) => a + c.w, 0) + 36 * (kartu.length - 1)) / 2;
    kartu.forEach((c, i) => { const a = te + 4 + i * .3, p = popIn(t, a), cx = kx + c.w / 2; kx += c.w + 36; if (p <= 0) return; g2.save(); g2.globalAlpha = clamp(p) * end; g2.translate(cx, TEGAK ? 1600 : 922); g2.rotate((i % 2 ? 1 : -1) * .016); g2.scale(p, p);
      g2.shadowColor = 'rgba(25,16,8,.55)'; g2.shadowBlur = 26; g2.shadowOffsetY = 9; g2.fillStyle = '#fff4dc'; g2.beginPath(); g2.roundRect(-c.w / 2, -66, c.w, 132, 20); g2.fill(); g2.shadowColor = 'transparent'; g2.strokeStyle = 'rgba(201,84,58,.45)'; g2.lineWidth = 3; g2.setLineDash([10, 8]); g2.beginPath(); g2.roundRect(-c.w / 2 + 10, -56, c.w - 20, 112, 13); g2.stroke();
      const u = clamp((t - a) / .9), nilai = Math.round(c.n * (1 - Math.pow(1 - u, 3))); g2.textBaseline = 'alphabetic'; g2.textAlign = 'right'; g2.font = '108px "Young Serif"'; g2.fillStyle = '#b8402a'; g2.fillText(String(nilai), -c.w / 2 + 46 + c.a, 37); g2.textAlign = 'left'; g2.font = '700 50px Figtree'; g2.fillStyle = '#4a3423'; g2.fillText(c.s, -c.w / 2 + 46 + c.a + 20, 34); g2.restore(); });
  }
}

// ---------- Mulai: pratinjau, still, atau render ----------
const Q = new URLSearchParams(location.search), log = m => fetch('/log', { method: 'POST', body: String(m) }).catch(() => { });
window.addEventListener('error', e => Q.size && log('ERROR ' + e.message + ' ' + e.filename + ':' + e.lineno)); window.addEventListener('unhandledrejection', e => Q.size && log('REJECT ' + (e.reason?.stack || e.reason)));
if (Q.size) for (const k of ['log', 'error', 'warn']) { const o = console[k]; console[k] = (...a) => { o(...a); log(k + ' ' + a.join(' ').slice(0, 1500)); }; }
await build(); window.drawAt = drawAt;
const kirim = async (u, b) => { for (let k = 0; ; k++) try { const r = await fetch(u, { method: 'POST', body: b }); if (r.ok) return; throw new Error(r.status); } catch (e) { if (k > 5) throw e; await new Promise(r => setTimeout(r, 200 * (k + 1))); } };
const blob = q => new Promise(r => out.toBlob(r, 'image/jpeg', q));
const seek = t => { tl.time(t, true); clock.t = t; drawAt(t); };
if (Q.has('still')) { for (const t of Q.get('still').split(',').map(Number)) { seek(t); await kirim('/still?t=' + t, await blob(.9)); } await fetch('/done', { method: 'POST' }); }
else if (Q.has('render')) { const fps = 30, N = Math.round(T * fps); let prev = Promise.resolve(); for (let i = +Q.get('dari') || 0; i < N; i++) { seek(i / fps); const b = await blob(.97); await prev; prev = kirim('/frame?i=' + i, b); } await prev; await fetch('/done', { method: 'POST' }); }
else { seek(0); document.body.onclick = () => { const s = performance.now() - clock.t * 1000, au = document.getElementById('musik'); au.currentTime = clock.t; au.play(); const f = () => { const t = (performance.now() - s) / 1000; if (t < T) { seek(t); requestAnimationFrame(f); } }; f(); }; }
