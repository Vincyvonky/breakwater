// Playing with other people. One player's browser runs the match for everybody; the others send it what they do and draw what it tells them.
// Browsers talk to each other directly (WebRTC); a free public signalling service only introduces them.
import * as T from 'three';
import { Bot } from './bots.js';
import { GUNS } from './guns.js';
import { OFF } from './team.js';
import { reloadHands } from './weapons.js';
const V = T.Vector3, GID = ['p38', 'rev', 'm4', 'ak', 'bolt', 'dbl'], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const PRE = 'breakwater-signal-hill-2-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', VER = 3;
export const newCode = () => Array.from({ length: 5 }, () => ABC[Math.random() * ABC.length | 0]).join('');
export const cleanCode = s => { const m = /(?:join=)?([A-Za-z0-9]{5})\s*$/.exec(String(s || '').trim()); return m ? m[1].toUpperCase() : ''; };
export const canMeet = () => !/claude|anthropic/i.test(location.hostname);

// ---------------------------------------------------------------- the wire
let lib = null;
const loadLib = () => lib ||= new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = () => ok(); s.onerror = () => { lib = null; no(new Error('Could not load the connection library')); }; document.head.append(s); });
const opts = () => window.PEER_OPTS || { debug: 0 };
// one other browser: an ordered channel for what happened, a fast one for where everybody is
class Link {
  constructor() { this.a = this.b = null; this.on = null; this.ok = false; this.q = []; }
  attach(c) { const fast = c.label === 'fast'; if (fast) this.b = c; else this.a = c; c.on('data', d => { this.seen = performance.now(); if (fast || d instanceof ArrayBuffer || ArrayBuffer.isView(d)) this.on && this.on.bin(this, d instanceof ArrayBuffer ? d : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); else { let m; try { m = JSON.parse(d); } catch { return; } this.on && this.on.msg(this, m); } }); c.on('close', () => this.drop()); c.on('error', () => this.drop()); }
  send(m) { const c = this.a; if (c && c.open) try { c.send(JSON.stringify(m)); } catch { } }
  bin(b) { const c = this.b && this.b.open ? this.b : this.a && this.a.open ? this.a : null; if (!c) return; const d = c.dataChannel; if (d && d.bufferedAmount > 60000) return; try { c.send(b); } catch { } }
  drop() { if (this.gone) return; this.gone = true; try { this.a && this.a.close(); } catch { } try { this.b && this.b.close(); } catch { } this.on && this.on.lost(this); }
}
// ---------------------------------------------------------------- small binary writer and reader
class W_ { constructor(n = 4096) { this.d = new DataView(new ArrayBuffer(n)); this.i = 0; } u8(v) { this.d.setUint8(this.i, cl(Math.round(v), 0, 255)); this.i++; } i8(v) { this.d.setInt8(this.i, cl(Math.round(v), -127, 127)); this.i++; } u16(v) { this.d.setUint16(this.i, v & 65535); this.i += 2; } i16(v) { this.d.setInt16(this.i, cl(Math.round(v), -32767, 32767)); this.i += 2; } u32(v) { this.d.setUint32(this.i, v >>> 0); this.i += 4; } ang(a) { this.i16(wrap(a) * 10400); } out() { return this.d.buffer.slice(0, this.i); } }
class R_ { constructor(b) { this.d = new DataView(b); this.i = 0; } u8() { return this.d.getUint8(this.i++); } i8() { return this.d.getInt8(this.i++); } u16() { const v = this.d.getUint16(this.i); this.i += 2; return v; } i16() { const v = this.d.getInt16(this.i); this.i += 2; return v; } u32() { const v = this.d.getUint32(this.i); this.i += 4; return v; } ang() { return this.i16() / 10400; } get end() { return this.i >= this.d.byteLength; } }
const F = { armed: 1, prone: 2, air: 4, aim: 8, reload: 16, down: 32, chute: 64, open: 128, ride: 256, jet: 512, sip: 1024, help: 2048, act: 4096, x4: 8192, guard: 16384, fix: 32768 };

