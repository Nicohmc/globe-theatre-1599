import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { Octree } from 'three/addons/math/Octree.js';
import { Capsule } from 'three/addons/math/Capsule.js';
import { loadMaterials, loadLight, patch, uni, groundTex } from './materials.js';
import { makeWater } from './water.js';
import { makePost } from './post.js';
import { makeTouch, isTouch } from './touch.js';
import { makeMap } from './map.js';
import { makeGuide } from './guide.js';
import { makeQuality } from './quality.js';
import { makeAudio } from './audio.js';
import { sunFog, makeSmoke, makeDust } from './effects.js';

const $ = id => document.getElementById(id);
let data, ready = false;
// 載入進度：數量會邊載邊增加，所以只往前不倒退
let pct = 0;
const progress = (p, s) => { pct = Math.max(pct, Math.round(p)); $('bar').firstChild.style.width = pct + '%'; $('bar').setAttribute('aria-valuenow', pct); $('st').textContent = `${s} ${pct}%`; };
THREE.DefaultLoadingManager.onProgress = (_, n, t) => { if (!ready) progress(Math.min(92, n / Math.max(t, 55) * 92), '載入中'); };
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;          // 場景靜止，陰影只算一次
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc3d0d6);
scene.fog = new THREE.Fog(0xc3d0d6, 120, 2100);
const camera = new THREE.PerspectiveCamera(68, 1, .08, 2500);
camera.rotation.order = 'YXZ';
// 夏日午後約三點：太陽在西南西、仰角約 48 度
const sun = new THREE.DirectionalLight(0xffffff, 1);
const az = THREE.MathUtils.degToRad(245), el = THREE.MathUtils.degToRad(48);
sun.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(300);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0002; sun.shadow.normalBias = .05;
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 20, far: 620 });
scene.add(sun, sun.target);
sunFog(sun.position);
const post = makePost(renderer), sunDir = sun.position.clone(), cell = new THREE.Vector2(NaN, NaN);
/** 陰影範圍跟著人走；走到新的 12 公尺格子才重算一次 */
function moveShadow() {
  const x = Math.round(P.pos.x / 12) * 12, z = Math.round(P.pos.z / 12) * 12; if (cell.x === x && cell.y === z) return;
  cell.set(x, z); sun.target.position.set(x, 0, z); sun.position.copy(sunDir).add(sun.target.position); renderer.shadowMap.needsUpdate = true;
}

const SKYROT = -2.107;                             // 讓天空照片的太陽對準模型的太陽
const EYE = 1.6, RAD = .28, STEP = .42, WALK = 1.9, RUN = 4.8, G = 9.8;
const world = new Octree();
const P = { pos: new THREE.Vector3(), vy: 0, ground: true, yaw: 0, pitch: 0, eyeY: 0 };
const cap = new Capsule(new THREE.Vector3(), new THREE.Vector3(), RAD);
const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
const OFF = [[0, 0], [.16, 0], [-.16, 0], [0, .16], [0, -.16]];

/** 腳下最高的地面；從可跨越的高度往下找 */
function groundAt(p) {
  let best = -Infinity;
  for (const [dx, dz] of OFF) {
    ray.origin.set(p.x + dx, p.y + STEP, p.z + dz);
    const h = world.rayIntersect(ray);
    if (h) best = Math.max(best, h.position.y);
  }
  return best;
}
/** 身體膠囊從可跨越高度以上開始，所以小階不擋路，牆會擋 */
function pushOut(p) {
  for (let k = 0; k < 4; k++) {
    cap.start.set(p.x, p.y + STEP + RAD + .02, p.z); cap.end.set(p.x, p.y + 1.45, p.z);
    const r = world.capsuleIntersect(cap);
    if (!r || r.depth < 1e-5) return;
    if (r.normal.y < -.6 && P.vy > 0) P.vy = 0;
    p.x += r.normal.x * r.depth; p.z += r.normal.z * r.depth;
    if (r.normal.y < -.6) { p.y += r.normal.y * r.depth; }
  }
}
function step(dt, vx, vz, jump) {
  const x0 = P.pos.x, z0 = P.pos.z;
  const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / .08)), h = dt / n, p = P.pos;
  if (jump && P.ground) { P.vy = 3.4; P.ground = false; }
  for (let i = 0; i < n; i++) {
    p.x += vx * h; p.z += vz * h; pushOut(p);
    const g = groundAt(p);
    if (P.ground && g > p.y - .45) { p.y = g; P.vy = 0; }
    else {
      P.ground = false; P.vy -= G * h; p.y += P.vy * h;
      if (P.vy <= 0 && p.y <= g) { p.y = g; P.vy = 0; P.ground = true; }
    }
  }
  P.speed = Math.hypot(p.x - x0, p.z - z0) / Math.max(dt, 1e-3);
  if (p.y < -12) go(data.spots[0]);
}

