// Frame pipeline: scene -> contact shading -> depth-of-field gather -> bulbs (each its own bokeh disc) -> bloom pyramid -> film.
import * as THREE from './three.module.min.js';

const V = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const pass = (frag, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'precision highp float;varying vec2 v;' + frag, uniforms, defines, depthTest: false, depthWrite: false });
const u = value => ({ value });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false;
    this.fs = new THREE.Scene(); this.fs.add(this.quad);
    this.dof = pass(`uniform sampler2D t,z;uniform vec2 res;uniform float zn,zf,foc,range,ap,mx;
      float lin(vec2 p){float d=texture2D(z,p).r*2.-1.;return 2.*zn*zf/(zf+zn-d*(zf-zn));}
      float coc(float d){return clamp(ap*max(0.,abs(d-foc)-range)/d,0.,mx);}
      void main(){vec3 a=min(texture2D(t,v).rgb,vec3(40.));float d0=lin(v),c0=coc(d0),n=1.;
      #if TAPS>0
      float R=mx;for(int i=1;i<=TAPS;i++){float f=sqrt(float(i)/float(TAPS)),an=float(i)*2.39996;float rr=f*R;vec2 p=v+vec2(cos(an),sin(an))*rr/res;float d=lin(p),c=coc(d);if(d>d0)c=min(c,c0*2.);float w=smoothstep(rr-1.,rr+1.,c);a+=mix(a/n,min(texture2D(t,p).rgb,vec3(40.)),w);n+=1.;}
      #endif
      gl_FragColor=vec4(a/n,1.);}`, { t: u(null), z: u(null), res: u(new THREE.Vector2()), zn: u(1), zf: u(1), foc: u(1), range: u(1), ap: u(1), mx: u(1) }, { TAPS: 36 });
    // how much each point is hemmed in by what is right next to it, at half size, then smoothed along surfaces
    this.near = pass(`uniform sampler2D z;uniform vec2 res;uniform mat4 inv;uniform float zn,zf,rad,sc;
      float lin(vec2 p){float d=texture2D(z,p).r*2.-1.;return 2.*zn*zf/(zf+zn-d*(zf-zn));}
      vec3 at(vec2 p){vec4 q=inv*vec4(p*2.-1.,-1.,1.);vec3 r=q.xyz/q.w;return r/-r.z*lin(p);}
      void main(){vec2 e=1./res;vec3 P=at(v),a=at(v+vec2(e.x,0.))-P,b=P-at(v-vec2(e.x,0.)),c=at(v+vec2(0.,e.y))-P,d=P-at(v-vec2(0.,e.y));
      vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));float D=-P.z,o=0.;
      #if TAPS>0
      float r0=clamp(rad*sc/D,3.,res.y*.045),an=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,R=r0*D/sc;
      for(int i=0;i<TAPS;i++){float f=(float(i)+.5)/float(TAPS),t=an+float(i)*2.39996;vec2 q=v+vec2(cos(t),sin(t))*r0*mix(.06,1.,f*f)/res;vec3 w=at(q)-P;float l=length(w);o+=max(0.,dot(N,w)/(l+1e-6)-.10)*smoothstep(1.,.25,l/(R*1.6));}
      o=1.-min(.92,o*2.5/float(TAPS));
      #else
      o=1.;
      #endif
      gl_FragColor=vec4(o,D,0.,1.);}`, { z: u(null), res: u(new THREE.Vector2()), inv: u(new THREE.Matrix4()), zn: u(1), zf: u(1), rad: u(1), sc: u(1) }, { TAPS: 12 });
    this.lit = pass(`uniform sampler2D t,o;uniform vec2 px;void main(){vec4 c=texture2D(t,v);vec2 m=texture2D(o,v).rg;float s=0.,w=0.;
      for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++){vec2 q=texture2D(o,v+(vec2(x,y)+.5)*px).rg;float k=exp(-abs(q.g-m.g)/m.g*90.);s+=q.r*k;w+=k;}
      float a=s/max(w,1e-4),l=max(c.r,max(c.g,c.b));a=mix(a,1.,smoothstep(.55,1.6,l));gl_FragColor=vec4(c.rgb*a,1.);}`, { t: u(null), o: u(null), px: u(new THREE.Vector2()) });
    this.down = pass(`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);
      c+=texture2D(t,v).rgb*.125;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y)*2.*px;float w=(x==0&&y==0)?0.:(x==0||y==0?.0625:.03125);c+=texture2D(t,v+o).rgb*w;}
      c+=(texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb)*.125;
      if(k>0.){float l=max(c.r,max(c.g,c.b));c*=min(1.,14./max(l,1e-4));}gl_FragColor=vec4(max(c,0.),1.);}`, { t: u(null), px: u(new THREE.Vector2()), k: u(0) });
    this.up = pass(`uniform sampler2D t;uniform vec2 px;uniform float g;void main(){vec3 c=texture2D(t,v).rgb*.25;
      c+=(texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v-px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(0,1)).rgb+texture2D(t,v-px*vec2(0,1)).rgb)*.125;
      c+=(texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb)*.0625;gl_FragColor=vec4(c*g,1.);}`, { t: u(null), px: u(new THREE.Vector2()), g: u(1) });
    this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.film = pass(`uniform sampler2D t,b;uniform float T,ex,asp,fade;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec3 aces(vec3 c){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=a*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(o*c,0.,1.);}
      void main(){vec2 q=v-.5;float r2=dot(q*vec2(asp,1.),q*vec2(asp,1.));vec2 ca=q*r2*.0045;
      vec3 c=vec3(texture2D(t,v+ca).r,texture2D(t,v).g,texture2D(t,v-ca).b);c=c*.985+texture2D(b,v).rgb*.036;
      c*=ex*(1.-.42*smoothstep(.12,1.1,r2));{float l=max(c.r,max(c.g,c.b))+1e-5;vec3 hp=c/l*aces(vec3(l)).g;c=mix(aces(c),hp,.55);c=mix(c,c*c*(3.-2.*c),.22);}c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(h(gl_FragCoord.xy+fract(T)*91.)-.5)*.022;gl_FragColor=vec4(c*fade,1.);}`, { t: u(null), b: u(null), T: u(0), ex: u(1), asp: u(1), fade: u(1) });
    this.size(4, 4, 4, 36);
  }
  size(w, h, samples, taps, ao = 12) {
    this.dispose(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    const depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.scene = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples, depthTexture: depth });
    this.mid = new THREE.WebGLRenderTarget(w, h, o); this.mips = []; this.ao = ao ? new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType, format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }) : null; this.shaded = ao ? new THREE.WebGLRenderTarget(w, h, o) : null;
    if (this.near.defines.TAPS !== ao) { this.near.defines.TAPS = ao; this.near.needsUpdate = true; }
    for (let i = 0, a = w >> 1, b = h >> 1; i < 6 && a > 4 && b > 4; i++, a >>= 1, b >>= 1) this.mips.push(new THREE.WebGLRenderTarget(a, b, o));
    if (this.dof.defines.TAPS !== taps) { this.dof.defines.TAPS = taps; this.dof.needsUpdate = true; }
    this.w = w; this.h = h;
  }
  dispose() { for (const t of [this.scene, this.mid, this.ao, this.shaded, ...(this.mips || [])]) t && t.dispose(); }
  blit(m, target, clear = true) { this.quad.material = m; const r = this.r; r.setRenderTarget(target); if (clear) r.clear(); r.render(this.fs, this.cam); }
  render(scene, bulbs, camera, L, time) {
    const r = this.r, D = this.dof.uniforms;
    r.setRenderTarget(this.scene); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, camera);
    let pic = this.scene.texture; if (this.ao) { const N = this.near.uniforms, L2 = this.lit.uniforms; N.z.value = this.scene.depthTexture; N.res.value.set(this.w, this.h); N.inv.value.copy(camera.projectionMatrixInverse); N.zn.value = camera.near; N.zf.value = camera.far; N.sc.value = camera.projectionMatrix.elements[5] * this.h / 2; N.rad.value = L.foc * .030; this.blit(this.near, this.ao);
      L2.t.value = pic; L2.o.value = this.ao.texture; L2.px.value.set(1 / this.ao.width, 1 / this.ao.height); this.blit(this.lit, this.shaded); pic = this.shaded.texture; }
    D.t.value = pic; D.z.value = this.scene.depthTexture; D.res.value.set(this.w, this.h); D.zn.value = camera.near; D.zf.value = camera.far;
    D.foc.value = L.foc; D.range.value = L.range; D.ap.value = L.ap; D.mx.value = Math.min(L.max, 16 * this.h / 900);
    this.blit(this.dof, this.mid); r.setRenderTarget(this.mid); r.render(bulbs, camera);
    let src = this.mid; this.mips.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.k.value = i ? 0 : 1; this.blit(this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i], d = this.mips[i - 1]; this.up.uniforms.t.value = s.texture; this.up.uniforms.px.value.set(1 / s.width, 1 / s.height); this.up.uniforms.g.value = .92; this.blit(this.up, d, false); }
    const F = this.film.uniforms; F.t.value = this.mid.texture; F.b.value = this.mips[0].texture; F.T.value = time; F.asp.value = this.w / this.h; F.ex.value = L.ex; F.fade.value = L.fade;
    this.blit(this.film, null);
  }
}
