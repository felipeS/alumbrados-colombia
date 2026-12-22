// Shaders. Everything inside a globe is shaded in that globe's own local space,
// so a city looks identical whether it is 20 units wide or a bead on a plaza.
import * as THREE from './three.module.min.js';

export const CRAFTS = ['foil','paper','wood','knit','guadua','sugar','wax','crochet','ice','gold','clay','leather'];

const COMMON = /* glsl */`
precision highp float; precision highp sampler3D;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
vec4 voro(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h22(i+g)*.8+.1;float d=length(g+o-f);if(d<a){b=a;a=d;id=i+g;}else if(d<b)b=d;}return vec4(a,b-a,id);}
float pane(vec3 d,vec3 A,vec3 X,vec3 Y,vec2 s,float r,float mull){
  float k=dot(d,A);if(k<=.02)return 0.;vec2 q=vec2(dot(d,X),dot(d,Y))/k;float e=.02+r*1.3;
  vec2 m=smoothstep(s+e,s-e,abs(q));float w=m.x*m.y;
  if(mull>0.){vec2 b=smoothstep(.02,.05+r,abs(q));w*=mix(1.,b.x*b.y,step(r,.3));}
  return w/(1.+r*5.);}
// The dim room the globes live in: dusk above, a warm band of street light, one tall window, one strip lamp.
vec3 env(vec3 d,float r){
  vec3 c=mix(vec3(.018,.014,.030),vec3(.045,.065,.135),smoothstep(-.5,.9,d.y));
  c+=vec3(1.,.50,.22)*.16*exp(-abs(d.y+.05)*(7.-5.*r));
  c+=vec3(.75,.86,1.)*2.6*pane(d,vec3(-.6247,.5466,.5576),vec3(.6659,0.,.7460),vec3(-.4078,-.8374,.3640),vec2(.26,.40),r,1.);
  c+=vec3(1.,.72,.46)*1.5*pane(d,vec3(.8165,.4082,.4082),vec3(-.4472,0.,.8944),vec3(.3651,-.9129,.1826),vec2(.08,.55),r,0.);
  return c;}
`;

const CITY_V = /* glsl */`
attribute vec3 color; attribute vec4 surf;
varying vec3 vP,vN,vC; varying vec4 vS; varying float vD; varying vec2 vU;
void main(){vP=position;vN=normal;vC=color*color;vS=surf*vec4(1.,1.,4.,8.);
#ifdef TEX
vU=uv;
#endif
vec4 m=modelViewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}`;

