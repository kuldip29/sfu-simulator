// Hand-built buildings: Bennett Library, SUB, Maggie Benston, Saywell and Blusson, West Mall details, ASB entrance, the observatory and the second bus loop.
// Proportions were checked by eye against photos and street imagery; positions and heights come from the map, the aerial photo and the LiDAR scan.
import { buildRCB } from './rcb.js';
import { buildEducation } from './edu.js';
import { buildKin } from './kin.js';
import { buildTasc } from './tasc.js';
import { buildFox } from './fox.js';
import * as THREE from 'three';
import { W, toUV, toXZ, height, terrain, addBox, addTrunk, pip, rng } from './util.js';
import { Batch, C } from './mat.js';
import { subPlaza } from './subplaza.js';

const CON = '#aca79e',
  CON2 = '#bcb8af',
  DK = '#8b857c',
  WHITE = '#e8ebeb',
  STEEL = '#33393d',
  TEAL = '#a6d6d3',
  RAIL = '#3b4246',
  TIMBER = '#d8c19a',
  G = ['#5f7f3d', '#557536', '#6b8b45', '#7a9150'];
const gy = (u, v) => terrain(...toXZ(u, v));

export function buildBuildings(scene, world, add) {
  const R = rng(19);
  const sign = (text, u, v, y, w, h, yaw, color, weight = 600) => {
    // flat lettering on a wall
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = Math.round((1024 * h) / w);
    const x = cv.getContext('2d');
    x.fillStyle = color;
    x.font = `${weight} ${(cv.height * 0.72) | 0}px "Bricolage Grotesque", sans-serif`;
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    x.fillText(text, 512, cv.height * 0.54, 1010);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshLambertMaterial({
          map: t,
          transparent: true,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      ),
      [px, pz] = toXZ(u, v);
    m.position.set(px, y, pz);
    m.rotation.y = ((yaw - 13.3) * Math.PI) / 180;
    scene.add(m);
  };
  const rail = (b, p, q, h = 1.02, gap = 2.2, col = RAIL) => {
    const l = Math.hypot(q[0] - p[0], q[2] - p[2]),
      n = Math.max(1, Math.round(l / gap)),
      at = (i) => p.map((c, k) => c + ((q[k] - c) * i) / n);
    for (let i = 0; i <= n; i++) {
      const a = at(i);
      b.beam([a[0], a[1], a[2]], [a[0], a[1] + h, a[2]], 0.055, col);
    }
    for (const f of [1, 0.52])
      b.beam([p[0], p[1] + h * f, p[2]], [q[0], q[1] + h * f, q[2]], f === 1 ? 0.06 : 0.04, col);
  };
  // a wall frame: s runs along the face, d is the distance out from it
  const face =
    (b, axis, at, out) =>
    (s0, s1, d0, d1, y0, y1, col, k = 0, f = 'udnsew', fac) => {
      const a = at + out * Math.min(d0, d1),
        c = at + out * Math.max(d0, d1),
        lo = Math.min(a, c),
        hi = Math.max(a, c);
      axis === 'u'
        ? b.box(s0, s1, lo, hi, y0, y1, col, k, f, fac)
        : b.box(lo, hi, s0, s1, y0, y1, col, k, f, fac);
    };

  buildFox(scene);
  buildRCB(add, rng(41), rail);
  buildEducation(scene, world, add, rng(43), rail);

  // ===================== W.A.C. Bennett Library =====================
  {
    const b = new Batch(true),
      U0 = -228,
      U1 = -121,
      V0 = -55,
      V1 = -19,
      I = 2.2,
      yb = -17.6,
      YG = -13.75,
      yf = -10.7,
      yo = 4.5,
      yt = 11.9,
      FC = [3.7, 1.78, 0.94, 0.74];
    b.box(U0 + I, U1 - I, V0 + I, V1, yb, yf, '#96918a', 0, 'nsew');
    b.box(U0 + I, U1 - I, V0 + I, V1, yf, 0.4, DK, 4, 'nsew', FC);
    b.box(U0 + I, U1 - I, V0 + I, V1, 0.4, yo, CON, 0, 'nsew');
    b.box(U0 + 1.3, U1 - 1.3, V0 + 1.3, V1, yo + 1, 9.4, DK, 4, 'nsew', [3.9, 3.57, 0.9, 0.86]);
    b.box(U0, U1, V0, V1 + 0.15, yo, yo + 1.05, CON, 0, 'udnsew');
    const sides = [
      ['u', V0, -1, U0, U1],
      ['v', U0, -1, V0, V1],
      ['v', U1, 1, V0, V1],
      ['u', V1 + 0.15, 1, U0, U1],
    ];
    sides.forEach(([ax, at, out, s0, s1], q) => {
      const F = face(b, ax, at, out),
        L = s1 - s0,
        n = Math.round(L / 3.57),
        p = L / n;
      for (let i = 0; i <= n; i++) {
        const s = s0 + i * p,
          c = Math.min(Math.max(s, s0 + 0.3), s1 - 0.3);
        F(c - 0.2, c + 0.2, -1.4, -0.05, yo + 1.05, 9.5, CON2);
        if (i < n) F(s + p / 2 - 0.09, s + p / 2 + 0.09, -1.4, -0.75, yo + 1.05, 9.5, CON2);
        if (q === 3) continue; // the Mall side sits flush behind the walkway
        if (i > 0 && i < n) {
          F(s - 0.3, s + 0.3, -I, -I + 1.35, yf - 0.05, 0.4, CON);
        }
        if (i < n)
          for (const f of [0.33, 0.67])
            F(s + p * f - 0.09, s + p * f + 0.09, -I, -I + 0.85, yf + 6.5, 0.4, CON2);
      }
      // sloped cap above the top windows, one rib per bay
      const P = (s, d, y) => (ax === 'u' ? [s, y, at + out * d] : [at + out * d, y, s]),
        N = ax === 'u' ? [0, 0.7, out * 0.7] : [out * 0.7, 0.7, 0];
      b.quad(
        P(s0, 0, 9.4),
        P(s1, 0, 9.4),
        P(s1 - (q === 3 ? 0 : 2), -2.2, yt),
        P(s0 + 2, -2.2, yt),
        N,
        '#8f8a83',
        0,
      );
      F(s0, s1, -1.4, 0, 9.3, 9.42, CON, 0, 'udnsew');
      for (let i = 0; i <= n; i++) {
        const s = Math.min(Math.max(s0 + i * p, s0 + 0.9), s1 - 0.9);
        b.beam(P(s, 0.02, 9.45), P(s, -2.1, yt + 0.04), 0.22, CON2);
      }
      if (q === 3) return;
      const m = Math.round(L / 7.14),
        w = L / m;
      for (let i = 0; i < m; i++) {
        const c = s0 + (i + 0.5) * w;
        F(c - 1.9, c + 1.9, -I, -0.35, 0.75, 4.25, CON2);
      }
      for (let k = 1; k < 3; k++)
        F(s0 + I, s1 - I, -I, -I + 0.28, yf + k * 3.7 - 0.42, yf + k * 3.7 + 0.3, CON);
      F(s0 + I - 0.6, s1 - I + 0.6, -I, -I + 1.45, yf - 0.5, yf, CON, 0, 'udnsew');
      F(s0 + I, s1 - I, -I, -I + 0.6, yf - 1.05, yf - 0.5, '#9a958d', 0, 'udnsew');
    });
    b.box(U0 + 2, U1 - 2, V0 + 2, V1 - 1.9, yt - 0.1, yt, '#8d8883', 3, 'u');
    b.box(U0 + I, U1 - I, V1 - 0.01, V1 + 0.05, -3, yo, DK, 4, 's', [3.7, 3.57, 0.7, 0.6]);
    // rooftop: two big white light wells with sloped sides, three long white vents
    for (const [a, c, d, e] of [
      [-201.5, -187, -43.5, -25.5],
      [-166.5, -151.8, -43.5, -25.5],
    ]) {
      const i = 3.9,
        y1 = 17.9,
        B0 = [
          [a, d],
          [c, d],
          [c, e],
          [a, e],
        ],
        T = [
          [a + i, d + i + 1.5],
          [c - i, d + i + 1.5],
          [c - i, e - i],
          [a + i, e - i],
        ],
        N = [
          [0, 0.6, -0.8],
          [0.8, 0.6, 0],
          [0, 0.6, 0.8],
          [-0.8, 0.6, 0],
        ];
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4;
        b.quad(
          [B0[k][0], yt, B0[k][1]],
          [B0[j][0], yt, B0[j][1]],
          [T[j][0], y1, T[j][1]],
          [T[k][0], y1, T[k][1]],
          N[k],
          WHITE,
          0,
        );
      }
      b.box(T[0][0], T[1][0], T[0][1], T[2][1], y1 - 0.3, y1 + 0.02, '#77797a', 3, 'u');
      b.box(T[0][0] + 1.5, T[1][0] - 1.5, T[0][1] + 2, T[0][1] + 4, y1, y1 + 1, '#9aa1a5');
    }
    for (const [a, c, d, e, h] of [
      [-207.8, -202, -47, -27, 3.1],
      [-179.6, -173.4, -47, -30, 3.1],
      [-151.4, -145.4, -47, -27, 3.1],
    ]) {
      b.box(a, c, d, e, yt, yt + h, WHITE);
      b.box(a + 1, c - 1, d + 1, e - 1, yt + h, yt + h + 0.05, '#6d7072', 3, 'u');
    }
    // north side: the long railing, a rough stone base and the old concrete wall on the lawn
    for (let u = -206; u < -166; u += 8)
      rail(b, [u, gy(u, -59.2), -59.2], [u + 8, gy(u + 8, -59.2), -59.2], 1.05, 2, '#77736c');
    {
      const ST = ['#8f8c86', '#7d7a75', '#a09c95', '#6f6d69', '#96918a', '#858079'],
        v = V0 + I - 0.02;
      for (let k = 0; k < 4; k++)
        for (let u = U0 + I; u < U1 - I;) {
          const w = 0.35 + R() * 0.55,
            y = YG + k * 0.34,
            c = Math.min(u + w, U1 - I);
          b.quad(
            [u + 0.02, y + 0.02, v],
            [c - 0.02, y + 0.02, v],
            [c - 0.02, y + 0.32, v],
            [u + 0.02, y + 0.32, v],
            [0, 0, -1],
            ST[(R() * 6) | 0],
            0,
          );
          u += w;
        }
    }
    {
      const u = -186,
        v = -64.5,
        y = gy(u, v);
      b.box(u - 4.5, u + 4.5, v - 0.35, v + 0.35, y - 0.5, y + 0.75, '#6f6a63', 0, 'unsew');
      addBox(u - 4.5, u + 4.5, v - 0.35, v + 0.35, y - 0.5, y + 0.75);
    }
    add(b, 'Bennett Library');
  }

  // ===================== Student Union Building =====================
  {
    const b = new Batch(true),
      SV = ['#b3b8bb', '#c3c8ca', '#a5abae', '#bcc1c3'],
      yg = -7.1;
    // ground floor: silver panels under the overhang, a tall glass front to the north and the entrance box
    b.box(-125.5, -97, 37, 76, yg - 1.2, -2.9, '#a4a9ab', 0, 'nsew');
    addBox(-125.5, -97, 37, 76, yg - 1.2, -2.9);
    for (let v = 38.4; v < 76; v += 2.3) b.box(-97.01, -96.98, v - 0.02, v + 0.02, yg, -3, '#7d8284', 0, 'e');
    for (const [a0, a1] of [
      [38.6, 42.2],
      [49.5, 51.2],
      [70, 72.6],
    ])
      b.box(-97.02, -96.94, a0, a1, yg, -3.5, '#25313a', 2, 'nse');
    b.box(-127, -97.3, 32, 37, yg - 1, 0.7, '#39505c', 2, 'nsew');
    addBox(-127, -97.3, 32, 37, yg - 1, 0.9);
    for (let u = -127; u <= -97.3; u += 1.49)
      b.box(u - 0.06, u + 0.06, 31.82, 32, yg, 0.72, '#c9ab7c', 6, 'nsew');
    for (const y of [-3.5, -5]) b.box(-127, -97.3, 31.9, 32, y - 0.05, y + 0.05, '#3d464a', 0, 'udn');
    for (const [v0, v1] of [[32, 37]])
      for (let v = v0 + 1.6; v < v1; v += 1.6)
        b.box(-97.3, -97.2, v - 0.05, v + 0.05, yg, 0.7, '#cfd4d5', 0, 'nse');
    b.box(-112.5, -97.6, 27.6, 32, yg - 1, -3.55, '#b3b8ba', 0, 'unew');
    addBox(-112.5, -97.6, 27.6, 32, yg - 1, -3.55);
    for (let u = -111; u < -98; u += 1.55)
      if (u < -108.9 || u > -103) b.box(u - 0.015, u + 0.015, 27.58, 27.6, yg, -3.6, '#868b8d', 0, 'n');
    b.box(-109, -103, 27.46, 27.6, yg, -3.75, '#dfe2e2', 0, 'udnew');
    b.box(-108.8, -103.2, 27.42, 27.46, -4.75, -3.9, '#3a3e41', 0, 'n');
    for (let i = 0; i < 4; i++) {
      const u = -108.75 + i * 1.4;
      b.box(u, u + 1.25, 27.42, 27.46, yg + 0.05, -4.85, '#1d2327', 0, 'n');
      b.box(u + 0.14, u + 1.11, 27.4, 27.42, yg + 0.25, -5, '#4a6675', 2, 'n');
      b.box(i % 2 ? u + 0.1 : u + 1.1, i % 2 ? u + 0.15 : u + 1.15, 27.3, 27.36, yg + 0.6, -5.2, '#e6e9ea');
    }
    // middle storey: silver panels, windows dropped in at random
    const m0 = -3,
      m1 = 0.9;
    b.box(-129, -93.4, 36.5, 83.6, m0, m1, '#9fa5a8', 0, 'udnsew');
    addBox(-129, -93.4, 36.5, 83.6, m0, m1);
    for (const [ax, at, out, s0, s1] of [
      ['v', -129, -1, 36.5, 83.6],
      ['v', -93.4, 1, 36.5, 83.6],
      ['u', 36.5, -1, -129, -93.4],
    ]) {
      const F = face(b, ax, at, out),
        n = Math.round((s1 - s0) / 1.5),
        p = (s1 - s0) / n;
      let win = 0;
      for (let i = 0; i < n; i++) {
        const s = s0 + i * p;
        if (win <= 0 && R() < 0.26) win = 1 + ((R() * 3) | 0);
        if (win-- > 0) {
          F(s + 0.05, s + p - 0.05, 0, 0.05, m0 + 0.35, m1 - 0.3, '#2c3a40', 2);
          F(s - 0.04, s + 0.04, 0, 0.16, m0 + 0.2, m1 - 0.2, WHITE);
        } else {
          F(s + 0.03, s + p - 0.03, 0, 0.06 + (i % 3) * 0.05, m0 + 0.2, m1 - 0.2, SV[(R() * 4) | 0]);
        }
      }
      F(s0, s1, 0, 0.28, m1 - 0.16, m1 + 0.06, WHITE);
      F(s0, s1, 0, 0.28, m0, m0 + 0.14, WHITE);
    }
    // top two storeys: a glass box with deep timber fins, cantilevered north toward the Mall
    const a = -125.5,
      c = -95,
      d = 28.5,
      e = 70,
      y0 = 0.95,
      y1 = 7.35;
    b.box(a, c, d, e, y0, y1, '#4d7187', 2, 'nsew');
    addBox(a, c, d, e, y0, y1);
    b.box(a - 0.35, c + 0.35, d - 0.35, e + 0.35, y1 - 0.05, y1 + 0.3, WHITE, 0, 'dnsew');
    b.box(a - 0.35, c + 0.35, d - 0.35, e + 0.35, y1 + 0.2, y1 + 0.28, '#a3a09c', 3, 'u');
    b.box(a - 0.3, c + 0.3, d - 0.3, e + 0.3, y0 - 0.22, y0, WHITE, 0, 'nsew');
    for (const [u, o] of [
      [a, -1],
      [c, 1],
    ]) {
      for (let v = d + 0.6; v <= e; v += 1.53)
        b.box(
          Math.min(u, u + o * 0.5),
          Math.max(u, u + o * 0.5),
          v - 0.05,
          v + 0.05,
          y0,
          y1,
          TIMBER,
          6,
          'nsew',
        );
      b.box(Math.min(u, u + o * 0.07), Math.max(u, u + o * 0.07), d, e, 4.0, 4.28, '#39464d');
    }
    for (const [v, o] of [
      [d, -1],
      [e, 1],
    ]) {
      for (let u = a; u <= c; u += 1.53)
        b.box(
          u - 0.03,
          u + 0.03,
          Math.min(v, v + o * 0.14),
          Math.max(v, v + o * 0.14),
          y0,
          y1,
          '#cfd6d8',
          0,
          'nsew',
        );
      b.box(a, c, Math.min(v, v + o * 0.07), Math.max(v, v + o * 0.07), 4.0, 4.28, '#39464d');
    }
    // the ceiling under the overhang: hundreds of thin coloured strips and white light bars
    {
      const W2 = [
        '#b5402f',
        '#d98a2b',
        '#d8c23a',
        '#6f9a45',
        '#3f7fa0',
        '#7a4a86',
        '#c9602f',
        '#8f3b2a',
        '#cfa64a',
        '#b04a5a',
      ];
      b.box(a, c, d, 36.5, y0 - 0.24, y0 - 0.2, '#3b3a38', 0, 'd');
      for (let v = d + 0.05; v < 36.4; v += 0.25)
        for (let u = a + 0.1; u < c;) {
          const l = Math.min(2 + R() * 5, c - u);
          b.box(u, u + l - 0.04, v, v + 0.19, y0 - 0.34, y0 - 0.24, W2[(R() * 10) | 0], 0, 'dns');
          u += l;
        }
      for (let i = 0; i < 16; i++) {
        const u = a + 1.5 + i * 1.85,
          v = d + 1 + (i % 3) * 2.2;
        b.box(u, u + 0.09, v, v + 2.3, y0 - 0.4, y0 - 0.34, '#ffffff', 8, 'dnsew');
      }
    }
    b.box(-107.5, -97.5, 48, 66, y1 + 0.25, 9.3, '#9ba1a4');
    for (const [u, v] of [
      [-113, 63],
      [-116, 63],
    ])
      b.drum(u, v, 0.8, 0.8, y1 + 0.25, y1 + 1.1, 10, '#c7cbcc');
    // south side: terraces with long strips of sloping glass
    for (const [v, y, u0, u1] of [
      [82.4, 0.86, -127.6, -94],
      [88.8, -3.02, -127.6, -95.5],
      [102.6, -6.5, -133.4, -87.6],
    ]) {
      b.quad(
        [u0, y + 0.12, v],
        [u1, y + 0.12, v],
        [u1, y + 1, v - 2.2],
        [u0, y + 1, v - 2.2],
        [0, 0.93, 0.37],
        '#9fd0cb',
        8,
      );
      b.box(u0, u1, v - 2.3, v - 2.2, y, y + 1.05, WHITE, 0, 'unsew');
      for (let u = u0; u <= u1; u += 2.1) b.beam([u, y + 0.16, v], [u, y + 1.05, v - 2.2], 0.07, WHITE);
    }
    sign('Student Union Building', -106, 27.41, -4.18, 4.6, 0.46, 180, '#ffffff', 500);
    sign('SIMON FRASER STUDENT SOCIETY', -106, 27.41, -4.55, 4.3, 0.26, 180, '#ffffff', 500);
    add(b, 'Student Union Building');
  }

  subPlaza((b) => add(b, 'SUB plaza'), R, rail);
  subPlaza((b) => add(b, 'North plaza'), R, rail, -1);

  // edges of mapped building layers that face outdoors, as campus-frame segments
  const edges = (layers, min, fn) => {
    for (const L of layers) {
      const r = [];
      for (let i = 0; i < L.ring.length; i += 2) r.push(toUV(L.ring[i] / 10, L.ring[i + 1] / 10));
      for (let i = 0; i < r.length; i++) {
        const p = r[i],
          q = r[(i + 1) % r.length],
          l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l < min) continue;
        let n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
        const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
          at = (o) => toXZ(m[0] + n[0] * o, m[1] + n[1] * o),
          own = L.ring.map((c) => c / 10);
        if (pip(own, ...at(0.6))) n = [-n[0], -n[1]];
        if (
          layers.some(
            (K) =>
              K.y1 > L.y1 - 0.5 &&
              K !== L &&
              pip(
                K.ring.map((c) => c / 10),
                ...at(0.9),
              ),
          )
        )
          continue;
        fn(p, q, n, l, L);
      }
    }
  };
  const strip = (b, p, q, n, o0, o1, y0, y1, col, k = 0) => {
    const P = (s, o, y) => [s[0] + n[0] * o, y, s[1] + n[1] * o];
    b.quad(P(p, o1, y0), P(q, o1, y0), P(q, o1, y1), P(p, o1, y1), [n[0], 0, n[1]], col, k);
    b.quad(P(p, o0, y1), P(q, o0, y1), P(q, o1, y1), P(p, o1, y1), [0, 1, 0], col, k);
    b.quad(P(p, o0, y0), P(q, o0, y0), P(q, o1, y0), P(p, o1, y0), [0, -1, 0], col, k);
  };

  // ===================== Maggie Benston Centre: planted terraces, long windows with pale light shelves =====================
  {
    const b = new Batch(true),
      L = W.bld
        .filter((q) => q[6] === 'Maggie Benston Centre')
        .map((q) => ({ ring: q[0], y0: q[2], pad: q[3], y1: q[4], lev: q[7] }));
    edges(
      L.filter((q) => q.lev < 5),
      3,
      (p, q, n, l, E) => {
        const top = E.y1,
          terr = E.lev < 4;
        strip(b, p, q, n, -0.1, 0.34, top - 1.15, top + 0.22, '#8f877d');
        if (l > 4) {
          strip(b, p, q, n, 0, 0.3, top - 1.78, top - 1.62, TEAL);
        }
        const south = n[1] > 0.25 || n[0] < -0.6;
        if (!terr || l < 5 || !south) return;
        const k = [p, q].map((s) => [s[0] - n[0] * 0.75, s[1] - n[1] * 0.75]);
        strip(b, ...k, n, -0.45, 0.45, top - 0.1, top + 0.42, '#5c7a3a', 5);
        for (let s = 0.8; s < l; s += 2.3 + R() * 2.4) {
          const t = s / l,
            u = k[0][0] + (k[1][0] - k[0][0]) * t,
            v = k[0][1] + (k[1][1] - k[0][1]) * t;
          b.leaf(u, v, top + 0.1, 0.5 + R() * 0.45, G[(R() * 4) | 0]);
        }
      },
    );
    // the sloping glass rim around the main terrace
    edges(
      L.filter((q) => q.lev === 3),
      5,
      (p, q, n, l, E) => {
        if (!(n[1] > 0.25 || n[0] < -0.3)) return;
        const P = (s, o, y) => [s[0] + n[0] * o, y, s[1] + n[1] * o],
          y = E.y1;
        b.quad(
          P(p, 0.25, y + 0.24),
          P(q, 0.25, y + 0.24),
          P(q, -1.1, y + 1),
          P(p, -1.1, y + 1),
          [n[0] * 0.5, 0.86, n[1] * 0.5],
          TEAL,
          8,
        );
        const m = Math.round(l / 2);
        for (let i = 0; i <= m; i++) {
          const s = [p[0] + ((q[0] - p[0]) * i) / m, p[1] + ((q[1] - p[1]) * i) / m];
          b.beam(P(s, 0.25, y + 0.28), P(s, -1.1, y + 1.04), 0.06, WHITE);
        }
      },
    );
    add(b, 'Maggie Benston Centre');
  }

  // ===================== Saywell Hall and Blusson Hall: concrete bands, long glass, translucent fins, one slatted canopy =====================
  {
    const b = new Batch(true),
      yb = -3.6,
      y0 = -1.54,
      GL = '#8f9a98',
      FIN = ['#d3e6e1', '#c3dcd7', '#dfece8'],
      tops = '#8a7a66';
    const wing = (u0, u1, v0, v1, top, faces, roof = tops) => {
      const n = Math.round((top - y0) / 4.05),
        fh = (top - y0) / n,
        FA = {
          n: ['u', v0, -1, u0, u1],
          s: ['u', v1, 1, u0, u1],
          w: ['v', u0, -1, v0, v1],
          e: ['v', u1, 1, v0, v1],
        };
      b.box(u0, u1, v0, v1, yb, y0, CON, 0, 'nsew');
      b.box(u0, u1, v0, v1, y0, top, GL, 4, 'nsew', [fh, 1.5, 0.96, 0.72]);
      b.box(u0 + 0.3, u1 - 0.3, v0 + 0.3, v1 - 0.3, top, top + 0.1, roof, 5, 'u');
      addBox(u0, u1, v0, v1, yb - 1, top + 0.3);
      for (const f of faces) {
        const [ax, at, out, s0, s1] = FA[f],
          F = face(b, ax, at, out);
        F(s0 - 0.4, s1 + 0.4, -0.3, 0.45, top - 0.95, top + 0.32, CON2);
        for (let k = 1; k < n; k++) F(s0, s1, 0, 0.16, y0 + k * fh - 0.55, y0 + k * fh + 0.3, CON);
        F(s0, s1, 0, 0.1, y0 - 0.2, y0 + 0.55, CON);
        let run = 0,
          on = true;
        for (let s = s0 + 0.5; s < s1 - 0.4; s += 0.75) {
          if (run-- <= 0) {
            on = !on;
            run = on ? (5 + R() * 9) | 0 : (3 + R() * 8) | 0;
          }
          if (!on) continue;
          const h = 0.5 + R() * 0.5,
            yk = y0 + (n - 1) * fh;
          F(
            s - 0.03,
            s + 0.03,
            0.16,
            0.56,
            yk + 0.35,
            yk + 0.35 + (fh - 1.5) * (0.7 + h * 0.4),
            FIN[(R() * 3) | 0],
          );
        }
      }
    };
    wing(121.4, 193, -135.2, -118.6, 6.7, 'nsw');
    wing(123.5, 142.7, -118.6, -83.5, 6.7, 'we', '#9d9890');
    wing(123.5, 192.5, -83.5, -68.1, 6.7, 'nsew'.replace('w', '') + 'w');
    wing(201.8, 275.3, -135.3, -118.5, 10.56, 'nsew');
    wing(236.5, 273, -118.5, -86.2, 10.56, 'we', '#9d9890');
    wing(202.4, 254.2, -86.2, -69.1, 10.56, 'nsw');
    wing(254.2, 274.1, -86.2, -77.3, 10.56, 'e');
    // glazed links between the two
    for (const [v0, v1] of [
      [-133, -125.5],
      [-72.5, -68.3],
    ]) {
      b.box(193, 201.8, v0, v1, yb, 6.3, '#4d6c74', 2, 'ns');
      b.box(192.8, 202, v0 - 0.2, v1 + 0.2, 6.3, 6.6, CON2, 0, 'udns');
      addBox(193, 201.8, v0, v1, yb, 6.6);
    }
    // Saywell's slatted canopy over the long walkway, with slim columns
    {
      const y = 5.75,
        v0 = -68,
        v1 = -64.4;
      for (const [a, c] of [
        [v0, v0 + 0.3],
        [v1 - 0.4, v1],
      ])
        b.box(72, 201, a, c, y - 0.35, y + 0.35, '#e0dfd9', 0, 'udnsew');
      for (let u = 72; u <= 201; u += 0.55)
        b.box(u, u + 0.09, v0 + 0.3, v1 - 0.4, y - 0.05, y + 0.16, '#e9e8e2', 0, 'udew');
      for (let u = 74; u < 201; u += 8.4) {
        if (u > 100 && u < 122) continue;
        const g = height(...toXZ(u, v1 - 0.2));
        b.drum(u, v1 - 0.2, 0.14, 0.14, g - 0.2, y - 0.3, 8, '#d2d3cf');
        b.box(u - 0.1, u + 0.1, v0, v1, y - 0.33, y - 0.06, '#d2d3cf', 0, 'dnsew');
        addBox(u - 0.14, u + 0.14, v1 - 0.34, v1 - 0.06, g, y);
      }
    }
    // Blusson's covered entrance: a concrete frame, timber slats, red wall behind the glass
    {
      const a = 254.2,
        c = 275.6,
        d = -77.3,
        e = -67.8,
        y = 10.2;
      b.box(a, c, e - 0.7, e, y - 0.7, y + 0.36, CON2, 0, 'udnsew');
      b.box(c - 0.7, c, d, e, y - 0.7, y + 0.36, CON2, 0, 'udnsew');
      for (let u = a + 0.3; u < c - 0.7; u += 0.62)
        b.box(u, u + 0.2, d, e - 0.7, y - 0.35, y - 0.05, '#bd8f55', 6, 'udew');
      b.box(a, c - 0.7, d, e - 0.7, y + 0.1, y + 0.14, '#9fc0cc', 8, 'u');
      for (const [u, v] of [
        [256, -68.2],
        [265, -68.2],
        [274.9, -68.2],
        [274.9, -76.5],
      ]) {
        const g = height(...toXZ(u, v));
        b.box(u - 0.25, u + 0.25, v - 0.25, v + 0.25, g - 0.5, y - 0.6, CON2);
        addBox(u - 0.25, u + 0.25, v - 0.25, v + 0.25, g, y);
      }
      const g = gy(264, -76);
      b.box(254.3, 274, d, d + 0.1, g - 0.6, 6.2, '#a83226', 0, 's');
      for (let u = 254.3; u < 274; u += 1.64)
        b.box(u, u + 0.07, d, d + 0.25, g - 0.5, 9.4, '#dfe2e0', 0, 'nsew');
      b.box(254.3, 274, d, d + 0.2, 5.9, 6.4, CON2, 0, 'udns');
      b.box(254.3, 274, d + 0.11, d + 0.13, g + 2.6, 5.7, '#6f2c27', 2, 's');
      sign('BLUSSON HALL', 264.5, e + 0.02, y - 0.15, 7, 0.62, 0, '#4a4742');
    }
    // Blusson atrium under its white slats, open to the courtyard
    {
      const a = 226.5,
        c = 236.5,
        d = -114.5,
        e = -89.5,
        y = 10.1;
      for (let v = d; v <= e; v += 0.85) b.box(a, c, v, v + 0.3, y, y + 0.3, WHITE, 0, 'udnsw');
      for (const v of [d, (d + e) / 2, e]) {
        const g = height(...toXZ(a + 0.3, v));
        b.box(a + 0.1, a + 0.5, v - 0.2, v + 0.2, g - 0.3, y, CON2);
        addBox(a + 0.1, a + 0.5, v - 0.2, v + 0.2, g, y);
      }
      for (const u of [a + 0.1, c - 0.4]) b.box(u, u + 0.35, d, e + 0.3, y - 0.4, y, CON2, 0, 'dew');
    }
    // the older wing across the service road, with its timber panels
    for (const [v0, v1, y0, y1] of [
      [-91.2, -87.6, 2.7, 5.4],
      [-84.2, -79.2, 2.7, 5.4],
      [-84.2, -78.8, -2.9, 1.2],
    ]) {
      b.box(107.5, 108.0, v0, v1, y0, y1, '#b0673a', 6, 'udnse');
      b.box(
        107.5,
        108.04,
        v0 + (v1 - v0) * 0.36,
        v0 + (v1 - v0) * 0.6,
        y0 + 0.05,
        y1 - 0.05,
        '#3c5563',
        2,
        'nse',
      );
    }
    sign('SAYWELL HALL', 150, -67.5, 6.0, 7, 0.62, 0, '#4a4742');
    add(b, 'Saywell Hall and Blusson Hall');
  }

  // ===================== West Mall Centre: red sills, planted bank, white canopy over the north steps =====================
  {
    const b = new Batch(true),
      L = W.lm.filter((q) => q[4] === '#b4afa4').map((q) => ({ ring: q[0], y0: q[2], y1: q[3] })),
      TOP = Math.max(...L.map((q) => q.y1));
    edges(L, 4, (p, q, n, l, E) => {
      for (let y = TOP; y > E.y0 + 0.6; y -= 3.75) {
        const s = y - 3.75 + 0.62;
        if (s < E.y0 || s > E.y1 - 1) continue;
        strip(b, p, q, n, 0, 0.07, s, s + 0.1, '#a2342c');
      }
    });
    for (let i = 0; i < 190; i++) {
      const u = -449 + R() * 112,
        v = -62.6 + R() * 8.4;
      if (u > -399 && u < -381) continue;
      const y = gy(u, v);
      b.leaf(u, v, y - 0.34, 0.55 + R() * 0.4, G[(R() * 4) | 0]);
    }
    for (const [a, c] of [
      [-449, -398],
      [-382, -338],
    ])
      for (let u = a; u < c; u += 2) {
        const y = gy(u + 1, -53.4);
        b.box(u, Math.min(u + 2, c), -54, -52.8, y - 0.5, y + 0.75, '#56733a', 5, 'unsew');
      }
    for (const u of [-394.3, -390, -385.7]) rail(b, [u, -17, -64], [u, -13.9, -55.5], 1, 2, '#e4e7e8');
    add(b, 'West Mall details');
  }

  buildKin(add, rng(47), rail, sign);
  buildTasc(add, rng(71), rail, sign);

  observatory(scene, (b) => add(b, 'Trottier Observatory'), R, world, sign);
  busLoop((b) => add(b, 'SFU Transit Exchange'), R, rail, sign, scene, world);
}

