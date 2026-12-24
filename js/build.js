// Geometry batching and procedural structure helpers used by level.js.
import * as T from 'three';
import { M, tex, plain, U } from './assets.js';
import { patch } from './render.js';
const V = T.Vector3, Q = T.Quaternion, UP = new V(0, 1, 0);
let seed = 7; export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); }; export const reseed = s => seed = s;
export const mtx = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => new T.Matrix4().compose(new V(x, y, z), new Q().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new V(sx, sy, sz));

export class Builder {
  constructor(lib, cell = 22, col = []) { this.lib = lib; this.bins = new Map(); this.col = col; this.cell = cell; this.tris = 0; this.group = new T.Group(); this.panes = []; }
  add(g, matName, m, o = {}) {
    const p = g.attributes.position, e = m.elements; const cx = e[12] + (o.cx || 0), cz = e[14] + (o.cz || 0);
    const k = matName + '|' + (o.far ? 'far' : Math.floor(cx / this.cell) + ',' + Math.floor(cz / this.cell)) + (o.noCast ? '|n' : '') + (o.noRefl ? '|r' : '') + (o.noBake ? '|b' : '') + (o.near ? '|d' + o.near : ''); let b = this.bins.get(k); if (!b) this.bins.set(k, b = { mat: matName, parts: [], n: 0, i: 0, o });
    b.parts.push([g, m, o.pane]); b.n += p.count; b.i += g.index ? g.index.count : p.count;
  }
  // Place a library asset. By default its footprint is centred on (x,z) and it rests on y.
  put(asset, x, y, z, ry = 0, o = {}) {
    const A = this.lib[asset]; if (!A) { console.warn('missing asset', asset); return; } const s = o.s || 1;
    const names = Object.keys(A).filter(p => !o.parts || o.parts.test(p)); let c = null;
    if (!o.raw) { const bb = new T.Box3(); for (const n of names) for (const q of A[n]) { q.g.boundingBox || q.g.computeBoundingBox(); bb.union(q.g.boundingBox.clone().applyMatrix4(q.m)); } c = bb; }
    const base = mtx(x, y, z, ry, s, o.sy || s, s, o.rx || 0, o.rz || 0); if (c) base.multiply(new T.Matrix4().makeTranslation(-(c.min.x + c.max.x) / 2, o.mid ? -(c.min.y + c.max.y) / 2 : -c.min.y, -(c.min.z + c.max.z) / 2));
    for (const n of names) for (const q of A[n]) this.add(q.g, o.mat && o.mat[q.mat] || q.mat, base.clone().multiply(q.m), o);
    if (o.col && c) { const h = (c.max.y - c.min.y) * (o.sy || s); this.box(x, z, (c.max.x - c.min.x) * s, (c.max.z - c.min.z) * s, y, y + h, ry, o.col === true ? {} : o.col); }
    return c;
  }
  part(asset, p, m, o) { const A = this.lib[asset] && this.lib[asset][p]; if (!A) { console.warn('missing part', asset, p); return; } for (const q of A) this.add(q.g, o && o.mat && o.mat[q.mat] || q.mat, m.clone().multiply(q.m), o); }
  // axis-aligned-in-local collider: width w along local x, depth d along local z
  box(x, z, w, d, y0, y1, ry = 0, o = {}) { const c = { x, z, hx: w / 2, hz: d / 2, y0, y1, c: Math.cos(ry), s: Math.sin(ry), ry, r: Math.hypot(w, d) / 2, ...o }; this.col.push(c); return c; }
  finish() {
    const out = this.group;
    for (const b of this.bins.values()) {
      const pos = new Float32Array(b.n * 3), nor = new Int8Array(b.n * 4), uv = new Float32Array(b.n * 2), idx = b.n > 65535 ? new Uint32Array(b.i) : new Uint16Array(b.i); let vo = 0, io = 0; const nm = new T.Matrix3();
      const pn = []; for (const [g, m, pane] of b.parts) { const i0 = io;
        const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.uv, e = m.elements, flip = m.determinant() < 0, n = P.count; nm.getNormalMatrix(m); const f = nm.elements;
        const pa = P.array, ps = P.isInterleavedBufferAttribute ? P.data.stride : P.itemSize, po = P.offset || 0, pk = P.normalized ? 1 / 32767 : 1, pA = P.isInterleavedBufferAttribute ? P.data.array : pa;
        const nA = N.isInterleavedBufferAttribute ? N.data.array : N.array, ns = N.isInterleavedBufferAttribute ? N.data.stride : N.itemSize, no = N.offset || 0;
        for (let i = 0; i < n; i++) {
          let x = pA[i * ps + po], y = pA[i * ps + po + 1], z = pA[i * ps + po + 2]; if (P.normalized) { x = Math.max(-1, x * pk); y = Math.max(-1, y * pk); z = Math.max(-1, z * pk); }
          const o = (vo + i) * 3; pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          x = nA[i * ns + no]; y = nA[i * ns + no + 1]; z = nA[i * ns + no + 2]; let a = f[0] * x + f[3] * y + f[6] * z, c = f[1] * x + f[4] * y + f[7] * z, d = f[2] * x + f[5] * y + f[8] * z; const l = 127 / (Math.hypot(a, c, d) || 1), q = (vo + i) * 4; nor[q] = a * l; nor[q + 1] = c * l; nor[q + 2] = d * l;
          if (C) { uv[(vo + i) * 2] = C.getX(i); uv[(vo + i) * 2 + 1] = C.getY(i); }
        }
        if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { idx[io++] = I[i] + vo; idx[io++] = I[i + (flip ? 2 : 1)] + vo; idx[io++] = I[i + (flip ? 1 : 2)] + vo; } } else for (let i = 0; i < n; i++) idx[io++] = i + vo;
        vo += n; if (pane !== undefined) pn.push([pane, i0, io - i0]);
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
      const mat = M[b.mat]; if (!mat) { console.warn('no material', b.mat); continue; } const mesh = new T.Mesh(g, mat); mesh.matrixAutoUpdate = false; mesh.name = b.mat; mesh.userData = { noCast: b.o.noCast || mat.userData.glass, noBake: b.o.noBake || mat.userData.glass, surf: mat.userData.surf, near: b.o.near || 0 };
      if (!mesh.userData.noCast && !b.o.near) mesh.layers.enable(4);
      if (b.o.noRefl) { mesh.layers.disable(0); mesh.layers.enable(3); } if (mat.transparent) mesh.renderOrder = 2; out.add(mesh); this.tris += b.i / 3; if (pn.length) { mesh.userData.panes = 1; for (const [k, i0, n] of pn) this.panes[k].parts.push({ mesh, i0, n, glass: !!mat.userData.glass }); }
    }
    this.bins.clear(); return out;
  }
  // --- primitives with metre-scaled UVs
  cube(x, y, z, w, h, d, mat, o = {}) {
    const g = new T.BoxGeometry(w, h, d), u = g.attributes.uv, t = o.t || 2, ox = o.ou ?? x * .37, oy = o.ov ?? z * .51; const S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < 24; i++) { const f = i >> 2; u.setXY(i, u.getX(i) * S[f][0] / t + ox, (1 - u.getY(i)) * S[f][1] / t + oy); }
    this.add(g, mat, mtx(x, y, z, o.ry || 0, 1, 1, 1, o.rx || 0, o.rz || 0), o); if (o.col) this.box(x, z, w, d, y - h / 2, y + h / 2, o.ry || 0, o.col === true ? {} : o.col);
  }
  cyl(x, y, z, r0, r1, h, mat, o = {}) { const g = new T.CylinderGeometry(r0, r1, h, o.n || 14, 1, !!o.open); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * r1 * 6.28 / (o.t || 1.5), u.getY(i) * h / (o.t || 1.5)); this.add(g, mat, mtx(x, y, z, o.ry || 0, 1, 1, 1, o.rx || 0, o.rz || 0), o); }
  beam(a, b, w, h, mat, o = {}) { const d = new V().subVectors(b, a), L = d.length(), g = o.round ? new T.CylinderGeometry(w / 2, w / 2, L, o.round) : new T.BoxGeometry(w, L, h); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * L * .5); const m = new T.Matrix4().compose(new V().addVectors(a, b).multiplyScalar(.5), new Q().setFromUnitVectors(UP, d.normalize()), new V(1, 1, 1)); this.add(g, mat, m, o); }
  ibeam(a, b, w, h, mat, o) { this.beam(a, b, w * .16, h, mat, o); const up = new V(0, 1, 0); if (Math.abs(b.y - a.y) > Math.abs(b.x - a.x) + Math.abs(b.z - a.z)) { this.beam(a, b, w, h * .2, mat, o); return; } const k = up.multiplyScalar(h / 2 - .01); for (const s of [-1, 1]) this.beam(a.clone().addScaledVector(k, s), b.clone().addScaledVector(k, s), w, .02, mat, o); }
  cable(a, b, dip, r = .014, n = 12) { let p = a.clone(); for (let i = 1; i <= n; i++) { const t = i / n, q = a.clone().lerp(b, t); q.y -= 4 * t * (1 - t) * dip; this.beam(p, q, r * 2, r * 2, 'rubber', { round: 5, noBake: 1, noRefl: 1 }); p = q; } }
  plane(x, y, z, w, h, mat, ry = 0, uvr = [0, 0, 1, 1], o = {}) { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, uvr[0] + u.getX(i) * (uvr[2] - uvr[0]), uvr[1] + (1 - u.getY(i)) * (uvr[3] - uvr[1])); this.add(g, mat, mtx(x, y, z, ry, 1, 1, 1, o.rx || 0, o.rz || 0), { noCast: 1, noBake: 1, ...o }); }
}

