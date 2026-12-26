// 泰晤士河：平面倒影＋波紋。倒影只在河邊時計算。
import * as THREE from 'three';
export function makeWater(renderer, scene, camera, level, sunDir, sunColor) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), cam = new THREE.PerspectiveCamera(); cam.rotation.order = 'YXZ';
  const clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -level + .03)], none = [];
  const mat = new THREE.ShaderMaterial({ fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uR: { value: null }, uOn: { value: 0 }, uT: { value: 0 }, uSun: { value: new THREE.Vector3() }, uSC: { value: new THREE.Color() }, uSky: { value: new THREE.Color(.55, .72, 1) }, uRes: { value: new THREE.Vector2() } }]),
    vertexShader: `varying vec3 vW; varying vec4 vC;
#include <fog_pars_vertex>
void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; vec4 mvPosition=viewMatrix*vec4(vW,1.); gl_Position=projectionMatrix*mvPosition; vC=gl_Position;
#include <fog_vertex>
}`,
    fragmentShader: `uniform sampler2D uR; uniform float uOn,uT; uniform vec3 uSun,uSC,uSky; varying vec3 vW; varying vec4 vC;
#include <common>
#include <fog_pars_fragment>
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float H(vec2 p){ float d=uT; return n(p*.32+vec2(d*.22,d*.05))*.9+n(p*vec2(.9,1.25)+vec2(d*.5,-d*.12))*.42+n(p*2.7+vec2(-d*.35,d*.6))*.17+n(p*6.5+vec2(d*.9,d*.4))*.06; }
void main(){
  vec3 V=cameraPosition-vW; float D=length(V); V/=D; vec2 p=vW.xz; float e=.06+D*.004;
  float a=H(p),b=H(p+vec2(e,0.)),c=H(p+vec2(0.,e)); float amp=.17/(1.+D*.012); vec3 N=normalize(vec3((a-b)/e*amp,1.,(a-c)/e*amp));
  float F=.02+.98*pow(1.-max(dot(V,N),0.),5.); F=min(F,.82);
  vec2 uv=vC.xy/vC.w*.5+.5; uv.y=1.-uv.y; uv+=N.xz*vec2(.55,.8)*(.35/(1.+D*.02)+.06); vec3 sky=uSky*mix(1.25,2.6,uOn); vec3 R=mix(sky,texture2D(uR,clamp(uv,.002,.998)).rgb,uOn);
  float murk=n(p*.045+uT*.01); vec3 body=mix(vec3(.20,.19,.115),vec3(.27,.245,.15),murk)*1.25;
  float s=pow(max(dot(reflect(-V,N),uSun),0.),320.); gl_FragColor=vec4(mix(body,R,F)+uSC*s*1.6,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
  mat.uniforms.uSun.value.copy(sunDir).normalize(); mat.uniforms.uSC.value.copy(sunColor);
  let scale = .5;
  return { mat, setQuality(q) { scale = q.reflect; }, update(t, active, mesh, hide) {
    active &&= scale > 0;
    mat.uniforms.uT.value = t; mat.uniforms.uOn.value = active ? 1 : 0; if (!active) return;
    const w = Math.max(2, renderer.domElement.width * scale | 0), h = Math.max(2, renderer.domElement.height * scale | 0); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = camera.near; cam.far = camera.far; cam.updateProjectionMatrix();
    cam.position.set(camera.position.x, 2 * level - camera.position.y, camera.position.z); cam.rotation.set(-camera.rotation.x, camera.rotation.y, 0);
    mesh.visible = false; hide.forEach(o => { o._v = o.visible; o.visible = false; }); renderer.clippingPlanes = clip; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.clippingPlanes = none; mesh.visible = true; hide.forEach(o => { o.visible = o._v; }); mat.uniforms.uR.value = rt.texture;
  } };
}