// ===================== Trottier Observatory and its Science Courtyard =====================
function observatory(scene, done, R, world, sign) {
  const b = new Batch(true),
    SM = '#b1aea7',
    u0 = 125.2,
    v0 = 24.6,
    r = 3.25,
    g = gy(118, 20),
    yr = 4.75,
    yd = 4.85;
  // board-formed concrete: a low rectangular room and the drum under the dome
  b.box(114, 122.4, 22.4, 27, g - 1, yr, SM, 0, 'nsew');
  b.box(113.2, 122.4, 22, 27.3, yr - 0.05, yr + 0.3, '#c2bfb8', 0, 'udnsew');
  b.box(113.5, 122, 22.4, 26.9, yr + 0.3, yr + 0.34, '#8d8a84', 3, 'u');
  for (let i = 0; i < 7; i++) b.box(114 + i * 1.2, 114.03 + i * 1.2, 22.385, 22.4, g, yr, '#96938c', 0, 'n');
  b.drum(u0, v0, 2.95, 2.95, g - 1, yd, 40, SM, 0);
  b.drum(u0, v0, r + 0.02, r + 0.02, yd - 0.18, yd + 0.12, 40, '#c9cdce');
  b.box(u0 - 0.5, u0 + 0.5, v0 - 3.02, v0 - 2.8, g, g + 2.15, '#6b7276', 0, 'n');
  b.box(u0 - 0.3, u0 + 0.3, v0 - 3.05, v0 - 2.8, g + 1.1, g + 1.9, '#25313a', 2, 'n');
  b.box(116, 117, 22.3, 22.45, g, g + 2.15, '#6b7276', 0, 'n');
  // the ribbed metal dome, with the raised track of its shutter
  const N = 28,
    M = 9,
    P = (a, e, q = r) => [
      u0 + Math.cos(a) * Math.cos(e) * q,
      yd + 0.1 + Math.sin(e) * q,
      v0 + Math.sin(a) * Math.cos(e) * q,
    ];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = (i / N) * 6.28319,
        c = ((i + 1) / N) * 6.28319,
        e = (j / M) * 1.5708,
        f = ((j + 1) / M) * 1.5708,
        m = (a + c) / 2,
        h = (e + f) / 2;
      b.quad(
        P(a, e),
        P(c, e),
        P(c, f),
        P(a, f),
        [Math.cos(m) * Math.cos(h), Math.sin(h), Math.sin(m) * Math.cos(h)],
        i % 2 ? '#c6cdd2' : '#d4dade',
        0,
      );
      if (j < M - 1) b.beam(P(a, e, r + 0.015), P(a, f, r + 0.015), 0.035, '#a9b1b6');
    }
  for (const s of [-0.62, 0.62])
    for (let j = 0; j < 14; j++) {
      const q = (t) => {
        const e = (t / 14) * 1.95,
          y = Math.sin(e),
          x = Math.cos(e);
        const w = Math.sqrt(Math.max(0, r * r - s * s));
        return [u0 + x * w * -0.82 + s * 0.57, yd + 0.12 + y * w, v0 + x * w * -0.57 - s * 0.82];
      };
      b.beam(q(j), q(j + 1), 0.13, '#8f989d');
    }
  // two grass mounds cut by a pair of star walls, and the long striped plinth running east
  const mound = (v00, v01, hi) => {
    const y = gy(95, 13),
      top = y + 1.75,
      a = 94.2,
      c = 106.8,
      e0 = hi ? v01 : v00,
      e1 = hi ? v00 : v01;
    b.quad(
      [a, top, e0],
      [c, top, e0],
      [c, gy(c, e1) + 0.02, e1],
      [a, gy(a, e1) + 0.02, e1],
      [0, 0.95, e1 > e0 ? 0.3 : -0.3],
      '#6d8c46',
      5,
    );
    for (const u of [a, c])
      b.tri([u, top, e0], [u, gy(u, e1), e1], [u, y - 0.6, e0], [u === a ? -1 : 1, 0, 0], C('#b1aea7'), 0);
    addBox(a, c, Math.min(e0, e1), Math.max(e0, e1), y - 1, top);
  };
  mound(5.6, 10.6, true);
  mound(16.2, 24.4, false);
  for (const [v, o] of [
    [10.75, 1],
    [16.05, -1],
  ]) {
    const y = gy(100, 13);
    b.box(94, 107, v - 0.17, v + 0.17, y - 1.2, y + 2.75, '#bab7b0', 0, 'unsew');
    addBox(94, 107, v - 0.17, v + 0.17, y - 1.2, y + 2.75);
    for (const u of [95.2, 99.4, 103.6]) {
      const z = v + o * 0.19,
        F = o > 0 ? 's' : 'n';
      b.box(u, u + 2.5, Math.min(v, z), Math.max(v, z), y + 0.75, y + 2.35, '#1c222b', 0, F);
      const cx = u + 1.25,
        cy = y + 1.6;
      for (let i = 0; i < 46; i++) {
        const a = R() * 6.28,
          q = Math.sqrt(R()) * 0.62,
          s = 0.012 + R() * 0.018,
          X = cx + Math.cos(a) * q,
          Y = cy + Math.sin(a) * q,
          Z = v + o * 0.2;
        b.quad(
          [X - s, Y - s, Z],
          [X + s, Y - s, Z],
          [X + s, Y + s, Z],
          [X - s, Y + s, Z],
          [0, 0, o],
          '#fdfdf6',
          8,
        );
      }
    }
  }
  {
    let u = 93;
    while (u < 151.5) {
      const w = Math.min(1.5 + R() * 1.3, 151.6 - u),
        y = gy(u + w / 2, 13.6);
      b.box(u + 0.02, u + w - 0.02, 13.05, 14.15, y - 0.4, y + 0.5, '#c2bfb7', 0, 'unsew');
      let s = u + 0.2;
      while (s < u + w - 0.5) {
        const q = 0.07 + R() * 0.3;
        if (R() < 0.55) b.box(s, s + q, 13.035, 14.165, y - 0.3, y + 0.512, '#1d1f22', 0, 'uns');
        s += q + 0.12 + R() * 0.7;
      }
      addBox(u, u + w, 13.05, 14.15, y - 0.4, y + 0.5);
      u += w;
    }
  }
  // dark mesh screens with climbing plants around the dome, grasses in rings
  for (const [a, rr] of [
    [-2.9, 6.4],
    [-2.35, 6.9],
    [-1.8, 6.4],
    [-1.25, 7],
    [-0.7, 6.5],
    [-0.15, 7],
    [0.4, 6.5],
  ]) {
    const q = (t) => [u0 + Math.cos(a + t) * rr, v0 + Math.sin(a + t) * rr],
      A = q(-0.19),
      B = q(0.19),
      y = gy(...A);
    for (const p of [A, B]) b.beam([p[0], y - 0.2, p[1]], [p[0], y + 2.3, p[1]], 0.11, '#1d2123');
    for (let i = 0; i <= 9; i++) {
      const t = i / 9,
        x = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
      b.beam([x[0], y + 0.25, x[1]], [x[0], y + 2.2, x[1]], 0.018, '#2b3033');
      b.beam([A[0], y + 0.25 + t * 1.95, A[1]], [B[0], y + 0.25 + t * 1.95, B[1]], 0.018, '#2b3033');
    }
    for (let i = 0; i < 5; i++) {
      const t = R();
      b.leaf(
        A[0] + (B[0] - A[0]) * t,
        A[1] + (B[1] - A[1]) * t,
        y + 0.2 + R() * 1.9,
        0.2 + R() * 0.2,
        G[(R() * 4) | 0],
      );
    }
    addTrunk(...toXZ(...A), 0.1);
    addTrunk(...toXZ(...B), 0.1);
  }
  for (const rr of [4.3, 5.3, 8.1])
    for (let a = -3.05; a < 0.5; a += 0.95 / rr) {
      const u = u0 + Math.cos(a) * rr,
        v = v0 + Math.sin(a) * rr;
      if (v < 15.2 || u < 116) continue;
      const y = gy(u, v),
        c = ['#b98a4e', '#a5673c', '#8f9a4e', '#c9a868'][(R() * 4) | 0];
      for (let k = 0; k < 5; k++) {
        const t = R() * 6.28,
          l = 0.55 + R() * 0.4;
        b.tri(
          [u - 0.05, y, v],
          [u + 0.05, y, v],
          [u + Math.cos(t) * 0.28, y + l, v + Math.sin(t) * 0.28],
          [0, 0.8, 0.6],
          C(c),
          5,
        );
      }
    }
  // black star-shaped seats and a visitors' telescope
  for (const [u, v] of [
    [140, 20.5],
    [146, 24],
    [110, 19.5],
  ]) {
    const y = gy(u, v);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.2832,
        c = ((i + 1) / 8) * 6.2832,
        q = i % 2 ? [1.5, 0.75] : [0.75, 1.5];
      b.tri(
        [u, y + 0.42, v],
        [u + Math.cos(a) * q[0], y + 0.36, v + Math.sin(a) * q[0]],
        [u + Math.cos(c) * q[1], y + 0.36, v + Math.sin(c) * q[1]],
        [0, 1, 0],
        C('#202326'),
        0,
      );
      b.quad(
        [u + Math.cos(a) * q[0], y + 0.36, v + Math.sin(a) * q[0]],
        [u + Math.cos(c) * q[1], y + 0.36, v + Math.sin(c) * q[1]],
        [u + Math.cos(c) * q[1] * 0.5, y, v + Math.sin(c) * q[1] * 0.5],
        [u + Math.cos(a) * q[0] * 0.5, y, v + Math.sin(a) * q[0] * 0.5],
        [Math.cos((a + c) / 2), -0.2, Math.sin((a + c) / 2)],
        '#2a2d30',
        0,
      );
    }
    addTrunk(...toXZ(u, v), 0.9);
  }
  {
    const u = 136,
      v = 23.4,
      y = gy(u, v);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      b.beam([u + Math.cos(a) * 0.42, y, v + Math.sin(a) * 0.42], [u, y + 1.05, v], 0.04, '#26292b');
    }
    b.beam([u - 0.4, y + 1.0, v + 0.2], [u + 0.5, y + 1.55, v - 0.25], 0.17, '#eceeee');
    b.beam([u + 0.46, y + 1.53, v - 0.23], [u + 0.54, y + 1.58, v - 0.27], 0.2, '#26292b');
    addTrunk(...toXZ(u, v), 0.35);
  }
  done(b);
}