const CITY_F = COMMON + /* glsl */`
varying vec3 vP,vN,vC; varying vec4 vS; varying float vD; varying vec2 vU;
uniform sampler3D uL,uO; uniform sampler2D uSh,uSh2,uG; uniform mat4 uShM,uShM2; uniform float uClose; uniform vec3 uCam; uniform vec4 uW;
uniform float uT,uNear,uGain,uFl,uKey;uniform vec3 uMoC,uAm0,uAm1;
const vec3 MOON=vec3(-.5121,.7682,.3841);
vec3 vol(vec3 p){vec3 q=(p-vec3(-10.,-1.,-10.))/vec3(20.,14.,20.);float f=exp(min(p.y+1.,0.)*.42);return texture(uL,q).rgb*f;}
float occ(vec3 p){return texture(uO,(p-vec3(-10.,-1.,-10.))/vec3(20.,14.,20.)).r;}
float pcf(sampler2D t,vec3 s,float e){vec2 q2=s.xy*1024.-.5,b=floor(q2),f=q2-b;float a=0.;for(int i=0;i<16;i++){vec2 o=vec2(float(i%4)-1.,float(i/4)-1.);vec2 w=vec2(i%4==0?1.-f.x:i%4==3?f.x:1.,i/4==0?1.-f.y:i/4==3?f.y:1.);a+=w.x*w.y*step(s.z-e,texture2D(t,(b+o+.5)/1024.).r);}return a/9.;}
// near the way in, a sharper map adds the thin shadows of eaves, tiles and railings, at half strength so walls keep their colour
float moonSh(vec3 p,vec3 n){
  vec3 s=(uShM*vec4(p+n*.05,1.)).xyz*.5+.5;float a=s.x<.01||s.y<.01||s.x>.99||s.y>.99?1.:pcf(uSh,s,.0035);
  if(uClose>.5&&a>0.){s=(uShM2*vec4(p+n*.010,1.)).xyz*.5+.5;vec2 k=min(s.xy,1.-s.xy);float e=smoothstep(.01,.06,min(k.x,k.y));if(e>0.)a*=mix(1.,pcf(uSh2,s,.0006),.55*e);}
  return a;}

struct Mat{vec3 c;float r,m,h,sss,sheen,glint;vec3 n;};
// amp fades each pattern out before it can alias
float amp(vec2 u){vec2 w=fwidth(u);return 1.-smoothstep(.12,.52,max(w.x,w.y));}
void craft(inout Mat M,vec2 u,vec3 n,vec3 p){
#if CRAFT==0 /* metallic paper over wire */
  vec4 v=voro(u*7.);float a=amp(u*7.);vec3 t=vec3(h22(v.zw),h21(v.zw+9.))-.5;
  M.n=normalize(M.n+t*.55*a);M.h=(fbm(u*26.)*.010)*a;M.r=mix(.34,.20+.2*h21(v.zw),a);M.m=.85;M.c=M.c*1.25+.02;M.glint=1.;
#elif CRAFT==1 /* cut paper */
  float a=amp(u*30.);M.h=(fbm(u*vec2(60.,24.))*.006+.004*step(.94,fract(u.y*2.7)))*a;M.c*=.92+.16*fbm(u*9.);
  M.c=mix(M.c,vec3(.95,.88,.74),.10);M.r=.95;M.m=0.;M.sss=.85;
#elif CRAFT==2 /* painted wood */
  float a=amp(u*vec2(30.,3.));float g=fbm(u*vec2(26.,1.8)+3.*vn(u*1.3));float pl=abs(fract(u.x*3.6)-.5);float gap=smoothstep(.47,.495,pl);
  M.h=(g*.010-gap*.03)*a;float worn=smoothstep(.62,.72,fbm(u*vec2(9.,2.6)+11.));
  M.c=mix(M.c*(.86+.28*g),vec3(.36,.22,.12)*(.7+.6*g),worn*.55)*(1.-.45*gap);M.r=.42+.3*worn;M.m=0.;
#elif CRAFT==3 /* stockinette knit */
  vec2 q=u*vec2(9.,11.);float a=amp(q);vec2 f=vec2(fract(q.x)-.5,q.y);float s=abs(f.x);f.y=fract(f.y+s*1.25)-.5;
  float d=length(vec2((s-.24)*1.9,f.y*1.05));float st=smoothstep(.62,.05,d);float yarn=.5+.5*sin((f.y*1.6+s*3.)*22.);
  M.h=(st*.050+yarn*st*.004)*a;vec2 id=floor(vec2(q.x,q.y));M.c*=mix(1.,(.42+.75*st)*(.88+.24*h21(id)),a);M.c=mix(M.c,vec3(dot(M.c,vec3(.33))),.08);M.r=.98;M.m=0.;M.sheen=.55;
#elif CRAFT==4 /* guadua cane */
  float k=7.;float x=u.x*k,id=floor(x),fx=fract(x)-.5;float a=amp(vec2(x,u.y*3.));float ny=u.y*1.15+h11(id)*3.;float fy=fract(ny);float node=smoothstep(.05,.0,abs(fy-.5));
  float r=sqrt(max(0.,.25-fx*fx));M.h=(r*.13+node*.010)*a;vec3 cane=mix(vec3(.66,.49,.20),vec3(.44,.46,.16),h11(id+4.));
  M.c=mix(M.c,cane*(.6+.55*dot(M.c,vec3(.33))*2.),.46);M.c*=mix(1.,(.35+1.35*r)*(1.-.35*node)*(.9+.2*fbm(u*vec2(40.,2.))),a);M.r=.38;M.m=0.;
#elif CRAFT==5 /* cane sugar */
  vec4 v=voro(u*34.);float a=amp(u*34.);vec3 t=vec3(h22(v.zw),h21(v.zw+9.))-.5;M.n=normalize(M.n+t*1.25*a);
  M.h=(fbm(u*8.)*.018);M.c=mix(M.c,vec3(.97,.94,.90),.26)*(.90+.2*h21(v.zw));M.r=.42;M.m=0.;M.sss=.55;M.glint=2.2*step(.72,h21(v.zw+3.))*a;
#elif CRAFT==6 /* candle wax */
  float a=amp(u*7.);float run=fbm(vec2(u.x*8.,u.y*.9))*.6+fbm(vec2(u.x*17.,u.y*1.4))*.4;M.h=run*.055*a;M.c=mix(M.c,vec3(.98,.90,.74),.20)*(.94+.10*run);M.r=.30;M.m=0.;M.sss=.95;
#elif CRAFT==7 /* crochet */
  vec2 q=u*vec2(7.,7.6);float a=amp(q);float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 f=fract(q)-.5;float d=length(f*vec2(.95,1.1));float puff=sqrt(max(0.,1.-d*d*3.6));
  float ang=atan(f.y,f.x);float hole=smoothstep(.16,.04,length(vec2(abs(f.x)-.5,f.y)));M.h=(puff*.075+.007*sin(ang*7.+d*20.)*puff-hole*.05)*a;
  float b=h11(row*1.7+floor(p.x*.2));vec3 al=mix(M.c,M.c.zxy,.0);M.c=mix(M.c,mix(al*1.15,al*.72,step(.5,b)),a);M.c*=mix(1.,.50+.62*puff,a)*(1.-.6*hole*a);M.r=.95;M.m=0.;M.sheen=.45;
#elif CRAFT==8 /* carved ice */
  vec4 v=voro(u*2.2+fbm(u*3.)*.5);float crack=smoothstep(.05,.0,v.y);float a=amp(u*5.);M.h=(fbm(u*4.)*.05)*a;vec3 t=vec3(h22(v.zw),h21(v.zw+5.))-.5;M.n=normalize(M.n+t*.20);
  M.c=mix(M.c,vec3(.56,.80,.97),.52)*(.72+.35*fbm(u*2.6+4.))+crack*.22;M.r=.10+.22*smoothstep(.45,.7,fbm(u*6.));M.m=0.;M.sss=1.15;M.glint=.5;
#elif CRAFT==9 /* hammered gold */
  vec4 v=voro(u*8.);float a=amp(u*8.);M.h=v.x*v.x*.050*a;vec3 gold=mix(vec3(1.,.74,.27),vec3(1.,.60,.22),fbm(u*.8));M.c=mix(gold,M.c*1.25,.42)*(.88+.24*v.x);M.r=.26+.14*fbm(u*12.);M.m=.62;M.glint=.55;
#elif CRAFT==10 /* Raquira clay */
  float a=amp(vec2(u.y*13.));float ring=sin(u.y*42.+2.*fbm(u*vec2(2.,.6)));M.h=(ring*.006+fbm(u*22.)*.012)*a;
  vec3 cl=mix(vec3(.70,.29,.13),vec3(.52,.19,.09),fbm(u*1.7));M.c=mix(M.c,cl,.42)*(.86+.28*fbm(u*11.));vec4 sv=voro(u*26.);float sa=amp(u*26.);M.c*=1.-.42*smoothstep(.24,.14,sv.x)*step(.72,h21(sv.zw+2.))*sa;M.r=.86;M.m=0.;
#else /* saddle leather */
  vec4 v=voro(u*24.);float a=amp(u*24.);M.h=smoothstep(0.,.35,v.y)*.012*a;vec2 g=abs(fract(u*1.05)-.5);float seam=smoothstep(.022,.0,abs(g.x-.44));float st=seam*step(.45,fract(u.y*11.));
  float b=amp(u*11.);M.h+=st*.02*b-smoothstep(.012,.0,abs(g.x-.49))*.02*b;vec3 lt=mix(vec3(.50,.23,.09),vec3(.30,.12,.05),fbm(u*1.9));
  M.c=mix(M.c,lt,.44)*(.82+.34*fbm(u*5.));M.c=mix(M.c,vec3(.95,.84,.60),st*.85*b);M.r=.46;M.m=0.;M.sheen=.12;
#endif
}
void main(){
  #ifndef GROUND
  float nf=smoothstep(uNear*.55,uNear,vD);if(nf<1.&&ign(gl_FragCoord.xy)>nf)discard;
#else
  if(vP.x>uW.x&&vP.x<uW.y&&vP.z>uW.z&&vP.z<uW.w)discard;
#endif
  vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 V=normalize(uCam-vP);
  Mat M;M.c=vC;
#ifdef TEX
  vec4 tx=texture2D(uG,vU);M.c*=pow(tx.rgb,vec3(2.2));
#endif
  M.r=vS.x;M.m=vS.y;M.h=0.;M.sss=0.;M.sheen=0.;M.glint=vS.y*.5;M.n=n;
  vec3 an=abs(n);vec2 u=an.y>.72?vP.xz:(an.x>an.z?vP.zy:vP.xy);
  float fine=floor(vS.w*.5+.02),cw=clamp(vS.w-2.*fine,0.,1.);u*=fine<.5?1.:fine<1.5?2.3:fine<2.5?4.6:8.;
  if(cw>.01){Mat K=M;craft(K,u,n,vP);float w=cw;K.h/=fine<.5?1.:fine<1.5?2.3:fine<2.5?4.6:8.;M.c=mix(M.c,K.c,w);M.r=mix(M.r,K.r,w);M.m=mix(M.m,max(K.m,M.m),w);M.h=K.h*w;M.sss=K.sss*w;M.sheen=K.sheen*w;M.glint=mix(M.glint,K.glint,w);M.n=normalize(mix(n,K.n,w));}
  // bump from height, in local space
  vec3 dx=dFdx(vP),dy=dFdy(vP);float hx=dFdx(M.h),hy=dFdy(M.h);{float lx=length(dx)*1.5+1e-9,ly=length(dy)*1.5+1e-9;hx/=1.+abs(hx)/lx;hy/=1.+abs(hy)/ly;}vec3 r1=cross(dy,M.n),r2=cross(M.n,dx);float det=dot(dx,r1);
  vec3 N=normalize(abs(det)*M.n-sign(det)*(hx*r1+hy*r2)+1e-9);if(!(dot(N,N)>.5))N=M.n;
  float ao=1.-.88*smoothstep(.04,.80,occ(vP+n*.30));ao*=mix(1.,.62+.38*smoothstep(0.,.45,vP.y+.02),step(an.y,.5)*step(-.05,vP.y));
  float sh=moonSh(vP,n);float nl=max(dot(N,MOON),0.),nv=max(dot(N,V),.001);
  float fl=1.+uFl*.10*(sin(uT*7.3+vP.x)+sin(uT*11.7+vP.z*2.));
  vec3 Lv=vol(vP+N*.55)*uGain*fl;vec3 amb=mix(uAm0,uAm1,N.y*.5+.5)*uKey;
  vec3 mo=uMoC*uKey;
  vec3 dif=M.c*(1.-M.m);vec3 o=dif*(amb*ao+Lv*ao+mo*nl*sh);
  if(M.sss>0.)o+=dif*M.sss*(vol(vP-n*.35)*uGain*fl*.60+mo*.10*max(dot(-N,MOON)+.5,0.));
  vec3 F0=mix(vec3(.045),M.c,M.m);vec3 F=F0+(1.-F0)*pow(1.-nv,5.)*(1.-M.r*.85);vec3 R=reflect(-V,N);
  vec3 sp=env(R,M.r)*uKey*mix(.5,1.,ao)+vol(vP+R*1.1)*uGain*fl*(1.15-.5*M.r);
  if(M.glint>0.){vec2 g=vec2(atan(R.z,R.x)*9.,R.y*16.);float s=h21(floor(g));vec2 c=fract(g)-.5;sp+=vol(vP+R*.8)*uGain*M.glint*6.*smoothstep(.34,.0,length(c))*step(.62,s)*(1.-M.r);}
  o+=sp*F*ao;vec3 H=normalize(V+MOON);float sp2=pow(max(dot(N,H),0.),mix(220.,8.,sqrt(M.r)));o+=mo*F0*sp2*sh*nl*mix(14.,1.4,sqrt(M.r));
  if(M.sheen>0.)o+=M.c*M.sheen*pow(1.-nv,2.5)*(Lv*1.4+amb*2.)*ao;
  o+=vC*vS.z*(1.+uFl*.12*sin(uT*9.+vP.x*7.+vP.z*5.));
  gl_FragColor=vec4(max(o,0.),1.);
}`;

