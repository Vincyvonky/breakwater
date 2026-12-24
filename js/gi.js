// Loads the baked irradiance volume (tools/bake.c) into 3D textures.
import * as T from 'three';
import { U, SUN } from './render.js';
import { SKYROT } from './level.js';
import { PLACES } from './map.js';
import { buf } from './files.js';
const B = (x0, z0, x1, z1, y, h) => ({ min: [x0, y, z0], n: [x1 - x0, h, z1 - z0], step: 1 });
export const VOLS = { harbor: { ...B(-40, -50, 28, 66, 0, 13) } };
// volumes for the outlying settlements are placed once the terrain is known
export function placeVols(D) {
  const y = id => Math.floor(PLACES.find(p => p.id === id).y) - 1; Object.assign(VOLS, { vale: B(-268, -112, -168, -40, y('vale'), 13), farm: B(-290, 62, -224, 114, y('farm'), 12), camp: B(-162, -290, -114, -244, y('camp') - 1, 9), depot: B(-482, -100, -424, -40, y('depot') - 1, 9), cove: B(-410, 88, -370, 132, y('cove') - 1, 9), hill: B(-408, -286, -360, -238, y('hill') - 1, 10) }); return VOLS;
}
const loaded = {};
export async function loadGI(id) {
  const G = VOLS[id]; let d; try { d = new Uint8Array(await buf(`gi_${id}.bin`)); } catch { return false; } const [x, y, z] = G.n, N = x * y * z, h = T.DataUtils.toHalfFloat; if (d.length !== N * 8) { console.warn('GI size mismatch', id); return false; }
  const a = new Uint16Array(N * 4), b = new Uint16Array(N * 4), top = [0, 0, 0, 0, 0, 0, 0]; let nt = 0;
  for (let i = 0; i < N; i++) { const e = d[i * 8 + 3] ? Math.pow(2, d[i * 8 + 3] - 128) / 256 : 0; for (let k = 0; k < 3; k++) { a[i * 4 + k] = h(d[i * 8 + k] * e); b[i * 4 + k] = h((d[i * 8 + 4 + k] - 128) / 127); } a[i * 4 + 3] = h(Math.min(1, d[i * 8 + 7] / 255 * 2)); b[i * 4 + 3] = h(1); if ((i / x | 0) % y === y - 2 && d[i * 8 + 7] > 100) { nt++; for (let k = 0; k < 3; k++) { top[k] += d[i * 8 + k] * e; top[k + 3] += (d[i * 8 + 4 + k] - 128) / 127; } } }
  const mk = q => { const t = new T.Data3DTexture(q, x, y, z); t.format = T.RGBAFormat; t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  loaded[id] = { a: mk(a), b: mk(b), G, top: nt ? top.map(v => v / nt) : null }; if (id === 'vale' && nt) { const t = loaded[id].top; U.uGOut.value[0].set(t[0], t[1], t[2], 1); U.uGOut.value[1].set(t[3], t[4], t[5], 0); } return true;
}
let cur = null;
export function pickGI(p) {
  let b = null, bd = 1e9; for (const id in loaded) { const G = loaded[id].G, d = Math.hypot(Math.max(G.min[0] - p.x, 0, p.x - G.min[0] - G.n[0]), Math.max(G.min[2] - p.z, 0, p.z - G.min[2] - G.n[2])); if (d < bd) { bd = d; b = id; } } if (!b || b === cur) return; cur = b; const { a, b: q, G } = loaded[b]; U.uG0.value = a; U.uG1.value = q; U.uGMin.value.fromArray(G.min); U.uGInv.value.set(1 / G.n[0], 1 / G.n[1], 1 / G.n[2]); U.uGStep.value = 1; U.uEnvK.value = .42;
}
// Serialises static triangles with average albedo for the offline baker (dev only).
export function dumpScene(meshes, sky, GRID) {
  const mats = [], ids = new Map(), cv = document.createElement('canvas'); cv.width = cv.height = 4; const g = cv.getContext('2d', { willReadFrequently: true }); const lin = c => c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4);
  const id = m => { if (ids.has(m)) return ids.get(m); let c = [m.color.r, m.color.g, m.color.b]; if (m.map && m.map.image) { g.clearRect(0, 0, 4, 4); g.drawImage(m.map.image, 0, 0, 4, 4); const p = g.getImageData(0, 0, 4, 4).data; let r = [0, 0, 0], w = 0; for (let i = 0; i < 64; i += 4) if (p[i + 3] > 40) { for (let k = 0; k < 3; k++) r[k] += lin(p[i + k] / 255); w++; } c = m.name.startsWith('cont_') && m.name !== 'cont_rust' ? c.map(v => v * .85) : c.map((v, k) => v * r[k] / Math.max(1, w)); } if (m.name === 'ground') c = c.map(v => v * .55); if (m.name === 'terrain') c = [.15, .135, .075]; if (m.emissive && m.emissive.r > 0) c = [.1, .1, .1]; const i = mats.length; mats.push(c.map(v => Math.min(.8, v))); ids.set(m, i); return i; };
  const M0 = 22, bx = new T.Box3(new T.Vector3(GRID.min[0] - M0, -50, GRID.min[2] - M0), new T.Vector3(GRID.min[0] + GRID.n[0] + M0, 99, GRID.min[2] + GRID.n[2] + M0));
  let n = 0; const list = meshes.filter(m => m.isMesh && m.geometry.index && !m.isInstancedMesh && !m.userData.noBake && !(m.material.transparent && m.material.userData.glass) && (m.name !== 'terrain' || m.userData.lod === 1) && m.geometry.boundingBox && m.geometry.boundingBox.intersectsBox(bx)); for (const m of list) n += m.geometry.index.count / 3;
  const P = new Float32Array(n * 9), I = new Uint16Array(n); let o = 0; for (const m of list) { const i = id(m.material), p = m.geometry.attributes.position.array, x = m.geometry.index.array; for (let t = 0; t < x.length; t += 3) { for (let k = 0; k < 3; k++) { const v = x[t + k] * 3; P[o * 9 + k * 3] = p[v]; P[o * 9 + k * 3 + 1] = p[v + 1]; P[o * 9 + k * 3 + 2] = p[v + 2]; } I[o++] = i; } }
  const head = new Int32Array([n, mats.length]), mt = new Float32Array(mats.flat()); const S = sky.image, F = T.DataUtils.fromHalfFloat, sk = new Float32Array(S.width * S.height * 3); for (let i = 0; i < S.width * S.height; i++) for (let k = 0; k < 3; k++) sk[i * 3 + k] = sky.type === T.HalfFloatType ? F(S.data[i * 4 + k]) : S.data[i * 4 + k];
  const c = U.uSunC.value; return { geo: new Blob([head, mt, P, I]), sky: new Blob([new Int32Array([S.width, S.height]), sk]), args: [[SUN.x, SUN.y, SUN.z].join(','), [c.r, c.g, c.b].join(','), SKYROT, GRID.min.join(','), GRID.n.join(','), GRID.step].join(' ') };
}
