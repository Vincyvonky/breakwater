// Items on the ground, supply crates left by the fallen, and the player's bag.
import * as T from 'three';
import { M } from './assets.js';
import { GUNS } from './guns.js';
import { mtx } from './build.js';
import { housing } from './weapons.js';
import { melt } from './guns.js';
const SND = k => GUNS[k] ? 'pk_gun' + (Math.random() * 2 | 0) : ITEM[k].ammo ? 'pk_ammo' + (Math.random() * 2 | 0) : ITEM[k].gear ? 'pk_' + ITEM[k].gear : k === 'x4' ? 'pk_scope' : k === 'can' ? 'pk_can' : k === 'pill' ? 'pk_pill' : k === 'band' ? 'pk_band' + (Math.random() * 2 | 0) : 'pk_' + k;
const V = T.Vector3, R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const CAL = { m4: '556', ak: '762', bolt: '762', dbl: '12g', p38: '9mm', rev: '9mm' };
export const ITEM = {
  '556': { n: '5.56 rounds', q: 60, ammo: 1 }, '762': { n: '7.62 rounds', q: 50, ammo: 1 }, '12g': { n: '12 gauge shells', q: 14, ammo: 1 }, '9mm': { n: 'Pistol rounds', q: 36, ammo: 1 },
  vest1: { n: 'Police vest', gear: 'vest', lv: 1 }, vest2: { n: 'Military vest', gear: 'vest', lv: 2 }, helm1: { n: 'Light helmet', gear: 'helm', lv: 1 }, helm2: { n: 'Military helmet', gear: 'helm', lv: 2 },
  x4: { n: '4x scope', q: 1 }, band: { n: 'Bandages', q: 3, use: 1 }, med: { n: 'First aid kit', q: 1, use: 1 }, can: { n: 'Energy drink', q: 1, use: 1 }, pill: { n: 'Painkillers', q: 1, use: 1 }, frag: { n: 'Frag grenade', q: 1 },
};
export const label = k => GUNS[k] ? GUNS[k].short : ITEM[k].n;
const TBL = [['ak', 9], ['m4', 8], ['bolt', 2.2], ['dbl', 7], ['p38', 7], ['rev', 4], ['556', 7], ['762', 7], ['12g', 3], ['9mm', 4], ['vest1', 7], ['vest2', 2.6], ['helm1', 7], ['helm2', 2.6], ['x4', 3.2], ['band', 8], ['med', 4], ['can', 8], ['pill', 4.5], ['frag', 5]];
const roll = k => { const w = TBL.map(([n, a]) => a * (k > 1.4 && /m4|ak|bolt|vest2|helm2|x4|med/.test(n) ? 1.9 : 1)); let t = w.reduce((a, b) => a + b) * Math.random(); for (let i = 0; i < w.length; i++) if ((t -= w[i]) <= 0) return TBL[i][0]; return 'band'; };

