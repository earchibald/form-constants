// Every visible thing. All motion happens in vertex shaders on real geometry, so both
// eyes get true parallax and MSAA; fragment work stays small enough for a mobile GPU.
import * as THREE from '../vendor/three.module.js';

const v2 = () => new THREE.Vector2(), v3 = () => new THREE.Vector3(), f = v => ({ value: v });
export const U = {
  uTravel: f(0), uFlow: f(0), uSpeed: f(0), uBeat: f(0), uEye: f(0), uSplit: f(0), uHue: f(0),
  uInt: f(1), uN: f(8), uHand: f(1), uPlan: f(0), uFog: f(v3()), uPath: f(new THREE.Vector4()),
  uPa: f(v3()), uPb: f(v3()), uPc: f(v3()), uPd: f(v3()), uDiv: f(2.4), uHopf: f(v3()),
  uRadius: f(3), uHole: f(1.3), uBloom: f(0), uMoire: f(0), uGates: f(0), uDroste: f(0), uSky: f(0),
  uDust: f(1), uStretch: f(1), uPhys: f(0), uDim: f(1), uTwist: f(0), uGate0: f(0), uFlower0: f(0), uGrab: f(v2()), uGlow: f(v2()), uNote: f(0),
  uSpark: f(Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, -1, 0))), uHopfAmt: f(0), uHopfD: f(0), uFade: f(1), uVig: f(0), uScale: f(1),
  uPulse: f([0,1,2,3].map(() => new THREE.Vector2(-99, 0))), uHands: f([v3(), v3()]), uHandOn: f(v2()),
};

const COMMON = /* glsl */`
precision highp float;
#define TAU 6.2831853
uniform float uTravel,uFlow,uSpeed,uBeat,uEye,uSplit,uHue,uInt,uN,uHand,uPlan,uDiv,uRadius,uHole,uBloom,uMoire,
  uGates,uDroste,uSky,uDust,uHopfAmt,uHopfD,uFade,uVig,uScale,
  uStretch,uPhys,uDim,uTwist,uGate0,uFlower0,uNote;
uniform vec2 uGrab,uGlow; uniform vec4 uSpark[16];
uniform vec3 uFog,uPa,uPb,uPc,uPd,uHopf; uniform vec4 uPath; uniform vec2 uPulse[4]; uniform vec3 uHands[2]; uniform vec2 uHandOn;
float h1(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
// Hue differs slightly per eye (uEye is -1 left, +1 right): the brain fuses it as metallic lustre.
// The last line keeps every colour below WCAG's "saturated red" (R/(R+G+B) < 0.8), whatever the seed or hue.
vec3 pal(float x){ vec3 c=uPa+uPb*cos(TAU*(uPc*x+uPd+uHue+uEye*uSplit*.055));
  c=clamp(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.45),0.,1.);
  return max(c,c.r*vec3(0.,.31,.49)); }
// The path really curves, but we subtract its position and heading at the viewer:
// the route swoops ahead while the head is never rotated. uGrab steers what lies ahead the same way.
// Last, speed: the world is stretched along the direction of travel. Everything before this line is in unstretched metres.
vec3 bend(vec3 p){
  float d=-p.z; vec2 w=vec2(.045,.031), a=uTravel*w+uPath.xy, b=a+d*w;
  p.xy+=uPath.zw*(sin(b)-sin(a)-d*w*cos(a))+uGrab*d*d*.0026/(1.+abs(d)*.02);
  p.z*=uStretch;
  return p;
}
float pulse(float d){ float g=0.; for(int i=0;i<4;i++){ float x=(d-uPulse[i].x)*.55; g+=uPulse[i].y*exp(-x*x); } return g; }
vec3 fog(vec3 c,float d){ return mix(uFog,c,exp(-max(d,0.)*.02))*uDim; }
// The cortex maps rings, rays, spirals and honeycombs to plane waves at different angles.
// Summing waves over (angle, depth) therefore gives all of Kluver's form constants, and any blend.
float planform(float th,float s,vec4 w,out vec2 g){
  float n=uN, k=n*.17*uHand, q=uFlow*.5;
  float a=k*2.*s-q, b=n*th+q*.3, c=n*th+k*s-q, d=n*th-k*s+q*.6;
  vec4 S=sin(vec4(a,b,c,d)), C=cos(vec4(a,b,c,d));
  float hx=(C.x+C.z+C.w)*.45-.12;
  g=w.x*vec2(0.,-2.*k*S.x)+w.y*vec2(-n*S.y,0.)+w.z*vec2(-n*S.z,-k*S.z)+w.w*.45*vec2(-n*(S.z+S.w),-2.*k*S.x-k*S.z+k*S.w);
  return dot(w,vec4(C.x,C.y,C.z,hx));
}
vec4 planKind(float i){ float r=h1(i+uPlan);
  return r<.16?vec4(.6,.4,0,0):r<.3?vec4(0,.55,.45,0):r<.58?vec4(0,0,1,0):vec4(0,0,.12,.88); }
vec4 planAt(float s){ float x=s/34.; float i=floor(x); return mix(planKind(i),planKind(i+1.),smoothstep(.55,1.,x-i)); }
`;

