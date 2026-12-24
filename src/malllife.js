// Convocation Mall only: the fountain water and the planting. Textures are drawn at load, no image files.
import * as THREE from 'three';
import { toXZ } from './util.js';
import { U, C } from './mat.js';
import { mallU, ENV } from './mall.js';

const L = {
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uSC: { value: new THREE.Color(1, 1, 1) },
  uAm: { value: new THREE.Color(1, 1, 1) },
};

// ---------------------------------------------------------------- water
const HEAD = `uniform vec3 uSun,uSC,uAm; uniform float uTime;\n#include <common>\n#include <fog_pars_fragment>\n`,
  TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}';
const uni = (o) => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U, ...mallU, ...L, ...o });

export function buildFountain(scene, world, fu, fv, Y) {
  const [fx, fz] = toXZ(fu, fv),
    cen = { uC: { value: new THREE.Vector2(fx, fz) } },
    put = (m, y) => {
      m.position.set(fx, y, fz);
      scene.add(m);
      return m;
    };
  const vs = `varying vec3 vP;\n#include <fog_pars_vertex>\nvoid main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vec4 mvPosition=viewMatrix*vec4(vP,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`;
  const surf = (film) =>
    new THREE.ShaderMaterial({
      fog: true,
      uniforms: uni(cen),
      vertexShader: vs,
      fragmentShader: `uniform vec2 uC; varying vec3 vP;\n${HEAD}${ENV}
    #define FILM ${film ? 1 : 0}
    // expanding rings from drops landing at random spots in a grid
    vec2 drops(vec2 p, float s, float sp){ vec2 g=vec2(0.), q=p*s, c=floor(q); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 k=c+vec2(i,j); float r=h2(k+37.), t=uTime*sp+r*9., n=floor(t), f=fract(t); vec2 o=vec2(h2(k+n*3.),h2(k.yx+n*5.+11.)); vec2 d=q-k-o; float l=length(d)+1e-4, w=l-f*1.05; g+=d/l*sin(w*26.)*exp(-w*w*70.)*(1.-f)*(1.-f); } return g; }
    float caus(vec2 q, float t){ vec2 p=mod(q,6.28318)-250., i=p; float c=1.; for(int n=0;n<4;n++){ float s=t*(1.-3.5/float(n+1)); i=p+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x)); c+=1./length(vec2(p.x/(sin(i.x+s)/.005),p.y/(cos(i.y+s)/.005))); } c=1.17-pow(c/4.,1.4); return min(pow(abs(c),8.),1.6); }
    void main(){ vec2 p=vP.xz-uC; float r=length(p), a=atan(p.y,p.x); vec2 dir=p/max(r,.01); float far=length(cameraPosition-vP), fine=1.-smoothstep(14.,45.,far);
      vec2 n1=texture2D(uNoise,p*.21+vec2(uTime*.021,-uTime*.017)).rg-.5, n2=texture2D(uNoise,p*.63-vec2(uTime*.05,uTime*.041)).gr-.5; vec2 g;
      #if FILM
        g=(n1*.9+n2*.8)*.35+dir*sin(r*46.-uTime*13.+n1.x*9.)*.10*fine+drops(p,3.2,1.7)*.22*fine; float foam=0.; for(int i=0;i<17;i++){ float fi=float(i); float q=i<5?.55:1.25, b=i<5?fi/5.*6.283:fi/12.*6.283; foam=max(foam,1.-smoothstep(.10,.34,length(p-vec2(cos(b),sin(b))*q)+n2.x*.22)); }
        foam=max(foam,smoothstep(1.5,1.66,r)*.5)*(.55+.9*texture2D(uNoise,p*1.9-dir*uTime*.33).g);
      #else
        float k=exp(-(r-1.7)*.85), wob=n1.x*5.+sin(a*5.+uTime*.6)*.7; g=dir*(cos(r*15.-uTime*7.+wob)*.10+cos(r*27.-uTime*10.5-wob*1.6)*.075*fine)*(.25+k)-dir*cos(r*11.+uTime*5.)*.03*smoothstep(2.6,4.,r)+(n1+n2*.8)*.13+drops(p,1.7,.8)*.16*fine*(.35+k);
        float nz=texture2D(uNoise,vec2(a*1.6,r*.5-uTime*.22)).g*.6+texture2D(uNoise,p*1.3-dir*uTime*.12).g*.5; float foam=(1.-smoothstep(1.74,2.05+.5*nz,r))*smoothstep(.34,.72,nz)*1.1+smoothstep(.66,.78,nz)*.35*k;
      #endif
      vec3 N=normalize(vec3(-g.x,1.,-g.y)), V=normalize(vP-cameraPosition), R=reflect(V,N); R.y=abs(R.y); float nv=max(-dot(V,N),0.), F=.02+.98*pow(1.-nv,5.);
      // look down through it to the wet stone, bent by the surface, with light focused on the bottom
      vec3 T=refract(V,N,.752); float dep=${film ? '.015' : '.24'}; vec2 q=p+T.xz/max(-T.y,.25)*dep; float path=dep/max(-T.y,.25); float qr=length(q), qa=atan(q.y,q.x)/6.28318*20.; float jj=1.-smoothstep(.006,.02,abs(fract(qa+.5)-.5)*.314*qr); jj*=.35;
      vec3 bed=mix(vec3(.022,.024,.024),vec3(.050,.050,.047),texture2D(uNoise,q*.7).g)*(1.-.55*jj)*(.75+.5*texture2D(uNoise,q*6.).b); float sun=max(uSun.y,0.); bed*=uAm*1.5+uSC*sun*(.9+${film ? '0.' : '2.4*caus(q*3.1+n1*.8,uTime*.7)*fine'}); vec3 body=bed*exp(-path*vec3(1.1,.6,.55))+vec3(.008,.016,.017)*(uAm+uSC*sun)*(1.-exp(-path*2.));
      #if !FILM
        body*=.45+.55*smoothstep(4.36,3.7,r+.25*n1.x); body*=mix(.5,1.,smoothstep(1.72,2.15,r));
      #endif
      vec3 rf=envc(cf(vP),cf(R),.03);
      // the white jets, mirrored in the water
      { vec2 d=normalize(R.xz+1e-5); float tc=-dot(p,d), off=length(p+d*tc), hy=R.y/max(length(R.xz),1e-3)*tc; float col=step(0.,tc)*(1.-smoothstep(.9,1.5,off))*(1.-smoothstep(.5,1.25,hy)); rf=mix(rf,(uAm*.75+uSC*.4),col*.6*(.5+texture2D(uNoise,vec2(off*1.7,hy*.8-uTime*.3)).g)); }
      vec3 c=mix(body,rf,F); vec3 H=normalize(uSun-V); float nh=max(dot(N,H),0.); c+=uSC*(pow(nh,900.)*9.+pow(nh,120.)*.35)*step(0.,uSun.y);
      foam=clamp(foam,0.,1.); c=mix(c,(uAm*.62+uSC*sun*.55),foam*.82); gl_FragColor=vec4(c,1.);${TAIL}`,
    });
  put(
    new THREE.Mesh(new THREE.RingGeometry(1.66, 4.37, 96, 1).rotateX(-Math.PI / 2), surf(false)),
    Y + 0.055,
  );
  put(new THREE.Mesh(new THREE.CircleGeometry(1.67, 64).rotateX(-Math.PI / 2), surf(true)), Y + 0.46);

  // the sheet of water running off the edge of the raised stone
  const sheet = new THREE.Mesh(
    new THREE.CylinderGeometry(1.69, 1.76, 0.4, 96, 1, true),
    new THREE.ShaderMaterial({
      fog: true,
      transparent: true,
      depthWrite: false,
      uniforms: uni(),
      vertexShader: `varying vec2 vU;\n#include <fog_pars_vertex>\nvoid main(){ vU=uv; vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
      fragmentShader: `uniform sampler2D uNoise; varying vec2 vU;\n${HEAD}void main(){ float s=texture2D(uNoise,vec2(vU.x*9.,vU.y*.10+uTime*.28)).g*.6+texture2D(uNoise,vec2(vU.x*23.,vU.y*.16+uTime*.4)).g*.5; float k=smoothstep(.42,.75,s+.22*(1.-vU.y)); gl_FragColor=vec4(uAm*.62+uSC*.4,.18+.7*k);${TAIL}`,
    }),
  );
  put(sheet, Y + 0.25);

  // seventeen aerated jets: upright cards that turn to the camera, with water rising in the core and falling outside it
  const g = new THREE.InstancedBufferGeometry(),
    b = new THREE.PlaneGeometry(1, 1, 1, 1);
  g.index = b.index;
  g.attributes.position = b.attributes.position;
  g.attributes.uv = b.attributes.uv;
  const J = [],
    N = 17;
  for (let i = 0; i < N; i++) {
    const q = i < 5 ? 0.55 : 1.25,
      a = i < 5 ? (i / 5) * 6.283 : (i / 12) * 6.283;
    J.push(Math.cos(a) * q, Math.sin(a) * q, i < 5 ? 1.12 : 0.74, i * 1.7);
  }
  g.setAttribute('jt', new THREE.InstancedBufferAttribute(new Float32Array(J), 4));
  g.instanceCount = N;
  const jets = put(
    new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        fog: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: uni(),
        vertexShader: `attribute vec4 jt; uniform float uTime; varying vec3 vU; varying float vS;\n#include <fog_pars_vertex>\nvoid main(){ float h=jt.z*(1.+.07*sin(uTime*5.1+jt.w*3.)+.05*sin(uTime*8.7+jt.w)); vec3 o=(modelMatrix*vec4(jt.x,0.,jt.y,1.)).xyz; vec3 d=cameraPosition-o; vec3 r=normalize(vec3(d.z,0.,-d.x)); vU=vec3(position.x*2.,position.y+.5,h); vS=jt.w; vec3 w=o+r*position.x*.62+vec3(0.,(position.y+.5)*h*1.12-.02,0.); vec4 mvPosition=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
        fragmentShader: `uniform sampler2D uNoise; varying vec3 vU; varying float vS;\n${HEAD}void main(){ float x=vU.x*.31, y=vU.y*1.12, Y=y*vU.z; float o=vS*.13;
      float up=texture2D(uNoise,vec2(x*.55+o,Y*.16-uTime*.52)).g*.55+texture2D(uNoise,vec2(x*1.5+o,Y*.42-uTime*1.15)).g*.45, dn=texture2D(uNoise,vec2(x*.9+o+.4,Y*.30+uTime*.42+abs(x)*.5)).g*.55+texture2D(uNoise,vec2(x*2.2+o,Y*.7+uTime*.8)).g*.45;
      float cw=.045+.05*smoothstep(.2,1.,y), core=1.-smoothstep(cw*.55,cw*1.35,abs(x)+(up-.5)*.09); core*=1.-smoothstep(.80,1.02,y+(up-.5)*.5);
      float sw=mix(.20,.085,smoothstep(0.,.95,y))*smoothstep(1.08,.8,y); float shell=(1.-smoothstep(sw*.4,sw,abs(x)+(dn-.5)*.12))*smoothstep(.40,.62,dn); float spray=smoothstep(.70,.80,texture2D(uNoise,vec2(x*2.6+o,Y*1.1+uTime*.95)).g)*(1.-smoothstep(sw,sw*1.6,abs(x)))*.7; float base=(1.-smoothstep(.02,.16,Y+(dn-.5)*.12))*(1.-smoothstep(.10,.27,abs(x)));
      float al=clamp(core*.92+shell*.62+spray+base*.6,0.,1.); if(al<.02) discard; float sh=.62+.5*(core>.3?up:dn)+.16*vU.x*sign(uSun.x); vec3 c=(uAm*.78+uSC*.52)*sh; gl_FragColor=vec4(min(c,vec3(1.6)),al*.93);${TAIL}`,
      }),
    ),
    Y + 0.47,
  );
  jets.frustumCulled = false;
  jets.renderOrder = 3;
  sheet.renderOrder = 2;

  // loose droplets thrown clear of the jets
  const n = 620,
    sd = [],
    pg = new THREE.BufferGeometry();
  let s = 9;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const k = (i % N) * 4;
    sd.push(J[k], J[k + 1], R(), J[k + 2] * (0.6 + R() * 0.75));
  }
  pg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  pg.setAttribute('sd', new THREE.Float32BufferAttribute(sd, 4));
  const vv = [];
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283,
      q = 0.08 + R() * 0.34;
    vv.push(Math.cos(a) * q, Math.sin(a) * q, 0.5 + R());
  }
  pg.setAttribute('vv', new THREE.Float32BufferAttribute(vv, 3));
  const dr = put(
    new THREE.Points(
      pg,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { ...U, ...L, uPx: { value: 700 } },
        vertexShader:
          'attribute vec4 sd; attribute vec3 vv; uniform float uTime,uPx; varying float vA; void main(){ float k=fract(uTime*(.62+.3*vv.z)/sqrt(sd.w)*.9+sd.z); vec3 p=vec3(sd.x+vv.x*k,sd.w*4.*k*(1.-k),sd.y+vv.y*k); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; float z=uPx*.022*vv.z/-m.z; gl_PointSize=max(z,1.6); vA=min(1.,z/1.6)*.85; }',
        fragmentShader:
          'uniform vec3 uSC,uAm; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(uAm*.85+uSC*.6,vA*(1.-smoothstep(.25,.5,d)));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
      }),
    ),
    Y + 0.48,
  );
  dr.frustumCulled = false;
  dr.renderOrder = 4;
  dr.onBeforeRender = (r) => {
    dr.material.uniforms.uPx.value = r.domElement.height * 0.9;
  };
  const tint = () => {
    L.uSun.value.copy(world.sunDir);
    L.uSC.value.copy(world.sun.color).multiplyScalar(world.sun.intensity * 0.3);
    L.uAm.value.copy(U.uSkyHor.value).lerp(U.uSkyTop.value, 0.25).multiplyScalar(0.85);
  };
  world.update.push(tint);
}