export class Loot {
  constructor(g) { this.g = g; this.items = []; this.crates = []; this.fly = []; this.geo = {}; this.t = 0; }
  // one of a kind: built once, then copied
  model(k) { const m = (this.mc ||= {})[k] ||= melt(this.make(k)); return m.clone(); }
  make(k) {
    const A = this.g.A; if (GUNS[k]) { const G = new T.Group(), m = this.g.guns[k].tp.clone(); if (this.g.weapons?.models?.[k]) { } m.rotation.set(0, 0, Math.PI / 2); m.position.y = .035; G.add(m); return G; }
    const G = new T.Group(), prop = (n, s = 1, f) => { const bb = new T.Box3(), L = []; for (const p in A.props[n]) if (!f || f.test(p)) for (const q of A.props[n][p]) { q.g.boundingBox || q.g.computeBoundingBox(); bb.union(q.g.boundingBox.clone().applyMatrix4(q.m)); L.push(q); } for (const q of L) { const m = new T.Mesh(q.g, M[q.mat]); m.matrixAutoUpdate = false; m.matrix.copy(mtx(0, 0, 0, 0, s).multiply(new T.Matrix4().makeTranslation(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2)).multiply(q.m)); G.add(m); } }, mesh = (g, mt, x = 0, y = 0, z = 0) => { const m = new T.Mesh(g, mt); m.position.set(x, y, z); G.add(m); return m; };
    if (ITEM[k].ammo) prop('ammo_box', .85); else if (k === 'med') prop('medical_box', .62); else if (k === 'can' || k === 'pill') G.add(drink(k)); else if (k === 'frag') { const m = this.g.nadeProto.clone(); m.position.y = .034; m.rotation.z = 1.3; G.add(m); } else if (k === 'x4') { const m = housing(); m.position.y = .036; m.rotation.z = .4; G.add(m); }
    else if (k === 'band') { for (const [x, z] of [[0, 0], [.075, .02], [.03, .07]]) { const m = mesh(this.geo.b ||= new T.CylinderGeometry(.034, .034, .06, 18), M.white, x, .034, z); m.rotation.z = Math.PI / 2; m.rotation.y = x * 9; } }
    else if (/helm/.test(k)) { const g = this.geo.h ||= (() => { const g = new T.SphereGeometry(.135, 26, 14, 0, 6.29, 0, 1.75); g.scale(1, .95, 1.15); return g; })(); mesh(g, k === 'helm2' ? M.cloth_b : M.steel_dark, 0, .03, 0); const r = mesh(this.geo.r ||= new T.TorusGeometry(.134, .008, 6, 30), M.black, 0, .012, 0); r.rotation.x = Math.PI / 2; r.scale.set(1, 1.15, 1); }
    else { const mt = k === 'vest2' ? M.cloth_a : M.black, g = this.geo.v ||= (() => { const g = new T.BoxGeometry(.34, .10, .42, 8, 2, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) * (1 - Math.pow(Math.abs(x) / .19, 4) * .5) + .012 * Math.sin(z * 20)); if (z < -.12) p.setX(i, x * (1 - (-.12 - z) * 1.6)); } g.computeVertexNormals(); return g; })(); mesh(g, mt, 0, .055, 0); for (const x of [-.09, 0, .09]) mesh(this.geo.p ||= new T.BoxGeometry(.075, .05, .13), k === 'vest2' ? M.cloth_b : M.steel_dark, x, .12, .08); }
    return G;
  }
  add(k, p, n, crate) { const it = { k, p: p.clone(), n: n ?? ITEM[k]?.q ?? 1, ry: R(6.28), crate, x: null, far: this.far }; if (GUNS[k]) it.n = 1; this.items.push(it); this.g.net.item(it); return it; }
  scatter() { for (const s of this.g.L.loot) { this.far = s.far; if (R() < .14) continue; const k = roll(s.k), y = this.g.phys.ground(s.p.x, s.p.z, s.p.y + .3); const p = new V(s.p.x, Math.abs(y - s.p.y) < .8 ? y : s.p.y, s.p.z); this.add(k, p); if (CAL[k]) { this.add(CAL[k], new V(p.x + R(-.32, .32), p.y, p.z + .34)); if (R() < .5) this.add(CAL[k], new V(p.x + R(-.35, .35), p.y, p.z - .32)); } else if (R() < .35 * s.k) this.add(roll(s.k), new V(p.x + .4, p.y, p.z + R(-.2, .2))); }  this.far = 0; }
  crate(p, name, list) { const g = this.g, y = g.phys.ground(p.x, p.z, p.y + .4), c = { p: new V(p.x, y, p.z), name, g: null, ry: R(6.28) }; this.crates.push(c); for (const [k, n, o] of list) Object.assign(this.add(k, c.p, n, c), o || {}); return c; }
  clear() { for (const i of this.items) i.m && this.g.R.scene.remove(i.m); for (const c of this.crates) c.m && this.g.R.scene.remove(c.m); for (const f of this.fly) f.m && this.g.R.scene.remove(f.m); this.fly = []; this.items = []; this.crates = []; }
  // Someone takes an item: it stays put until the hand gets there, comes up in the hand, and goes into the pack. The sound is the item's own.
  take(it, who, wait = .20) {
    const i = this.items.indexOf(it); if (i >= 0) this.items.splice(i, 1); it.gone = 1; this.g.net.took(it, who); const g = this.g, me = who === g.player, m = it.m; it.m = null; const gear = ITEM[it.k] && ITEM[it.k].gear, d = g.audio.lp ? Math.hypot(it.p.x - g.audio.lp.x, it.p.z - g.audio.lp.z) : 99; const o = { delay: wait * .8, rate: R(.94, 1.06) }; if (me) g.audio.play(SND(it.k), gear ? 1 : .9, { ...o, wet: .12 }); else if (d < 34) g.audio.at(SND(it.k), it.p, 1.1, { ...o, ref: 2.4, far: 34 });
    if (!m) { if (d > 40) return; if (it.crate) return; } const q = m || this.model(it.k); if (!m) { q.traverse(o => o.isMesh && o.layers.set(3)); q.position.copy(it.p); q.rotation.y = it.ry; g.R.scene.add(q); } this.fly.push({ m: q, k: it.k, t: 0, w: wait, who, me, p: q.position.clone(), q: q.quaternion.clone(), s: R(-1, 1) });
  }
  hand(f) { const g = this.g, P = f.who, s = P.s; if (f.me && (g.player.fpK > .5 || !s.root.visible)) { const c = g.R.cam; return new V(-.10, -.34, -.42).applyQuaternion(c.quaternion).add(c.position); } if (!s) return P.p.clone().setY(P.p.y + 1); const b = s.bones.lh, h = b.getWorldPosition(new V()), e = s.bones.lf.getWorldPosition(new V()); return h.addScaledVector(h.clone().sub(e).normalize(), .09); }
  carry(dt) {
    for (let i = this.fly.length - 1; i >= 0; i--) { const f = this.fly[i], m = f.m; f.t += dt; const t = f.t - f.w; if (t < 0) { const n = Math.max(0, 1 + t / .12); m.position.y = f.p.y + n * .006; m.rotation.z = Math.sin(f.t * 60) * .02 * n; continue; } const h = this.hand(f), big = !!GUNS[f.k], a = Math.min(1, t / .20), e = a * a * (3 - 2 * a), b = Math.max(0, Math.min(1, (t - .24) / .26)), k = b * b * (3 - 2 * b); m.position.lerpVectors(f.p, h, e); m.position.y += Math.sin(a * Math.PI) * .07; if (k > 0 && !big) { const s = f.who.s, c = s && !(f.me && this.g.player.fpK > .5) ? s.bones.spine.getWorldPosition(new V()) : h.clone().setY(h.y - .25); m.position.lerp(c, k); } m.quaternion.copy(f.q); m.rotateX(e * -.7 + k * .5); m.rotateZ(f.s * e * .5); const z = big ? 1 - Math.max(0, Math.min(1, (t - .16) / .08)) : 1 - .82 * k; m.scale.setScalar(Math.max(.001, z)); if (t > (big ? .24 : .50) || (f.who.dead && t > .1)) { this.g.R.scene.remove(m); this.fly.splice(i, 1); } }
  }
  remove(it) { it.m && this.g.R.scene.remove(it.m); it.gone = 1; const i = this.items.indexOf(it); if (i >= 0) this.items.splice(i, 1); }
  update(dt) {
    if (this.fly.length) this.carry(dt);
    for (const q of this.crates) if (q.wait > 0 && (q.wait -= dt) <= 0) { const g = this.g, r = q.rag && q.rag.p.pelvis.p, a = R(6.28); let x = q.p.x, z = q.p.z; if (r) { x = r.x; z = r.z; for (let i = 0; i < 6; i++) { const u = r.x + Math.cos(a + i) * .95, w = r.z + Math.sin(a + i) * .95; if (!g.phys.blocked(u, w, .3, r.y, .8) && Math.hypot(u - g.player.p.x, w - g.player.p.z) > .95) { x = u; z = w; break; } } } q.p.set(x, Math.max(g.phys.ground(x, z, (r ? r.y : q.p.y) + .5), g.phys.water(x, z) - .24), z); for (const i of this.items) if (i.crate === q) i.p.copy(q.p); q.rag = null; this.t = 0; g.net.settled(q); }
    this.t -= dt; if (this.t > 0) return; this.t = .25; const c = this.g.R.cam.position, S = this.g.R.scene; let made = 0; const lay = m => m.traverse(o => { if (o.isMesh) { o.layers.set(3); } });
    for (const i of this.items) { if (i.crate) continue; const d = Math.hypot(i.p.x - c.x, i.p.z - c.z), on = d < 62 && Math.abs(i.p.y - c.y) < 30; if (on && !i.m && made < 9) { made++; i.m = this.model(i.k); lay(i.m); i.m.position.copy(i.p); i.m.rotation.y = i.ry; S.add(i.m); } else if (!on && i.m && d > 72) { S.remove(i.m); i.m = null; } }
    for (const q of this.crates) { const d = q.p.distanceTo(c), on = d < 160 && !(q.wait > 0); if (on && !q.m) { const A = this.g.A.props.wooden_crate_02; q.m = new T.Group(); for (const p in A) for (const o of A[p]) { const m = new T.Mesh(o.g, M[o.mat]); m.applyMatrix4(o.m); m.layers.set(3); m.layers.enable(2); q.m.add(m); } q.m.position.copy(q.p); q.m.rotation.y = q.ry; S.add(q.m); } else if (!on && q.m) { S.remove(q.m); q.m = null; } }
  }
  near(p, r = 2.1) { return this.items.filter(i => !(i.crate && i.crate.wait > 0) && Math.abs(i.p.y - p.y) < 1.5 && Math.hypot(i.p.x - p.x, i.p.z - p.z) < r); }
  // The item the player is looking at (or standing on)
  target(p, cam) { const f = new V(0, 0, -1).applyQuaternion(cam.quaternion); let b = null, bs = 1e9; for (const i of this.near(p, 2.0)) { const d = i.p.clone().add(new V(0, .1, 0)).sub(cam.position), l = d.length(), a = 1 - d.dot(f) / l; const s = a * 6 + Math.hypot(i.p.x - p.x, i.p.z - p.z) * .35 + (i.crate ? .1 : 0); if (s < bs) { bs = s; b = i; } } return b; }
}
// A slim can and a pill bottle, turned on a lathe, with printed labels of our own
let DK = null;
export function drink(k) {
  if (!DK) {
    const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 4; return t; }, lathe = p => new T.LatheGeometry(p.map(a => new T.Vector2(...a)), 36), S = o => new T.MeshStandardMaterial(o);
    const art = tex(512, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b2f3c'); g.addColorStop(1, '#061a23'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (const o of [0, 256]) { x.save(); x.translate(o, 0); x.beginPath(); x.rect(0, 0, 256, h); x.clip(); x.fillStyle = '#ff8a1f'; x.beginPath(); x.moveTo(-20, 402); x.bezierCurveTo(60, 330, 110, 470, 190, 372); x.bezierCurveTo(214, 344, 240, 350, 276, 372); x.lineTo(276, 424); x.bezierCurveTo(230, 394, 214, 398, 188, 424); x.bezierCurveTo(110, 512, 60, 388, -20, 452); x.fill(); x.fillStyle = '#ffd25a'; x.fillRect(0, 484, 256, 5); x.fillRect(0, 26, 256, 5); x.save(); x.translate(140, 330); x.rotate(-Math.PI / 2); x.fillStyle = '#f4f1e8'; x.font = '700 104px SE'; x.textAlign = 'left'; x.fillText('RIPTIDE', 0, 0); x.fillStyle = '#ff8a1f'; x.font = '600 30px SE'; x.fillText('ENERGY  250 ML', 4, 42); x.restore(); x.restore(); } });
    const lab = tex(256, 128, (x, w, h) => { x.fillStyle = '#ece8dc'; x.fillRect(0, 0, w, h); x.fillStyle = '#a3281e'; x.fillRect(0, 0, w, 22); x.fillStyle = '#23282b'; x.font = '700 30px SE'; for (const o of [10, 138]) { x.fillText('PAIN', o, 58); x.fillText('RELIEF', o, 88); x.fillRect(o, 98, 92, 3); x.fillRect(o, 106, 70, 3); } });
    const al = S({ color: 0xc9ccce, metalness: .85, roughness: .34 }), can = new T.Group(); can.add(new T.Mesh(lathe([[.0245, .008], [.0262, .013], [.0262, .121], [.0245, .127]]), S({ map: art, metalness: .45, roughness: .36 })), new T.Mesh(lathe([[0, .004], [.019, .003], [.0225, 0], [.0245, .008]]), al), new T.Mesh(lathe([[.0245, .127], [.0225, .131], [.0232, .1335], [.0218, .134], [.0212, .1312], [0, .1308]]), al)); const tab = new T.Mesh(new T.TorusGeometry(.0052, .0013, 6, 16), al); tab.rotation.x = Math.PI / 2; tab.scale.set(1, 1.5, 1); tab.position.set(0, .1325, .003); can.add(tab);
    const pill = new T.Group(); pill.add(new T.Mesh(lathe([[0, 0], [.021, 0], [.0225, .002], [.0225, .058], [.020, .062], [.017, .064], [.017, .068]]), S({ color: 0xc25a12, roughness: .28, metalness: 0, transparent: true, opacity: .92 })), new T.Mesh(new T.CylinderGeometry(.0229, .0229, .036, 36, 1, true), S({ map: lab, roughness: .7 })), new T.Mesh(lathe([[.0195, .064], [.0202, .066], [.0202, .081], [.0188, .083], [0, .083]]), S({ color: 0xe9e7e0, roughness: .55 }))); pill.children[1].position.y = .030; DK = { can, pill };
  }
  return DK[k].clone();
}
export class Bag {
  constructor() { this.reset(); }
  reset() { this.a = { '556': 0, '762': 0, '12g': 0, '9mm': 0 }; this.x4 = 0; this.band = 0; this.med = 0; this.can = 0; this.pill = 0; this.frag = 0; }
}
// Weapon slot whose reserve reads from the bag
export function slot(id, bag, ammo) { const s = { id, d: GUNS[id], ammo: ammo ?? GUNS[id].mag, x4: false }; const c = CAL[id]; Object.defineProperty(s, 'res', { get: () => bag.a[c], set: v => { bag.a[c] = v; } }); return s; }
