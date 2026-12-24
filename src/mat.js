import * as THREE from 'three';
import { CO, SI, rng } from './util.js';

// Straight exponential haze with a cap, so far ridges and the AQ silhouette survive.
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float ff = min(1.0 - exp(-fogDensity * vFogDepth), 0.86);
 float fl = dot(gl_FragColor.rgb, vec3(.2126,.7152,.0722));
 gl_FragColor.rgb = mix(mix(gl_FragColor.rgb, vec3(fl), ff*.2), fogColor, ff);
#endif`;

export const U = {
  uTime: { value: 0 },
  uSkyTop: { value: new THREE.Color() },
  uSkyHor: { value: new THREE.Color() },
  uNoise: { value: null },
};

export function makeNoise() {
  const N = 256,
    R = rng(11),
    out = new Uint8Array(N * N * 4),
    layer = (f) => {
      const g = Array.from({ length: f * f }, R);
      return (x, y) => {
        const a = (x / N) * f,
          b = (y / N) * f,
          i = a | 0,
          j = b | 0,
          s = a - i,
          t = b - j,
          S = s * s * (3 - 2 * s),
          T = t * t * (3 - 2 * t),
          G = (p, q) => g[(q % f) * f + (p % f)];
        return (
          (G(i, j) * (1 - S) + G(i + 1, j) * S) * (1 - T) + (G(i, j + 1) * (1 - S) + G(i + 1, j + 1) * S) * T
        );
      };
    };
  const a = [8, 16, 32, 64].map(layer),
    b = [16, 64, 128].map(layer),
    c = layer(6);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4;
      out[k] = 255 * (a[0](x, y) * 0.5 + a[1](x, y) * 0.27 + a[2](x, y) * 0.15 + a[3](x, y) * 0.08);
      out[k + 1] = 255 * (b[0](x, y) * 0.4 + b[1](x, y) * 0.35 + b[2](x, y) * 0.25);
      out[k + 2] = 255 * R();
      out[k + 3] = 255 * c(x, y);
    }
  const t = new THREE.DataTexture(out, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  U.uNoise.value = t;
  return t;
}

