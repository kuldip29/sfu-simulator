import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  W,
  X0,
  X1,
  Z0,
  Z1,
  gridH,
  terrain,
  height,
  addPoly,
  addTrunk,
  i16,
  rng,
  toUV,
  toXZ,
  clamp,
  pip,
  polys,
  POND,
  HEDGE,
  courtH,
  FINE,
  fineH,
  stairs,
  stairY,
  onStairs,
  insideBuilding,
  CAR,
} from './util.js';
import { buildRoads, buildCourtPaths } from './roads.js';
import { U, Batch, C, surfaceMaterial, makeNoise } from './mat.js';
import { mallU } from './mall.js';

export const TIMES = {
  Morning: {
    az: 108,
    el: 27,
    sun: '#ffe2b8',
    si: 2.75,
    hs: '#b4cdea',
    hg: '#8c877a',
    hi: 2.1,
    top: '#3f86cf',
    hor: '#c9dceb',
    exp: 1.0,
  },
  Midday: {
    az: 196,
    el: 56,
    sun: '#fff3dd',
    si: 2.8,
    hs: '#c6d6ea',
    hg: '#8d8b80',
    hi: 2.25,
    top: '#2f78cb',
    hor: '#b5d3ec',
    exp: 1.0,
  },
  Evening: {
    az: 262,
    el: 15,
    sun: '#ffc07a',
    si: 3.3,
    hs: '#a9b9dd',
    hg: '#8a7258',
    hi: 1.9,
    top: '#4a78b8',
    hor: '#f0cfae',
    exp: 1.02,
  },
};

