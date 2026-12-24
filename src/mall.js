// Convocation Mall only: a physically based surface shader and the batch that feeds it.
// Everything is worked out from position, so there are no image files. The floor reflects a simple box model of the Mall
// (roof, side walls, sky) instead of a second render, and contact shading comes from a small map baked at load.
import * as THREE from 'three';
import { CO, SI } from './util.js';
import { Batch, C, U } from './mat.js';

const U0 = -247,
  UW = 184,
  V0 = -20.6,
  VW = 41.2,
  inMall = (u, v, y) => u > U0 && u < U0 + UW && Math.abs(v) < 20.6 && y > -17.5;
export const FLOOR = (u) =>
  u < -221.5
    ? -6.75
    : u < -212
      ? -6.15
      : u < -144
        ? -6.8
        : u < -124
          ? -5.9
          : u < -95
            ? -6.75
            : u < -88.5
              ? -5.7
              : -3.5;
export const mallU = { uEve: { value: 0 }, uAO: { value: null } };

export class MallBatch extends Batch {
  constructor() {
    super(true);
    this.o = new Batch(true);
    this.e = [];
    this.foot = [];
    this.ed = null;
    this.rs = 7;
  }
  rnd() {
    this.rs = (this.rs * 16807) % 2147483647;
    return this.rs / 2147483647;
  }
  tri(a, b, c, n, col, k, f, wa, wb, wc) {
    if (!inMall((a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3, (a[1] + b[1] + c[1]) / 3))
      return this.o.tri(a, b, c, n, col, k > 8 ? 0 : k, f, wa, wb, wc);
    // same winding rule as the base class, applied here so the edge data stays with its corner
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2],
      cr = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    let E = this.ed || [Z, Z, Z];
    if (n && cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) E = [E[0], E[2], E[1]];
    super.tri(a, b, c, n, col, k, f, wa, wb, wc);
    for (const e of E) this.e.push(...e);
  }
  quad(a, b, c, d, n, col, k = 0, f, w) {
    col = C(col);
    w = w || [];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      H = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]),
      P = [
        [0, 0, L, H],
        [L, 0, L, H],
        [L, H, L, H],
        [0, H, L, H],
      ];
    this.ed = [P[0], P[1], P[2]];
    this.tri(a, b, c, n, col, k, f, w[0], w[1], w[2]);
    this.ed = [P[0], P[2], P[3]];
    this.tri(a, c, d, n, col, k, f, w[0], w[2], w[3]);
    this.ed = null;
    return this;
  }
  box(u0, u1, v0, v1, y0, y1, ...r) {
    if (u1 > U0 && u0 < U0 + UW) this.foot.push([u0, u1, v0, v1, y0, y1, 1]);
    return super.box(u0, u1, v0, v1, y0, y1, ...r);
  }
  blob(u, v, r, y, w) {
    this.foot.push([u - r, u + r, v - r, v + r, y, y + 1, w, r]);
  }
  // a shrub: a dark core with loose leaves around it, lit as one soft mass
  leaf(u, v, y, r, col) {
    if (!inMall(u, v, y)) return this.o.leaf(u, v, y, r, col);
    const c = C(col),
      n = Math.round(58 * Math.min(1.3, r / 0.7));
    super.leaf(u, v, y, r * 0.72, '#2f3d1f');
    for (let i = 0; i < n; i++) {
      const t = this.rnd() * 6.283,
        h = -0.25 + this.rnd() * 1.25,
        q = Math.sqrt(Math.max(0, 1 - h * h)),
        R = r * (0.72 + 0.42 * this.rnd()),
        N = [Math.cos(t) * q, h, Math.sin(t) * q],
        P = [u + N[0] * R, y + r * 0.5 + N[1] * R * 0.85, v + N[2] * R],
        s = 0.07 + this.rnd() * 0.09,
        a = this.rnd() * 6.283,
        X = [Math.cos(a) * s, (this.rnd() - 0.5) * s, Math.sin(a) * s],
        Y = [-Math.sin(a) * s * 1.5, (this.rnd() - 0.2) * s * 1.7, Math.cos(a) * s * 1.5],
        k = (0.55 + (0.5 * (h + 0.25)) / 1.25) * (0.75 + 0.5 * this.rnd()),
        K = { r: c.r * k * 1.05, g: c.g * k, b: c.b * k * 0.8 },
        p = (e, f) => [P[0] + X[0] * e + Y[0] * f, P[1] + X[1] * e + Y[1] * f, P[2] + X[2] * e + Y[2] * f],
        m = [N[0] * 0.7, 0.45 + N[1] * 0.5, N[2] * 0.7],
        l = Math.hypot(...m),
        M = m.map((z) => z / l);
      this.tri(p(-1, 0), p(0, -1), p(1, 0), M, K, 5);
      this.tri(p(-1, 0), p(1, 0), p(0, 1), M, K, 5);
    }
    return this;
  }
  bake() {
    // contact shading for the two floor levels: what stands on the floor, blurred at two sizes
    const W = 2048,
      H = 460,
      out = new Uint8Array(W * H * 4),
      sx = W / UW,
      sy = H / VW,
      tmp = new Float32Array(W * H);
    const blur = (src, r) => {
      let a = src;
      for (let pass = 0; pass < 2; pass++) {
        const t = new Float32Array(W * H);
        for (let y = 0; y < H; y++) {
          let s = 0;
          for (let x = -r; x < W; x++) {
            if (x + r < W) s += a[y * W + x + r];
            if (x - r - 1 >= 0) s -= a[y * W + x - r - 1];
            if (x >= 0) t[y * W + x] = s / (2 * r + 1);
          }
        }
        const o = new Float32Array(W * H);
        for (let x = 0; x < W; x++) {
          let s = 0;
          for (let y = -r; y < H; y++) {
            if (y + r < H) s += t[(y + r) * W + x];
            if (y - r - 1 >= 0) s -= t[(y - r - 1) * W + x];
            if (y >= 0) o[y * W + x] = s / (2 * r + 1);
          }
        }
        a = o;
      }
      return a;
    };
    for (let lv = 0; lv < 2; lv++) {
      tmp.fill(0);
      for (const [u0, u1, v0, v1, y0, y1, w, r] of this.foot) {
        const a = Math.max(0, Math.round((u0 - U0) * sx)),
          b = Math.min(W, Math.round((u1 - U0) * sx)),
          c = Math.max(0, Math.round((v0 - V0) * sy)),
          d = Math.min(H, Math.round((v1 - V0) * sy));
        for (let x = a; x < b; x++) {
          const F = lv ? -3.5 : FLOOR(U0 + (x + 0.5) / sx);
          if (y0 > F + 0.5 || y1 < F + 0.25) continue;
          for (let y = c; y < d; y++) {
            if (r && Math.hypot((x - (a + b) / 2) / sx, (y - (c + d) / 2) / sy) > r) continue;
            if (w > tmp[y * W + x]) tmp[y * W + x] = w;
          }
        }
      }
      const s = blur(tmp, 2),
        l = blur(tmp, 11);
      for (let i = 0; i < W * H; i++)
        out[i * 4 + lv] = 255 * Math.max(0, 1 - 0.5 * Math.min(1, s[i] * 1.3) - 0.75 * Math.min(0.62, l[i]));
    }
    const t = new THREE.DataTexture(out, W, H);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    mallU.uAO.value = t;
  }
  mesh(mat) {
    const m = super.mesh(mat);
    m.geometry.setAttribute('ed', new THREE.BufferAttribute(new Float32Array(this.e), 4));
    return m;
  }
}
const Z = [0, 0, 0, 0],
  f6 = (v) => v.toFixed(6);