/** One material for every building and landmark. `kind` per vertex: 0 plain, 1 pavers, 2 glass, 3 roof, 4 windowed wall, 5 lawn, 6 timber, 7 warm mall pavers */
export function surfaceMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      attribute float kind; attribute vec4 fac; attribute vec3 wuv;
      varying float vK; varying vec4 vF; varying vec3 vW; varying vec3 vP; varying vec3 vWN;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vK = kind; vF = fac; vW = wuv; vP = position; vWN = normal;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      uniform sampler2D uNoise; uniform vec3 uSkyTop, uSkyHor;
      varying float vK; varying vec4 vF; varying vec3 vW; varying vec3 vP; varying vec3 vWN;
      vec3 skyRefl(){ vec3 V=normalize(vP-cameraPosition); vec3 R=reflect(V,normalize(vWN)); float h=clamp(R.y,0.,1.); return mix(uSkyHor,uSkyTop,pow(h,.55)); }
      float fres(){ vec3 V=normalize(vP-cameraPosition); return pow(1.-abs(dot(V,normalize(vWN))),3.); }
      vec3 gEm;
      float hash2(vec2 p){ return texelFetch(uNoise, ivec2(mod(p,256.)),0).b; }
      vec3 paver(vec3 c, float warm){
        vec2 q=vec2(vP.x*${CO.toFixed(6)}+vP.z*${SI.toFixed(6)}, -vP.x*${SI.toFixed(6)}+vP.z*${CO.toFixed(6)});
        vec2 sz=vec2(.62,.31); vec2 a=q/sz; a.x+=.5*mod(floor(a.y),2.); vec2 id=floor(a), f=fract(a)*sz;
        float fw=fwidth(q.x)+fwidth(q.y); float det=1.-smoothstep(.12,.7,fw);
        float r=hash2(id)-.5; vec3 o=c*(1.+r*.22*det);
        vec2 e=min(f,sz-f); float j=1.-smoothstep(.006,.02+fw*.6,min(e.x,e.y)); o*=1.-.28*j*det;
        vec2 b=abs(fract(q/vec2(7.2,7.2)+.5)-.5)*7.2; float band=1.-smoothstep(.42,.45+fw,min(b.x,b.y));
        return mix(o, vec3(.60,.565,.50)*(1.+r*.1), band*(warm>.5?.35:.75)); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      { gEm=vec3(0.); vec3 c=diffuseColor.rgb; vec2 tp = abs(vWN.y)>.5 ? vP.xz : vec2(vP.x+vP.z, vP.y);
        float n1=texture2D(uNoise,tp*.013).r, n2=texture2D(uNoise,tp*.11).g; int k=int(vK+.5);
        if(k==0){ float st = abs(vWN.y)<.5 ? texture2D(uNoise,vec2(tp.x*.11,vP.y*.006)).g : .5; c*=.80+.22*n1+.10*n2+.10*st; }
        else if(k==1) c=paver(c,0.)*(.88+.24*n1);
        else if(k==7) c=paver(c,1.)*(.88+.24*n1);
        else if(k==2){ float F=fres(); gEm=skyRefl()*(.26+.6*F); c*=.4*(1.-F); }
        else if(k==8){ gEm=mix(uSkyHor,uSkyTop,.35)*(.5+.12*n2); c*=.25; }
        else if(k==3) c*=.82+.25*n1+.12*n2;
        else if(k==5) c*=.74+.34*n1+.2*n2;
        else if(k==6) c*=.86+.22*texture2D(uNoise,vec2(tp.x*.02,tp.y*.6)).g;
        else if(k==4){
          c*=.84+.2*n1+.1*n2;
          float fh=vF.x, h=vW.y, top=floor(vW.z/fh+.05)*fh;
          if(fh>.1 && h>.02 && h<top){
            float bx=vW.x/vF.y, fy=h/fh; vec2 id=vec2(floor(bx),floor(fy)); float b=fract(bx)-.5, f=fract(fy);
            float ax=fwidth(bx)*.7+1e-4, ay=fwidth(fy)*.7+1e-4;
            float sill=max(0.,(1.-vF.w)*.55), head=sill+vF.w;
            float wx=1.-smoothstep(vF.z*.5-ax,vF.z*.5+ax,abs(b)), wy=smoothstep(sill-ay,sill+ay,f)*(1.-smoothstep(head-ay,head+ay,f));
            float w=wx*wy, far=smoothstep(.35,1.1,fwidth(bx)+fwidth(fy)); w=mix(w, vF.z*vF.w, far);
            float r=hash2(id); float F=fres();
            vec3 g=vec3(.05,.06,.07)*(1.+r*1.1); vec3 rf=skyRefl()*(.17+.62*F+.1*r);
            if(r>.8) g=mix(g, vec3(.5,.49,.45), .6*(1.-far));
            float lip=mix(1., smoothstep(head+.01, head-.16, f)*.45+.55, 1.-far); g*=lip; gEm=rf*w*lip*(r>.8?.5:1.);
            c=mix(c,g,w);
            float ed=wx*(1.-smoothstep(0.,.035+ay,abs(f-sill))); c=mix(c,c*1.18,ed*(1.-w)*(1.-far));
          } else if(h>vW.z-.45) c*=1.1;
        }
        diffuseColor.rgb=c; }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += gEm;',
      );
  };
  return m;
}