// ---------------------------------------------------------------- somebody simulated elsewhere
export class Ghost extends Bot {
  constructor(g, sq, p, o) { super(g, sq, p, { ...o, armed: false }); this.ghost = true; this.human = !!o.human; this.buf = []; this.hp = 100; this.gearT = 0; this.st = {}; this.cr = 0; this.ln = 0; this.aw = 0; this.pit = 0; this.lk = 0; }
  push(t, s) { const L = this.buf; if (L.length && t <= L[L.length - 1].t) return; s.t = t; L.push(s); if (L.length > 12) L.shift(); }
  // what this person looked like a moment ago, between two reports
  sample(now) { const L = this.buf; if (!L.length) return null; let i = L.length - 1; while (i > 0 && L[i].t > now) i--; const a = L[i], b = L[i + 1]; if (!b) { const p = L[i - 1], x = Math.min(.16, Math.max(0, (now - a.t) / 1000)); if (!p || a.t === p.t) return a; const k = x / ((a.t - p.t) / 1000); return { ...a, x: a.x + (a.x - p.x) * k, y: a.y + (a.y - p.y) * k, z: a.z + (a.z - p.z) * k }; } const k = cl((now - a.t) / (b.t - a.t), 0, 1); if (Math.hypot(b.x - a.x, b.z - a.z) > 12) return k < .5 ? a : b; return { ...(k < .5 ? a : b), x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), yaw: a.yaw + wrap(b.yaw - a.yaw) * k, pit: mix(a.pit, b.pit, k), cr: mix(a.cr, b.cr, k), ln: mix(a.ln, b.ln, k), look: mix(a.look, b.look, k), vx: mix(a.vx || 0, b.vx || 0, k), vy: mix(a.vy || 0, b.vy || 0, k), vz: mix(a.vz || 0, b.vz || 0, k), cy: (a.cy || 0) + wrap((b.cy || 0) - (a.cy || 0)) * k }; }
  hurt(dm, part, dir, from, by, wn) { if (this.dead) return false; if (this.s) { const l = Math.hypot(dir.x, dir.y, dir.z) || 1; this.s.hit(new V(dir.x / l, dir.y / l, dir.z / l), part, Math.min(2.4, this.shove(wn))); } this.g.net.hit(this, dm, part, dir, from, by, wn); return false; }
  unride() { if (this.ride) { this.g.vehicles.leave(this); this.ride = null; if (this.s) this.s.snap(.35); } }
  motion(m) { const s = this.s; if (!s || this.dead || this.down || !m.a) return; s.act = { ...m.a, t: m.a.a || 0 }; if (m.a.n === 'roll') s.snap(.12); if (m.a.n === 'jab' || m.a.n === 'cross' || m.a.n === 'body') this.g.audio.at('swish' + (Math.random() * 2 | 0), this.p, .5, { ref: 2, far: 20 }); if (m.e) this.cl = { e: m.e, t: 0 }; else this.roll = m.a.solo ? .7 : 0; }
  // hands on the edge while going over it
  hold(dt) { const s = this.s, c = this.cl, ez = t => t * t * (3 - 2 * t), u = x => ez(cl(x, 0, 1)); if (!c) { if (this.roll > 0) { this.roll -= dt; s.free = this.roll > 0 ? 1 : 0; } return; } const [ex, ey, ez_, dx, dz, d, d1, va, hands] = c.e; c.t += dt / d; const t = c.t, u1 = d1 / d; if (t >= 1) { this.cl = null; s.free = 0; if (s.pin) s.pin.w = 0; return; } let w; if (va) w = hands * u(t / .22) * (1 - u((t - .48) / .2)); else if (t < u1) w = ez(t / u1); else { if (d1 && !c.up) { c.up = 1; s.snap(.16); s.act = { n: 'climb', t: .05, a: .05, b: .66, k: .61 / (d - d1), i: .06, o: .16, solo: 1 }; } const q = (t - u1) / (1 - u1); w = u(d1 ? 1 : q / .16) * (1 - u((q - .55) / .2)); } const P = s.pin ||= { l: new V(), r: new V(), w: 0, f: new V() }; P.l.set(ex + dz * (va ? .16 : .23), ey, ez_ - dx * (va ? .16 : .23)); P.r.set(ex - dz * .23, ey, ez_ + dx * .23); P.w = w; P.f.set(dx, 0, dz); P.one = !!va; s.free = 1; }
  alert() { } hear() { } percept() { } gear() { } risen() { if (this.s) this.s.prone = 0; }
  knock() { }
  update(dt) {
    this.t += dt; const g = this.g, q = this.sample(g.net.now()); if (!q) return; const f = q.f, ox = this.p.x, oy = this.p.y, oz = this.p.z; this.p.set(q.x, q.y, q.z); const L = Math.hypot(q.x - ox, q.z - oz), k = n => 1 - Math.exp(-dt * n); if (dt > 0 && L < 3) { this.v.x += ((q.x - ox) / dt - this.v.x) * k(16); this.v.y += ((q.y - oy) / dt - this.v.y) * k(16); this.v.z += ((q.z - oz) / dt - this.v.z) * k(16); } else this.v.set(0, 0, 0); this.speed = Math.hypot(this.v.x, this.v.z); this.yaw = q.yaw; this.hp = q.hp; this.dn = q.dn; this.crouch = Math.max(q.cr, f & F.prone ? 1 : 0); this.prone = f & F.prone ? 1 : 0; this.vest = q.vest; this.helm = q.helm; this.armed = !!(f & F.armed); this.x4 = !!(f & F.x4); const gun = GID[q.gun]; if (gun && gun !== this.gun) { this.r = null; this.arm(gun); }
    { const v = f & F.ride ? g.vehicles.byId(q.ride & 63) : null; if (v !== (this.ride || null)) { if (this.ride) g.vehicles.leave(this); this.ride = v; if (this.s) this.s.snap(.35); } if (v) { this.seat = q.ride >> 7; if (v.at[this.seat] !== this) g.vehicles.sit(v, this, this.seat); } }
    this.fall(dt, q, f); if (!this.active) return; const s = this.s; s.near = this.p.distanceTo(g.R.cam.position) < 60 * Math.max(1, 60 / g.R.cam.fov); if ((this.wearT = (this.wearT || 0) - dt) <= 0) { this.wearT = 1; this.dress(); }
    if (this.chute) return; if (this.ride) { s.gun.visible = false; s.near = true; s.pinned(g.vehicles.pins(this.ride, this.seat), dt); return; }
    s.root.visible = true; s.yaw = q.yaw; s.pitch = q.pit; s.crouch = q.cr; s.lean = 0; s.peek = q.ln; s.prone = this.prone; s.look = q.look; s.air = f & F.air ? 1 : 0; s.vy = this.v.y; s.speed += (this.speed - s.speed) * k(14); if (this.speed > .3) s.legYaw = wrap(Math.atan2(this.v.x, this.v.z) - q.yaw); s.aimW += ((f & F.aim ? 1 : 0) - s.aimW) * k(10); const busy = f & (F.down | F.sip | F.help | F.fix); s.guard = f & F.guard && !this.armed ? 1 : 0; this.hold(dt); const wl = g.phys.water(q.x, q.z), wd = wl > -900 ? wl - q.y : 0; s.wt = wd > 1.18 && !this.chute ? { u: wd > 1.75 ? 1 : 0, sp: Math.hypot(this.v.x, this.v.y, this.v.z), vy: this.v.y, up: Math.max(0, 1.42 - wd) } : null; this.head = wd > 1.75; if (s.wt && this.speed > .6 && (this.rpT = (this.rpT || 0) - dt) <= 0) { this.rpT = .9; g.ripple(q.x, q.z, .9); if (!this.head) g.audio.at('stroke' + (Math.random() * 3 | 0), this.p, .5, { ref: 2, far: 35 }); } s.arms(this.armed && !busy && !s.wt && !(s.act && s.act.solo && s.act.n !== 'vault'));
    if (f & F.reload) { if (!this.rl) { this.rl = .001; if (this.p.distanceTo(g.player.p) < 40) g.audio.at('rl_ar', this.p, .5, { ref: 1.6 }); } this.rl = Math.min(.99, this.rl + dt / GUNS[this.gun].reload); s.hands = reloadHands(this.gun, this.rl, false); } else { this.rl = 0; s.hands = null; } if (f & F.help && !s.act) s.tend(8); if (!(f & F.help) && s.act && s.act.n === 'kneeling' && s.act.left > 0) { s.act.left = 0; s.act.b = Math.min(s.act.b, s.act.t + .5); } if (f & F.fix) { this.fx = Math.min(.92, (this.fx || .001) + dt / 3.2); s.fix = this.fx; } else this.fx = s.fix = 0; if (f & F.act && !s.act && !(this.of & F.act)) s.reach(0); this.of = f;
    if (f & F.sip) { if (!s.cup) { s.cup = g.loot.model('can'); s.cup.traverse(o => o.layers.enable(2)); } this.sp = Math.min(.99, (this.sp || .001) + dt / 3.8); s.sip = this.sp; } else { this.sp = 0; s.sip = 0; }
    s.setPose(this.p, dt); if (this.speed > 1 && !(f & (F.air | F.prone))) { this.step += this.speed * dt; if (this.step > (this.speed > 2.5 ? 1.5 : .8)) { this.step = 0; g.audio.at('step_' + g.surf(this.p) + (Math.random() * 6 | 0), this.p, this.speed > 2.5 ? .55 : .24, { ref: 1.8, cheap: 1, far: 30 }); if (this.human && g.net.host && q.cr < .5) g.bots.noise(this.p, this.speed > 5 ? 17 : 8, this); } }
  }
  // jumping from the jet and under the canopy
  fall(dt, q, f) {
    const g = this.g; if (!(f & F.chute)) { if (this.chute) { this.fl.D.land(); this.fl.P.chute = null; this.chute = null; if (this.s) { this.s.snap(.42); this.s.st.pu = undefined; this.s.st.gs = null; this.s.st.dipV = -2; } } return; } const u = this; if (!this.chute) { const P = { p: this.p, v: this.v, yaw: 0, pitch: 0, chute: null, punchV: new V(), show() { }, get s() { return u.s; } }; this.fl = { P, D: g.flier(P) }; this.fl.D.follow(g.drop, 1); this.chute = P.chute; }
    const { P, D } = this.fl, c = P.chute; c.t += dt; D.t += dt; this.v.set(q.vx, q.vy, q.vz); P.yaw = q.yaw + Math.PI; if (f & F.jet) { c.ride = 1; if (this.s) this.s.root.visible = false; return; } c.ride = 0; if (D.out) D.out += dt; else { D.out = .001; D.hdg.x = P.yaw; } if (f & F.open) { if (!c.open) { c.open = c.t; c.yaw = q.cy; } const o = c.t - c.open, a = cl((o - .55) / 1.45, 0, 1); c.k = a * a * (3 - 2 * a); c.bank += (cl(wrap(q.cy - c.yaw) / Math.max(dt, .001) * -.5, -.5, .5) * c.k - c.bank) * (1 - Math.exp(-dt * 3)); c.yaw = q.cy; }
    const pin = D.pose(dt, this.fi ||= { f: 0, s: 0 }); if (this.s) { this.s.root.visible = true; this.s.gun.visible = false; this.s.near = true; this.s.pinned(pin, dt); }
  }
}

