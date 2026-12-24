// Porto Lume harbour: layout, ground, sea, sky, gameplay markers.  +x east (sea), +z south (pier), -z north (town).
import * as T from 'three';
import { M, tex, U, plain } from './assets.js';
import { patch, SUN, WU } from './render.js';
import { shore } from './map.js';
import { TU } from './terrain.js';
import { Builder, mtx, rnd, reseed, container, side, sandbags, makeDecals, uvOf } from './build.js';
const V = T.Vector3, PI = Math.PI, H = PI / 2;

export function buildLevel(A) {
  reseed(20261); makeDecals(); const b = new Builder(A.props), L = { col: b.col, covers: [], spawns: {}, barrels: [], lamps: [], b };
  const cube = (...a) => b.cube(...a), v = (x, y, z) => new V(x, y, z);

  // ===== Warehouse 3 =====  x[-33,-9] z[-12,18], two storeys, walkable
  {
    const T1 = 'window_tall_large_01', W1 = 'wall_window_tall_large_01', T5 = 'window_tall_large_05', W5 = 'wall_window_tall_large_05';
    const win = f => f ? [W5, T5] : [W1, T1], solid = ['wall_standard_standard_01'];
    const trim = skip => (at, k) => { if (!skip.includes(k)) { b.part('factory_facade', 'base_standard_standard_01', at(0)); } b.part('factory_facade', 'cornice01_standard_standard_01', at(5.9)); b.part('factory_facade', 'crown_standard_standard_01', at(6.02)); };
    const gate = { w: 2, p: ['wall_door_garage_door_01'] }, small = { p: ['wall_door_recessed_large_01'] };
    // outer skin
    const F = (x, z, ry, n, spec, skip) => side(b, 'factory_facade', x, z, ry, n, 2, spec, { trim: trim(skip) });
    const E = (i, f) => (i === 4 || i === 5) ? (f ? { p: win(1) } : i === 4 ? gate : null) : { p: i % 5 === 2 && !f ? solid : win(f) };
    F(-9, -12, H, 10, E, [4, 5]);                                               // east, gate z[0,6]
    F(-9, 18, 0, 8, (i, f) => (i === 3 || i === 4) ? (f ? { p: win(1) } : i === 3 ? gate : null) : { p: win(f) }, [3, 4]); // south, gate x[-24,-18]
    F(-33, -12, PI, 8, (i, f) => i === 6 && !f ? small : { p: win(f) }, [6]);       // north, door x[-15,-12]
    F(-33, 18, -H, 10, (i, f) => ({ p: i % 3 === 1 ? solid : win(f) }), []);
    // inner skin (brick, no frames)
    const t = .42, strip = s => (i, f) => { const r = s(i, f); return r && { w: r.w, p: [r.p[0]] }; }, inn = (x, z, ry, n, spec) => side(b, 'factory_facade', x, z, ry, n, 2, strip(spec));
    inn(-9 - t, 18, -H, 10, (i, f) => E(f || i < 4 || i > 5 ? 9 - i : i === 4 ? 4 : 5, f));
    inn(-33, 18 - t, PI, 8, (i, f) => (i === 3 || i === 4) ? (f ? { p: win(1) } : i === 3 ? gate : null) : { p: win(f) });
    inn(-9, -12 + t, 0, 8, (i, f) => i === 1 && !f ? small : { p: win(f) });
    inn(-33 + t, -12, H, 10, (i, f) => ({ p: i % 3 === 2 ? solid : win(f) }));
    // gate jambs and lintels
    for (const [x, z, w, d] of [[-9.21, .2, .5, .4], [-9.21, 5.8, .5, .4], [-23.8, 17.79, .4, .5], [-18.2, 17.79, .4, .5]]) cube(x, 1.4, z, w, 2.8, d, 'concw');
    cube(-9.21, 2.86, 3, .5, .3, 5.6, 'mplate'); cube(-21, 2.86, 17.79, 5.6, .3, .5, 'mplate'); cube(-9.0, 2.9, 3, .1, .16, 6, 'haz'); cube(-21, 2.9, 18.06, 6, .16, .1, 'haz');
    // wall colliders
    const w = (x0, z0, x1, z1, y0 = 0, y1 = 6.4) => b.box((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
    w(-9.42, -12, -9, .36); w(-9.42, 5.64, -9, 18); w(-9.42, 0, -9, 6, 2.74); w(-33, 17.58, -23.64, 18); w(-18.36, 17.58, -9, 18); w(-24, 17.58, -18, 18, 2.74); w(-33, -12, -14.6, -11.58); w(-12.4, -12, -9, -11.58); w(-15, -12, -12, -11.58, 2.7); w(-33, -12, -32.58, 18);
    // roof: trusses, purlins, corrugated sheets with skylight gaps
    const ridge = 8.6, eave = 6.15, cx = -21, hw = 12;
    for (let z = -10.5; z < 18; z += 4.5) {
      for (const s of [-1, 1]) { b.ibeam(v(cx + s * hw, eave, z), v(cx, ridge, z), .16, .2, 'steel_dark'); b.beam(v(cx + s * 6, eave + 1.1, z), v(cx + s * 6, eave - .55, z), .07, .07, 'steel_dark'); b.beam(v(cx + s * 6, eave - .5, z), v(cx + s * hw, eave, z), .07, .07, 'steel_dark'); b.beam(v(cx + s * 6, eave - .5, z), v(cx, ridge - .15, z), .07, .07, 'steel_dark'); }
      b.beam(v(cx - 6, eave - .5, z), v(cx + 6, eave - .5, z), .09, .09, 'steel_dark'); b.beam(v(cx, ridge, z), v(cx, eave - .5, z), .06, .06, 'steel_dark');
    }
    const ang = Math.atan2(ridge - eave, hw), sl = Math.hypot(hw, ridge - eave);
    for (const s of [-1, 1]) for (let q = 0; q < 5; q++) { const z0 = -12 + q * 6; for (const [a, l] of [[0, .43], [.63, .37]]) { rnd(); const g = new T.PlaneGeometry(sl * l, 6.05), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getY(i) * 6 / 2.2, u.getX(i) * sl * l / 2.2); g.rotateX(-H); const mid = (a + l / 2) * hw; b.add(g, 'roof', mtx(cx + s * (hw - mid), eave + .16 + Math.tan(ang) * mid, z0 + 3, 0, 1, 1, 1, 0, s * -ang)); } }
    // rooflights: wired glass in steel glazing bars, lapped under the upper sheets and over the lower ones
    { const at = (s, a, up = 0) => [cx + s * (hw - a * hw), eave + .16 + Math.tan(ang) * a * hw + up], a0 = .415, a1 = .645, l = a1 - a0, m = (a0 + a1) / 2;
      for (const s of [-1, 1]) { for (let q = 0; q < 5; q++) { const g = new T.PlaneGeometry(sl * l, 6), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getY(i) * 6, u.getX(i) * sl * l); g.rotateX(-H); const [x, y] = at(s, m, .015); b.add(g, 'rooflight', mtx(x, y, -9 + q * 6, 0, 1, 1, 1, 0, s * -ang), { noCast: 1 }); }
        for (let z = -12; z <= 18.01; z += .75) { const [x0, y0] = at(s, a0, .035), [x1, y1] = at(s, a1, .035), t = Math.abs(z % 3) < .01; b.beam(v(x0, y0, z), v(x1, y1, z), t ? .06 : .035, t ? .07 : .045, 'steel_dark'); }
        for (const k of [a0, m, a1]) { const [x, y] = at(s, k, .03); b.beam(v(x, y, -12), v(x, y, 18), k === m ? .03 : .10, k === m ? .035 : .05, 'steel_dark'); } } }
    b.beam(v(cx, ridge + .17, -12), v(cx, ridge + .17, 18), .34, .06, 'steel_dark'); // ridge cap
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) b.beam(v(cx + s * (1.2 + k * 2.4), ridge - .02 - (1.2 + k * 2.4) * Math.tan(ang), -12), v(cx + s * (1.2 + k * 2.4), ridge - .02 - (1.2 + k * 2.4) * Math.tan(ang), 18), .08, .12, 'steel_dark');
    // gables
    for (const [z, d] of [[-11.8, 1], [17.8, -1]]) { const sh = new T.Shape([new T.Vector2(-hw, 0), new T.Vector2(hw, 0), new T.Vector2(0, ridge - eave)]), g = new T.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: false }); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 3, u.getY(i) / 3); b.add(g, 'factory_facade_brick', mtx(cx, eave + .1, z - .15)); }
    // mezzanine along the west wall with stair
    cube(-30.7, 3, 3, 3.6, .14, 21, 'tread', { t: 1 }); b.box(-30.7, 3, 3.6, 21, 2.86, 3.07, 0, { surf: 'metal', walk: 1 }); for (let z = -7; z <= 13; z += 5) { b.ibeam(v(-29.05, 0, z), v(-29.05, 2.9, z), .16, .16, 'steel_dark'); b.box(-29.05, z, .2, .2, 0, 2.9); b.ibeam(v(-32.5, 2.84, z), v(-28.95, 2.84, z), .12, .2, 'steel_dark'); }
    b.beam(v(-28.95, 2.88, -7.5), v(-28.95, 2.88, 13.5), .1, .24, 'haz'); const rail = (p, q) => { for (const h of [.55, 1.05]) b.beam(p.clone().setY(p.y + h), q.clone().setY(q.y + h), .045, .045, 'haz', { round: 8 }); const n = Math.round(p.distanceTo(q) / 1.6); for (let i = 0; i <= n; i++) { const c = p.clone().lerp(q, i / n); b.beam(c, c.clone().setY(c.y + 1.06), .045, .045, 'haz', { round: 8 }); } };
    rail(v(-28.95, 3.05, -7.5), v(-28.95, 3.05, 10.6)); rail(v(-32.4, 3.05, -7.5), v(-28.95, 3.05, -7.5)); b.box(-28.95, 1.5, .08, 18, 3.05, 4.1, 0, { rail: 1 });
    { const n = 14; for (let i = 0; i < n; i++) { const y = 3.07 * (i + 1) / n, x = -23.4 - (i + .5) * .4; cube(x, y - .03, 12.4, .42, .05, 1.3, 'tread', { t: 1 }); } for (const z of [11.75, 13.05]) { b.beam(v(-23.2, .1, z), v(-29, 3.0, z), .06, .26, 'steel_dark'); rail(v(-23.4, .1, z), v(-28.9, 3.05, z)); } b.col.push({ ramp: 1, x: -26.1, z: 12.4, hx: 2.9, hz: .65, y0: 0, y1: 3.07, c: 1, s: 0, r: 3, dir: -1 }); b.box(-27.6, 12.4, 2.6, 1.2, 0, 1.5, 0, { under: 1 }); }
    // overhead crane + rails
    b.beam(v(-28.3, 5.25, -11.5), v(-28.3, 5.25, 17.5), .2, .28, 'steel_dark'); b.beam(v(-13.7, 5.25, -11.5), v(-13.7, 5.25, 17.5), .2, .28, 'steel_dark'); for (let z = -10.5; z < 18; z += 4.5) { b.beam(v(-28.3, 5.3, z), v(-28.3, 6.5, z), .1, .1, 'steel_dark'); b.beam(v(-13.7, 5.3, z), v(-13.7, 6.5, z), .1, .1, 'steel_dark'); }
    { // bridge crane on its rails, below the roof
      const z = -3.6, x = -21.5; for (const d of [-.55, .55]) { b.ibeam(v(-28.35, 5.98, z + d), v(-13.65, 5.98, z + d), .26, .5, 'yellow'); b.beam(v(-28.2, 6.26, z + d), v(-13.8, 6.26, z + d), .05, .06, 'steel'); }
      for (const e of [-28.3, -13.7]) { b.beam(v(e, 5.68, z - 1.1), v(e, 5.68, z + 1.1), .24, .22, 'steel_dark'); for (const d of [-.8, .8]) b.beam(v(e - .05, 5.52, z + d), v(e + .05, 5.52, z + d), .26, .26, 'steel', { round: 16 }); }
      cube(x, 6.36, z, 1.3, .09, 1.5, 'steel_dark'); for (const d of [-.62, .62]) for (const e of [-.5, .5]) b.beam(v(x + e, 6.34, z + d - .03), v(x + e, 6.34, z + d + .03), .16, .16, 'steel', { round: 14 }); b.beam(v(x - .42, 6.62, z), v(x + .3, 6.62, z), .36, .36, 'steel', { round: 18 }); for (const e of [-.45, .33]) cube(x + e, 6.56, z, .05, .44, .46, 'yellow'); cube(x + .56, 6.58, z, .38, .3, .32, 'paint'); cube(-14.9, 6.5, z, .5, .55, .8, 'paint');
      for (const e of [-.1, .1]) for (const d of [-.05, .05]) b.beam(v(x + e, 6.5, z + d), v(x + e, 4.3, z + d), .014, .014, 'steel_dark', { round: 6 }); cube(x, 4.16, z, .34, .34, .2, 'haz'); b.beam(v(x, 4.0, z), v(x, 3.82, z), .05, .05, 'steel', { round: 10 }); b.add(new T.TorusGeometry(.12, .032, 10, 20, 4.4), 'steel', mtx(x, 3.7, z, 0, 1, 1, 1, 0, 2.2)); }
    for (const [x, z] of [[-25, -8], [-17, -8], [-25, 1], [-17, 1], [-25, 10], [-17, 10]]) b.put('hanging_industrial_lamp', x, 4.3, z, 0, {});
    // stock
    const crate = (x, z, r, y = 0, s = 1.45) => { b.put('wooden_military_crate', x, y, z, r, { s, col: y ? 0 : { surf: 'wood', cover: 1 } }); };
    for (const [x, z, r] of [[-25.5, -5.5, 0], [-25.5, -4.4, .06], [-24.1, -5.0, H + .1], [-14.2, 9, H], [-14.3, 11, H + .06], [-20.2, 13, .1]]) crate(x, z, r); crate(-25.5, -5, .05, .66); crate(-14.25, 10, H, .66); crate(-25.5, -5.0, .3, 1.32, 1.2);
    for (const [x, z, r] of [[-19.4, -8.6, 0], [-19.4, 8.0, 0], [-24.6, 5.2, H]]) shelf(x, z, r);
    function shelf(x, z, r) { const c = Math.cos(r), s = Math.sin(r), P = (lx, ly, lz) => v(x + c * lx + s * lz, ly, z - s * lx + c * lz); for (const lx of [-2.6, 0, 2.6]) for (const lz of [-.5, .5]) b.beam(P(lx, 0, lz), P(lx, 3.3, lz), .09, .07, 'navy'); for (const ly of [.16, 1.35, 2.5]) { for (const lz of [-.5, .5]) b.beam(P(-2.65, ly, lz), P(2.65, ly, lz), .05, .11, 'yellow'); cube(x, ly + .07, z, 5.2, .03, 1.05, 'plank', { ry: r }); }
      for (const ly of [.24, 1.43, 2.58]) for (let i = 0; i < 4; i++) { if (rnd() < .2) continue; const p = P(-1.95 + i * 1.3 + rnd(-.1, .1), ly, rnd(-.08, .08)), k = rnd(); k < .35 ? b.put('cardboard_box_01', p.x, p.y, p.z, r + rnd(-.2, .2), { s: 1.6 }) : k < .6 ? b.put('wooden_crate_02', p.x, p.y, p.z, r + H + rnd(-.1, .1), { s: .9 }) : k < .8 ? b.put('plastic_crate_02', p.x, p.y, p.z, r + rnd(-.2, .2), { s: 1.4 }) : b.put('old_military_crate', p.x, p.y, p.z, r, { parts: /_a$|\ba$/, s: 1.1 }); }
      b.box(x, z, 5.4, 1.1, 0, 3.3, r, { surf: 'metal', cover: 1 }); }
    b.put('covered_car', -28.6, 0, 15.6, H + .06, { col: { surf: 'soft', cover: 1 } }); b.put('old_military_compressor', -13.2, 0, -7.4, 2.4, { col: { cover: 1 }, s: 1.1 }); b.put('industrial_storage_cart', -17.2, 0, 3.6, .5, { col: { cover: 1 } }); b.put('metal_tool_chest', -11, 0, -9.7, 0, { s: 1.3, col: 1 }); b.put('metal_office_desk', -31.2, 3.07, -5.2, H, { col: { cover: 1 } }); b.put('plastic_monobloc_chair_01', -30.2, 3.07, -5.0, -1.2); b.put('steel_frame_shelves_01', -31.7, 3.07, -1.6, H, { s: .105, sy: .1 });
    b.put('portable_generator', -28.9, 0, -9.2, H, { s: 1.75, col: { cover: 1 } }); L.generator = v(-28.9, .6, -9.2); b.put('utility_box_02', -31.6, 0, -8.2, H, { s: 1.5, col: 1 }); b.put('metal_jerrycan_green', -28.1, 0, -10.5, .7); b.put('metal_jerrycan_green', -27.7, 0, -10.3, 2.1);
    for (const [x, z] of [[-11.2, 14.6], [-10.7, 13.7], [-11.6, 13.5]]) b.put('barrel_03', x, 0, z, rnd(0, 6), { col: { cover: 1 } }); b.put('hand_truck', -12.3, 0, 12.8, 2.2);
    for (let i = 0; i < 5; i++) b.put('cement_bag', -16.5 + (i % 2) * .5, .0 + Math.floor(i / 2) * .17, -10.2, .1 * i, {});
    cube(-8.86, 3.36, 3, .06, .78, 5.6, 'navy'); b.plane(-8.82, 3.36, 3, 4.6, .65, 'decal', H, uvOf('whse'));
  }

  // ===== Town =====
  const flat = (x0, z0, nx, nz, floors, seed = 1, o = {}) => {
    const x1 = x0 + nx * 3, z1 = z0 + nz * 3, k = 'urban_apartments_facade'; const fl = f => Math.min(3, Math.max(1, f));
    const spec = (S) => (i, f) => { const r = (i * 7 + S * 5 + seed * 3) % 9; if (f === 0) return { p: r === 2 ? ['wall_door_centered_small_01', 'door_centered_small_01', 'dado_door_centered_small_01'] : r === 6 ? ['wall_door_centered_large_01', 'door_centered_large_01', 'dado_door_centered_large_01'] : r % 3 === 1 ? ['wall_standard_standard_01'] : ['wall_window_centered_small_01', 'window_centered_small_01'] }; const q = ['centered_large', 'centered_double', 'centered_small'][(i + seed) % 3], n = '_0' + fl(f); return { p: ['wall_window_' + q + n, 'window_' + q + n] }; };
    const trim = (at) => { b.part(k, 'base_standard_01', at(0)); for (let f = 1; f < floors; f++) b.part(k, 'cornice_standard_standard_01', at(f * 3 - .1)); b.part(k, 'crown_standard_standard_01', at(floors * 3 - .05)); };
    if (o.s !== 0) side(b, k, x1, z1, 0, nx, floors, spec(1), { trim }); if (o.e !== 0) side(b, k, x1, z0, H, nz, floors, spec(2), { trim }); if (o.n !== 0) side(b, k, x0, z0, PI, nx, floors, spec(3), { trim }); if (o.w !== 0) side(b, k, x0, z1, -H, nz, floors, spec(4), { trim });
    cube((x0 + x1) / 2, floors * 3 + .1, (z0 + z1) / 2, nx * 3, .2, nz * 3, 'dirtyc', { t: 4 }); b.box((x0 + x1) / 2, (z0 + z1) / 2, nx * 3, nz * 3, 0, floors * 3 + .7);
    for (let i = 0; i < nx; i++) if (rnd() < .5) b.put('exterior_aircon_unit', x0 + 1.5 + i * 3 + rnd(-.6, .6), floors * 3 + .2, z0 + nz * 1.5, 0, {});
  };
  flat(-36, -35, 5, 3, 4, 1, { n: 1 }); flat(-21, -35, 6, 3, 3, 2, { w: 0 }); flat(3, -35, 5, 3, 4, 3); flat(21, -35, 2, 3, 3, 4);
  flat(-24, -53, 7, 3, 4, 5, { n: 1 }); flat(9, -53, 5, 3, 3, 6, { n: 1 });
  // harbour office between yard and plaza
  { const k = 'factory_facade', spec = S => (i, f) => { const r = (i + S) % 4; return f === 0 ? { p: r === 1 ? ['wall_door_centered_small_01', 'door_centered_small_01'] : ['wall_window_centered_large_01', 'window_centered_large_01'] } : { p: ['wall_window_centered_double_01', 'window_centered_double_01'] }; }; const trim = at => { b.part(k, 'base_standard_standard_01', at(0)); b.part(k, 'cornice02_standard_standard_01', at(2.92)); b.part(k, 'crown_standard_standard_01', at(5.98)); };
    side(b, k, 18, 18, 0, 3, 2, spec(1), { trim }); side(b, k, 18, 12, H, 2, 2, spec(0), { trim }); side(b, k, 9, 12, PI, 3, 2, spec(2), { trim }); side(b, k, 9, 18, -H, 2, 2, spec(3), { trim }); cube(13.5, 6.1, 15, 9, .2, 6, 'dirtyc'); cube(13.5, 1.5, 15, 8.4, 2.9, 5.4, 'black', { noCast: 1 }); cube(13.5, 4.5, 15, 8.4, 2.8, 5.4, 'black', { noCast: 1 }); b.box(13.5, 15, 9, 6, 0, 6.5);
    b.put('exterior_aircon_unit', 15.5, 6.2, 15, 0); b.beam(v(11, 6.2, 14), v(11, 10.5, 14), .06, .06, 'steel', { round: 8 }); for (let i = 0; i < 4; i++) b.beam(v(10.5 + i * .06, 9 + i * .4, 14), v(11.5 - i * .06, 9 + i * .4, 14), .025, .025, 'steel', { round: 6 }); b.plane(13.5, 3.42, 18.08, 5.2, .69, 'decal', 0, uvOf('lume')); b.put('industrial_wall_lamp', 11, 2.55, 18.09, 0); b.put('security_camera_01', 17.6, 3.3, 18.3, .6); b.put('utility_box_01', 18.35, 0, 13.4, H, { s: 1.2, col: 1 }); }

  // ===== Container yard ===== z[18,44]
  const C = (...a) => container(b, ...a);
  C(-1.2, 38.4, 0, 40, 'cont_blue', 0, { label: 'nord' }); C(-1.6, 38.4, .012, 40, 'cont_rust', 2.6, { label: 'mari' });
  C(9.2, 36.6, H + .04, 20, 'cont_teal', 0, { label: 'tess' }); C(18.8, 34.6, H, 40, 'cont_orange', 0, { label: 'ostl' }); C(18.8, 34.0, H - .01, 40, 'cont_grey', 2.6, { label: 'nord' });
  C(-5.8, 27.4, H, 40, 'cont_green', 0, { label: 'tess' }); C(-5.8, 28.2, H, 40, 'cont_white', 2.6, { label: 'mari' }); C(2.6, 30.6, 0, 20, 'cont_rust', 0, { open: 2, label: 'ostl' }); C(4.2, 22.8, H - .06, 20, 'cont_blue', 0, { label: 'mari' });
  C(12.0, 27.2, .03, 20, 'cont_white', 0, { label: 'nord' }); C(12.2, 27.2, -.03, 20, 'cont_orange', 2.6, { label: 'tess' }); C(23.6, 23.6, H, 20, 'cont_teal', 0, { label: 'ostl' });
  C(-14, 31, H, 40, 'cont_rust', 0, { label: 'nord' }); C(-14, 38.8, 0, 20, 'cont_grey', 0, { label: 'tess' }); C(-24.6, 25.2, .5, 20, 'cont_orange', 0, { open: 1, label: 'nord' }); C(-28.4, 36.5, H, 40, 'cont_blue', 0, { label: 'ostl' }); C(-28.4, 36.9, H, 40, 'cont_teal', 2.6, { label: 'nord' }); C(-31.2, 36.7, H, 40, 'cont_grey', 0, { label: 'mari' });
  // plaza side
  C(-4.6, -9.6, .0, 20, 'cont_green', 0, { label: 'mari' }); C(19.6, 1.6, H + .05, 20, 'cont_rust', 0, { label: 'tess' }); C(-17.5, -20.2, .04, 20, 'cont_blue', 0, { label: 'nord' });

  // gantry crane straddling the yard
  { const m = 'yellow', X0 = 7.2, X1 = 24.6, Z0 = 26.6, Z1 = 36.4, top = 15.5; for (const x of [X0, X1]) { for (const z of [Z0, Z1]) { b.beam(v(x, 1.2, z), v(x, top, z + (z === Z0 ? 1.4 : -1.4)), .62, .62, m); cube(x, .55, z, .9, .9, 2.4, m); for (const q of [-.7, .7]) b.cyl(x, .34, z + q, .34, .34, .3, 'steel_dark', { rz: H, n: 20 }); b.box(x, z, .95, 2.5, 0, 3.4, 0, { surf: 'metal', cover: 1 }); b.box(x, z + (z === Z0 ? .6 : -.6), .7, 1.2, 3, top); } b.beam(v(x, 6.4, Z0 + .5), v(x, 6.4, Z1 - .5), .42, .5, m); b.beam(v(x, 1.4, Z0), v(x, 6.4, Z1 - .5), .16, .16, m); b.beam(v(x, top, Z0 + .6), v(x, top, Z1 - .6), .6, .8, m); }
    for (const z of [Z0 + 2.4, Z1 - 2.4]) b.beam(v(X0 - 4, top + .6, z), v(X1 + 15, top + .6, z), .55, 1.2, m); for (let x = X0 - 4; x < X1 + 15; x += 2.6) b.beam(v(x, top + 1.1, Z0 + 2.4), v(x, top + 1.1, Z1 - 2.4), .16, .16, m); cube(16.5, top + 1.7, 31.5, 3.2, 1.2, 4.6, 'steel'); cube(13.4, top - .9, 31.5, 1.9, 1.9, 1.9, 'white'); cube(13.4, top - .8, 32.47, 1.6, 1.1, .04, 'black'); for (const [dx, dz] of [[-.7, -.7], [.7, .7], [-.7, .7], [.7, -.7]]) b.beam(v(17.6 + dx, top + .4, 31.5 + dz), v(17.6 + dx * .6, 9.4, 31.5 + dz * .6), .03, .03, 'steel_dark', { round: 5, noBake: 1 }); cube(17.6, 9.2, 31.5, 1.0, .5, 2.4, 'yellow'); b.beam(v(X1, top + .6, 31.5), v(X1, top + 6, 31.5), .3, .3, m); b.cable(v(X1, top + 6, 31.5), v(X1 + 14, top + 1.2, 31.5), 0, .03, 2); b.cable(v(X1, top + 6, 31.5), v(X0 - 3, top + 1.2, 31.5), 0, .03, 2); for (let y = 1.4; y < top; y += .35) b.beam(v(X0 - .55, y, Z1 - 1), v(X0 - .55, y, Z1 - .4), .03, .03, 'steel_dark', { round: 5 }); }

  // ===== cover and dressing =====
  const bar1 = (x, z, r) => b.put('concrete_road_barrier', x, 0, z, r, { s: 1.22, col: { cover: 1 } }), bar2 = (x, z, r) => b.put('concrete_road_barrier_02', x, 0, z, r, { s: 1.12, col: { cover: 1 } });
  for (const [x, z, r] of [[14.4, 41.6, .1], [5.4, 26.5, .2], [15.8, 22.4, H + .1], [-.4, 20.6, 0], [1.6, 20.7, .05], [8.0, 20.5, -.1], [21.6, 29.6, .3], [1.8, 34.2, H - .3]]) bar1(x, z, r);
  for (const [x, z, r] of [[2.2, 8.6, .1], [4.0, 8.7, -.05], [14.4, 7.9, .3], [16.2, 7.3, .35], [-4.2, 4.6, H], [-4.3, 2.8, H + .08], [21.8, -8.4, .1], [23.4, -8.5, 0], [12.2, -11.6, -.1], [14.0, -11.9, 0], [-5.8, 13.2, .4], [3.6, -16.4, .2], [-8.6, -17.6, H], [9.8, -20.6, 0], [11.6, -20.7, .1], [-26.4, -17.5, .5], [0, -28.6, .1], [-1.9, -28.5, -.1]]) bar2(x, z, r);
  sandbags(b, 8, 1.6, 0, 4.4, 6); sandbags(b, 4.4, -2.2, H, 3.4, 5); sandbags(b, 11.6, -4.0, H, 3.4, 6); sandbags(b, 6.6, -6.3, .1, 2.8, 5); sandbags(b, 16.4, 41.2, .2, 2.8, 4); sandbags(b, -13.4, -14.3, 0, 3.2, 5); sandbags(b, 20.2, 19.2, 0, 3, 5); sandbags(b, -21, 21.6, .15, 3, 5);
  const crate = (x, z, r, y = 0, s = 1.45) => b.put('wooden_military_crate', x, y, z, r, { s, col: y ? 0 : { surf: 'wood', cover: 1 } }), mil = (x, z, r, y = 0) => b.put('old_military_crate', x, y, z, r, { parts: /(_a|^a)$/, s: 1.35 });
  for (const [x, z, r] of [[21.8, 38.4, .2], [22.0, 39.5, .1], [6.0, 33.4, 1.2], [-9.4, 22.4, .1], [-9.3, 23.5, .02], [16.6, -1.8, 1.5], [-6.6, 8.3, .3], [22.4, -13.4, .4], [-20.6, -15.2, 0], [-2.2, -21.8, H]]) crate(x, z, r); crate(21.9, 38.9, .15, .66); crate(-9.35, 22.9, .05, .66); crate(-6.7, 8.2, .5, .66, 1.2);
  for (const [x, z, r] of [[10.2, -.4, .2], [10.4, -1.1, .4], [5.4, -4.6, 1.2]]) mil(x, z, r); mil(10.3, -.75, .3, .4);
  const cars = [[-1.2, 15.6, .5], [23.4, -17.0, .12], [-29.6, -17.4, H - .1], [13.4, -24.0, H + .05], [-17.6, 24.6, -.3]]; for (const [x, z, r] of cars) b.put('covered_car', x, 0, z, r, { col: { surf: 'soft', cover: 1 } });
  const bl = (x, z, n = 'barrel_03') => b.put(n, x, 0, z, rnd(0, 6), { col: { cover: 1, surf: 'metal' } }); for (const [x, z] of [[-7.6, 34.6], [-7.0, 35.2], [-7.9, 35.4], [22.9, 33.4], [23.4, 12.8], [23.6, 13.6], [2.4, 12.2], [-8.1, -14.8], [-7.4, -15.2]]) bl(x, z); for (const [x, z] of [[3.4, 11.6], [24.2, 12.9], [-23.2, 20.4]]) bl(x, z, 'Barrel_02');
  L.barrels = [[7.0, 23.6], [0.8, 27.6], [16.4, 19.9], [-6.9, 11.2], [18.2, -11.0], [-15.6, 13.6], [-10.6, -4.2], [21.6, 5.6], [5.4, -13.6]].map(([x, z]) => v(x, 0, z));
  b.put('trashbag', -8.3, 0, 7.2, 1); b.put('trashbag', -8.5, 0, 7.9, 2.4); b.put('metal_trash_can', -8.4, 0, 9.2, H, { parts: /^(main|lid|handle)/ }); b.put('metal_trash_can', 3.0, 0, -25.4, 0, { parts: /^rust/ }); b.put('trashbag', 4.0, 0, -25.5, 1.8); b.put('cardboard_box_01', 5.0, 0, -25.4, .4, { s: 1.3 });
  for (const [x, z, r, y] of [[25.3, 20, 0, 0], [25.3, 6, 0, 0], [22.6, 41.5, .4, 0], [23.1, 42, 1, 0], [22.8, 41.7, 2, .17]]) b.put('old_tyre', x, y, z, r, { rx: H, mid: 1, s: 1.1 }, 0);
  for (const [x, z] of [[24.4, 8], [24.4, -6], [-10.2, -16.2], [2.2, -24.8], [20.2, -24.8], [8.6, 19.0]]) { b.put('street_lamp_01', x, 0, z, 0, { s: 1.25 }); b.box(x, z, .25, .25, 0, 4.6); }
  b.put('propane_tank', -11.4, 0, 21.4, 0); b.put('propane_tank', -11.0, 0, 21.7, 1); b.put('ladder_sectioned_01', -8.86, 1.1, 14.6, H, { mid: 1, s: 1.05, rx: -.16 }); b.put('industrial_storage_cart', 0.6, 0, 24.6, .8, { col: { cover: 1 } }); b.put('plastic_monobloc_chair_01', 16.9, 0, 40.2, 2.2); b.put('plastic_crate_02', 17.6, 0, 40.5, .4); b.put('ammo_box', 16.2, .75, 41.2, .3);
  // fences
  const fence = (x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.round(d / 2), ry = Math.atan2(-(z1 - z0), x1 - x0), s = d / (n * 2); for (let i = 0; i < n; i++) { const t = (i + 1) / n, m = mtx(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, ry, s, 1, 1); b.part('chainlink_fence', 'double', m, { noBake: 1 }); b.part('chainlink_fence', 'post', mtx(x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n, ry), {}); } b.box((x0 + x1) / 2, (z0 + z1) / 2, d, .1, 0, 2.5, ry, { thin: 1, surf: 'metal' }); };
  fence(-36, 18, -33, 18); fence(-36, 44, -36, 18); fence(-36, 44, -9, 44); fence(-9, 44, -9, 42); fence(-9, 40.8, -9, 37); fence(3.4, 18.2, 9, 18.2); fence(-36, -14, -33, -12);
  // power poles and cables
  const poles = [[-9.6, 20.6], [-10, -15.4], [1.8, -15.6], [19.6, -14.4]]; for (const [x, z] of poles) { b.put('electricity_poles', x, 0, z, 0, { parts: /^preset_01/ }); b.box(x, z, .3, .3, 0, 7); } for (const k of [-.5, 0, .5]) { b.cable(v(-10 + k, 6.6, -15.4), v(1.8 + k, 6.6, -15.6), .5); b.cable(v(1.8 + k, 6.6, -15.6), v(19.6 + k, 6.6, -14.4), .7); b.cable(v(-9.6 + k, 6.6, 20.6), v(11 + k, 6.6, 14.5), .8); b.cable(v(19.6 + k, 6.6, -14.4), v(22 + k, 8.6, -26), .4); }
  for (let i = 0; i < 3; i++) b.put('fire_escape', 3.0 - .02, 3.0 + i * 3, -31, -H, { parts: /platform_middle|railing_middle|stairs/, s: .92 }, 0);
  // pipes on the warehouse wall
  for (let y = 0; y < 3; y++) { b.put('industrial_pipes_01', -8.72, .1 + y * 1.95, -3.2, H, { parts: /pipe02/ }); b.put('industrial_pipes_01', -8.72, .1 + y * 1.95, -3.7, H, { parts: /pipe02/ }); }

  // ===== relay =====
  { const R = L.relay = v(8, 0, -2.2); const m = 'steel', r = .42, h = 13; for (let k = 0; k < 3; k++) { const a = k * 2.094, a2 = a + 2.094; const p = (q, y) => v(R.x + Math.cos(q) * r * (1 - y / h * .45), y, R.z + Math.sin(q) * r * (1 - y / h * .45)); b.beam(p(a, 0), p(a, h), .055, .055, m, { round: 7 }); for (let y = 0; y < h - .7; y += .72) { b.beam(p(a, y), p(a2, y + .72), .022, .022, m, { round: 5 }); b.beam(p(a, y), p(a2, y), .022, .022, m, { round: 5 }); } b.cable(v(R.x, 10.4, R.z), v(R.x + Math.cos(a + .4) * 5.4, .1, R.z + Math.sin(a + .4) * 5.4), .06, .009, 4); }
    b.box(R.x, R.z, .9, .9, 0, 3); cube(R.x, .09, R.z, 1.7, .18, 1.7, 'concw', { col: 1 }); for (const [y, a] of [[11.6, .5], [9.9, 2.4], [10.8, 4.2]]) { const g = new T.SphereGeometry(.52, 20, 8, 0, 6.29, 0, .85); b.add(g, 'white', mtx(R.x + Math.cos(a) * .3, y, R.z + Math.sin(a) * .3, -a - H, 1, .8, 1, -H)); } b.beam(v(R.x, h, R.z), v(R.x, h + 2.4, R.z), .03, .03, 'steel', { round: 6 }); b.cyl(R.x, h + .12, R.z, .06, .06, .14, 'emis_red', { noBake: 1 });
    b.put('metal_office_desk', 9.5, 0, -3.1, -.25, { col: { cover: 1 }, parts: /./ }); b.put('vintage_radio_transceiver', 9.2, .79, -3.1, -.25 + PI, { s: 1.15 }); b.put('classic_laptop', 10.0, .79, -3.2, -.1 + PI, { parts: /./, s: .8 }); L.radio = v(9.3, .95, -3.1);
    b.put('portable_generator', 6.4, 0, -.4, .5, { s: 1.3, col: { cover: 1 } }); for (const [x, z, a] of [[5.2, .4, .8], [11.4, -.2, -.9], [10.8, -6.4, -2.4]]) { b.put('flood_lights', x, 0, z, a, { parts: /standing_double_b_(?!cable)/ }); b.box(x, z, .3, .3, 0, 1.7, 0, { thin: 1 }); L.lamps.push(v(x, 1.65, z)); } for (let i = 0; i < 4; i++) b.put('ammo_box', 10.6 + i * .13, 0, -2.2, .02 * i); }

  // ===== quay, pier, sea wall =====
  for (let z = -46; z < 44; z += 6) cube(26.2, -.55, z + 3, .8, 1.5, 5.98, 'concw', { ov: z }); for (let x = -36; x < 26; x += 6) if (x !== 12 || 1) cube(x + 3, -.55, 44.2, 5.98, 1.5, .8, 'concw', { ou: x }); cube(26.25, -3, -1, .6, 5, 92, 'concw', { t: 3 }); cube(-5, -3, 44.3, 62, 5, .6, 'concw', { t: 3 });
  b.box(26.3, -1, 1, 92, -2, .22, 0, { walk: 1 }); b.box(-13.2, 44.3, 47, 1, -2, .22, 0, { walk: 1 }); b.box(21.8, 44.3, 9.4, 1, -2, .22, 0, { walk: 1 });
  const bol = (x, z) => { b.cyl(x, .28, z, .15, .2, .56, 'iron', { n: 18 }); b.cyl(x, .58, z, .24, .21, .14, 'iron', { n: 18 }); b.box(x, z, .4, .4, 0, .66, 0, { surf: 'metal' }); }; for (let z = -20; z < 42; z += 9) bol(25.4, z); for (const x of [-22, -4, 8.6, 19.6]) bol(x, 43.4);
  for (let z = -18; z < 40; z += 6) b.put('old_tyre', 26.72, -1.0, z, H, { mid: 1, s: 1.5 }); b.put('lifebuoy', 25.6, .95, 17, H, { mid: 1 }); b.beam(v(25.6, 0, 17), v(25.6, 1.3, 17), .08, .08, 'white'); b.put('ladder_sectioned_01', 26.7, -1.4, 26, H, { mid: 1 });
  for (let i = 0; i < 7; i++) for (const s of [0, 1]) b.put('wooden_pier', 12.9 + s * 2.28, -3.28 - (i % 3 ? .0 : .0), 45.8 + i * 2.92, 0, { parts: [/^section_02$/, /^section_03$/, /^section_02$/][(i + s) % 3], raw: 0, mat: 0 });
  b.box(14, 55, 4.5, 23, -1, .02, 0, { walk: 1, surf: 'wood', floor: 1 }); b.box(11.6, 55, .3, 22, 0, 1.1, 0, { inv: 1 }); b.box(16.5, 55, .3, 22, 0, 1.1, 0, { inv: 1 }); b.box(14, 66.6, 6, .3, 0, 3, 0, { inv: 1 }); L.pier = true;
  { // assault boat
    const bx = 18.6, bz = 60, g = new T.CapsuleGeometry(.34, 4.6, 6, 14); g.rotateX(H); for (const s of [-1, 1]) b.add(g, 'rubber', mtx(bx + s * .82, -1.22, bz)); const g2 = new T.TorusGeometry(.82, .34, 8, 14, PI); g2.rotateX(-H); b.add(g2, 'rubber', mtx(bx, -1.22, bz - 2.3, 0)); cube(bx, -1.36, bz, 1.4, .12, 4.8, 'steel_dark'); cube(bx, -.85, bz + .7, .7, .9, .6, 'steel_dark'); cube(bx, -.7, bz + 2.6, .5, .8, .5, 'black'); L.boat = v(16, 0, 60); }
  b.plane(12.1, 1.75, 45.6, 1.6, .39, 'decal', 0, uvOf('pier'));

  // rocks along the southern shore and the breakwater with its lighthouse
  const rocks = (x, z, s, y = -1.9) => b.put(rnd() < .6 ? 'boulder_01' : 'rock_moss_set_02', x, y, z, rnd(0, 6), { s: s * rnd(.8, 1.3), far: 1, parts: /./, noBake: 1 });
  for (let i = 0; i < 26; i++) { const t = i / 25; b.put('boulder_01', 56 + t * 34 + rnd(-2, 2), -2.1, -44 + t * 13 + rnd(-2.4, 2.4), rnd(0, 6), { s: rnd(1.8, 3.2), far: 1, noBake: 1, noCast: 1 }); } for (let i = 0; i < 12; i++) b.put('coast_rocks_05', 58 + i * 3, -1.9, -43 + i * 1.1, rnd(0, 6), { s: 1.6, far: 1, noBake: 1, noCast: 1 });
  { const x = 91, z = -31, o = { far: 1, noBake: 1, noCast: 1, n: 36, t: 4 }; b.cyl(x, .8, z, 5, 5.8, 3, 'concw', o); b.cyl(x, 9.5, z, 2.0, 2.9, 15, 'plaster', o); b.cyl(x, 8.2, z, 2.36, 2.56, 3.4, 'red', o); b.cyl(x, 14.6, z, 2.05, 2.2, 2.4, 'red', o); b.cyl(x, 17.2, z, 2.9, 2.5, .5, 'steel_dark', o); b.cyl(x, 18.6, z, 1.5, 1.5, 2.4, 'black', o); b.cyl(x, 20.4, z, .15, 2.0, 1.3, 'red', o); b.cyl(x, 18.6, z, .5, .5, .9, 'emis_warm', o); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; b.beam(v(x + Math.cos(a) * 2.8, 17.4, z + Math.sin(a) * 2.8), v(x + Math.cos(a) * 2.8, 18.5, z + Math.sin(a) * 2.8), .06, .06, 'steel_dark', { far: 1, noBake: 1, noCast: 1 }); } }
  // ship at anchor
  { const sx = 150, sz = 42, o = { far: 1, noBake: 1, noCast: 1, t: 6 }; const ry = .35, P = (lx, y, lz) => [sx + Math.cos(ry) * lx + Math.sin(ry) * lz, y, sz - Math.sin(ry) * lx + Math.cos(ry) * lz]; const c = (lx, y, lz, w, h, d, m) => cube(...P(lx, y, lz), w, h, d, m, { ...o, ry }); c(0, 1.5, 0, 15, 9, 104, 'navy'); c(0, -1.6, 0, 15.2, 2.4, 104, 'red'); c(0, 14, 40, 14, 17, 9, 'white'); c(0, 21, 38, 18, 2.4, 6, 'white'); c(0, 26, 41, 3, 5, 4, 'red'); const cs = ['cont_blue', 'cont_rust', 'cont_teal', 'cont_orange', 'cont_grey', 'cont_white']; for (let i = -7; i < 5; i++) for (let j = -2; j < 3; j++) { const n = 2 + ((i * 13 + j * 7 + 50) % 4); for (let k = 0; k < n; k++) c(j * 2.6, 7.4 + k * 2.6, i * 6.4, 2.44, 2.55, 6.1, cs[(i * 3 + j * 5 + k * 7 + 90) % 6]); } }
  for (const [x, z] of [[70, 170], [96, 178], [124, 184]]) { const o = { far: 1, noBake: 1, noCast: 1 }; for (const [a, c] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) b.beam(v(x + a, 0, z + c), v(x + a * .7, 30, z + c * .7), 1.2, 1.2, 'navy', o); b.beam(v(x, 30, z + 14), v(x, 32, z - 42), 1.6, 1.8, 'navy', o); for (const y of [12, 29.6]) { const k = 6 - 1.8 * y / 30; for (const e of [-k, k]) { b.beam(v(x - k, y, z + e), v(x + k, y, z + e), .9, 1.3, 'navy', o); b.beam(v(x + e, y, z - k), v(x + e, y, z + k), .9, 1.3, 'navy', o); } } cube(x, 28.4, z - 14, 3.2, 2.2, 3.4, 'white', o); cube(x, 33.2, z + 7, 4, 2.6, 8, 'grey' in M ? 'grey' : 'cont_grey', o); b.beam(v(x, 32, z), v(x, 46, z), 1.2, 1.2, 'navy', o); b.beam(v(x, 46, z), v(x, 32, z - 34), .5, .5, 'navy', o); }
  { // the outer container pier those cranes stand on
    const o = { far: 1, noBake: 1, noCast: 1, t: 6 }; cube(97, -1.1, 177, 92, 3.4, 36, 'concw', o); cube(97, .75, 159.4, 92, .5, .7, 'yellow', o); for (let i = 0; i < 12; i++) cube(55 + i * 7.6, -1.2, 158.8, 1.6, 2.6, .8, 'rubber', o);
    const cs = ['cont_blue', 'cont_rust', 'cont_teal', 'cont_orange', 'cont_grey', 'cont_white', 'cont_green']; for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const n = (i * 7 + j * 11) % 4; for (let k = 0; k < n; k++) cube(58 + i * 6.8, 1.9 + k * 2.6, 184.5 + j * 2.9, 6.1, 2.55, 2.44, cs[(i * 3 + j * 5 + k * 2) % 7], o); }
    cube(132, 4.4, 186, 12, 7.6, 9, 'white', o); cube(132, 8.5, 186, 12.6, .6, 9.6, 'steel_dark', o); }
  for (const [x, z, r] of [[48, 12, 0], [44, -18, 1], [62, 60, 2]]) b.put(r === 1 ? 'ocean_buoy' : 'lateral_sea_marker', x, -2.4, z, r, { far: 1, noBake: 1, noCast: 1, s: r === 1 ? 1.6 : .8 });
  // weeds in the cracks
  for (let i = 0; i < 150; i++) { const w = [[-8.7, rnd(-12, 18)], [rnd(-36, 26), -25.6], [rnd(9, 18), 18.5], [-32.8 + rnd(-.5, 0), rnd(18, 44)], [rnd(-34, -10), 18.5], [rnd(-34, 24), 43.4], [25.4, rnd(-24, 42)], [rnd(-34, -12), -12.5]][i % 8]; const k = rnd(); b.put(k < .72 ? 'grass_medium_02' : 'weed_plant_02', w[0] + rnd(-.2, .2), -.03, w[1] + rnd(-.25, .25), rnd(0, 6), { s: rnd(.55, 1.15), parts: new RegExp('^' + 'abcde'[i % 5] + '(_LOD0)?$'), noCast: 1, noBake: 1, noRefl: 1 }); }
  for (let i = 0; i < 260; i++) { const x = rnd(-34, 25), z = rnd(-25, 43), s = rnd(.02, .075); cube(x, s * .3, z, s * 2, s, s * 1.5, 'rubble', { ry: rnd(0, 6), noCast: 1, noBake: 1, noRefl: 1 }); }

  // boundary (invisible)
  for (const [x, z, w, d] of [[26.9, 0, .4, 100], [-5, 44.95, 34, .4], [-20, 44.95, 30, .4], [21.4, 44.95, 9, .4]]) b.box(x, z, w, d, 0, 4, 0, { inv: 1 });

  const group = b.finish(); L.group = group; L.tris = b.tris;
  const gr = ground(L); gr.layers.enable(4); group.add(gr); L.sea = sea(A.sky); L.sky = sky(A.sky);
  // spawn zones per phase
  L.start = v(14, .02, 63); L.spawns = {
    yard: [[10.6, 30.4], [15.4, 24.6], [-2.6, 22.0], [2.8, 26.6], [21.6, 20.8], [6.2, 34.8], [-10.8, 26], [14.8, 30.8]].map(p => v(p[0], 0, p[1])),
    ware: [[-20, -4], [-26.6, -7.6], [-14.6, 4.4], [-22, 11], [-27.2, 3.4], [-12, -8.4], [-17, 13.6]].map(p => v(p[0], 0, p[1])),
    wave: [[-1.2, -38], [1.4, -40], [0, -34], [19.4, -33], [19.6, -37], [-33.6, -21], [-34.2, -17.6], [24.6, -23.8], [-30, 21.4], [-6.4, 41.6]].map(p => v(p[0], 0, p[1])),
    exfil: [[-12, 24], [2, 24.6], [21.8, 26], [8, 31.6], [-7.6, 38], [23, 36]].map(p => v(p[0], 0, p[1])),
    sniper: [[-30.6, 3.07, 9], [16.6, 6.5, 13]].map(p => v(...p)),
  };
  return L;
}