const white = (() => { const t = new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1); t.needsUpdate = true; return t; })();

export function cityUniforms() {
  return { uL:{value:null},uO:{value:null},uSh:{value:null},uShM:{value:new THREE.Matrix4()},uSh2:{value:null},uShM2:{value:new THREE.Matrix4()},uClose:{value:0},uCam:{value:new THREE.Vector3()},
    uT:{value:0},uNear:{value:0},uGain:{value:1},uFl:{value:0},uKey:{value:1},uW:{value:new THREE.Vector4(9,8,9,8)},
    uMoC:{value:new THREE.Color(.529,.69,1.0925)},uAm0:{value:new THREE.Color(.066,.046,.056)},uAm1:{value:new THREE.Color(.100,.135,.245)} };
}
export function cityMaterial(craft, U, { tex = null, ground = false } = {}) {
  const d = { CRAFT: craft }; if (tex) d.TEX = 1; if (ground) d.GROUND = 1;
  return new THREE.ShaderMaterial({ vertexShader: CITY_V, fragmentShader: CITY_F, defines: d, uniforms: { ...U, uG: { value: tex || white } }, side: THREE.DoubleSide });
}
export const depthMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
  vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `void main(){gl_FragColor=vec4(1.);}` });

export function waterMaterial(U, tint) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uTint: { value: new THREE.Color(tint) } },
    vertexShader: `varying vec3 vP;varying float vD;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}`,
    fragmentShader: COMMON + /* glsl */`
varying vec3 vP;varying float vD;uniform sampler3D uL;uniform vec3 uCam,uTint;uniform float uT,uNear,uGain,uKey;
vec3 vol(vec3 p){return texture(uL,(p-vec3(-10.,-1.,-10.))/vec3(20.,14.,20.)).rgb;}
void main(){if(length(vP.xz)>9.62)discard;float nf=smoothstep(uNear*.55,uNear,vD);if(nf<1.&&ign(gl_FragCoord.xy)>nf)discard;
 vec2 p=vP.xz;float t=uT*.35;vec2 e=vec2(.05,0.);
 #define W(q) (fbm((q)*2.2+vec2(t,t*.6))+.5*fbm((q)*5.1-vec2(t*1.4,t)))
 float h=W(p),a=1.-smoothstep(.05,.5,fwidth(p.x)*5.);vec3 N=normalize(vec3(-(W(p+e.xy)-h)*1.1*a,1.,-(W(p+e.yx)-h)*1.1*a));
 vec3 V=normalize(uCam-vP),R=reflect(-V,N);R.y=abs(R.y);float f=.05+.95*pow(1.-max(dot(N,V),0.),4.);
 vec3 c=uTint*(vol(vP+vec3(0,.5,0))*uGain*.95+vec3(.42,.52,.72)*uKey*(.75+.5*h));c+=f*(env(R,.12)*vec3(.45,.6,.9)*uKey*.8+vol(vP+R*2.2)*uGain*1.5);gl_FragColor=vec4(c,1.);}` });
}