// ---------------------------------------------------------------- the session: lobby, then match
export class Net {
  constructor(g) { this.g = g; this.on = false; this.host = true; this.links = []; this.people = []; this.state = 'idle'; this.ui = () => { }; this.q = []; this.add = []; this.sT = 0; this.zT = 0; this.off = null; this.bytes = 0; }
  get me() { return this.people.find(p => p.k === this.k); }
  now() { return performance.now() - (this.off ?? 0) - (this.host ? 80 : 105); }
  focus() { const g = this.g; return [g.player, ...g.bots.list.filter(b => b.human && !b.dead)]; }
  runs(v) { const o = v.own; return !o || o === this.g.player || (this.host && !o.ghost); }
  // ---- meeting
  async open(name) {
    this.close(); this.host = true; this.k = 0; this.state = 'opening'; this.err = ''; this.ui(); try { await loadLib(); } catch (e) { return this.fail(e.message); }
    for (let i = 0; i < 4; i++) { const code = newCode(); try { await new Promise((ok, no) => { const p = this.peer = new window.Peer(PRE + code, opts()); const t = setTimeout(() => no(new Error('timeout')), 15000); p.on('open', () => { clearTimeout(t); ok(); }); p.on('error', e => { clearTimeout(t); no(e); }); }); this.code = code; break; } catch (e) { try { this.peer.destroy(); } catch { } this.peer = null; if (!/unavailable/i.test(e.type || '')) return this.fail('Could not reach the meeting service. Check your internet connection and try again.'); } }
    if (!this.peer) return this.fail('Could not get a code. Try again.'); this.people = [{ k: 0, name, fit: this.g.player.kind, tm: 1 }]; this.nk = 1; this.pins = {}; this.state = 'lobby'; this.peer.on('connection', c => this.greet(c)); this.peer.on('disconnected', () => { if (this.peer && !this.peer.destroyed) setTimeout(() => { try { this.peer.reconnect(); } catch { } }, 1500); }); this.ui(); return true;
  }
  greet(c) { let L = this.links.find(l => l.pid === c.peer && !l.gone); if (!L) { L = new Link(); L.pid = c.peer; L.on = this; this.links.push(L); } L.attach(c); }
  async join(code, name) {
    this.close(); this.host = false; this.state = 'joining'; this.err = ''; this.code = code; this.ui(); try { await loadLib(); } catch (e) { return this.fail(e.message); }
    try {
      await new Promise((ok, no) => { const p = this.peer = new window.Peer(opts()); const t = setTimeout(() => no(new Error('No answer. Check the code, and that your friend still has the game open.')), 20000); p.on('error', e => { clearTimeout(t); no(new Error(/peer-unavailable/.test(e.type) ? 'There is no team with that code. Ask your friend for a new one.' : 'Could not connect. Check your internet connection and try again.')); }); p.on('open', () => { const L = new Link(); L.on = this; this.links = [L]; const a = p.connect(PRE + code, { label: 'main', reliable: true, serialization: 'raw' }), b = p.connect(PRE + code, { label: 'fast', reliable: false, serialization: 'raw' }); L.attach(a); L.attach(b); a.on('open', () => { clearTimeout(t); L.send({ t: 'hi', name, fit: this.g.player.kind, v: VER }); ok(); }); }); });
    } catch (e) { return this.fail(e.message); } return true;
  }
  fail(m) { this.close(); this.err = m; this.state = 'idle'; this.ui(); return false; }
  close() { const L = this.links; this.links = []; for (const l of L) { l.on = null; l.drop(); } if (this.peer) { const p = this.peer; this.peer = null; try { p.destroy(); } catch { } } this.people = []; this.on = false; this.state = 'idle'; this.off = null; this.g.net = OFF; clearInterval(this.beat); if (this.wk) { this.wk.terminate(); this.wk = null; } }
  lost(L) { // someone's browser went away
    this.links = this.links.filter(l => l !== L); if (!this.host) { const was = this.state; this.close(); this.err = 'The player running the match has left.'; if (was === 'match' && this.g.state !== 'menu') this.g.quit(); this.ui(); return; } const p = this.people.find(q => q.k === L.k); if (!p) return; this.people = this.people.filter(q => q !== p); if (this.state === 'match') { const u = this.g.bots.list.find(b => b.human && b.pk === p.k); if (u && !u.dead) { this.g.hud.note(u.name + ' has left'); this.dead({ u: u.id, by: -1, wn: 'left the match' }); } } this.cast(); this.ui();
  }
  cast() { const m = { t: 'lobby', people: this.people, pins: this.pins, st: this.state }; for (const l of this.links) if (l.k !== undefined) l.send({ ...m, you: l.k }); }
  free(tm) { return this.people.filter(p => p.tm === tm).length < 2; }
  setTeam(tm) { if (this.host) this.moveTo(this.me, tm); else this.all({ t: 'team', tm }); }
  moveTo(p, tm) { if (!p || tm < 1 || tm > 15 || p.tm === tm || !this.free(tm)) return; p.tm = tm; this.cast(); this.ui(); }
  setPin(x, z) { const m = this.me; if (!m) return; if (this.host) { this.pins[m.tm] = { x, z }; this.cast(); this.ui(); } else this.all({ t: 'pin', x, z }); }
  all(m, but) { for (const l of this.links) if (l !== but && l.k !== undefined | !this.host) l.send(m); }
  // ---- what arrives
  msg(L, m) {
    if (this.host) {
      if (m.t === 'hi') { if (m.v !== VER) { L.send({ t: 'no', why: 'Your game is an older version. Reload the page.' }); return; } if (this.state !== 'lobby') { L.send({ t: 'no', why: 'That match has already started. Ask your friend to finish it, then join.' }); return; } if (this.people.length >= 12) { L.send({ t: 'no', why: 'That group is full.' }); return; } let tm = 1; while (!this.free(tm)) tm++; L.k = this.nk++; this.people.push({ k: L.k, name: String(m.name || 'Player').slice(0, 14), fit: m.fit | 0, tm }); this.g.audio.tone(660, .12, .08, 'triangle'); this.cast(); this.ui(); return; } const p = this.people.find(q => q.k === L.k); if (!p) return;
      if (m.t === 'team') return this.moveTo(p, m.tm | 0); if (m.t === 'pin') { this.pins[p.tm] = { x: +m.x, z: +m.z }; this.cast(); this.ui(); return; } if (this.state !== 'match') return; const u = this.g.bots.list.find(b => b.pk === L.k); this.apply(m, u, L); return;
    }
    if (m.t === 'no') return this.fail(m.why); if (m.t === 'lobby') { this.k = m.you; this.people = m.people; this.pins = m.pins; if (this.state !== 'match') this.state = 'lobby'; this.ui(); return; } if (m.t === 'go') return this.begin(m); if (this.state === 'match' && this.on) this.apply(m, null, L);
  }
  unit(id) { const g = this.g; return id === g.player.id ? g.player : g.bots.list.find(b => b.id === id) || this.past?.get(id) || null; }
  // Something happened somewhere. The host passes it on to the others.
  apply(m, u, L) {
    const g = this.g, P = g.player, H = this.host, relay = () => { if (H) this.all(m, L); }; switch (m.t) {
      case 'shot': relay(); this.seen(m); break;
      case 'hit': { const v = this.unit(m.u), by = this.unit(m.by); if (!v || v.dead) break; const D = new V(...m.d), from = new V(...m.o); if (v === P) { if (m.wn === 'M67') break; g.damage(m.n, from, by || null, m.p, m.wn); } else if (H) { if (v.ghost) { const l = this.links.find(l => l.k === v.pk); l && l.send(m); } else v.hurt(m.n, m.p, D, from, by, m.wn); } break; }
      case 'gl': relay(); g.pane(m.i, !!m.a, g.L.panes[m.i] ? g.L.panes[m.i].p.clone().add({ x: Math.random() - .5, y: 0, z: Math.random() - .5 }) : g.player.p); break;
      case 'mv': relay(); { const v = this.unit(m.u); if (v && v.ghost && v.s && !v.dead) setTimeout(() => v.motion(m), 95); } break;
      case 'down': relay(); { const v = this.unit(m.u); if (v && !v.dead) { v.down = true; v.dn = 100; v.rb = null; v.downBy = this.unit(m.by); v.downWn = m.wn; if (v.s && v.s.act) v.s.act = null; g.onKnock(v, v.downBy, m.wn, m.h); } } break;
      case 'up': relay(); { const v = this.unit(m.u); if (v && v !== P) { v.down = false; v.rb = null; v.rt = 0; v.risen && v.risen(); g.teams.told(v); if (g.helping === v) g.helping = null; } } break;
      case 'help': relay(); { const r = this.unit(m.r), v = this.unit(m.u); if (r && v) { if (m.on) { if (!v.rb) { v.rb = r; v.rt = 0; } } else if (v.rb === r) { v.rb = null; v.rt = 0; } } } break;
      case 'dead': relay(); this.dead(m); break;
      case 'nade': relay(); g.throwNade(new V(...m.p), new V(...m.v), m.f, this.unit(m.by), true); break;
      case 'sit': relay(); { const v = g.vehicles.byId(m.v), q = this.unit(m.u); if (v && q && q !== P) { if (m.s >= 0) { if (v.at[m.s] === P) g.exit(true); g.vehicles.sit(v, q, m.s); } else g.vehicles.leave(q); } } break;
      case 'vh': { const v = g.vehicles.byId(m.v); if (H && v) g.vehicles.hurt(v, m.n); break; }
      case 'blow': { const v = g.vehicles.byId(m.v); if (!H && v) g.vehicles.blow(v); break; }
      case 'bar': if (H) { const b = g.barrels[m.i]; b && b.hp > 0 && g.hurtBarrel(b, m.d); } break;
      case 'boom': if (!H) { const b = g.barrels[m.i]; if (b) { b.hp = 0; b.fuse = .001; } } break;
      case 'take': relay(); { const it = g.loot.items.find(i => i.id === m.i); if (it) { const w = this.unit(m.u); this.quiet = 1; if (w && w.active) g.loot.take(it, w, .1); else g.loot.remove(it); this.quiet = 0; } } break;
      case 'add': relay(); this.quiet = 1; if (m.c) this.crate(m.c); for (const a of m.L) this.put(a); this.quiet = 0; break;
      case 'zone': if (!H) Object.assign(g.br, m.z); break;
      case 'win': if (!H) g.br.won(g.teams.L.find(t => t.n === m.n)); break;
      case 'over': if (!H) { if (g.state === 'end') { this.state = 'lobby'; this.on = false; g.net = OFF; } else { this.gone = 1; g.quit(); } } break;
    }
  }
  dead(m) { const g = this.g, v = this.unit(m.u); if (!v || v.dead) return; const by = this.unit(m.by); (this.past ||= new Map()).set(v.id, v); if (v === g.player) return; if (this.host && v.ghost) { if (m.L) g.leaveCrate(v.name, v.p, m.L); } const from = by ? by.p : v.p, D = v.p.clone().sub(from).setY(0); if (D.lengthSq() < .01) D.set(0, 0, 1); v.kill(by, !!m.h, m.wn, by ? D.normalize() : null, m.h ? 'head' : 'chest'); if (this.host && m.wn === 'left the match') this.all({ t: 'dead', u: m.u, by: -1, wn: m.wn }); }
  seen(m) { // a shot somebody else fired: flash, sound, tracers, holes
    const g = this.g, u = this.unit(m.u); if (!u || u === g.player) return; u.shotT = g.time; const o = new V(...m.o), cam = g.R.cam.position, far = o.distanceTo(cam); if (this.host) { g.bots.noise(u.p, GUNS[m.g].pistol ? 60 : 130, u); for (const b of g.teams.mates(u)) if (b.alert && !b.ghost) { const D = new V(m.e[1], m.e[2], m.e[3]); b.alert(o.clone().addScaledVector(D, Math.min(m.e[0], 60))); } } if (far > 420) return; const mz = u.active && u.s && !u.ride ? u.s.muzzle.clone() : o; if (u.s) u.s.kick = 1; g.audio.enemyGun({ dbl: 'sg' }[m.g] || m.g, mz, !g.phys.see(mz, cam)); if (far > 260) return; g.fx.muzzle(mz, u.s && u.s.fwd || new V(m.e[1], m.e[2], m.e[3]), m.g === 'dbl' || m.g === 'bolt' ? 1.5 : 1);
    for (let i = 0; i < m.e.length; i += 4) { const D = new V(m.e[i + 1], m.e[i + 2], m.e[i + 3]), e = o.clone().addScaledVector(D, m.e[i]); if (i === 0) { g.fx.tracer(mz, e, false); g.nearMiss(o, D, m.e[i]); } if (i < 12) { const h = g.phys.ray(e.clone().addScaledVector(D, -.4), D, .8); if (h) g.fx.impact(h, D, m.e.length > 4 ? .5 : 1); } }
  }
  // ---- what is sent
  ev(t, m) { if (!this.on) return; const q = { t, ...m }; if (this.host) this.all(q); else this.links[0] && this.links[0].send(q); }
  hit(u, dm, part, dir, from, by, wn) { const m = { t: 'hit', u: u.id, n: +dm.toFixed(1), p: part, d: [+dir.x.toFixed(3), +dir.y.toFixed(3), +dir.z.toFixed(3)], o: [+from.x.toFixed(1), +from.y.toFixed(1), +from.z.toFixed(1)], by: by ? by.id : -1, wn }; if (!this.host) return void (this.links[0] && this.links[0].send(m)); const l = this.links.find(l => l.k === u.pk); l && l.send(m); }
  shot(u, gun, o, ends) { if (!this.on || !ends.length) return; const e = []; for (let i = 0; i < Math.min(ends.length, 16); i += 2) e.push(+ends[i].toFixed(1), +ends[i + 1].x.toFixed(4), +ends[i + 1].y.toFixed(4), +ends[i + 1].z.toFixed(4)); this.ev('shot', { u: u.id, g: gun, o: [+o.x.toFixed(2), +o.y.toFixed(2), +o.z.toFixed(2)], e }); }
  item(it) { if (this.on && !this.quiet) this.add.push(it); }
  took(it, who) { if (this.on && !this.quiet && it.id !== undefined) this.ev('take', { i: it.id, u: who ? who.id : -1 }); }
  pack(it) { return [it.id, it.k, +it.p.x.toFixed(2), +it.p.y.toFixed(2), +it.p.z.toFixed(2), it.n, +it.ry.toFixed(2), it.ammo ?? -1, it.x4 ? 1 : 0, it.crate ? it.crate.id : 0]; }
  put(a) { const g = this.g, c = a[9] ? g.loot.crates.find(c => c.id === a[9]) : null, it = g.loot.add(a[1], new V(a[2], a[3], a[4]), a[5], c || undefined); it.id = a[0]; it.ry = a[6]; if (a[7] >= 0) it.ammo = a[7]; if (a[8]) it.x4 = true; return it; }
  crate(c) { const L = this.g.loot; if (L.crates.some(q => q.id === c[0])) return; L.crates.push({ id: c[0], name: c[1], p: new V(c[2], c[3], c[4]), g: null, ry: c[5] }); }
  flush() { // items dropped this frame, once their details are filled in
    if (!this.add.length) return; const L = this.add.filter(i => !i.gone); this.add = []; const loose = L.filter(i => !i.crate); for (const i of loose) i.id ??= `${this.k}.${this.ni = (this.ni || 0) + 1}`; if (loose.length) this.ev('add', { L: loose.map(i => this.pack(i)) });
  }
  // a crate is announced once it has come to rest
  settled(c) { if (!this.on || !this.host) return; c.id ??= 'c' + (this.nc = (this.nc || 0) + 1); const L = this.g.loot.items.filter(i => i.crate === c); for (const i of L) i.id ??= `${this.k}.${this.ni = (this.ni || 0) + 1}`; this.ev('add', { c: [c.id, c.name, +c.p.x.toFixed(2), +c.p.y.toFixed(2), +c.p.z.toFixed(2), +c.ry.toFixed(2)], L: L.map(i => this.pack(i)) }); }
  // ---- starting
  launch() {
    const g = this.g; if (!this.host || this.state !== 'lobby') return; this.begin(null);
  }
  roster() { return this.people; }
  begin(m) {
    const g = this.g; this.on = true; this.state = 'match'; g.net = this; this.off = this.host ? 0 : null; this.past = new Map(); this.add = []; this.ni = 0; this.nc = 0; this.quiet = 1; this.seq = 0; g.start('royale', this.host ? { x: 0, z: 0 } : m, true); this.quiet = 0; this.keepAlive(); this.ui();
  }
  // called by the rules when a shared match starts: everybody ends up with the same people, items and vehicles
  setup(m) {
    const g = this.g, P = g.player, T_ = g.teams, R = (a, b) => a + Math.random() * (b - a); if (this.host) {
      const L = this.people, tms = [...new Set(L.map(p => p.tm))], lands = {}; const S = g.L.spots; for (const t of tms) { const p = this.pins[t] || (() => { const s = S[Math.random() * S.length | 0]; return { x: s.x, z: s.z }; })(); lands[t] = { x: p.x, z: p.z, a: +R(0, 6.28).toFixed(3) }; } const U = []; let id = 0; const teams = Array.from({ length: 15 }, (_, i) => T_.make(i + 1)); g.loot.scatter(); g.vehicles.scatter(10); for (const i of g.loot.items) i.id = `0.${this.ni = (this.ni || 0) + 1}`;
      for (const p of L) { p.id = id++; U.push([p.id, p.name, p.tm, p.fit, 1, p.k]); } const mine = this.me, my = lands[mine.tm]; P.id = mine.id; P.name = 'You'; P.reset(new V(my.x, 0, my.z), 0); g.drop.begin(new V(my.x + R(-8, 8), 0, my.z + R(-8, 8)), my.a);
      for (const p of L) { if (p === mine) continue; const l = lands[p.tm], b = g.bots.ghost(new V(l.x, 200, l.z), { human: true, name: p.name, kind: p.fit }); b.id = p.id; b.pk = p.k; }
      for (const t of tms) for (const p of L) if (p.tm === t) T_.join(teams[t - 1], p === mine ? P : g.bots.list.find(b => b.pk === p.k));
      // a computer teammate for anyone on their own, and computer teams for the empty places
      for (const t of tms) { const T1 = teams[t - 1]; if (T1.m.length > 1) continue; const l = lands[t], me = T1.m[0] === P, b = g.bots.spawn(new V(l.x, 0, l.z), { armed: false, gearT: me ? R(9, 14) : R(45, 70) }); b.id = id++; b.hum = 1; T_.join(T1, b); if (me) b.fly(9); else { const k = g.phys.snap(l.x, l.z, 20); if (k >= 0) { b.p.copy(g.phys.pos(k)); b.p.y = g.phys.base(b.p.x, b.p.z); } } }
      const left = teams.filter(t => !t.m.length); g.br.spread(left.length, Object.values(lands), (p, q, n) => { for (const s of [p, q]) { const b = g.bots.spawn(s, { armed: false, gearT: R(22, 58) }); b.id = id++; T_.join(left[n], b); } });
      for (const b of g.bots.list) if (!b.human) U.push([b.id, b.name, b.team.n, 0, 0, -1]); const items = g.loot.items.map(i => this.pack(i)), veh = g.vehicles.list.filter(v => !v.free).map(v => [v.vid, v.kind, +v.p.x.toFixed(2), +v.p.z.toFixed(2), +v.yaw.toFixed(3)]);
      for (const l of this.links) if (l.k !== undefined) { const p = L.find(q => q.k === l.k); if (p) l.send({ t: 'go', me: p.id, U, items, veh, land: lands[p.tm], z: this.zone(), d: g.set.diff }); }
    } else {
      const l = m.land; P.id = m.me; P.name = 'You'; P.reset(new V(l.x, 0, l.z), 0); g.drop.begin(new V(l.x + R(-8, 8), 0, l.z + R(-8, 8)), l.a); for (let i = 1; i <= 15; i++) T_.make(i); for (const [id, name, tm, fit, hu, pk] of m.U) { if (id === m.me) { T_.join(T_.L[tm - 1], P); continue; } const b = g.bots.ghost(new V(0, -50, 0), { human: !!hu, name, kind: fit }); b.id = id; b.pk = pk; T_.join(T_.L[tm - 1], b); }
      for (const a of m.items) this.put(a); for (const [vid, k, x, z, y] of m.veh) { const v = g.vehicles.spawn(k, x, z, y); v.vid = vid; } Object.assign(g.br, m.z, { t0: g.time });
    } g.total = 30;
  }
  zone() { const b = this.g.br, r = o => ({ x: +o.x.toFixed(2), z: +o.z.toFixed(2), r: +o.r.toFixed(2) }); return { phase: b.phase, t: +b.t.toFixed(2), shrinking: b.shrinking, cur: r(b.cur), from: r(b.from), next: r(b.next), t0: b.t0 }; }
  // ---- every frame
  flags(u) { const P = u.isPlayer, g = this.g; let f = 0; const c = u.chute, s = u.s; if (P ? g.weapons.w && !u.down && u.armed : u.armed) f |= F.armed; if (u.prone) f |= F.prone; if (P ? u.air : 0) f |= F.air; if (s && s.aimW > .5) f |= F.aim; if (P ? g.weapons.rl : u.rel > 0) f |= F.reload; if (u.down) f |= F.down; if (c) { f |= F.chute; if (c.open) f |= F.open; if (c.ride > 0) f |= F.jet; } if (u.ride) f |= F.ride; if (P ? g.using && /can|pill/.test(g.using.k) : u.sp) f |= F.sip; if (P ? g.helping : u.near2 && s && s.act && s.act.n === 'kneeling') f |= F.help; if (s && s.act && s.act.n === 'pick') f |= F.act; if (P ? g.weapons.w && g.weapons.w.x4 : u.x4) f |= F.x4; if (s && s.guard) f |= F.guard; if (s && s.fix > 0) f |= F.fix; return f; }
  // a one-off motion: a punch, a roll, going over a wall
  move(u, m) { const a = u.s && u.s.act; if (!this.on || !a || u.ghost) return; const r = n => +n.toFixed(2); this.ev('mv', { u: u.id, a, e: m ? [r(m.e.x), r(m.e.y), r(m.e.z), r(m.dir.x), r(m.dir.z), r(m.d), r(m.d1 || 0), m.k === 'vault' ? 1 : 0, m.arc && m.arc < .30 ? 0 : 1] : 0 }); }
  write(w, u) {
    const P = u.isPlayer, s = u.s; let f; if (u.ghost) { const q = u.sample(this.now()); f = q ? q.f : 0; } else f = this.flags(u); w.u8(u.id); w.u16(f); w.i16(u.p.x * 50); w.i16(u.p.y * 50); w.i16(u.p.z * 50); w.ang(P ? u.yaw + Math.PI : u.yaw); w.i8((P ? u.pitch : s ? s.pitch : 0) * 80); w.u8(cl(P ? u.crouch : u.ghost ? u.cr : s ? s.crouch : 0, 0, 1) * 15 | cl(Math.round(((P ? u.peek : 0) || 0) * 7) + 7, 0, 14) << 4); const gun = Math.max(0, GID.indexOf(P ? u.gunId : u.gun)); w.u8(gun | (u.vest & 3) << 4 | (u.helm & 3) << 6); w.u8(u.hp); w.u8((u.dn || 0) * 2); w.i8((P ? u.fy || 0 : s ? s.look || 0 : 0) * 50); if (f & F.chute) { w.i16(u.v.x * 200); w.i16(u.v.y * 200); w.i16(u.v.z * 200); w.ang(u.chute.yaw); } if (f & F.ride) w.u8((u.ride ? u.ride.vid : 0) | (u.seat ? 128 : 0));
  }
  read(r) { const s = { id: r.u8() }; s.f = r.u16(); s.x = r.i16() / 50; s.y = r.i16() / 50; s.z = r.i16() / 50; s.yaw = r.ang(); s.pit = r.i8() / 80; const c = r.u8(); s.cr = (c & 15) / 15; s.ln = ((c >> 4) - 7) / 7; const g = r.u8(); s.gun = g & 15; s.vest = g >> 4 & 3; s.helm = g >> 6 & 3; s.hp = r.u8(); s.dn = r.u8() / 2; s.look = r.i8() / 50; if (s.f & F.chute) { s.vx = r.i16() / 200; s.vy = r.i16() / 200; s.vz = r.i16() / 200; s.cy = r.ang(); } if (s.f & F.ride) s.ride = r.u8(); return s; }
  wv(w, v) { w.u8(v.vid); w.i16(v.p.x * 50); w.i16(v.p.y * 50); w.i16(v.p.z * 50); w.ang(v.yaw); w.i8((v.pitch || 0) * 80); w.i8((v.roll || 0) * 80); w.i8((v.lean || 0) * 80); w.i8((v.steer || 0) * 120); w.i16(v.sp * 200); w.u8(v.hp / v.d.hp * 100); }
  rv(r) { return { id: r.u8(), x: r.i16() / 50, y: r.i16() / 50, z: r.i16() / 50, yaw: r.ang(), pitch: r.i8() / 80, roll: r.i8() / 80, lean: r.i8() / 80, steer: r.i8() / 120, sp: r.i16() / 200, hp: r.u8() }; }
  step(dt) {
    if (!this.on) return; const g = this.g, P = g.player; this.flush(); this.sT -= dt; if (this.sT > 0) return; this.sT = Math.max(this.sT + (this.host ? 1 / 20 : 1 / 25), 0); const w = this.w ||= new W_(8192); w.i = 0; w.u8(this.host ? 2 : 1); w.u32(performance.now()); const U = this.host ? [P, ...g.bots.list].filter(u => !u.dead && (!u.ghost || u.buf.length)) : P.dead ? [] : [P], VL = g.vehicles.list.filter(v => !v.free && !v.dead && v.own && (this.host ? 1 : v.own === P) && (Math.abs(v.sp) > .05 || v.air || v.at[0])); w.u8(U.length); for (const u of U) this.write(w, u); w.u8(VL.length); for (const v of VL) this.wv(w, v); if (this.host) { w.u8(g.bots.list.length); }
    const b = w.out(); this.bytes += b.byteLength; for (const l of this.links) l.bin(b); if (this.host && (this.zT -= 1) <= 0) { this.zT = 10; this.all({ t: 'zone', z: { ...this.zone(), t0: undefined } }); }
  }
  bin(L, b) {
    if (this.state !== 'match') return; const g = this.g, r = new R_(b), kind = r.u8(), t = r.u32(), n = r.u8(), now = performance.now(); const o = L.off === undefined ? now - t : Math.min(now - t, L.off + .25); L.off = o; if (!this.host) this.off = this.off === null ? o : this.off + (o - this.off) * .08; const at = this.host ? t + o : t; for (let i = 0; i < n; i++) { const s = this.read(r); if (s.id === g.player.id) continue; const u = g.bots.list.find(b => b.id === s.id); if (!u || !u.ghost || (this.host && u.pk !== L.k)) continue; u.push(at, s); }
    const m = r.u8(); for (let i = 0; i < m; i++) { const s = this.rv(r), v = g.vehicles.byId(s.id); if (v && !this.host && !v.dead) v.hp = Math.max(1, s.hp / 100 * v.d.hp); if (!v || (v.own === g.player && !v.net)) continue; if (this.host && v.own && v.own.pk !== L.k) continue; s.t = at; (v.net ||= []).push(s); if (v.net.length > 8) v.net.shift(); }
  }
  // a vehicle somebody else is driving
  drive(v, dt) { const L = v.net; if (!L || !L.length) { v.sp *= Math.exp(-dt * 2); return; } const now = this.now(); let i = L.length - 1; while (i > 0 && L[i].t > now) i--; const a = L[i], b = L[i + 1], k = b ? cl((now - a.t) / (b.t - a.t || 1), 0, 1) : 0, e = b || a; v.p.set(mix(a.x, e.x, k), mix(a.y, e.y, k), mix(a.z, e.z, k)); v.yaw = a.yaw + wrap(e.yaw - a.yaw) * k; for (const n of ['pitch', 'roll', 'lean', 'steer', 'sp']) v[n] = mix(a[n], e[n], k); if (!v.at[0] && Math.abs(v.sp) < .06 && now - a.t > 400) { v.own = null; v.net = null; v.sp = 0; } this.g.vehicles.follow(v, dt); }
  // The match must go on while a tab is in the background: a small timer thread keeps time there.
  keepAlive() { if (this.wk) return; try { this.wk = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); let last = performance.now(); this.wk.onmessage = () => { const n = performance.now(), g = this.g; if (!document.hidden || !this.on || g.state === 'menu') { last = n; return; } const dt = Math.min(.1, (n - last) / 1000); last = n; try { if (dt > .05) { g.step(dt / 2); g.step(dt / 2); } else g.step(dt); } catch (e) { console.error(e); } }; } catch { } }
  // back to the lobby after a match, still connected
  left() { const g = this.g, P = g.player; if (this.on && !this.host && this.state === 'match' && !P.dead && !this.gone) this.ev('dead', { u: P.id, by: -1, wn: 'left the match', L: g.pocket() }); this.gone = 0; this.on = false; this.g.net = OFF; if (this.host) { if (this.state === 'match') { this.state = 'lobby'; this.all({ t: 'over' }); this.cast(); } } else if (this.state === 'match') this.state = 'lobby'; this.ui(); }
  stop() { this.close(); this.ui(); }
}