export async function buildWorld(scene, assets, progress) {
  makeNoise();
  const R = rng(3),
    mat = surfaceMaterial(),
    world = {
      mat,
      chunks: [],
      update: [],
      buses: [
        [-290.4, -31.8, -69.5, 18.3, 'R5 BURRARD STN'],
        [-261.2, -35.6, -108, 12.2, '145 PRODUCTION STN'],
        [277.7, -34.5, 90, 18.3, 'R5 BURRARD STN'],
        [300.9, -30, 90, 18.3, '145 PRODUCTION STN'],
        [265.8, -30, 90, 12.2, '143 COQUITLAM STN'],
      ],
    };

  // ---- light and sky ----
  const sun = new THREE.DirectionalLight('#fff', 3),
    hemi = new THREE.HemisphereLight('#fff', '#888', 1);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -68, right: 68, top: 68, bottom: -68, near: 10, far: 520 });
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.045;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.FogExp2('#fff', 0.00021);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { ...U, uSun: { value: new THREE.Vector3() }, uSC: { value: new THREE.Color() } },
      vertexShader:
        'varying vec3 d; void main(){ d=position; gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww; }',
      fragmentShader: `uniform vec3 uSkyTop,uSkyHor,uSun,uSC; uniform float uTime; uniform sampler2D uNoise; varying vec3 d;
      void main(){ vec3 n=normalize(d); float h=clamp(n.y,0.,1.); vec3 c=mix(uSkyHor,mix(uSkyHor,uSkyTop,.62),smoothstep(0.,.2,h)); c=mix(c,uSkyTop,smoothstep(.15,.8,h));
        float s=max(dot(n,uSun),0.); c+=uSC*(.16*pow(s,8.)+.3*pow(s,80.)); c+=uSC*smoothstep(.9994,.9997,s)*3.;
        if(n.y>.015){ vec2 p=n.xz/(n.y+.12); float t=uTime*.0006; float a=texture2D(uNoise,p*.11+t).r*.62+texture2D(uNoise,p*.37-t).r*.28+texture2D(uNoise,p*1.3).g*.12;
          float cov=smoothstep(.5,.68,a)*smoothstep(.015,.16,n.y); float sh=texture2D(uNoise,p*.11+t+uSun.xz*.03).r; vec3 cl=mix(mix(uSkyTop,vec3(1.),.62),vec3(1.)*1.02,smoothstep(.75,.45,sh)); c=mix(c,mix(cl,uSC,.12),cov*.82); }
        gl_FragColor=vec4(c,1.); 
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  scene.add(sky);
  const sunDir = new THREE.Vector3();
  world.sun = sun;
  world.sunDir = sunDir;
  // The day drifts between the three looks above. k: 0 morning, 1 midday, 2 evening, anything between is a blend
  const KEY = Object.values(TIMES).map((t) => ({
      ...t,
      ...Object.fromEntries(['sun', 'hs', 'hg', 'top', 'hor'].map((c) => [c, new THREE.Color(t[c])])),
    })),
    mix = new THREE.Color();
  world.setTime = (k, renderer) => {
    world.tod = k;
    mallU.uEve.value = Math.min(1, Math.max(0, (k - 1.35) / 0.55));
    const i = Math.min(1, Math.floor(k)),
      p = KEY[i],
      q = KEY[i + 1],
      f = k - i,
      n = (c) => p[c] + (q[c] - p[c]) * f,
      m = (c) => mix.copy(p[c]).lerp(q[c], f),
      a = (n('az') * Math.PI) / 180,
      e = (n('el') * Math.PI) / 180;
    sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    sun.color.copy(m('sun'));
    sky.material.uniforms.uSC.value.copy(mix);
    sun.intensity = n('si');
    hemi.color.copy(m('hs'));
    hemi.groundColor.copy(m('hg'));
    hemi.intensity = n('hi');
    U.uSkyTop.value.copy(m('top'));
    U.uSkyHor.value.copy(m('hor'));
    scene.fog.color.copy(mix);
    sky.material.uniforms.uSun.value.copy(sunDir);
    if (renderer) renderer.toneMappingExposure = n('exp');
  };
  world.follow = (cam, p) => {
    sky.position.copy(cam);
    sky.scale.setScalar(9000);
    const k = 170 / 2048,
      q = (v) => Math.round(v / k / 8) * k * 8;
    sun.target.position.set(q(p.x), q(p.y), q(p.z));
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 260);
    sun.target.updateMatrixWorld();
  };

  // ---- terrain ----
  const tex = new THREE.CanvasTexture(assets.ground);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const tc2 = new THREE.CanvasTexture(assets.core);
  tc2.colorSpace = THREE.SRGBColorSpace;
  tc2.flipY = false;
  tc2.anisotropy = 8;
  const CR = W.core;
  const gm = new THREE.MeshLambertMaterial({ map: tex });
  gm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uCore: { value: tc2 } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNoise, uCore; varying vec3 vP;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      { vec2 cu=(vP.xz-vec2(${CR[0].toFixed(1)},${CR[2].toFixed(1)}))/vec2(${(CR[1] - CR[0]).toFixed(1)},${(CR[3] - CR[2]).toFixed(1)}); vec2 ce=min(cu,1.-cu); vec3 cc=texture2D(uCore,clamp(cu,.001,.999)).rgb; vec3 c=mix(diffuseColor.rgb,cc,smoothstep(0.,.012,min(ce.x,ce.y))); float a=texture2D(uNoise,vP.xz*.0061).r, b=texture2D(uNoise,vP.xz*.045).r, d=texture2D(uNoise,vP.xz*.31).g, e=texture2D(uNoise,vP.xz*1.7).g; float g=smoothstep(.0,.09,c.g-max(c.r*.96,c.b));
        c*=mix(.84+.1*b+.1*d+.14*e, .62+.42*a+.2*b+.26*d+.16*e, g); c=mix(c, c*vec3(1.13,1.02,.78), g*smoothstep(.45,.7,a)*.6); diffuseColor.rgb=c; }`,
      );
  };
  const ST = W.step,
    TX = 47,
    TZ = 36;
  for (let tz = 0; tz < Math.ceil((W.gh - 1) / TZ); tz++)
    for (let tx = 0; tx < Math.ceil((W.gw - 1) / TX); tx++) {
      const i0 = tx * TX,
        j0 = tz * TZ,
        i1 = Math.min(i0 + TX, W.gw - 1),
        j1 = Math.min(j0 + TZ, W.gh - 1),
        nx = i1 - i0 + 1,
        nz = j1 - j0 + 1,
        p = new Float32Array(nx * nz * 3),
        n = new Float32Array(nx * nz * 3),
        uv = new Float32Array(nx * nz * 2),
        ix = [];
      const G = (i, j) => gridH(clamp(i, 0, W.gw - 1), clamp(j, 0, W.gh - 1));
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) {
          const k = j * nx + i,
            gi = i0 + i,
            gj = j0 + j,
            x = X0 + gi * ST,
            z = Z0 + gj * ST;
          p.set([x, G(gi, gj), z], k * 3);
          const a = (G(gi - 1, gj) - G(gi + 1, gj)) / (2 * ST),
            b = (G(gi, gj - 1) - G(gi, gj + 1)) / (2 * ST),
            l = Math.hypot(a, 1, b);
          n.set([a / l, 1 / l, b / l], k * 3);
          uv.set([(x - X0) / (X1 - X0), (z - Z0) / (Z1 - Z0)], k * 2);
          if (i < nx - 1 && j < nz - 1) ix.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(ix);
      const m = new THREE.Mesh(g, gm);
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.renderOrder = -5;
      scene.add(m);
    }
  world.roadTris = buildRoads(scene);
  {
    const p = [],
      n = [],
      uv = [],
      ix = [];
    for (let j = 0; j < 107; j++)
      for (let i = 0; i < 107; i++) {
        const [x, z] = toXZ(i - 53, j - 53),
          a = (courtH(i - 1, j) - courtH(i + 1, j)) / 2,
          b = (courtH(i, j - 1) - courtH(i, j + 1)) / 2,
          l = Math.hypot(a, 1, b),
          [nx, nz] = toXZ(a / l, b / l);
        p.push(x, courtH(i, j) - (Math.abs(j - 53) > 46.5 || i - 53 > 49.5 ? 0.15 : 0), z); // tucked under the paved edges
        n.push(nx, 1 / l, nz);
        uv.push((x - X0) / (X1 - X0), (z - Z0) / (Z1 - Z0));
        if (i < 106 && j < 106) {
          const k = j * 107 + i;
          ix.push(k, k + 107, k + 1, k + 1, k + 107, k + 108);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    const m = new THREE.Mesh(g, gm);
    m.receiveShadow = true;
    m.renderOrder = -5;
    scene.add(m);
  }
  for (const [a, c, d, e] of FINE.r) {
    const nx = c - a + 1,
      nz = e - d + 1,
      p = [],
      n = [],
      uv = [],
      ix = [];
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const I = a - FINE.u + i,
          J = d - FINE.v + j,
          [x, z] = toXZ(a + i, d + j),
          s = (fineH(I - 1, J) - fineH(I + 1, J)) / 2,
          t = (fineH(I, J - 1) - fineH(I, J + 1)) / 2,
          l = Math.hypot(s, 1, t),
          [gx, gz] = toXZ(s / l, t / l);
        p.push(x, fineH(I, J), z);
        n.push(gx, 1 / l, gz);
        uv.push((x - X0) / (X1 - X0), (z - Z0) / (Z1 - Z0));
        if (i < nx - 1 && j < nz - 1) {
          const k = j * nx + i;
          ix.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    const m = new THREE.Mesh(g, gm);
    m.receiveShadow = true;
    m.renderOrder = -5;
    scene.add(m);
  }
  buildCourtPaths(scene);
  // outer mountain, inlet and the North Shore ridges
  {
    const [ox, oz, os, nx, nz] = W.o,
      oh = i16(W.oh),
      p = [],
      col = [],
      ix = [],
      a = C('#4b5e34'),
      b = C('#8d9488'),
      w = C('#4f7690');
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const x = ox + i * os,
          z = oz + j * os;
        let h = oh[j * nx + i] / 10;
        if (x > X0 + 60 && x < X1 - 60 && z > Z0 + 60 && z < Z1 - 60) h -= 14;
        else if (x > X0 - 60 && x < X1 + 60 && z > Z0 - 60 && z < Z1 + 60) h -= 2.5;
        p.push(x, h, z);
        const c = h < W.sea + 1 ? w : h < -230 && z > 300 ? b : a,
          r = 0.85 + R() * 0.3;
        col.push(c.r * r, c.g * r, c.b * r);
        if (i < nx - 1 && j < nz - 1) {
          const k = j * nx + i;
          ix.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
    const far = new THREE.PlaneGeometry(26000, 26000, 40, 40);
    far.rotateX(-Math.PI / 2);
    const fp = far.attributes.position,
      fc = [];
    for (let i = 0; i < fp.count; i++) {
      const c = fp.getZ(i) < -900 && fp.getZ(i) > -4800 ? w : b;
      fc.push(c.r, c.g, c.b);
    }
    far.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
    const fm = new THREE.Mesh(far, new THREE.MeshLambertMaterial({ vertexColors: true }));
    fm.position.y = W.sea - 3;
    scene.add(fm);
    for (const [d, hb, hv, c0, c1, sd, snow] of [
      [5200, 130, 400, '#6d8f8c', '#56776f', 1, 0],
      [7400, 470, 640, '#86a6b6', '#6a8ca0', 2, 1],
      [8600, 640, 1000, '#a3bfd2', '#89a8c0', 3, 1],
    ]) {
      const pr = rng(sd * 17),
        fr = [3, 7, 17, 41, 97].map((f, i) => [f, pr() * 6.28, [1, 0.55, 0.3, 0.16, 0.09][i]]),
        pos = [],
        cl = [],
        id = [],
        A = C(c0),
        B = C(c1),
        S = C('#eef4f8'),
        N = 420,
        t0 = -2.1,
        t1 = 2.1;
      for (let i = 0; i <= N; i++) {
        const t = t0 + ((t1 - t0) * i) / N,
          n = fr.reduce((s, [f, p, a]) => s + Math.sin(t * f + p) * a, 0) / 2.1,
          hh = W.sea + (hb + hv * (0.5 + 0.5 * n)) * Math.pow(clamp((2.1 - Math.abs(t)) * 0.95, 0, 1), 1.3),
          x = Math.sin(t) * d,
          z = -Math.cos(t) * d;
        const NR = 14;
        for (let k = 0; k <= NR; k++) {
          const f = k / NR,
            y = W.sea - 60 + (hh - W.sea + 60) * f,
            o = 1 + f * 0.12 + Math.sin(t * 190 + k * 2.1) * 0.004;
          pos.push(x * o, y, z * o);
          const rib = 0.5 + 0.5 * Math.sin(t * 160 + Math.sin(k * 0.9 + t * 37) * 2.2),
            sn = snow ? clamp((y - 330 - 190 * rib) / 110, 0, 0.92) : 0,
            sh = 1 - 0.09 * rib * (1 - sn);
          cl.push(...['r', 'g', 'b'].map((q) => ((A[q] + (B[q] - A[q]) * f) * (1 - sn) + S[q] * sn) * sh));
          if (i < N && k < NR) {
            const v = i * (NR + 1) + k,
              w = v + NR + 1;
            id.push(v, w, v + 1, v + 1, w, w + 1);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
      g.setIndex(id);
      const m = new THREE.Mesh(
        g,
        new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }),
      );
      m.frustumCulled = false;
      scene.add(m);
    }
  }
  await progress(0.2);

  // ---- ordinary buildings, batched in 250 m chunks ----
  const ST_ = {
    concrete: ['#b1ada5', [3.7, 1.9, 0.74, 0.5]],
    tech: ['#cfcfc9', [3.7, 1.6, 0.86, 0.52]],
    sub: ['#b2b7b9', [3.6, 1.5, 0.9, 0.62]],
    gibson: ['#e2e0d9', [4.2, 4.6, 0.4, 0.55]],
    cedar: ['#8d745c', [4, 2.4, 0.62, 0.5]],
    res: ['#b7a890', [3.1, 3, 0.46, 0.46]],
    shed: ['#a19a8d', [0, 1, 0, 0]],
    tank: ['#dcdcd6', [0, 1, 0, 0]],
    glass: ['#b8cfcc', [3, 1.2, 0.9, 0.85]],
    canopy: ['#8d9194', [0, 1, 0, 0]],
    apt: null,
    house: null,
  };
  const apt = ['#b8a58b', '#8f6d5d', '#cbc6ba', '#80898c', '#a58d72', '#a7a99c', '#d8d2c4'],
    chunks = new Map(),
    hash = (s) => {
      let h = 7;
      for (const q of s) h = (h * 31 + q.charCodeAt(0)) | 0;
      return Math.abs(h);
    };
  for (const [ring, holes, y0, pad, y1, st, name, lev, tone] of W.bld) {
    const r = ring.map((q) => q / 10),
      hs = holes.map((h) => h.map((q) => q / 10)),
      cx = r[0],
      cz = r[1],
      key = ((cx / 250) | 0) + ',' + ((cz / 250) | 0);
    if (!chunks.has(key)) chunks.set(key, new Batch());
    const b = chunks.get(key),
      hh = hash(name || ring.slice(0, 2).join());
    let [col, f] = ST_[st] || [
      apt[hh % apt.length],
      st === 'house' ? [2.9, 2.8, 0.42, 0.45] : [3.05, 3.2, 0.56, 0.58],
    ];
    if (name === 'Maggie Benston Centre') {
      col = '#8f877d';
      f = [3.85, 1.5, 0.97, 0.52];
    }
    const raised = lev === 9;
    if (lev > 0 && lev < 9 && y1 - y0 < 2.5) f = [0, 1, 0, 0];
    b.extrude(
      r,
      hs,
      y0,
      y1,
      st === 'canopy' ? '#b9bcbd' : col,
      f[0] ? 4 : 0,
      f[0] ? f : null,
      tone || (st === 'canopy' ? '#8f9699' : null),
      raised ? y0 : pad,
      raised,
    );
    if (st === 'apt' && !lev && y1 - y0 > 6)
      b.extrude(r, hs, y1 - 0.35, y1 + 0.25, '#6f6c66', 0, null, tone || '#8d8a83', y1);
    addPoly(ring, y0, y1, name);
  }
  {
    const b = new Batch(),
      RC = ['#6f6a64', '#7b736b', '#5f6266', '#84796c'];
    W.roofs.forEach(([v, t], k) => {
      const P = (i) => [v[i * 3] / 10, v[i * 3 + 2] / 10, v[i * 3 + 1] / 10],
        c = C(W.roofc[k] || RC[k % 4]);
      for (let i = 0; i < t.length; i += 3) {
        const a = P(t[i]),
          d = P(t[i + 1]),
          e = P(t[i + 2]),
          n = (d[0] - a[0]) * (e[2] - a[2]) - (d[2] - a[2]) * (e[0] - a[0]);
        n > 0 ? b.tri(a, e, d, null, c, 3) : b.tri(a, d, e, null, c, 3);
      }
    });
    const hg = (r, h) => {
      let y0 = 1e9,
        y1 = -1e9;
      for (let i = 0; i < r.length; i += 2) {
        const q = height(r[i], r[i + 1]);
        y0 = Math.min(y0, q);
        y1 = Math.max(y1, q);
      }
      b.extrude(r, [], y0 - 0.3, y1 + h, '#5a7540', 5, null, '#6d8a4b');
      b.A[3].fill(5, b.N - 12, b.N);
      addPoly(
        r.map((q) => q * 10),
        y0 - 0.3,
        y1 + h,
        '',
      );
    };
    for (const [r, h] of W.hedges) {
      const [hu, hv] = toUV(
        (r.reduce((s, q, i) => (i % 2 ? s : s + q), 0) / r.length) * 0.2,
        (r.reduce((s, q, i) => (i % 2 ? s + q : s), 0) / r.length) * 0.2,
      );
      if (hu > -23 && hu < -12 && hv > 5 && hv < 43) continue;
      hg(
        r.map((q) => q / 10),
        h,
      );
    }
    const [a, c, d, e, f, g, h, i] = HEDGE;
    for (const q of [
      [a, c, d, h],
      [a, c, i, e],
      [a, f, h, i],
      [g, c, h, i],
    ]) {
      const R = [
        [q[0], q[2]],
        [q[1], q[2]],
        [q[1], q[3]],
        [q[0], q[3]],
      ].flatMap(([u, v]) => toXZ(u, v));
      if (q[2] === i) {
        const G = [(a + c) / 2 - 1.5, (a + c) / 2 + 1.5];
        for (const [s, t] of [
          [a, G[0]],
          [G[1], c],
        ])
          hg(
            [
              [s, i],
              [t, i],
              [t, e],
              [s, e],
            ].flatMap(([u, v]) => toXZ(u, v)),
            5.6,
          );
      } else hg(R, 5.6);
    }
    scene.add(b.mesh(mat));
  }
  for (const b of chunks.values()) scene.add(b.mesh(mat));
  // skylights: a raised kerb and a sky-lit pane, where the photo shows glass on a roof
  {
    const b = new Batch(),
      up = [0, 1, 0];
    for (const [r, y, col] of W.sky) {
      const q = [0, 1, 2, 3].map((i) => [r[i * 2] / 10, r[i * 2 + 1] / 10]),
        cx = q.reduce((s, p) => s + p[0], 0) / 4,
        cz = q.reduce((s, p) => s + p[1], 0) / 4,
        h = y + 0.45,
        P = (p, t, k) => [cx + (p[0] - cx) * k, t, cz + (p[1] - cz) * k];
      for (let i = 0; i < 4; i++) {
        const a = q[i],
          c = q[(i + 1) % 4],
          nx = (a[0] + c[0]) / 2 - cx,
          nz = (a[1] + c[1]) / 2 - cz,
          n = Math.hypot(nx, nz) || 1;
        b.quad(P(a, y - 0.3, 1), P(c, y - 0.3, 1), P(c, h, 1), P(a, h, 1), [nx / n, 0, nz / n], '#c9cac6');
        b.quad(P(a, h, 1), P(c, h, 1), P(c, h, 0.9), P(a, h, 0.9), up, '#d5d6d2');
      }
      b.quad(
        P(q[0], h - 0.04, 0.9),
        P(q[1], h - 0.04, 0.9),
        P(q[2], h - 0.04, 0.9),
        P(q[3], h - 0.04, 0.9),
        up,
        col,
        8,
      );
    }
    scene.add(b.mesh(mat));
  }
  await progress(0.4);

  // ---- outdoor stairs: one real tread and riser per step, kerbs, and handrails on the longer flights ----
  {
    const b = new Batch(),
      TR = '#cbc7be',
      RI = '#85817a',
      KB = '#b3afa6',
      RL = '#4b5154',
      up = [0, 1, 0];
    for (const S of stairs) {
      const at = (d) => {
        let i = 1;
        while (i < S.s.length - 1 && d > S.s[i]) i++;
        const t = (d - S.s[i - 1]) / (S.s[i] - S.s[i - 1] || 1),
          [a, e] = S.p[i - 1],
          [c, f] = S.p[i];
        return [a + (c - a) * t, e + (f - e) * t];
      };
      const dir = (d) => {
          const [a, c] = at(Math.max(0, d - 0.25)),
            [e, f] = at(Math.min(S.L, d + 0.25)),
            l = Math.hypot(e - a, f - c) || 1;
          return [(e - a) / l, (f - c) / l];
        },
        side = (d, o) => {
          const [x, z] = at(d),
            [dx, dz] = dir(d);
          return [x - dz * o, z + dx * o];
        };
      // where the ground line crosses each riser height; treads are never narrower than 26 cm
      const cut = [0];
      let d = 0;
      for (let k = 1; k < S.n; k++) {
        const y = S.Y[0] + k * S.r;
        while (d < S.L && stairY(S, d) < y - 1e-4) d += 0.04;
        cut.push(d);
      }
      cut.push(S.L);
      for (let k = 1; k <= S.n; k++) if (cut[k] - cut[k - 1] < 0.26) cut[k] = cut[k - 1] + 0.26;
      for (let k = S.n; k > 0; k--) {
        const m = S.L - (S.n - k) * Math.min(0.26, S.L / S.n);
        if (cut[k] > m) cut[k] = m;
      }
      const W2 = S.w / 2;
      for (let k = 0; k < S.n; k++) {
        const y0 = S.Y[0] + k * S.r,
          y = y0 + S.r,
          a = cut[k],
          c = cut[k + 1],
          q = dir(a),
          A = side(a, -W2),
          B = side(a, W2);
        b.quad(
          [A[0], y0 - 0.5, A[1]],
          [B[0], y0 - 0.5, B[1]],
          [B[0], y, B[1]],
          [A[0], y, A[1]],
          [-q[0], 0, -q[1]],
          RI,
        );
        {
          const e = 0.012,
            N = [-q[0], 0, -q[1]],
            t = (p) => [p[0] - q[0] * e, p[1] - q[1] * e],
            A2 = t(A),
            B2 = t(B);
          b.quad(
            [A2[0], y - 0.035, A2[1]],
            [B2[0], y - 0.035, B2[1]],
            [B2[0], y + 0.004, B2[1]],
            [A2[0], y + 0.004, A2[1]],
            N,
            '#f0ece2',
          );
          const c2 = side(Math.min(a + 0.06, c), -W2),
            d2 = side(Math.min(a + 0.06, c), W2);
          b.quad(
            [A2[0], y + 0.004, A2[1]],
            [B2[0], y + 0.004, B2[1]],
            [d2[0], y + 0.004, d2[1]],
            [c2[0], y + 0.004, c2[1]],
            up,
            '#f0ece2',
          );
        }
        const m = Math.max(1, Math.ceil((c - a) / 1.2));
        for (let j = 0; j < m; j++) {
          const e = a + ((c - a) * j) / m,
            f = a + ((c - a) * (j + 1)) / m,
            P = side(e, -W2),
            Q = side(e, W2),
            R2 = side(f, W2),
            T = side(f, -W2);
          b.quad([P[0], y, P[1]], [Q[0], y, Q[1]], [R2[0], y, R2[1]], [T[0], y, T[1]], up, TR);
          const n = dir((e + f) / 2);
          for (const s of [-1, 1]) {
            const I0 = side(e, s * W2),
              I1 = side(f, s * W2),
              O0 = side(e, s * (W2 + 0.22)),
              O1 = side(f, s * (W2 + 0.22)),
              h = y + 0.1;
            b.quad([I0[0], h, I0[1]], [I1[0], h, I1[1]], [O1[0], h, O1[1]], [O0[0], h, O0[1]], up, KB);
            b.quad(
              [I0[0], y - 0.02, I0[1]],
              [I1[0], y - 0.02, I1[1]],
              [I1[0], h, I1[1]],
              [I0[0], h, I0[1]],
              [n[1] * s, 0, -n[0] * s],
              KB,
            );
            b.quad(
              [O0[0], y - 1.3, O0[1]],
              [O1[0], y - 1.3, O1[1]],
              [O1[0], h, O1[1]],
              [O0[0], h, O0[1]],
              [-n[1] * s, 0, n[0] * s],
              KB,
            );
            if (j === 0)
              b.quad(
                [I0[0], y0 - 0.4, I0[1]],
                [O0[0], y0 - 0.4, O0[1]],
                [O0[0], h, O0[1]],
                [I0[0], h, I0[1]],
                [-n[0], 0, -n[1]],
                KB,
              );
          }
        }
      }
      {
        const A = side(S.L, -W2 - 0.22),
          B = side(S.L, W2 + 0.22),
          q = dir(S.L),
          y = S.Y[S.Y.length - 1];
        b.quad(
          [A[0], y - 1.2, A[1]],
          [B[0], y - 1.2, B[1]],
          [B[0], y, B[1]],
          [A[0], y, A[1]],
          [q[0], 0, q[1]],
          RI,
        );
      }
      // the AQ garden pyramid is bare: no handrails on any flight up it
      const [mu, mv] = toUV(...at(S.L / 2)),
        bare = Math.abs(mu - 16.1) < 18 && Math.abs(mv - 24.2) < 18;
      if (S.n >= 6 && !bare)
        for (const s of S.w > 2.2 ? [-1, 1] : [1]) {
          const m = Math.max(1, Math.round(S.L / 1.8)),
            P = (i) => {
              const e = (S.L * i) / m,
                [x, z] = side(e, s * (W2 + 0.11));
              return [x, stairY(S, e) + 0.95 + S.r * 0.5, z];
            };
          for (let i = 0; i <= m; i++) {
            const p = P(i);
            b.beam([p[0], p[1] - 1.0, p[2]], p, 0.045, RL);
            if (i) {
              b.beam(P(i - 1), p, 0.06, RL);
              const o = P(i - 1);
              b.beam([o[0], o[1] - 0.42, o[2]], [p[0], p[1] - 0.42, p[2]], 0.035, RL);
            }
          }
        }
    }
    scene.add(b.mesh(mat));
    world.stairs = stairs.length;
  }

  // ---- ponds ----
  const wm = new THREE.ShaderMaterial({
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U },
    vertexShader: `varying vec3 vP;\n#include <fog_pars_vertex>\nvoid main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vec4 mvPosition=viewMatrix*vec4(vP,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `uniform vec3 uSkyTop,uSkyHor; uniform float uTime; uniform sampler2D uNoise; varying vec3 vP;\n#include <common>\n#include <fog_pars_fragment>\nvoid main(){ vec2 a=texture2D(uNoise,vP.xz*.09+uTime*.012).rg-.5, b=texture2D(uNoise,vP.xz*.23-uTime*.017).gr-.5; vec3 n=normalize(vec3((a.x+b.x)*.16,1.,(a.y+b.y)*.16)); vec3 V=normalize(cameraPosition-vP); vec3 r=reflect(-V,n); float F=.05+.9*pow(1.-max(dot(n,V),0.),3.2); vec3 s=mix(uSkyHor,uSkyTop,pow(clamp(r.y,0.,1.),.6)); vec3 c=mix(vec3(.052,.07,.036)*(1.+a.x),s*.82,F); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}`,
  });
  world.waterMat = wm;
  for (const [ring, y] of W.water) {
    const v = [];
    for (let i = 0; i < ring.length; i += 2) v.push(new THREE.Vector2(ring[i] / 10, ring[i + 1] / 10));
    const g = new THREE.ShapeGeometry(new THREE.Shape(v));
    g.rotateX(Math.PI / 2);
    g.index.array.reverse();
    const m = new THREE.Mesh(g, wm);
    m.position.y = y;
    wm.side = THREE.DoubleSide;
    scene.add(m);
    addPoly(ring, y - 5, y + 1.6, '');
  }

  // ---- trees ----
  const jitter = (g, a, f) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        n = Math.sin(x * 12.9 + y * 7.3 + z * 3.1) * Math.cos(z * 9.2 - x * 4.4 + y * 5);
      p.setXYZ(i, x * (1 + n * a), y + n * a * f, z * (1 + n * a));
    }
    g.computeVertexNormals();
    return g;
  };
  const paint = (g, lo, hi, y0, y1) => {
    g = g.index ? g.toNonIndexed() : g;
    const p = g.attributes.position,
      c = [],
      A = C(lo),
      B = C(hi);
    for (let i = 0; i < p.count; i++) {
      const t =
        clamp((p.getY(i) - y0) / (y1 - y0), 0, 1) * 0.7 +
        0.3 * clamp(Math.hypot(p.getX(i), p.getZ(i)) / 2.5, 0, 1);
      c.push(A.r + (B.r - A.r) * t, A.g + (B.g - A.g) * t, A.b + (B.b - A.b) * t);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    return g;
  };
  const cone = (r, h, y, s) => {
      const g = new THREE.ConeGeometry(r, h, s, 1, true);
      g.translate(0, y + h / 2, 0);
      return g;
    },
    trunk = (r, h, s) => {
      const g = new THREE.CylinderGeometry(r * 0.6, r, h, s, 1, true);
      g.translate(0, h / 2, 0);
      return paint(g, '#453f37', '#665d51', 0, h);
    };
  const blob = (r, x, y, z, d) => {
    const g = new THREE.IcosahedronGeometry(r, d);
    g.scale(1, 0.82, 1);
    g.translate(x, y, z);
    return g;
  };
  const conHi = mergeGeometries([
    trunk(0.3, 5, 6),
    ...[
      [3.1, 4.6, 2.2],
      [2.75, 4.3, 4.6],
      [2.3, 4, 7],
      [1.75, 3.6, 9.4],
      [1.15, 3.4, 11.8],
    ].map(([r, h, y], i) => {
      const g = jitter(cone(r, h, y, 9), 0.17, 1.1);
      g.rotateY(i);
      return paint(g, '#263d24', '#557a42', 2, 15);
    }),
  ]);
  const conLo = mergeGeometries([
    paint(cone(2.9, 8, 2, 5), '#2a4227', '#4d713d', 2, 15),
    paint(cone(1.9, 7.6, 7.4, 5), '#2f4a2b', '#557a42', 2, 15),
  ]);
  const brHi = mergeGeometries([
    trunk(0.24, 4.4, 6),
    ...[
      [2.3, 0, 5.4, 0],
      [1.7, 1.7, 4.7, 0.7],
      [1.75, -1.5, 5, 0.9],
      [1.6, 0.3, 4.6, -1.8],
      [1.5, 0.2, 7, 0.2],
    ].map(([r, x, y, z]) => paint(jitter(blob(r, x, y, z, 1), 0.1, 1), '#42582f', '#7f9a50', 3.4, 8.4)),
  ]);
  const brLo = mergeGeometries([
    paint(blob(2.9, 0, 5.4, 0, 0), '#465d31', '#78934c', 3, 8.4),
    trunk(0.24, 3, 3),
  ]);
  const tm = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false });
  tm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vW0;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    #ifdef USE_INSTANCING
    float ph=instanceMatrix[3].x*.07+instanceMatrix[3].z*.05; float gu=sin(uTime*.6+ph)*.5+.5; vW0=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz; transformed.xz += vec2(sin(uTime*1.7+ph*3.),cos(uTime*1.4+ph*2.))*position.y*position.y*.00055*(.4+gu);
    #endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW0; uniform sampler2D uNoise;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n float nd=distance(vW0,cameraPosition); if(nd<5.5 && texelFetch(uNoise,ivec2(mod(gl_FragCoord.xy,256.)),0).b > smoothstep(1.2,5.5,nd)) discard;',
      );
  };
  const tf = tm.clone(),
    full = tm.onBeforeCompile;
  tf.onBeforeCompile = (s) => {
    full(s);
    s.fragmentShader = s.fragmentShader.replace(/float nd=[^\n]*discard;/, '');
  };
  tf.customProgramCacheKey = () => 'tree-far';
  world.treeGrid = new Map();
  const T = i16(W.trees),
    CS = 125,
    groups = new Map();
  let nt = 0;
  for (let i = 0; i < T.length; i += 6) {
    const x = T[i] / 10,
      z = T[i + 1] / 10,
      ty = T[i + 2],
      s = [T[i + 3] / 10, T[i + 4] / 10];
    const key = Math.floor(x / CS) + ',' + Math.floor(z / CS) + ',' + ty;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push([x, height(x, z), z, s, T[i + 5]]);
    addTrunk(x, z, clamp(s[0] * 0.016, 0.1, 0.5));
    {
      const k = Math.floor(x / 12) * 8192 + Math.floor(z / 12);
      if (!world.treeGrid.has(k)) world.treeGrid.set(k, []);
      world.treeGrid.get(k).push([x, height(x, z), z, s[0], s[1]]);
    }
    nt++;
  }
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    V = new THREE.Vector3(),
    S = new THREE.Vector3(),
    Y = new THREE.Vector3(0, 1, 0),
    col = new THREE.Color();
  const inst = (geo, list, ty) => {
    const m = new THREE.InstancedMesh(geo, tf, list.length),
      q = rng(list.length + (list[0][0] | 0));
    list.forEach(([x, y, z, s, tn], i) => {
      Q.setFromAxisAngle(Y, q() * 6.28);
      const w = s[1] / (ty ? 3.2 : 3.0);
      S.set(w, s[0] / (ty ? 8.1 : 15), w);
      M.compose(V.set(x, y - 0.15, z), Q, S);
      m.setMatrixAt(i, M);
      const b = 0.82 + q() * 0.36;
      if (ty) col.setRGB(b * (1 + q() * 0.22), b, b * (0.75 + q() * 0.3));
      else col.setRGB(b * (0.88 + q() * 0.2), b, b * (0.9 + q() * 0.25));
      if (tn !== undefined) {
        const j = 0.93 + q() * 0.14;
        col.setRGB(
          (0.5 + ((tn >> 10) & 31) / 31) * j,
          (0.5 + ((tn >> 5) & 31) / 31) * j,
          (0.5 + (tn & 31) / 31) * j,
        );
      }
      m.setColorAt(i, col);
    });
    m.computeBoundingSphere();
    return m;
  };
  const tc = [];
  for (const [k, l] of groups) {
    const ty = +k.split(',')[2],
      hi = inst(ty ? brHi : conHi, l, ty),
      lo = inst(ty ? brLo : conLo, l, ty);
    hi.castShadow = true;
    hi.receiveShadow = true;
    lo.visible = hi.visible = false;
    scene.add(hi, lo);
    tc.push({ hi, lo, c: hi.boundingSphere.center, r: hi.boundingSphere.radius });
  }
  {
    const L = [],
      [ox, oz, os, nx, nz] = W.o,
      oh = i16(W.oh),
      hAt = (x, z) => {
        const a = clamp((x - ox) / os, 0, nx - 1.01),
          b = clamp((z - oz) / os, 0, nz - 1.01),
          i = a | 0,
          j = b | 0,
          s = a - i,
          t = b - j,
          g = (p, q) => oh[q * nx + p] / 10;
        return (
          (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t
        );
      };
    for (let i = 0; i < 15000; i++) {
      const x = X0 - 700 + R() * (X1 - X0 + 1400),
        z = Z0 - 800 + R() * (Z1 - Z0 + 1250);
      if (x > X0 - 4 && x < X1 + 4 && z > Z0 - 4 && z < Z1 + 4) continue;
      const h = hAt(x, z);
      if (h < W.sea + 8 || (h < -235 && z > 300)) continue;
      const t = 19 + R() * 17;
      L.push([x, h - 2, z, [t, t * 0.2]]);
    }
    scene.add(inst(conLo, L, 0));
  }
  world.trees = nt;
  world.treeRange = 115;
  world.lod = (p) => {
    for (const t of tc) {
      const d = Math.hypot(t.c.x - p.x, t.c.z - p.z) - t.r,
        n = d < world.treeRange - 55;
      t.hi.visible = n;
      t.lo.visible = !n;
      if (n) t.hi.material = d < 8 ? tm : tf;
    }
  };
  await progress(0.6);

  // ---- grass tufts that follow the player ----
  {
    const cs = assets.cls,
      [cw, ch] = W.cls,
      lawn = (x, z) => {
        if (onStairs(x, z, 0.3) !== null) return false;
        const [u, v] = toUV(x, z);
        const lawnAt = (x, z) => {
          const i = (x - X0) | 0,
            j = (z - Z0) | 0;
          return cs[j * cw + i] === 0 || cs[j * cw + i] === 4;
        };
        if (Math.abs(u) < 67 && Math.abs(v) < 67)
          return (
            Math.abs(u) < 51.5 &&
            Math.abs(v) < 51.5 &&
            !(u > POND[0] - 1.4 && u < POND[1] + 1.4 && v > POND[2] - 1.4 && v < POND[3] + 1.4) &&
            !(u > HEDGE[0] && u < HEDGE[1] && v > HEDGE[2] && v < HEDGE[3]) &&
            lawnAt(x, z)
          );
        const i = (x - X0) | 0,
          j = (z - Z0) | 0;
        return i >= 0 && j >= 0 && i < cw && j < ch && (cs[j * cw + i] === 0 || cs[j * cw + i] === 4);
      };
    const g = new THREE.BufferGeometry(),
      p = [],
      c = [],
      n = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.9,
        r = 0.07 + i * 0.035,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        w = 0.028,
        h = 0.16 + (i % 3) * 0.05,
        dx = -Math.sin(a) * w,
        dz = Math.cos(a) * w;
      p.push(x - dx, -0.03, z - dz, x + dx, -0.03, z + dz, x * 1.9, h, z * 1.9);
      c.push(0.15, 0.23, 0.07, 0.15, 0.23, 0.07, 0.33, 0.42, 0.13);
      for (let k = 0; k < 3; k++) n.push(0, 1, 0);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    const MAX = 14000,
      gmt = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    gmt.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;',
      );
    };
    const m = new THREE.InstancedMesh(g, gmt, MAX);
    m.frustumCulled = false;
    m.receiveShadow = true;
    scene.add(m);
    let lx = 1e9,
      lz = 1e9;
    world.grass = m;
    world.grassR = 24;
    world.tufts = (P) => {
      if (!m.visible || Math.hypot(P.x - lx, P.z - lz) < 3) return;
      lx = P.x;
      lz = P.z;
      let k = 0;
      const r = world.grassR,
        s = 0.36;
      for (let a = Math.floor((P.x - r) / s); a * s < P.x + r; a++)
        for (let b = Math.floor((P.z - r) / s); b * s < P.z + r; b++) {
          const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453,
            f = h - Math.floor(h),
            h2 = Math.sin(a * 269.5 + b * 183.3) * 43758.5453,
            f2 = h2 - Math.floor(h2),
            x = (a + f) * s,
            z = (b + f2) * s,
            d = Math.hypot(x - P.x, z - P.z);
          if (d > r || k >= MAX || f2 * 0.9 + 0.1 > 1.25 - (d / r) * 0.6 || !lawn(x, z)) continue;
          const q = (0.75 + f * 0.7) * clamp((r - d) / 4, 0.2, 1);
          Q.setFromAxisAngle(Y, f2 * 6.28);
          M.compose(V.set(x, height(x, z), z), Q, S.set(q, q, q));
          m.setMatrixAt(k++, M);
        }
      m.count = k;
      m.instanceMatrix.needsUpdate = true;
    };
  }

  // ---- street furniture ----
  const put = (geo, mt, list, sh = true) => {
    const m = new THREE.InstancedMesh(geo, mt, list.length);
    list.forEach(([x, z, r = 0], i) => {
      Q.setFromAxisAngle(Y, r);
      M.compose(V.set(x, height(x, z), z), Q, S.set(1, 1, 1));
      m.setMatrixAt(i, M);
    });
    m.castShadow = sh;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const pb = (arr) => {
    const b = new Batch();
    for (const a of arr) b.box(...a);
    return b.mesh(mat).geometry;
  };
  const L10 = (l) =>
    l.map(([x, z, a]) => [x / 10, z / 10, a === undefined ? R() * 6.28 : (a * Math.PI) / 180]);
  put(
    pb([
      [-0.06, 0.06, -0.06, 0.06, 0, 4.2, '#3b4044'],
      [-0.28, 0.28, -0.28, 0.28, 4.2, 4.32, '#3b4044', 0, 'udnsew'],
      [-0.2, 0.2, -0.2, 0.2, 3.95, 4.2, '#f3ead2', 0, 'dnsew'],
    ]),
    mat,
    L10(W.lamps),
  );
  for (const [x, z] of W.lamps) addTrunk(x / 10, z / 10, 0.08);
  put(
    pb([
      [-0.9, 0.9, -0.22, 0.22, 0.4, 0.47, '#94795c', 6, 'udnsew'],
      [-0.9, 0.9, 0.2, 0.27, 0.55, 0.85, '#94795c', 6, 'udnsew'],
      [-0.75, -0.65, -0.2, 0.22, 0, 0.4, '#55585a'],
      [0.65, 0.75, -0.2, 0.22, 0, 0.4, '#55585a'],
    ]),
    mat,
    L10(W.benches.filter(([x, z]) => toUV(x / 10, z / 10).some((q) => Math.abs(q) > 52))),
  );
  const bins = L10(W.bins);
  for (const [u, v] of [
    [-72, 20.5],
    [-58, -44],
    [-58, 44],
    [58, -44],
    [58, 44],
    [0, -60],
    [0, 60],
    [-130, 14],
    [-205, 14],
    [-130, -15],
    [-205, -15],
    [-243, 14.5],
    [-290.4, -17.6],
    [-267, 16],
    [-266.6, 8],
    [-100, 15],
    [-318, 14],
    [-318, -14],
    [160, 120],
    [215, 60],
    [240, 110],
  ]) {
    const [x, z] = toXZ(u, v);
    bins.push([x, z, -0.23]);
  }
  put(
    pb([
      [-0.3, 0.3, -0.3, 0.3, 0.06, 1.0, '#2f5d8a'],
      [-0.34, 0.34, -0.34, 0.34, 1.0, 1.08, '#23282c', 0, 'udnsew'],
      [-0.31, 0.31, -0.315, -0.3, 0.66, 0.84, '#14181b', 0, 'n'],
    ]),
    mat,
    bins,
  );
  world.bins = bins;
  for (const [x, z] of bins) addTrunk(x, z, 0.3);
  put(
    pb([
      [-1.6, 1.6, -0.03, 0.03, 0.02, 0.07, '#8a8f92'],
      ...[-1.4, -0.7, 0, 0.7, 1.4].flatMap((x) => [
        [x - 0.03, x + 0.03, -0.4, -0.34, 0, 0.8, '#8a8f92'],
        [x - 0.03, x + 0.03, 0.34, 0.4, 0, 0.8, '#8a8f92'],
        [x - 0.03, x + 0.03, -0.4, 0.4, 0.75, 0.8, '#8a8f92', 0, 'udnsew'],
      ]),
    ]),
    mat,
    L10(W.racks),
  );
  put(
    pb([
      [-1.8, 1.8, 0.55, 0.6, 0.3, 2.3, '#9db7c4', 2, 'udnsew'],
      [-2, 2, -0.7, 0.8, 2.4, 2.52, '#4b5054', 0, 'udnsew'],
      [-1.85, -1.77, -0.5, 0.6, 0, 2.4, '#4b5054'],
      [1.77, 1.85, -0.5, 0.6, 0, 2.4, '#4b5054'],
      [-1.2, 1.2, 0.1, 0.4, 0.42, 0.48, '#94795c', 6, 'udnsew'],
    ]),
    mat,
    L10(W.stops),
  );
  // ---- parked cars, where they stood when the photo was taken ----
  {
    const b = new Batch(),
      gl = '#1b2226',
      bk = '#15171a',
      W_ = '#f4f4f4',
      prof = [
        [-2.2, 0.34],
        [-2.2, 0.82],
        [-1.35, 0.95],
        [2.0, 0.78],
        [2.2, 0.6],
        [2.2, 0.34],
      ],
      cab = [
        [-1.75, 0.9],
        [-1.2, 1.43],
        [0.35, 1.45],
        [1.15, 0.86],
      ],
      hw = 0.9,
      cw = 0.76;
    const ring = (p, a, c, col, k, skip) => {
      for (let i = 0; i < p.length - 1; i++) {
        if (skip && skip.includes(i)) continue;
        const [x0, y0] = p[i],
          [x1, y1] = p[i + 1];
        b.quad(
          [x0, y0, -a[i]],
          [x1, y1, -a[i + 1]],
          [x1, y1, a[i + 1]],
          [x0, y0, a[i]],
          [-(y1 - y0), x1 - x0, 0].map((q) => q / Math.hypot(x1 - x0, y1 - y0)),
          c[i] || col,
          k,
        );
      }
    };
    ring(
      prof,
      prof.map(() => hw),
      [],
      W_,
      0,
    );
    for (const s of [-1, 1]) {
      for (let i = 1; i < prof.length - 1; i++)
        b.tri(
          [prof[0][0], prof[0][1], s * hw],
          [prof[i][0], prof[i][1], s * hw],
          [prof[i + 1][0], prof[i + 1][1], s * hw],
          [0, 0, s],
          C(W_),
          0,
        );
      const e = [hw - 0.04, cw - 0.06, cw - 0.06, hw - 0.04];
      b.quad(
        [cab[0][0], cab[0][1], s * e[0]],
        [cab[1][0], cab[1][1], s * e[1]],
        [cab[2][0], cab[2][1], s * e[2]],
        [cab[3][0], cab[3][1], s * e[3]],
        [0, 0.25, s * 0.97],
        gl,
        0,
      );
      b.box(-0.48, -0.38, s < 0 ? -0.85 : 0.72, s < 0 ? -0.72 : 0.85, 0.9, 1.4, W_, 0, 'ns');
    }
    ring(cab, [hw - 0.04, cw - 0.06, cw - 0.06, hw - 0.04], [gl, W_, gl], W_, 0);
    for (const x of [-1.38, 1.36])
      for (const s of [-1, 1])
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 6.2832,
            c = ((i + 1) / 8) * 6.2832,
            r = 0.33,
            z = s * 0.93,
            P = (t, q) => [x + Math.cos(t) * r, 0.33 + Math.sin(t) * r, q];
          b.tri([x, 0.33, z], P(a, z), P(c, z), [0, 0, s], C(bk), 0);
          b.quad(
            P(a, z),
            P(c, z),
            P(c, s * 0.6),
            P(a, s * 0.6),
            [Math.cos((a + c) / 2), Math.sin((a + c) / 2), 0],
            bk,
          );
        }
    for (const s of [-1, 1]) {
      b.box(2.17, 2.215, s * 0.68 - 0.17, s * 0.68 + 0.17, 0.56, 0.68, '#fffbe8', 0, 'e');
      b.box(-2.215, -2.17, s * 0.7 - 0.15, s * 0.7 + 0.15, 0.64, 0.78, '#c43a30', 0, 'w');
    }
    const geo = b.mesh(mat).geometry,
      by = new Map(),
      F = new THREE.Vector3(),
      Rt = new THREE.Vector3(),
      N = new THREE.Vector3();
    let n = 0;
    for (const [a, c, t, hex] of W.cars) {
      const x = a / 10,
        z = c / 10;
      if (insideBuilding(x, z) || onStairs(x, z, 1) !== null) continue;
      const k = Math.floor(x / 110) + ',' + Math.floor(z / 110);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push([x, z, ((t + (R() < 0.5 ? 180 : 0)) * Math.PI) / 180, hex]);
      n++;
    }
    for (const L of by.values()) {
      const m = new THREE.InstancedMesh(geo, mat, L.length);
      L.forEach(([x, z, t, hex], i) => {
        const c = Math.cos(t),
          s = Math.sin(t),
          h = (a, b) => height(x + c * a - s * b, z + s * a + c * b);
        F.set(c * 2.8, h(1.4, 0) - h(-1.4, 0), s * 2.8).normalize();
        Rt.set(-s * 1.6, h(0, 0.8) - h(0, -0.8), c * 1.6);
        N.crossVectors(Rt, F).normalize();
        if (N.y < 0) N.negate();
        Rt.crossVectors(F, N).normalize();
        M.makeBasis(F, N, Rt).setPosition(x, (h(1.4, 0) + h(-1.4, 0)) / 2 + 0.01, z);
        m.setMatrixAt(i, M);
        col.set(hex);
        col.r += 0.02;
        col.g += 0.02;
        col.b += 0.022;
        {
          const a = Math.max(col.r, col.g, col.b),
            b = Math.min(col.r, col.g, col.b);
          if (a - b < a * 0.24) {
            const g = (a + b) / 2;
            col.setRGB(g * 0.99, g, g * 1.02);
          }
        }
        m.setColorAt(i, col.multiplyScalar(Math.pow(Math.max(col.r, col.g, col.b, 0.02), -0.32)));
        for (const a of [-1.3, 0, 1.3]) addTrunk(x + c * a, z + s * a, CAR);
      });
      m.castShadow = m.receiveShadow = true;
      m.computeBoundingSphere();
      scene.add(m);
    }
    world.cars = n;
  }
  await progress(0.7);
  return world;
}
