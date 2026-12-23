// The way in: a transport jet overhead, the exit, free fall, the canopy opening, the glide and the landing. One unbroken motion:
// every angle and limb follows its target through a spring, and the camera only ever eases from one thing to the next.
import * as T from 'three';
import { M, plain } from './assets.js';
import { buf } from './files.js';
const V = T.Vector3, Q = T.Quaternion, E = T.Euler, UP = new V(0, 1, 0), ss = T.MathUtils.smoothstep, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
class Spring { constructor(x = 0, w = 6, z = 1) { this.x = x; this.v = 0; this.w = w; this.z = z; } to(t, dt, w = this.w, z = this.z) { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((t - this.x) * w * w - 2 * z * w * this.v) * h; this.x += this.v * h; } return this.x; } set(x) { this.x = x; this.v = 0; } }
const SPEED = 64, NX = 45, NZ = 9, SPAN = 8.6, CHORD = 3.0;
export async function loadJet() {
  const b = await buf('jet.bin'), [n, m] = new Uint32Array(b, 0, 2); let o = 8; const P = new Int16Array(b, o, n * 4); o += n * 8; const N = new Int8Array(b, o, n * 4); o += n * 4; const C = new Uint8Array(b, o, n * 4); o += n * 4; const I = new Uint16Array(b.slice(o, o + m * 2)); const g = new T.BufferGeometry(), a = (S, k) => { const r = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = S[i * 4 + j] * k; return new T.BufferAttribute(r, 3); }; g.setAttribute('position', a(P, 30 / 32767)); g.setAttribute('normal', a(N, 1 / 127)); g.setAttribute('color', a(C, 1 / 255)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
}
export class Drop {
  // own: someone other than the local player, who shares the first Drop's jet
  constructor(g, jet, own) {
    this.g = g; this.own = own || null; const S = g.R.scene, lay = o => o.traverse(m => { m.layers.set(3); m.frustumCulled = false; });
    if (own) this.jet = g.drop.jet; else { plain('jet', 0xffffff, .42, .12, 'metal', { nogrime: 1, vertexColors: true }); this.jet = new T.Group(); this.jet.add(new T.Mesh(jet, M.jet)); lay(this.jet); this.jet.visible = false; S.add(this.jet); }
    // canopy: nine cells; shaped every frame while it opens, then only breathing
    const c = this.can = new T.Group(), geo = this.geo = new T.BufferGeometry(), nv = NX * NZ * 2, uv = [], ix = []; geo.setAttribute('position', new T.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(T.DynamicDrawUsage)); for (let s = 0; s < 2; s++) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) uv.push(i / (NX - 1) * 3.4, j / (NZ - 1) * 1.3 + s * 1.3); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); const id = (s, j, i) => (s * NZ + j) * NX + i; for (let s = 0; s < 2; s++) for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = id(s, j, i), b = id(s, j + 1, i), d = a + 1, e = b + 1; s ? ix.push(a, d, b, d, e, b) : ix.push(a, b, d, d, b, e); } for (const i of [0, NX - 1]) for (let j = 0; j < NZ - 1; j++) { const a = id(0, j, i), b = id(0, j + 1, i), d = id(1, j, i), e = id(1, j + 1, i); i ? ix.push(a, d, b, b, d, e) : ix.push(a, b, d, b, e, d); } for (let i = 0; i < NX - 1; i++) { const j = NZ - 1, a = id(0, j, i), d = id(1, j, i); ix.push(a, d, a + 1, a + 1, d, d + 1); } geo.setIndex(ix);
    const m = new T.Mesh(geo, M.chute); this.cloth = m; c.add(m); lay(c); m.layers.enable(2); c.visible = false; S.add(c);
    this.nl = 4 * 10 + 6; const lg = this.lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(new Float32Array(this.nl * 6), 3).setUsage(T.DynamicDrawUsage)); this.lines = new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0x5d5c52, transparent: true, opacity: .62 })); lay(this.lines); this.lines.visible = false; S.add(this.lines);
    this.pc = new T.Mesh(new T.SphereGeometry(.42, 14, 7, 0, 6.2832, 0, 1.5), M.chute); lay(this.pc); this.pc.visible = false; S.add(this.pc);
    this.q = new Q(); this.old = null; this.shape(1, 0, 0);
  }
  get P() { return this.own || this.g.player; }
  hide() { if (!this.own) this.jet.visible = false; this.can.visible = this.lines.visible = this.pc.visible = false; this.old = null; this.camK = 0; }
  // leave the same jet as the local player
  follow(D, ride) { const P = this.own; this.head = D.head; this.dir = D.dir; this.t = 0; P.yaw = D.head - .4; P.pitch = 0; P.p.copy(this.jet.position).add(this.door()); P.v.copy(this.dir).multiplyScalar(SPEED); this.springs(D.head, ride); }
  // land: where to come down. The jet crosses it from a random side.
  begin(land, a) {
    const P = this.P, run = 150, ride = 2.7; this.head = a; this.dir = new V(-Math.sin(a), 0, -Math.cos(a)); const ex = new V(land.x, 0, land.z).addScaledVector(this.dir, -run), alt = 300; this.jp = ex.clone().addScaledVector(this.dir, -SPEED * ride); this.jp.y = alt; this.jet.position.copy(this.jp); this.jet.rotation.set(0, a, 0, 'YXZ'); this.jet.visible = true; this.t = 0; P.p.copy(this.jp).add(this.door()); P.v.copy(this.dir).multiplyScalar(SPEED); P.yaw = a - .55; P.pitch = -.16;
    this.springs(a, ride); P.show(false); this.q.setFromEuler(new E(.15, a + Math.PI, 0, 'YXZ')); this.out = 0;
  }
  springs(a, ride) {
    const P = this.P; P.chute = { t: 0, open: 0, k: 0, ride, yaw: a, bank: 0 }; this.camK = 1; this.pit = new Spring(.15, 3.6, .55); this.rol = new Spring(0, 4, .7); this.hdg = new Spring(a, 3, .9); this.dive = new Spring(0, 4, 1); this.sag = new Spring(0, 5, .8); this.swp = new Spring(0, 2.6, .30); this.swr = new Spring(0, 2.6, .34); this.hl = new Spring(0, 8, .9); this.hr = new Spring(0, 8, .9); this.leg = new Spring(0, 3.4, .4); this.flr = new Spring(0, 5, .9); this.dist = new Spring(64, 2.4, 1); this.turn = new Spring(0, 5, .9); this.trail = new V(0, 1, 0); this.old = null; this.can.visible = this.lines.visible = this.pc.visible = false; this.cloth.material.opacity = 1; this.q.setFromEuler(new E(.15, a + Math.PI, 0, 'YXZ')); this.out = 0; this.jerk = 0;
  }
  door() { return new V(Math.cos(this.head) * -.2, -4.4, -Math.sin(this.head) * -.2).addScaledVector(this.dir, -9); }
  // moves the player; returns true on touchdown
  update(dt, inp) {
    const g = this.g, P = this.P, me = !this.own, c = P.chute, p = P.p, v = P.v, ph = g.phys, au = me ? g.audio : { play() { } }; c.t += dt; this.t += dt; const n1 = Math.sin(this.t * .7) * .5 + Math.sin(this.t * 1.13 + 1) * .5;
    // jet
    if (me && this.jet.visible) { this.jp.addScaledVector(this.dir, SPEED * dt); this.jet.position.copy(this.jp); this.jet.position.y += Math.sin(this.t * .8) * .5; this.jet.rotation.set(Math.sin(this.t * .6) * .008 + .012, this.head, Math.sin(this.t * .5) * .02, 'YXZ'); if (this.jp.distanceTo(p) > 1500) this.jet.visible = false; }
    const gy = Math.max(-1.7, ph.base(p.x, p.z)), hgt = p.y - gy;
    if (c.ride > 0) { c.ride -= dt; p.copy(this.jet.position).add(this.door()); v.copy(this.dir).multiplyScalar(SPEED); if ((inp.jump || inp.useJump) && c.t > .5) { c.ride = 0; inp.jump = 0; } if (c.ride <= 0) { c.ride = 0; P.show(true); this.out = .001; if (me) this.g.left = 1; v.y = -2.5; au.noiseHit && au.noiseHit(420, 160, .9, .5, .6); me && g.hud.msg('', 0); } P.speed = 0; P.moving = false; return false; }
    if (this.out) this.out += dt; const o = this.out;
    if (!c.open) {
      const D = this.dive.to(cl(inp.f, -1, 1), dt), vt = 46 + Math.max(0, D) * 17 - Math.max(0, -D) * 9; v.y += (-9.8 + 9.8 * (v.y / vt) ** 2) * dt; const tr = 4 + 15 * Math.max(0, D) - 3 * Math.max(0, -D), dk = mix(.55, 1.1, ss(o, 0, 2)); const y = P.yaw; v.x = damp(v.x, -Math.sin(y) * tr + Math.cos(y) * inp.s * 8, dk, dt); v.z = damp(v.z, -Math.cos(y) * tr - Math.sin(y) * inp.s * 8, dk, dt);
      if (o > 1.1 && (hgt < 105 || inp.jump)) { c.open = c.t; inp.jump = 0; c.yaw = this.hdg.x; this.pcv = v.clone().multiplyScalar(.2); au.play('clasp', .7, { rate: .7 }); au.play('chute', 1.1, { wet: .1 }); }
    } else {
      const k = c.t - c.open; c.k = ss(k, .55, 2.0); if (k > .55 && !c.snd) { c.snd = 1; }
      const tn = inp.s * .5; c.bank = damp(c.bank, tn * c.k, 2.0, dt); const e = wrap(P.yaw - c.yaw), rt = -c.bank * 1.5 + cl(e, -.6, .6) * .8 * c.k; c.yaw += rt * dt; c.rt = rt; const low = cl(1 - (hgt - 1.2) / 4.5), fl = this.flr.to(Math.max(low, Math.max(0, -inp.f) * .55), dt), sp = mix(8.8 + Math.max(0, inp.f) * 4.6, 5.4, fl), sink = mix(6.2 + Math.max(0, inp.f) * 2.8, 2.6, fl); const kk = mix(.5, 1.5, c.k); v.x = damp(v.x, -Math.sin(c.yaw) * sp * c.k, kk, dt); v.z = damp(v.z, -Math.cos(c.yaw) * sp * c.k, kk, dt); v.y = k < .55 ? v.y : damp(v.y, -sink, mix(.6, 2.6, c.k) + low * 1.5, dt);
    }
    p.addScaledVector(v, dt); const lim = [-568, 24, -458, 196]; if (p.y < 230) { p.x = cl(p.x, lim[0], lim[1]); p.z = cl(p.z, lim[2], lim[3]); } P.speed = Math.hypot(v.x, v.z); P.moving = false;
    const gr = ph.ground(p.x, p.z, p.y + .2); if (p.y <= gr + .04) { let y = gr; if (ph.base(p.x, p.z) < -2.6 && gr < -2.5) { const k = ph.pos(ph.snap(p.x, p.z, 200)); p.x = k.x; p.z = k.z; y = ph.ground(p.x, p.z, 1); } p.y = y; return true; } return false;
  }
  // body, limbs, canopy and lines for this frame
  pose(dt, inp) {
    const g = this.g, P = this.P, c = P.chute, v = P.v, t = this.t, o = this.out, sin = Math.sin, fl = (f, a, s = 0) => a * (sin(t * f + s) * .6 + sin(t * f * 1.71 + s * 2.3) * .4);
    const D = this.dive.x, dv = Math.max(0, D), br = Math.max(0, -D), open = c.open ? c.t - c.open : 0, K = c.k, wind = cl(v.length() / 48);
    const tu = this.turn.to(inp.s, dt); // orientation: leaves the ramp feet first, tips forward onto the air, then swings upright under the canopy
    const tumble = sin(cl(o / 1.6) * Math.PI) * .30; let pt, rl; if (!c.open) { pt = mix(.15, 1.36 + dv * .42 - br * .22, ss(o, .05, 1.3)); rl = -tu * .55 + tumble * .7 + fl(1.9, .05); this.pit.to(pt + fl(2.3, .035), dt, 3.4, .62); this.rol.to(rl, dt); this.hdg.x += wrap(P.yaw - tu * .35 - this.hdg.x) * (1 - Math.exp(-dt * 2.2)) * ss(o, .3, 1.6); }
    else { const u = ss(open, .5, .95); if (u > 0 && !this.jerk) { this.jerk = 1; this.pit.v -= 2.2; this.leg.v += 5; P.punchV.x += 1.2; } this.pit.to(mix(1.30, -.05 + this.flr.x * .16, u), dt, mix(3.2, 3.0, u), mix(.7, .36, u)); this.rol.to(mix(0, -c.bank * 1.05, K), dt, 3.2, .42); const dh = wrap(c.yaw - this.hdg.x); this.hdg.x += dh * (1 - Math.exp(-dt * 4)); }
    if (!c.open) this.jerk = 0; this.q.setFromEuler(new E(this.pit.x, this.hdg.x + Math.PI, -this.rol.x, 'YXZ')); const q = this.q, w = (x, y, z) => new V(x, y, z).applyQuaternion(q).add(this.at), up = ss(open, .5, 1.3); this.at = P.p.clone().add(new V(0, mix(.9, .95, up), 0)); // the hips
    const A = (a, b) => new V(...a.map((n, i) => mix(n, b[i], up))), S = P.s; // limbs relative to the hips: x left, y up the body, z ahead
    const reach = ss(open, 0, .16) * (1 - ss(open, .22, .5)), ar = (s) => { const f = s > 0 ? 0 : 2.1; let f0 = new V(s * mix(.70, .34, dv), mix(.62, .02, dv) + br * .08, mix(.02, -.18, dv) - .10 * wind + br * .16); f0.add(new V(fl(7.3, .022, f) * wind, fl(6.1, .03, f + 1) * wind, fl(8.2, .03, f + 2) * wind)); f0.y += tu * s * -.10; f0.z += tu * s * .10; if (s < 0) f0.lerp(new V(-.22, .02, -.26), reach); const h = s > 0 ? this.hl : this.hr, pull = h.to(Math.max(this.flr.x, Math.max(0, tu * -s) * .7), dt); f0.lerp(new V(s * (.30 - .03 * pull), .98 - .52 * pull + fl(1.7, .012, f), .06 + .12 * pull), up); return f0; };
    const lg = (s) => { const f = s > 0 ? .6 : 3.0, bend = mix(.30, .02, dv); const a = new V(s * mix(.30, .11, dv), -.74 + bend * .42, -.02 - bend * .95 - br * .05).add(new V(fl(5.7, .02, f) * wind, fl(5.1, .02, f) * wind, fl(6.6, .045, f) * wind)); const k = this.leg.x, h = new V(s * .115, -.78 + .05 * this.flr.x + (s > 0 ? .03 : 0), .05 + k * .55 + this.flr.x * .24 + (s > 0 ? -.05 : .04) + fl(1.3, .02, f)); return a.lerp(h, up); };
    this.leg.to(cl(-this.pit.v * .18 + K * .06, -.3, .5), dt); const fw = new V(0, 0, 1).applyQuaternion(q);
    this.pin = { q, yaw: this.hdg.x + Math.PI, seat: this.at, lean: mix(-.30 + dv * .22, .04 + this.flr.x * .1, up), lf: w(...lg(1).toArray()), rf: w(...lg(-1).toArray()), lh: w(...ar(1).toArray()), rh: w(...ar(-1).toArray()), knee: new V(0, mix(-1, .15, up), mix(.55, 1, up)).applyQuaternion(q), elb: up, look: P.pitch, fall: 1 - up };
    // canopy
    if (c.open && open > .16) {
      const dn = v.clone(); dn.y = Math.min(-3, dn.y); dn.normalize(); const st = ss(open, .16, .55), want = dn.negate().lerp(new V(sin(c.yaw) * -.10 * inp.f, 1, Math.cos(c.yaw) * -.10 * inp.f).add(new V(Math.cos(c.yaw) * -c.bank * -.42, 0, -sin(c.yaw) * -c.bank * -.42)).normalize(), K).normalize(); this.trail.lerp(want, 1 - Math.exp(-dt * mix(9, 3.2, K))).normalize(); const sh = w(0, .46, -.04), len = mix(1.2, 6.1, st); const ax = this.trail, fz = new V(sin(c.yaw), 0, Math.cos(c.yaw)); fz.addScaledVector(ax, -fz.dot(ax)).normalize(); const rx = new V().crossVectors(ax, fz).normalize(), C = this.can; C.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(rx, ax, fz)); C.position.copy(sh).addScaledVector(ax, len); this.shape(K, t, st); C.visible = this.lines.visible = true;
      this.rig(sh, rx, w); this.pc.visible = true; const top = C.position.clone().addScaledVector(ax, mix(2.6, 1.0, K) + .8).addScaledVector(fz, -mix(.3, 1.4, K)); this.pc.position.copy(top); this.pc.quaternion.copy(C.quaternion); this.pc.scale.setScalar(mix(1, .45, K));
    } else if (c.open) { const a = ss(open, .04, .5), s = w(-.22, .02, -.26); this.pc.visible = open > .05; this.pc.position.copy(s).addScaledVector(v.clone().normalize(), -a * 3.4); this.pc.quaternion.setFromUnitVectors(UP, v.clone().normalize().negate()); this.pc.scale.setScalar(mix(.25, 1, a)); }
    return this.pin;
  }
  // k: how far the cells have filled. Folds gather towards the middle until the air spreads them.
  shape(k, t, st) {
    const p = this.geo.attributes.position, a = p.array, sp = mix(.055, 1, Math.pow(k, 1.35)), ch = mix(.20, 1, Math.pow(k, .8)), arc = 2.05, r = SPAN / arc, cells = 9; let n = 0; for (let s = 0; s < 2; s++) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const u = i / (NX - 1), w = j / (NZ - 1), an = (u - .5) * arc * mix(.5, 1, k), cell = Math.abs(sin1(u * cells * Math.PI)), prof = Math.sin(Math.min(1, w * 1.35 + .10) * Math.PI * .92) * (1 - w * .35), th = .46 * k * prof + .03; let x = Math.sin(an) * r * sp / mix(.5, 1, k) * mix(1, 1, k), y = (Math.cos(an) * r - r) * k, z = (.42 - w) * CHORD * ch; if (s) y += th * .5 + cell * .13 * k * (1 - w * .5); else y -= th * .35 - cell * .07 * k; const f = 1 - k; if (f > .01) { y += (s ? .10 : -.10) * f + Math.sin(u * 41 + w * 5) * .16 * f + (1 - w) * -.0 + (.5 - Math.abs(u - .5)) * 1.7 * f; x += Math.sin(u * 53 + w * 9 + t * 17) * .13 * f; z += Math.sin(u * 37 + t * 21 + w * 4) * .22 * f * (.4 + st); } y += Math.sin(t * 9 + u * 16 + w * 7) * .018 * w * (1 + 5 * f); a[n++] = x; a[n++] = y; a[n++] = z;
    }
    p.needsUpdate = true; this.geo.computeVertexNormals();
  }
  rig(sh, rx, w) { // lines run from the cells to a slider, then to four risers
    const L = this.lg.attributes.position.array, C = this.can, a = this.geo.attributes.position.array, q = C.quaternion, o = C.position, ri = s => [w(s * .17, .50, .02), w(s * .15, .50, -.07)], RL = ri(1), RR = ri(-1), ax = this.trail, K = this.P.chute ? this.P.chute.k : 1, sl = mix(3.9, .55, K); let n = 0; const tmp = new V(), kn = new V(); const put = (p, e) => { L[n++] = p.x; L[n++] = p.y; L[n++] = p.z; L[n++] = e.x; L[n++] = e.y; L[n++] = e.z; };
    for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) { const ci = Math.round(i / 9 * (NX - 1)), cj = [0, 3, 5, 8][j], b = (cj * NX + ci) * 3; tmp.set(a[b], a[b + 1], a[b + 2]).applyQuaternion(q).add(o); const s = i < 5 ? RR : RL, r = s[j < 2 ? 0 : 1]; kn.copy(r).addScaledVector(ax, sl); put(tmp, kn); }
    for (const [s, k] of [[RL, 1], [RR, -1]]) for (const r of s) put(kn.copy(r).addScaledVector(ax, sl), r); put(kn.copy(RL[1]).addScaledVector(ax, sl), this.pin.lh); put(kn.copy(RR[1]).addScaledVector(ax, sl), this.pin.rh); for (; n < L.length; n++) L[n] = L[n - 6] ?? 0; this.lg.attributes.position.needsUpdate = true;
  }
  // Touchdown: the canopy loses its air, falls past and settles; the runner keeps the speed.
  land() { const P = this.P; if (this.can.visible) this.old = { t: 0, v: P.v.clone().multiplyScalar(.75), b: new V(P.v.x, 0, P.v.z).normalize().multiplyScalar(-3.4), p: this.can.position.clone(), y: P.p.y, q: this.can.quaternion.clone(), c: P.p.clone() }; this.lines.visible = this.pc.visible = false; this.lz = 1; }
  after(dt) {
    if (!this.own && this.jet.visible && !this.g.player.chute) { this.jp.addScaledVector(this.dir, SPEED * dt); this.jet.position.copy(this.jp); if (this.jp.distanceTo(this.g.player.p) > 1200) this.jet.visible = false; }
    const o = this.old; if (!o) return; o.t += dt; const k = ss(o.t, 0, 1.7), C = this.can; o.v.multiplyScalar(Math.exp(-dt * 1.6)); { const w = ss(o.t, .25, .9) * (1 - ss(o.t, 1.5, 2.3)); o.p.x += (o.v.x * (1 - w) + o.b.x * w) * dt; o.p.z += (o.v.z * (1 - w) + o.b.z * w) * dt; } const g = this.g.phys.ground(o.p.x, o.p.z, o.p.y + 1); o.p.y = Math.max(g + .16, o.p.y - dt * mix(1.2, 5.2, ss(o.t, .1, 1.1))); C.position.copy(o.p); const e = new E().setFromQuaternion(o.q, 'YXZ'); C.quaternion.setFromEuler(new E(e.x + k * .25, e.y, e.z * (1 - k), 'YXZ')); C.scale.set(1 - k * .28, 1, 1 + k * .1);
    { const p = this.geo.attributes.position, a = p.array; this.shape(Math.max(.35, 1 - k * .65), this.t + o.t, 1); const h = o.p.y - g; for (let i = 0; i < a.length; i += 3) { const fold = Math.abs(Math.sin(a[i] * 2.1 + a[i + 2] * 1.3)) * .16; a[i + 1] = mix(a[i + 1], Math.max(-h + .02, a[i + 1] * .1 + fold), k); } p.needsUpdate = true; this.geo.computeVertexNormals(); }
    if (o.t > 9) { const s = 1 - ss(o.t, 9, 10); C.scale.multiplyScalar(Math.max(.001, s)); if (s <= 0) { C.visible = false; C.scale.set(1, 1, 1); this.old = null; } }
  }
  // where the camera looks and from how far
  view(dt) {
    const P = this.g.player, c = P.chute, o = this.out; const k = c.ride > 0 ? 1 : 1 - ss(o, .15, 1.9); this.camK = k; const piv = P.p.clone().add(new V(0, c.open ? mix(.9, 2.5, c.k) : .9, 0)); if (k > 0) piv.lerp(this.jet.position.clone().add(new V(0, 1, 0)), k * k * (3 - 2 * k) * (c.ride > 0 ? 1 : .9)); piv.y -= 5 * Math.sin(Math.PI * cl(o / 2.0)) ** 2; const low = c.open ? cl(1 - (P.p.y - Math.max(-1.7, this.g.phys.base(P.p.x, P.p.z))) / 14) : 0; const d = c.ride > 0 ? 66 : c.open ? mix(mix(5.6, 11.0, ss(c.t - c.open, .2, 1.8)), 5.2, low * low) : 5.4 + Math.max(0, this.dive.x) * 1.0; this.dist.to(d, dt, 2.8, 1); return { pivot: piv, back: this.dist.x, up: mix(.5, .1, low) };
  }
}
const sin1 = Math.sin;