export function skyMaterial(top, low) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false,
    uniforms: { uOp: { value: 1 }, uA: { value: new THREE.Color(top) }, uB: { value: new THREE.Color(low) }, uT: { value: 0 } },
    vertexShader: `varying vec3 vP;void main(){vP=normalize(position-vec3(0.,3.,0.));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: COMMON + /* glsl */`
varying vec3 vP;uniform float uOp,uT;uniform vec3 uA,uB;
void main(){vec3 d=normalize(vP);float y=d.y+.3;vec3 c=mix(uB,uA,smoothstep(-.02,.75,y));
 float az=atan(d.x,-d.z);float cl=fbm(vec2(az*2.2,y*6.)+2.);c+=uB*.55*smoothstep(.45,.8,cl)*smoothstep(.7,.05,y);
 float r1=.10+.13*fbm(vec2(az*2.3+4.,1.))+.02*vn(vec2(az*22.,3.)),r2=.04+.12*fbm(vec2(az*3.4+9.,5.));
 c=mix(c,uB*.42+uA*.35,smoothstep(.006,-.006,y-r1));c=mix(c,uB*.18+uA*.30,smoothstep(.006,-.006,y-r2));
 vec2 g=vec2(az*34.,y*42.);vec2 id=floor(g);float s=h21(id);vec2 o=fract(g)-.5-(h22(id)-.5)*.6;
 c+=vec3(.85,.9,1.)*step(.93,s)*smoothstep(.10,.0,length(o))*(.6+.4*sin(uT*1.7+s*90.))*smoothstep(.25,.45,y)*.9;
 gl_FragColor=vec4(c,uOp);}` });
}

export function glassMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uCam: { value: new THREE.Vector3() }, uFade: { value: 1 }, uTint: { value: new THREE.Color('#9fc4ff') }, uIn: { value: new THREE.Color() } },
    vertexShader: `varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: COMMON + /* glsl */`
varying vec3 vP;uniform vec3 uCam,uTint,uIn;uniform float uFade;
float whorl(vec3 d,vec3 c,float r){vec3 e=normalize(d-c*dot(d,c));float a=acos(clamp(dot(d,c),-1.,1.))/r;if(a>1.)return 0.;vec2 q=vec2(dot(e,normalize(cross(c,vec3(0,1,0)))),dot(e,vec3(0,1,0)))*a;q.y*=.72;
 float w=.5+.5*sin(length(q+vec2(0.,.18*sin(q.x*3.)))*52.);return w*smoothstep(1.,.55,length(q*vec2(1.5,1.2)))*(.5+.5*vn(q*9.));}
void main(){vec3 n=normalize(vP-vec3(0.,3.,0.)),V=normalize(uCam-vP);float nv=max(dot(n,V),0.);vec3 R=reflect(-V,n);
 float F=.045+.955*pow(1.-nv,5.);vec3 e=env(R,.02);
 float sm=fbm(n.xy*5.+n.z*3.)*.6+.4*vn(n.xz*40.);float pr=whorl(n,normalize(vec3(.62,.30,.72)),.085)+whorl(n,normalize(vec3(.72,.18,.67)),.08)+whorl(n,normalize(vec3(-.70,.52,.50)),.085);
 float W=pane(R,vec3(-.6247,.5466,.5576),vec3(.6659,0.,.7460),vec3(-.4078,-.8374,.3640),vec2(.24,.36),.0,1.),B=pane(R,vec3(.8165,.4082,.4082),vec3(-.4472,0.,.8944),vec3(.3651,-.9129,.1826),vec2(.07,.5),.05,0.);
 vec3 c=e*(F*1.6+.02)+vec3(.78,.88,1.)*W*(.20+.10*sm)+vec3(1.,.74,.5)*B*.16;c+=env(R,.5)*(smoothstep(.45,.8,sm)*.10+pr*.55);
 float rim=pow(1.-nv,2.4),edge=smoothstep(.30,.10,nv);c+=uTint*.16*pow(1.-nv,3.)+uIn*.55*rim+mix(uTint,vec3(1.),.5)*.30*smoothstep(.16,.03,nv)*(.6+.4*n.y);
 vec2 dg=n.xy*260.;float dust=step(.9965,h21(floor(dg)))*smoothstep(.42,.12,length(fract(dg)-.5))*smoothstep(.0,.3,n.z)*smoothstep(.2,.9,uFade);c+=dust*.05;
 gl_FragColor=vec4(c*uFade,clamp(F*.45+pr*.05+edge*.42+W*.10,0.,1.)*uFade);}` });
}

