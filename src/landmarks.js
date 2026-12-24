// The four landmarks and the spine that joins them, in the campus axis frame (u east-ish, v south-ish, metres).
// Plans come from the mapped outlines and step counts; heights and details come from photos.
import * as THREE from 'three';
import {
  W,
  addBox,
  addPoly,
  toXZ,
  toUV,
  insideBuilding,
  HEDGE,
  POND,
  BRIDGE,
  bridgeV,
  ringY,
  height,
  rng,
  pip,
} from './util.js';
import { Batch, C } from './mat.js';
import { MallBatch, mallMaterial } from './mall.js';
import { Planting, buildFountain } from './malllife.js';
import { ARC, inArc, buildConvo } from './convo.js';
import { buildEntrance } from './entrance.js';
import { buildBuildings } from './buildings.js';

const stairsV = (b, u0, u1, v0, v1, y0, y1, n, col) => {
  for (let i = 0; i < n; i++)
    b.box(
      u0,
      u1,
      v0 + ((v1 - v0) * i) / n,
      v0 + ((v1 - v0) * (i + 1)) / n,
      Math.min(y0, y1) - 1,
      y0 + ((y1 - y0) * (i + 1)) / n,
      col,
      0,
      'unsew',
    );
};
const CON = '#b0aca4',
  CON2 = '#bdb9b1',
  DK = '#8e8a83',
  PAVE = '#a5a6aa',
  LAWN = '#7b9455',
  GLASS = '#232d33',
  TIM = '#9a6a4d',
  STEEL = '#d5d9da';