const all = [];
function mesh(geo, o, order, on) {
  const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...U, ...(o.uniforms || {}) },
    vertexShader: COMMON + 'uniform mat4 modelViewMatrix,modelMatrix,projectionMatrix,viewMatrix; uniform vec3 cameraPosition; in vec3 position;\n' + o.vs,
    fragmentShader: COMMON + 'uniform vec3 cameraPosition; out vec4 o;\n' + o.fs, side: THREE.DoubleSide, ...(o.mat || {}),
  }));
  m.frustumCulled = false; m.renderOrder = order; m.userData.on = on;
  // XR draws once per eye with that eye's camera, which is where we learn which eye it is.
  m.onBeforeRender = (r, s, cam) => { U.uEye.value = cam.userData.eye || 0; };
  all.push(m); return m;
}
const attr = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
function grid(nx, ny) {                      // unit grid in xy
  const p = [], ix = [], g = new THREE.BufferGeometry();
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.push(i/nx, j/ny, 0);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j*(nx+1)+i, b = a+nx+1; ix.push(a,b,a+1, b,b+1,a+1); }
  g.setAttribute('position', attr(p, 3)); g.setIndex(ix); return g;
}
function instanced(g, n, data, size) {
  const i = new THREE.InstancedBufferGeometry(); i.index = g.index; i.attributes.position = g.attributes.position;
  i.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(data), size)); i.instanceCount = n; return i;
}
const range = n => Array.from({ length: n }, (_, i) => i);
const additive = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };

export function build(scene) {
  const tube = grid(144, 290);
  // ---- Tunnel. Grid rings snap to world positions so relief does not swim as we move.
  mesh(tube, { mat: { alphaToCoverage: true }, vs: `
    out float vTh,vS,vD; out vec4 vW; out vec3 vP;
    void main(){ float th=position.x*TAU, st=.35, d=position.y*101.5-7.-mod(uTravel,st), s=uTravel+d; vec2 g;
      vec4 w=planAt(s); float F=planform(th+.03*uTwist*d,s,w,g);
      float r=uRadius*(1.-uInt*(.17*F+.05*uBeat*sin(s*.4)))-pulse(d)*.35*uInt;
      vec3 p=bend(vec3(cos(th)*r,sin(th)*r,-d)); vTh=th;vS=s;vD=d;vW=w;vP=p;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fs: `
    in float vTh,vS,vD; in vec4 vW; in vec3 vP;
    void main(){ vec2 g; float F=planform(vTh+.03*uTwist*vD,vS,vW,g);
      float al=clamp((F-uHole)/(fwidth(F)*1.5+1e-4)+.5,0.,1.); if(al<.04) discard;
      vec3 V=normalize(cameraPosition-vP); vec2 rd=vec2(cos(vTh),sin(vTh));
      vec3 vt=vec3(dot(V.xy,vec2(-rd.y,rd.x)),-V.z,-dot(V.xy,rd));
      vec3 n=normalize(vec3(g.x*.17,g.y*.55/uStretch,1.)); float nv=abs(dot(n,vt));
      float b=F*2.2+uFlow*.35, fw=fwidth(b), l=abs(fract(b)-.5)*2.;
      float ln=smoothstep(.72-fw*2.,.72+fw*2.,l)*(1.-smoothstep(.25,.7,fw));
      vec3 c=pal(F*.28+vS*.011+nv*.45)*(.24+.76*nv);
      vec3 hi=pal(F*.28+vS*.011+.5); c=mix(c,hi,ln*.75);
      c+=hi*pow(nv,14.)*.35;
      c+=hi*smoothstep(.22,0.,F-uHole)*step(-1.25,uHole)*.6;           // glowing rims where the wall opens
      // Wall rushing past the shoulders would strobe: flatten its contrast up close.
      vec3 flatc=pal(vS*.011+.2)*.3; float nr=smoothstep(uSpeed*.35+.5,uSpeed*.9+3.+max(0.,uSpeed-6.)*1.6,vD);
      c=mix(flatc,c,mix(mix(mix(.5,.28,smoothstep(3.,11.,uSpeed)),.2,smoothstep(11.,30.,uPhys)),1.,nr));
      c*=1.+.16*uBeat; c+=hi*pulse(vD)*.8;
      o=vec4(fog(c,vD),al); }` }, 6, () => U.uHole.value < 1.3);

  // ---- Moire cathedral: three nested lace shells with almost-equal lattices. Each eye sees a
  // different interference pattern, so the beats fuse at depths where there is no surface at all.
  mesh(instanced(grid(120, 150), 3, [0,1,2], 1), { mat: { alphaToCoverage: true }, vs: `
    in float inst; out float vTh,vS,vD; flat out float vI;
    void main(){ float th=position.x*TAU, d=position.y*105.-7.-mod(uTravel,.7), s=uTravel+d;
      float rib=pow(abs(cos(s*.1745)),8.);
      float r=(3.9+inst*.95+9.*(1.-uMoire))*(1.+.16*uInt*cos(uN*(th+.03*uTwist*d)+s*.05*uHand)+.1*sin(s*.09))-rib*.55;
      vTh=th;vS=s;vD=d;vI=inst; gl_Position=projectionMatrix*viewMatrix*vec4(bend(vec3(cos(th)*r,sin(th)*r,-d)),1.); }`, fs: `
    in float vTh,vS,vD; flat in float vI;
    float ln(float x,float w){ float f=fwidth(x); float a=abs(fract(x)-.5)*2.; return mix(smoothstep(1.-w-f*2.,1.-w+f*2.,a),w,smoothstep(.35,.9,f)); }
    void main(){ float n=uN*4.+vI*2., k=.62+vI*.035, q=uFlow*(.10-.10*vI);
      float w=.30*uMoire, h=n*(vTh+.03*uTwist*vD)/TAU, a=h+vS*k+q, b=h-vS*k+q;
      float al=max(ln(a,w),ln(b,w)); if(al<.04) discard;
      vec3 c=pal(vS*.013+vI*.27+.1*sin(vTh*uN))*(1.05-.24*vI);
      c*=1.+.2*uBeat; c+=pulse(vD)*pal(.6)*.9; { float nr=smoothstep(uSpeed*.3,uSpeed*.9+4.,vD); c=mix(pal(vI*.27)*.42,c,mix(.45,1.,nr)); }
      o=vec4(fog(c,vD),al); }` }, 5, () => U.uMoire.value > .004);

  // ---- Bloom: phyllotaxis flowers. A hair's change in the divergence angle re-winds every spiral.
  const FL = 14, PT = 230, pd = []; for (const i of range(FL)) for (const k of range(PT)) pd.push(i, k/PT, k);
  mesh(instanced(grid(2, 5), FL*PT, pd, 3), { vs: `
    in vec3 inst; out vec3 vC; out float vD; out vec2 vU;
    void main(){ float id=inst.x, q=inst.y, L=${FL}.*7.5; float z=id*7.5-uTravel+uFlower0, d=mod(z,L)-8.;
      float cyc=floor(z/L), h=h1(id*3.1+cyc*7.+uPlan), h2=h1(id*5.7+cyc+uPlan);
      float an=id*2.4+h*1.5, off=4.6+h2*3.4; vec3 dir=vec3(cos(an),sin(an),0.);
      float grow=uBloom*smoothstep(L-8.,L-30.,d); float R=(1.7+1.5*h)*grow;
      vec3 A=normalize(-dir+vec3(0,0,.9)), T=normalize(cross(A,vec3(.13,1,.21))), B=cross(A,T);
      float a=inst.z*(uDiv+.0035*sin(uFlow*.35+id))+uFlow*.12*uHand;
      float br=.5+.5*sin(uFlow*1.1-q*5.+id); vec3 rd=cos(a)*T+sin(a)*B, td=cross(A,rd);
      float tilt=mix(1.45,.12,q)+.35*(br-.5)*uInt; vec3 od=rd*cos(tilt)+A*sin(tilt), nn=normalize(cross(td,od));
      float y=position.y, x=(position.x-.5)*pow(max(sin(y*3.1),0.),.8)*(.14+.2*q);
      vec3 p=rd*sqrt(q)*.75+A*(1.-q)*.35+od*y*(.22+.5*q)-A*y*y*.2*q+td*x+A*abs(x)*.5;
      vec3 w=bend(dir*off+vec3(0,0,-d))+p*R; vec3 V=normalize(cameraPosition-w);
      float nv=abs(dot(nn,V)); vD=d; vU=vec2(position.x,y);
      vC=pal(q*.75+h+y*.22+nv*.2-uFlow*.04)*(.28+.72*nv)*(.5+.6*y)+pal(q+.5+h)*pow(1.-nv,3.)*.45;
      vC*=1.+.22*uBeat*br; vC+=pulse(d)*pal(h+.3)*.8;
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fs: `
    in vec3 vC; in float vD; in vec2 vU;
    void main(){ float v=smoothstep(.06,.0,abs(vU.x-.5)); o=vec4(fog(vC*(1.+v*.5)+vC*smoothstep(.8,1.,vU.y)*.5,vD*.8),1.); }` }, 1, () => U.uBloom.value > .004);

  // ---- Hopf fibration: circles filling the 3-sphere, turned in 4D and projected to 3D around you.
  const FB = 32, TR = 5, hd = []; for (const j of range(TR)) for (const i of range(FB)) hd.push((j+.6)/(TR+.2), i/FB);
  mesh(instanced(grid(72, 5), TR*FB, hd, 2), { vs: `
    in vec2 inst; out vec3 vC; out float vD;
    vec3 fib(float ps){ float e=inst.x*1.5708, ph=inst.y*TAU; vec4 q=vec4(cos(e)*cos(ps+ph),cos(e)*sin(ps+ph),sin(e)*cos(ps),sin(e)*sin(ps));
      float a=uFlow*.17*uHopf.x+uHopf.z, b=uFlow*.13*uHopf.y; mat2 A=mat2(cos(a),-sin(a),sin(a),cos(a)),B=mat2(cos(b),-sin(b),sin(b),cos(b));
      q.xw=A*q.xw; q.yz=B*q.yz; return q.xyz/max(1.-q.w,.035); }
    void main(){ float ps=position.x*TAU; vec3 p=fib(ps), t=normalize(fib(ps+.01)-fib(ps-.01));
      vec3 u=abs(t.y)<.9?vec3(0,1,0):vec3(1,0,0), n=normalize(cross(t,u)), b=cross(t,n);
      float a=position.y*TAU, m=length(p); vec3 nr=cos(a)*n+sin(a)*b;
      vec3 c=p*4.2*mix(.5,1.,uHopfAmt)+vec3(0,0,-uHopfD); float dist=length(c-cameraPosition);
      float w=min(.028*(1.+m*m*.55),.13)*uHopfAmt*smoothstep(14.,7.,m)*(1.+.35*uBeat*sin(ps*3.+uFlow*2.));
      w*=smoothstep(.5,2.6,dist/uScale); vec3 q=c+nr*w; vec3 V=normalize(cameraPosition-q); float nv=max(dot(nr,V),0.);
      float run=pow(.5+.5*cos(ps*2.-uFlow*1.3+inst.y*TAU*2.),6.);           // light flowing along each fibre
      vD=dist; vC=pal(inst.y+inst.x*.35)*(.22+.7*nv)+pal(inst.y+.4)*run*.75+pulse(dist)*.6; vC*=mix(.35,1.,smoothstep(.8,4.5,dist/uScale));
      gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`, fs: `
    in vec3 vC; in float vD; void main(){ o=vec4(fog(vC,vD*1.2),1.); }` }, 2, () => U.uHopfAmt.value > .004);

  // ---- Gates: twisted star rings, 6 m apart so even at full speed they pass near 2 per second.
  const GN = 18;
  mesh(instanced(grid(160, 4), GN, range(GN), 1), { vs: `
    in float inst; out vec3 vC; out float vD;
    void main(){ float L=${GN}.*6., d=mod(inst*6.-uTravel+uGate0,L)-6., s=uTravel+d, th=position.x*TAU, a=position.y*TAU;
      float tw=s*.075*uHand+uFlow*.1+.06*uTwist*d; float st=cos(uN*th*.5+tw*uN*.5); st=1.-abs(st);
      float r=(2.1+1.15*st)*mix(1.9,1.,uGates), w=.075*uGates*smoothstep(L-6.,L-30.,d);
      vec2 e=vec2(cos(th),sin(th)); vec3 p=vec3(e*(r+cos(a)*w),-d+sin(a)*w*2.);
      vD=d; vC=pal(s*.02+st*.5)*(.65+.35*sin(a+.6))*mix(.25,1.,smoothstep(1.,uSpeed*.6+4.,d))*(1.+.25*uBeat)+pulse(d)*.7;
      gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.); }`, fs: `
    in vec3 vC; in float vD; void main(){ o=vec4(fog(vC,vD),1.); }` }, 3, () => U.uGates.value > .004);

  // ---- Droste core: nested dodecahedra doubling in size forever. The visual Shepard tone.
  const ed = new THREE.EdgesGeometry(new THREE.DodecahedronGeometry(1)).attributes.position.array, dd = [], LV = 8;
  for (const l of range(LV)) for (let i = 0; i < ed.length; i += 6) dd.push(l, ...ed.slice(i, i+6));
  const dn = dd.length/7, dg = instanced(grid(1, 4), dn, range(dn).map(i => dd[i*7]), 1);
  dg.setAttribute('ea', new THREE.InstancedBufferAttribute(new Float32Array(range(dn).flatMap(i => dd.slice(i*7+1, i*7+4))), 3));
  dg.setAttribute('eb', new THREE.InstancedBufferAttribute(new Float32Array(range(dn).flatMap(i => dd.slice(i*7+4, i*7+7))), 3));
  mesh(dg, { vs: `
    in float inst; in vec3 ea,eb; out vec3 vC;
    void main(){ float x=mod(inst+uFlow*.36,${LV}.), k=x/${LV}., sc=.022*exp2(x)*mix(.4,1.,uDroste)*uStretch, env=sin(k*3.1416);
      vec3 p=mix(ea,eb,position.x), t=normalize(eb-ea), n=normalize(p+1e-3), b=cross(t,n); float a=position.y*TAU;
      p+=(cos(a)*n+sin(a)*b)*.05*env*uDroste; float r=x*.42*uHand+uFlow*.08, q=x*.3;
      p.xy=mat2(cos(r),-sin(r),sin(r),cos(r))*p.xy; p.yz=mat2(cos(q),-sin(q),sin(q),cos(q))*p.yz;
      vC=pal(k*1.3+.1)*(.7+.45*cos(a))*sqrt(env)*(1.+.3*uBeat);
      gl_Position=projectionMatrix*viewMatrix*vec4(bend(vec3(0,0,-9.)+vec3(0))+p*sc,1.); }`, fs: `
    in vec3 vC; void main(){ o=vec4((vC*1.2+uFog*.3)*uDim,1.); }` }, 0, () => U.uDroste.value > .004);

  // ---- Sky: the same cortical waves at infinity, in log-polar coordinates about the direction of travel.
  mesh(new THREE.SphereGeometry(1, 48, 32), { mat: { depthWrite: false }, vs: `
    out vec3 vP; void main(){ vP=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*uScale,1.); gl_Position=p.xyww; }`, fs: `
    in vec3 vP;
    void main(){ vec3 d=normalize(vP); float r=length(d.xy), th=atan(d.y,d.x), rho=log((r+.02)/(1.02-d.z));
      vec3 p=d*2.6; for(int i=0;i<3;i++) p+=.55*sin(p.yzx*1.7+vec3(0.,1.3,2.1)+uFlow*.09);
      float neb=.5+.5*sin(p.x+p.y*1.3); float ph=rho*4.*uHand;
      float w=cos(uN*th+ph-uFlow*.25)+cos(uN*th-ph+uFlow*.18)+cos(2.*ph+uFlow*.12);
      float m=smoothstep(.1,2.4,w+neb)*smoothstep(.02,.35,r);
      vec3 c=uFog+uSky*(pal(neb*.6+rho*.12)*(.13+.34*neb*neb)+pal(neb*.6+.45)*m*.42);
      c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/200.;   // dither: OLED-dark gradients band
      o=vec4(c*uDim,1.); }` }, 8, () => true);

  // ---- Dust: only ever translates, never spins, so there is always a stable reference frame.
  const DN = 2600, sd = []; const R = (i, k) => { const x = Math.sin(i*12.9898 + k*78.233)*43758.5453; return x - Math.floor(x); };
  for (const i of range(DN)) sd.push(R(i,1), R(i,2), R(i,3), R(i,4));
  const dust = mesh(instanced(grid(1, 1), DN, sd, 4), { mat: additive, vs: `
    in vec4 inst; out vec2 vU; out vec3 vC;
    void main(){ float L=60., d=mod(inst.z*L-uTravel,L)-5.; vec2 xy=(inst.xy-.5)*26.; 
      float rr=length(xy); xy*=max(1.,.7/max(rr,.05)); vec3 p=bend(vec3(xy,-d)); float glow=0.;
      for(int i=0;i<2;i++){ vec3 v=p-uHands[i]; float g=uHandOn[i]*exp(-dot(v,v)/(uScale*uScale)*1.1); 
        p+=cross(normalize(v+1e-4),vec3(0,0,1))*g*.5*uScale-v*g*.45; glow+=g; }
      float ln=.012+uPhys*(.014+.028*inst.w), dimL=sqrt(min(1.,.3/ln)); vec4 a=viewMatrix*vec4(p,1.), b=viewMatrix*vec4(p+vec3(0,0,ln),1.);
      if(b.z>-.05) b=a;
      vec3 t=normalize(b.xyz-a.xyz+vec3(1e-5,0,0)), sd=normalize(cross(t,normalize(a.xyz)+1e-4));
      float dist=length(a.xyz), sz=(.008+.016*inst.w*inst.w)/uScale*mix(1.,uScale,.7)*(1.+glow*1.5);
      vec3 q=mix(a.xyz-t*sz,b.xyz+t*sz,position.y)+sd*(position.x-.5)*2.*sz; vU=position.xy*2.-1.;
      vC=mix(vec3(.8),pal(inst.w+d*.01),.65)*(.55+.45*sin(uFlow*2.+inst.w*40.)*.6+pulse(d)+glow)*uDust*dimL
        *smoothstep(.45,1.3,dist)*smoothstep(L-5.,L-25.,d);
      gl_Position=projectionMatrix*vec4(q,1.); }`, fs: `
    in vec2 vU; in vec3 vC; void main(){ float a=max(0.,1.-dot(vU*vU,vec2(1.))); o=vec4(vC*a*a,1.); }` }, 9, () => U.uDust.value > .01);

  // ---- Comets in your hands.
  const hands = mesh(instanced(grid(8, 6), 2*15, range(30), 1), { mat: additive, vs: `
    in float inst; out vec3 vC;
    void main(){ int h=inst<15.?0:1; float i=mod(inst,15.), a=position.x*TAU, b=position.y*3.14159;
      vec3 s=vec3(cos(a)*sin(b),cos(b),sin(a)*sin(b)); float o1=i*2.39996+uFlow*3., o2=acos(1.-2.*(i+.5)/15.);
      vec3 c=i<1.?vec3(0):vec3(cos(o1)*sin(o2),cos(o2),sin(o1)*sin(o2))*(.055+.012*sin(uFlow*2.+i));
      vec3 p=uHands[h]+(c+s*(i<1.?.017+.014*uGlow[h]:.0055))*uScale*uHandOn[h]*(1.+.35*uGlow[h]);
      vC=pal((h==1?uNote:.4)+i/(15.+30.*uGlow[h]))*(i<1.?.8:.6)*uHandOn[h]*(1.+.5*uGlow[h]); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fs: `in vec3 vC; void main(){ o=vec4(vC,1.); }` }, 10, () => U.uHandOn.value.x + U.uHandOn.value.y > .01);

  // ---- Sparks: one for each loop note, flying past in time with it. x, y, beats since the note, colour.
  mesh(instanced(grid(8, 6), 16, range(16), 1), { mat: additive, vs: `
    in float inst; out vec3 vC;
    void main(){ vec4 k=uSpark[int(inst)]; float on=step(0.,k.z)*smoothstep(4.,2.,k.z), a=position.x*TAU, b=position.y*3.14159;
      vec3 s=vec3(cos(a)*sin(b),cos(b),sin(a)*sin(b)); s.z*=2.+uPhys*.12;
      vec3 p=vec3(k.xy,-7.+k.z*3.)+s*.035*on; vC=pal(k.w)*on*exp(-k.z*.5);
      gl_Position=projectionMatrix*viewMatrix*vec4(p*mix(1.,uScale,.5),1.); }`,
    fs: `in vec3 vC; void main(){ o=vec4(vC,1.); }` }, 10, () => U.uSpark.value.some(k => k.z >= 0));

  // ---- Head-locked shade: fades to black and, if asked, a comfort vignette.
  mesh(new THREE.SphereGeometry(1, 40, 40).rotateX(Math.PI/2), { mat: { transparent: true, depthTest: false, depthWrite: false }, vs: `
    out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*vec4(position,1.); }`, fs: `
    in vec3 vP; void main(){ float a=acos(clamp(-normalize(vP).z,-1.,1.)); float e=mix(1.3,.55,uVig);
      o=vec4(0.,0.,0.,1.-uFade*(1.-min(uVig*3.,1.)*smoothstep(e-.22,e,a))); }` }, 20, () => U.uFade.value < .999 || U.uVig.value > .01);

  all.forEach(m => scene.add(m));
  return { dust, DN, update: () => all.forEach(m => { m.visible = m.userData.on(); }) };
}