const FN = `      vec3 cf(vec3 a){ return vec3(a.x*${f6(CO)}+a.z*${f6(SI)}, a.y, -a.x*${f6(SI)}+a.z*${f6(CO)}); }
      float h2(vec2 p){ return texelFetch(uNoise, ivec2(mod(p,256.)),0).b; }
      // what a ray leaving p would see: glazed lattice roof, finned side walls, or sky. r widens the soft edges.
      vec3 envc(vec3 p, vec3 R, float r){
        float h=clamp(R.y,0.,1.); vec3 sky=mix(uSkyHor,uSkyTop,pow(h,.55))*1.05; vec3 col=p.y<-3.?mix(vec3(.27,.265,.26),sky,smoothstep(0.,.17+r*.3,R.y)):sky; float w=.6+r*9.;
        if(R.y>.004 && p.y<3.9){ float t=(3.95-p.y)/R.y; vec2 q=p.xz+R.xz*t; float in_=smoothstep(-220.-w,-220.+w,q.x)*(1.-smoothstep(-131.-w,-131.+w,q.x)); in_*=1.-smoothstep(60.,170.,t);
          float l=smoothstep(.25,.75,abs(fract(q.x/2.35)-.5)*2.); l=mix(l,.5,clamp(t*.02+r*2.,0.,1.)); vec3 roof=mix(vec3(.075,.058,.048),sky*.9,.16+.3*l)+vec3(.10,.045,.015)*uEve; col=mix(sky,roof,in_); }
        float side=R.z<0.?-13.5:13.5; float tv=(side-p.z)/(abs(R.z)<1e-4?1e-4:R.z);
        if(tv>0.){ vec3 q=p+R*tv; float can=smoothstep(-221.,-219.,q.x)*(1.-smoothstep(-132.,-130.,q.x)); float topY=mix(-2.5,3.9,can); float hit=1.-smoothstep(topY-.2-r*3.,topY+.2+r*3.,q.y);
          float open=smoothstep(-2.5,-2.3,q.y)*(1.-smoothstep(-.1,.15,q.y))+(1.-smoothstep(-4.3,-4.1,q.y))*.75; vec3 wl=mix(vec3(.25,.245,.235),vec3(.045,.045,.048),open)*mix(1.,.8,can); wl*=.85+.3*step(.5,fract(q.x/2.35)); wl+=vec3(.55,.27,.08)*uEve*.5*(open*.7+.3); col=mix(col,wl,hit*(1.-smoothstep(25.,115.,tv))); }
        return R.y<-.02 ? mix(col,vec3(.16),.8) : col; }
`;
export const ENV = 'uniform sampler2D uNoise; uniform vec3 uSkyTop,uSkyHor; uniform float uEve;\n' + FN;