function go(s) {
  P.pos.fromArray(s.pos); P.pos.y += .02; P.vy = 0; P.ground = true; P.eyeY = s.pos[1];
  const d = new THREE.Vector3().fromArray(s.look).sub(new THREE.Vector3(s.pos[0], s.pos[1] + EYE, s.pos[2]));
  P.yaw = Math.atan2(-d.x, -d.z); P.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
}
const keys = new Set(), el0 = renderer.domElement;
const TURN = 1.7;                                 // 鍵盤轉向速度（弧度／秒）
const MOVE = ['AltLeft', 'AltRight', 'KeyQ', 'KeyE', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', e => { if (MOVE.includes(e.code) && (e.code !== 'Space' || document.pointerLockElement)) e.preventDefault(); keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let sound; const wake = () => sound?.start();
addEventListener('pointerdown', wake); addEventListener('keydown', e => { wake(); if (e.code === 'KeyM' && sound) label(sound.toggle()); });
const label = m => { $('mute').textContent = m ? '聲音：關（M）' : '聲音：開（M）'; $('mute').setAttribute('aria-pressed', String(m)); };
addEventListener('pointerup', wake); addEventListener('touchend', wake);   // iOS 要手指放開才准播放聲音
const body = document.body.classList, showMenu = on => { body.toggle('menuopen', on); $('menubtn').setAttribute('aria-expanded', String(on)); };
body.toggle('touch', isTouch); $('menubtn').onclick = () => showMenu(!body.contains('menuopen'));
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') body.add('touch'); });
const lock = () => { wake(); if (!ready) return; if (body.contains('touch')) { body.add('playing'); showMenu(false); } else el0.requestPointerLock?.()?.catch?.(() => {}); };
$('start').onclick = lock;
let drag = false;                                 // 沒有鎖定滑鼠時，可按住拖曳轉視角
el0.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { if (ready) body.add('playing'); showMenu(false); } else drag = true; }); addEventListener('pointerup', () => { drag = false; });
el0.addEventListener('dblclick', () => { if (!body.contains('touch')) lock(); });
const touch = makeTouch(el0, P, v => THREE.MathUtils.clamp(v, -1.5, 1.5));
el0.addEventListener('webglcontextlost', e => { e.preventDefault(); body.remove('playing'); $('start').classList.add('fail'); $('st').textContent = '顯示記憶體不足，請重新整理；若再發生，把畫質改成「低」'; });
document.addEventListener('pointerlockchange', () => { document.body.classList.toggle('locked', !!document.pointerLockElement); keys.clear(); });
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  if (!document.pointerLockElement && !drag && !e.altKey) return;   // 按住 Option 移動滑鼠＝按住滑鼠拖曳
  P.yaw -= e.movementX * .0022; P.pitch = THREE.MathUtils.clamp(P.pitch - e.movementY * .0022, -1.5, 1.5);
});
function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }
addEventListener('resize', resize); resize();

let chart, guide;
let expo = .5, light, clock = null, growGrass = () => {}, clearGrass = () => {}, water = null, grassMeshes = [], lantern;
/** 眼睛適應：暗處提高曝光、亮處降低 */
function adapt(dt) { const l = light.at(P.pos.x, P.eyeY + EYE, P.pos.z), want = THREE.MathUtils.clamp(.56 / Math.pow(l + .12, .55), .46, 1.6); expo = dt ? THREE.MathUtils.damp(expo, want, 2.2, dt) : want; renderer.toneMappingExposure = expo; }
function draw() { moveShadow(); camera.position.set(P.pos.x, P.eyeY + EYE, P.pos.z); camera.rotation.set(P.pitch, P.yaw, 0); camera.updateMatrixWorld();
  const t = clock ?? performance.now() / 1000; uni.uTime.value = t;
  for (const m of near) { const c = m.boundingSphere; m.visible = Math.hypot(c.center.x - P.pos.x, c.center.z - P.pos.z) - c.radius < m.userData.reach * quality.now.reach; }
  if (lantern) lantern.intensity = 5 + Math.sin(t * 9.1) * .5 + Math.sin(t * 23.7) * .4 + Math.sin(t * 3.3) * .4;
  growGrass(); water.update(t, P.pos.z < -78, waterMesh, [...near, ...grassMeshes]); post.render(scene, camera); }
