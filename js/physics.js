// Collision, line of sight, navigation grid, cover points and exact bullet hits over the whole island.
import * as T from 'three';
import { MeshBVH } from '../vendor/three-mesh-bvh.module.js';
import { MAP, SEA } from './map.js';
const V = T.Vector3, key = (i, j) => (i + 2048) * 4096 + j + 2048;
export class Physics {
  constructor(L) {
    this.dyn = []; this.self = null; this.L = L; this.D = L.D; this.col = L.col; this.hash = new Map(); this.col.forEach((c, i) => { c.id = i; this.link(c); });
    this.th = new Map(); for (const t of L.D.trees) { const r = t.k === 'bush' ? t.hw : t.r, k = key(Math.floor(t.x / 5), Math.floor(t.z / 5)); t.cr = r; this.th.has(k) ? this.th.get(k).push(t) : this.th.set(k, [t]); }
    this.meshes = L.meshes.filter(m => m.isMesh && m.geometry.index && m.name !== 'decal' && !/grass|weed|shrub/.test(m.name) && !(m.geometry.boundingSphere.center.x > 60)); this.bvhQ = [...this.meshes].sort((a, b) => a.geometry.index.count - b.geometry.index.count); this.bvhN = this.bvhQ.length;
    this.buildNav(); this.buildCover();
  }
  link(c) { const r = c.r + 1; for (let x = Math.floor((c.x - r) / 5); x <= Math.floor((c.x + r) / 5); x++) for (let z = Math.floor((c.z - r) / 5); z <= Math.floor((c.z + r) / 5); z++) { const k = key(x, z); this.hash.has(k) ? this.hash.get(k).push(c) : this.hash.set(k, [c]); } }
  // fixed boxes near a point, and any vehicle standing or driving there
  near(x, z) { const l = this.hash.get(key(Math.floor(x / 5), Math.floor(z / 5))) || none, D = this.dyn; let o = null; for (let i = 0; i < D.length; i++) { const b = D[i]; if (b.off || b === this.self || Math.abs(b.x - x) > 5 || Math.abs(b.z - z) > 5) continue; (o ||= [...l]).push(b); } return o || l; }
  trees(x, z, f) { const i = Math.floor(x / 5), j = Math.floor(z / 5); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.th.get(key(i + a, j + b)); if (l) for (const t of l) if (f(t)) return t; } return null; }
  warm(ms = 6) { const t = performance.now(); while (this.bvhQ.length && performance.now() - t < ms) this.bvh(this.bvhQ.pop()); return 1 - this.bvhQ.length / this.bvhN; }
  bvh(m) { return m.geometry.boundsTree ||= new MeshBVH(m.geometry, { maxLeafTris: 10, setBoundingBox: false, indirect: !!m.userData.panes }); }
  base(x, z) { return x > -38 && x < 26.3 && z > -55 && z < 44.4 ? 0 : this.D.height(x, z); }
  // height of the water surface over a point, or far below everything where the ground is dry
  water(x, z) { const g = this.base(x, z), l = this.D.level(x, z); return g < l ? l : -999; }
  ground(x, z, y) {
    let g = this.base(x, z);
    for (const c of this.near(x, z)) { if (c.inv || c.thin || c.off) continue; const dx = x - c.x, dz = z - c.z, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c; if (Math.abs(lx) > c.hx + .12 || Math.abs(lz) > c.hz + .12) continue; if (c.ramp) { const t = Math.max(0, Math.min(1, (c.dir > 0 ? lx + c.hx : c.hx - lx) / (2 * c.hx))), h = c.y0 + (c.y1 - c.y0) * t; if (Math.abs(h - y) < .7 && h > g) g = h; continue; } if (c.y1 <= y + .42 && c.y1 > g) g = c.y1; }
    return g;
  }
  // Push a vertical cylinder out of every blocking box and trunk.
  resolve(p, r, h, step = .42) {
    let hit = null;
    for (let it = 0; it < 3; it++) { let any = false; for (const c of this.near(p.x, p.z)) { if (c.ramp || c.floor || c.off || c.y1 <= p.y + step || c.y0 >= p.y + h) continue; const dx = p.x - c.x, dz = p.z - c.z, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c; const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz)); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez); if (d >= r) continue; let nx, nz, push; if (d > 1e-5) { nx = ex / d; nz = ez / d; push = r - d; } else { const ax = c.hx - Math.abs(lx), az = c.hz - Math.abs(lz); if (ax < az) { nx = Math.sign(lx) || 1; nz = 0; push = ax + r; } else { nx = 0; nz = Math.sign(lz) || 1; push = az + r; } } p.x += (nx * c.c + nz * c.s) * push; p.z += (-nx * c.s + nz * c.c) * push; any = true; hit = c; } if (!any) break; }
    this.trees(p.x, p.z, t => { if (t.k === 'bush' || p.y > t.y + 6) return; const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), R = r + t.r; if (d < R && d > 1e-4) { p.x = t.x + dx / d * R; p.z = t.z + dz / d * R; hit = hit || t; } }); return hit;
  }
  blocked(x, z, r, y = this.base(x, z), h = 1.7) {
    for (const c of this.near(x, z)) { if (c.off) continue; if (c.ramp && y < c.y0 + 1) { } else if (c.ramp || c.floor || c.roof) continue; if (c.y1 <= y + .42 || c.y0 >= y + h) continue; const dx = x - c.x, dz = z - c.z, lx = Math.abs(dx * c.c - dz * c.s), lz = Math.abs(dx * c.s + dz * c.c); const ex = Math.max(0, lx - c.hx), ez = Math.max(0, lz - c.hz); if (ex * ex + ez * ez < r * r) return c; } return null;
  }
  // Segment against boxes, trunks and terrain. Returns the fraction of the first hit, or 1.
  segment(a, b, soft = false) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1e-6; let best = 1; const q = ++this.sq || (this.sq = 1), n = Math.ceil(L / 4.5);
    for (let i = 0; i <= n; i++) { const t = i / n; if (t > best + 5 / L) break; const px = a.x + dx * t, pz = a.z + dz * t;
      if (i && i < n) { const g = this.base(px, pz); if (g > a.y + dy * t) return Math.min(best, Math.max(0, t - .5 / n)); }
      for (const c of this.near(px, pz)) {
        if (c.q === q || c.inv || c.thin || c.rail || c.ramp || c.under || c.off || (c.floor && !c.roof && c.y1 - c.y0 > .5)) continue; c.q = q; const lx0 = a.x - c.x, lz0 = a.z - c.z, lx = lx0 * c.c - lz0 * c.s, lz = lx0 * c.s + lz0 * c.c, vx = dx * c.c - dz * c.s, vz = dx * c.s + dz * c.c; let n0 = 0, f = best, ok = true;
        for (let k = 0; k < 3; k++) { const o = k === 0 ? lx : k === 1 ? lz : a.y, d = k === 0 ? vx : k === 1 ? vz : dy, lo = k === 0 ? -c.hx : k === 1 ? -c.hz : c.y0, hi = k === 0 ? c.hx : k === 1 ? c.hz : c.y1; if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { ok = false; break; } } else { let u = (lo - o) / d, w = (hi - o) / d; if (u > w) { const s = u; u = w; w = s; } if (u > n0) n0 = u; if (w < f) f = w; if (n0 > f) { ok = false; break; } } } if (ok && n0 < best) best = n0;
      }
      this.trees(px, pz, t2 => { if (t2.q === q) return; t2.q = q; const ox = t2.x - a.x, oz = t2.z - a.z, u = (ox * dx + oz * dz) / (L * L); if (u <= 0 || u >= best) return; const e = Math.hypot(ox - dx * u, oz - dz * u), y = a.y + dy * u - t2.y; if (t2.k === 'bush') { if (!soft || e > t2.hw * .62 || y > t2.ht * .8 || L * (1 - u) < .4 || L * u < 1.6) return; best = u; } else if (e < t2.r && y < 7) best = u; });
    } return best;
  }
  see(a, b) { return this.segment(a, b, true) >= .999; }
  // Exact hit against rendered triangles, terrain, trunks and water.
  ray(o, d, far = 600) {
    const ray = new T.Ray(o, d), tmp = new V(); let best = far, out = null; const D = this.D;
    { // terrain march with refinement
      let t = 0, pt = 0; const hd = Math.hypot(d.x, d.z); for (let i = 0; i < 500 && t < best; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y > 75 && d.y >= 0) break; const g = this.base(x, z); if (y < g) { let a = pt, b = t; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (o.y + d.y * m < this.base(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } best = b; const px = o.x + d.x * b, pz = o.z + d.z * b, e = .4, n = new V(this.base(px - e, pz) - this.base(px + e, pz), 2 * e, this.base(px, pz - e) - this.base(px, pz + e)).normalize(); const inH = px > -38 && px < 26.3 && pz > -55 && pz < 44.4; out = { point: new V(px, o.y + d.y * b, pz), normal: n, distance: b, surf: inH ? 'concrete' : this.soil(px, pz) }; break; } pt = t; t += Math.max(.6, (y - g) * (d.y < 0 ? .55 : .9)) / Math.max(.25, hd + Math.abs(d.y)); }
      if (d.y < 0) for (const y of [SEA, ...D.waters.map(w => w.y)]) { if (o.y <= y) continue; const s = (o.y - y) / -d.y; if (s < best) { const p = o.clone().addScaledVector(d, s); if (this.base(p.x, p.z) < y && D.level(p.x, p.z) === y) { best = s; out = { point: p, normal: new V(0, 1, 0), distance: s, surf: 'water' }; } } }
    }
    for (let i = 0, n = Math.ceil(best / 5), q = ++this.sq; i <= n; i++) { const t = i * 5; if (t > best + 5) break; this.trees(o.x + d.x * t, o.z + d.z * t, t2 => { if (t2.q === q || t2.k === 'bush') return; t2.q = q; const ox = t2.x - o.x, oz = t2.z - o.z, h = Math.hypot(d.x, d.z) || 1e-6, ux = d.x / h, uz = d.z / h, u = ox * ux + oz * uz; if (u < 0) return; const e = Math.hypot(ox - ux * u, oz - uz * u), r = t2.r * .85; if (e > r) return; const s = (u - Math.sqrt(r * r - e * e)) / h; if (s < 0 || s > best) return; const y = o.y + d.y * s; if (y < t2.y || y > t2.y + t2.ht * .55) return; best = s; const p = o.clone().addScaledVector(d, s); out = { point: p, normal: new V(p.x - t2.x, 0, p.z - t2.z).normalize(), distance: s, surf: 'wood', tree: t2 }; }); }
    for (const m of this.meshes) { const s = m.geometry.boundingSphere; if (ray.distanceSqToPoint(s.center) > s.radius * s.radius) continue; const h = ray.intersectBox(m.geometry.boundingBox, tmp); if (!h) continue; if (!m.geometry.boundingBox.containsPoint(o) && tmp.distanceTo(o) > best) continue; const r = this.bvh(m).raycastFirst(ray, T.DoubleSide); if (r && r.distance < best) { best = r.distance; out = { point: r.point, normal: r.face.normal.clone(), distance: r.distance, surf: m.userData.surf || 'concrete', mesh: m, glass: m.userData.surf === 'glass' }; } }
    if (out && out.normal.dot(d) > 0) out.normal.negate(); return out;
  }
  soil(x, z) { const D = this.D, k = Math.round(z - MAP.z0) * D.N + Math.round(x - MAP.x0); return D.dP[k] < .3 ? 'concrete' : 'soil'; }
  // ---------- navigation
  buildNav() {
    const S = this.ns = .5, X0 = this.nx0 = MAP.x0 + 10, Z0 = this.nz0 = MAP.z0 + 10, W = this.nw = 1310, D = this.nd = 1310, H = this.D, g = new Uint8Array(W * D), cost = this.ncost = new Uint8Array(W * D);
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const px = X0 + x * S, pz = Z0 + z * S, y = this.base(px, pz); if (y < SEA + .55 && y !== 0) continue; if (H.lake[Math.round(pz - MAP.z0) * H.N + Math.round(px - MAP.x0)] < 3 && y < H.level(px, pz) - .30) continue; if (px > 25.9 && pz > -60 && pz < 45) continue; if (y !== 0 && (Math.abs(this.base(px + .6, pz) - y) > .62 || Math.abs(this.base(px, pz + .6) - y) > .62)) continue; g[z * W + x] = this.near(px, pz) !== none && this.blocked(px, pz, .29, y) ? 0 : 1; }
    for (const t of H.trees) { if (t.k === 'bush') continue; const r = t.r + .3; for (let a = -r; a <= r; a += .4) for (let b = -r; b <= r; b += .4) { const k = this.cell(t.x + a, t.z + b); if (Math.hypot(a, b) <= r) g[k] = 0; } }
    const comp = new Uint8Array(W * D), q = new Int32Array(W * D); let n = 1; q[0] = this.cell(2, -6); comp[q[0]] = 1; for (let i = 0; i < n; i++) { const k = q[i], x = k % W; for (const e of [k + 1, k - 1, k + W, k - W]) { if (e < 0 || e >= W * D || comp[e] || !g[e] || Math.abs(e % W - x) > 1) continue; comp[e] = 1; q[n++] = e; } } this.nav = comp; this.navCount = n;
    for (let i = 0; i < n; i++) { const k = q[i]; let c = 32; for (const e of [k + 1, k - 1, k + W, k - W, k + W + 1, k - W - 1, k + W - 1, k - W + 1]) if (!comp[e]) c += 7; cost[k] = c; }
    this.open = new Float32Array(W * D); this.from = new Int32Array(W * D); this.stamp = new Int32Array(W * D); this.gen = 0;
  }
  cell(x, z) { return Math.max(0, Math.min(this.nd - 1, Math.round((z - this.nz0) / this.ns))) * this.nw + Math.max(0, Math.min(this.nw - 1, Math.round((x - this.nx0) / this.ns))); }
  pos(k) { return new V(this.nx0 + (k % this.nw) * this.ns, 0, this.nz0 + (k / this.nw | 0) * this.ns); }
  snap(x, z, max = 12) { const k = this.cell(x, z); if (this.nav[k]) return k; const W = this.nw, cx = k % W, cz = k / W | 0; for (let r = 1; r < max; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const n = (cz + b) * W + cx + a; if (this.nav[n]) return n; } return -1; }
  path(a, b, danger, lim = 14000) {
    const s = this.snap(a.x, a.z); let e = this.snap(b.x, b.z); if (s < 0) return null; if (e < 0) e = this.cell(b.x, b.z); const W = this.nw, g = ++this.gen, G = this.open, F = this.from, St = this.stamp, ex = e % W, ez = e / W | 0; const H = k => { const dx = Math.abs(k % W - ex), dz = Math.abs((k / W | 0) - ez); return (Math.max(dx, dz) + .414 * Math.min(dx, dz)) * 1.12; };
    const HF = this.hf ||= new Float32Array(90000), HK = this.hk ||= new Int32Array(90000); let hn = 0; const push = (k, f) => { if (hn >= 89999) return; let i = hn++; while (i) { const p = (i - 1) >> 1; if (HF[p] <= f) break; HF[i] = HF[p]; HK[i] = HK[p]; i = p; } HF[i] = f; HK[i] = k; }, pop = () => { const t = HK[0]; hn--; if (hn) { const lf = HF[hn], lk = HK[hn]; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && HF[c + 1] < HF[c]) c++; if (HF[c] >= lf) break; HF[i] = HF[c]; HK[i] = HK[c]; i = c; } HF[i] = lf; HK[i] = lk; } return t; };
    G[s] = 0; St[s] = g; F[s] = -1; push(s, H(s)); let n = 0, best = s, bh = H(s), found = false; while (hn && n++ < lim) { const k = pop(), h = H(k); if (h < bh) { bh = h; best = k; } if (k === e) { found = true; break; } const x = k % W, z = k / W | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const m = (z + b) * W + x + a; if (!this.nav[m]) continue; if (a && b && (!this.nav[z * W + x + a] || !this.nav[(z + b) * W + x])) continue; let c = this.ncost[m] / 32; if (danger) c += danger(this.nx0 + (x + a) * this.ns, this.nz0 + (z + b) * this.ns); const q = G[k] + c * (a && b ? 1.414 : 1); if (St[m] !== g || q < G[m]) { St[m] = g; G[m] = q; F[m] = k; push(m, q + H(m)); } } }
    if (!found) { if (best === s) return null; e = best; } const r = []; for (let k = e; k >= 0; k = F[k]) r.push(this.pos(k)); r.reverse(); const o = [r[0]]; let i = 0; while (i < r.length - 1) { let j = Math.min(r.length - 1, i + 24); while (j > i + 1 && !this.walkable(r[i], r[j])) j--; o.push(r[j]); i = j; } o.partial = !found; return o;
  }
  walkable(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .25); for (let i = 1; i < n; i++) { const t = i / n; if (!this.nav[this.cell(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)]) return false; } return true; }
  buildCover() {
    const out = this.covers = [], H = this.ch = new Map(), push = c => { out.push(c); const k = key(Math.floor(c.x / 10), Math.floor(c.z / 10)); H.has(k) ? H.get(k).push(c) : H.set(k, [c]); };
    for (const c of this.col) {
      if (c.inv || c.thin || c.ramp || c.floor || c.rail || c.roof || c.under || c.over) continue; const gy = this.base(c.x, c.z), y0 = c.y0 - gy, y1 = c.y1 - gy; if (y0 > .4 || y1 < .7 || y0 < -2.5 && y1 < .7) continue; const low = y1 < 1.55, high = !low; if (high && Math.min(c.hx, c.hz) < .12) continue; if (c.hx > 25 || c.hz > 25) continue;
      const add = (lx, lz, nx, nz, corner) => { const x = c.x + lx * c.c + lz * c.s, z = c.z - lx * c.s + lz * c.c; if (!this.nav[this.cell(x, z)]) return; push({ x, z, nx: nx * c.c + nz * c.s, nz: -nx * c.s + nz * c.c, low, side: corner, user: null }); };
      const o = .56; for (const s of [-1, 1]) {
        if (low) { const nx = Math.max(1, Math.round(c.hx * 2 / 1.5)); for (let i = 0; i < nx; i++) add((i + .5) / nx * 2 * c.hx - c.hx, s * (c.hz + o), 0, -s, 0); const nz = Math.max(1, Math.round(c.hz * 2 / 1.5)); for (let i = 0; i < nz; i++) add(s * (c.hx + o), (i + .5) / nz * 2 * c.hz - c.hz, -s, 0, 0); }
        else for (const e of [-1, 1]) { add(e * (c.hx - .3), s * (c.hz + o), 0, -s, e * s); add(s * (c.hx + o), e * (c.hz - .3), -s, 0, -e * s); }
      }
    }
    for (const t of this.D.trees) if (t.r > .14) for (let i = 0; i < 4; i++) { const a = i * 1.5708 + t.ry, nx = -Math.sin(a), nz = -Math.cos(a), x = t.x - nx * (t.r + .5), z = t.z - nz * (t.r + .5); if (this.nav[this.cell(x, z)]) push({ x, z, nx, nz, low: false, side: 1, user: null, tree: 1 }); }
  }
  coversNear(x, z, r) { const o = [], a = Math.floor(x / 10), b = Math.floor(z / 10), n = Math.ceil(r / 10); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const l = this.ch.get(key(a + i, b + j)); if (l) for (const c of l) if (Math.hypot(c.x - x, c.z - z) < r) o.push(c); } return o; }
}
const none = [];
