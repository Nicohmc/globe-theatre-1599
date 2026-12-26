// 後製：接觸陰影（AO）、光暈、輕微暗角。最後才做色調映射。
import * as THREE from 'three';
const V = 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makePost(renderer) {
  const opt = { type: THREE.HalfFloatType, depthBuffer: false }, rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const ao = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, opt)), bl = [0, 1, 2, 3].map(() => [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, opt)));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; sc.add(quad);
  const M = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const mAO = M(`varying vec2 u; uniform sampler2D D; uniform mat4 I; uniform vec2 px; uniform float P,nr,fr;
float lin(float d){return nr*fr/(fr-d*(fr-nr));}
vec3 pos(vec2 q){float d=texture2D(D,q).x; vec4 c=I*vec4(q*2.-1.,d*2.-1.,1.); return c.xyz/c.w;}
void main(){ float d0=texture2D(D,u).x; if(d0>.99999){gl_FragColor=vec4(1.);return;} vec3 p=pos(u); float z=-p.z; if(z>70.){gl_FragColor=vec4(1.);return;}
 vec3 a=pos(u+vec2(px.x,0.))-p,b=p-pos(u-vec2(px.x,0.)),c=pos(u+vec2(0.,px.y))-p,e=p-pos(u-vec2(0.,px.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),o=0.,R=.7;
 for(int i=0;i<12;i++){ float k=(float(i)+j)/12.,t=(float(i)*2.4)+j*6.283; vec2 q=u+vec2(cos(t),sin(t)*P)*k*R*.75/z; vec3 v=pos(q)-p; float l=length(v)+1e-4; o+=max(0.,dot(v/l,n)-.12)*smoothstep(R*1.6,R*.3,l); }
 gl_FragColor=vec4(clamp(1.-o/12.*2.1,0.,1.),z,0.,1.); }`, { D: { value: rt.depthTexture }, I: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, P: { value: 1 }, nr: { value: .08 }, fr: { value: 2500 } });
  const mBlur = M(`varying vec2 u; uniform sampler2D T; uniform vec2 d; void main(){ vec2 c=texture2D(T,u).xy; float s=0.,w=0.; for(int i=-3;i<=3;i++){ vec2 q=texture2D(T,u+d*float(i)).xy; float k=exp(-float(i*i)*.14)*(abs(q.y-c.y)<.12+c.y*.03?1.:0.); s+=q.x*k; w+=k; } gl_FragColor=vec4(w>0.?s/w:c.x,c.y,0.,1.); }`, { T: { value: null }, d: { value: new THREE.Vector2() } });
  const mDown = M(`varying vec2 u; uniform sampler2D T; uniform float th; void main(){ vec3 c=min(texture2D(T,u).rgb,vec3(12.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(th>0.?c*max(0.,l-th)/max(l,1e-3):c,1.); }`, { T: { value: null }, th: { value: 0 } });
  const mG = M(`varying vec2 u; uniform sampler2D T; uniform vec2 d; void main(){ vec3 s=texture2D(T,u).rgb*.227; s+=(texture2D(T,u+d*1.385).rgb+texture2D(T,u-d*1.385).rgb)*.316; s+=(texture2D(T,u+d*3.231).rgb+texture2D(T,u-d*3.231).rgb)*.0703; gl_FragColor=vec4(s,1.); }`, { T: { value: null }, d: { value: new THREE.Vector2() } });
  const mOut = M(`varying vec2 u; uniform sampler2D T,A,B0,B1,B2,B3; uniform float sA,sB;
void main(){ vec3 c=texture2D(T,u).rgb; float a=texture2D(A,u).x; c*=mix(vec3(1.),mix(vec3(.10,.075,.055),vec3(1.),a),sA);
 c+=(texture2D(B0,u).rgb*.30+texture2D(B1,u).rgb*.28+texture2D(B2,u).rgb*.24+texture2D(B3,u).rgb*.18)*sB;
 vec2 q=u-.5; c*=1.-dot(q,q)*.30; gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`, { T: { value: rt.texture }, A: { value: ao[0].texture }, B0: { value: bl[0][0].texture }, B1: { value: bl[1][0].texture }, B2: { value: bl[2][0].texture }, B3: { value: bl[3][0].texture }, sA: { value: .9 }, sB: { value: .42 } }, { toneMapped: true });
  let W = 0, H = 0, useAO = true, useBloom = true;
  const pass = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(sc, cam); };
  return { mOut, rt, setQuality(q) { useAO = q.ao; useBloom = q.bloom; mOut.uniforms.sA.value = q.ao ? .9 : 0; mOut.uniforms.sB.value = q.bloom ? .42 : 0; if (rt.samples !== q.msaa) { rt.samples = q.msaa; rt.dispose(); } W = 0; }, render(scene, camera) {
    const w = renderer.domElement.width, h = renderer.domElement.height;
    if (w !== W || h !== H) { W = w; H = h; rt.setSize(w, h); ao.forEach(t => t.setSize(w >> 1, h >> 1)); bl.forEach((p, i) => p.forEach(t => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))))); mAO.uniforms.px.value.set(1 / w, 1 / h); mAO.uniforms.P.value = w / h; }
    renderer.setRenderTarget(rt); renderer.render(scene, camera); const upd = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;
    if (useAO) { mAO.uniforms.I.value.copy(camera.projectionMatrixInverse); pass(mAO, ao[0]); mBlur.uniforms.T.value = ao[0].texture; mBlur.uniforms.d.value.set(2 / w, 0); pass(mBlur, ao[1]); mBlur.uniforms.T.value = ao[1].texture; mBlur.uniforms.d.value.set(0, 2 / h); pass(mBlur, ao[0]); }
    let src = rt.texture; if (useBloom) bl.forEach(([a, b], i) => { mDown.uniforms.T.value = src; mDown.uniforms.th.value = i ? 0 : 1.9 / renderer.toneMappingExposure; pass(mDown, a); mG.uniforms.T.value = a.texture; mG.uniforms.d.value.set(1 / a.width, 0); pass(mG, b); mG.uniforms.T.value = b.texture; mG.uniforms.d.value.set(0, 1 / a.height); pass(mG, a); src = a.texture; });
    pass(mOut, null); renderer.shadowMap.needsUpdate = upd;
  } };
}
