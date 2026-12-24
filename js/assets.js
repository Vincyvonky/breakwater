// Loads models, textures and builds the material library.
import * as T from 'three';
import { loadMoves } from './moves.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { patch, U } from './render.js';
import { url, buf, json, openFiles, openSheets, inSheet, picture } from './files.js';

const man = new T.LoadingManager(), tl = new T.TextureLoader(man), gl = new GLTFLoader(man).setMeshoptDecoder(MeshoptDecoder);
let data = 0, pics = 0; // Rounds off a skinned mesh that will be seen at arm's length: one Loop pass per level, with most of the lost volume given back.
export function round(geo, levels = 2, keep = .55) {
  const rd = (n, k) => { const a = geo.attributes[n], o = []; for (let i = 0; i < a.count; i++) for (let c = 0; c < k; c++) o.push(a.getComponent(i, c)); return o; };
  let P = rd('position', 3), U = rd('uv', 2), J = rd('skinIndex', 4), W = rd('skinWeight', 4), I = [...geo.index.array];
  for (let l = 0; l < levels; l++) {
    const n = P.length / 3, id = new Map(), w = new Int32Array(n), key = i => `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; for (let i = 0; i < n; i++) { const k = key(i); if (!id.has(k)) id.set(k, i); w[i] = id.get(k); }
    const E = new Map(), ek = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, nb = Array.from({ length: n }, () => new Set()), bd = Array.from({ length: n }, () => []);
    for (let t = 0; t < I.length; t += 3) for (let c = 0; c < 3; c++) { const a = w[I[t + c]], b = w[I[t + (c + 1) % 3]], o = w[I[t + (c + 2) % 3]]; if (a === b) continue; const k = ek(a, b), e = E.get(k) || E.set(k, { a, b, o: [] }).get(k); e.o.push(o); nb[a].add(b); nb[b].add(a); }
    for (const e of E.values()) if (e.o.length === 1) { bd[e.a].push(e.b); bd[e.b].push(e.a); }
    const Q = P.slice(), at = (i, c) => P[i * 3 + c]; for (let i = 0; i < n; i++) { const v = w[i], B = bd[v], N = nb[v], m = N.size; for (let c = 0; c < 3; c++) { const p = at(v, c); let q; if (B.length) q = B.length === 2 ? p * .75 + (at(B[0], c) + at(B[1], c)) * .125 : p; else { const u = m === 3 ? 3 / 16 : 3 / (8 * m); let s = 0; for (const j of N) s += at(j, c); q = p * (1 - m * u) + s * u; } Q[i * 3 + c] = q + (p - q) * keep; } }
    const mid = new Map(), out = [], add = (a, b) => { const k = ek(a, b); if (mid.has(k)) return mid.get(k); const i = Q.length / 3, e = E.get(ek(w[a], w[b])); for (let c = 0; c < 3; c++) { const h = (at(a, c) + at(b, c)) / 2; let q = h; if (e && e.o.length === 2) { const s = (at(a, c) + at(b, c)) * .375 + (at(e.o[0], c) + at(e.o[1], c)) * .125; q = h + (h - s) * .5; } Q.push(q); } for (let c = 0; c < 2; c++) U.push((U[a * 2 + c] + U[b * 2 + c]) / 2);
      const s = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) if (W[v * 4 + c] > 0) s.set(J[v * 4 + c], (s.get(J[v * 4 + c]) || 0) + W[v * 4 + c]); const g = [...s].sort((x, y) => y[1] - x[1]).slice(0, 4), t = g.reduce((x, y) => x + y[1], 0) || 1; for (let c = 0; c < 4; c++) { J.push(g[c] ? g[c][0] : 0); W.push(g[c] ? g[c][1] / t : 0); } mid.set(k, i); return i; };
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], x = add(a, b), y = add(b, c), z = add(c, a); out.push(a, x, z, x, b, y, z, y, c, x, y, z); } P = Q; I = out;
  }
  const n = P.length / 3, id = new Map(), N = new Float32Array(n * 3), w = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; if (!id.has(k)) id.set(k, i); w[i] = id.get(k); }
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], q = P[c + 2] - P[a + 2], X = y * q - z * v, Y = z * u - x * q, Z = x * v - y * u; for (const i of [w[I[t]], w[I[t + 1]], w[I[t + 2]]]) { N[i * 3] += X; N[i * 3 + 1] += Y; N[i * 3 + 2] += Z; } }
  for (let i = 0; i < n; i++) { const j = w[i] * 3, L = Math.hypot(N[j], N[j + 1], N[j + 2]) || 1; if (w[i] === i) { N[j] /= L; N[j + 1] /= L; N[j + 2] /= L; } else for (let c = 0; c < 3; c++) N[i * 3 + c] = N[j + c]; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(W, 4)); g.setIndex(I); return g;
}
export const progress = { onchange: null };
const cache = new Map();
export function tex(name, srgb = false, rep = true) {
  const k = name + srgb; if (cache.has(k)) return cache.get(k);
  let t; if (inSheet(name)) { t = new T.Texture(); man.itemStart(name); picture(name).then(b => { t.image = b; t.needsUpdate = true; man.itemEnd(name); }); } else t = tl.load(url('tex/' + name + '.webp')); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.flipY = false; cache.set(k, t); return t;
}
export const M = {};
// Wire mesh: crisp wires close by; where they get thinner than a pixel, an even see-through veil instead of a black sheet.
const WIRE = `{vec4 t=texture2D(map,vMapUv);vec2 a_=dFdx(vMapUv)*1024.,b_=dFdy(vMapUv)*1024.;float lv=.5*log2(max(max(dot(a_,a_),dot(b_,b_)),1e-6)),n_=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uTime*7.)*vec2(41.,17.),vec2(.06711056,.00583715))));diffuseColor.rgb*=t.rgb*1.5;diffuseColor.a=t.a>mix(.42,clamp(n_,.06,.96),smoothstep(.6,2.2,lv))?1.:0.;}`;
// name: texture base; tile surfaces share UVs in metres.
function std(name, o = {}) {
  const b = o.tex || name; const m = new T.MeshStandardMaterial({ name, map: o.map === null ? null : tex(b + '_c', true), normalMap: o.n === null ? null : tex((o.nt || b) + '_n'), roughness: 1, metalness: o.metal ?? 1, color: o.color ?? 0xffffff });
  if (o.m !== null) { const a = tex((o.mt || b) + '_m'); m.aoMap = m.roughnessMap = a; if (o.metal !== 0) m.metalnessMap = a; else m.metalness = 0; }
  if (o.ns) m.normalScale.setScalar(o.ns); if (o.rough !== undefined) m.roughness = o.rough; if (o.side) m.side = o.side; if (o.alphaTest) { m.alphaTest = o.alphaTest; m.side = T.DoubleSide; }
  m.envMapIntensity = o.env ?? 1; m.userData.surf = o.surf || 'concrete'; patch(m, { grime: o.grime ?? .55, sss: o.sss, ...(o.patch || {}) }); M[name] = m; return m;
}
export const plain = (name, color, rough = .6, metal = 0, surf = 'metal', o = {}) => { const { nogrime, ...mo } = o, m = new T.MeshStandardMaterial({ name, color, roughness: rough, metalness: metal, ...mo }); m.userData.surf = surf; patch(m, { grime: nogrime ? 0 : .6 }); M[name] = m; return m; };

// Vehicle surfaces. Shading and exposed edges are baked per vertex; fading, scratches, dust and mud follow the vehicle's own shape.
export function carMat(name, color, rough, metal, o = {}) {
  const m = new T.MeshStandardMaterial({ name, color, roughness: rough, metalness: metal, vertexColors: true, envMapIntensity: 1 }); m.userData.surf = 'metal'; const f = v => (+v).toFixed(3);
  patch(m, { grime: 0, local: 1, pars: 'varying vec3 vLP;varying vec3 vLN;float dV_=0.,wV_=0.;', map: `#include <map_fragment>
    {vec3 c=diffuseColor.rgb,P=vLP;float ao=vColor.r,ed=vColor.g;float n1=texture2D(uNoise,P.xz*.31+P.y*.27).r,n2=texture2D(uNoise,(P.xy+P.zz*.7)*1.9).g,n3=texture2D(uNoise,P.zy*vec2(.55,5.)).r;
    c*=.80+.34*n1+.10*(n3-.5);wV_=smoothstep(.93,1.10,ed+(n2-.5)*.40)*${f(o.wear ?? .6)};wV_=max(wV_,smoothstep(.74,.80,n3*n2*1.9)*.25*${f(o.wear ?? .6)});c=mix(c,vec3(${o.bare || '.25,.24,.215'}),wV_*.75);
    float low=smoothstep(${f(1.0 * (o.low ?? 1) + .05)},.10,P.y)*${f(o.low !== undefined && o.low < 1 ? .55 : 1)},up=smoothstep(.5,1.,normalize(vLN).y);dV_=clamp((low*(.10+1.15*n1*n1)+up*(.10+.42*n2)*n1+(1.-ao)*.30)*${f(o.dirt ?? .8)},0.,1.);
    c=mix(c,vec3(.215,.175,.118)*(.75+.5*n2),dV_*.82);c*=mix(.34,1.,pow(ao,.7));diffuseColor.rgb=c;}`, rough: 'roughnessFactor=mix(mix(roughnessFactor,.46,wV_),.94,dV_);' });
  const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { prev(s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', ''); s.vertexShader = 'varying vec3 vLP;varying vec3 vLN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;vLN=normal;'); }; const key = ['veh', name].join(); m.customProgramCacheKey = () => key; M[name] = m; return m;
}
// People and their kit: cloth with a woven detail layer, skin with a little light bleeding through.
export function person(id, o = {}) {
  const nm = o.name || id, m = new T.MeshStandardMaterial({ name: nm, map: tex(id + '_c', true), normalMap: o.hair ? null : tex(id + '_n'), roughness: 1, metalness: 0, envMapIntensity: .55 }); if (!o.hair) { m.roughnessMap = tex(id + '_m'); m.normalScale.setScalar(o.skin ? .9 : 1.25); } else { m.roughness = .62; m.alphaTest = .45; m.side = T.DoubleSide; } if (o.color) m.color.setHex(o.color); m.userData.surf = 'flesh';
  const fab = tex('fab_n'), dye = o.dye ? `{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.6,.1)),br=smoothstep(.10,.32,(c.r-c.b)/max(c.r,.01))*step(c.r,.16);diffuseColor.rgb=mix(c,vec3(pow(l*7.5,.85))*vec3(.235,.235,.228),br);}` : o.woods ? `{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.6,.1));diffuseColor.rgb=mix(c,vec3(l)*vec3(.62,.60,.40)*.92,.8);}` : '';
  patch(m, { grime: 0, sss: o.skin ? .045 : 0, uniforms: { uFab: { value: fab } }, pars: 'uniform sampler2D uFab;', map: '#include <map_fragment>\n' + dye + (o.skin ? '{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.6,.1));diffuseColor.rgb=mix(c,vec3(l)*vec3(1.10,1.,.90),.34)*vec3(.60,.585,.57);}' : o.hair ? '' : '{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.6,.1)),k_=smoothstep(1.55,2.2,c.r/max(c.b,.004))*smoothstep(.12,.24,c.r);diffuseColor.rgb=mix(c,mix(c,vec3(l)*vec3(1.10,1.,.90),.34)*vec3(.60,.585,.57),k_);}') });
  if (!o.skin && !o.hair) { const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { prev(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'vec2 fb_=texture2D(uFab,vNormalMapUv*26.).xy*2.-1.;mapN.xy=mapN.xy*normalScale+fb_*.42;')); }; }
  const k = 'person' + [o.skin, o.hair, o.dye, o.woods].join(); m.customProgramCacheKey = () => k; M[nm] = m; return m;
}
export async function loadAll(renderer) {
  const show = () => progress.onchange && progress.onchange(Math.min(.99, data * .4 + pics * .6)); man.onProgress = (u, a, b) => { pics = a / Math.max(b, 420); show(); }; await openSheets(); await openFiles(v => { data = v; show(); });
  const noise = makeNoise(); U.uNoise.value = noise;
  const defs = await json('materials.json');
  const surfOf = n => /crate|pier|plank|electricity_poles$|wooden|trunk/.test(n) ? 'wood' : /brick|barrier|plaster|concrete|rock|boulder|urban.*(trim|plaster)|factory.*trim/.test(n) ? 'concrete' : /tyre|trashbag|cement|cardboard|covered_car$|chair|plastic/.test(n) ? 'soft' : /grass|shrub|weed/.test(n) ? 'soft' : 'metal';
  for (const [n, d] of Object.entries(defs)) {
    if (/glass|_lens/.test(n)) { glassMat(n); continue; }
    if (!d.t) { plain(n, 0x777777, .5, .3); continue; }
    const fol = /grass_medium|shrub|weed_plant/.test(n), wire = /wire/.test(n);
    std(n, { n: d.n ? undefined : null, m: d.o ? undefined : null, metal: d.o ? (/(brick|plaster|rock|boulder|barrier|trunk|cement|tyre|grass|shrub|weed)/.test(n) ? 0 : 1) : 0, alphaTest: fol ? .42 : wire ? .35 : d.a === 'MASK' ? .5 : 0, surf: surfOf(n), sss: fol ? .16 : 0, grime: /facade/.test(n) ? .7 : fol ? .2 : .45, rough: fol ? 1 : undefined, color: fol ? 0xc9c4a0 : undefined, side: /facade/.test(n) ? T.DoubleSide : undefined, patch: wire ? { map: WIRE } : undefined });
  }
  std('concw', { metal: 0, grime: .9 }); std('roof', { surf: 'metal', side: T.DoubleSide, grime: .8 }); std('corr', { surf: 'metal', side: T.DoubleSide }); std('mplate', { surf: 'metal' }); std('paint', { surf: 'metal' }); std('yellow', { surf: 'metal', grime: .4 }); std('tread', { surf: 'metal' });
  std('plaster', { metal: 0 }); std('dirtyc', { metal: 0, grime: .8 }); std('hessian', { metal: 0, surf: 'soft', color: 0xb9ab8c, grime: .6 }); std('plank', { metal: 0, surf: 'wood' }); std('rubble', { metal: 0 });
  // containers: neutral corrugated steel, tinted per unit
  for (const [k, c] of Object.entries({ blue: 0x24506e, teal: 0x2f6b63, orange: 0xa34a1f, white: 0xb9b6ab, grey: 0x5d6469, green: 0x3c5a35 })) contMat('cont_' + k, c);
  { const m = new T.MeshStandardMaterial({ name: 'rooflight', color: 0xa9b3a6, roughness: .32, metalness: 0, transparent: true, opacity: .42, depthWrite: false, side: T.DoubleSide }); m.userData = { surf: 'glass', glass: true }; patch(m, { map: `{float a_=texture2D(uNoise,vWP.xz*.11).r,b_=texture2D(uNoise,vWP.xz*vec2(.9,.06)).g;vec2 w_=abs(fract(vWP.xz*14.)-.5);float d_=length(cameraPosition-vWP);float wr=smoothstep(.43,.49,max(w_.x,w_.y))*(1.-smoothstep(6.,16.,d_));float dirt=smoothstep(.40,.85,a_*.6+b_*.5);diffuseColor.rgb*=mix(1.,.55,dirt)*(1.-wr*.6);diffuseColor.a=clamp(diffuseColor.a+dirt*.30+wr*.35,0.,.92);}` }); M.rooflight = m; }
  std('cont_rust', { tex: 'contr', surf: 'metal', grime: .5, side: T.DoubleSide });
  plain('steel', 0x4a4e50, .55, .75); plain('steel_dark', 0x23262a, .5, .7); plain('iron', 0x3b3633, .8, .4); plain('red', 0x8e2a1c, .55, .1); plain('white', 0xc9c4b6, .6, 0, 'concrete'); plain('rubber', 0x151515, .9, 0, 'soft'); plain('black', 0x0b0c0d, .5, .2); plain('navy', 0x1d3140, .5, .2); plain('haz', 0xb5871c, .6, .1);
  plain('emis_warm', 0x000000, 1, 0, 'metal', { emissive: 0xffc27a, emissiveIntensity: 9, nogrime: 1 }); plain('emis_red', 0x000000, 1, 0, 'metal', { emissive: 0xff2a12, emissiveIntensity: 7, nogrime: 1 }); plain('emis_green', 0x000000, 1, 0, 'metal', { emissive: 0x45ff8a, emissiveIntensity: 4, nogrime: 1 });
  // guns
  for (const g of ['m4', 'p38', 'rev', 'bolt', 'boltacc']) std(g, { surf: 'metal', grime: 0, env: 1.15, patch: g[0] === 'b' ? { map: '#include <map_fragment>\n{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.6,.1)),k_=smoothstep(2.2,4.,c.r/max(c.b,.003));diffuseColor.rgb=mix(c,vec3(l)*vec3(1.42,.96,.60)*.62,k_*.9);}' } : undefined }); std('dbl', { n: null, surf: 'metal', grime: 0 });
  M.m4.color.setHex(0xd9d6d0); plain('brass', 0xb98a3c, .32, 1, 'metal', { nogrime: 1 }); plain('ak_metal', 0x26282b, .42, .85, 'metal', { nogrime: 1 }); std('ak_wood', { tex: 'plank', metal: 0, grime: 0, color: 0xa8623a, rough: .62 });
  // vehicles, pack and optic
  plain('paint_a', 0x5f6a45, .42, .1); plain('paint_b', 0x24272a, .45, .1); plain('gold', 0x9a7a3c, .3, .9); plain('alu', 0x8d9092, .42, .85); plain('leather', 0x1a1917, .7, 0, 'soft'); plain('red_l', 0x7a0f0a, .25, 0); plain('plate', 0xb9b7a4, .5, 0); plain('yellow_sp', 0xb8901f, .4, .4); plain('lampglass', 0xdfe6ea, .12, .3); plain('jeep_paint', 0x4d5539, .55, .05); plain('jeep_glass', 0x9fb2b4, .08, 0, 'glass', { transparent: true, opacity: .25, depthWrite: false, nogrime: 1 }); plain('car_glass', 0x121a18, .07, 0, 'glass', { transparent: true, opacity: .46, depthWrite: false, nogrime: 1 }); plain('amber_l', 0xb4550c, .22, 0, 'metal', { nogrime: 1 }); plain('veh_burnt', 0x0d0c0b, .92, 0); carMat('veh_paint', 0x45452b, .50, 0, { wear: .42, dirt: 1 }); carMat('veh_paint2', 0x4a5446, .42, 0, { wear: .45, dirt: .95 }); carMat('veh_dark', 0x17181a, .55, .2, { wear: .5, dirt: .8, bare: '.16,.16,.16' }); carMat('veh_rubber', 0x131313, .86, 0, { wear: 0, dirt: 1.15, low: .4 }); for (const [n, c, r, m] of [['steel_dark', 0x2b2d30, .45, .8], ['steel', 0x9a9c9e, .32, .95], ['yellow_sp', 0xb8901f, .4, .4], ['alu', 0x8d9092, .40, .85], ['black', 0x141516, .55, .1], ['paint_a', 0x46512f, .34, 0], ['paint_b', 0x202326, .38, .1], ['leather', 0x1d1b18, .62, 0], ['gold', 0x9a7a3c, .3, .9], ['rubber', 0x131313, .86, 0]]) carMat('v_' + n, c, r, m, { wear: /paint/.test(n) ? .7 : .2, dirt: n === 'rubber' ? 1.1 : .75, low: n === 'rubber' ? .4 : 1 }); std('cloth_a', { tex: 'canvas', metal: 0, surf: 'soft', color: 0x8c8a62, grime: 0 }); std('cloth_b', { tex: 'canvas', metal: 0, surf: 'soft', color: 0x565640, grime: 0 }); for (const [k, c] of [['bag', 0x8e9082], ['web', 0x44463e], ['mat', 0x63654f]]) { std('bag_' + k, { tex: 'bagc', metal: 0, surf: 'soft', color: c, grime: 0, ns: 1.3 }); M['bag_' + k].vertexColors = true; } plain('bag_buckle', 0x17181a, .5, 0, 'soft', { nogrime: 1, vertexColors: true }); plain('bag_steel', 0x8b8d8f, .35, .9, 'metal', { nogrime: 1 }); std('chute', { tex: 'canvas', metal: 0, surf: 'soft', color: 0xb9b48f, grime: 0, side: T.DoubleSide, sss: .5 });
  std('arms', { metal: 0, m: null, grime: 0, rough: .9, patch: { map: '#include <map_fragment>\n{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.6,.1)),sk=smoothstep(.67,.57,c.g/max(c.r,.01));diffuseColor.rgb=mix(vec3(.050,.051,.050)*(.5+l*2.0),c,sk);}' } }); M.arms.roughness = .9; M.arms.side = T.DoubleSide;
  const files = ['props', 'guns', 'arms', 'vehicles', 'gear', 'swat', 'bag', ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => 'p' + i)].map(n => buf(n + '.glb').then(b => gl.parseAsync(b, '')));
  const hdr = loadSky();
  const [props, guns, arms, veh, gear, swat, pack, ...rest] = await Promise.all([...files, hdr, loadMoves()]); const sky = rest[9], people = rest.slice(0, 9).map(g => g.scene), hair = []; people.forEach((s, i) => s.traverse(o => { if (o.isMesh && o.material.name === 'hair') hair.push(i); }));
  sky.mapping = T.EquirectangularReflectionMapping; sky.wrapS = T.RepeatWrapping; sky.minFilter = T.LinearFilter;
  return { props: library(props.scene), veh: library(veh.scene), guns: guns.scene, arms: arms.scene, people, hair, gear: gear.scene, swat: swat.scene, pack: pack.scene, sky, noise };
}
// The sky ships as a power-encoded image: value = pixel^2.2 * 4
async function loadSky() {
  const im = new Image(); im.src = url('sky.webp'); await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const p = g.getImageData(0, 0, c.width, c.height).data, o = new Uint16Array(p.length), L = new Uint16Array(256); for (let i = 0; i < 256; i++) L[i] = T.DataUtils.toHalfFloat(Math.pow(i / 255, 2.2) * 4); const one = T.DataUtils.toHalfFloat(1);
  const W = c.width * 4, H = c.height; for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 4) { const a = (H - 1 - y) * W + x, b = y * W + x; o[b] = L[p[a]]; o[b + 1] = L[p[a + 1]]; o[b + 2] = L[p[a + 2]]; o[b + 3] = one; } const t = new T.DataTexture(o, c.width, H, T.RGBAFormat, T.HalfFloatType); t.magFilter = T.LinearFilter; t.colorSpace = T.LinearSRGBColorSpace; t.needsUpdate = true; return t;
}
function glassMat(n) {
  const inside = /factory/.test(n), m = new T.MeshStandardMaterial({ name: n, color: inside ? 0x9fb0ae : 0x0c1216, roughness: inside ? .2 : .07, metalness: 0, transparent: inside, opacity: inside ? .22 : 1, depthWrite: !inside, side: T.DoubleSide }); m.userData.surf = 'glass'; m.userData.glass = true; patch(m, { grime: 0 }); M[n] = m;
}
function contMat(name, c) {
  const m = std(name, { tex: 'cont', surf: 'metal', grime: .75, color: c, side: T.DoubleSide });
  m.onBeforeCompile = (old => (s, r) => { old(s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '').replace(/diffuseColor\.rgb\*=mix\(1\.,\.62/, `vec4 tx=texture2D(map,vMapUv);float l_=dot(tx.rgb,vec3(.3,.6,.1))/.20;diffuseColor.rgb*=clamp(l_,.35,1.6);
    float st_=texture2D(uNoise,vec2((vWP.x+vWP.z)*.9,vWP.y*.045)).g,br_=texture2D(uNoise,vWP.xz*.09+vWP.y*.31).r,sp_=texture2D(uNoise,(vWP.xy+vWP.z)*1.7).b;float rs=smoothstep(.62,.80,st_*.55+br_*.42+sp_*.16)*.9;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.070,.030,.014)*(.7+l_*.5),rs);diffuseColor.rgb*=.80+.34*br_;diffuseColor.rgb*=mix(1.,.62`); })(m.onBeforeCompile);
  m.customProgramCacheKey = () => 'cont'; m.metalness = .0; m.metalnessMap = null; m.roughness = .85; return m;
}
function makeNoise() {
  const N = 256, d = new Uint8Array(N * N * 4), P = []; for (let k = 0; k < 4; k++) { const g = new Float32Array(N * N); for (let i = 0; i < N * N; i++) g[i] = rnd(i * 4 + k * 77773); P.push(g); }
  const s = (g, x, y, f) => { const X = x * f / N, Y = y * f / N, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p, r) => g[((r % f + f) % f) * N + ((p % f + f) % f)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) { let v = 0, a = .5, f = c === 1 ? 8 : 4; for (let o = 0; o < 6; o++) { v += a * s(P[c], x, y, f); f *= 2; a *= .5; } d[(y * N + x) * 4 + c] = Math.max(0, Math.min(255, ((v - .5) * 1.75 + .5) * 255)); }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const rnd = i => { let t = (i + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Index the prop file as asset -> part -> [{geometry (float), material, matrix}]
function library(scene) {
  scene.updateMatrixWorld(true); const L = {};
  scene.traverse(m => {
    if (!m.isMesh) return; let n = m; while (n && !n.name.includes('|')) n = n.parent; if (!n) return; const [a, p] = n.name.split('|');
    ((L[a] ||= {})[p] ||= []).push({ g: m.geometry, mat: m.material.name, m: m.matrixWorld.clone(), node: n.matrixWorld.clone() });
  });
  return L;
}
export { std, U };
