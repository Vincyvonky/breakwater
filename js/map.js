// Island layout: heightfield, roads, fields, woods and settlement sites. Pure data, shared by rendering, physics and AI.
export const SEA = -1.75;
export const MAP = { x0: -580, z0: -470, n: 681, size: 680 };
const { x0: X0, z0: Z0, n: N } = MAP;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t;
const hs = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hs(i, j) * (1 - a) + hs(i + 1, j) * a) * (1 - b) + (hs(i, j + 1) * (1 - a) + hs(i + 1, j + 1) * a) * b; };
export const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; };

export const PLACES = [
  { id: 'harbor', name: 'Porto Lume', x: -4, z: 2, r: 52 }, { id: 'vale', name: 'Alder Vale', x: -214, z: -74, r: 50 }, { id: 'farm', name: 'Moss Farm', x: -264, z: 88, r: 36 }, { id: 'hill', name: 'Signal Hill', x: -385, z: -262, r: 34 },
  { id: 'camp', name: 'Pinecut', x: -140, z: -262, r: 30 }, { id: 'depot', name: 'Depot 9', x: -455, z: -70, r: 34 }, { id: 'cove', name: 'Grey Cove', x: -388, z: 116, r: 30 },
];
export const ROADS = [
  { w: 2.9, paved: 1, p: [[-36, -20], [-70, -22], [-118, -40], [-165, -62], [-215, -74], [-275, -80], [-340, -62], [-400, -60], [-434, -68]] },
  { w: 2.7, paved: 1, p: [[-218, -74], [-226, -30], [-240, 20], [-250, 56], [-256, 84]] },
  { w: 2.0, paved: 0, p: [[-256, 84], [-290, 112], [-330, 122], [-376, 112]] },
  { w: 2.0, paved: 0, p: [[-204, -76], [-190, -130], [-162, -190], [-146, -238]] },
  { w: 2.0, paved: 0, p: [[-146, -238], [-205, -288], [-276, -300], [-326, -286], [-356, -262]] },
  { w: 2.0, paved: 0, p: [[2, -46], [0, -74], [-30, -112], [-86, -164], [-146, -226]] },
  { w: 1.4, paved: 0, p: [[-440, -84], [-434, -140], [-412, -196], [-388, -238]] },
  { w: 1.4, paved: 0, p: [[-318, -66], [-326, -20], [-360, 30], [-378, 92]] },
];
// wheat and plough: x0,z0,x1,z1,type (1 wheat, 2 stubble)
export const FIELDS = [[-352, 44, -290, 100, 1], [-240, 98, -172, 152, 1], [-196, 4, -128, 58, 1], [-122, 6, -72, 52, 2], [-308, -46, -248, 12, 2], [-352, -148, -286, -104, 1]];
const WOODS = [[-146, -270, 96, 1], [-300, -210, 52, .9], [-452, 20, 60, .9], [-70, -210, 62, .8], [-470, -170, 56, .9], [-300, -370, 72, .9], [-120, 100, 40, .7], [-60, 72, 26, .6]];
// Fresh water: r is the mean radius, dp the depth in the middle, b the width of the bank, p a seed for the outline.
export const WATERS = [
  { name: 'Mirror Lake', x: -243, z: -212, r: 45, dp: 5.2, b: 26, p: 1.3, dock: 1.45, isle: [-13, 9, 8.5] },
  { name: 'Heron Mere', x: -424, z: 4, r: 24, dp: 3.6, b: 22, p: 4.1, dock: -.5 },
  { name: 'Saw Pond', x: -56, z: -236, r: 19, dp: 3.0, b: 20, p: 2.2 },
  { name: 'Mill Pond', x: -217, z: 40, r: 11.5, dp: 2.4, b: 9, p: 5.5 },
  { name: 'Ditch Pond', x: -392, z: -133, r: 13, dp: 2.5, b: 16, p: .4 },
  { name: 'Reed Pond', x: -141, z: 92, r: 14, dp: 2.6, b: 16, p: 3.3 },
];
export const shore = (w, a) => w.r * (1 + .17 * Math.sin(2 * a + w.p) + .10 * Math.sin(3 * a + 1.7 * w.p) + .055 * Math.sin(5 * a + 2.9 * w.p) + .03 * Math.sin(9 * a + w.p));
// buildings; ry faces the door side (+z local) ; kind handled by houses.js
export const SITES = [
  { k: 'villa', x: -193, z: -96, ry: .12 }, { k: 'cottage', x: -210, z: -99, ry: -.05, v: 1 }, { k: 'house', x: -232, z: -100, ry: .05, v: 2 }, { k: 'cottage', x: -252, z: -102, ry: 0, v: 3 },
  { k: 'church', x: -186, z: -50, ry: Math.PI - .25 }, { k: 'house', x: -206, z: -53, ry: Math.PI, v: 0 }, { k: 'villa', x: -240, z: -56, ry: Math.PI + .08, v: 1 }, { k: 'cottage', x: -261, z: -58, ry: Math.PI + .1, v: 2 }, { k: 'cottage', x: -174, z: -87, ry: .5, v: 0 }, { k: 'shed', x: -216, z: -113, ry: .1 }, { k: 'shed', x: -248, z: -42, ry: 3 },
  { k: 'house', x: -274, z: 74, ry: .25, v: 3 }, { k: 'barn', x: -238, z: 78, ry: -Math.PI / 2 - .1 }, { k: 'silo', x: -232, z: 92, ry: 0 }, { k: 'shed', x: -284, z: 90, ry: 1.7 }, { k: 'barn', x: -276, z: 104, ry: Math.PI + .2, v: 1 },
  { k: 'cabin', x: -128, z: -254, ry: -.9 }, { k: 'cabin', x: -152, z: -262, ry: .9 }, { k: 'cabin', x: -136, z: -280, ry: .2 }, { k: 'shed', x: -120, z: -270, ry: -1.4 },
  { k: 'cottage', x: -398, z: 104, ry: .4, v: 1 }, { k: 'cottage', x: -402, z: 124, ry: 1.4, v: 0 }, { k: 'cottage', x: -380, z: 98, ry: -.2, v: 3 }, { k: 'shed', x: -376, z: 126, ry: 2.6 },
  { k: 'hut', x: -462, z: -86, ry: .1 }, { k: 'hut', x: -448, z: -88, ry: .1 }, { k: 'tower', x: -430, z: -84, ry: 0 }, { k: 'tower', x: -476, z: -52, ry: 1.57 },
  { k: 'cabin', x: -330, z: -196, ry: 2.2 }, { k: 'cottage', x: -96, z: -58, ry: .2, v: 2 }, { k: 'shed', x: -112, z: -14, ry: 1.2 }, { k: 'cottage', x: -60, z: -122, ry: .8, v: 0 },
];
// inside dimensions: nothing grows through a floor
const INNER = { villa: [9, 9], cottage: [9, 6], house: [12, 9], church: [9, 15], shed: [4, 3.2], barn: [9.6, 15], silo: [4.4, 4.4], cabin: [7, 6], hut: [6.8, 13] };
const FOOT = { villa: 8.5, cottage: 7, house: 8.5, church: 11, shed: 4, barn: 10, silo: 4, cabin: 6.5, hut: 9, tower: 4 };

