// Motion clips: motion-captured and hand-keyed cycles, resampled onto one skeleton and blended in step.
import { json, buf } from './files.js';
export const MV = { n: 0, clips: {}, bones: [] };
export async function loadMoves() {
  const [j, b] = await Promise.all([json('moves.json'), buf('moves.bin')]); const nb = j.bones.length, st = nb * 4 + 3; MV.n = nb; MV.st = st; MV.bones = j.bones.map(n => n.replace(/ /g, '_'));
  for (const c of j.clips) MV.clips[c.n] = { ...c, a: new Int16Array(b, c.o, c.f * st), L: c.v * c.d };
}
// Weighted pose: add clips at a phase (0..1), then read out normalised rotations.
export class Pose {
  constructor() { this.q = new Float32Array(MV.n * 4); this.p = new Float32Array(3); this.w = 0; this.wb = new Float32Array(MV.n); }
  clear() { this.q.fill(0); this.p.fill(0); this.w = 0; this.wb.fill(0); return this; }
  fade(w, mask) { const Q = this.q; for (let b = 0; b < MV.n; b++) { const k = 1 - (mask ? w * mask[b] : w); if (k === 1) continue; for (let i = b * 4; i < b * 4 + 4; i++) Q[i] *= k; } if (!mask || mask[0] > 0) { const k = 1 - w; for (let i = 0; i < 3; i++) this.p[i] *= k; this.w *= k; } }
  add(name, ph, w, mask) { // mask: per-bone weight array
    if (w < .002) return; const c = MV.clips[name], a = c.a, st = MV.st, n = MV.n, Q = this.q; let x = ph + (c.l ? c.ph : 0); x = c.l ? x - Math.floor(x) : Math.max(0, Math.min(1, x)); x *= c.f - 1; const i = Math.min(c.f - 2, x | 0), f = x - i, o0 = i * st, o1 = o0 + st;
    for (let b = 0; b < n; b++) { const k = b * 4, wm = mask ? w * mask[b] : w; if (wm < .001) continue; const g = (1 - f) / 32767, h = f / 32767; let q0 = a[o0 + k] * g + a[o1 + k] * h, q1 = a[o0 + k + 1] * g + a[o1 + k + 1] * h, q2 = a[o0 + k + 2] * g + a[o1 + k + 2] * h, q3 = a[o0 + k + 3] * g + a[o1 + k + 3] * h; const s = (Q[k] * q0 + Q[k + 1] * q1 + Q[k + 2] * q2 + Q[k + 3] * q3) < 0 ? -wm : wm; Q[k] += q0 * s; Q[k + 1] += q1 * s; Q[k + 2] += q2 * s; Q[k + 3] += q3 * s; }
    if (!mask || mask[0] > 0) { const wp = mask ? w * mask[0] : w, e = n * 4; for (let k = 0; k < 3; k++) this.p[k] += (a[o0 + e + k] * (1 - f) + a[o1 + e + k] * f) / 8000 * wp; this.w += wp; }
  }
  apply(bones, bip) { const Q = this.q; for (let b = 0; b < MV.n; b++) { const k = b * 4, l = 1 / (Math.hypot(Q[k], Q[k + 1], Q[k + 2], Q[k + 3]) || 1); bones[b].quaternion.set(Q[k] * l, Q[k + 1] * l, Q[k + 2] * l, Q[k + 3] * l); } const w = 1 / (this.w || 1); bip.position.set(this.p[0] * w, this.p[1] * w, this.p[2] * w); }
}