export function mallMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, mallU);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      attribute float kind; attribute vec4 fac, ed; attribute vec3 wuv; varying float vK; varying vec4 vF, vE; varying vec3 vW, vP, vWN;`,
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vK=kind; vF=fac; vE=ed; vW=wuv; vP=position; vWN=normal;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      uniform sampler2D uNoise, uAO; uniform vec3 uSkyTop, uSkyHor; uniform float uEve;
      varying float vK; varying vec4 vF, vE; varying vec3 vW, vP, vWN;
      float gR, gA, gH, gS, gM; vec3 gE;
      ${FN}
      float fy(float u){ return u<-221.6?-6.75:u<-212.?-6.15:u<-144.?-6.8:u<-124.?-5.9:u<-95.?-6.75:u<-88.5?-5.7:-3.5; }
      float canopy(vec3 p){ return smoothstep(-226.,-210.,p.x)*(1.-smoothstep(-141.,-125.,p.x))*smoothstep(4.6,3.4,p.y); }
      vec3 bump(vec3 N, float h, float fd){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), a=cross(sy,N), b=cross(N,sx); float d=dot(sx,a)*fd; return normalize(abs(d)*N-sign(d)*(dFdx(h)*a+dFdy(h)*b)); }
      // one course of stone: returns id in xy, distance to the nearest joint in z
      vec3 stone(vec2 q, float w, float l){ float row=floor(q.x/w); float o=h2(vec2(row,7.))*l; float k=(q.y+o)/l; float id=floor(k); float sp=.36+.28*h2(vec2(id+3.,row)); float f=fract(k); vec2 e; if(f<sp){ e.x=min(f,sp-f)*l; id*=2.; } else { e.x=min(f-sp,1.-f)*l; id=id*2.+1.; } e.y=min(fract(q.x/w),1.-fract(q.x/w))*w; return vec3(id,row,min(e.x,e.y)); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      { vec3 c=diffuseColor.rgb, P=cf(vP), N=cf(normalize(vWN)); int k=int(vK+.5); gR=.85; gA=1.; gH=0.; gS=1.; gM=0.; gE=vec3(0.);
        vec2 tp=abs(N.y)>.5?P.xz:vec2(abs(N.x)>.5?P.z:P.x,P.y); float px=length(fwidth(P)), near=1.-smoothstep(.006,.05,px), mid=1.-smoothstep(.05,.3,px);
        float n1=texture2D(uNoise,tp*.013).r, n2=texture2D(uNoise,tp*.11).g, n3=texture2D(uNoise,tp*.9).g, n4=texture2D(uNoise,tp*5.3).g, can=canopy(P), F0y=fy(P.x+N.x*.08);
        float edge=vE.z>.0?min(min(vE.x,vE.z-vE.x),min(vE.y,vE.w-vE.y)):1.;
        // ambient: roof overhead, recesses behind the walls, contact with the floor
        float rec=smoothstep(14.,16.5,abs(P.z+.7)); gA=mix(1.,N.y>.5?1.32:1.12,can)*mix(1.,.55,can*rec);
        vec2 au=vec2((P.x+247.)/184.,(P.z+20.6)/41.2); vec2 ao=texture2D(uAO,au).rg;
        if(N.y>.5){ if(abs(P.y-F0y)<.12) gA*=ao.r; else if(abs(P.y+3.5)<.12) gA*=ao.g; } else if(abs(N.y)<.5){ float g=P.y-(P.y>-3.55&&abs(P.z+N.z*.1-.2)>12.45?-3.5:F0y); gA*=1.-.5*exp(-max(g,0.)*2.2)-.14*exp(-max(g,0.)*.5); } else gA*=.62;
        if(P.y>3.8) gA=mix(gA,N.y>.5?.9:.95,step(P.y,6.38));
        float ar=step(P.y,-3.84)*(P.z<0.?step(P.z,-12.35)*(step(P.x,-221.6)+step(-121.,P.x)*step(P.x,-105.)):step(12.75,P.z)*(step(P.x,-221.6)+step(-212.,P.x)*step(P.x,-144.))); float ad=P.z<0.?-12.3-P.z:P.z-12.7; gA*=mix(1.,.62+.4*exp(-ad*.6),ar);
        float lampw=ar*(.20+.55*uEve)*(.45+.55*pow(.5+.5*cos(P.x*1.3426),2.))*(N.y<-.5?.8:1.);
        if(k==1||k==7){
          float up=step(-4.6,P.y), arc=step(12.45,abs(P.z-.2))*(1.-up); vec3 st=stone(P.zx,.305,mix(1.22,1.5,up)); float r=h2(st.xy), r2=h2(st.yx+31.), j=1.-smoothstep(.003,.008+px*.8,st.z);
          float cl=textureLod(uNoise,vec2(st.x*.6,st.y*.305)*.034,0.).g, mall=smoothstep(-214.,-211.,P.x)*(1.-smoothstep(-124.,-121.,P.x)), aq=smoothstep(-122.,-120.,P.x);
          vec3 lt=mix(vec3(.37,.38,.385),vec3(.47,.47,.46),aq), md=mix(vec3(.27,.283,.30),vec3(.42,.422,.415),aq), dk=mix(vec3(.175,.187,.205),vec3(.265,.275,.29),aq); lt=mix(lt,md,mall*.7);
          float pk=mix(r,.5,(1.-mid)*.75), q1=mix(.20+.28*cl,.20,aq); vec3 s=pk<q1?dk:pk<.86?md:lt; s=mix(s,mix(dk,md,.65),(1.-mid)*.5);
          float red=mix(.42,.93,smoothstep(-198.,-150.,P.x)); vec3 rd=mix(vec3(.29,.195,.165),vec3(.345,.245,.21),r); s=mix(s,mix(rd,vec3(.30,.20,.165),step(.8,r)),mall*step(mix(r2,.45,(1.-mid)*.8),red));
          vec2 bz=vec2(min(abs(P.z+7.),abs(P.z-7.3)),min(min(abs(P.x+239.6),abs(P.x+226.6)),min(abs(P.x+110.2),abs(P.x+97.4)))); float bd=(1.-smoothstep(.60,.62+px,min(bz.x,bz.y)))*(1.-up)*(1.-arc); s=mix(s,mix(vec3(.52,.445,.395),vec3(.49,.455,.415),r)*(.95+.08*r2),bd*mix(.95,.8,mall)); j*=1.-.55*bd; s=mix(s,mix(vec3(.31,.30,.29),s,.55),arc); s=mix(s,mix(vec3(.42,.415,.405),s,.3),up);
          s*=.86+.16*n4*near+.2*n3+.1*(r2-.5); s*=.8+.36*n1;
          float damp=smoothstep(.44,.86,texture2D(uNoise,P.xz*.021+.37).r*.8+n3*.12+.08*n2)*(1.-up); s*=1.-.38*damp; s=mix(s,vec3(.115,.112,.108),j*.55*mid); c=s;
          gR=mix(.50+.2*r2+.12*(n4-.5),.13,damp)+.3*j*mid; gS=1.-.7*j*mid; gH=(-.0045*j+.0016*(r-.5)*(1.-j)+.0011*n4*(1.-damp))*near*near;
        } else if(k==0){
          float vert=step(abs(N.y),.5); c*=vec3(.87,.89,.92); float bw=.14, b=tp.x/bw, id=floor(b), f=fract(b), rb=h2(vec2(id,floor(tp.y/2.4+h2(vec2(id,3.))))); float jn=1.-smoothstep(.02,.05+px*8.,min(f,1.-f));
          float drip=texture2D(uNoise,vec2(tp.x*.55,P.y*.022)).g, topD=vert>.5&&vE.w>0.?min(abs(vW.z-vW.y),6.):.6;
          c*=.72+.30*n1+.20*n2+.10*n3; c*=mix(1.,.95+.09*rb,vert*mid); c*=1.-.05*jn*vert*mid; c*=1.-vert*.24*smoothstep(.46,.74,drip)*exp(-topD*.55); c=mix(c,c*vec3(.80,.84,.74),vert*.5*smoothstep(.62,.8,n2)*exp(-topD*1.4));
          float pit=smoothstep(.70,.80,n4)*near; c*=1.-.28*pit; float wear=(1.-smoothstep(.0,.022,edge))*(1.-smoothstep(.0,.03,px)); c*=1.+.16*wear;
          vec2 th=abs(fract(tp/vec2(1.2,.95)+.5)-.5)*vec2(1.2,.95); float ag=smoothstep(.56,.8,texture2D(uNoise,tp*11.).g)*near*step(P.y,-.6); c*=1.+.20*(ag-.35)*step(P.y,-.6); float hole=vert*step(1.1,vE.w)*step(2.,vE.z)*(1.-smoothstep(.016,.02+px,length(th)))*mid; c*=1.-.6*hole;
          gR=.80+.12*n3; gH=(.0016*rb*vert-.0022*jn*vert-.0012*pit+.0013*n4)*near-.008*hole*near-.010*pow(clamp(1.-edge/.014,0.,1.),2.)*(1.-smoothstep(.002,.012,px));
          if(N.y>.5){ float dm=smoothstep(.58,.74,n1*.6+n3*.4); c*=1.-.22*dm; gR=mix(gR,.4,dm); }
        } else if(k==6){ float g=texture2D(uNoise,abs(N.y)>.5?(vE.z>vE.w?vec2(vE.x*.05,vE.y*3.):vec2(vE.y*.05,vE.x*3.)):vec2(tp.x*.05,tp.y*3.)).g; c*=.62+.62*g; gR=.62; gH=.0012*g*near; gA*=.9;
        } else if(k==5){ c*=.7+.45*n2; gR=.6; gA*=.85; gE=c*uSkyHor*.05;
        } else if(k==9){ c=vec3(.017,.018,.020)*(1.+.8*n4*near); vec2 d=P.xz-vec2(-233.1,-1.9); float a=atan(d.y,d.x)/6.28318*16.; float jj=(1.-smoothstep(.004,.008+px,abs(fract(a+.5)-.5)*.3927*length(d)))*step(3.6,length(d)); gR=.14+.14*n3+.3*jj; gH=-.003*jj*near; c*=1.6-.5*jj;
        } else if(k==10){ gR=.34; } else if(k==11){ gE=c*(1.1+1.9*uEve); c*=.2; } else if(k==13){ c*=.34; gR=.17+.12*n3; gM=1.; c*=1.-.25*smoothstep(.5,.8,texture2D(uNoise,vec2(atan(P.z+1.9,P.x+233.1)*2.,P.y*.1)).g); } else if(k==12){ float w=sin(vE.x*160.)*sin(vE.y*160.); c*=.86+.14*n2+.06*w*near; gR=.9; gE=c*uSkyHor*.10;
        } else if(k==2){ c*=.25; gR=.05;
        } else if(k==8){ float d=.55+.25*n2; vec3 sk=mix(uSkyHor,uSkyTop,.35); gE=N.y>.5?sk*.42:sk*d*(P.y>5.?1.15:.62)*(1.-.25*uEve); c*=.12; gR=.16; gA=1.;
        } else if(k==4){
          c*=.62+.3*n1+.15*n2; float fh=vF.x,h=vW.y,topY=floor(vW.z/fh+.05)*fh; gR=.85; if(fh<=.1) c*=1.; else if(h>.02&&h<topY){
            float bx=vW.x/vF.y, yy=h/fh, b=fract(bx)-.5, f=fract(yy), ax=fwidth(bx)*.7+1e-4, ay=fwidth(yy)*.7+1e-4, sill=max(0.,(1.-vF.w)*.55), head=sill+vF.w;
            float w=(1.-smoothstep(vF.z*.5-ax,vF.z*.5+ax,abs(b)))*smoothstep(sill-ay,sill+ay,f)*(1.-smoothstep(head-ay,head+ay,f)); w=mix(w,vF.z*vF.w,smoothstep(.35,1.1,fwidth(bx)+fwidth(yy)));
            // look into a simple lit room behind the glass
            vec3 V=cf(normalize(vP-cameraPosition)); float RW=vF.y*3., dn=max(-dot(V,N),.02), sd=abs(N.z)>.5?V.x:V.z; vec2 rid=vec2(floor(vW.x/RW),floor(yy)); float x=vW.x-rid.x*RW, y=f*fh, DP=4.5;
            float tb=DP/dn, tx=(sd>0.?RW-x:x)/max(abs(sd),1e-3), ty=(V.y>0.?fh-y:y)/max(abs(V.y),1e-3), t=min(tb,min(tx,ty)), z=t*dn, hx=x+sd*t, hy=y+V.y*t; float rr=h2(rid+11.);
            vec3 rm=t==ty?(V.y>0.?vec3(.34,.33,.31)+3.2*step(abs(fract(hx/1.6)-.5),.07)*step(abs(fract(z/2.2)-.5),.32):vec3(.12,.105,.09)):t==tb?mix(vec3(.38,.33,.27),vec3(.16,.13,.11),step(.62,fract(hx*.55+rr))*step(hy,2.2)):vec3(.30,.28,.25);
            float lit=(rr>.25?1.:.25)*(.13+.75*uEve); rm*=mix(vec3(1.,.93,.82),vec3(1.,.78,.5),uEve)*lit*(1.15-z*.12); gE=rm*w; c=mix(c,vec3(.012),w); gR=mix(gR,.05,w); gA=mix(gA,max(gA,.75),w); gH=0.; } }
        // evening uplights along the piers and the fins
        if(k==0||k==4){ float inn=step(abs(P.z+.7),17.)*step(abs(N.y),.5)*step(-220.5,P.x)*step(P.x,-130.); float up=exp(-max(P.y-.4,0.)*.55)*step(.05,P.y)*step(P.y,3.9)+exp(-max(P.y-F0y,0.)*.75)*step(P.y,-3.6)*.8+exp(-max(P.y+3.4,0.)*.8)*step(-3.5,P.y)*step(P.y,.1); float sp=.45+.55*pow(.5+.5*cos(P.x*2.674),2.); gE+=c*vec3(1.,.56,.24)*1.6*uEve*inn*up*sp*step(.35,dot(vec2(N.x*.6,N.z),vec2(N.x,-sign(P.z)))+.4); }
        if(k==6&&P.y>3.8) gE+=c*vec3(1.,.45,.16)*.7*uEve*smoothstep(6.,17.,abs(P.z));
        gE+=c*vec3(1.,.72,.42)*lampw*step(.5,1.-step(1.5,abs(float(k)-3.))*0.); diffuseColor.rgb=c; }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.05,1.);')
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n if(gH!=0.||true) normal=bump(normal,gH,faceDirection);',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance+=gE;',
      )
      .replace(
        '#include <aomap_fragment>',
        `vec3 Pc=cf(vP); reflectedLight.indirectDiffuse*=gA*mix(vec3(1.),vec3(1.27,1.20,1.14),canopy(Pc));
      // sunlight that gets through the glazed lattice, softened, laid over the real shadow of the roof
      #if NUM_DIR_LIGHTS > 0
      if(Pc.y<3.6){ vec3 S=cf(inverseTransformDirection(directionalLights[0].direction,viewMatrix)); float t=(4.6-Pc.y)/max(S.y,.05); vec2 h=Pc.xz+S.xz*t; float tz=Pc.z+S.z*(3.7-Pc.y)/max(S.y,.05);
        float in_=smoothstep(-220.5,-219.,h.x)*(1.-smoothstep(-132.,-130.5,h.x))*smoothstep(-15.9,-14.9,tz)*(1.-smoothstep(13.2,14.2,tz)); vec2 g=abs(fract(h/vec2(2.1,1.9))-.5)*2.; float pt=(.35+.65*smoothstep(.18,.62,g.x))*(.35+.65*smoothstep(.2,.6,g.y)); pt=mix(pt,.5,smoothstep(.1,.6,fwidth(h.x)+fwidth(h.y)));
        reflectedLight.directDiffuse+=diffuseColor.rgb*RECIPROCAL_PI*directionalLights[0].color*clamp(dot(normal,directionalLights[0].direction),0.,1.)*in_*pt*.42; }
      #endif
      { vec3 Vw=normalize(vP-cameraPosition), Nw=inverseTransformDirection(normal,viewMatrix), Rw=reflect(Vw,Nw); float nv=clamp(-dot(Vw,Nw),0.,1.), r=clamp(gR,.04,1.);
        vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; vec2 br=vec2(-1.04,1.04)*a+q.zw;
        vec3 e=envc(cf(vP),cf(Rw),r); reflectedLight.indirectSpecular+=e*(mix(.045,.62,gM)*br.x+br.y)*gS*mix(1.,gA,.45); }`,
      );
  };
  return m;
}