// Ground: asphalt, cobble and concrete blended by a painted control map, with standing water.
function ground(L) {
  const S = 512, x0 = -48, z0 = -60, W = 80, D = 108; const cn = document.createElement('canvas'); cn.width = cn.height = S; const g = cn.getContext('2d'); const X = x => (x - x0) / W * S, Z = z => (z - z0) / D * S; const R = (x, z, w, d, c) => { g.fillStyle = c; g.fillRect(X(x), Z(z), w / W * S, d / D * S); };
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.filter = 'blur(2px)'; R(-8.6, -13, 32, 31, '#f00'); R(23, -50, 5, 96, '#0f0'); R(-36, 41, 64, 5, '#0f0'); R(-33, -12, 24, 30, '#0f0'); g.filter = 'blur(9px)'; for (const [x, z, r] of [[-12, 3, 4], [2, 5, 3.4], [15, 3.5, 3], [0, 16, 2.6], [13.6, 38, 3], [6, 29, 2.6], [14, 21, 2.2], [-20, 15.4, 2.4], [-3, -18, 3.6], [12, -16, 3], [22, 30, 2.4], [-1, -31, 3], [8.6, 5.2, 2.4], [-26, 22, 3], [20.6, -3.6, 2.2], [-17, -2, 2.2], [1.5, 38.8, 1.6]]) { g.fillStyle = 'rgba(0,0,255,.95)'; g.globalCompositeOperation = 'lighter'; g.beginPath(); g.ellipse(X(x), Z(z), r / W * S * 1.25, r / D * S, .5, 0, 7); g.fill(); }
  const ctl = new T.CanvasTexture(cn); ctl.flipY = false; ctl.wrapS = ctl.wrapT = T.ClampToEdgeWrapping; ctl.generateMipmaps = false; ctl.minFilter = T.LinearFilter;
  // worn paint lines
  const mk = document.createElement('canvas'); mk.width = mk.height = 2048; const m = mk.getContext('2d'), mx = x => (x - x0) / W * 2048, mz = z => (z - z0) / D * 2048; const ln = (a, b, c, d, w, col, dash) => { m.strokeStyle = col; m.lineWidth = w / W * 2048; m.setLineDash(dash ? dash.map(q => q / W * 2048) : []); m.beginPath(); m.moveTo(mx(a), mz(b)); m.lineTo(mx(c), mz(d)); m.stroke(); }; const Y = '#ffb300', Wt = '#ffffff';
  ln(23.6, -46, 23.6, 42, .16, Y); ln(-34, 41.2, 23.6, 41.2, .16, Y); ln(-36, -19.6, 26, -19.6, .13, Wt, [2.4, 2.4]); ln(-36, -14.6, -9, -14.6, .12, Wt); for (const [x, z] of [[-1.2, 38.4], [-5.8, 27.4], [12, 27.2], [18.8, 34.6], [-14, 31]]) { m.setLineDash([]); m.strokeStyle = Wt; m.lineWidth = 3; } for (let i = 0; i < 7; i++) ln(-7 + i * 2.2, 18.6, -7 + i * 2.2, 20, .5, Wt); ln(-26.8, -11, -26.8, 17, .12, Y); ln(-15.2, -11, -15.2, 17, .12, Y); ln(-24, 18.4, -18, 18.4, .3, Y, [.5, .5]); ln(-8.5, 0, -8.5, 6, .3, Y, [.5, .5]);
  m.strokeStyle = Wt; m.lineWidth = .14 / W * 2048; m.setLineDash([]); m.beginPath(); m.ellipse(mx(8), mz(-2.2), 6.4 / W * 2048, 6.4 / D * 2048, 0, 0, 7); m.stroke();
  const mark = new T.CanvasTexture(mk); mark.flipY = false; mark.anisotropy = 8; mark.wrapS = mark.wrapT = T.ClampToEdgeWrapping;
  const mat = new T.MeshStandardMaterial({ name: 'ground', map: tex('asphalt_c', true), normalMap: tex('asphalt_n'), roughness: 1, metalness: 0 }); mat.userData.surf = 'concrete';
  const uni = { gCtl: { value: ctl }, gMark: { value: mark }, cC: { value: tex('cobble_c', true) }, cN: { value: tex('cobble_n') }, cM: { value: tex('cobble_m') }, qC: { value: tex('conc_c', true) }, qN: { value: tex('conc_n') }, qM: { value: tex('conc_m') }, aM: { value: tex('asphalt_m') }, gR: { value: new T.Vector4(x0, z0, 1 / W, 1 / D) } };
  patch(mat, {
    uniforms: uni, pars: `uniform sampler2D gCtl,gMark,cC,cN,cM,qC,qN,qM,aM;uniform vec4 gR;float gPud,gWet,gRo;vec3 gNm;`,
    map: `vec2 P=vWP.xz;{vec2 e_=vec2(P.x+40.,P.y+57.);float n_=texture2D(uNoise,P*.17).r*.6+texture2D(uNoise,P*.9).g*.4;if(min(e_.x,e_.y)<n_*4.5)discard;}vec4 ct=texture2D(gCtl,(P-gR.xy)*gR.zw);vec4 n1=texture2D(uNoise,P*.043),n2=texture2D(uNoise,P*.21+.3);
      vec2 ua=P/3.4,uc=P/2.6,uq=P/3.1;vec4 a=texture2D(map,ua),a2=texture2D(map,ua.yx*.37+.21),c=texture2D(cC,uc),q=texture2D(qC,uq);vec3 am=texture2D(aM,ua).rgb,cm=texture2D(cM,uc).rgb,qm=texture2D(qM,uq).rgb;
      float wc=smoothstep(.35,.62,ct.r+(n2.r-.5)*.5+(cm.r-.6)*.25),wq=smoothstep(.4,.6,ct.g+(n2.g-.5)*.22);
      vec3 col=mix(mix(mix(a.rgb,a2.rgb,.35)*.78,c.rgb*.92,wc),q.rgb*.80,wq);vec3 rm=mix(mix(am,cm,wc),qm,wq);
      vec3 na=texture2D(normalMap,ua).xyz*2.-1.,nc=texture2D(cN,uc).xyz*2.-1.,nq=texture2D(qN,uq).xyz*2.-1.;gNm=mix(mix(na,nc*vec3(1.35,1.35,1.),wc),nq,wq);
      vec4 mk=texture2D(gMark,(P-gR.xy)*gR.zw);col=mix(col,mk.rgb*.62,mk.a*smoothstep(.34,.66,n2.r*.7+rm.r*.35)*.62);
      col*=.72+.6*n1.r;col=mix(col,col*vec3(.55,.5,.46),smoothstep(.56,.76,n1.g)*.6);
      float low=(1.-rm.r)*.5+(1.-gNm.z)*.0;gPud=smoothstep(.60,.72,ct.b*.52+n1.b*.52+n2.b*.10+(.62-rm.r)*.18);gWet=clamp(smoothstep(.22,.62,ct.b*.45+n1.b*.75+n2.g*.12)+.18,0.,1.);
      col*=mix(1.,.50,gWet)*mix(1.,.62,gPud);diffuseColor.rgb=col*rm.r;gRo=rm.g;`,
    rough: `roughnessFactor=mix(mix(gRo,.40+.32*gRo,gWet),.045,gPud);`,
    normal: `{vec3 tn=normalize(vec3(gNm.xy*mix(1.,.07,gPud)*mix(1.,.8,gWet),gNm.z));vec2 rp=(texture2D(uNoise,vWP.xz*.5+uTime*.02).rg-.5)*.012*gPud;normal=normalize((viewMatrix*vec4(tn.x+rp.x,tn.z,-tn.y+rp.y,0.)).xyz);}`,
    refl: `if(uReflOn>.5){vec3 wn=inverseTransformDirection(normal,viewMatrix);vec2 su=gl_FragCoord.xy/uRes;float vd=length(vViewPosition);vec2 of=wn.xz*vec2(.55,.9)/(1.+vd*.10);vec4 rf=textureLod(uRefl,vec2(1.-su.x,su.y)+of*vec2(-.5,.5),clamp(material.roughness*7.5,0.,5.5));radiance=mix(radiance,rf.rgb,(1.-smoothstep(.45,.72,material.roughness))*step(.001,rf.a));}`,
  });
  const geo = new T.PlaneGeometry(W, D, 40, 54); geo.rotateX(-H); geo.translate(x0 + W / 2, 0, z0 + D / 2); const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { if (P.getX(i) > 26.3) P.setX(i, 26.3); if (P.getX(i) < -40) P.setX(i, -40); if (P.getZ(i) < -57) P.setZ(i, -57); if (P.getZ(i) > 44.3) P.setZ(i, 44.3); } geo.computeBoundingSphere(); geo.computeBoundingBox(); const me = new T.Mesh(geo, mat); me.layers.set(3); me.name = 'ground'; me.userData = { surf: 'concrete', noCast: true, ground: 1 }; L.ground = me; return me;
}

