// Match rules: "Last One Standing" on the whole island, and "Hold the Relay" in the port.
import * as T from 'three';
import { MAP, PLACES, ROADS } from './map.js';
const V = T.Vector3, R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], mix = (a, b, t) => a + (b - a) * t;
export const MODES = {
  royale: { name: 'Last One Standing', sub: '30 players, shrinking play area' },
  relay: { name: 'Hold the Relay', sub: 'Porto Lume. Hold the radio for 45 seconds within 2:30' },
};
const PH = [{ w: 80, s: 45, r: 172, d: .7 }, { w: 55, s: 38, r: 98, d: 1.4 }, { w: 45, s: 30, r: 52, d: 2.8 }, { w: 35, s: 25, r: 24, d: 5 }, { w: 25, s: 22, r: 9, d: 8 }, { w: 15, s: 20, r: .5, d: 12 }];
export class Royale {
  constructor(g) { this.g = g; const m = this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, r: { value: 1 } }, vertexShader: 'varying vec3 p;varying float d;void main(){p=(modelMatrix*vec4(position,1.)).xyz;vec4 q=viewMatrix*vec4(p,1.);d=length(q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 p;varying float d;uniform float t;float h(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float s=n(vec2(p.x*.045+p.z*.045,p.y*.03-t*.10))*.6+n(vec2(p.x*.15-p.z*.15,p.y*.05-t*.22))*.4;float f=smoothstep(135.,10.,p.y);float al=(.13+.10*s)*f*smoothstep(.5,6.,d)+.16*smoothstep(3.,0.,p.y)*f;gl_FragColor=vec4(vec3(.10,.24,.95)*(.75+.5*s),al);}' }); const q = new T.CylinderGeometry(1, 1, 170, 96, 1, true); this.wall = new T.Mesh(q, m); this.wall.frustumCulled = false; this.wall.renderOrder = 6; this.wall.layers.set(3); this.wall.visible = false; g.R.scene.add(this.wall); }
  start(land) {
    const g = this.g, P = g.player; this.phase = 0; this.t = 0; this.shrinking = false; this.cur = { x: -240, z: -122, r: 372 }; this.from = { ...this.cur }; this.next = this.roll(this.cur, PH[0].r); this.dps = .5; this.t0 = g.time; this.warned = 0; this.fin = 0; this.was = false;
    if (g.net.on) { g.bag.reset(); g.weapons.setSlots([null, null, null]); g.net.setup(land); g.hud.msg('Pick a spot and land', 4); return; }
    P.reset(new V(land.x, 0, land.z), 0); g.drop.begin(new V(land.x + R(-10, 10), 0, land.z + R(-10, 10)), land.a ?? R(6.28));
    g.bag.reset(); g.weapons.setSlots([null, null, null]); g.loot.scatter(); g.vehicles.scatter(8); if (g.duo) return this.pairs(land); const S = g.L.loot.filter(s => !s.far).sort(() => R() - .5), used = []; for (const s of S) { if (used.length >= 29) break; const d = Math.hypot(s.p.x - land.x, s.p.z - land.z); if (used.some(q => Math.hypot(q.x - s.p.x, q.z - s.p.z) < 13) || d < 26 || (d < 80 && used.filter(q => Math.hypot(q.x - land.x, q.z - land.z) < 80).length >= 3)) continue; const k = g.phys.snap(s.p.x, s.p.z, 10); if (k < 0) continue; const p = g.phys.pos(k); p.y = g.phys.base(p.x, p.z); used.push(p); g.bots.spawn(p, { armed: false, gearT: R(22, 58) }); }
    g.total = g.bots.list.length + 1; g.hud.msg('Pick a spot and land', 4);
  }
  // fifteen teams of two
  pairs(land) {
    const g = this.g, P = g.player, T = g.teams; P.id = 0; let id = 1; const mine = T.make(1); T.join(mine, P); const place = b => { b.id = id++; return b; };
    { const b = place(g.bots.spawn(P.p.clone(), { armed: false, gearT: R(9, 14) })); b.hum = 1; T.join(mine, b); b.fly(9); }
    this.spread(14, [land], (p, q, n) => { const t = T.make(n + 2); for (const s of [p, q]) T.join(t, place(g.bots.spawn(s, { armed: false, gearT: R(22, 58) }))); }); g.total = 30; g.hud.msg('Pick a spot and land', 4);
  }
  // places for n pairs, spread over the island and not on top of where people come down
  spread(n, lands, f) {
    const g = this.g, S = g.L.loot.filter(s => !s.far).sort(() => R() - .5), used = [], at = (x, z, r) => { const k = g.phys.snap(x, z, r); if (k < 0) return null; const p = g.phys.pos(k); p.y = g.phys.base(p.x, p.z); return p; }; let c = 0; for (const gap of [44, 30, 18, 8]) for (const s of S) {
      if (c >= n) return; if (used.some(q => Math.hypot(q.x - s.p.x, q.z - s.p.z) < gap) || lands.some(l => { const d = Math.hypot(s.p.x - l.x, s.p.z - l.z); return d < 34 || (d < 85 && used.filter(q => Math.hypot(q.x - l.x, q.z - l.z) < 85).length >= 2); })) continue; const p = at(s.p.x, s.p.z, 10); if (!p) continue; let q = null; for (const o of S) { const d = Math.hypot(o.p.x - p.x, o.p.z - p.z); if (d > 2.5 && d < 14) { q = at(o.p.x, o.p.z, 6); if (q && q.distanceTo(p) > 1.5) break; q = null; } } for (let i = 0; i < 12 && !q; i++) { const a = R(6.28); q = at(p.x + Math.cos(a) * R(2, 5), p.z + Math.sin(a) * R(2, 5), 4); if (q && q.distanceTo(p) < 1) q = null; } used.push(p); f(p, q || p.clone(), c++);
    }
  }
  roll(c, r) { const g = this.g; for (let i = 0; i < 60; i++) { const a = R(6.28), d = Math.sqrt(R()) * Math.max(0, c.r - r) * .92, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, k = g.phys.cell(x, z); if (g.phys.nav[k] || i > 50) return { x, z, r }; } return { x: c.x, z: c.z, r }; }
  outside(p, m = 0) { return Math.hypot(p.x - this.cur.x, p.z - this.cur.z) > this.cur.r - m; } outsideAt(x, z) { return Math.hypot(x - this.cur.x, z - this.cur.z) > this.cur.r - 3; } outNext(p) { return Math.hypot(p.x - this.next.x, p.z - this.next.z) > this.next.r * .92; }
  expected() { const t = this.g.time - this.t0; const K = [[0, 29], [55, 28], [120, 23], [200, 18], [280, 13], [350, 9], [420, 6], [480, 4], [530, 2], [570, 1]]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return mix(K[i - 1][1], K[i][1], (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return 0; }
  update(dt) {
    const g = this.g, P = g.player, p = PH[Math.min(this.phase, PH.length - 1)]; this.t += dt; this.dps = p.d;
    if (!g.net.host) { // the host decides; here only the picture moves on between its reports
      if (this.shrinking) { const k = Math.min(1, this.t / p.s); this.left = p.s - this.t; for (const n of ['x', 'z', 'r']) this.cur[n] = mix(this.from[n], this.next[n], k); if (!this.was) { g.hud.msg('The play area is shrinking', 2.6); g.audio.tone(830, .2, .12, 'triangle'); g.audio.tone(620, .3, .12, 'triangle', .2); } } else { this.left = p.w - this.t; if (this.left <= 30 && this.left > 0 && this.warned < this.phase * 2 + 1 && this.phase < PH.length) { this.warned = this.phase * 2 + 1; if (this.phase < 5) g.hud.msg('The play area shrinks in 30 seconds', 3.2); g.audio.tone(620, .16, .10, 'triangle'); g.audio.tone(830, .22, .10, 'triangle', .18); } } this.was = this.shrinking;
    } else
    if (!this.shrinking) { this.left = p.w - this.t; if (this.left <= 30 && this.warned < this.phase * 2 + 1 && this.phase < PH.length) { this.warned = this.phase * 2 + 1; if (this.phase < 5) g.hud.msg('The play area shrinks in 30 seconds', 3.2); g.audio.tone(620, .16, .10, 'triangle'); g.audio.tone(830, .22, .10, 'triangle', .18); } if (this.left <= 0 && this.phase < PH.length) { this.shrinking = true; this.t = 0; this.from = { ...this.cur }; g.hud.msg('The play area is shrinking', 2.6); g.audio.tone(830, .2, .12, 'triangle'); g.audio.tone(620, .3, .12, 'triangle', .2); } }
    else { const k = Math.min(1, this.t / p.s); this.left = p.s - this.t; for (const n of ['x', 'z', 'r']) this.cur[n] = mix(this.from[n], this.next[n], k); if (k >= 1) { this.shrinking = false; this.t = 0; this.phase++; if (this.phase < PH.length) this.next = this.roll(this.cur, PH[this.phase].r); } }
    this.wall.visible = true; this.wall.position.set(this.cur.x, 60, this.cur.z); this.wall.scale.set(this.cur.r, 1, this.cur.r); this.mat.uniforms.t.value += dt; g.stormK = this.outside(P.p) ? 1 : 0; if (g.stormK && !P.dead && !P.chute) { this.hurtT = (this.hurtT || 0) + dt; if (this.hurtT > 1) { this.hurtT = 0; g.damage(this.dps, null, null, 'storm', 'the storm'); } }
    if (g.duo) { if (g.net.host && !this.fin && (g.live || g.net.on) && g.teams.left() <= 1) { this.fin = 1; this.over(); } if (P.dead && !g.watch && g.live && !this.gone) { const m = g.teams.mates(P).find(m => !m.dead); if (m) g.watch = m; } if (g.watch && g.watch.dead) g.watch = null; } else if (!P.dead && g.bots.list.length === 0 && g.state === 'play') g.end(true, 'Last one standing', 'The island is yours');
  }
  // one team left
  over() { const g = this.g, P = g.player, t = g.teams.L.find(t => t.m.some(m => !m.dead)); g.net.ev('win', { n: t ? t.n : 0 }); this.won(t); }
  won(t) { const g = this.g, P = g.player; if (t && t === P.team && g.live) g.end(true, 'Last team standing', 'The island is yours'); else if (g.live) g.end(false, 'Eliminated', t ? `${t.m.map(m => m.name).join(' and ')} won the match` : 'Nobody is left'); }
  died() { const g = this.g; if (g.duo) { const P = g.player, go = () => { if (!g.live || !P.dead) return; if (P.team && P.team.m.some(m => !m.dead)) { setTimeout(go, 1500); return; } const n = g.teams.left(); if (n > 0) g.end(false, 'Eliminated', n === 1 ? 'One team is still on the island' : `${n} teams are still on the island`); }; setTimeout(go, 2600); return; } const place = g.bots.list.length + 1; setTimeout(() => { if (g.state === 'play') g.end(false, 'Eliminated', place - 1 === 1 ? 'One player is still on the island' : `${place - 1} players are still on the island`); }, 2400); }
  stop() { this.wall.visible = false; this.g.stormK = 0; }
}
export class Relay {
  constructor(g) { this.g = g; }
  start() {
    const g = this.g, P = g.player; P.reset(new V(1.5, 0, 34.6), -.1); this.t = 150; this.hold = 0; this.wave = 0; this.sp = 1.4; this.total = 0; this.respT = 0; g.zoneMesh.visible = true; const w = g.kit; g.bag.reset(); Object.assign(g.bag.a, { '556': 180, '762': 150, '12g': 36, '9mm': 60 }); g.bag.band = 3; g.bag.med = 1; g.bag.frag = 3; P.vest = 1; P.helm = 1; g.weapons.setSlots([g.slot(w.p, w.p === 'm4' && w.x4 || w.p === 'ak' && w.x4), null, g.slot(w.s)]); this.team = {}; g.total = 0; for (const [x, z, r, gun] of [[4.6, 3.6, 0, 'ak'], [12, -5, 0, 'm4'], [-4, 13, 0, 'ak'], [10, 9.6, 0, 'dbl'], [16.4, -8, 0, 'ak']]) this.make(new V(x, 0, z), gun); g.hud.msg('Take the relay', 3); this.mark = new V(8, 1.6, -2.2);
  }
  make(p, gun, hunt) { const g = this.g, b = g.bots.spawn(p, { team: this.team, gun, armed: true, vest: R() < .4 ? 1 : 0, helm: R() < .35 ? 1 : 0, hpK: .8, obj: new V(8, 0, -2.2), role: gun === 'dbl' ? 'rush' : null }); b.r = null; b.arm(gun); if (hunt) { b.known = this.g.L.relay.clone(); b.knownT = g.time + 60; b.mode = 'fight'; } return b; }
  update(dt) {
    const g = this.g, P = g.player; if (g.state !== 'play') return; this.t -= dt; const on = !P.dead && Math.hypot(P.p.x - 8, P.p.z + 2.2) < 6.4, foe = g.bots.list.some(b => !b.dead && Math.hypot(b.p.x - 8, b.p.z + 2.2) < 5.6); this.on = on; this.con = on && foe;
    if (on && !foe) { const o = this.hold; this.hold += dt; if (Math.floor(this.hold / 15) !== Math.floor(o / 15) && this.hold < 45) g.hud.msg(['', '30 seconds to go', '15 seconds to go'][Math.floor(this.hold / 15)] || '', 2); if (!this.sent) { this.sent = 1; g.hud.msg('Relay is transmitting. Hold it.', 3); } } g.zoneM.uniforms.uP.value = this.hold / 45; g.zoneM.uniforms.uA.value = .9; g.zoneM.uniforms.uC.value.set(this.con ? 0xff5a35 : on ? 0xffc860 : 0xe8e2d2);
    this.sp -= dt; const want = Math.min(9, 5 + Math.floor((150 - this.t) / 20)); if (this.sp <= 0 && g.bots.list.length < want) { this.sp = R(2.2, 4.4); const S = g.L.spawns.wave.filter(p => p.distanceTo(P.p) > 24 && !g.phys.see(p.clone().setY(1.5), g.eye())); if (S.length) { const p = pick(S), k = g.phys.snap(p.x, p.z, 14); if (k >= 0) this.make(g.phys.pos(k), pick(['ak', 'ak', 'm4', 'dbl', 'm4', this.t < 80 ? 'bolt' : 'ak']), true); } }
    if (this.hold >= 45) g.end(true, 'Relay held', 'The signal is out'); else if (this.t <= 0) g.end(false, 'Out of time', `You held the relay for ${Math.floor(this.hold)} of 45 seconds`);
    if (P.dead) { this.respT += dt; if (this.respT > 3.4) { this.respT = 0; g.respawn(new V(1.5, 0, 34.6), -.1); } }
  }
  died() { this.respT = 0; }
  stop() { this.g.zoneMesh.visible = false; }
}
// Painted overview map, shared by the drop screen, minimap and full map
export function mapFrom(photo, D) { // aerial photograph, roads traced on top
  const S = photo.width, k = S / MAP.size, o = document.createElement('canvas'); o.width = o.height = S; const x = o.getContext('2d'); x.filter = 'saturate(.85) contrast(1.08)'; x.drawImage(photo, 0, 0); x.filter = 'none'; { const im = x.getImageData(0, 0, S, S), d = im.data; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const h = D.H[Math.min(MAP.n - 1, Math.round(j / k)) * MAP.n + Math.min(MAP.n - 1, Math.round(i / k))], q = (j * S + i) * 4; if (h > -2.35) continue; const l = d[q] * .3 + d[q + 1] * .59 + d[q + 2] * .11, w = Math.max(0, Math.min(1, (l - 104) / 14)) * (d[q + 2] > d[q] * .8 ? 1 : 0), t = Math.min(1, (-2.35 - h) / 4), n = ((i * 7 + j * 13) % 11) * .5; d[q] += (72 - 20 * t + n - d[q]) * w; d[q + 1] += (106 - 22 * t + n - d[q + 1]) * w; d[q + 2] += (110 - 16 * t + n - d[q + 2]) * w; } x.putImageData(im, 0, 0); } x.lineCap = x.lineJoin = 'round';
  for (const pass of [0, 1]) for (const r of ROADS) { x.beginPath(); r.s.forEach((p, i) => i ? x.lineTo((p[0] - MAP.x0) * k, (p[1] - MAP.z0) * k) : x.moveTo((p[0] - MAP.x0) * k, (p[1] - MAP.z0) * k)); x.lineWidth = (r.w * 2 + (pass ? 0 : 1.2)) * k * .72; x.strokeStyle = pass ? (r.paved ? 'rgba(206,204,196,.92)' : 'rgba(202,186,146,.75)') : 'rgba(20,20,16,.35)'; x.stroke(); } return o;
}
export { PLACES };
