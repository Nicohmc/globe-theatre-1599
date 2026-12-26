// 材質與間接光。貼圖座標以公尺為單位，size 是一張貼圖代表的實際寬度。
import * as THREE from 'three';
const DEF = {
  '木': { t: 'rough_wood', size: .9, tint: [1.25, 1.0, .76], n: 1.0 }, '地板': { t: 'old_planks_02', size: 2, tint: [1.15, .98, .82], n: 1 },
  '舞台木': { t: 'weathered_brown_planks', size: 1.8, tint: [1.12, .98, .82], n: .9 }, '牆板': { t: 'dark_wooden_planks', size: 2, tint: [2.3, 1.65, 1.1], n: .9 },
  '灰泥': { t: 'beige_wall_002', nor: 'clay_plaster', size: 3, tint: [2.05, 2.05, 2.0], n: .6, grime: 1 }, '茅草': { t: 'reed_roof_04', size: 2.5, tint: [.80, .72, .60], n: 1.3 },
  '瓦': { t: 'clay_roof_tiles_03', size: 2.6, tint: [.92, .82, .76], n: 1 }, '土': { t: 'dirt_floor', size: 2.07, tint: [.66, .60, .50], n: 1, ground: 1 }, '溝土': { t: 'dirt_floor', size: 2.07, tint: [.42, .36, .27], n: 1, two: 1 },
  '中庭土': { t: 'dirt_floor', size: 2.07, tint: [.58, .55, .51], n: 1 }, '路': { t: 'brown_mud_dry', size: 1.3, tint: [.80, .73, .64], n: 1 },
  '帷幕': { t: 'quatrefoil_jacquard_fabric', size: .56, tint: [.72, .55, .5], n: .8, cloth: 1 }, '麻布': { t: 'rough_linen', size: .27, gray: [.62, .55, .42], n: .6, cloth: 1 },
  '藍布': { t: 'rough_linen', size: .27, gray: [.045, .075, .15], n: .6, cloth: 1 }, '綠布': { t: 'rough_linen', size: .27, gray: [.06, .10, .045], n: .6, cloth: 1 },
  '紅石': { img: 'marble_red', size: 1.1, rough: .38 }, '綠石': { img: 'marble_green', size: 1.1, rough: .4 }, '天界': { img: 'heavens', size: 1, rough: .75, clamp: 1, cloth: 1 },
  '金': { color: [.72, .46, .13], rough: .42, cloth: 1 }, '鐵': { color: [.045, .04, .036], rough: .55 }, '石': { t: 'medieval_blocks_02', size: 1.5, tint: [1.1, 1.02, .9], n: 1 },
  '燈心草': { color: [.30, .25, .12], rough: .9, cloth: 1 }, '樹': { color: [.085, .13, .04], rough: .95 }, '遠景': { img: 'facade', size: [8.2, 5.3], rough: 1, far: 1 }, '遠頂': { t: 'clay_roof_tiles_03', size: 2.6, tint: [.75, .66, .62], n: .6, far: 1 },
  '灰泥雙': { t: 'beige_wall_002', nor: 'clay_plaster', size: 3, tint: [2.05, 2.05, 2.0], n: .6, grime: 1, two: 1 }, '茅草雙': { t: 'reed_roof_04', size: 2.5, tint: [.80, .72, .60], n: 1.3, two: 1 },
  '磚': { t: 'medieval_red_brick', size: 2, tint: [1, .9, .82], n: 1 }, '鉛窗': { img: 'lattice', size: .42, rough: .22, two: 1, glass: 1 }, '招牌': { img: 'signs', size: 1, rough: .8, two: 1 },
  '樹皮': { t: 'bark_willow', size: 1, tint: [1.9, 1.7, 1.45], n: 1 }, '船木': { t: 'weathered_brown_planks', size: 1.8, tint: [.75, .6, .45], n: 1, two: 1, bob: 1 }, '帆': { t: 'rough_linen', size: .27, gray: [.42, .30, .19], n: .6, two: 1, bob: 1 },
  '旗': { t: 'rough_linen', size: .27, gray: [.62, .55, .42], n: .6, two: 1, flag: 1 },
  '溝水': { color: [.035, .04, .025], rough: .12, two: 1 }, '遠窗': { color: [.03, .03, .035], rough: .5 }, '鉛': { color: [.20, .21, .22], rough: .6 },
  '葉': { img: 'leaf_a', size: 1, rough: 1, leaf: 4.8 }, '柳葉': { img: 'leaf_b', size: 1, rough: 1, leaf: 4.4 }, '灌木葉': { img: 'leaf_a', size: 1, rough: 1, leaf: .3 }, '草': { img: 'tuft', size: 1, rough: 1, leaf: -1 }, '菜': { img: 'veg', size: 1, rough: .7, leaf: -1 },
};
export const uni = { uP0: { value: null }, uP1: { value: null }, uP2: { value: null }, uLo: { value: new THREE.Vector3() }, uSz: { value: new THREE.Vector3() }, uSky: { value: new THREE.Color() }, uGain: { value: 1.0 }, uQ0: { value: null }, uQ1: { value: null }, uQ2: { value: null }, uQLo: { value: new THREE.Vector3() }, uQSz: { value: new THREE.Vector3() }, uTime: { value: 0 } };
export const groundTex = {};