const BULB_V = /* glsl */`
precision highp float;precision highp sampler2D;
attribute vec3 color;attribute vec4 aB;
uniform sampler2D uDepth;uniform vec2 uRes;uniform float uPx,uT,uGain,uFoc,uRange,uAp,uMaxC,uZn,uZf,uNear,uChOp,uCalm,uScale;uniform vec3 uCam;uniform vec4 uCh,uW;uniform float uWy;
varying vec3 vC;varying float vB;varying float vK;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float lin(vec2 uv){float z=texture2D(uDepth,uv).r*2.-1.;return 2.*uZn*uZf/(uZf+uZn-z*(uZf-uZn));}
void main(){
 vec3 p=position;float s=aB.x,ph=aB.z,g=aB.w;int m=int(aB.y+.5);float T=uT*uCalm;
 if(m==0)g*=.88+.12*sin(T*2.+ph*6.283);
 else if(m==1)g*=.22+.95*smoothstep(.45,.62,fract(ph-T*.35))*(1.-smoothstep(.9,1.,fract(ph-T*.35)));
 else if(m==2){g*=.80+.14*sin(T*9.+ph*40.)+.10*sin(T*17.+ph*91.);p.x+=.006*sin(T*6.+ph*30.);}
 else if(m==3)g*=.35+.65*(.5+.5*sin(T*1.1+ph*6.283));
 else if(m==4){float a=T*.22+ph*50.;p+=vec3(sin(a*1.3+ph*9.),sin(a*1.9+ph*17.)*.6,cos(a*1.1+ph*31.))*.55;g*=pow(max(0.,sin(T*.8+ph*60.)),2.);}
 else if(m==5){float c=fract(ph+T*.012);p.y+=c*7.5;p.xz+=vec2(sin(c*9.+ph*20.),cos(c*7.+ph*33.))*.45;g*=smoothstep(0.,.08,c)*(1.-smoothstep(.72,1.,c))*(.88+.12*sin(T*8.+ph*70.));}
 else if(m==6){float b=floor(ph),r=fract(ph)*977.;float L=fract(uT*.16+b*.381);float y=h11(r)*2.-1.,a=h11(r+3.7)*6.283;vec3 d=vec3(sqrt(1.-y*y)*vec2(cos(a),sin(a)),y).xzy;
   p+=d*s*46.*(1.-exp(-5.*L))*(.75+.25*h11(r+8.));p.y-=L*L*1.5;g*=smoothstep(0.,.03,L)*pow(1.-L,2.2)*(.6+.8*step(.5,fract(r*7.+uT*3.)));}
 else if(m==7){float c=fract(ph-T*.018);p.y+=c*10.;p.xz+=vec2(sin(c*13.+ph*20.),cos(c*11.+ph*33.))*.5;vec3 q=p-vec3(0.,3.,0.);g*=(1.-smoothstep(9.,9.7,length(q)))*(.5+.5*abs(sin(T*1.5+ph*80.)));}
 float d;vec4 mv;float vis=1.,k=0.;
#ifdef REFL
 float dw=p.y-uWy;p.y=2.*uWy-p.y;float t=(uCam.y-uWy)/max(uCam.y-p.y,1e-4);vec3 X=uCam+(p-uCam)*t;
 p.x+=sin(X.z*7.+uT*1.3+ph*3.)*.05*min(dw,2.);mv=modelViewMatrix*vec4(p,1.);d=-mv.z;float dx=d*t;
 float in_=step(uW.x,X.x)*step(X.x,uW.y)*step(uW.z,X.z)*step(X.z,uW.w)*step(length(X.xz),9.6);vec3 rv=normalize(uCam-X);g*=in_*(.10+.75*pow(1.-rv.y,3.))*exp(-dw*.10);
#else
 mv=modelViewMatrix*vec4(p,1.);d=-mv.z;
 vec3 e=p-uCam;float le=length(e);vec3 u=e/le;vec3 w=uCam-uCh.xyz;float b=dot(w,u),c=dot(w,w)-uCh.w*uCh.w,q=b*b-c;
 if(q>0.&&c>0.&&-b-sqrt(q)>0.&&-b-sqrt(q)<le&&length(p-uCh.xyz)>uCh.w)g*=1.-uChOp*smoothstep(0.,uCh.w*uCh.w*.05,q);if(c<=0.)g*=1.-uChOp;
#endif
 gl_Position=projectionMatrix*mv;if(d<uZn*1.2||g<.002){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
 g*=smoothstep(uNear*.5,uNear*1.3,d);
 float r=s*uPx/d,co=clamp(uAp*max(0.,abs(d-uFoc)-uRange)/d,0.,uMaxC);
 vec2 uv=gl_Position.xy/gl_Position.w*.5+.5;
#ifdef REFL
 float sd=lin(clamp(uv,.001,.999));vis=step(abs(sd-dx),.03*dx+.02*uScale);float RR=max(r*3.4,2.);vK=1.;g*=min(1.,r*r*1.6/(RR*RR)*5.);
#else
 float bias=s*2.2*uScale+.0015*d;vec2 of=max(r*.7,1.)/uRes;vis=0.;
 vis+=step(d-bias,lin(clamp(uv,.001,.999)))*.4;vis+=step(d-bias,lin(clamp(uv+vec2(of.x,0.),.001,.999)))*.15;vis+=step(d-bias,lin(clamp(uv-vec2(of.x,0.),.001,.999)))*.15;
 vis+=step(d-bias,lin(clamp(uv+vec2(0.,of.y),.001,.999)))*.15;vis+=step(d-bias,lin(clamp(uv-vec2(0.,of.y),.001,.999)))*.15;
 vB=smoothstep(.15,.7,co/(r+co+1e-4));float RR=mix(max(r*2.6,1.15),r+co,vB);g*=mix(min(1.,r*r*6.8/(RR*RR)),clamp(r*r*2.2/(RR*RR),0.,1.),vB);vK=0.;
#endif
 vC=color*g*vis*uGain;if(dot(vC,vec3(1.))<.0015){gl_Position=vec4(2.,2.,2.,1.);}
 gl_PointSize=2.*RR;
}`;
const BULB_F = /* glsl */`
precision highp float;varying vec3 vC;varying float vB;varying float vK;
void main(){vec2 q=gl_PointCoord*2.-1.;float d=length(q);
#ifdef REFL
 float a=exp(-q.x*q.x*26.)*exp(-q.y*q.y*3.2)*smoothstep(1.,.7,abs(q.y));gl_FragColor=vec4(vC*a,0.);
#else
 if(d>1.)discard;float core=smoothstep(.46,.24,d),halo=exp(-d*d*5.5)*.30*(1.-d);vec3 L=vec3(dot(vC,vec3(.33)));float hot=smoothstep(.26,.0,d);vec3 sharp=mix(vC,L*1.6+vC*.4,hot*.60)*core*1.15+vC*halo*1.5;
 float disc=smoothstep(1.,.90,d)*(.72+.45*smoothstep(.45,.95,d));gl_FragColor=vec4(mix(sharp,vC*disc,vB),0.);
#endif
}`;
export function bulbMaterial(shared, own, refl) {
  return new THREE.ShaderMaterial({ vertexShader: BULB_V, fragmentShader: BULB_F, defines: refl ? { REFL: 1 } : {}, uniforms: { ...shared, ...own },
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
}