function spline(P, step = 1.5) { // Catmull-Rom samples
  const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step); for (let k = 0; k < n; k++) { const t = k / n, q = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([q(0), q(1)]); } } o.push(P[P.length - 1]); return o;
}
const RX0 = -38, RX1 = 26.3, RZ0 = -55, RZ1 = 44.3;
const rectD = (x, z) => Math.hypot(Math.max(RX0 - x, 0, x - RX1), Math.max(RZ0 - z, 0, z - RZ1));
function natural(x, z) {
  const dx = (x + 240) / 325, dz = (z + 120) / 312; let r = Math.hypot(dx, dz) + (fbm(x / 88 + 3, z / 88) - .47) * .42 + (vn(x / 23, z / 23) - .5) * .035;
  const land = ss(1.02, .86, r), inland = ss(.95, .55, r); let h = -7 + land * 9.2 + inland * 2.5;
  h += inland * ((fbm(x / 150, z / 150 + 40) - .45) * 26 + (fbm(x / 48 + 9, z / 48) - .47) * 6.5 * (.4 + inland)) + land * (vn(x / 9, z / 9) - .5) * .35;
  const g = (cx, cz, a, s) => a * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s)); h += g(-385, -262, 34, 52) + g(-470, -300, 15, 60) + g(-250, -400, 14, 60) + g(-110, -110, 9, 34) + g(-160, 120, 6, 40) + g(-420, -10, 8, 38);
  // rocky outcrops
  const o = fbm(x / 34 + 80, z / 34 + 11, 3); h += inland * ss(.56, .70, o) * 5.5 * (.6 + .4 * vn(x / 5, z / 5)); return h;
}
let D = null;
export function buildMap() {
  if (D) return D; const n = N * N, H = new Float32Array(n), A = new Uint8Array(n * 4), C = new Uint8Array(n * 4); const at = (x, z) => H[(z - Z0) * N + (x - X0)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + i, z = Z0 + j; let h = natural(x, z); const w = 1 - ss(3, 60, rectD(x, z)); h = mix(h, 0, w); H[j * N + i] = h; }
  const bil = (x, z) => { x = cl(x - X0, 0, N - 1.001); z = cl(z - Z0, 0, N - 1.001); const i = x | 0, j = z | 0, u = x - i, v = z - j, k = j * N + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v; };
  const bil0 = (x, z) => { x = cl(x - X0, 0, N - 1.001); z = cl(z - Z0, 0, N - 1.001); const i = x | 0, j = z | 0, u = x - i, v = z - j, k = j * N + i; return (H0[k] * (1 - u) + H0[k + 1] * u) * (1 - v) + (H0[k + N] * (1 - u) + H0[k + N + 1] * u) * v; };
  const avg = (x, z, r) => { let s = 0, c = 0; for (let a = -r; a <= r; a += r / 3) for (let b = -r; b <= r; b += r / 3) { s += bil(x + a, z + b); c++; } return s / c; };
  const pad = (x, z, r, b, y, k = 1) => { const R = r + b; for (let j = Math.max(0, Math.floor(z - Z0 - R)); j <= Math.min(N - 1, z - Z0 + R); j++) for (let i = Math.max(0, Math.floor(x - X0 - R)); i <= Math.min(N - 1, x - X0 + R); i++) { const d = Math.hypot(X0 + i - x, Z0 + j - z), w = (1 - ss(r, R, d)) * k; H[j * N + i] = mix(H[j * N + i], y, w); } };
  // settlements sit on gentle ground
  for (const p of PLACES) { if (p.id === 'harbor') continue; const y = Math.max(p.id === 'cove' ? 1.1 : 2.2, avg(p.x, p.z, p.r * .6)); p.y = p.id === 'hill' ? Math.max(36, bil(p.x, p.z) - 3) : y; pad(p.x, p.z, p.r * (p.id === 'hill' ? .86 : .7), p.id === 'hill' ? 26 : 44, p.y, p.id === 'hill' ? 1 : .82); }
  for (const f of FIELDS) { const cx = (f[0] + f[2]) / 2, cz = (f[1] + f[3]) / 2, y = Math.max(2, avg(cx, cz, 20)); for (let j = f[1] - Z0 - 26; j <= f[3] - Z0 + 26; j++) for (let i = f[0] - X0 - 26; i <= f[2] - X0 + 26; i++) { const x = X0 + i, z = Z0 + j, d = Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3])), k = j * N + i; if (k < 0 || k >= n) continue; H[k] = mix(H[k], y + (H[k] - y) * .30, 1 - ss(0, 26, d)); } }
  // roads: graded along their length
  const dR = new Float32Array(n).fill(99), dP = new Float32Array(n).fill(99), roads = [];
  for (const r of ROADS) {
    const s = spline(r.p, .7), L = s.length; let y = s.map(q => Math.max(.9, bil(q[0], q[1]))); for (let it = 0; it < 3; it++) { const w = 18, o = y.slice(); for (let i = 0; i < L; i++) { let a = 0, c = 0; for (let k = -w; k <= w; k++) { const q = i + k; if (q < 0 || q >= L) continue; a += o[q]; c++; } y[i] = a / c; } } if (rectD(...s[0]) < 12) for (let i = 0; i < 50; i++) y[i] = mix(0, y[i], ss(4, 50, i));
    r.s = s; r.y = y; roads.push(r); const wd = r.w, R = wd + 9, hh = new Map(); for (let i = 0; i < L; i++) { const [x, z] = s[i]; for (let b = Math.ceil(z - Z0 - R); b <= z - Z0 + R; b++) for (let a = Math.ceil(x - X0 - R); a <= x - X0 + R; a++) { if (a < 0 || b < 0 || a >= N || b >= N) continue; const d = Math.hypot(X0 + a - x, Z0 + b - z), k = b * N + a, o = hh.get(k); if (!o || d < o[0]) hh.set(k, [d, y[i]]); } }
    const T = r.paved ? dP : dR; for (const [k, [d, yy]] of hh) { const w = 1 - ss(wd * .9, R, d); H[k] = mix(H[k], yy, w); const e = d - wd; if (e < T[k]) T[k] = e; }
  }
  const B = new Float32Array(n); // bare earth around buildings
  const bare = (x, z, r, k = 1) => { for (let j = Math.max(0, Math.floor(z - Z0 - r)); j <= Math.min(N - 1, z - Z0 + r); j++) for (let i = Math.max(0, Math.floor(x - X0 - r)); i <= Math.min(N - 1, x - X0 + r); i++) { const d = Math.hypot(X0 + i - x, Z0 + j - z), q = j * N + i; B[q] = Math.max(B[q], k * (1 - ss(r * .45, r, d))); } };
  for (const s of SITES) { const r = FOOT[s.k]; s.y = Math.max(.8, avg(s.x, s.z, r * .7)); pad(s.x, s.z, r, 7, s.y); bare(s.x, s.z, r + 5, .8); s.r = r; } bare(-385, -262, 34, .75); bare(-455, -66, 40, .95); bare(-262, 90, 26, .7); bare(-138, -264, 24, .7); bare(-388, 114, 18, .5);
  // harbour basin
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + i, z = Z0 + j, k = j * N + i; const e = ss(-78, -58, z) * ss(25.6, 27.4, x), s = ss(-46, -37, x) * ss(43.6, 45.4, z); H[k] = mix(H[k], -6.5, Math.max(e, s)); if (x > RX0 + 2 && x < RX1 - .5 && z > RZ0 + 2 && z < RZ1 - .5) H[k] = -.7; }
  // woods
  const W = new Float32Array(n), trees = []; let sd = 9176; const rn = () => (sd = sd * 16807 % 2147483647) / 2147483647, hx = new Map();
  const slope = (x, z) => Math.hypot(bil(x + 1.5, z) - bil(x - 1.5, z), bil(x, z + 1.5) - bil(x, z - 1.5)) / 3;
  const inField = (x, z, m = 0) => FIELDS.some(f => x > f[0] - m && x < f[2] + m && z > f[1] - m && z < f[3] + m);
  const wood = (x, z) => { let w = 0; for (const [a, b, r, k] of WOODS) { const d = Math.hypot(x - a, z - b) / r; w = Math.max(w, k * ss(1.05, .72, d + (fbm(x / 30, z / 30, 3) - .45) * .8)); } return w; };
  const free = (x, z, r) => { const k = Math.round(z - Z0) * N + Math.round(x - X0); if (dP[k] < 2.2 + r || dR[k] < 1.2 + r * .6 || rectD(x, z) < 5) return false; for (const s of SITES) if (Math.hypot(x - s.x, z - s.z) < s.r + 2 + r) return false; for (const p of PLACES) if ((p.id === 'hill' && Math.hypot(x - p.x, z - p.z) < 33) || (p.id === 'depot' && Math.hypot(x - p.x, z - p.z) < 30)) return false; return !inField(x, z, 1.5); };
  const place = (k, x, z, s, gap) => { const cx = Math.floor(x / 4), cz = Math.floor(z / 4); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const t of hx.get((cx + a) * 9973 + cz + b) || []) if (Math.hypot(t.x - x, t.z - z) < Math.min(gap, t.gap)) return false; const t = { k, x, z, y: bil(x, z) - .08, s, ry: rn() * 6.283, gap }; const key = cx * 9973 + cz; hx.has(key) ? hx.get(key).push(t) : hx.set(key, [t]); trees.push(t); return true; };
  for (let q = 0; q < 26000; q++) {
    const x = X0 + 6 + rn() * (N - 12), z = Z0 + 6 + rn() * (N - 12), y = bil(x, z); if (y < .55) continue; const w = wood(x, z), sl = slope(x, z); if (sl > .75) continue; const u = rn(), con = fbm(x / 120 + 50, z / 120 + 20, 3) + (y > 16 ? .12 : 0);
    if (w > .15) { if (!free(x, z, 1.4) || u > w) continue; const c = con > .46; if (c) place(rn() < .55 ? 'fir' : 'pine', x, z, .75 + rn() * .55, 3.4); else rn() < .20 ? place('big', x, z, .62 + rn() * .32, 7.2) : place('oak', x, z, .72 + rn() * .5, 4.0); }
    else if (u < .034) { if (!free(x, z, 2.5)) continue; const r = rn(); r < .34 ? place('big', x, z, .78 + rn() * .42, 13) : r < .74 ? place('oak', x, z, .85 + rn() * .45, 7) : r < .86 ? place('olive', x, z, 1.5 + rn() * .7, 7) : place('fir', x, z, .8 + rn() * .5, 8); }
  }
  for (let q = 0; q < 5200; q++) { const x = X0 + 6 + rn() * (N - 12), z = Z0 + 6 + rn() * (N - 12); if (bil(x, z) < .5 || slope(x, z) > .9) continue; const w = wood(x, z), pt = fbm(x / 26 + 5, z / 26, 3); if (rn() < (w > .15 ? .30 : pt > .56 ? .5 : .03) && free(x, z, .6)) place('bush', x, z, .55 + rn() * .75, 2.2); }
  for (const f of FIELDS) for (let e = 0; e < 4; e++) { const [a, b, c, d] = f, L = e % 2 ? d - b : c - a; for (let t = 0; t < L; t += 1.9) { if (rn() < .34 || (t > L * .42 && t < L * .56)) continue; const o = 2.6 + rn() * .7, x = e === 0 || e === 2 ? a + t : e === 1 ? c + o : a - o, z = e === 0 ? b - o : e === 2 ? d + o : b + t; if (vn(x / 14, z / 14) < .38 || !free2(x, z)) continue; place('bush', x, z, .55 + rn() * .55, 1.3); if (rn() < .10) place(rn() < .7 ? 'oak' : 'big', x, z, .8 + rn() * .35, 7); } }
  function free2(x, z) { const k = Math.round(z - Z0) * N + Math.round(x - X0); return dP[k] > 1.6 && dR[k] > 1 && !inField(x, z, .5); }
  for (const [x, z, k, s] of [[-222, -88, 'big', .95], [-200, -64, 'oak', 1.05], [-250, -84, 'olive', 1.7], [-182, -72, 'oak', 1.2], [-268, 90, 'big', 1.05], [-246, 108, 'olive', 1.8], [-392, 92, 'pine', 1.1], [-440, -46, 'pine', 1.2], [-400, -286, 'pine', .9]]) place(k, x, z, s, 1);
  // lakes and ponds: level the banks, then dig the bed; everything placed before keeps its place
  const H0 = H.slice(), lake = new Float32Array(n).fill(99); // metres from the shore line, negative in the water
  for (const w of WATERS) {
    const ring = []; for (let k = 0; k < 72; k++) { const a = k / 72 * 6.2832, R = shore(w, a); for (const q of [.8, 1, 1.12]) ring.push(bil(w.x + Math.cos(a) * R * q, w.z + Math.sin(a) * R * q)); } ring.sort((a, b) => a - b); w.y = +(ring[ring.length * .36 | 0] - .45).toFixed(2); w.R = w.r * 1.36 + 2.4; const E = w.R + w.b;
    for (let j = Math.max(1, Math.floor(w.z - Z0 - E)); j <= Math.min(N - 2, w.z - Z0 + E); j++) for (let i = Math.max(1, Math.floor(w.x - X0 - E)); i <= Math.min(N - 2, w.x - X0 + E); i++) {
      const x = X0 + i, z = Z0 + j, dx = x - w.x, dz = z - w.z, k = j * N + i, d = Math.hypot(dx, dz), e = d - shore(w, Math.atan2(dz, dx)) + (vn(x / 4 + 7, z / 4) - .5) * 1.6; if (e > w.b) continue; const h0 = H0[k];
      if (e < 0) { const q = -e, deep = w.dp * ss(0, w.r * .72, q) * .72 + Math.min(w.dp * .28, q * .21); H[k] = w.y - .03 - deep + (vn(x / 6, z / 6) - .5) * .30 * ss(1, 6, q); }
      else { const t = w.y + .05 + Math.min(1.5, e * .13) + (vn(x / 5, z / 5) - .5) * .16 * ss(.5, 4, e), s = ss(0, w.b, e), keep = 1 - ss(1.5, 6, Math.min(dP[k], dR[k])); H[k] = mix(mix(t, h0, s), h0, keep * ss(1, 4, e)); }
      if (w.isle) { const [ix, iz, ir] = w.isle, f = Math.hypot(dx - ix, dz - iz) / ir; if (f < 1.7) { const h = w.y + 1.15 - 1.5 * f * f + (vn(x / 3, z / 3) - .5) * .25; if (h > H[k]) H[k] = h; } }
      lake[k] = Math.min(lake[k], e > 2.4 ? e : H[k] < w.y ? Math.min(-.05, (H[k] - w.y) * 3) : e < 0 ? (H[k] - w.y) * 5 : e);
    }
  }
  const level = (x, z) => { const i = Math.round(x - X0), j = Math.round(z - Z0); if (i < 0 || j < 0 || i >= N || j >= N || lake[j * N + i] > 6) return SEA; for (const w of WATERS) { const a = x - w.x, b = z - w.z; const d = a * a + b * b; if (d < w.R * w.R) { const r = shore(w, Math.atan2(b, a)) + 2.4; if (d < r * r) return w.y; } } return SEA; };
  { const keepT = trees.filter(t => { const l = level(t.x, t.z), y = bil(t.x, t.z); if (l === SEA) { t.y += y - bil0(t.x, t.z); return true; } if (y < l + (t.k === 'bush' ? .08 : .30)) return false; t.y += y - bil0(t.x, t.z); return true; }); trees.length = 0; trees.push(...keepT); }
  for (const w of WATERS) { if (w.isle) { const x = w.x + w.isle[0], z = w.z + w.isle[1]; trees.push({ k: 'big', x: x + 1.5, z: z - 1, y: bil(x + 1.5, z - 1) - .1, s: .82, ry: 1.1, gap: 1 }); } const m = Math.round(w.r * .36); for (let i = 0; i < m; i++) { const a = (i + vn(i * 3.7, w.p) * .8) / m * 6.2832, r = shore(w, a) + 2.2 + 3.4 * vn(i * 1.9, w.p + 5), x = w.x + Math.cos(a) * r, z = w.z + Math.sin(a) * r, k = Math.round(z - Z0) * N + Math.round(x - X0); if (dP[k] < 4 || dR[k] < 3 || bil(x, z) < w.y + .15 || trees.some(t => Math.hypot(t.x - x, t.z - z) < (t.k === 'bush' ? 1.6 : 4.5))) continue; const u = vn(i * 5.1, w.p + 9); trees.push({ k: u < .45 ? 'bush' : u < .72 ? 'olive' : 'oak', x, z, y: bil(x, z) - .08, s: u < .45 ? .8 + u : u < .72 ? 1.6 : 1, ry: a * 7, gap: 1 }); } }
  // canopy shade (blurred)
  const can = new Float32Array(n), RC = { oak: 4.4, olive: 3, bush: .9, fir: 3.2, pine: 2.7, big: 7.6 }; for (const t of trees) { const r = RC[t.k] * t.s; for (let b = Math.floor(-r - 1); b <= r + 1; b++) for (let a = Math.floor(-r - 1); a <= r + 1; a++) { const k = (Math.round(t.z - Z0) + b) * N + Math.round(t.x - X0) + a; if (k < 0 || k >= n) continue; can[k] = Math.min(1, can[k] + .55 * (1 - ss(r * .5, r + 1, Math.hypot(a, b)))); } }
  // control textures
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = X0 + i, z = Z0 + j, k = j * N + i, q = k * 4, y = H[k], w = wood(x, z); const moist = fbm(x / 70 + 31, z / 70 + 7, 4); let gr = ss(.33, .57, moist + (y < 5 ? .03 : -.03) + w * .22);
    let fd = 0, ft = 0; for (const f of FIELDS) { if (x > f[0] - 3 && x < f[2] + 3 && z > f[1] - 3 && z < f[3] + 3) { const e = Math.min(x - f[0], f[2] - x, z - f[1], f[3] - z) + (vn(x / 3, z / 3) - .5) * 1.4; fd = Math.max(fd, ss(-.8, 1.2, e)); ft = f[4]; } }
    const lk = lake[k]; if (lk < 20) gr = Math.max(gr, ss(16, 3, lk) * .95);
    A[q] = gr * 255; A[q + 1] = cl(1 - (dR[k] + 4) / 12) * 255; A[q + 2] = fd * (ft === 1 ? 255 : 120); A[q + 3] = cl(1 - (dP[k] + 4) / 12) * 255;
    const sand = ss(.75, -.25, y + (1 - ss(16, 60, rectD(x, z))) * 2 + (vn(x / 7, z / 7) - .5) * 1.2); C[q] = cl(ss(.2, .7, w) * .8 + can[k] * .5) * 255; C[q + 1] = cl(Math.max(B[k] * (.7 + .5 * vn(x / 4, z / 4)), (1 - ss(2, 16, rectD(x, z))) * .9)) * 255; C[q + 2] = Math.max(sand, lk < 0 ? ss(-2.5, -9, lk) * .25 : 0) * 255; if (lk < 4) C[q + 1] = Math.max(C[q + 1], ss(2.3 + (vn(x / 3, z / 3) - .5) * 2.6, .1, lk) * 255); C[q + 3] = Math.max(can[k], lk < 5 ? ss(4.6 + (vn(x / 3, z / 3) - .5) * 1.6, 2.2, lk) : 0) * 255;
  }
  for (const s of SITES) { const I = INNER[s.k]; if (!I) continue; const c = Math.cos(s.ry), n = Math.sin(s.ry), R = Math.ceil(Math.hypot(...I) / 2 + 1), cx = Math.round(s.x - X0), cz = Math.round(s.z - Z0); for (let j = cz - R; j <= cz + R; j++) for (let i = cx - R; i <= cx + R; i++) { const x = X0 + i - s.x, z = Z0 + j - s.z; if (Math.abs(c * x - n * z) < I[0] / 2 + .35 && Math.abs(n * x + c * z) < I[1] / 2 + .35) C[(j * N + i) * 4 + 1] = 255; } }
  return D = { H, H0, bil0, lake, level, waters: WATERS, ctl: A, ctl2: C, trees, dP, dR, roads, W, height: bil, slope, inField, N };
}
export { ss, mix, cl, spline };