// ---------- signage atlas: worn paint decals
const ATLAS = {}; export const uvOf = k => ATLAS[k];
export function makeDecals() {
  const N = 2048, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); let y = 0;
  const row = (k, text, w, h, font, col, sp = 0) => { ATLAS[k] = [0, y / N, w / N, (y + h) / N]; g.fillStyle = col; g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center'; if ('letterSpacing' in g) g.letterSpacing = sp + 'px'; g.fillText(text, w / 2, y + h * .54, w - 20); y += h; };
  const W = '#e9e5d8', H = 'RC,Arial Narrow,sans-serif';
  row('nord', 'NORDHAVN', 1100, 210, '700 210px RC', W, 6); row('tess', 'TESSERA', 1000, 210, '700 200px RC', W, 24); row('ostl', 'OSTLINE', 1000, 200, '700 200px SE', W); row('mari', 'MARIS·C', 960, 200, '700 200px RC', '#2a3a48'); row('lume', 'PORTO LUME', 1500, 200, '600 200px SE', W, 14);
  row('code1', 'NHVU 418 206 7   45G1', 1100, 92, '700 78px RC', W); row('code2', 'TSRU 772 043 1   22G1', 1100, 92, '700 78px RC', W); row('code3', 'OSLU 309 551 4   22G1', 1100, 92, '700 78px RC', W); row('whse', 'WAREHOUSE  3', 1200, 170, '600 176px SE', W, 8); row('pier', 'PIER 2', 700, 170, '600 176px SE', W, 8); row('danger', 'HIGH VOLTAGE', 900, 110, '700 84px RC', '#1a1a1a');
  const y0 = y; g.fillStyle = '#b0881d'; g.fillRect(0, y0, 512, 128); g.fillStyle = '#141414'; for (let i = -2; i < 14; i++) { g.beginPath(); g.moveTo(i * 64, y0 + 128); g.lineTo(i * 64 + 64, y0); g.lineTo(i * 64 + 96, y0); g.lineTo(i * 64 + 32, y0 + 128); g.fill(); } ATLAS.haz = [2 / N, (y0 + 2) / N, 510 / N, (y0 + 126) / N]; g.clearRect(512, y0, 1536, 128);
  g.save(); g.translate(1100, y0 + 2); g.fillStyle = W; g.font = '600 150px SE'; g.textBaseline = 'middle'; g.fillText('A', 0, 76); g.restore(); ATLAS.A = [1040 / N, y0 / N, 1168 / N, (y0 + 128) / N]; y += 130;
  // wear
  const id = g.getImageData(0, 0, N, y), d = id.data, nz = U.uNoise.value.image.data; for (let i = 0; i < d.length; i += 4) { const x = (i >> 2) % N, yy = (i >> 2) / N | 0; const a = nz[((yy >> 0) % 256 * 256 + (x >> 0) % 256) * 4], b = nz[((yy >> 2) % 256 * 256 + (x >> 2) % 256) * 4 + 1]; const q = (a * .6 + b * .7 - 100) / 34; d[i + 3] = d[i + 3] * Math.max(.58, Math.min(.94, q)); } g.putImageData(id, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; const m = new T.MeshStandardMaterial({ name: 'decal', map: t, transparent: true, depthWrite: false, roughness: .8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.userData.surf = 'metal'; patch(m, {}); M.decal = m;
}

// ---------- shipping container, long axis along local x
let cnum = 0;
export function container(b, x, z, ry, len, mat, y = 0, o = {}) {
  const L = len === 40 ? 12.19 : 6.06, W = 2.44, H = 2.59, base = mtx(x, y, z, ry), add = (g, m, tm) => b.add(g, m, base.clone().multiply(tm), o.opt);
  const panel = (w, h, tu = 2.1) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w / tu + cnum * .13, (1 - u.getY(i)) * h / tu); return g; };
  const bar = (cx, cy, cz, w, h, d, m = mat) => { const g = new T.BoxGeometry(w, h, d), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .02 + u.getX(i) * .02, .3 + u.getY(i) * .3); add(g, m, mtx(cx, cy, cz)); };
  cnum++; const hx = L / 2, hz = W / 2;
  for (const s of [-1, 1]) { const g = panel(L - .2, H - .28); add(g, mat, mtx(0, H / 2, s * (hz - .045), s > 0 ? 0 : Math.PI)); if (o.open) add(panel(L - .2, H - .28), mat, mtx(0, H / 2, s * (hz - .07), s > 0 ? Math.PI : 0)); bar(0, H - .07, s * (hz - .05), L, .14, .1); bar(0, .09, s * (hz - .05), L, .18, .1); for (const e of [-1, 1]) bar(e * (hx - .08), H / 2, s * (hz - .08), .16, H, .16); }
  { const g = panel(W - .1, L - .1); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2); add(g, mat, mtx(0, H - .035, 0)); if (o.open) { const q = panel(W - .1, L - .1); q.rotateX(Math.PI / 2); q.rotateY(Math.PI / 2); add(q, mat, mtx(0, H - .06, 0)); const f = panel(L - .1, W - .1, 1.6); f.rotateX(-Math.PI / 2); add(f, 'plank', mtx(0, .16, 0)); } }
  for (const e of [-1, 1]) { bar(e * (hx - .06), H - .07, 0, .12, .14, W); bar(e * (hx - .06), .08, 0, .12, .16, W); }
  const leaf = (px, pz, a) => { const m = mtx(px, 0, pz, a); const P = (g, mm, t) => add(g, mm, m.clone().multiply(t)); const w = W / 2 - .1; for (const s of [0, 1]) P(panel(w, H - .3, 2.6), mat, mtx(w / 2, H / 2, s ? .03 : -.03, s ? 0 : Math.PI)); for (const rx of [.28, .82]) { P(new T.CylinderGeometry(.018, .018, H - .25, 8), 'steel', mtx(rx, H / 2, .075)); for (const yy of [.25, 1.25, H - .3]) P(new T.BoxGeometry(.09, .06, .05), 'steel', mtx(rx, yy, .06)); P(new T.BoxGeometry(.03, .025, .42), 'steel', mtx(rx + .12, 1.05, .09, Math.PI / 2)); } };
  if (o.open !== 2) { add(panel(W - .3, H - .3), mat, mtx(-hx + .05, H / 2, 0, -Math.PI / 2)); } 
  if (o.open) { leaf(hx, hz - .06, -.25 + rnd(-.2, .2)); leaf(hx, -hz + .06, .35 + rnd(-.2, .2)); } else { leaf(hx - .03, hz - .06, Math.PI / 2); leaf(hx - .03, .0, Math.PI / 2); }
  if (o.label && uvOf(o.label)) { const u = uvOf(o.label), as = (u[2] - u[0]) / (u[3] - u[1]), h = len === 40 ? 1.15 : .8, w = h * as; const cu = uvOf('code' + (1 + cnum % 3)); for (const s of [-1, 1]) { const g = new T.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, u[0] + uv.getX(i) * (u[2] - u[0]), u[1] + (1 - uv.getY(i)) * (u[3] - u[1])); b.add(g, 'decal', base.clone().multiply(mtx(0, 1.42, s * (hz - .03), s > 0 ? 0 : Math.PI)), { noCast: 1, noBake: 1 }); const g2 = new T.PlaneGeometry(1.9, .16), v2 = g2.attributes.uv; for (let i = 0; i < 4; i++) v2.setXY(i, cu[0] + v2.getX(i) * (cu[2] - cu[0]), cu[1] + (1 - v2.getY(i)) * (cu[3] - cu[1])); b.add(g2, 'decal', base.clone().multiply(mtx(s * (hx - 1.4), H - .38, s * (hz - .03), s > 0 ? 0 : Math.PI)), { noCast: 1, noBake: 1 }); } }
  if (o.nocol) return; const co = { surf: 'metal' };
  if (o.open) { const c = Math.cos(ry), s = Math.sin(ry); for (const k of [-1, 1]) b.box(x + s * k * (hz - .05), z + c * k * (hz - .05), L, .12, y, y + H, ry, co); if (o.open !== 2) b.box(x - c * (hx - .06), z + s * (hx - .06), .12, W, y, y + H, ry, co); b.box(x, z, L, W, y + H - .1, y + H, ry, { ...co, roof: 1 }); }
  else b.box(x, z, L, W, y, y + H, ry, { ...co, walk: 1 });
}

