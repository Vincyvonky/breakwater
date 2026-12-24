// Assembles the island: harbour, terrain, settlements, woods, grass, and the per-frame level of detail.
import * as T from 'three';
import { MAP } from './map.js';
import { buildLevel, lakes } from './level.js';
import { Builder } from './build.js';
import { buildTerrain, buildGrass, buildTrees, buildReeds, TU } from './terrain.js';
import { buildSettlements, houseMats } from './houses.js';
import { placeVols, loadGI, pickGI, VOLS } from './gi.js';
import { FIELDS } from './map.js';
import { json } from './files.js';
const V = T.Vector3;
export async function buildWorld(A, R, step = () => { }) {
  const q = R.qk; houseMats(); const Tn = await buildTerrain(R, q), D = Tn.D; step(.2); placeVols(D);
  const L = buildLevel(A); L.D = D; step(.4); const b2 = new Builder(A.props, 40, L.col); buildSettlements(b2, L, D); L.solid = (await json('solid.json')).filter(([x, z]) => Math.abs(D.height(x, z) - D.bil0(x, z)) < .15).map(([x, z, w, d, y0, y1, ry]) => b2.box(x, z, w, d, y0, y1, ry, { cover: 1 })); const isl = b2.finish(); L.tris += b2.tris; L.panes = b2.panes; step(.6);
  isl.traverse(m => { if (m.isMesh) { m.layers.disable(0); m.layers.enable(3); } });
  L.near = isl.children.filter(m => m.userData.near); L.meshes = [...L.group.children, ...isl.children]; L.island = isl; L.terrain = Tn; const trees = L.trees = await buildTrees(D, q); step(.75); L.grass = buildGrass(q); L.lakes = new T.Group(); L.lakes.add(...lakes(D, A.sky)); L.reeds = buildReeds(D, q);
  R.scene.add(L.group, isl, Tn.group, trees.group, L.grass, L.sea, L.lakes, L.reeds, L.sky); R.leafy = Object.values(trees.near).flatMap(k => k.parts.filter(p => p.leaf).map(p => p.me)); R.scene.updateMatrixWorld(true);
  R.groundAt = (x, z) => D.height(x, z);
  harborLoot(L);
  L.loadGI = () => Promise.all(Object.keys(VOLS).map(loadGI));
  let tk = 0, far = 0; const last = new V(1e9, 0, 0), ld = new V();
  L.update = (cam, force) => {
    const d = new V(0, 0, -1).applyQuaternion(cam.quaternion); TU.uEye.value.copy(cam.position); TU.uZm.value = Math.max(.14, Math.min(1, cam.fov / 60));
    if (cam.fov < 32) { // through a scope the grass belongs where the scope is looking, not round the shooter's feet
      let t = 14; for (; t < 460; t += 2 + t * .035) if (cam.position.y + d.y * t < D.height(cam.position.x + d.x * t, cam.position.z + d.z * t) + .4) break; t = Math.min(t, 420); far = far ? far + (t - far) * .3 : t; if (far > 42) { TU.uEye.value.x += d.x * far; TU.uEye.value.z += d.z * far; } } else far = 0; tk++; pickGI(cam.position); L.sky.position.set(cam.position.x, 0, cam.position.z);
    Tn.lod(cam); trees.update(cam); if (force || tk % 12 === 0) { L.reeds.update(cam); const z = Math.max(1, 60 / (cam.lodFov || cam.fov)); for (const m of L.near) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - cam.position.x, s.center.z - cam.position.z) - s.radius < m.userData.near * z; } }
  };
  L.bakeFar = () => { const c = R.cam, f = c.fov; for (const k of Tn.chunks) { k.l = -1; k.lods.forEach((m, i) => m.visible = i === 0); } trees.update(c, true); for (const m of L.near) m.visible = false; R.bakeFar(); if (!L.aer) { const sk = L.sky.visible; L.sky.visible = false; for (const m of L.near) m.visible = true; L.aer = R.aerial(MAP.x0, MAP.z0, MAP.size, 1536); L.sky.visible = sk; } L.update(c, true); };
  return L;
}
function harborLoot(L) { // floor and crate spots in the port
  for (const [x, z, k, y] of [[-20.2, 14.6, 1.5], [-24.6, -6.4, 1.5], [-12.6, -7.6, 1.2], [-16.4, 3.4, 1], [-27.4, 13.9, 1], [-30.6, -3.2, 2, 3.07], [-30.7, 6.5, 1.6, 3.07], [-13.0, 9.9, 1.2], [9.6, -1.6, 1.6], [7.4, 1, 1], [2.8, 30.7, 1.8, .18], [-24.6, 25.4, 1.6, .18], [16.4, 40, 1.3], [-10.4, 24.4, 1], [21, 36.8, 1.4], [12.4, 20.6, 1], [22.2, -10, 1], [-2, -16.4, 1], [5.5, -22.4, 1], [-28.6, -22, 1], [14, 50, 1, .02], [14.4, 60, 1.3, .02], [-4, 9.8, 1], [20, 12.6, 1], [0, -31, 1], [-9, 36.4, 1], [-18.8, 21, 1.2]]) L.loot.push({ p: new V(x, y || 0, z), k });
  for (const [x, z] of [[-21, 3], [8, -2], [6, 32], [-20, 30], [0, -24], [14, 40], [-28, -20]]) L.spots.push(new V(x, 0, z));
}