export function buildLandmarks(scene, world) {
  const group = [],
    add = (b, name) => {
      const m = b.mesh(world.mat);
      m.name = name;
      scene.add(m);
      group.push([name, b.tris | 0]);
      return m;
    };

  // ===================== Academic Quadrangle =====================
  {
    const b = new Batch(true),
      O = 66.4,
      I = 53.1,
      Y1 = 5.3,
      Y2 = 9.1,
      Y3 = 13.1;
    // podium and floor of the open concourse
    const ring = (o, i, y0, y1, col, k, faces = 'unsew', f) => {
      b.box(-o, o, -o, -i, y0, y1, col, k, faces, f);
      b.box(-o, o, i, o, y0, y1, col, k, faces, f);
      b.box(-o, -i, -i, i, y0, y1, col, k, faces, f);
      b.box(i, o, -i, i, y0, y1, col, k, faces, f);
    };
    const FL = (u0, u1, v0, v1, y) =>
        b.quad([u0, y, v0], [u1, y, v0], [u1, y, v1], [u0, y, v1], [0, 1, 0], PAVE, 1),
      H = 1.3;
    for (const s of [-1, 1]) {
      const q = (a, c) => (s < 0 ? [-c, -a] : [a, c]);
      FL(-O - 0.1, O + 0.1, ...q(50, O + 0.1), H);
      b.box(-O - 0.1, O + 0.1, ...q(49.9, O + 0.1), -9, H - 0.02, CON, 0, s < 0 ? 'nwe' : 'swe');
      for (let i = 0; i < 6; i++) {
        const a = 46 + (i * 4) / 6;
        b.box(-O - 0.1, 49, ...q(a, a + 4 / 6), -0.6, (H * (i + 1)) / 6, CON2, 0, s < 0 ? 'us' : 'un');
        b.box(
          -O - 0.1,
          49,
          ...q(a - 0.012, a + 0.06),
          (H * (i + 1)) / 6 - 0.035,
          (H * (i + 1)) / 6 + 0.004,
          '#efebe1',
          0,
          s < 0 ? 'us' : 'un',
        );
      }
    }
    FL(49, O + 0.1, -50, 50, H);
    b.box(49.4, O + 0.1, -50, 50, -9, H - 0.02, CON, 0, 'e');
    FL(-O - 0.1, -I, -46, 46, 0);
    b.box(-O - 0.1, -I, -O, O, -9, -0.02, CON, 0, 'w');
    ring(O - 0.1, I + 0.1, Y1 - 0.35, Y1, CON2, 0, 'udnsew'); // soffit slab
    ring(O - 1.5, I + 1.5, Y1, Y2, GLASS, 4, 'nsew', [3.8, 1.5, 0.96, 0.95]); // recessed lower floor glazing
    ring(O - 0.9, I + 0.9, Y1 + 0.0, Y1 + 1.15, CON, 0);
    ring(O - 0.9, I + 0.9, Y2 - 0.55, Y2, CON, 0, 'udnsew');
    ring(O - 0.7, I + 0.7, Y2, Y3 - 0.9, GLASS, 4, 'nsew', [3.1, 1.5, 0.96, 0.95]);
    ring(O, I, Y2, Y2 + 1.25, CON2, 0, 'udnsew');
    ring(O + 0.15, I - 0.15, Y3 - 0.95, Y3, CON2, 0, 'dnsew');
    ring(O + 0.15, I - 0.15, Y3 - 0.05, Y3, '#8b8783', 3, 'u');
    // ceiling coffers read as beams from below
    for (let t = -60; t <= 60; t += 4.8) {
      b.box(t - 0.18, t + 0.18, -O + 0.6, -I - 0.6, Y1 - 0.75, Y1 - 0.3, CON, 0, 'dew');
      b.box(t - 0.18, t + 0.18, I + 0.6, O - 0.6, Y1 - 0.75, Y1 - 0.3, CON, 0, 'dew');
      if (Math.abs(t) < I) {
        b.box(-O + 0.6, -I - 0.6, t - 0.18, t + 0.18, Y1 - 0.75, Y1 - 0.3, CON, 0, 'dns');
        b.box(I + 0.6, O - 0.6, t - 0.18, t + 0.18, Y1 - 0.75, Y1 - 0.3, CON, 0, 'dns');
      }
    }
    // precast fins, both floors, both faces
    const fin = (horizontal, at, out, n) => {
      for (let t = -n; t <= n + 0.01; t += 1.5)
        for (const [y0, y1, dep, inset] of [
          [Y1 + 0.1, Y2 - 0.1, 0.55, 0.9],
          [Y2 + 0.05, Y3 - 0.5, 0.75, 0],
        ]) {
          const a = at - out * inset,
            lo = Math.min(a - out * 0.75, a + out * (dep - 0.55)),
            hi = Math.max(a - out * 0.75, a + out * (dep - 0.55));
          horizontal
            ? b.box(t - 0.13, t + 0.13, lo, hi, y0, y1, '#d8d6d0', 0, out > 0 ? 'sew' : 'new')
            : b.box(lo, hi, t - 0.13, t + 0.13, y0, y1, '#d8d6d0', 0, out > 0 ? 'ens' : 'wns');
        }
    };
    fin(true, -O, -1, 66);
    fin(true, O, 1, 66);
    fin(false, -O, -1, 66);
    fin(false, O, 1, 66);
    fin(true, -I, 1, 51);
    fin(true, I, -1, 51);
    fin(false, -I, 1, 51);
    fin(false, I, -1, 51);
    // the big piers
    const pier = (u, v, a, c) => {
      b.box(u - a, u + a, v - c, v + c, 0, Y1 - 0.3, CON, 0, 'nsew');
      addBox(u - a, u + a, v - c, v + c, 0, Y1);
    };
    for (let t = -57.6; t <= 57.7; t += 9.6) {
      for (const s of [-1, 1]) {
        pier(t, s * (O - 1.5), 0.5, 0.85);
        if (Math.abs(t) < 50) pier(t, s * (I + 1.5), 0.5, 0.85);
        pier(s * (O - 1.5), t, 0.85, 0.5);
        if (Math.abs(t) < 50) pier(s * (I + 1.5), t, 0.85, 0.5);
      }
    }
    // corner stair cores, and the glazed hall on the north side
    for (const s of [-1, 1])
      for (const r of [-1, 1]) {
        b.box(s * 59.8 - 3.2, s * 59.8 + 3.2, r * 59.8 - 3.2, r * 59.8 + 3.2, 0, Y1 - 0.3, DK, 0, 'nsew');
        addBox(s * 59.8 - 3.2, s * 59.8 + 3.2, r * 59.8 - 3.2, r * 59.8 + 3.2, 0, Y1);
      }
    for (const [a, c] of [
      [-46, -14],
      [14, 46],
    ]) {
      b.box(a, c, -62, -57.4, 0, Y1 - 0.3, '#3d464a', 4, 'nsew', [5, 2.4, 0.94, 0.86]);
      addBox(a, c, -62, -57.4, 0, Y1);
    }
    // slabs the camera and raccoons must respect
    addBox(-O, O, -O, -I, Y1 - 0.35, Y3);
    addBox(-O, O, I, O, Y1 - 0.35, Y3);
    addBox(-O, -I, -I, I, Y1 - 0.35, Y3);
    addBox(I, O, -I, I, Y1 - 0.35, Y3);
    add(b, 'Academic Quadrangle');

    // gardens: the ground, paths and mound come from the scan; here are the pond rim, footbridge, boulder, statue and benches
    const g = new Batch(true),
      [p0, p1, q0, q1] = POND,
      BU = [p0 - 0.8, -38.5, -31, p1 - 0.0, p1 + 0.8];
    for (const [a, c, d, e] of [
      [p0 - 1, p0, q0 - 1, q1 + 1],
      [p1, p1 + 1, q0 - 1, q1 + 1],
      [p0, p1, q0 - 1, q0],
      [p0, p1, q1, q1 + 1],
    ])
      g.box(a, c, d, e, -1.8, -0.42, '#a6a29a', 0);
    // the footbridge: staggered white slabs floating just over the water
    {
      const J = rng(12);
      let u = p0 - 0.6,
        k = 0;
      while (u < p1 + 0.5) {
        const w = 0.95 + J() * 0.35,
          c = Math.min(u + w, p1 + 0.7),
          [n0, s0] = bridgeV((u + c) / 2),
          a = (k % 2 ? 0.28 : -0.22) + (J() - 0.5) * 0.3,
          d = (k % 2 ? 0.22 : -0.28) + (J() - 0.5) * 0.3;
        g.box(u + 0.025, c - 0.025, n0 + a, s0 + d, -0.56, -0.335, '#eae8e2', 0, 'udnsew');
        u = c;
        k++;
      }
      for (const [a, c] of [
        [-37, -35.6],
        [-31.5, -30],
        [-25.5, -24],
      ]) {
        const [n0, s0] = bridgeV((a + c) / 2);
        g.box(a, c, n0 + 1, s0 - 1, -1.4, -0.55, '#6f6c66', 0, 'nsew');
      }
    }
    {
      const dm = (l) => l.flatMap(([u, v]) => toXZ(u, v).map((q) => q * 10)),
        n = [p0, -38.5, -31, p1],
        e = 0.05;
      addPoly(dm([[p0, q0], [p1, q0], ...[...n].reverse().map((u) => [u, bridgeV(u)[0] - e])]), -2, 0.6, '');
      addPoly(dm([...n.map((u) => [u, bridgeV(u)[1] + e]), [p1, q1], [p0, q1]]), -2, 0.6, '');
    }
    // the pale jade boulder in the north half of the pond
    g.drum(-26.6, -18.6, 1.15, 1.25, -1.4, -0.45, 9, '#b9c2b2');
    g.drum(-26.6, -18.6, 1.25, 0.75, -0.45, 0.15, 9, '#cfd6c8');
    g.drum(-26.5, -18.7, 0.75, 0.1, 0.15, 0.38, 9, '#dfe3d8');
    // main path: staggered slabs of exposed aggregate
    {
      const J = rng(44),
        run = (P) => {
          const at = (u) => {
            let i = 1;
            while (i < P.length - 1 && u > P[i][0]) i++;
            const a = P[i - 1],
              c = P[i];
            return a[1] + ((c[1] - a[1]) * (u - a[0])) / (c[0] - a[0]);
          };
          let u = P[0][0],
            k = 0;
          while (u < P[P.length - 1][0] - 0.3) {
            const w = 0.95 + J() * 0.5,
              c = Math.min(u + w, P[P.length - 1][0]),
              m = at((u + c) / 2),
              s = (k % 2 ? 0.25 : -0.2) + (J() - 0.5) * 0.35,
              v0 = m - 1.85 + s,
              v1 = m + 1.85 + s,
              h = (a, e) => height(...toXZ(a, e)) + 0.035,
              col = ['#a79e98', '#a0988f', '#aea59f'][(J() * 3) | 0];
            g.quad(
              [u + 0.03, h(u, v0), v0],
              [c - 0.03, h(c, v0), v0],
              [c - 0.03, h(c, v1), v1],
              [u + 0.03, h(u, v1), v1],
              [0, 1, 0],
              col,
            );
            u = c;
            k++;
          }
        };
      run([
        [-53, 2.5],
        [-47, 3.5],
        [-40.4, 7.2],
      ]);
      run([
        [-20.8, 2.6],
        [-15, -0.5],
        [-10, -2.6],
        [0, -3.1],
        [12, -3.1],
        [20, -2.4],
        [27, -1.3],
        [35, -0.3],
        [46, 0.3],
        [49, 0.5],
      ]);
      // stepping stones beside the tall hedge
      const st = (u, v) => {
        const a = 0.42,
          h =
            Math.max(
              ...[
                [-a, -a],
                [a, -a],
                [a, a],
                [-a, a],
              ].map(([p, q]) => height(...toXZ(u + p, v + q))),
            ) + 0.04;
        g.box(u - a, u + a, v - a * 0.8, v + a * 0.8, h - 0.3, h, '#a79e98');
      };
      for (let i = 0; i < 8; i++) st(17.6 + (i % 2) * 0.95, -5.6 - i * 0.95);
      for (let i = 0; i < 13; i++) st(19.6 + i * 0.95, -13.5 - (i % 2) * 0.85);
    }
    // the split stone: two halves of an upright egg on a round base
    {
      const u0 = -4,
        v0 = -10.2,
        Y = height(...toXZ(u0, v0));
      g.drum(u0, v0, 1.35, 1.35, Y - 0.3, Y + 0.12, 24, '#8f8a83');
      for (const s of [-1, 1]) {
        const cu = u0 + s * 0.5,
          P = (t, p) => {
            const r = Math.sin(p),
              w = 0.62 * r;
            return [
              cu + s * Math.max(0, Math.sin(t)) * w * 0.7,
              Y + 1.17 - Math.cos(p) * 1.05,
              v0 + Math.cos(t) * w,
            ];
          };
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 8; j++) {
            const a = (i / 8) * Math.PI,
              c = ((i + 1) / 8) * Math.PI,
              d = (j / 8) * Math.PI,
              e = ((j + 1) / 8) * Math.PI,
              m = (a + c) / 2,
              q = (d + e) / 2;
            g.quad(
              P(a, d),
              P(c, d),
              P(c, e),
              P(a, e),
              [s * Math.sin(m) * Math.sin(q), -Math.cos(q), Math.cos(m) * Math.sin(q)],
              '#6f6a64',
            );
          }
        for (let j = 0; j < 8; j++) {
          const d = (j / 8) * Math.PI,
            e = ((j + 1) / 8) * Math.PI;
          g.quad(P(0, d), P(Math.PI, d), P(Math.PI, e), P(0, e), [-s, 0, 0], '#d9d4c8');
        }
      }
      addBox(u0 - 1, u0 + 1, v0 - 0.65, v0 + 0.65, Y, Y + 2.2);
    }
    // lookout pad on top of the mound, with a bench on each side
    {
      const c = [16.1, 24.2],
        h = (p, q) => height(...toXZ(p, q)),
        Y = Math.max(h(13.4, 21.6), h(18.8, 21.6), h(13.4, 26.8), h(18.8, 26.8), h(...c)) + 0.04;
      g.box(13.2, 19, 21.4, 27, Y - 1.2, Y, '#b5b1a9', 1, 'u');
      g.box(13.2, 19, 21.4, 27, Y - 1.2, Y, CON, 0, 'nsew');
      for (const [a, d, e, f, col] of [
        [14.6, 17.6, 21.8, 22.3, '#4b5560'],
        [17, 18.7, 26.1, 26.6, '#4b5560'],
        [13.6, 14.1, 22.8, 25.6, '#dcd9d2'],
        [18.1, 18.6, 23.4, 25.8, '#dcd9d2'],
      ]) {
        g.box(a, d, e, f, Y + 0.34, Y + 0.44, col, 0, 'udnsew');
        g.box(a + 0.1, d - 0.1, e + 0.1, f - 0.1, Y, Y + 0.34, CON);
        addBox(a, d, e, f, Y - 0.3, Y + 0.45);
      }
    }
    // gravel room inside the square hedge: a scatter of white stone stools
    for (const [u, v] of [
      [25, -24],
      [30, -27],
      [33.5, -25.4],
      [35.2, -30.4],
      [36.6, -36],
      [29.4, -34],
      [25.6, -34.8],
      [33, -33],
    ]) {
      const Y = height(...toXZ(u, v));
      g.box(u - 0.24, u + 0.24, v - 0.24, v + 0.24, Y - 0.1, Y + 0.42, '#e6e3db');
      addBox(u - 0.24, u + 0.24, v - 0.24, v + 0.24, Y, Y + 0.42);
    }
    // clipped but leafy: soften every garden hedge with foliage
    {
      const J = rng(77),
        GH = ['#5f7f3d', '#557536', '#6b8b45', '#4d6a31'],
        edge = (ring, h) => {
          const top = Math.max(...ring.map(([u, v]) => height(...toXZ(u, v)))) + h;
          for (let i = 0; i < ring.length; i++) {
            const [a, d] = ring[i],
              [c, e] = ring[(i + 1) % ring.length],
              L = Math.hypot(c - a, e - d),
              n = Math.round(L / 0.62);
            for (let k = 0; k < n; k++) {
              const t = (k + J()) / n,
                u = a + (c - a) * t,
                v = d + (e - d) * t,
                Y = height(...toXZ(u, v));
              for (let y = 0.1; y < top - Y + 0.05; y += 0.62)
                g.leaf(
                  u + (J() - 0.5) * 0.12,
                  v + (J() - 0.5) * 0.12,
                  Y + y + J() * 0.3 - 0.3,
                  0.46 + J() * 0.12,
                  GH[(J() * 4) | 0],
                );
            }
          }
        };
      for (const [r, h] of W.hedges) {
        const q = [];
        for (let i = 0; i < r.length; i += 2) q.push(toUV(r[i] / 10, r[i + 1] / 10));
        const cu = q.reduce((s, p) => s + p[0], 0) / q.length,
          cv = q.reduce((s, p) => s + p[1], 0) / q.length;
        if (Math.abs(cu) < 50 && Math.abs(cv) < 50 && !(cu > -23 && cu < -12 && cv > 5)) edge(q, h);
      }
    }

    // the Terry Fox bronze stands here: src/fox.js
    // five long white benches and the flower bed, placed from the aerial photo
    for (const [u, v, along] of [
      [-28.5, -40.4, 1],
      [-28.2, 40, 1],
      [-17.5, -29.9, 0],
      [-42.5, -12.4, 0],
      [-42.5, 29.2, 0],
    ]) {
      const a = along ? 4.5 : 0.3,
        c = along ? 0.3 : 4.5,
        Y = height(...toXZ(u, v));
      g.box(u - a, u + a, v - c, v + c, Y + 0.36, Y + 0.48, '#eceae4', 0, 'udnsew');
      for (const t of [-0.8, 0, 0.8]) {
        const x = along ? u + a * t : u,
          z = along ? v : v + c * t,
          p = along ? 0.12 : 0.2,
          q = along ? 0.2 : 0.12;
        g.box(x - p, x + p, z - q, z + q, Y - 0.4, Y + 0.36, CON);
      }
      addBox(u - a, u + a, v - c, v + c, Y, Y + 0.5);
    }
    {
      const F = rng(31),
        bed = [-21, 36, -21, 9, -15, 5, -14, 43],
        G = ['#6f8a4a', '#5d7a3e', '#86995a'];
      for (let k = 0; k < 1500; k++) {
        const u = -21 + F() * 7,
          v = 5 + F() * 38;
        if (!pip(bed, u, v)) continue;
        const Y = height(...toXZ(u, v));
        if (k % 6 === 0) g.leaf(u, v, Y - 0.08, 0.34 + F() * 0.26, G[(F() * 3) | 0]);
        else {
          const r = 0.07 + F() * 0.06,
            y = Y + 0.34 + F() * 0.22,
            n = [0, 1, 0];
          g.quad(
            [u - r, y, v],
            [u, y + 0.02, v - r],
            [u + r, y, v],
            [u, y + 0.02, v + r],
            n,
            F() < 0.8 ? '#f5f2ea' : '#e9d9a0',
          );
        }
      }
    }
    {
      const J = rng(91),
        [a, c, d, e, f, h, k, m] = HEDGE,
        GH = ['#5f7f3d', '#557536', '#6b8b45'],
        Y = height(...toXZ(30, -14));
      for (const [u0, u1, v0, v1] of [
        [a, c, d, d],
        [a, c, e, e],
        [a, a, d, e],
        [c, c, d, e],
      ]) {
        const L = Math.hypot(u1 - u0, v1 - v0),
          n = Math.round(L / 0.8);
        for (let i = 0; i <= n; i++) {
          const pu = u0 + ((u1 - u0) * i) / n,
            pv = v0 + ((v1 - v0) * i) / n,
            mu = (a + c) / 2,
            mv = (d + e) / 2,
            k = u0 === u1 ? [Math.sign(mu - pu), 0] : [0, Math.sign(mv - pv)],
            side = u0 === u1 ? [0, 0.6] : [0.6, 0];
          if (
            i &&
            i < n &&
            [-1, 0, 1].some((q) => !insideBuilding(...toXZ(pu + k[0] + side[0] * q, pv + k[1] + side[1] * q)))
          )
            continue;
          for (let y = 0.1; y < 4.5; y += 0.72)
            g.leaf(
              u0 + ((u1 - u0) * i) / n + (J() - 0.5) * 0.2,
              v0 + ((v1 - v0) * i) / n + (J() - 0.5) * 0.2,
              Y + y - 0.3 + J() * 0.3,
              0.55 + J() * 0.14,
              GH[(J() * 3) | 0],
            );
        }
      }
    }
    add(g, 'AQ Gardens');
    const w = new THREE.Mesh(
        new THREE.PlaneGeometry(p1 - p0, q1 - q0).rotateX(-Math.PI / 2),
        new THREE.ShaderMaterial({
          fog: true,
          uniforms: world.waterMat.uniforms,
          vertexShader: world.waterMat.vertexShader,
          fragmentShader: world.waterMat.fragmentShader.replace(
            '#include <fog_fragment>',
            'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.04,.17,.26), .34);\n#include <fog_fragment>',
          ),
        }),
      ),
      [x, z] = toXZ((p0 + p1) / 2, (q0 + q1) / 2);
    w.position.set(x, -0.78, z);
    w.rotation.y = (-13.3 * Math.PI) / 180;
    scene.add(w);
  }

  // ===================== The spine: AQ stairs, Convocation Mall, transportation centre, West Mall deck =====================
  // Two real levels: sunken plazas at -6.8 m, and walkways at -3.5 m along both sides that carry on over the bus level.
  {
    const b = new MallBatch(),
      life = new Planting(b),
      N = -19,
      S = 17.3,
      A = -12.3,
      B = 12.7,
      Yd = -3.5,
      Ym = -6.8,
      Yp = -6.75,
      Yt = -15,
      R = rng(5),
      n3 = [0, 1, 0];
    const stairs = (u0, u1, v0, v1, y0, y1, n) => {
      for (let i = 0; i < n; i++) {
        const a = u0 + ((u1 - u0) * i) / n,
          c = u0 + ((u1 - u0) * (i + 1)) / n,
          y = y0 + ((y1 - y0) * (i + (y1 > y0 ? 1 : 0))) / n;
        b.box(a, c, v0, v1, Math.min(y0, y1) - 0.8, y, CON2, 0, 'uewns');
        const l = y1 > y0 ? a : c,
          s = y1 > y0 ? 1 : -1;
        b.box(
          Math.min(l - 0.012 * s, l + 0.06 * s),
          Math.max(l - 0.012 * s, l + 0.06 * s),
          v0,
          v1,
          y - 0.035,
          y + 0.004,
          '#c4bfb4',
          0,
          'uew',
        );
      }
    };
    const floor = (u0, u1, v0, v1, y, k = 1, col = PAVE) => b.box(u0, u1, v0, v1, y - 3, y, col, k, 'u');
    const wall = (u0, u1, v0, v1, y0, y1, col = CON) => {
      b.box(u0, u1, v0, v1, y0, y1, col, 0);
      addBox(u0, u1, v0, v1, y0, y1);
    };
    const top = (u0, u1, v0, v1, ya, yb, col = PAVE, k = 1) =>
      b.quad([u0, ya, v0], [u1, yb, v0], [u1, yb, v1], [u0, ya, v1], n3, col, k);
    const para = (u0, u1, v0, v1, ya, yb, h = 1, dn = 3.4) => {
      const n = Math.max(1, Math.round((u1 - u0) / 6));
      for (let i = 0; i < n; i++) {
        const a = u0 + ((u1 - u0) * i) / n,
          c = u0 + ((u1 - u0) * (i + 1)) / n,
          y = ya + ((yb - ya) * (i + 0.5)) / n;
        b.box(a, c, v0, v1, y - 0.7, y + h, CON2, 0, 'unsew');
        addBox(a, c, v0, v1, y - dn, y + h);
      }
    };
    // AQ stairs
    // The main staircase, from the LiDAR profile and the 2025 aerial: four flights with three landings, open across the middle, planters at the corners.
    const P0 = -13.2,
      P1 = 11.4;
    stairs(-76.2, -71, P0, P1, Yd, -1.32, 13);
    floor(-71, -68.9, P0, P1, -1.32);
    stairs(-68.9, -66.4, P0, P1, -1.32, 0, 8);
    floor(-83, -76.2, N, S, Yd);
    floor(-76.2, -74.2, N, P0, Yd);
    floor(-76.2, -74.2, P1, S, Yd);
    stairs(-88.5, -83, A, B, -5.7, Yd, 14);
    floor(-91, -88.5, A, B, -5.7);
    stairs(-95, -91, A, B, Yp, -5.7, 7);
    for (const [a, c, s] of [
      [N, P0, -1],
      [P1, S, 1],
    ]) {
      floor(-74.2, -66.4, a, c, 0);
      wall(-74.2, -73.85, a, c, Yd - 0.6, 1, CON2);
      const e = s < 0 ? P0 - 0.35 : P1;
      wall(-73.85, -67.4, e, e + 0.35, -4.4, 1, CON2);
      wall(-76.2, -74.2, s < 0 ? N - 0.6 : S, s < 0 ? N : S + 0.6, -9, -2.5);
    }
    // concrete planters with shrubs: two on the lower flight, two beside the upper landing
    for (const [u0, u1, v0, v1, y0, y1, h] of [
      [-88.5, -83.5, A, -8.9, -6.4, -3.1, 0.85],
      [-88.5, -83.5, 7.9, B, -6.4, -3.1, 0.85],
      [-72.4, -70, -13.2, -9.4, -4, -0.75, 0.7],
      [-72.4, -70, 7.4, 11.4, -4, -0.75, 0.7],
    ]) {
      wall(u0, u1, v0, v1, y0, y1, CON2);
      b.box(u0 + 0.22, u1 - 0.22, v0 + 0.22, v1 - 0.22, y1, y1 + 0.02, '#4d4033', 0, 'u');
      life.bed(u0 + 0.15, u1 - 0.15, v0 + 0.15, v1 - 0.15, y1, false);
    }
    // sunken plaza, the two low stages at either end of the Mall, and the fountain plaza
    const mix = (a, c, t) =>
        '#' +
        [1, 3, 5]
          .map((i) =>
            Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(c.slice(i, i + 2), 16) * t)
              .toString(16)
              .padStart(2, '0'),
          )
          .join(''),
      RED = '#a9816f',
      GREY = '#a7a39e',
      tone = (u) => mix(GREY, RED, Math.min(1, Math.max(0, (u + 196) / 48))); // brick red by the AQ end, fading to grey by the fountain
    const mall = (u0, u1, v0, v1, y) => {
      for (let u = u0; u < u1 - 0.01; u += 4) floor(u, Math.min(u + 4, u1), v0, v1, y, 1, tone(u + 2));
    };
    floor(-121, -95, A, B, Yp, 1, '#b4b3b1');
    stairs(-124, -121, A, B, -5.9, Yp, 5);
    mall(-141, -124, A, B, -5.9);
    stairs(-144, -141, A, B, Ym, -5.9, 5);
    mall(-212, -144, A, B, Ym);
    mall(-203, -150, N, A, Ym);
    stairs(-214, -212, A, B, -6.15, Ym, 4);
    floor(-219, -214, A, B, -6.15, 1, GREY);
    stairs(-221.5, -219, A, B, -6.7, -6.15, 4);
    floor(-245.5, -221.5, A, B, Yp, 1, '#a6a8ab');

    // walkways on both sides
    const GAPS = [
        [-212, -210],
        [-141, -139],
      ],
      segs = [
        [-1, -245.5, -203, Yd, Yd],
        [-1, -150, -105.3, Yd, Yd],
        [-1, -105.3, -83, Yd, Yd, 0.72],
        [1, -245.5, -122.5, Yd, Yd],
        [1, -122.5, -83, Yd, Yd, 0.72],
        [-1, -326.3, -312, -3.4, -3.2],
        [1, -326.3, -312, -3.4, -3.2],
      ];
    for (const [s, u0, u1, ya, yb, open] of segs) {
      const [v0, v1] = s < 0 ? [N, A] : [B, S],
        inn = s < 0 ? A : B,
        lo = Math.min(ya, yb);
      top(u0, u1, v0, v1, ya, yb);
      if (!open) {
        b.box(u0, u1, v0, v1, -17, lo, CON, 0, 'ew');
        const cut = [
          u0,
          ...ARC.filter((q) => q[0] === s && q[4] === 'view' && q[1] >= u0 - 0.1 && q[2] <= u1 + 0.1).flatMap(
            (q) => [q[1], q[2]],
          ),
          u1,
        ];
        for (let i = 1; i < cut.length; i++)
          if (cut[i] - cut[i - 1] > 0.05)
            b.box(
              cut[i - 1],
              cut[i],
              v0,
              v1,
              -17,
              i % 2 ? lo : -5.85,
              CON,
              4,
              s < 0 ? 'n' : 's',
              [4.2, 3.6, 0.62, 0.5],
            );
      }
      let a0 = u0;
      for (const [g0, g1] of [...GAPS, [1e9, 1e9]]) {
        if (g0 < a0) continue;
        const e = Math.min(g0, u1);
        if (e > a0) {
          const br = [
            a0,
            ...ARC.filter((q) => q[0] === s)
              .flatMap((q) => [q[1], q[2]])
              .filter((q) => q > a0 + 0.05 && q < e - 0.05),
            e,
          ];
          for (let i = 1; i < br.length; i++)
            para(
              br[i - 1],
              br[i],
              s < 0 ? A - 0.35 : B,
              s < 0 ? A : B + 0.35,
              ya,
              yb,
              1,
              open || (inArc(s, (br[i - 1] + br[i]) / 2) ? 0.72 : 3.4),
            );
          b.box(
            a0,
            e,
            s < 0 ? A - 0.4 : B - 0.05,
            s < 0 ? A + 0.05 : B + 0.4,
            Math.max(ya, yb) + 1,
            Math.max(ya, yb) + 1.05,
            '#8f9597',
            10,
            'unsew',
          );
        }
        a0 = g1;
        if (a0 >= u1) break;
      }
      if (s > 0) para(u0, u1, S - 0.35, S, ya, yb, 1, open || 3.4);
      else
        for (const [a, c] of [
          [-326.3, -312],
          [-245.5, -229],
          [-120, -105.3],
          [-105.3, -83],
        ])
          if (a >= u0 && c <= u1) para(a, c, N, N + 0.35, ya, yb, 1, open || 3.4);
      if (s < 0) {
        if (u1 === -203) wall(-203.35, -203, N, A, Yd - 0.8, Yd + 1, CON2);
        if (u0 === -150) wall(-150, -149.65, N, A, Yd - 0.8, Yd + 1, CON2);
      }
      const face = s < 0 ? 's' : 'n',
        e0 = s < 0 ? inn : inn - 0.02,
        e1 = s < 0 ? inn + 0.02 : inn;
      for (const [p, q, y] of [
        [-326, -312, Yp],
        [-245.5, -221.5, Yp],
        [-219, -144, Ym],
        [-141, -124, -5.9],
        [-121, -95, Yp],
      ]) {
        const a = Math.max(p, u0),
          c = Math.min(q, u1);
        if (c - a < 1 || open || inArc(s, (a + c) / 2)) continue;
        b.box(a, c, e0, e1, y, lo - 0.35, '#39444b', 4, face, [lo - 0.35 - y, 2.25, 0.94, 0.86]);
        for (let u = a + 1; u < c; u += 4.5)
          b.box(
            u - 0.32,
            u + 0.32,
            s < 0 ? inn : inn - 0.6,
            s < 0 ? inn + 0.6 : inn,
            y,
            lo - 0.2,
            CON2,
            0,
            'nsew',
          );
      }
      b.box(
        u0,
        u1,
        s < 0 ? inn - 0.1 : inn - 0.28,
        s < 0 ? inn + 0.28 : inn + 0.1,
        lo - 0.82,
        lo - 0.58,
        CON2,
        0,
        'udnsew',
      );
    }
    wall(-326.6, -326.3, 14.1, S, -4.4, -2.4, CON2); // closes the end of the south walkway where the West Mall deck is narrower
    // the sloping stairs from the walkways down to the Mall, at both ends and on both sides
    for (const s of [-1, 1])
      for (const [p, q, y] of [
        [-139, -133, -5.9],
        [-212, -218.5, -6.15],
      ]) {
        const [v0, v1] = s < 0 ? [A, A + 1.9] : [B - 1.9, B],
          g = p > q ? -1 : 1,
          o = s < 0 ? [v1, v1 + 0.28] : [v0 - 0.28, v0],
          a = Math.min(p - g * 2, p),
          c = Math.max(p - g * 2, p);
        floor(a, c, v0, v1, Yd, 0, CON2);
        b.box(a, c, v0, v1, Yd - 3.4, Yd, CON2, 0, 'nsew');
        addBox(a, c, v0, v1, -8, Yd - 0.05);
        const n = 17;
        for (let i = 0; i < n; i++) {
          const u0 = p + ((q - p) * i) / n,
            u1 = p + ((q - p) * (i + 1)) / n,
            yy = Yd + ((y - Yd) * i) / n;
          b.box(Math.min(u0, u1), Math.max(u0, u1), v0, v1, y - 0.3, yy, CON2, 0, 'uewns');
        }
        for (let i = 0; i < 5; i++) {
          const u0 = p + ((q - p) * i) / 5,
            u1 = p + ((q - p) * (i + 1)) / 5,
            y1 = Yd + ((y - Yd) * (i + 1)) / 5;
          addBox(Math.min(u0, u1), Math.max(u0, u1), v0, v1, -8, y1 - 0.08);
          addBox(Math.min(u0, u1), Math.max(u0, u1), ...o, -8, y1 + 0.95);
        }
        const P = (u, v, h) => [u, h, v];
        for (const [u0, u1, h0, h1] of [
          [p - g * 2, p, Yd, Yd],
          [p, q, Yd, y],
        ]) {
          b.quad(
            P(u0, o[0], h0 + 1),
            P(u1, o[0], h1 + 1),
            P(u1, o[1], h1 + 1),
            P(u0, o[1], h0 + 1),
            n3,
            CON2,
          );
          for (const [v, d] of [
            [o[0], -1],
            [o[1], 1],
          ])
            b.quad(P(u0, v, y - 0.3), P(u1, v, y - 0.3), P(u1, v, h1 + 1), P(u0, v, h0 + 1), [0, 0, d], CON2);
        }
        b.quad(
          P(q, o[0], y - 0.3),
          P(q, o[1], y - 0.3),
          P(q, o[1], y + 1),
          P(q, o[0], y + 1),
          [g, 0, 0],
          CON2,
        );
        b.quad(
          P(p - g * 2, o[0], y - 1),
          P(p - g * 2, o[1], y - 1),
          P(p - g * 2, o[1], Yd + 1),
          P(p - g * 2, o[0], Yd + 1),
          [-g, 0, 0],
          CON2,
        );
        addBox(a, c, ...o, -8, Yd + 1);
        const e = p - g * 2;
        wall(
          Math.min(e, e - g * 0.28),
          Math.max(e, e - g * 0.28),
          s < 0 ? v0 : o[0],
          s < 0 ? o[1] : v1,
          -8,
          Yd + 1,
          CON2,
        );
      }

    // planters, benches
    const shrub = (u, v, y, r, c) => b.leaf(u, v, y, r, c),
      G = ['#5f7c3b', '#7c9a4c', '#4f6b35', '#93a04f'],
      fillS = (a, c, d, e, y) => {
        if (a > -247) {
          b.box(a + 0.22, c - 0.22, d + 0.22, e - 0.22, y, y + 0.03, '#35281d', 5, 'u');
          return life.bed(a + 0.1, c - 0.1, d + 0.1, e - 0.1, y + 0.02);
        }
        b.box(a + 0.22, c - 0.22, d + 0.22, e - 0.22, y, y + 0.03, '#4d4030', 5, 'u');
        const n = Math.round(((c - a) * (e - d)) / 3.2);
        for (let i = 0; i < n; i++)
          shrub(
            a + 0.7 + R() * Math.max(0, c - a - 1.4),
            d + 0.7 + R() * Math.max(0, e - d - 1.4),
            y - 0.05,
            0.5 + R() * 0.55,
            G[(R() * 4) | 0],
          );
      };
    for (const [a, c, d, e, y, h] of [[-321, -316, -2, 2, Yp, 0.6]]) {
      wall(a, c, d, e, y - 0.4, y + h, CON2);
      fillS(a, c, d, e, y + h);
    }
    buildConvo(b, life, R, { wall, fountain: (u, v, y) => buildFountain(scene, world, u, v, y) });

    // the orange-red cafe umbrellas, each with a table and stools
    for (const [u, v] of [
      [-106.5, -6.5],
      [-101.2, -2.5],
      [-108.8, 5.2],
      [-104, 6.2],
      [-108, 10],
      [-95, 9.5],
    ]) {
      const y = Yp,
        t0 = R() * 1;
      for (let i = 0; i < 8; i++) {
        const a = t0 + (i / 8) * 6.2832,
          c = t0 + ((i + 1) / 8) * 6.2832,
          P = (r, t, h) => [u + Math.cos(t) * r, y + h, v + Math.sin(t) * r],
          m = (a + c) / 2,
          col = i % 2 ? '#d9532c' : '#cf4a26';
        b.quad(
          P(1.5, a, 2.2),
          P(1.5, c, 2.2),
          P(0.04, c, 2.75),
          P(0.04, a, 2.75),
          [Math.cos(m) * 0.35, 0.94, Math.sin(m) * 0.35],
          col,
          12,
        );
        b.tri(P(1.5, a, 2.19), P(1.5, c, 2.19), P(0, a, 2.72), [0, -1, 0], C('#a83c20'), 12);
        b.quad(
          P(1.5, a, 2.02),
          P(1.5, c, 2.02),
          P(1.5, c, 2.2),
          P(1.5, a, 2.2),
          [Math.cos(m), 0, Math.sin(m)],
          '#c24322',
        );
      }
      b.beam([u, y, v], [u, y + 2.75, v], 0.05, '#e3e3df');
      b.drum(u, v, 0.55, 0.55, y + 0.7, y + 0.76, 20, '#c9ccca', 10);
      b.blob(u, v, 1.3, y, 0.4);
      b.drum(u, v, 0.3, 0.06, y, y + 0.12, 10, '#55595b');
      for (let i = 0; i < 3; i++) {
        const a = t0 + i * 2.1,
          x = u + Math.cos(a) * 0.95,
          z = v + Math.sin(a) * 0.95;
        b.box(x - 0.19, x + 0.19, z - 0.19, z + 0.19, y + 0.42, y + 0.46, '#b5432a', 0, 'udnsew');
        b.box(x - 0.15, x + 0.15, z - 0.15, z + 0.15, y, y + 0.42, '#4a4e50');
      }
      addBox(u - 0.5, u + 0.5, v - 0.5, v + 0.5, y, y + 0.8);
    }
    // below the walkways either side of the entrance, and the mass under the two plazas there
    for (const [u0, u1, f] of [
      [-252.2, -245.5, 'w'],
      [-312, -305.3, 'e'],
    ])
      for (const s of [-1, 1]) {
        const [v0, v1] = s < 0 ? [N, A] : [B, S];
        b.box(u0, u1, v0, v1, -17, -3.6, CON, 4, s < 0 ? 'n' : 's', [4.2, 3.2, 0.62, 0.5]);
        b.box(u0, u1, v0, v1, -17, -3.6, CON, 0, 'ew' + (s < 0 ? 's' : 'n'));
        addBox(u0, u1, v0, v1, -17, -3.65);
      }
    addBox(-326.3, -312, N, S, -17, -6.9);
    addBox(-245.5, -221, N, S, -17, -6.9);
    floor(-326.3, -312, A, B, Yp);

    // West Mall: roof plaza with two white pyramid roofs and a sunken court
    const C0 = -406,
      C1 = -379,
      Vs = 14.2,
      Yw = -3;
    for (const [a, c, d, e] of [
      [-379, -326.3, N, Vs],
      [-449.5, -406, N, Vs],
      [-406, -379, N, -9],
    ])
      top(a, c, d, e, Yw, a === -379 ? -3.35 : Yw);
    b.box(-449.5, -326.3, N, Vs, -14, Yw, CON, 4, 'w', [3.7, 3.4, 0.7, 0.6]);
    b.box(-449.5, -326.3, N, Vs, -14, -3.3, CON, 4, 's', [3.7, 3.4, 0.7, 0.6]);
    b.box(-326.35, -326.25, A, B, Yp, -3.4, '#43525c', 4, 'e', [3.3, 1.4, 0.9, 0.92]);
    b.box(-327, -325.9, A, B, -3.9, -2.4, CON2, 0, 'udnsew');
    addBox(-327, -325.9, A, B, Yp, -2.4);
    para(-449.5, -326.3, Vs - 0.35, Vs, Yw, -3.3);
    for (const [a, c] of [[N, Vs]]) {
      b.box(-449.5, -449.15, a, c, Yw - 0.5, Yw + 1, CON2, 0, 'udnsew');
      addBox(-449.5, -449.15, a, c, Yw - 2, Yw + 1.2);
    }
    floor(C0, C1, -9, Vs, -10, 7, '#b4705f');
    for (const [a, c] of [
      [-402, -6.5],
      [-402, 1],
      [-402, 7.5],
      [-387.5, -6.5],
      [-387.5, 1],
      [-391, 11.5],
    ]) {
      wall(a - 1, a + 1, c - 1, c + 1, -10.2, -9.4, CON2);
      fillS(a - 1, a + 1, c - 1, c + 1, -9.4);
      shrub(a, c, -9.4, 0.95, G[0]);
    }
    for (const [a, c] of [
      [-449.1, -441.4],
      [-415.6, -411],
      [-375, -364],
      [-338, -328],
    ]) {
      const dk = (u) => Yw - (u > -379 ? (0.4 * (u + 379)) / 52.7 : 0) + 0.03;
      top(a, c, -12.6, 13.8, dk(a), dk(c), '#938c85', 3);
    }
    // the long blue skylight where West Mall Centre meets the walkway
    {
      const a = -427,
        c = -361,
        v0 = -17.4,
        v1 = -23.2,
        y0 = -2.85,
        y1 = 1.62,
        n = [0, 0.7, 0.71];
      b.quad([a, y0, v0], [c, y0, v0], [c, y1, v1], [a, y1, v1], n, '#7fa6c8', 8);
      for (const u of [a, c])
        b.tri([u, y0, v0], [u, y0, v1], [u, y1, v1], [u === a ? -1 : 1, 0, 0], C(CON2), 0);
      for (let i = 0; i <= 44; i++) {
        const u = a + ((c - a) * i) / 44;
        b.beam([u, y0 + 0.04, v0], [u, y1 + 0.04, v1], 0.07, '#dfe4e6');
      }
      for (const f of [0, 0.25, 0.5, 0.75, 1])
        b.beam(
          [a, y0 + (y1 - y0) * f + 0.05, v0 + (v1 - v0) * f],
          [c, y0 + (y1 - y0) * f + 0.05, v0 + (v1 - v0) * f],
          0.08,
          '#dfe4e6',
        );
      b.box(a, c, v0, v0 + 0.3, Yw - 0.1, y0 + 0.05, CON2);
      addBox(a, c, v1, v0 + 0.3, Yw, y1);
    }
    // Maggie Benston: a shallow fan of glass, 26 m across, wrapped around the corner of the upper floor
    {
      const u0 = -189,
        v0 = 64.5,
        K = 36,
        pr = [
          [13.2, -2.05],
          [9.5, -1.8],
          [6, -1.55],
          [3, -1.35],
        ],
        P = (r, a, y) => [u0 + Math.cos(a) * r, y, v0 + Math.sin(a) * r];
      b.drum(u0, v0, 14.2, 14, -2.9, -2.1, 48, '#cfc6bf');
      for (let i = 0; i < K; i++) {
        const a = (i / K) * 6.28319,
          c = ((i + 1) / K) * 6.28319;
        for (let k = 1; k < pr.length; k++) {
          const [r0, y0] = pr[k - 1],
            [r1, y1] = pr[k];
          b.quad(
            P(r0, a, y0),
            P(r0, c, y0),
            P(r1, c, y1),
            P(r1, a, y1),
            [0, 1, 0],
            k === 3 ? '#5f8f90' : '#9fd0cb',
            8,
          );
          b.beam(P(r0, a, y0 + 0.04), P(r0, c, y0 + 0.04), k === 1 ? 0.22 : 0.08, '#eef0ee');
          if (k < 3 || i % 2) b.beam(P(r0, a, y0 + 0.04), P(r1, a, y1 + 0.04), 0.07, '#dfe6e3');
        }
      }
      b.drum(u0, v0, 3, 2.9, -1.6, -1.2, 24, '#eef0ee');
    }
    for (const [a, c, d, e] of [
      [C0 - 0.4, C0, -9.4, Vs],
      [C1, C1 + 0.4, -9.4, Vs],
      [C0, C1, -9.4, -9],
    ]) {
      b.box(a, c, d, e, Yw - 0.6, Yw + 1.1, CON2, 0, 'udnsew');
      addBox(a, c, d, e, Yw - 1, Yw + 2.2);
    }
    for (const [a, c] of [
      [-441, -416],
      [-363.5, -338.5],
    ]) {
      const d = -13.6,
        e = 13.2,
        m = (a + c) / 2,
        h = 0.5,
        y0 = Yw + 1.4,
        y1 = 2.3,
        s0 = 4.8,
        s1 = 5;
      b.box(a, c, d, e, Yw - 0.6, y0, CON2, 0, 'nsew');
      addBox(a, c, d, e, Yw, y1);
      const P = [
          [a, d],
          [c, d],
          [c, e],
          [a, e],
        ],
        Q2 = [
          [m - s0, h - s1],
          [m + s0, h - s1],
          [m + s0, h + s1],
          [m - s0, h + s1],
        ];
      for (let i = 0; i < 4; i++) {
        const k = (i + 1) % 4,
          l = (A0, B0, t) => [A0[0] + (B0[0] - A0[0]) * t, A0[1] + (B0[1] - A0[1]) * t];
        b.quad(
          [P[i][0], y0, P[i][1]],
          [P[k][0], y0, P[k][1]],
          [Q2[k][0], y1, Q2[k][1]],
          [Q2[i][0], y1, Q2[i][1]],
          [
            [0, 0.97, -0.24],
            [0.35, 0.94, 0],
            [0, 0.97, 0.24],
            [-0.35, 0.94, 0],
          ][i],
          '#f1f0ec',
          0,
        );
        for (let t = 0; t <= 8; t++) {
          const p = l(P[i], P[k], t / 8),
            q = l(Q2[i], Q2[k], t / 8);
          b.beam([p[0], y0 + 0.05, p[1]], [q[0], y1 + 0.05, q[1]], 0.09, '#cfd0cd');
        }
        for (const f of [0.33, 0.66]) {
          const p = l(P[i], Q2[i], f),
            q = l(P[k], Q2[k], f);
          b.beam(
            [p[0], y0 + (y1 - y0) * f + 0.05, p[1]],
            [q[0], y0 + (y1 - y0) * f + 0.05, q[1]],
            0.07,
            '#cfd0cd',
          );
        }
      }
      b.box(m - s0, m + s0, h - s1, h + s1, y1 - 0.2, 5.3, '#b7b3a9', 4, 'unsew', [3, 1.6, 0.8, 0.6]);
      addBox(m - s0, m + s0, h - s1, h + s1, y1, 5.3);
    }
    // north entrance: outdoor stairs up to an arched glass roof
    stairsV(b, -394.5, -385.5, -64, -55.5, -17, -13.9, 18, CON2);
    for (const u of [-395.1, -385.5])
      for (let i = 0; i < 4; i++) {
        const v = -64.4 + i * 2.2,
          y = -16.4 + i * 0.85;
        b.box(u, u + 0.6, v, v + 2.2, y - 2, y + 0.55, CON2);
        addBox(u, u + 0.6, v, v + 2.2, y - 2, y + 0.55);
      }
    {
      const c = -390,
        r = 5.2,
        ys = -10.9,
        fl = 0.34,
        v0 = -51.5,
        v1 = -42;
      for (let i = 0; i < 12; i++) {
        const a0 = (Math.PI * i) / 12,
          a1 = (Math.PI * (i + 1)) / 12,
          P = (v, a, q = r) => [c + Math.cos(a) * q, ys + Math.sin(a) * q * fl, v],
          m = (a0 + a1) / 2;
        for (const s of [1, -1])
          b.quad(
            P(v0, a0),
            P(v1, a0),
            P(v1, a1),
            P(v0, a1),
            [Math.cos(m) * s, Math.sin(m) * s, 0],
            '#eceeed',
            0,
          );
        for (const v of [v0, v0 + 2.4, v0 + 4.8, v0 + 7.2, v1]) b.beam(P(v, a0), P(v, a1), 0.13, '#e4e7e8');
      }
      for (const u of [c - r - 0.5, c + r]) {
        b.box(u, u + 0.5, v0, v1, -15, ys + 0.1, CON2);
        addBox(u, u + 0.5, v0, v1, -15, ys);
      }
      b.box(c - r, c + r, v1 - 0.2, v1, -14, -9.1, '#43525c', 4, 'n', [2.9, 1.3, 0.9, 0.92]);
      addBox(c - r, c + r, v1 - 0.2, v1, -15, -9);
    }
    add(b.o, 'West Mall and transportation centre');
    b.bake();
    const mm = add(b, 'Convocation Mall');
    world.mall = { mesh: mm, fine: mallMaterial(), plain: world.mat };
    mm.material = world.mall.fine;
    life.build(scene, world);
    world.mall.more = () => scene.children.filter((o) => o.name === 'Bennett Library');
  }

  buildEntrance(scene, world, add);
  buildBuildings(scene, world, add);

  // ===================== ASB, West Mall Centre: layered from their outlines =====================
  {
    const b = new Batch();
    for (const [ring, holes, y0, y1, col, k, f, cap] of W.lm)
      b.extrude(
        ring.map((q) => q / 10),
        holes.map((h) => h.map((q) => q / 10)),
        y0,
        y1,
        col,
        k,
        f,
        cap,
        y0,
        true,
      );
    for (const [r, a, c] of W.solids) addPoly(r, a, c, '');
    b.rot = true;
    const g = W.asb;
    for (const [u, v] of [[168.3, 161.6]]) {
      const a = u < 200 ? u - 1.1 : u - 4.6,
        v0 = v < 120 ? v - 1.1 : v - 4.6;
      b.box(a, a + 5.7, v0, v0 + 5.7, g, g + 8.1, '#74858f', 4, 'nsew', [4.05, 1.4, 0.93, 0.93]);
      b.box(a - 0.15, a + 5.85, v0 - 0.15, v0 + 5.85, g + 8.1, g + 8.4, '#a9a393', 0, 'udnsew');
    }
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      for (const v of [163.0]) {
        const a = v < 100 ? 178 + t * 48 : 171 + t * 60;
        b.beam([a, g + 11.9, v], [a, g + 11.1, v + (v < 100 ? 3 : -3)], 0.14, '#7b8085');
      }
    }
    add(b, 'ASB, West Mall Centre');
  }
  return group;
}