// ---------- modular facades. n modules of 3 m per side; spec(i,f) returns [wall, ...extras]
export function side(b, kit, x, z, ry, n, floors, spec, o = {}) {
  const c = Math.cos(ry), s = Math.sin(ry); let i = 0;
  while (i < n) {
    let step = 1;
    for (let f = 0; f < floors; f++) { const r = spec(i, f); if (!r) continue; const w = r.w || 1; const m = mtx(x - c * 3 * i, f * 3, z + s * 3 * i, ry); for (const p of r.p) b.part(kit, p, m, o); if (f === 0) step = w; else if (step === 2) { const q = spec(i + 1, f), m2 = mtx(x - c * 3 * (i + 1), f * 3, z + s * 3 * (i + 1), ry); if (q) for (const p of q.p) b.part(kit, p, m2, o); } }
    i += step;
  }
  for (let k = 0; k < n; k++) { const at = y => mtx(x - c * 3 * k, y, z + s * 3 * k, ry); (o.trim || (() => { }))(at, k); }
}
export function sandbags(b, x, z, ry, len, rows = 4, o = {}) {
  const g = new T.SphereGeometry(1, 12, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); const q = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k); X = q(X, .55) * .29; Y = q(Y, .75) * .095; Z = q(Z, .62) * .165; const e = Math.abs(X) > .25 ? .82 : 1; p.setXYZ(i, X, Y * e + Math.sin(X * 9) * .008, Z * e); } g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1.7, u.getY(i) * .8);
  const c = Math.cos(ry), s = Math.sin(ry); for (let r = 0; r < rows; r++) { const n = Math.floor(len / .54), off = r % 2 ? .27 : 0; for (let i = 0; i < n + (r % 2 ? -1 : 0); i++) for (const d of rows > 3 ? [-.15, .15] : [0]) { const lx = -len / 2 + .27 + off + i * .54 + rnd(-.02, .02), lz = d + rnd(-.03, .03); b.add(g, 'hessian', mtx(x + c * lx + s * lz, (o.y || 0) + .085 + r * .165 + rnd(-.008, .008), z - s * lx + c * lz, ry + rnd(-.12, .12), rnd(.95, 1.05), 1, 1, rnd(-.06, .06), rnd(-.05, .05))); } }
  b.box(x, z, len, .6, o.y || 0, (o.y || 0) + .085 + rows * .165, ry, { surf: 'soft', cover: 1 });
}