/** Growable batch. Positions are world metres; `rot` pushes campus-frame coordinates through the 13.3 degree axis. */
export class Batch {
  constructor(rot = false) {
    this.rot = rot;
    this.N = 0;
    this.cap = 0;
    this.A = null;
  }
  // corners go straight into typed arrays that double when full: position 3, normal 3, colour 3, kind 1, fac 4, wuv 3
  grow() {
    const cap = (this.cap = Math.max(3072, this.cap * 2)),
      o = this.A;
    this.A = [3, 3, 3, 1, 4, 3].map((s, i) => {
      const a = new Float32Array(cap * s);
      if (o) a.set(o[i]);
      return a;
    });
  }
  put(q, w, nx, ny, nz, col, k, f) {
    if (this.N === this.cap) this.grow();
    const i = this.N++,
      j = i * 3,
      [P, M, L, K, F, W] = this.A;
    let x = q[0],
      z = q[2];
    if (this.rot) {
      const u = x;
      x = u * CO - z * SI;
      z = u * SI + z * CO;
    }
    P[j] = x;
    P[j + 1] = q[1];
    P[j + 2] = z;
    M[j] = nx;
    M[j + 1] = ny;
    M[j + 2] = nz;
    L[j] = col.r;
    L[j + 1] = col.g;
    L[j + 2] = col.b;
    K[i] = k;
    if (f) {
      const e = i * 4;
      F[e] = f[0];
      F[e + 1] = f[1];
      F[e + 2] = f[2];
      F[e + 3] = f[3];
    }
    if (w) {
      W[j] = w[0];
      W[j + 1] = w[1];
      W[j + 2] = w[2];
    }
  }
  xf(a) {
    return this.rot ? [a[0] * CO - a[2] * SI, a[1], a[0] * SI + a[2] * CO] : a;
  }
  tri(a, b, c, n, col, k, f, wa, wb, wc) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    const cx = uy * vz - uz * vy,
      cy = uz * vx - ux * vz,
      cz = ux * vy - uy * vx;
    if (!n) {
      const l = Math.hypot(cx, cy, cz) || 1;
      n = [cx / l, cy / l, cz / l];
    }
    if (cx * n[0] + cy * n[1] + cz * n[2] < 0) {
      [b, c] = [c, b];
      [wb, wc] = [wc, wb];
    }
    const r = this.rot,
      X = r ? n[0] * CO - n[2] * SI : n[0],
      Z = r ? n[0] * SI + n[2] * CO : n[2];
    this.put(a, wa, X, n[1], Z, col, k, f);
    this.put(b, wb, X, n[1], Z, col, k, f);
    this.put(c, wc, X, n[1], Z, col, k, f);
  }
  quad(a, b, c, d, n, col, k = 0, f, w) {
    col = C(col);
    w = w || [];
    this.tri(a, b, c, n, col, k, f, w[0], w[1], w[2]);
    this.tri(a, c, d, n, col, k, f, w[0], w[2], w[3]);
    return this;
  }
  /** faces: subset string of "udnsew" (up, down, north, south, east, west) */
  box(u0, u1, v0, v1, y0, y1, col, k = 0, faces = 'unsew', f) {
    const P = (u, y, v) => [u, y, v],
      H = y1 - y0,
      W = (s, y) => [s, y, H];
    if (faces.includes('u'))
      this.quad(P(u0, y1, v0), P(u1, y1, v0), P(u1, y1, v1), P(u0, y1, v1), [0, 1, 0], col, k === 4 ? 3 : k);
    if (faces.includes('d'))
      this.quad(P(u0, y0, v0), P(u1, y0, v0), P(u1, y0, v1), P(u0, y0, v1), [0, -1, 0], col, k === 4 ? 0 : k);
    if (faces.includes('n'))
      this.quad(P(u0, y0, v0), P(u1, y0, v0), P(u1, y1, v0), P(u0, y1, v0), [0, 0, -1], col, k, f, [
        W(u0, 0),
        W(u1, 0),
        W(u1, H),
        W(u0, H),
      ]);
    if (faces.includes('s'))
      this.quad(P(u0, y0, v1), P(u1, y0, v1), P(u1, y1, v1), P(u0, y1, v1), [0, 0, 1], col, k, f, [
        W(u0, 0),
        W(u1, 0),
        W(u1, H),
        W(u0, H),
      ]);
    if (faces.includes('e'))
      this.quad(P(u1, y0, v0), P(u1, y0, v1), P(u1, y1, v1), P(u1, y1, v0), [1, 0, 0], col, k, f, [
        W(v0, 0),
        W(v1, 0),
        W(v1, H),
        W(v0, H),
      ]);
    if (faces.includes('w'))
      this.quad(P(u0, y0, v0), P(u0, y0, v1), P(u0, y1, v1), P(u0, y1, v0), [-1, 0, 0], col, k, f, [
        W(v0, 0),
        W(v1, 0),
        W(v1, H),
        W(v0, H),
      ]);
    return this;
  }
  /** Extrude a ring [x,z,...] (world metres). pad = ground line for window rows. */
  extrude(ring, holes, y0, y1, col, k = 0, f, cap, pad = y0, under = false) {
    col = C(col);
    const capC = C(cap || '#a09e99');
    let per = 0;
    const V = (r) => {
      const o = [];
      for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1]));
      return o;
    };
    const A = V(ring),
      Hs = holes.map(V);
    if (THREE.ShapeUtils.area(A) < 0) A.reverse();
    Hs.forEach((h) => {
      if (THREE.ShapeUtils.area(h) > 0) h.reverse();
    });
    for (const R of [A, ...Hs])
      for (let i = 0; i < R.length; i++) {
        const a = R[i],
          b = R[(i + 1) % R.length],
          l = a.distanceTo(b);
        if (l < 0.02) continue;
        const n = [(b.y - a.y) / l, 0, -(b.x - a.x) / l];
        let s0 = per,
          s1 = per + l;
        if (f && f[0]) {
          const bays = Math.max(1, Math.round(l / f[1]));
          s0 = Math.ceil(per / f[1]) * f[1];
          s1 = s0 + bays * f[1];
          per = s1;
        } else per += l;
        this.quad([a.x, y0, a.y], [b.x, y0, b.y], [b.x, y1, b.y], [a.x, y1, a.y], n, col, k, f, [
          [s0, y0 - pad, y1 - pad],
          [s1, y0 - pad, y1 - pad],
          [s1, y1 - pad, y1 - pad],
          [s0, y1 - pad, y1 - pad],
        ]);
      }
    const all = [...A, ...Hs.flat()];
    for (const t of THREE.ShapeUtils.triangulateShape(A, Hs)) {
      const q = t.map((i) => all[i]);
      this.tri([q[0].x, y1, q[0].y], [q[1].x, y1, q[1].y], [q[2].x, y1, q[2].y], [0, 1, 0], capC, 3);
      if (under)
        this.tri(
          [q[0].x, y0, q[0].y],
          [q[1].x, y0, q[1].y],
          [q[2].x, y0, q[2].y],
          [0, -1, 0],
          col,
          k === 4 ? 0 : k,
        );
    }
    return this;
  }
  /** Lumpy leaf mass, for shrubs */
  leaf(u, v, y, r, col) {
    if (!LUMP) {
      const g = new THREE.IcosahedronGeometry(1, 1),
        p = g.attributes.position,
        J = (i) => {
          const x = p.getX(i),
            Y = p.getY(i),
            z = p.getZ(i),
            n = 1 + 0.2 * Math.sin(x * 9 + Y * 7) * Math.cos(z * 8 - x * 3);
          return [x * n, 0.55 + Y * n * 0.8, z * n];
        };
      LUMP = [];
      for (let i = 0; i < p.count; i += 3) {
        const a = J(i),
          b = J(i + 1),
          d = J(i + 2),
          e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
          n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
          l = Math.hypot(...n);
        LUMP.push([a, b, d, n.map((q) => q / l), 0.62 + 0.55 * Math.max(0, Math.min(1, a[1] / 1.3))]);
      }
    }
    const c = C(col),
      P = (a) => [u + a[0] * r, y + a[1] * r, v + a[2] * r];
    for (const [a, b, d, n, k] of LUMP)
      this.tri(P(a), P(b), P(d), n, { r: c.r * k, g: c.g * k, b: c.b * k }, 5);
    return this;
  }
  /** Tapered drum around (u,v) */
  drum(u, v, r0, r1, y0, y1, seg, col, k = 0, top = true) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * 6.28319,
        b = ((i + 1) / seg) * 6.28319,
        m = (a + b) / 2,
        sl = (r0 - r1) / (y1 - y0 || 1),
        l = Math.hypot(1, sl),
        P = (r, t, y) => [u + Math.cos(t) * r, y, v + Math.sin(t) * r];
      this.quad(
        P(r0, a, y0),
        P(r0, b, y0),
        P(r1, b, y1),
        P(r1, a, y1),
        [Math.cos(m) / l, sl / l, Math.sin(m) / l],
        col,
        k,
      );
      if (top && r1 > 0.01) this.tri([u, y1, v], P(r1, a, y1), P(r1, b, y1), [0, 1, 0], C(col), k);
    }
    return this;
  }
  /** Beam between two points with square section */
  beam(a, b, w, col, k = 0) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d),
      D = d.map((q) => q / l),
      up = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const x = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let S = x(D, up),
      sl = Math.hypot(...S);
    S = S.map((q) => q / sl);
    const T = x(S, D),
      h = w / 2;
    const at = (p, s, t) => [
      p[0] + S[0] * s * h + T[0] * t * h,
      p[1] + S[1] * s * h + T[1] * t * h,
      p[2] + S[2] * s * h + T[2] * t * h,
    ];
    for (const [s0, t0, s1, t1, n] of [
      [-1, 1, 1, 1, T],
      [-1, -1, 1, -1, T.map((q) => -q)],
      [1, -1, 1, 1, S],
      [-1, -1, -1, 1, S.map((q) => -q)],
    ])
      this.quad(at(a, s0, t0), at(a, s1, t1), at(b, s1, t1), at(b, s0, t0), n, col, k);
    return this;
  }
  get tris() {
    return this.N / 3;
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(),
      n = this.N;
    if (!this.A) this.grow();
    [
      ['position', 3],
      ['normal', 3],
      ['color', 3],
      ['kind', 1],
      ['fac', 4],
      ['wuv', 3],
    ].forEach(([k, s], i) => g.setAttribute(k, new THREE.BufferAttribute(this.A[i].slice(0, n * s), s)));
    this.A = null;
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    g.computeBoundingSphere();
    return m;
  }
}
const cache = new Map();
let LUMP;
export const C = (c) => {
  if (typeof c !== 'string') return c;
  if (!cache.has(c)) cache.set(c, new THREE.Color(c));
  return cache.get(c);
};