// ---------------------------------------------------------------- plants
// Four sprigs in one sheet: broad leaves, a fern frond, grass blades, small maple leaves. Drawn pale and tinted per plant.
function sheet() {
  const S = 512,
    cv = document.createElement('canvas');
  cv.width = S * 4;
  cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  let s = 77;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
    grey = (v, w = 0) => `rgb(${(v + w) | 0},${v | 0},${(v - w * 0.6) | 0})`;
  const leaf = (x, y, a, l, w, v) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const path = (k) => {
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(w * k, -l * 0.25, w * 0.8 * k, -l * 0.72, 0, -l);
    };
    path(1);
    g.bezierCurveTo(-w * 0.8, -l * 0.72, -w, -l * 0.25, 0, 0);
    g.fillStyle = grey(v);
    g.fill();
    path(1);
    g.lineTo(0, 0);
    g.fillStyle = grey(v * 0.84);
    g.fill();
    g.strokeStyle = grey(Math.min(255, v * 1.22), 6);
    g.lineWidth = Math.max(1, l * 0.022);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -l * 0.95);
    g.stroke();
    g.lineWidth = Math.max(0.6, l * 0.011);
    for (let i = 1; i < 6; i++)
      for (const d of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, (-l * i) / 7);
        g.quadraticCurveTo(d * w * 0.35, -l * (i / 7 + 0.05), d * w * 0.58, -l * (i / 7 + 0.14));
        g.stroke();
      }
    g.restore();
  };
  // 0: broadleaf
  g.strokeStyle = grey(120, 26);
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(256, 512);
  g.quadraticCurveTo(240, 300, 262, 60);
  g.stroke();
  for (let i = 0; i < 9; i++) {
    const t = i / 9,
      y = 440 - t * 330,
      d = i % 2 ? 1 : -1;
    leaf(
      254 + Math.sin(t * 3) * 6,
      y,
      d * (1.3 - t * 0.7 + R() * 0.3),
      215 - t * 60 + R() * 25,
      92 - t * 22,
      160 + R() * 80,
    );
  }
  leaf(260, 165, 0.05, 150, 62, 235);
  // 1: fern
  g.save();
  g.translate(S, 0);
  g.strokeStyle = grey(150, 18);
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(256, 512);
  g.lineTo(256, 14);
  g.stroke();
  for (let i = 0; i < 34; i++) {
    const t = i / 34,
      y = 492 - t * 474,
      l = 232 * Math.sin(Math.min(1, t * 2.6 + 0.28) * 1.57) * (1 - t * t * 0.94);
    for (const d of [-1, 1]) {
      const a = 1.32 - t * 0.35,
        n = Math.max(3, (l / 13) | 0);
      for (let k = 0; k < n; k++) {
        const f = k / n,
          px = 256 + d * Math.sin(a) * l * f,
          py = y - Math.cos(a) * l * f,
          w = 15 * (1 - f * 0.75);
        g.fillStyle = grey(170 + R() * 65);
        g.beginPath();
        g.ellipse(px, py - 4, w * 0.62, w * 0.42, d * 0.5, 0, 6.3);
        g.fill();
      }
    }
  }
  g.restore();
  // 2: grass
  g.save();
  g.translate(S * 2, 0);
  for (let i = 0; i < 34; i++) {
    const x = 256 + (R() - 0.5) * 150,
      e = 256 + (R() - 0.5) * 480,
      h = 40 + R() * 210,
      w = 5 + R() * 5;
    g.fillStyle = grey(150 + R() * 95, R() * 14);
    g.beginPath();
    g.moveTo(x - w, 512);
    g.quadraticCurveTo(x - w + (e - x) * 0.15, 260, e, h);
    g.quadraticCurveTo(x + w + (e - x) * 0.15, 260, x + w, 512);
    g.fill();
  }
  g.restore();
  // 3: maple
  g.save();
  g.translate(S * 3, 0);
  g.strokeStyle = grey(105, 26);
  g.lineWidth = 5;
  for (const [x, y] of [
    [90, 150],
    [420, 120],
    [260, 60],
    [130, 330],
    [390, 310],
  ]) {
    g.beginPath();
    g.moveTo(256, 512);
    g.quadraticCurveTo(256, 300, x, y);
    g.stroke();
  }
  for (let i = 0; i < 34; i++) {
    const x = 60 + R() * 392,
      y = 55 + R() * 360,
      a = R() * 6.28,
      z = 46 + R() * 26,
      v = 165 + R() * 80;
    for (const [o, k] of [
      [0, 1],
      [0.75, 0.86],
      [-0.75, 0.86],
      [1.5, 0.6],
      [-1.5, 0.6],
    ])
      leaf(x, y, a + o, z * k, z * 0.17, v);
  }
  g.restore();
  // give the clear pixels leaf colour, so edges do not go dark when the picture is shrunk
  const im = g.getImageData(0, 0, S * 4, S).data,
    out = new Uint8Array(im.length);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S * 4; x++) {
      const i = (y * S * 4 + x) * 4,
        j = ((S - 1 - y) * S * 4 + x) * 4,
        a = im[i + 3],
        m = a < 40;
      out[j] = m ? 175 : im[i];
      out[j + 1] = m ? 175 : im[i + 1];
      out[j + 2] = m ? 170 : im[i + 2];
      out[j + 3] = a;
    }
  const t = new THREE.DataTexture(out, S * 4, S);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export class Planting {
  constructor(b) {
    this.b = b;
    this.p = [];
    this.n = [];
    this.t = [];
    this.c = [];
    this.w = [];
    this.s = 1234;
  }
  R() {
    return (this.s = (this.s * 16807) % 2147483647) / 2147483647;
  }
  /** One leafy card: from its base along D, bending down by `sag`, facing roughly F. O is the plant's middle, used for soft shading. */
  card(P, D, w, h, cell, col, O, sag = 0.2, seg = 2, dark = 1) {
    const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      nz = (a) => {
        const l = Math.hypot(...a) || 1;
        return a.map((q) => q / l);
      },
      a = this.R() * 6.283;
    D = nz(D);
    const S = nz(
        X(
          D,
          Math.abs(D[1]) > 0.93
            ? [Math.cos(a), 0, Math.sin(a)]
            : nz([Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]),
        ),
      ),
      rows = [];
    let q = P.slice(),
      d = D.slice();
    for (let i = 0; i <= seg; i++) {
      rows.push([q.slice(), i / seg]);
      d = nz([d[0], d[1] - (sag * 1.6) / seg, d[2]]);
      q = q.map((z, k) => z + (d[k] * h) / seg);
    }
    const k0 = C(col),
      hue = 0.86 + this.R() * 0.3,
      V = (r, e) => {
        const pt = r[0].map((z, k) => z + ((S[k] * w) / 2) * e),
          n = nz([(pt[0] - O[0]) * 1.1, (pt[1] - O[1]) * 1.1 + 0.25, (pt[2] - O[2]) * 1.1]),
          sh = dark * (0.52 + 0.48 * r[1]) * hue;
        const [x, z] = toXZ(pt[0], pt[2]),
          [nx, nzz] = toXZ(n[0], n[2]),
          [ox, oz] = toXZ(0, 0);
        this.p.push(x, pt[1], z);
        this.n.push(nx - ox, n[1], nzz - oz);
        this.t.push((cell + 0.5 + e * 0.49) / 4, r[1] * 0.985 + 0.008);
        this.c.push(k0.r * sh, k0.g * sh, k0.b * sh);
        this.w.push(Math.max(0, pt[1] - O[1] + 0.5) * (0.3 + r[1]));
      };
    for (let i = 0; i < seg; i++) {
      const A = rows[i],
        B = rows[i + 1];
      V(A, -1);
      V(A, 1);
      V(B, 1);
      V(A, -1);
      V(B, 1);
      V(B, -1);
    }
  }
  dome(u, y, v, r, h, n, cell, cols, size, sag) {
    const O = [u, y + h * 0.25, v];
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + this.R() * 0.5,
        e = Math.pow((i + 0.5) / n, 0.8),
        c = Math.cos(e * 1.62),
        q = Math.sin(e * 1.62),
        in_ = 0.42 + 0.42 * this.R(),
        D = [
          Math.cos(a) * q + (this.R() - 0.5) * 0.8,
          0.15 + c * 0.8 + (this.R() - 0.5) * 0.5,
          Math.sin(a) * q + (this.R() - 0.5) * 0.8,
        ];
      this.card(
        [u + Math.cos(a) * q * r * in_, y + h * c * in_ + 0.02, v + Math.sin(a) * q * r * in_],
        D,
        size * (0.8 + 0.4 * this.R()),
        size * (1 + 0.4 * this.R()),
        cell,
        cols[(this.R() * cols.length) | 0],
        O,
        sag,
        2,
        0.62 + 0.5 * in_ * (0.6 + 0.4 * c),
      );
    }
  }
  shrub(u, y, v, r, cols) {
    this.dome(u, y, v, r, r * 1.25, Math.round(105 * Math.min(1.4, r / 0.55)), 0, cols, 0.15 + r * 0.2, 0.45);
  }
  fern(u, y, v, r) {
    const n = (13 + this.R() * 5) | 0,
      O = [u, y, v],
      cols = ['#4c7a2c', '#5d8a34', '#3f6a28'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + this.R() * 0.4,
        up = 0.75 + this.R() * 0.9;
      this.card(
        [u, y, v],
        [Math.cos(a), up, Math.sin(a)],
        r * 0.42,
        r * (0.95 + 0.4 * this.R()),
        1,
        cols[i % 3],
        O,
        0.75,
        4,
      );
    }
  }
  grass(u, y, v, h) {
    const O = [u, y, v],
      cols = ['#8a9a4a', '#758a3c', '#a3a35c'];
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 6.283,
        q = 0.12 + this.R() * 0.5;
      this.card(
        [u + Math.cos(a) * 0.05, y, v + Math.sin(a) * 0.05],
        [Math.cos(a) * q, 1, Math.sin(a) * q],
        h * 0.62,
        h * (0.8 + 0.4 * this.R()),
        2,
        cols[i % 3],
        O,
        0.32,
        3,
      );
    }
  }
  maple(u, y, v, h, cols) {
    const b = this.b,
      T = '#4a3c31',
      top = y + h * 0.42;
    b.beam([u, y - 0.05, v], [u + 0.05, top, v + 0.04], 0.075, T, 6);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + this.R(),
        r = h * (0.26 + 0.2 * this.R()),
        y1 = y + h * (0.55 + (0.38 * i) / 7),
        e = [u + Math.cos(a) * r, y1, v + Math.sin(a) * r],
        m = [u + Math.cos(a) * r * 0.35, (top + y1) / 2 - 0.02, v + Math.sin(a) * r * 0.35];
      b.beam([u + 0.03, top - 0.05, v + 0.03], m, 0.042, T, 6);
      b.beam(m, e, 0.026, T, 6);
      const O = [u, y + h * 0.62, v];
      for (let k = 0; k < 20; k++) {
        const t = this.R() * 6.283,
          q = Math.sqrt(this.R()) * h * 0.26,
          P = [e[0] + Math.cos(t) * q, y1 + (this.R() - 0.4) * h * 0.11, e[2] + Math.sin(t) * q];
        this.card(
          P,
          [Math.cos(t) * 0.9, 0.25 + this.R() * 0.4, Math.sin(t) * 0.9],
          h * 0.19,
          h * 0.21,
          3,
          cols[(this.R() * cols.length) | 0],
          O,
          0.35,
          1,
          0.72 + (0.4 * i) / 7,
        );
      }
    }
  }
  /** Fill a planter: a small tree in the big ones, shrubs behind, ferns and grass between, low growth over the edge */
  bed(a, c, d, e, y, tree = true) {
    const R = () => this.R(),
      A = (c - a) * (e - d),
      at = (m = 0.5) => [a + m + R() * Math.max(0, c - a - 2 * m), d + m + R() * Math.max(0, e - d - 2 * m)],
      used = [],
      spot = (m, gap) => {
        let p;
        for (let i = 0; i < 14; i++) {
          p = at(m);
          if (used.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > gap + q[2])) break;
        }
        used.push([...p, gap]);
        return p;
      };
    const G = [
        ['#5b7d2f', '#6d8f3a', '#4b6c2a'],
        ['#3f6430', '#4e7538', '#35562a'],
        ['#8c9c3e', '#a0a94a', '#738a36'],
        ['#6d5a36', '#7d8040', '#5c7034'],
      ],
      M = [
        ['#a8432a', '#8c3224', '#b9603a'],
        ['#a3a83c', '#8a9a36', '#bfae46'],
      ];
    if (tree && A > 11)
      for (let i = 0, n = A > 24 ? 2 : 1; i < n; i++) {
        const p = spot(1.1, 0.75);
        this.maple(p[0], y, p[1], 1.7 + R() * 0.7, M[(i + (d > 0 ? 1 : 0)) % 2]);
      }
    for (let i = 0, n = Math.max(1, Math.round(A / 1.7)); i < n; i++) {
      const p = spot(0.55, 0.42);
      this.shrub(p[0], y - 0.03, p[1], 0.36 + R() * 0.26, G[(R() * 4) | 0]);
    }
    for (let i = 0, n = Math.max(2, Math.round(A / 1.8)); i < n; i++) {
      const p = spot(0.4, 0.25);
      this.fern(p[0], y, p[1], 0.5 + R() * 0.22);
    }
    for (let i = 0, n = Math.max(1, Math.round(A / 3.4)); i < n; i++) {
      const p = spot(0.4, 0.22);
      this.grass(p[0], y, p[1], 0.62 + R() * 0.3);
    }
    // low mounds of ground cover along the edges and in the gaps
    const low = (u, v) =>
      this.dome(
        u,
        y - 0.05,
        v,
        0.2 + R() * 0.13,
        0.2 + R() * 0.1,
        20,
        0,
        ['#5f7f36', '#7a9444', '#46682c', '#6a8a52'].slice((R() * 3) | 0),
        0.15,
        0.6,
      );
    for (const [x0, z0, x1, z1] of [
      [a, d, c, d],
      [a, e, c, e],
      [a, d, a, e],
      [c, d, c, e],
    ]) {
      const l = Math.hypot(x1 - x0, z1 - z0),
        n = Math.round(l / 0.52),
        k = 0.3,
        U = (a + c) / 2,
        V = (d + e) / 2;
      for (let i = 0; i < n; i++) {
        if (R() < 0.16) continue;
        const t = (i + 0.3 + R() * 0.4) / n,
          u = x0 + (x1 - x0) * t,
          v = z0 + (z1 - z0) * t;
        low(Math.min(c - k, Math.max(a + k, u)), Math.min(e - k, Math.max(d + k, v)));
      }
    }
    for (let i = 0; i < A * 0.8; i++) low(...at(0.4));
  }
  build(scene, world) {
    const g = new THREE.BufferGeometry(),
      A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    A('position', this.p, 3);
    A('normal', this.n, 3);
    A('uv', this.t, 2);
    A('color', this.c, 3);
    A('sway', this.w, 1);
    const m = new THREE.MeshLambertMaterial({
      map: sheet(),
      vertexColors: true,
      side: THREE.DoubleSide,
      alphaTest: 0.35,
      alphaToCoverage: true,
    });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float sway; uniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n { float a=uTime*1.3+position.x*.9+position.z*.6, b=uTime*3.1+position.x*3.+position.y*2.; transformed+=vec3(sin(a)*.024+sin(b)*.008,0.,cos(a*.8)*.018+cos(b)*.007)*min(sway,1.6); }',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <map_fragment>',
          '#include <map_fragment>\n { vec2 d=fwidth(vMapUv*vec2(2048.,512.)); diffuseColor.a*=1.+.22*max(0.,log2(max(d.x,d.y))); diffuseColor.rgb*=1.25; }',
        )
        // light passes through leaves: turn the shading normal part way to the sun, whichever side is seen
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n normal=normalize(vNormal);\n #if NUM_DIR_LIGHTS > 0\n normal=normalize(normal+directionalLights[0].direction*.55);\n #endif',
        );
    };
    const q = new THREE.Mesh(g, m);
    q.castShadow = q.receiveShadow = true;
    q.name = 'Mall planting';
    scene.add(q);
    g.computeBoundingSphere();
    const o = g.boundingSphere,
      lod = world.lod;
    if (lod)
      world.lod = (p) => {
        lod(p);
        q.visible = p.distanceTo(o.center) < 330;
      };
    return this.p.length / 9;
  }
}