// ===================== SFU Transit Exchange, the upper bus loop =====================
function busLoop(done, R, rail, sign, scene, world) {
  const b = new Batch(true),
    K = '#c9c6bd',
    H = 0.15,
    Yt = (u, v) => gy(u, v) + H;
  W.isl.forEach(([a, c, d, e], i) => {
    const n = Math.round((e - d) / 2.4);
    for (let k = 0; k < n; k++) {
      const v0 = d + ((e - d) * k) / n,
        v1 = d + ((e - d) * (k + 1)) / n,
        ya = [Yt(a, v0), Yt(c, v0), Yt(c, v1), Yt(a, v1)];
      b.quad(
        [a, ya[0], v0],
        [c, ya[1], v0],
        [c, ya[2], v1],
        [a, ya[3], v1],
        [0, 1, 0],
        k % 2 ? '#c6c3ba' : '#cecbc2',
        0,
      );
      for (const [u, y0, y1, s] of [
        [a, ya[0], ya[3], -1],
        [c, ya[1], ya[2], 1],
      ])
        b.quad([u, y0 - 0.5, v0], [u, y1 - 0.5, v1], [u, y1, v1], [u, y0, v0], [s, 0, 0], '#b4b1a9', 0);
      b.quad(
        [c - 0.62, ya[1] + 0.012, v0],
        [c - 0.08, ya[1] + 0.012, v0],
        [c - 0.08, ya[2] + 0.012, v1],
        [c - 0.62, ya[2] + 0.012, v1],
        [0, 1, 0],
        v1 > e - 5.2 && v1 < e - 0.5 ? '#e0b23a' : '#bab7ae',
        0,
      );
    }
    for (const v of [d, e])
      b.quad(
        [a, Yt(a, v) - 0.5, v],
        [c, Yt(c, v) - 0.5, v],
        [c, Yt(c, v), v],
        [a, Yt(a, v), v],
        [0, 0, v === d ? -1 : 1],
        '#b4b1a9',
        0,
      );
    // railing along the back of the island, with a gap at each end
    const u = a + 0.22,
      v0 = d + 1.6,
      v1 = e - 2.4,
      m = 5;
    for (let k = 0; k < m; k++) {
      const p = v0 + ((v1 - v0) * k) / m,
        q = v0 + ((v1 - v0) * (k + 1)) / m - 0.25;
      rail(b, [u, Yt(u, p), p], [u, Yt(u, q), q], 1.05, 1.9);
    }
    addBox(u - 0.05, u + 0.05, v0, v1, Yt(u, v0) - 0.5, Yt(u, (v0 + v1) / 2) + 1.1);
    // tall twin-head lights
    for (const v of i ? [d + 1.1, e - 1.2] : [e - 1.2]) {
      const x = (a + c) / 2,
        y = Yt(x, v);
      b.drum(x, v, 0.3, 0.26, y, y + 0.55, 10, '#b5b2aa');
      b.drum(x, v, 0.1, 0.075, y + 0.5, y + 8.6, 8, STEEL);
      b.box(x - 0.34, x + 0.34, v - 0.24, v + 0.24, y + 8.5, y + 9.1, STEEL, 0, 'udnsew');
      b.box(x - 0.28, x + 0.28, v - 0.18, v + 0.18, y + 8.46, y + 8.5, '#f3ead2', 0, 'd');
      addBox(x - 0.28, x + 0.28, v - 0.28, v + 0.28, y, y + 3);
    }
    // stop pole with its number
    {
      const x = c - 0.75,
        v = e - 3.1,
        y = Yt(x, v);
      b.beam([x, y, v], [x, y + 3.1, v], 0.07, '#c7ccce');
      b.box(x - 0.3, x + 0.3, v - 0.08, v + 0.08, y + 2.45, y + 3.15, '#1f4f8f', 0, 'udnsew');
      b.box(x - 0.3, x + 0.3, v - 0.085, v + 0.085, y + 2.2, y + 2.45, '#eef0f0', 0, 'udnsew');
      addTrunk(...toXZ(x, v), 0.06);
      for (const s of [1, -1])
        sign(String(i + 1), x, v + s * 0.1, y + 2.8, 0.5, 0.5, s > 0 ? 0 : 180, '#ffffff', 800);
    }
    {
      const x = a + 0.75,
        v = e - 4.6,
        y = Yt(x, v);
      b.box(x - 0.3, x + 0.3, v - 0.45, v + 0.45, y, y + 1.05, '#8b8880');
      b.box(x - 0.34, x + 0.34, v - 0.49, v + 0.49, y + 1.05, y + 1.13, '#55585a', 0, 'udnsew');
      addBox(x - 0.3, x + 0.3, v - 0.45, v + 0.45, y, y + 1.1);
    }
  });
  // shelters: dark steel frame, glass on three sides, flat pale roof
  const shelter = (a, c, d, e) => {
    const y = Yt((a + c) / 2, (d + e) / 2),
      t = y + 2.55;
    b.box(a - 0.25, c + 0.35, d - 0.3, e + 0.3, t, t + 0.16, STEEL, 0, 'udnsew');
    b.box(a - 0.1, c + 0.2, d - 0.15, e + 0.15, t + 0.16, t + 0.19, '#dfe5e5', 3, 'u');
    const n = Math.max(2, Math.round((e - d) / 1.7));
    for (let i = 0; i <= n; i++) {
      const v = d + ((e - d) * i) / n;
      b.box(a - 0.04, a + 0.04, v - 0.04, v + 0.04, y, t, STEEL);
      if (i % 2 === 0) b.box(c - 0.04, c + 0.04, v - 0.04, v + 0.04, y, t, STEEL);
    }
    b.box(a - 0.015, a + 0.015, d, e, y + 0.25, t - 0.25, '#86a5b0', 2, 'ew');
    for (const v of [d, e]) b.box(a, c - 0.5, v - 0.015, v + 0.015, y + 0.25, t - 0.25, '#86a5b0', 2, 'ns');
    b.box(a + 0.25, a + 0.68, d + 0.5, e - 0.5, y + 0.42, y + 0.48, '#7c8286', 0, 'udnsew');
    for (const v of [d + 0.8, (d + e) / 2, e - 0.8])
      b.box(a + 0.3, a + 0.6, v - 0.03, v + 0.03, y, y + 0.42, STEEL);
    addBox(a - 0.05, a + 0.05, d, e, y, t);
    for (const v of [d, e]) addBox(a, c - 0.5, v - 0.05, v + 0.05, y, t);
  };
  shelter(272.75, 274.4, -27.6, -19.8);
  shelter(280.65, 282.3, -26, -19.8);
  shelter(288.65, 290.4, -24.6, -19.2);
  shelter(259, 260.9, -31.2, -24.6);
  // fourteen flagpoles along the kerb of the plaza, the trees behind them in low planted beds, lamps with blue banners
  {
    const geos = [],
      pal = [
        '#23508e',
        '#a6192e',
        '#d9772b',
        '#23508e',
        '#f0f0ec',
        '#a6192e',
        '#3f7fb5',
        '#2f7a4f',
        '#e3b23c',
        '#23508e',
        '#a6192e',
        '#f0f0ec',
        '#23508e',
        '#a6192e',
      ];
    [309.6, 307.1, 304.4, 302, 299.4, 296.7, 293.8, 291.1, 288.5, 285.9, 283.2, 280.6, 277.9, 275.1].forEach(
      (u, i) => {
        const v = -1.4,
          y = gy(u, v);
        b.drum(u, v, 0.17, 0.15, y - 0.1, y + 0.14, 10, '#c9cdcf');
        b.drum(u, v, 0.06, 0.035, y + 0.1, y + 8.6, 8, '#d3d7d9');
        b.drum(u, v, 0.07, 0.07, y + 8.6, y + 8.72, 8, '#c9a648');
        addTrunk(...toXZ(u, v), 0.1);
        const n = 8,
          p = [],
          id = [],
          c = C(pal[i]),
          w = C('#f3f3ef'),
          cl = [];
        for (let k = 0; k <= n; k++)
          for (const j of [0, 1]) {
            p.push((k / n) * 1.7, j, 0);
            const q = i % 3 === 1 && k > 2 && k < 6 ? w : c;
            cl.push(q.r, q.g, q.b);
          }
        for (let k = 0; k < n; k++) id.push(k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 2, k * 2 + 3, k * 2 + 1);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
        g.setIndex(id);
        g.computeVertexNormals();
        const m = new THREE.Mesh(
            g,
            busLoop.fm ||
              (busLoop.fm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })),
          ),
          [x, z] = toXZ(u, v);
        m.position.set(x, y + 7.45, z);
        m.rotation.y = -0.45 + (i % 4) * 0.06;
        m.frustumCulled = false;
        scene.add(m);
        geos.push([g, i, m]);
      },
    );
    world.update.push((t) => {
      for (const [g, i] of geos) {
        const q = g.attributes.position;
        for (let k = 0; k <= 8; k++) {
          const s = k / 8;
          for (const j of [0, 1])
            q.setXYZ(
              k * 2 + j,
              s * 1.7,
              j - s * s * (0.35 + 0.12 * Math.sin(t * 0.9 + i)),
              Math.sin(t * 3.3 - s * 5 + i * 1.9) * 0.15 * s,
            );
        }
        q.needsUpdate = true;
      }
    });
    for (const u of [279, 291, 296.5, 302.5, 308, 316]) {
      const v = 7,
        y = gy(u, v);
      b.box(u - 1.7, u + 1.7, v - 0.9, v + 0.9, y - 0.3, y + 0.1, '#4d4030', 5, 'unsew');
      for (let k = 0; k < 16; k++)
        b.leaf(u - 1.5 + R() * 3, v - 0.7 + R() * 1.4, y + 0.08, 0.24 + R() * 0.2, G[(R() * 4) | 0]);
    }
    for (const u of [285, 299.5, 312]) {
      const v = 8.6,
        y = gy(u, v);
      b.drum(u, v, 0.09, 0.07, y, y + 4.6, 8, STEEL);
      b.drum(u, v, 0.12, 0.42, y + 4.6, y + 4.85, 12, STEEL);
      b.box(u + 0.1, u + 0.72, v - 0.015, v + 0.015, y + 2.5, y + 4.4, '#2f78b4', 0, 'nsew');
      for (const h of [2.48, 4.4])
        b.box(u, u + 0.74, v - 0.02, v + 0.02, y + h, y + h + 0.04, STEEL, 0, 'udnsew');
      addTrunk(...toXZ(u, v), 0.12);
    }
  }
  // railing that keeps people off the bus road at the north end
  {
    const P = [
      [262, -44],
      [262.2, -53],
      [266.5, -57.4],
      [283, -68.3],
      [292, -73.2],
    ];
    for (let i = 0; i < P.length - 1; i++) {
      const [p, q] = [P[i], P[i + 1]];
      rail(b, [p[0], gy(...p), p[1]], [q[0], gy(...q), q[1]], 1.05, 2.1);
      const n = 7;
      for (let k = 0; k <= n; k++)
        addTrunk(...toXZ(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n), 0.12);
    }
  }
  done(b);
}