/** 把內建環境光換成烘焙的間接光體積；體積外用開闊天空估算 */
export function patch(m, grime = 0, d = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    if (d.ground) Object.assign(s.uniforms, groundTex);
    const leaf = d.leaf !== undefined;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uTime;')
      .replace('#include <beginnormal_vertex>', leaf ? `vec3 objectNormal=${d.leaf < 0 ? 'vec3(0.,1.,0.)' : `normalize(position-vec3(0.,${d.leaf.toFixed(2)},0.)+vec3(0.,.35,0.))`};` : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', d.flag ? '#include <begin_vertex>\n{ float q=clamp(uv.x/3.4,0.,1.); transformed+=normalize(vec3(normal.x,0.,normal.z)+1e-4)*(sin(uv.x*2.6-uTime*5.2)*.17+sin(uv.x*4.7-uTime*8.1+uv.y*2.)*.05)*q; transformed.y-=q*q*.12*(1.+sin(uTime*.7)); }' : d.bob ? '#include <begin_vertex>\n#ifdef USE_INSTANCING\n{ float s=instanceMatrix[3].x*.31+instanceMatrix[3].z*.17; float r=sin(uTime*.9+s)*.028,e=sin(uTime*.63+s*1.7)*.012; transformed.y+=transformed.z*r+transformed.x*e+sin(uTime*.8+s)*.035; transformed.z-=transformed.y*r; }\n#endif' : leaf ? `#include <begin_vertex>
{ vec3 ip=instanceMatrix[3].xyz; float k=${d.leaf < 0 ? 'position.y*.12' : 'position.y*.008'}; transformed.x+=sin(uTime*1.3+ip.x*.7+ip.z*.5+position.y)*k; transformed.z+=cos(uTime*1.1+ip.z*.6+position.x)*k; }` : '#include <begin_vertex>')
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 wp4=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp4=instanceMatrix*wp4;
#endif
vWp=(modelMatrix*wp4).xyz;`);
    if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
#define AXS 0.7489557
#define AXC 0.6626200
varying vec3 vWp; uniform float uTime; uniform highp sampler3D uP0,uP1,uP2,uQ0,uQ1,uQ2; uniform vec3 uQLo,uQSz; ${d.ground ? 'uniform sampler2D uSplat,uGrass,uGrassN,uMud,uMudN; uniform vec4 uSp;' : ''} uniform vec3 uLo,uSz,uSky; uniform float uGain;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
bool indoor(vec3 b){ // 劇場外牆以內，或樓梯塔裡面
  vec2 p=vec2(b.x*AXS+b.y*AXC,b.x*AXC-b.y*AXS); float r=length(p),a=atan(p.y,p.x);
  float f=mod(a+.1745329,.3490659)-.1745329; if(r*cos(f)<14.18) return true;
  float t=abs(a)-1.3962634; return r*cos(t)<17.42&&abs(r*sin(t))<2.24;
}
vec3 giAt(vec3 wp,vec3 n){
  vec3 b=vec3(wp.x,-wp.z,wp.y),bn=vec3(n.x,-n.z,n.y);
  vec3 open=uSky*(1.5+1.1*bn.z)+vec3(1.15,.95,.68)*(.5-.5*bn.z);
  vec3 q=(b+bn*.32-uLo)/uSz; if(!indoor(b-bn*.02)||b.z>9.9+smoothstep(9.,11.,length(b.xy))*2.7) {
    vec3 t=(b+bn*1.35-uQLo)/uQSz; vec3 m=min(t,1.-t); float w=smoothstep(0.,.05,min(min(m.x,m.y),m.z)); if(t.z<.12) { t.z=max(t.z,.07); w=smoothstep(0.,.05,min(m.x,m.y)); }
    if(w<=0.) return open*1.2; vec4 k=vec4(1.,bn); vec3 e=vec3(dot(texture(uQ0,t),k),dot(texture(uQ1,t),k),dot(texture(uQ2,t),k));
    return mix(open*1.2,max(e,vec3(.05))*1.3+.12,w);
  }
  vec4 k=vec4(1.,bn); vec3 e=vec3(dot(texture(uP0,q),k),dot(texture(uP1,q),k),dot(texture(uP2,q),k));
  return pow(max(e,vec3(.002)),vec3(.8))*5.2+vec3(.10,.092,.08);
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
${d.ground ? `float gR,gG; { vec2 su=vec2(vWp.x-uSp.x,-vWp.z-uSp.y)/uSp.zw; vec3 sp=vec3(0.); if(su.x>0.&&su.x<1.&&su.y>0.&&su.y<1.) sp=texture2D(uSplat,su).rgb;
  float nz=vn(vWp.xz*1.9)*.6+vn(vWp.xz*6.3)*.4; gR=smoothstep(.35,.65,sp.r+(nz-.5)*.45); gG=1.-smoothstep(.3,.7,max(sp.g,sp.r)+(nz-.5)*.6);
  vec3 gc=texture2D(uGrass,vWp.xz/2.).rgb*vec3(.44,.62,.30)*mix(.75,1.15,vn(vWp.xz*.07)); gc=mix(gc,gc*vec3(1.22,1.06,.78),smoothstep(.45,.8,vn(vWp.xz*.05+9.)));
  vec3 mc=texture2D(uMud,vWp.xz/1.7).rgb*vec3(.86,.78,.66)*mix(.7,1.1,vn(vWp.xz*.35));
  diffuseColor.rgb=mix(mix(diffuseColor.rgb,gc,gG),mc,gR); }` : ''}
${d.far ? 'diffuseColor.rgb*=mix(vec3(.55,.52,.48),vec3(1.05,1.,.92),h2(floor(vec2(vWp.x/8.7,vWp.z/11.))));' : ''}
{ float a=vn(vWp.xz*.55+vWp.y*.37)*.6+vn(vWp.xz*2.1+vWp.y*1.7)*.4; diffuseColor.rgb*=.80+.40*a;
  ${grime ? 'float g=vn(vec2(vWp.x+vWp.z,vWp.y*.35)*2.6); float low=1.-smoothstep(.2,1.9,vWp.y+g*.9); float st=smoothstep(.52,.95,vn(vec2((vWp.x-vWp.z)*3.1,vWp.y*.28))); diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.56,.44),low*.7); diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.79,.70),st*.6);' : ''} }`)
      .replace('#include <normal_fragment_maps>', d.ground ? `
  vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; mapN=mix(mapN,texture2D(uGrassN,vWp.xz/2.)*2.-1.,gG).xyz; mapN=mix(mapN,texture2D(uMudN,vWp.xz/1.7).xyz*2.-1.,gR); mapN.xy*=normalScale; normal=normalize(tbn*mapN);`.replace('texture2D(uGrassN,vWp.xz/2.)*2.-1.', 'texture2D(uGrassN,vWp.xz/2.).xyz*2.-1.') : '#include <normal_fragment_maps>')
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nirradiance+=giAt(vWp,inverseTransformDirection(normal,viewMatrix))*uGain;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec2 cp=(vWp.xz+vWp.y*.6)+uTime*vec2(2.4,-.9); float c=mix(.38,1.,smoothstep(.30,.52,vn(cp*.0085)*.68+vn(cp*.026+7.)*.32)); reflectedLight.directDiffuse*=c; reflectedLight.directSpecular*=c; }`);
  };
  m.customProgramCacheKey = () => 'gi' + grime + JSON.stringify([d.ground, d.leaf, d.far, d.flag, d.bob]); return m;
}
export async function loadMaterials(renderer, maxTex = 4096) {
  const L = new THREE.TextureLoader(), cache = new Map(), an = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (file, srgb, size, clamp) => {
    const k = file + size; if (cache.has(k)) return cache.get(k);
    const p = L.loadAsync(`tex/${file}.webp`).then(t => { const im = t.image, big = Math.max(im.width, im.height); if (big > maxTex && !clamp && big <= 2048 && !/^(signs|facade)$/.test(file)) { const c = document.createElement('canvas'), k = maxTex / big; c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); t.image = c; } t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; Array.isArray(size) ? t.repeat.set(1 / size[0], 1 / size[1]) : t.repeat.setScalar(1 / size); t.anisotropy = an; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; return t; });   // glTF 的 V 軸由上往下
    cache.set(k, p); return p;
  };
  const out = {}, raw = async f => { const t = await L.loadAsync('tex/' + f); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
  const [sp, g, gn, mu, mn] = await Promise.all([raw('splat.png'), tex('leafy_grass_diff', true, 1), tex('leafy_grass_nor', false, 1), tex('brown_mud_dry_diff', true, 1), tex('brown_mud_dry_nor', false, 1)]);
  Object.assign(groundTex, { uSplat: { value: sp }, uGrass: { value: g }, uGrassN: { value: gn }, uMud: { value: mu }, uMudN: { value: mn }, uSp: { value: new THREE.Vector4() } });
  await Promise.all(Object.entries(DEF).map(async ([k, d]) => {
    const m = new THREE[d.leaf !== undefined ? 'MeshLambertMaterial' : 'MeshStandardMaterial']({ ...(d.leaf !== undefined ? {} : { roughness: d.rough ?? 1, metalness: 0 }), side: d.cloth || d.two || d.leaf !== undefined ? THREE.DoubleSide : THREE.FrontSide });
    if (d.color) m.color.setRGB(...d.color);
    if (d.leaf !== undefined) m.color.setRGB(...(d.leaf < 0 ? [.80, .86, .46] : [1.0, .98, .56]));
    if (d.img) m.map = await tex(d.img, true, d.size, d.clamp);
    if (d.t) {
      if (d.gray) m.color.setRGB(...d.gray); else { m.map = await tex(d.t + '_diff', true, d.size); m.color.setRGB(...d.tint); }
      m.normalMap = await tex((d.nor ?? d.t) + '_nor', false, d.size); m.normalScale.setScalar(d.n);
      m.roughnessMap = await tex(d.t + '_arm', false, d.size);
    }
    if (d.leaf !== undefined) { m.alphaTest = .38; m.alphaToCoverage = true; }
    m.shadowSide = THREE.DoubleSide;                       // 預設只投影背面，薄牆的牆腳會漏光
    m.name = k; out[k] = patch(m, d.grime ?? 0, d);
  }));
  return out;
}
async function volume(name, slots, lo, sz) {
  const [j, buf] = await Promise.all([fetch(name + '.json').then(r => r.json()), fetch(name + '.bin.gz').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]);
  const [x, y, z] = j.n, len = x * y * z * 4, all = new Uint16Array(buf);
  slots.forEach((u, i) => { const t = new THREE.Data3DTexture(all.subarray(i * len, (i + 1) * len), x, y, z); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; u.value = t; });
  lo.value.set(...j.lo.map((v, i) => v - j.cell[i] / 2)); sz.value.set(...j.n.map((v, i) => v * j.cell[i]));   // 取樣點在格子中心，往外擴半格
  return { j, all, x, y };
}
export async function loadLight() {
  const [{ j, all, x, y }] = await Promise.all([volume('light', [uni.uP0, uni.uP1, uni.uP2], uni.uLo, uni.uSz), volume('light_town', [uni.uQ0, uni.uQ1, uni.uQ2], uni.uQLo, uni.uQSz)]);
  uni.uSky.value.setRGB(...j.sky);
  const f = THREE.DataUtils.fromHalfFloat;
  /** 某位置的平均亮度，用來模擬眼睛適應明暗 */
  j.at = (wx, wy, wz) => { const c = [wx, -wz, wy].map((v, i) => Math.round((v - j.lo[i]) / j.cell[i])); if (Math.hypot(wx, wz) > 18 || c.some((v, i) => v < 0 || v >= j.n[i])) return 1.6; return f(all[4 * (c[0] + x * (c[1] + y * c[2]))]); };
  return j;
}
