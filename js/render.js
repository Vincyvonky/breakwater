// Renderer: HDR pipeline with baked GI, soft sun shadows, wet-ground reflections, volumetric haze and filmic grading.
import * as T from 'three';

export const SUN = new T.Vector3().setFromSphericalCoords(1, T.MathUtils.degToRad(90 - 42), T.MathUtils.degToRad(180 - 62)); // from the sea, front-right when facing north
const V3 = T.Vector3;
const tex1 = (r, g, b, a = 255) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
const vol1 = (a) => { const t = new T.Data3DTexture(new Float32Array(a), 1, 1, 1); t.format = T.RGBAFormat; t.type = T.FloatType; t.needsUpdate = true; return t; };

// Uniform objects shared by every patched material.
export const U = {
  uG0: { value: vol1([.55, .62, .74, 1]) }, uG1: { value: vol1([0, .25, 0, 0]) },
  uGMin: { value: new V3() }, uGInv: { value: new V3(1, 1, 1) }, uGStep: { value: 1 },
  uSunW: { value: SUN.clone() }, uSunV: { value: new V3() }, uSunC: { value: new T.Color(1, .915, .80).multiplyScalar(12.5) },
  uSSm: { value: null }, uSSz: { value: null }, uSMat: { value: new T.Matrix4() }, uSExt: { value: 100 }, uSRange: { value: 200 },
  uFSm: { value: null }, uFMat: { value: new T.Matrix4() }, uFExt: { value: 700 }, uGOut: { value: [new T.Vector4(.55, .62, .74, 1), new T.Vector4(0, .3, 0, 0)] },
  uDSm: { value: null }, uDMat: { value: new T.Matrix4() }, uDExt: { value: 44 },
  uTime: { value: 0 }, uJit: { value: 0 }, uRefl: { value: tex1(0, 0, 0, 0) }, uReflOn: { value: 0 }, uRes: { value: new T.Vector2(1, 1) },
  uNoise: { value: null }, uEnvK: { value: 1 }, uFlash: { value: new T.Vector4(0, 0, 0, 0) }, uFlashC: { value: new T.Color(0, 0, 0) },
  uFlash2: { value: new T.Vector4(0, 0, 0, 0) }, uFlashC2: { value: new T.Color(0, 0, 0) },
};
const PARS = /* glsl */`
varying vec3 vWP;
uniform highp sampler3D uG0,uG1;uniform vec3 uGMin,uGInv,uSunW,uSunV,uSunC,uFlashC,uFlashC2;uniform vec4 uFlash,uFlash2;uniform float uJit;uniform float uGStep,uSExt,uSRange,uDExt,uFExt,uTime,uReflOn,uEnvK;
uniform highp sampler2DShadow uSSm;uniform highp sampler2D uSSz;uniform highp sampler2DShadow uDSm,uFSm;uniform mat4 uSMat,uDMat,uFMat;uniform vec4 uGOut[2];uniform sampler2D uRefl,uNoise;uniform vec2 uRes;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 vogel(float i,float n,float phi){float r=sqrt((i+.5)/n),a=i*2.39996323+phi;return r*vec2(cos(a),sin(a));}
float sunShadow(vec3 wp,vec3 n){
  float nl=dot(n,uSunW);if(nl<=0.)return 0.;
  vec3 p=wp+n*(.05-.03*nl);vec3 c=(uSMat*vec4(p,1.)).xyz;float s=1.;float phi=ign(gl_FragCoord.xy+uJit*5.588)*6.2831853;
  vec2 ed=abs(c.xy-.5);float fw=smoothstep(.44,.495,max(ed.x,ed.y));
  if(fw>0.){vec3 q=(uFMat*vec4(wp+n*.34,1.)).xyz;float z=0.;for(float i=0.;i<4.;i++)z+=texture(uFSm,vec3(q.xy+vogel(i,4.,phi)*(.30/uFExt),q.z-.0006));s=z*.25;}
  if(fw<1.&&c.z<1.){float s0=s;s=1.;
    float zb=0.,nb=0.;for(float i=0.;i<7.;i++){float d=textureLod(uSSz,c.xy+vogel(i,7.,phi)*(.55/uSExt),0.).r;if(d<c.z-.0009){zb+=d;nb++;}}
    if(nb>0.){float pen=clamp((c.z-zb/nb)*uSRange*.017,.022,.5)/uSExt;s=0.;for(float i=0.;i<12.;i++)s+=texture(uSSm,vec3(c.xy+vogel(i,12.,phi)*pen,c.z-.00028));s/=12.;}
    else{s=texture(uSSm,vec3(c.xy,c.z-.0002));}
    s=mix(s,s0,fw);
  }
  vec3 d=(uDMat*vec4(p,1.)).xyz;
  if(s>0.&&all(greaterThan(d,vec3(.01)))&&all(lessThan(d,vec3(.99)))){float q=0.;for(float i=0.;i<6.;i++)q+=texture(uDSm,vec3(d.xy+vogel(i,6.,phi)*(.05/uDExt),d.z-.0012));s=min(s,q/6.);}
  return s;
}
float gIn(vec3 q){vec3 e=min(q,vec3(1.,1.3,1.)-q);return smoothstep(0.,.05,min(e.x,e.z))*smoothstep(-.3,.0,q.y)*smoothstep(.0,.3,e.y);}
vec4 giL0(vec3 p){vec3 q=(p-uGMin)*uGInv;return mix(uGOut[0],texture(uG0,q),gIn(q));}
vec3 giIrr(vec3 p,vec3 n){vec3 q=(p+n*uGStep*.62-uGMin)*uGInv;float k=gIn(q);vec4 a=mix(uGOut[0],texture(uG0,q),k);{float l=dot(a.rgb,vec3(.3,.6,.1));a.rgb=mix(vec3(l),a.rgb,.8)*(1.+1.9*exp(-l*13.))+vec3(.034,.033,.030)*exp(-l*9.);}vec3 d=mix(uGOut[1].xyz,texture(uG1,q).xyz,k);return (a.rgb*max(.14,1.+2.*dot(d,n))+vec3(.010,.0105,.011))*3.14159;}
// surfaces inside rooms: daylight from above the ceiling must not seep down the walls
vec3 giRoom(vec3 p,vec3 n){vec3 q=(p+n*uGStep*.62-uGMin)*uGInv;float k=gIn(q);vec4 a=mix(uGOut[0],texture(uG0,q),k);vec3 q2=(p+n*uGStep*1.15-vec3(0.,uGStep*.72,0.)-uGMin)*uGInv;a.rgb=min(a.rgb,mix(uGOut[0].rgb,texture(uG0,q2).rgb,gIn(q2))*1.12);{float l=dot(a.rgb,vec3(.3,.6,.1));a.rgb=mix(vec3(l),a.rgb,mix(.22,.8,smoothstep(.01,.12,l)))*(1.+1.9*exp(-l*13.))+vec3(.034,.033,.030)*exp(-l*9.);}vec3 d=mix(uGOut[1].xyz,texture(uG1,q2).xyz,k);return (a.rgb*max(.80,1.32+1.0*dot(d,n))+vec3(.010,.0105,.011))*3.14159;}
`;
// last picture and its depth for reflections on water, and the rings on its surface
export const WU = { uPC: { value: null }, uPD: { value: null }, uPVP: { value: new T.Matrix4() }, uSR: { value: 0 }, uRp: { value: Array.from({ length: 12 }, () => new T.Vector4(0, 0, 99, 0)) } };
export function patch(m, o = {}) {
  if (m.userData.patched) return m; m.userData.patched = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev && prev(s, r); Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      {vec4 w_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      w_=instanceMatrix*w_;
      #endif
      vWP=(modelMatrix*w_).xyz;}`);
    let f = s.fragmentShader;
    f = f.replace('#include <common>', '#include <common>\n' + PARS + (o.pars || ''));
    if (o.grime) f = f.replace('#include <map_fragment>', `#include <map_fragment>
      {float g1=texture2D(uNoise,vWP.xz*.031+vWP.y*.043).r,g2=texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*.35)*.11).g;
      diffuseColor.rgb*=mix(1.,.62+.76*g1,${(o.grime).toFixed(2)});
      float low=smoothstep(1.3,0.,vWP.y)*(.35+.65*g2);diffuseColor.rgb*=1.-low*${(o.grime * .55).toFixed(2)};}`);
    if (o.map) f = f.replace('#include <map_fragment>', o.map);
    if (o.rough) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.rough);
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal);
    f = f.replace('#include <lights_fragment_begin>', `
      vec3 wN_=inverseTransformDirection(normal,viewMatrix);vec3 wG_=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
      #include <lights_fragment_begin>
      {
        IncidentLight sl;sl.direction=uSunV;sl.visible=true;sl.color=uSunC*sunShadow(${o.shp || 'vWP'},${o.shn || 'wG_'});
        RE_Direct(sl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
        vec4 fl=uFlash;vec3 fc=uFlashC;
        for(int k=0;k<2;k++){if(fl.w>0.){vec3 l_=fl.xyz-vWP;float d2=dot(l_,l_);if(d2<fl.w*fl.w){vec3 wl=l_*inversesqrt(d2+1e-4);float at=1.-d2/(fl.w*fl.w);sl.direction=normalize((viewMatrix*vec4(wl,0.)).xyz);sl.color=fc*at*at/(d2+.12);RE_Direct(sl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}}fl=uFlash2;fc=uFlashC2;}
        ${o.sss ? `float bk=pow(saturate(dot(-uSunV,geometryViewDir)*.5+.5),2.)*${o.sss};reflectedLight.directDiffuse+=uSunC*material.diffuseColor*bk*sunShadow(${o.shp || 'vWP'},uSunW);${o.sss >= .05 ? 'reflectedLight.directSpecular*=.22;reflectedLight.indirectSpecular*=.4;' : ''}` : ''}
      }`);
    f = f.replace('#include <lights_fragment_maps>', T.ShaderChunk.lights_fragment_maps
      .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', `iblIrradiance += ${o.room ? 'giRoom' : 'giIrr'}(vWP,wN_);`)
      .replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', `
        {vec3 r_=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);vec4 g_=giL0(vWP+wG_*uGStep*.7);${o.room ? 'g_=min(g_,giL0(vWP+wG_*uGStep*1.15-vec3(0.,uGStep*.72,0.)));' : ''}
        float so=saturate(dot(g_.rgb,vec3(.33))/uEnvK);so=mix(so,g_.a,.5);
        vec3 er=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);
        radiance+=er*mix(1.,so,.96);}
        ${o.refl || ''}`));
    s.fragmentShader = f;
  };
  const key = JSON.stringify([o.grime, o.map, o.rough, o.normal, o.refl, o.pars, o.sss, o.shp, o.shn, o.room]); m.customProgramCacheKey = () => key;
  return m;
}

const FS = new T.BufferGeometry(); FS.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); FS.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsMesh = new T.Mesh(FS), fsScene = new T.Scene(); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (frag, uniforms, extra = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
const rt = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o });

// px: most pixels in the finished picture. up: share of each side that is shaded per frame; the temporal pass rebuilds the rest.
export const QUALITY = {
  low: { dpr: 1, px: 1.3e6, up: .58, refl: 0, vol: 6, ao: 0, ssr: 0, label: 'Low' },
  medium: { dpr: 1.25, px: 2.1e6, up: .64, refl: 0, vol: 12, ao: 1, label: 'Medium' },
  high: { dpr: 1.75, px: 3.7e6, up: .67, refl: .5, vol: 16, ao: 1, label: 'High' },
  ultra: { dpr: 2, px: 5.6e6, up: .80, refl: .75, vol: 24, ao: 1, label: 'Ultra' },
};

export class Renderer {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.autoClear = false; r.shadowMap.enabled = false; r.info.autoReset = false;
    this.scene = new T.Scene(); this.gunScene = new T.Scene();
    this.cam = new T.PerspectiveCamera(74, 1, .09, 2600); this.gunCam = new T.PerspectiveCamera(56, 1, .008, 6);
    this.cam.layers.enable(3); // layer 3: hidden from reflections
    this.scale = 1; this.q = QUALITY.high; this.fx = { hurt: 0, low: 0, ads: 0, flash: 0, fade: 1, sat: 1 }; this.exp = 0; this.time = 0;
    this.mirror = new T.PerspectiveCamera(); this.mirror.matrixAutoUpdate = false;
    this.buildPasses(); this.buildShadow();
  }
  setQuality(k) { this.qk = k; this.q = QUALITY[k]; this.resize(this.cw || innerWidth, this.ch || innerHeight); }
  resize(cw, ch) {
    this.cw = cw; this.ch = ch; const q = this.q, k = Math.min(devicePixelRatio || 1, q.dpr, Math.sqrt(q.px / (cw * ch))), W = Math.max(320, Math.round(cw * k)), H = Math.max(180, Math.round(ch * k));
    if (W !== this.W || H !== this.H || !this.outs) { // finished-picture buffers: only when the window changes, so history survives a change of load
      this.W = W; this.H = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false); for (const c of [this.cam, this.gunCam]) { c.aspect = W / H; c.updateProjectionMatrix(); }
      for (const x of this.outs || []) x.dispose(); { const k = Math.min(1, Math.sqrt(2.8e6 / (W * H))); this.gun = rt(Math.round(W * k), Math.round(H * k), { depthBuffer: true, samples: q.ao ? 4 : 2 }); this.mix = rt(W, H); } this.h0 = rt(W, H); this.h1 = rt(W, H); this.hOk = false; this.ldr = rt(W, H, { type: T.UnsignedByteType }); this.bl = []; let bw = W, bh = H; for (let i = 0; i < 7; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); this.bl.push([rt(bw, bh, { format: T.RGBAFormat }), rt(bw, bh)]); } this.outs = [this.h0, this.h1, this.ldr, this.gun, this.mix, ...this.bl.flat()];
    }
    const s = this.full ? 1 : Math.max(.42, Math.min(1, q.up * this.scale)), w = Math.max(200, Math.round(W * s)), h = Math.max(112, Math.round(H * s)); if (w === this.w && h === this.h && this.targets && this.tq === q) return; this.w = w; this.h = h; this.tq = q;
    for (const x of this.targets || []) x.dispose(); const dt = new T.DepthTexture(w, h, T.UnsignedIntType); dt.minFilter = dt.magFilter = T.NearestFilter; this.main = rt(w, h, { depthBuffer: true, depthTexture: dt }); this.comp = rt(w, h); const hw = w >> 1, hh = h >> 1;
    this.ao0 = rt(hw, hh, { format: T.RedFormat, type: T.UnsignedByteType }); this.ao1 = this.ao0.clone(); this.vol0 = rt(hw, hh); this.vol1 = rt(hw, hh); this.dep = rt(hw, hh, { format: T.RedFormat, type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.depOk = 0;
    this.refl = q.refl ? rt(Math.round(w * q.refl), Math.round(h * q.refl), { depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }) : null;
    this.targets = [this.main, this.comp, this.dep, this.ao0, this.ao1, this.vol0, this.vol1, ...(this.refl ? [this.refl] : [])]; U.uRes.value.set(w, h); U.uRefl.value = this.refl ? this.refl.texture : tex1(0, 0, 0, 0); U.uReflOn.value = this.refl ? 1 : 0;
  }
  // Sun shadows: a crisp static cascade that follows the player, a whole-island map behind it, and a small map for moving things.
  buildShadow() {
    const mk = (n, f = T.FloatType) => { const d = new T.DepthTexture(n, n, f); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; return new T.WebGLRenderTarget(n, n, { depthBuffer: true, depthTexture: d }); };
    const R = 50; this.sCam = new T.OrthographicCamera(-R, R, R, -R, 1, 260); U.uSExt.value = 2 * R; U.uSRange.value = 259; const mz = () => new T.WebGLRenderTarget(1024, 1024, { type: T.FloatType, format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }); this.sRT = mk(3072); this.sZ = mz(); this.sRT2 = mk(3072); this.sZ2 = mz();
    const F = 372; this.fCam = new T.OrthographicCamera(-F, F, F, -F, 1, 1100); this.fCam.position.set(-240, 0, -120).addScaledVector(SUN, 560); this.fCam.lookAt(-240, 0, -120); U.uFExt.value = 2 * F; this.fRT = mk(4096);
    this.dCam = new T.OrthographicCamera(-22, 22, 22, -22, 1, 120); this.dRT = mk(2048); this.dCam.layers.set(2);
    this.depthMat = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide }); this.dynMat = new T.MeshBasicMaterial({ colorWrite: false });
    U.uSSm.value = this.sRT.depthTexture; U.uSSz.value = this.sZ.texture; U.uFSm.value = this.fRT.depthTexture; U.uDSm.value = this.dRT.depthTexture; U.uFMat.value.copy(this.texMat(this.fCam)); this.sAt = null;
    this.pZ = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'uniform highp sampler2D uT;varying vec2 vUv;void main(){vec2 p=1./vec2(3072.);float a=min(min(textureLod(uT,vUv+p*vec2(-1.,-1.),0.).r,textureLod(uT,vUv+p*vec2(1.,-1.),0.).r),min(textureLod(uT,vUv+p*vec2(-1.,1.),0.).r,textureLod(uT,vUv+p*vec2(1.,1.),0.).r));gl_FragColor=vec4(a,0.,0.,1.);}', uniforms: { uT: { value: null } }, depthTest: false, depthWrite: false });
  }
  texMat(c) { c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); return new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); }
  casters(cam, target) {
    const r = this.r, S = this.scene; r.setRenderTarget(target); r.clear(); cam.layers.set(4); S.overrideMaterial = this.depthMat; r.render(S, cam); S.overrideMaterial = null;
    const sw = []; for (const m of this.leafy || []) if (m.visible) { sw.push([m, m.material]); m.material = this.leafMat(m); } if (sw.length) { cam.layers.set(5); r.render(S, cam); for (const [m, q] of sw) m.material = q; }
  }
  // A straight-down photograph of the island, used for the maps
  aerial(x0, z0, size, N) {
    const r = this.r, t = new T.WebGLRenderTarget(N, N, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), h = size / 2, c = new T.OrthographicCamera(-h, h, h, -h, 1, 600); c.up.set(0, 0, -1); c.position.set(x0 + h, 300, z0 + h); c.lookAt(x0 + h, 0, z0 + h); c.updateMatrixWorld(); c.layers.enable(3); U.uSunV.value.copy(SUN).transformDirection(c.matrixWorldInverse.copy(c.matrixWorld).invert()); this.nearShadow(new V3(x0 + h, 0, z0 + h), new V3()); this.sAt = null; r.setRenderTarget(this.dRT); r.clear(); const rf = U.uReflOn.value; U.uReflOn.value = 0; r.setRenderTarget(t); r.setClearColor(0, 1); r.clear(); r.render(this.scene, c); r.setClearColor(0, 0); U.uReflOn.value = rf;
    const p = new Float32Array(N * N * 4), cv = document.createElement('canvas'); r.readRenderTargetPixels(t, 0, 0, N, N, p); t.dispose(); r.setRenderTarget(null); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N), d = im.data; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = ((N - 1 - j) * N + i) * 4, q = (j * N + i) * 4; for (let k = 0; k < 3; k++) { let v = 1 - Math.exp(-Math.max(0, p[s + k]) * 1.15); d[q + k] = 255 * Math.pow(v, .5); } d[q + 3] = 255; } x.putImageData(im, 0, 0); return cv;
  }
  bakeFar() { this.casters(this.fCam, this.fRT); this.sAt = null; }
  // Which slice of the redraw each shadow caster belongs to, balanced by triangle count.
  slices() {
    const K = this.sK = 7, load = new Array(K).fill(0), L = []; this.scene.traverse(o => { if (o.isMesh && (o.layers.mask & 16)) L.push([o, (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) * (o.isInstancedMesh ? o.count : 1)]); }); L.sort((a, b) => b[1] - a[1]);
    for (const [o, n] of L) { let k = 0; for (let i = 1; i < K; i++) if (load[i] < load[k]) k = i; load[k] += n; o.layers.mask &= ~(((1 << K) - 1) << 16); o.layers.enable(16 + k); } this.sN = L.length;
  }
  aimShadow(f, dir) { const t = new V3(f.x + dir.x * 12, this.groundAt ? this.groundAt(f.x, f.z) : f.y, f.z + dir.z * 12), c = this.sCam, tx = 100 / 3072; c.position.copy(t).addScaledVector(SUN, 130); c.lookAt(t); c.updateMatrixWorld(); const l = new V3().applyMatrix4(c.matrixWorldInverse.copy(c.matrixWorld).invert()); c.translateX(-(Math.round(l.x / tx) * tx - l.x)); c.translateY(-(Math.round(l.y / tx) * tx - l.y)); return { t, m: this.texMat(c) }; }
  finishShadow(J, RT, Z) {
    const g = this.r.getContext(), h = this.r.properties.get(RT.depthTexture).__webglTexture; const cmp = v => { this.r.state.activeTexture(g.TEXTURE0); this.r.state.bindTexture(g.TEXTURE_2D, h); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, v ? g.COMPARE_REF_TO_TEXTURE : g.NONE); const q = v ? g.LINEAR : g.NEAREST; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, q); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, q); }; cmp(false); this.pZ.uniforms.uT.value = RT.depthTexture; this.fs(this.pZ, Z); cmp(true); U.uSMat.value.copy(J.m); U.uSSm.value = RT.depthTexture; U.uSSz.value = Z.texture; this.sAt = J.t;
  }
  leafMat(m) { return m.userData.depth ||= new T.MeshBasicMaterial({ map: m.material.map, alphaTest: .42, colorWrite: false, side: T.DoubleSide }); }
  nearShadow(f, dir) {
    if (this.groundAt && f.y - this.groundAt(f.x, f.z) > 90 && this.sAt) return false; const far = this.sAt ? Math.hypot(this.sAt.x - f.x - dir.x * 12, this.sAt.z - f.z - dir.z * 12) : 1e9;
    if (far > 34) { const J = this.aimShadow(f, dir); this.sJob = null; this.casters(this.sCam, this.sRT); this.finishShadow(J, this.sRT, this.sZ); this.slices(); return true; }
    if (!this.sJob) { if (far < 7) return false; this.sJob = { ...this.aimShadow(f, dir), k: 0 }; }
    const J = this.sJob, r = this.r, S = this.scene, c = this.sCam, L = (this.leafy || []), K = this.sK; r.setRenderTarget(this.sRT2); if (J.k === 0) r.clear();
    if (J.k < K) { c.layers.set(16 + J.k); S.overrideMaterial = this.depthMat; r.render(S, c); S.overrideMaterial = null; }
    else if (J.k < K + L.length) { const m = L[J.k - K]; if (m.visible) { const q = m.material; m.material = this.leafMat(m); const o = m.layers.mask; m.layers.enable(30); c.layers.set(30); r.render(S, c); m.layers.mask = o; m.material = q; } }
    else { this.finishShadow(J, this.sRT2, this.sZ2);[this.sRT, this.sRT2] = [this.sRT2, this.sRT];[this.sZ, this.sZ2] = [this.sZ2, this.sZ]; this.sJob = null; return true; }
    J.k++; return false;
  }
  buildPasses() {
    const N = null, u = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && v.value !== undefined ? v : { value: v }]));
    const cam = this.cu = { uD: { value: N }, uIP: { value: new T.Matrix4() }, uP: { value: new T.Matrix4() }, uCW: { value: new T.Matrix4() }, uCP: { value: new V3() }, uNF: { value: new T.Vector2() }, uF: { value: 0 } };
    const DEPTH = `uniform sampler2D uD;uniform mat4 uIP,uP,uCW;uniform vec3 uCP;uniform vec2 uNF;varying vec2 vUv;
      vec3 vpos(vec2 uv){float d=textureLod(uD,uv,0.).r;vec4 p=uIP*vec4(vec3(uv,d)*2.-1.,1.);return p.xyz/p.w;}
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
    this.pAO = pass(DEPTH + `uniform vec2 uR;
      void main(){vec3 p=vpos(vUv);if(-p.z>160.){gl_FragColor=vec4(1.);return;}
      vec2 t=uR;vec3 px=vpos(vUv+vec2(t.x,0.))-p,nx=p-vpos(vUv-vec2(t.x,0.)),py=vpos(vUv+vec2(0.,t.y))-p,ny=p-vpos(vUv-vec2(0.,t.y));
      vec3 dx=abs(px.z)<abs(nx.z)?px:nx,dy=abs(py.z)<abs(ny.z)?py:ny;vec3 n=normalize(cross(dx,dy)),v=normalize(-p);
      float rad=1.05,sr=clamp(rad*uP[1][1]*.5/-p.z,.004,.22);ivec2 q_=ivec2(gl_FragCoord.xy);float j=float((((q_.x+q_.y)&3)<<2)+(q_.x&3))/16.,j2=float((q_.y-q_.x)&3)/4.+.125,vis=0.;
      for(float s=0.;s<3.;s++){float a=(s+j)*1.0472;vec2 d=vec2(cos(a),sin(a));vec2 du=d*vec2(uP[0][0]/uP[1][1],1.)*sr;
        vec3 dv=vec3(d,0.);vec3 od=dv-dot(dv,v)*v;vec3 ax=normalize(cross(dv,v));vec3 pn=n-ax*dot(n,ax);float ln=length(pn);float cg=clamp(dot(pn,v)/max(ln,1e-4),-1.,1.);float g=sign(dot(od,pn))*acos(cg);
        float h1=-1.,h2=-1.;
        for(float i=1.;i<=5.;i++){float o=(i-1.+j2)/5.;o=o*o+.012;vec3 a1=vpos(vUv+du*o)-p,a2=vpos(vUv-du*o)-p;float l1=length(a1),l2=length(a2);
          h1=max(h1,mix(-1.,dot(a1/l1,v),clamp(1.6-l1/rad*1.6,0.,1.)));h2=max(h2,mix(-1.,dot(a2/l2,v),clamp(1.6-l2/rad*1.6,0.,1.)));}
        float a1=-acos(clamp(h2,-1.,1.)),a2=acos(clamp(h1,-1.,1.));a1=g+max(a1-g,-1.5708);a2=g+min(a2-g,1.5708);
        vis+=ln*.25*((-cos(2.*a1-g)+cg+2.*a1*sin(g))+(-cos(2.*a2-g)+cg+2.*a2*sin(g)));}
      gl_FragColor=vec4(clamp(vis/3.,0.,1.));}`, u({ ...cam, uR: new T.Vector2() }));
    this.pDep = pass(DEPTH + `void main(){gl_FragColor=vec4(min(-vpos(vUv).z,60000.));}`, u({ ...cam }));
    this.pBlur = pass(DEPTH + `uniform sampler2D uT;uniform vec2 uR;uniform float uW;float ld(vec2 u){return vpos(u).z;}
      void main(){float z=ld(vUv);vec4 s=vec4(0.);float w=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=vUv+(vec2(x,y)+.5)*uR*uW;float k=exp(-abs(ld(q)-z)*(6./max(1.,-z*.15)))+1e-4;s+=textureLod(uT,q,0.)*k;w+=k;}gl_FragColor=s/w;}`, u({ ...cam, uT: N, uR: new T.Vector2(), uW: 1 }));
    this.pVol = pass(DEPTH + `uniform highp sampler2DShadow uSSm,uFSm;uniform highp sampler3D uG0;uniform mat4 uSMat,uFMat;uniform vec3 uSunW,uSunC,uGMin,uGInv;uniform float uN,uTime,uF;uniform sampler2D uNoise;uniform vec4 uFlash2;uniform vec3 uFlashC2;
      void main(){vec3 p=vpos(vUv);float dist=length(p);vec3 rd=normalize((uCW*vec4(p,0.)).xyz);float md=min(dist,62.);float st=md/uN,j=fract(uF*.618+float((int(gl_FragCoord.x)&3)*4+(((int(gl_FragCoord.y)&3)*7+(int(gl_FragCoord.x)&3)*2)&3))/16.+float(int(gl_FragCoord.y)&3)*.31);
      float mu=dot(rd,uSunW);float ph=.0796*(1.-.55)/pow(1.+.55-2.*sqrt(.55)*mu*.9,1.5)*1.6+.035;vec3 acc=vec3(0.);float tr=1.;
      for(float i=0.;i<uN;i++){float t=(i+j)*st;vec3 w=uCP+rd*t;float n=texture2D(uNoise,w.xz*.018+vec2(uTime*.006,w.y*.03)).r;
        float den=(.00032+.0005*exp(-max(w.y+.4,0.)*.20))*(.35+1.3*n);vec3 c=(uSMat*vec4(w,1.)).xyz;float s=1.;if(all(greaterThan(c,vec3(0.)))&&all(lessThan(c,vec3(1.))))s=texture(uSSm,vec3(c.xy,c.z-.0006));else{c=(uFMat*vec4(w,1.)).xyz;s=texture(uFSm,vec3(c.xy,c.z-.0008));}
        vec3 q=(w-uGMin)*uGInv;vec3 amb=all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.)))?texture(uG0,q).rgb:vec3(.44,.55,.70);
        float e=exp(-den*st);acc+=tr*(1.-e)*(uSunC*s*ph*1.35+amb*.62);tr*=e;}
      // aerial perspective beyond the marched range
      float far=max(0.,dist-62.);float dz=step(.99999,textureLod(uD,vUv,0.).r);float fa=(1.-exp(-far*.00050))*(1.-dz);vec3 hz=mix(vec3(.36,.47,.58),vec3(.86,.82,.74),pow(max(mu,0.),5.));acc+=tr*fa*hz*.95;tr*=1.-fa;
      gl_FragColor=vec4(acc,tr);}`, u({ ...cam, uSSm: U.uSSm, uFSm: U.uFSm, uFMat: U.uFMat, uG0: U.uG0, uSMat: U.uSMat, uSunW: U.uSunW, uSunC: U.uSunC, uGMin: U.uGMin, uGInv: U.uGInv, uN: 20, uTime: U.uTime, uNoise: U.uNoise, uFlash2: U.uFlash2, uFlashC2: U.uFlashC2 }));
    this.pComp = pass(DEPTH + `uniform sampler2D uC,uA,uV;uniform float uAO,uSc,uWet,uTime;uniform vec2 uR;uniform vec3 uLens;uniform sampler2D uNoise;
      void main(){vec3 c=texture2D(uC,vUv).rgb;if(uSc>.01){float ml=smoothstep(uLens.z*.97,uLens.z*1.05,length((vUv-uLens.xy)*vec2(uR.y/uR.x,1.))),k=uSc*.34*ml;if(k>0.){vec3 s=c;for(float i=0.;i<18.;i++){float r=sqrt((i+.5)/18.),t=i*2.39996;s+=min(texture2D(uC,vUv+vec2(cos(t),sin(t))*r*uR*26.*k).rgb,vec3(8.));}c=s/19.*mix(1.,.62,uSc*ml);}}float a=uAO>0.?texture2D(uA,vUv).r:1.;float l=dot(c,vec3(.3,.59,.11));float dz=step(.99999,texture2D(uD,vUv).r);
      a=mix(a,1.,max(dz,clamp(l*.28,0.,.72)));c*=mix(vec3(a),vec3(1.),vec3(.10,.05,.0)*(1.-a));vec4 v=texture2D(uV,vUv);if(uWet<-900.)c=c*v.a+v.rgb;else{vec3 P=vpos(vUv),rd=(uCW*vec4(P,0.)).xyz;float D=length(P);vec3 q=uCP+rd;rd/=max(D,1e-3);if(q.y>uWet&&rd.y>1e-3)D=min(D,(uWet-uCP.y)/rd.y);if(q.y<uWet-.05&&D<40.){vec3 nq=normalize(cross(dFdx(q),dFdy(q)));vec2 cp=q.xz;float ca=1.-abs(texture2D(uNoise,cp*.16+uTime*.012).r+texture2D(uNoise,cp*.13-vec2(uTime*.010,-uTime*.007)).g-1.);c*=1.+(pow(ca,14.)*1.9-.2)*abs(nq.y)*exp(-(uWet-q.y)*.35)*exp(-D*.05);}float sf=exp(-max(uWet-uCP.y,0.)*.16);vec3 fg=vec3(.037,.066,.057)*(.55+.45*sf)*(1.+.9*max(rd.y,0.)+.9*pow(max(rd.y,0.),4.));c=c*exp(-D*vec3(.27,.13,.145))*vec3(.84,.96,.92)+fg*(1.-exp(-D*.17));}
      gl_FragColor=vec4(min(c,vec3(60.)),1.);}`, u({ ...cam, uC: N, uA: N, uV: N, uAO: 1, uSc: 0, uWet: -999, uTime: U.uTime, uNoise: U.uNoise, uR: new T.Vector2(), uLens: new T.Vector3(.5, .5, 1) }));
    // The weapon in the player's hands goes over the finished frame at full sharpness; what is close to the eye falls out of focus when aiming.
    this.pMix = pass(`uniform sampler2D uC,uGun;uniform float uAds;uniform vec2 uR;varying vec2 vUv;void main(){vec3 c=texture2D(uC,vUv).rgb;vec4 g=texture2D(uGun,vUv);
      if(uAds>.01){vec4 s=g;float n=1.;for(float i=0.;i<10.;i++){float r=sqrt((i+.5)/10.),t=i*2.39996;vec2 o=vec2(cos(t),sin(t))*r*uR*uAds*(smoothstep(.10,.62,length((vUv-vec2(.5,.42))*vec2(1.25,1.))));s+=texture2D(uGun,vUv+o*7.);n++;}g=s/n;}
      gl_FragColor=vec4(min(c*(1.-g.a)+g.rgb,vec3(60.)),1.);}`, u({ uC: N, uGun: N, uAds: 0, uR: new T.Vector2() }));
    // Temporal anti-aliasing: jittered frames accumulate along the camera's motion; a colour box around each pixel rejects stale history.
    this.pTAA = pass(DEPTH + `uniform sampler2D uC,uH;uniform vec2 uR,uI,uJ;uniform mat4 uPM,uCM;uniform float uOk,uBody,uBW;
      vec3 Y(vec3 c){c=c/(1.+max(c.r,max(c.g,c.b)));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
      vec3 Z(vec3 y){vec3 c=vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z);c=clamp(c,0.,.985);return c/(1.-max(c.r,max(c.g,c.b)));}
      vec3 H(vec2 u){vec2 p=u/uR,c=floor(p-.5)+.5,f=p-c,f2=f*f,f3=f2*f;vec2 w0=-.5*f3+f2-.5*f,w1=1.5*f3-2.5*f2+1.,w2=-1.5*f3+2.*f2+.5*f,w3=.5*f3-.5*f2,w12=w1+w2,t0=(c-1.)*uR,t3=(c+2.)*uR,t12=(c+w2/w12)*uR;
        vec4 r=vec4(textureLod(uH,vec2(t12.x,t0.y),0.).rgb,1.)*(w12.x*w0.y)+vec4(textureLod(uH,vec2(t0.x,t12.y),0.).rgb,1.)*(w0.x*w12.y)+vec4(textureLod(uH,t12,0.).rgb,1.)*(w12.x*w12.y)+vec4(textureLod(uH,vec2(t3.x,t12.y),0.).rgb,1.)*(w3.x*w12.y)+vec4(textureLod(uH,vec2(t12.x,t3.y),0.).rgb,1.)*(w12.x*w3.y);return max(r.rgb/r.a,0.);}
      vec3 clipBox(vec3 h,vec3 m,vec3 s){vec3 d=h-m,a=abs(d/max(s,vec3(1e-4)));float k=max(a.x,max(a.y,a.z));return k>1.?m+d/k:h;}
      void main(){if(uOk<.5){gl_FragColor=vec4(Z(Y(texture2D(uC,vUv).rgb)),1.);return;}vec2 ip=vUv/uI,ib=floor(ip)+.5;float conf=0.;
        float dm=1.;vec2 du=vUv;vec3 m1=vec3(0.),m2=vec3(0.),cw=vec3(0.);float w=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 t=ib+vec2(x,y),q=t*uI;vec3 s=Y(textureLod(uC,q,0.).rgb);m1+=s;m2+=s*s;vec2 o=(t+uJ-ip)*uI/uR;float k=exp(-1.75*dot(o,o))+1e-5;cw+=s*k;w+=k;conf=max(conf,k);float d=textureLod(uD,q,0.).r;if(d<dm){dm=d;du=q;}}
        m1/=9.;m2/=9.;vec3 sg=sqrt(max(m2-m1*m1,0.));cw/=w;vec4 p=uIP*vec4(vec3(du,dm)*2.-1.,1.);p/=p.w;vec4 a=uCM*p,b=uPM*p;vec2 v=(a.xy/a.w-b.xy/b.w)*.5;
        vec2 hu=vUv-v;if(hu.x<0.||hu.y<0.||hu.x>1.||hu.y>1.){gl_FragColor=vec4(Z(cw),1.);return;}
        vec3 h=Y(H(hu));float sp=length(v/uR);if(uBody>0.&&abs(-p.z-uBody)<uBW&&sp>.5){vec3 h2=Y(textureLod(uH,vUv,0.).rgb);vec3 e1=abs(h-m1),e2=abs(h2-m1);if(e2.x+e2.y+e2.z<e1.x+e1.y+e1.z){h=h2;sp=.5;}}
        float g=mix(1.35,.85,clamp(sp*.05,0.,1.));vec3 hc=clipBox(h,m1,sg*g+.004);float k=mix(.075,.16,clamp(sp*.04,0.,1.));k=mix(k,.30,clamp(length(hc-h)*2.2,0.,1.));k*=mix(.22,1.,smoothstep(.05,.75,conf));
        float wc=k/(1.+cw.x*1.5),wh=(1.-k)/(1.+hc.x*1.5);gl_FragColor=vec4(Z((cw*wc+hc*wh)/(wc+wh)),1.);}`, u({ ...cam, uC: N, uH: N, uR: new T.Vector2(), uI: new T.Vector2(), uJ: new T.Vector2(), uPM: new T.Matrix4(), uCM: new T.Matrix4(), uOk: 0, uBody: 0, uBW: 1.1 }));
    this.pDown = pass(`uniform sampler2D uT;uniform vec2 uR;uniform float uK;varying vec2 vUv;vec3 S(float x,float y){vec3 c=texture2D(uT,vUv+vec2(x,y)*uR).rgb;return uK>0.?c/(1.+max(c.r,max(c.g,c.b))*.08):c;}
      void main(){vec3 c=S(0.,0.)*.125+(S(-2.,2.)+S(2.,2.)+S(-2.,-2.)+S(2.,-2.))*.03125+(S(0.,2.)+S(-2.,0.)+S(2.,0.)+S(0.,-2.))*.0625+(S(-1.,1.)+S(1.,1.)+S(-1.,-1.)+S(1.,-1.))*.125;gl_FragColor=vec4(max(c,0.),1.);}`, u({ uT: N, uR: new T.Vector2(), uK: 0 }));
    this.pUp = pass(`uniform sampler2D uT,uB;uniform vec2 uR;uniform float uK;varying vec2 vUv;vec3 S(float x,float y){return texture2D(uT,vUv+vec2(x,y)*uR).rgb;}
      void main(){vec3 c=(S(-1.,1.)+S(1.,1.)+S(-1.,-1.)+S(1.,-1.)+2.*(S(0.,1.)+S(-1.,0.)+S(1.,0.)+S(0.,-1.))+4.*S(0.,0.))/16.;gl_FragColor=vec4(mix(texture2D(uB,vUv).rgb,c,uK),1.);}`, u({ uT: N, uB: N, uR: new T.Vector2(), uK: .6 }));
    this.pExp = pass(`uniform sampler2D uT,uP;uniform float uK;void main(){float s=0.;for(float x=0.;x<5.;x++)for(float y=0.;y<5.;y++){vec2 q=(vec2(x,y)+.5)/5.;float w=1.-.7*length(q-.5);s+=w*log(max(dot(textureLod(uT,q,0.).rgb,vec3(.3,.59,.11)),1e-3));}
      float l=exp(s/15.4);float t=clamp(.30/(l+.038),.28,4.6);float p=texture2D(uP,vec2(.5)).r;gl_FragColor=vec4(p<=0.?t:mix(p,t,uK));}`, u({ uT: N, uP: N, uK: 1 }));
    this.e0 = rt(1, 1); this.e1 = rt(1, 1);
    this.pFinal = pass(`uniform sampler2D uC,uB,uE,uNoise;uniform vec2 uR;uniform float uT,uHurt,uLow,uFlash,uFade,uSat,uStorm;varying vec2 vUv;
      vec3 agx(vec3 v){const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
        v=m*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 x2=v*v,x4=x2*x2;
        v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
        float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.42))*vec3(1.01,1.0,.985)*1.04;l=dot(v,vec3(.2126,.7152,.0722));v=l+(v-l)*1.30;
        const mat3 i=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return clamp(i*v,0.,1.);}
      vec3 S(vec2 u){return texture2D(uC,u).rgb;}
      void main(){vec2 d=vUv-.5;float r2=dot(d,d);vec2 ca=d*r2*(.0006+.02*uHurt);vec3 c=vec3(S(vUv+ca).r,S(vUv).g,S(vUv-ca).b);
        vec3 nb=(S(vUv+vec2(uR.x,0.))+S(vUv-vec2(uR.x,0.))+S(vUv+vec2(0.,uR.y))+S(vUv-vec2(0.,uR.y)))*.25;vec3 k=c/(1.+c)-nb/(1.+nb);c=max(c+k*(1.+c)*.55,0.);
        vec3 b=texture2D(uB,vUv).rgb;c=mix(c,b,.055)+max(b-1.6,0.)*.05;c*=texture2D(uE,vec2(.5)).r;c+=uFlash;
        float vg=1.-smoothstep(.12,.95,r2*1.7)*.62;c*=vg;c=agx(c);
        float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,uSat*(1.-.55*uLow));c=mix(c,c*c*(3.-2.*c),.18);
        c=mix(c,vec3(l)*vec3(.62,.80,1.22)+vec3(.0,.012,.04),uStorm*.55);
        float bv=smoothstep(.10,.62,r2+.08*texture2D(uNoise,vUv*1.3).r);c=mix(c,c*vec3(.72,.10,.07)+vec3(.05,0.,0.),bv*clamp(uHurt*.9+uLow*.75,0.,.92));
        c=max((c-.055)/.945,0.);float g=fract(sin(dot(gl_FragCoord.xy+fract(uT)*517.,vec2(12.9898,78.233)))*43758.5453)-.5;c+=g*(.030-.018*l);gl_FragColor=vec4(c*uFade,dot(c,vec3(.3,.59,.11)));}`, u({ uC: N, uB: N, uE: N, uNoise: U.uNoise, uR: new T.Vector2(), uT: 0, uHurt: 0, uLow: 0, uFlash: 0, uFade: 1, uSat: 1, uStorm: 0 }));
    this.pFX = pass(`uniform sampler2D uT;uniform vec2 uR;varying vec2 vUv;
      void main(){vec4 m=texture2D(uT,vUv);float n=textureOffset(uT,vUv,ivec2(0,1)).a,s=textureOffset(uT,vUv,ivec2(0,-1)).a,e=textureOffset(uT,vUv,ivec2(1,0)).a,w=textureOffset(uT,vUv,ivec2(-1,0)).a;
      float mx=max(max(n,s),max(max(e,w),m.a)),mn=min(min(n,s),min(min(e,w),m.a)),r=mx-mn;if(r<max(.045,mx*.125)){gl_FragColor=vec4(m.rgb,1.);return;}
      vec2 d=vec2(-((n+w)-(s+e)),((n+s)-(e+w)));d=vec2(-(n+n)+(s+s),(e+e)-(w+w));d=vec2(d.x,d.y);float q=1./(min(abs(d.x),abs(d.y))+.02);d=clamp(d*q,-6.,6.)*uR;
      vec3 a=.5*(texture2D(uT,vUv+d*(1./3.-.5)).rgb+texture2D(uT,vUv+d*(2./3.-.5)).rgb),b=a*.5+.25*(texture2D(uT,vUv-d*.5).rgb+texture2D(uT,vUv+d*.5).rgb);float lb=dot(b,vec3(.3,.59,.11));
      gl_FragColor=vec4(lb<mn||lb>mx?a:b,1.);}`, u({ uT: N, uR: new T.Vector2() }));
  }
  fs(p, target) { fsMesh.material = p; this.r.setRenderTarget(target); this.r.render(fsScene, fsCam); }
  // Mirror the camera across the ground plane for puddles.
  renderReflection() {
    const c = this.cam, m = this.mirror, r = this.r; const f = new V3(), u = new V3(), p = new V3(); c.updateMatrixWorld(); p.setFromMatrixPosition(c.matrixWorld); f.set(0, 0, -1).transformDirection(c.matrixWorld); u.set(0, 1, 0).transformDirection(c.matrixWorld);
    p.y = -p.y; f.y = -f.y; u.y = -u.y; m.up.copy(u).negate(); const z = f.clone().negate(), y = u.clone(), x = new V3().crossVectors(y, z); m.matrixWorld.makeBasis(x, y, z).setPosition(p); m.matrixWorldInverse.copy(m.matrixWorld).invert(); m.projectionMatrix.copy(c.projectionMatrix); m.projectionMatrixInverse.copy(c.projectionMatrixInverse);
    // oblique near plane at y = 0
    const pl = new T.Plane(new V3(0, 1, 0), .012).applyMatrix4(m.matrixWorldInverse), cl = new T.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = m.projectionMatrix.elements, q = new T.Vector4();
    q.x = (Math.sign(cl.x) + e[8]) / e[0]; q.y = (Math.sign(cl.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; cl.multiplyScalar(2 / cl.dot(q)); e[2] = cl.x; e[6] = cl.y; e[10] = cl.z + 1; e[14] = cl.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert(); m.layers.set(0); m.matrixWorldAutoUpdate = false;
    const on = U.uReflOn.value, cur = U.uRefl.value; U.uReflOn.value = 0; U.uRefl.value = this.black || (this.black = tex1(0, 0, 0, 0)); U.uSunV.value.copy(SUN).transformDirection(m.matrixWorldInverse);
    r.setRenderTarget(this.refl); r.clear(); r.render(this.scene, m); U.uReflOn.value = on; U.uRefl.value = cur;
  }
  touch() { const r = this.r, t = rt(32, 32, { depthBuffer: true }), c = this.cam.clone(); c.layers.mask = this.cam.layers.mask; c.aspect = 1; c.updateProjectionMatrix(); r.setRenderTarget(t); r.clear(); r.render(this.scene, c); r.setRenderTarget(null); t.dispose(); }
  render(dt, focus) {
    const r = this.r, q = this.q, c = this.cam, cu = this.cu, w = this.w, h = this.h; r.info.reset(); this.time += dt; U.uTime.value += dt; this.frame = (this.frame || 0) + 1;
    const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, ji = this.frame % 16 + 1, jx = hal(ji, 2) - .5, jy = hal(ji, 3) - .5; U.uJit.value = this.frame % 32; c.updateMatrixWorld(); const PJ = c.projectionMatrix, P0 = this.P0 ||= new T.Matrix4(); P0.copy(PJ); c.matrixWorldInverse.copy(c.matrixWorld).invert(); const VP = (this.VP ||= new T.Matrix4()).multiplyMatrices(P0, c.matrixWorldInverse); if (q.taa !== 0) { PJ.elements[8] += jx * 2 / w; PJ.elements[9] += jy * 2 / h; c.projectionMatrixInverse.copy(PJ).invert(); }
    this.scene.updateMatrixWorld(); this.gunScene.updateMatrixWorld(); this.scene.matrixWorldAutoUpdate = this.gunScene.matrixWorldAutoUpdate = false;
    // moving shadows around the player
    const f = focus || c.position, texel = 44 / 2048, d = this.dCam; const fw = new V3(0, 0, -1).applyQuaternion(c.quaternion); fw.y = 0; this.nearShadow(f, fw.normalize()); const tgt = new V3(f.x + fw.x * 9, f.y, f.z + fw.z * 9); d.position.copy(tgt).addScaledVector(SUN, 60); d.lookAt(tgt); d.updateMatrixWorld();
    const lp = tgt.clone().applyMatrix4(d.matrixWorldInverse.copy(d.matrixWorld).invert()); const sx = Math.round(lp.x / texel) * texel - lp.x; d.translateX(-sx); U.uDMat.value.copy(this.texMat(d));
    this.scene.overrideMaterial = this.dynMat; r.setRenderTarget(this.dRT); r.clear(); r.render(this.scene, d); this.scene.overrideMaterial = null;
    const inHarbor = this.refl && c.position.x > -50 && c.position.z > -62 && c.position.y < 14; U.uReflOn.value = inHarbor ? 1 : 0; if (inHarbor) this.renderReflection();
    U.uSunV.value.copy(SUN).transformDirection(c.matrixWorldInverse);
    WU.uPC.value = this.h0.texture; WU.uPD.value = this.dep.texture; if (this.pVP) WU.uPVP.value.copy(this.pVP); WU.uSR.value = this.hOk && this.depOk && !this.cut && q.ssr !== 0 ? 1 : 0;
    r.setRenderTarget(this.main); r.clear(); r.render(this.scene, c); WU.uSR.value = 0;
    this.gunCam.position.copy(c.position); this.gunCam.quaternion.copy(c.quaternion); if (this.gunDbg) this.gunDbg(this.gunCam); this.gunCam.updateMatrixWorld(); U.uSunV.value.copy(SUN).transformDirection(this.gunCam.matrixWorldInverse);
    const hands = this.gunScene.visible; if (hands) { r.setRenderTarget(this.gun); r.setClearColor(0, 0); r.clear(); r.render(this.gunScene, this.gunCam); }
    this.scene.matrixWorldAutoUpdate = this.gunScene.matrixWorldAutoUpdate = true;
    cu.uD.value = this.main.depthTexture; cu.uIP.value.copy(c.projectionMatrixInverse); cu.uP.value.copy(c.projectionMatrix); cu.uCW.value.copy(c.matrixWorld); cu.uCP.value.copy(c.position); cu.uF.value = this.frame;
    const hr = new T.Vector2(2 / w, 2 / h); this.fs(this.pDep, this.dep); this.depOk = 1;
    if (q.ao) { this.pAO.uniforms.uR.value.copy(hr); this.fs(this.pAO, this.ao0); const b = this.pBlur.uniforms; b.uT.value = this.ao0.texture; b.uR.value.copy(hr); b.uW.value = 1; this.fs(this.pBlur, this.ao1); }
    this.pVol.uniforms.uN.value = q.vol; this.fs(this.pVol, this.vol0); { const b = this.pBlur.uniforms; b.uT.value = this.vol0.texture; b.uR.value.copy(hr); b.uW.value = 1.6; this.fs(this.pBlur, this.vol1); }
    const k = this.pComp.uniforms; k.uC.value = this.main.texture; k.uA.value = this.ao1.texture; k.uV.value = this.vol1.texture; k.uAO.value = q.ao; k.uSc.value = this.fx.scope || 0; k.uWet.value = this.fx.wet ?? -999; if (this.fx.lens) k.uLens.value.copy(this.fx.lens); k.uR.value.set(1 / h * h / w, 1 / h); this.fs(this.pComp, this.comp);
    const ta = this.pTAA.uniforms; ta.uC.value = this.comp.texture; ta.uH.value = this.h0.texture; ta.uR.value.set(1 / this.W, 1 / this.H); ta.uI.value.set(1 / w, 1 / h); ta.uJ.value.set(jx, jy); ta.uCM.value.copy(P0); ta.uPM.value.multiplyMatrices(this.pVP || VP, c.matrixWorld); ta.uOk.value = this.hOk && !this.cut ? 1 : 0; ta.uBody.value = this.bodyD || 0; ta.uBW.value = this.bodyW || 1.1; this.fs(this.pTAA, this.h1);[this.h0, this.h1] = [this.h1, this.h0]; this.hOk = true; this.cut = false; (this.pVP ||= new T.Matrix4()).copy(VP); PJ.copy(P0); c.projectionMatrixInverse.copy(P0).invert();
    let pic = this.h0; if (hands) { const m = this.pMix.uniforms; m.uC.value = this.h0.texture; m.uGun.value = this.gun.texture; m.uAds.value = this.fx.ads; m.uR.value.set(1 / this.W * this.W / this.w * .67, 1 / this.h * .67); this.fs(this.pMix, this.mix); pic = this.mix; }
    let src = pic; const dn = this.pDown.uniforms; for (let i = 0; i < this.bl.length; i++) { dn.uT.value = src.texture; dn.uR.value.set(1 / src.width, 1 / src.height); dn.uK.value = i === 0 ? 1 : 0; this.fs(this.pDown, this.bl[i][0]); src = this.bl[i][0]; }
    const up = this.pUp.uniforms; for (let i = this.bl.length - 2; i >= 0; i--) { up.uT.value = i === this.bl.length - 2 ? this.bl[i + 1][0].texture : this.bl[i + 1][1].texture; up.uB.value = this.bl[i][0].texture; up.uR.value.set(1 / this.bl[i + 1][0].width, 1 / this.bl[i + 1][0].height); up.uK.value = .66; this.fs(this.pUp, this.bl[i][1]); }
    const e = this.pExp.uniforms; e.uT.value = this.bl[4][0].texture; e.uP.value = this.e0.texture; e.uK.value = this.expReset ? 1 : 1 - Math.exp(-dt * 3.2); this.expReset = false; this.fs(this.pExp, this.e1);[this.e0, this.e1] = [this.e1, this.e0];
    const x = this.pFinal.uniforms, X = this.fx; x.uC.value = pic.texture; x.uB.value = this.bl[0][1].texture; x.uE.value = this.e0.texture; x.uR.value.set(1 / this.W, 1 / this.H); x.uT.value = this.time; x.uHurt.value = X.hurt; x.uLow.value = X.low; x.uFlash.value = X.flash; x.uFade.value = X.fade; x.uSat.value = X.sat; x.uStorm.value = X.storm || 0;
    this.fs(this.pFinal, this.ldr); this.srgb ||= pass('uniform sampler2D uT;varying vec2 vUv;void main(){gl_FragColor=texture2D(uT,vUv);}', { uT: { value: null } });
    const y = this.pFX.uniforms; y.uT.value = this.ldr.texture; y.uR.value.set(1 / this.W, 1 / this.H); this.fs(this.pFX, null);
  }
}
export { V3 };