// Open water: the sea, and the lakes and ponds of the island. Reflections come from the last finished picture (walked along the
// reflected ray through its depth), and from the sky where that has nothing to show.
export function water(env, geo, y, lake) {
  const m = new T.ShaderMaterial({
    uniforms: { uT: U.uTime, uN: U.uNoise, uSky: { value: env }, uSunW: U.uSunW, uSunC: U.uSunC, uOff: { value: SKYROT }, uH: TU.uH, uMap: TU.uMap, ...WU }, defines: lake ? { LAKE: 1 } : {}, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform float uT,uOff,uSR;uniform sampler2D uN,uSky,uPC,uPD;uniform mat4 uPVP;uniform vec4 uRp[12];uniform highp sampler2D uH;uniform vec4 uMap;uniform vec3 uSunW,uSunC;
      #ifdef LAKE
      float h(vec2 p){vec4 a=texture2D(uN,p*.043+vec2(uT*.0035,uT*.0016)),b=texture2D(uN,p*.10-vec2(uT*.005,uT*.006)),c=texture2D(uN,p*.29+vec2(uT*.012,-uT*.015));float g=texture2D(uN,p*.011-uT*.004).g;return (a.r*.46+b.g*.26+c.b*.15)*(.30+1.0*g);}
      #else
      float h(vec2 p){vec4 a=texture2D(uN,p*.021+vec2(uT*.0045,uT*.002)),b=texture2D(uN,p*.052-vec2(uT*.006,uT*.0075)),c=texture2D(uN,p*.17+vec2(uT*.014,-uT*.02)),d=texture2D(uN,p*.61+vec2(-uT*.03,uT*.035));return a.r*1.25+b.g*.62+c.b*.24+d.r*.07;}
      #endif
      float hF(ivec2 p){return texelFetch(uH,clamp(p,ivec2(0),ivec2(int(uMap.w)-1)),0).r;}
      float bed(vec2 q){vec2 p=q-uMap.xy;ivec2 i=ivec2(floor(p));vec2 f=fract(p);return mix(mix(hF(i),hF(i+ivec2(1,0)),f.x),mix(hF(i+ivec2(0,1)),hF(i+ivec2(1,1)),f.x),f.y);}
      vec3 sky(vec3 d,float l){float u=atan(d.x,-d.z)/6.2831853+uOff,v=acos(clamp(d.y,-.05,1.))/3.14159265;return min(textureLod(uSky,vec2(u,v*1024./560.),l).rgb,vec3(9.));}
      vec2 rings(vec2 p,out float cr){vec2 g=vec2(0.);cr=0.;for(int i=0;i<12;i++){vec4 r=uRp[i];if(r.w<=0.||r.z>4.)continue;vec2 d=p-r.xy;float l=length(d);if(l>9.||l<1e-3)continue;float x=l-r.z*1.55,e=exp(-x*x*(1.6+1.8/(1.+r.z)))*exp(-r.z*1.15)*r.w;float s=sin(x*8.5);g+=d/l*cos(x*8.5)*e;cr+=max(0.,s)*e*.5;}return g;}
      vec4 ssr(vec3 p,vec3 r,float j){float t=.25+.3*j,pt=0.;for(int i=0;i<20;i++){vec3 q=p+r*t;vec4 c=uPVP*vec4(q,1.);if(c.w<.1)return vec4(0.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);float d=textureLod(uPD,u,0.).r,k=c.w-d;
        if(k>0.&&k<.6+t*.45){float a=pt,b=t;for(int n=0;n<4;n++){float m=(a+b)*.5;vec4 e=uPVP*vec4(p+r*m,1.);if(e.w>textureLod(uPD,e.xy/e.w*.5+.5,0.).r)b=m;else a=m;}c=uPVP*vec4(p+r*b,1.);u=c.xy/c.w*.5+.5;vec2 f=smoothstep(vec2(0.),vec2(.09),u)*smoothstep(vec2(0.),vec2(.05),1.-u);return vec4(min(textureLod(uPC,u,0.).rgb,vec3(6.)),f.x*f.y);}
        pt=t;t=t*1.34+.12;}return vec4(0.);}
      void main(){vec3 V=normalize(cameraPosition-w);float dist=length(cameraPosition-w);bool und=cameraPosition.y<w.y;float e=.12+dist*.006;float h0=h(w.xz),hx=h(w.xz+vec2(e,0.)),hz=h(w.xz+vec2(0.,e));
      #ifdef LAKE
      float k=.34/(1.+dist*.010);
      #else
      float k=1.15/(1.+dist*.012);
      #endif
      float crest=0.;vec2 rg=dist<46.?rings(w.xz,crest):vec2(0.);vec3 n=normalize(vec3((h0-hx)/e*k-rg.x*.34,1.,(h0-hz)/e*k-rg.y*.34));
      if(und){vec3 n2=normalize(vec3(n.x*1.4,-1.,n.z*1.4));float c0=max(dot(n2,V),0.),win=smoothstep(.60,.76,c0);vec3 r2=refract(-V,n2,1.33);vec3 up=sky(normalize(vec3(-V.x*1.2,max(-V.y,.05),-V.z*1.2)),2.);gl_FragColor=vec4(mix(vec3(.030,.066,.060)+.05*crest,up*vec3(.62,.86,.82),win),1.);return;}
      #ifdef LAKE
      n=normalize(n+vec3(texture2D(uN,w.xz*.57+uT*.013).r-texture2D(uN,w.xz*.57+vec2(.031,-.01)+uT*.013).r,0.,texture2D(uN,w.xz*.57-uT*.011).g-texture2D(uN,w.xz*.57+vec2(.01,.031)-uT*.011).g)*.30/(1.+dist*.05));
      #endif
      float f=.02+.98*pow(1.-max(dot(n,V),0.),5.);vec3 r=reflect(-V,n);r.y=abs(r.y)+.015;float dp=w.y-bed(w.xz);vec3 rs=sky(r,1.5);
      #ifdef LAKE
      rs=min(rs,vec3(1.7));rs=mix(rs,vec3(.060,.075,.040),smoothstep(.20,.03,r.y)*.75);
      #endif
      if(uSR>.5&&dist<260.){vec3 r3=normalize(vec3(r.x,max(r.y,.02),r.z));vec4 s=ssr(w,r3,fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(.06711056,.00583715)))));rs=mix(rs,s.rgb,s.a*smoothstep(260.,170.,dist));}
      #ifdef LAKE
      vec2 f1=vec2(texture2D(uN,w.xz*1.9+uT*.031).r-texture2D(uN,w.xz*1.7-uT*.027+.37).r,texture2D(uN,w.xz*1.8-uT*.029).g-texture2D(uN,w.xz*2.0+uT*.033+.61).g);vec3 ns=normalize(n+vec3(f1.x,0.,f1.y)*.42);float s=min(pow(max(dot(ns,normalize(V+uSunW)),0.),1800.)*2.,1.4)*smoothstep(.2,2.5,dist);
      #else
      vec3 H=normalize(V+uSunW);float s=pow(max(dot(n,H),0.),260.);
      #endif
      float wv=sin(dp*5.5+uT*.9+texture2D(uN,w.xz*.03).r*9.);
      #ifdef LAKE
      float a=1.-exp(-max(dp,0.)*.95/max(V.y,.30));vec3 c=vec3(.017,.033,.024)+vec3(.012,.018,.010)*h0*2.;float ed=clamp(dp*9.,0.,1.);
      float fo=smoothstep(.16,.02,dp)*smoothstep(.35,.65,texture2D(uN,w.xz*.5+uT*.01).g)*.45+crest*.35*smoothstep(.3,.7,texture2D(uN,w.xz*1.1).g);
      vec3 o=c*a*(1.-f)+rs*f+uSunC*s*1.6;float al=a+(1.-a)*f;o=mix(o,vec3(.42,.45,.41),clamp(fo,0.,.8));al=max(al,clamp(fo,0.,.8));gl_FragColor=vec4(o*ed,al*ed);
      #else
      float sh=exp(-max(dp,0.)*.55);vec3 c=mix(vec3(.014,.044,.056)+vec3(.02,.05,.048)*h0+vec3(.10,.17,.135)*sh,rs,clamp(f,0.,1.));c+=uSunC*s*2.2;
      float q=min(abs(w.x-26.7),1e3);q=w.z<44.6?q:length(vec2(max(w.x-26.7,0.),w.z-44.6));if(w.x<26.7&&w.z>44.6)q=w.z-44.6;if(w.z<-60.||w.x<-40.)q=9.;float fo=smoothstep(1.5,.0,q+(h0-1.1)*1.6)*smoothstep(.35,.7,texture2D(uN,w.xz*.35+uT*.02).g);
      fo=max(fo,smoothstep(1.15,.05,dp+(h0-1.1)*.5)*(.45+.55*smoothstep(-.2,.9,wv))*smoothstep(.30,.62,texture2D(uN,w.xz*.28+uT*.012).g+.18*sh));fo=max(fo,crest*.5);c=mix(c,vec3(.62,.64,.63),clamp(fo,0.,1.)*.72);c=mix(c,vec3(.47,.55,.63),smoothstep(450.,1900.,length(cameraPosition.xz-w.xz))*.96);float al=clamp(dp*3.2,0.,1.);gl_FragColor=vec4(c*al,al);
      #endif
      }`,
    transparent: true, depthWrite: true, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor
  }); const me = new T.Mesh(geo, m); me.position.y = y; me.layers.set(3); me.name = lake ? 'lake' : 'sea'; me.renderOrder = 1; return me;
}
function sea(env) { const g = new T.PlaneGeometry(4200, 4200); g.rotateX(-H); g.translate(-200, 0, -100); return water(env, g, -1.75, 0); }
export function lakes(D, env) { // one flat sheet for each, cut to the shore line
  return D.waters.map(w => { const n = 96, P = [w.x, 0, w.z], I = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283185, r = shore(w, a) + 2.4; P.push(w.x + Math.cos(a) * r, 0, w.z + Math.sin(a) * r); I.push(0, (i + 1) % n + 1, i + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeBoundingSphere(); g.computeBoundingBox(); return water(env, g, w.y, 1); });
}
const SKYU = .6003; // horizontal position of the bright break in the clouds
export const SKYROT = SKYU - (Math.atan2(SUN.x, -SUN.z) / (2 * PI));
function sky(env) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uSky: { value: env }, uOff: { value: SKYROT }, uSunW: U.uSunW }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform sampler2D uSky;uniform float uOff;uniform vec3 uSunW;void main(){vec3 n=normalize(d);float u=atan(n.x,-n.z)/6.2831853+uOff,v=acos(clamp(n.y,-.06,1.))/3.14159265;vec2 q=vec2(u,v*1024./560.);vec3 c=textureLod(uSky,q,0.).rgb*1.30;c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.86);c*=1.+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.030;
      vec3 hz=vec3(.40,.50,.60)+vec3(.45,.36,.25)*pow(max(dot(n,uSunW),0.),6.);c=mix(c,hz,smoothstep(.085,-.015,n.y)*.75);float s=max(dot(n,uSunW),0.);c+=vec3(1.,.88,.70)*(pow(s,1400.)*26.+pow(s,60.)*.7);gl_FragColor=vec4(c,1.);}` });
  const me = new T.Mesh(new T.SphereGeometry(500, 48, 24), m); me.frustumCulled = false; me.name = 'sky'; me.renderOrder = -10; return me;
}
// Environment map for reflections: the captured sky above a dark ground.
export function envScene(env) { const s = new T.Scene(), k = sky(env); s.add(k); const g = new T.Mesh(new T.CircleGeometry(400, 32), new T.MeshBasicMaterial({ color: new T.Color(.11, .10, .09) })); g.rotation.x = -H; g.position.y = -14; s.add(g); return s; }
