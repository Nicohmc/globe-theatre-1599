// 大氣效果：帶陽光方向的薄霧、炊煙、中庭塵埃
import * as THREE from 'three';
export function sunFog(dir) {
  const d = dir.clone().normalize(), C = THREE.ShaderChunk, v = `vec3(${d.x.toFixed(4)},${d.y.toFixed(4)},${d.z.toFixed(4)})`;
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogDir;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\nvFogDir=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
  C.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; varying vec3 vFogDir;\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear,fogFar;\n#endif\n#endif';
  C.fog_fragment = `#ifdef USE_FOG
{ float fd=length(vFogDir); vec3 fv=vFogDir/max(fd,1e-3); float s=pow(max(dot(fv,${v}),0.),6.); float low=1.-smoothstep(0.,.10,fv.y); float f=1.-exp(-pow(fd/mix(2300.,1300.,low*.6+s*.4),1.12)); gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,vec3(3.3,2.8,2.1),s*.6),f); }
#endif`;
}
export function makeSmoke(list, uTime, fog) {
  const K = 16, n = list.length * K, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const o = new Float32Array(n * 4); list.forEach((c, i) => { for (let k = 0; k < K; k++) o.set([c[0], c[1], c[2], (k + (i * .37) % 1) / K], (i * K + k) * 4); }); g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime }, vertexShader: `attribute vec4 o; uniform float uTime; varying vec2 u; varying float a,sd;
#include <fog_pars_vertex>
void main(){ float t=fract(o.w+uTime*.045); u=uv; sd=o.w*37.+o.x; a=smoothstep(0.,.06,t)*pow(1.-t,1.6); float y=t*9.; vec3 p=o.xyz+vec3(y*y*.075+sin(t*7.+sd)*.35*t,y*.9,-y*y*.03+cos(t*6.+sd)*.35*t); float s=.35+t*3.4; vec4 mvPosition=viewMatrix*vec4(p,1.); mvPosition.xy+=position.xy*s; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 u; varying float a,sd; uniform float uTime;
#include <common>
#include <fog_pars_fragment>
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ float r=length(u-.5)*2.; float d=smoothstep(1.,.1,r)*(.45+.75*n(u*3.2+sd+uTime*.12)*n(u*6.5-sd)*1.8); gl_FragColor=vec4(vec3(.92,.90,.88)*1.9,d*a*.62);
#include <fog_fragment>
}` });
  const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = 5; return s;
}
export function makeDust(uTime) {
  const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 10; p.set([Math.cos(a) * r, .3 + Math.random() * 9, Math.sin(a) * r], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime }, vertexShader: 'uniform float uTime; varying float a; void main(){ vec3 p=position; float s=p.x*13.+p.z*7.; p+=vec3(sin(uTime*.21+s),sin(uTime*.17+s*1.7)*.7,cos(uTime*.19+s*.6))*.55; vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=clamp(13./-q.z,1.,3.2); a=smoothstep(.5,1.6,-q.z)*(.55+.45*sin(uTime*.8+s*3.)); }', fragmentShader: 'varying float a; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.88,.66)*.5,a*.5*smoothstep(.5,.1,r)); }' });
  const s = new THREE.Points(g, m); s.frustumCulled = false; return s;
}