function applyQuality(q) {
  const v = q.now; renderer.setPixelRatio(Math.min(devicePixelRatio, v.pr)); resize(); post.setQuality(v); water?.setQuality(v); clearGrass();
  sun.shadow.mapSize.set(v.shadow, v.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; renderer.shadowMap.needsUpdate = true; $('qual').textContent = '畫質：' + q.label;
}
$('qual').onclick = () => { quality.next(); $('qual').blur(); };
let last = performance.now(), fc = 0, ft = last;
function frame(now) {
  quality.watch(now - last); const dt = Math.min(.05, (now - last) / 1000); last = now;
  const f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
  const turn = (keys.has('KeyA') || keys.has('ArrowLeft')) - (keys.has('KeyD') || keys.has('ArrowRight'));
  P.yaw += (turn + touch.turn) * TURN * dt;
  const s = keys.has('KeyE') - keys.has('KeyQ');   // Q／E 橫移
  const v = (keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.run ? RUN : WALK) / Math.max(1, Math.hypot(f + touch.f, s)), S = Math.sin(P.yaw), C = Math.cos(P.yaw);
  const fw = f + touch.f; step(dt, (s * C - fw * S) * v, (-fw * C - s * S) * v, keys.has('Space') || touch.jump);
  P.eyeY = Math.abs(P.pos.y - P.eyeY) > 1 ? P.pos.y : THREE.MathUtils.damp(P.eyeY, P.pos.y, 14, dt);
  sound?.update(dt, P.speed); guide?.update(dt); adapt(dt); draw(); chart?.update();
  if (++fc && now - ft > 500) { $('fps').textContent = Math.round(fc * 1000 / (now - ft)) + ' FPS'; fc = 0; ft = now; }
}
/** 自動走路測試：用真正的移動與碰撞程式走完路線 */
function walk(route) {
  const q = route.pts; P.pos.fromArray(q[0]); P.pos.y += .02; P.vy = 0; P.ground = true; let t = 0;
  for (let i = 1; i < q.length; i++) {
    let best = Infinity, stuck = 0;
    for (;;) {
      const dx = q[i][0] - P.pos.x, dz = q[i][2] - P.pos.z, d = Math.hypot(dx, dz);
      if (d < .3) break;
      step(1 / 60, dx / d * WALK, dz / d * WALK, false); t += 1 / 60;
      if (d < best - .005) { best = d; stuck = 0; } else if (++stuck > 90) return { name: route.name, ok: false, at: i, pos: P.pos.toArray().map(v => +v.toFixed(2)), want: q[i] };
    }
    if (Math.abs(P.pos.y - q[i][1]) > .4) return { name: route.name, ok: false, at: i, why: '高度不對', pos: P.pos.toArray().map(v => +v.toFixed(2)), want: q[i] };
  }
  return { name: route.name, ok: true, seconds: Math.round(t) };
}
const quality = makeQuality(applyQuality, isTouch);
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('vendor/draco/')), sky = new THREE.TextureLoader().loadAsync('tex/sky.webp');
const [gltf, json, mats, li] = await Promise.all([loader.loadAsync('world.glb'), fetch('world.json').then(r => r.json()), loadMaterials(renderer, quality.now.tex), loadLight()]);
light = li; sun.color.setRGB(...li.sun);
/** 觸控裝置：把貼圖縮小以節省記憶體 */
const shrink = (t, max) => { const i = t?.image, big = Math.max(i?.width ?? 0, i?.height ?? 0); if (!isTouch || big <= max) return t; const c = document.createElement('canvas'), k = max / big; c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close?.(); t.image = c; t.needsUpdate = true; return t; };
const st = shrink(await sky, 2048); st.colorSpace = THREE.SRGBColorSpace; st.mapping = THREE.EquirectangularReflectionMapping; scene.background = st; scene.backgroundIntensity = 3.1; scene.backgroundRotation.y = SKYROT;
data = json; const FAR = /遠景|倫敦|地面|水面|水溝|魚塘/; groundTex.uSp.value.set(...data.splat);
const root = gltf.scene; root.updateMatrixWorld(true); let col;
root.traverse(o => { if (!o.isMesh) return; if (o.name.startsWith('COL')) col = o; else { o.castShadow = !FAR.test(o.name) && !o.name.includes('灰泥雙'); o.receiveShadow = true; o.material = mats[o.material.name] ?? patch(o.material); } });
for (const k of ['溝水', '鉛窗']) { mats[k].envMap = st; mats[k].envMapIntensity = k === '溝水' ? .9 : .35; }
let waterMesh; const instSrc = [];
root.traverse(o => { if (o.isMesh && o.name.startsWith('水面')) waterMesh = o; if (o.isMesh && o.name.startsWith('INST')) instSrc.push(o); });
water = makeWater(renderer, scene, camera, data.water, sunDir, sun.color); waterMesh.material = water.mat; waterMesh.receiveShadow = false;
// 重複擺放的樹、草、菜、船：依格子分組，遠處的小草不畫
const near = [];
{
  const buf = new Float32Array(await (await fetch('inst.bin')).arrayBuffer()), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3(), Sv = new THREE.Vector3();
  const suffix = { '幹': '樹皮', '葉': '葉', '草': '草', '菜': '菜', '船木': '船木', '帆': '帆' }, size = { tuft: 24, veg: 40, boat: 5000, barge: 5000 }, reach = { tuft: 62, veg: 85, bush: 170 }; let at = 0;
  for (const [kind, n] of Object.entries(data.inst)) {
    const cells = new Map(), c = size[kind] ?? 70;
    for (let i = 0; i < n; i++, at += 5) { const k = Math.floor(buf[at] / c) + ',' + Math.floor(buf[at + 2] / c); (cells.get(k) ?? cells.set(k, []).get(k)).push(at); }
    for (const src of instSrc.filter(o => o.name.startsWith('INST_' + kind + '_'))) {
      const suf = src.name.split('_')[2], leafy = suf === '葉', mt = mats[leafy ? (kind === 'willow' ? '柳葉' : kind === 'bush' ? '灌木葉' : '葉') : suffix[suf]];
      for (const list of cells.values()) {
        const m = new THREE.InstancedMesh(src.geometry, mt, list.length);
        list.forEach((q, i) => { M.compose(T.set(buf[q], buf[q + 1], buf[q + 2]), Q.setFromAxisAngle(Y, buf[q + 4]), Sv.setScalar(buf[q + 3])); m.setMatrixAt(i, M); });
        m.computeBoundingSphere(); m.castShadow = kind !== 'tuft' && kind !== 'veg'; m.receiveShadow = true; m.userData.reach = reach[kind]; scene.add(m); if (reach[kind]) near.push(m);
      }
    }
  }
  // 草叢：以 8 公尺方格圍著人產生，走到哪裡長到哪裡
  const blade = instSrc.find(o => o.name.startsWith('INST_tuft')), im = groundTex.uSplat.value.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
  const px = cx.getImageData(0, 0, im.width, im.height).data, [sx, sy, sw, sh] = data.splat, live = new Map(), G8 = 8;
  const bare = (x, z) => { const u = Math.floor((x - sx) / sw * im.width), v = Math.floor((1 - (-z - sy) / sh) * im.height); if (u < 0 || v < 0 || u >= im.width || v >= im.height) return true; const o = (v * im.width + u) * 4; return px[o] + px[o + 1] + px[o + 2] * 2 > 95; };
  growGrass = () => {
    const RG = quality.now.grass, NG = Math.round(330 * quality.now.dense);
    const ci = Math.floor(P.pos.x / G8), cj = Math.floor(P.pos.z / G8); if (growGrass.i === ci && growGrass.j === cj) return; growGrass.i = ci; growGrass.j = cj; const want = new Set(), R = Math.ceil(RG / G8);
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) {
      if (Math.hypot(i - ci, j - cj) * G8 > RG) continue; const k = i + ',' + j; want.add(k); if (live.has(k)) continue;
      let s = ((i * 73856093) ^ (j * 19349663)) >>> 0 || 1; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, list = []; rnd(); rnd();
      for (let q = 0; q < NG; q++) { const x = (i + rnd()) * G8, z = (j + rnd()) * G8, h = rnd(), a = rnd() * 6.28; if (!bare(x, z)) { const patchy = .5 + .5 * Math.sin(x * .55 + Math.sin(z * .4) * 2) * Math.cos(z * .5); list.push(M.compose(T.set(x, -.02, z), Q.setFromAxisAngle(Y, a), Sv.set(.7 + h * .5, .28 + h * .4 + patchy * .45, .7 + h * .5)).clone()); } }
      const m = new THREE.InstancedMesh(blade.geometry, mats['草'], Math.max(1, list.length)); list.forEach((e, n) => m.setMatrixAt(n, e)); m.count = list.length; m.computeBoundingSphere(); m.receiveShadow = true; m.userData.grass = true; scene.add(m); live.set(k, m);
    }
    for (const [k, m] of live) if (!want.has(k)) { scene.remove(m); m.dispose(); live.delete(k); }
    grassMeshes = [...live.values()];
  };
  clearGrass = () => { for (const [, m] of live) { scene.remove(m); m.dispose(); } live.clear(); grassMeshes = []; growGrass.i = undefined; };
  instSrc.forEach(o => o.removeFromParent());
  // 腳下是什麼：木頭、草、土
  const lawn = (x, z) => { const u = Math.floor((x - sx) / sw * im.width), v = Math.floor((1 - (-z - sy) / sh) * im.height); if (u < 0 || v < 0 || u >= im.width || v >= im.height) return true; const o = (v * im.width + u) * 4; return px[o] + px[o + 1] < 95; };
  sound = makeAudio(P, data, light, () => P.pos.y > .1 || P.pos.y < -.1 ? 'wood' : lawn(P.pos.x, P.pos.z) ? 'grass' : 'dirt'); label(sound.muted); $('mute').onclick = () => { sound.start(); label(sound.toggle()); $('mute').blur(); };
  root.traverse(o => { if (o.isMesh && /^(旗桿|玫瑰劇院)_麻布/.test(o.name)) o.material = mats['旗']; });
  scene.add(makeSmoke(data.chimneys, uni.uTime, scene.fog), makeDust(uni.uTime));
  const lamp = data.props.find(p => p.model === 'wooden_lantern_01'); lantern = new THREE.PointLight(0xffb060, 5, 8, 1.8); lantern.position.fromArray(lamp.pos); lantern.position.y += .28; scene.add(lantern);
}
{ // 霧的顏色取自天空照片的地平線
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32; const g = cv.getContext('2d'); g.drawImage(st.image, 0, 0, 64, 32); const p = g.getImageData(0, 14, 64, 2).data, c = [0, 0, 0]; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) c[k] += p[i + k] / (p.length / 4) / 255;
  scene.fog.color.setRGB(...c, THREE.SRGBColorSpace).multiplyScalar(2.7);
}
progress(95, '建立場景'); await new Promise(r => setTimeout(r)); world.fromGraphNode(col); col.removeFromParent(); scene.add(root); renderer.shadowMap.needsUpdate = true;
const kinds = [...new Set(data.props.map(p => p.model))], done = new Set();
const models = Object.fromEntries(await Promise.all(kinds.map(async k => [k, (await loader.loadAsync(`props/${k}.glb`)).scene])));
for (const p of data.props) {
  const m = models[p.model].clone(); m.position.fromArray(p.pos); m.rotation.y = THREE.MathUtils.degToRad(p.rot); m.scale.setScalar(p.scale);
  m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (!done.has(o.material)) { done.add(o.material); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) shrink(o.material[k], 512); patch(o.material); } } }); scene.add(m);
}
renderer.shadowMap.needsUpdate = true;
for (const s of data.spots) { const b = document.createElement('button'); b.textContent = s.name; b.onclick = () => { go(s); b.blur(); if (body.contains('touch')) lock(); }; $('menu').insertBefore(b, $('src')); }
go(data.spots[0]); applyQuality(quality); draw(); ready = true; $('start').classList.add('ready'); $('st').textContent = isTouch ? '點這裡開始' : '點這裡開始走動';
guide = makeGuide({ P, go, scene, $, onMove: () => { if (body.contains('touch')) lock(); } });
chart = makeMap($('mapc'), $('mapname'), P, await fetch('map.json').then(r => r.json()), guide); chart.update();
window.app = { guide, touch, quality, post, chart, sound, set clock(v) { clock = v; }, near, water, scene, adapt, light, THREE, P, go, step, walk, draw, data, renderer, camera, groundAt };
renderer.setAnimationLoop(frame);
