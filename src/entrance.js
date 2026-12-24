// The main entrance (Transportation Centre). Two roads run through at street level; you enter between them, climb to a paved hall under
// the glass dome, and wide stairs carry you over the roads to a landing under the skylights and up to Convocation Mall or West Mall.
// Plan from the mapped footways and steps, levels from the LiDAR scan and proportions from photos. Walking surfaces live in util.js (ENTR).
import * as THREE from 'three';
import { addBox, addPoly, addTrunk, toXZ, terrain, rng } from './util.js';
import { Batch, C } from './mat.js';
const N = -19,
  S = 17.3,
  A = -12.3,
  B = 12.7,
  CC = -278.75,
  M = (u) => 2 * CC - u; // the building is symmetric about CC
const CON = '#b0aca4',
  CON2 = '#bdb9b1',
  DK = '#8e8a83',
  PAVE = '#94969b',
  LIGHT = '#e3e0d9',
  GLASS = '#26323a',
  RAIL = '#555b5e',
  WHITE = '#eef0ef',
  SOIL = '#4d4030';

export function buildEntrance(scene, world, add) {
  const b = new Batch(true),
    R = rng(21),
    up = [0, 1, 0],
    G = ['#5f7c3b', '#7c9a4c', '#4f6b35', '#93a04f', '#8a5a3a'];
  const box = (a, c, d, e, y0, y1, col = CON, k = 0, f = 'unsew', q) =>
    b.box(Math.min(a, c), Math.max(a, c), d, e, y0, y1, col, k, f, q);
  const solid = (a, c, d, e, y0, y1) => addBox(Math.min(a, c), Math.max(a, c), d, e, y0, y1);
  const bs = (...q) => {
    box(...q);
    solid(...q);
  };
  const plant = (a, c, d, e, y, r = 0.5) => {
    [a, c] = [Math.min(a, c), Math.max(a, c)];
    b.box(a + 0.15, c - 0.15, d + 0.15, e - 0.15, y, y + 0.03, SOIL, 5, 'u');
    const n = Math.max(1, Math.round(((c - a) * (e - d)) / (r * 2.6)));
    for (let i = 0; i < n; i++)
      b.leaf(
        a + 0.5 + R() * Math.max(0, c - a - 1),
        d + 0.5 + R() * Math.max(0, e - d - 1),
        y - 0.06,
        r * (0.7 + R() * 0.6),
        G[(R() * 5) | 0],
      );
  };
  // steps along u or v; each tread has a pale nosing
  const steps = (ax, p0, p1, q0, q1, y0, y1, n, deep = 0.75) => {
    for (let i = 0; i < n; i++) {
      const a = p0 + ((p1 - p0) * i) / n,
        c = p0 + ((p1 - p0) * (i + 1)) / n,
        y = y0 + ((y1 - y0) * (i + (y1 > y0 ? 1 : 0))) / n,
        lo = Math.min(a, c),
        hi = Math.max(a, c),
        e = y1 > y0 ? a : c,
        s = y1 > y0 === p1 > p0 ? 1 : -1,
        e0 = Math.min(e - 0.012 * s, e + 0.06 * s),
        e1 = Math.max(e - 0.012 * s, e + 0.06 * s);
      if (ax === 'u') {
        b.box(lo, hi, q0, q1, y - deep, y, CON2, 0, 'udewns');
        b.box(e0, e1, q0, q1, y - 0.035, y + 0.004, '#efebe1', 0, 'uew');
      } else {
        b.box(q0, q1, lo, hi, y - deep, y, CON2, 0, 'udewns');
        b.box(q0, q1, e0, e1, y - 0.035, y + 0.004, '#efebe1', 0, 'uns');
      }
    }
  };
  // sloped wall beside a stair: solid for the player, drawn as one clean slab
  const slope = (ax, p0, p1, q0, q1, y0, y1, h, d, col = CON2) => {
    const P = (p, q, y) => (ax === 'u' ? [p, y, q] : [q, y, p]),
      nq = ax === 'u' ? [0, 0, 1] : [1, 0, 0],
      k = -(y1 - y0) / (p1 - p0),
      l = Math.hypot(1, k),
      nu = ax === 'u' ? [k / l, 1 / l, 0] : [0, 1 / l, k / l];
    b.quad(P(p0, q0, y0 + h), P(p1, q0, y1 + h), P(p1, q1, y1 + h), P(p0, q1, y0 + h), nu, col);
    b.quad(
      P(p0, q0, y0 - d),
      P(p1, q0, y1 - d),
      P(p1, q1, y1 - d),
      P(p0, q1, y0 - d),
      nu.map((z) => -z),
      col,
    );
    b.quad(P(p0, q1, y0 - d), P(p1, q1, y1 - d), P(p1, q1, y1 + h), P(p0, q1, y0 + h), nq, col);
    b.quad(
      P(p0, q0, y0 - d),
      P(p1, q0, y1 - d),
      P(p1, q0, y1 + h),
      P(p0, q0, y0 + h),
      nq.map((z) => -z),
      col,
    );
    for (const [p, y, s] of [
      [p0, y0, Math.sign(p0 - p1)],
      [p1, y1, Math.sign(p1 - p0)],
    ])
      b.quad(
        P(p, q0, y - d),
        P(p, q1, y - d),
        P(p, q1, y + h),
        P(p, q0, y + h),
        ax === 'u' ? [s, 0, 0] : [0, 0, s],
        col,
      );
    const n = Math.max(1, Math.round(Math.abs(p1 - p0) / 1.2));
    for (let i = 0; i < n; i++) {
      const a = p0 + ((p1 - p0) * i) / n,
        c = p0 + ((p1 - p0) * (i + 1)) / n,
        ya = y0 + ((y1 - y0) * i) / n,
        yc = y0 + ((y1 - y0) * (i + 1)) / n,
        r = [Math.min(a, c), Math.max(a, c)];
      ax === 'u'
        ? addBox(...r, q0, q1, Math.min(ya, yc) - d, Math.min(ya, yc) + h)
        : addBox(q0, q1, ...r, Math.min(ya, yc) - d, Math.min(ya, yc) + h);
    }
  };
  const rail = (p, q) => {
    b.beam(p, q, 0.055, RAIL);
    const l = Math.hypot(p[0] - q[0], p[2] - q[2]),
      n = Math.max(1, Math.round(l / 1.6));
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        z = p.map((v, j) => v + (q[j] - v) * t);
      b.beam([z[0], z[1] - 0.95, z[2]], z, 0.045, RAIL);
    }
  };

  // ---- street level: the island between the two roads, the hall floor and the steps up to it ----
  const E0 = -268.2,
    W0 = M(E0),
    I0 = -292.3,
    I1 = M(I0),
    V0 = -10.3,
    V1 = 9.2,
    YH = -13.2,
    YI = -14.95,
    YL = -8.9,
    YP = -6.75;
  box(I0, I1, N - 0.4, S + 0.4, -17, YI, PAVE, 1, 'u');
  box(I0, I1, N - 0.4, S + 0.4, -17, YI, '#c4c1b9', 0, 'nsew');
  box(W0, E0, V0, V1, -16, YH, PAVE, 1, 'u');
  box(W0, E0, V0, V1, -16, YH, CON, 0, 'ew');
  solid(W0, E0, V0, V1, -16, YH - 0.05);
  for (const [u, s] of [
    [W0, -1],
    [E0, 1],
  ]) {
    const ux = u + s * 0.03;
    for (let y = YI + 0.12; y < YH - 0.25; y += 0.2)
      for (let v = V0 + 0.1; v < V1; v += 0.23) {
        const r = 0.1 + R() * 0.035,
          cv = v + R() * 0.1,
          cy = y + R() * 0.06,
          t = R() * 2,
          c = C(['#8f8b80', '#a39d8f', '#7a786f', '#b3ac9c', '#93877a'][(R() * 5) | 0]);
        for (let i = 0; i < 5; i++) {
          const a = t + i * 1.2566,
            d = a + 1.2566;
          b.tri(
            [ux, cy, cv],
            [ux, cy + Math.sin(a) * r, cv + Math.cos(a) * r],
            [ux, cy + Math.sin(d) * r, cv + Math.cos(d) * r],
            [s, 0, 0],
            c,
            0,
          );
        }
      }
    b.box(
      Math.min(u, u + s * 0.16),
      Math.max(u, u + s * 0.16),
      V0,
      V1,
      YH - 0.16,
      YH + 0.02,
      CON2,
      0,
      'udnsew',
    );
    b.box(
      Math.min(u, u + s * 0.05),
      Math.max(u, u + s * 0.05),
      -7.6,
      -6.1,
      YI,
      YH - 0.16,
      '#1c1d1e',
      0,
      s < 0 ? 'w' : 'e',
    );
    b.box(
      Math.min(u, u + s * 0.07),
      Math.max(u, u + s * 0.07),
      -7.4,
      -6.3,
      YH - 0.42,
      YH - 0.28,
      '#ffe2a0',
      8,
      s < 0 ? 'w' : 'e',
    );
  }
  steps('v', V1 + 3.3, V1, W0, E0, YI, YH, 11);
  steps('v', V0 - 3.3, V0, W0, E0, YI, YH, 11);
  for (const u of [W0 + 0.3, (W0 + E0) / 2, E0 - 0.3]) {
    rail([u, YI + 0.95, V1 + 3.4], [u, YH + 0.95, V1]);
    rail([u, YI + 0.95, V0 - 3.4], [u, YH + 0.95, V0]);
  }
  for (let i = 0; i < 46; i++) {
    const u = W0 + 1 + R() * (E0 - W0 - 3),
      v = V0 + 1 + R() * (V1 - V0 - 2);
    b.box(
      u,
      u + 1.7,
      v,
      v + 0.55,
      YH,
      YH + 0.009 + (i % 12) * 0.003,
      R() < 0.5 ? '#5f636b' : '#a79f95',
      0,
      'u',
    );
  } // the darker and warmer granite strips

  for (const m of [(u) => u, M]) {
    // east half, then its mirror image
    const uu = (a, c) => [m(a), m(c)],
      F0 = -8.25,
      F1 = 6.55,
      e = m(1) > m(0);
    // the wide flight over the road
    steps('u', ...uu(E0, -263.4), F0, F1, YH, -11.05, 14);
    box(...uu(-263.4, -262.2), F0, F1, -11.8, -11.05, CON2, 0, 'udnsew');
    steps('u', ...uu(-262.2, -257.5), F0, F1, -11.05, YL, 14);
    for (const [q0, q1] of [
      [F0 - 0.35, F0],
      [F1, F1 + 0.35],
    ]) {
      slope('u', ...uu(E0, -263.4), q0, q1, YH, -11.05, 1, 0.8);
      slope('u', ...uu(-263.4, -262.2), q0, q1, -11.05, -11.05, 1, 0.8);
      slope('u', ...uu(-262.2, -257.5), q0, q1, -11.05, YL, 1, 0.8);
    }
    for (let i = 0; i < 6; i++) {
      const a = E0 + ((-257.5 - E0) * i) / 6,
        c = E0 + ((-257.5 - E0) * (i + 1)) / 6,
        y = YH + ((YL - YH) * i) / 6;
      solid(...uu(a, c), F0, F1, i < 2 ? -16 : y - 0.9, y - 0.12);
    }
    for (const v of [-7.6, -4.2, -0.85, 2.5, 5.9]) {
      slope('u', ...uu(E0, -263.4), v - 0.3, v + 0.3, YH, -11.05, -0.6, 1.12, CON);
      slope('u', ...uu(-262.2, -257.5), v - 0.3, v + 0.3, -11.05, YL, -0.6, 1.12, CON);
    }
    for (const v of [-3.3, 1.6]) {
      rail([m(E0), YH + 0.95, v], [m(-263.4), -10.1, v]);
      rail([m(-262.2), -10.1, v], [m(-257.5), YL + 0.95, v]);
    }
    for (const [d, f] of [
      [V0, F0 - 0.35],
      [F1 + 0.35, V1],
    ]) {
      bs(...uu(E0 - 0.25, E0), d, f, YH, YH + 1, CON2);
    }
    // the landing under the skylights
    box(...uu(-257.5, -252), A, B, YL - 0.6, YL, PAVE, 1, 'u');
    box(...uu(-257.5, -252), A, B, YL - 0.6, YL, CON, 0, 'dnsew');
    solid(...uu(-257.5, -252), A, B, YL - 0.6, YL - 0.05);
    for (const [d, f] of [
      [A, F0 - 0.35],
      [F1 + 0.35, B],
    ])
      bs(...uu(-257.5, -257.2), d, f, YL - 0.6, YL + 1, CON2);
    // up to the plaza: two runs of seven, and a narrower stair each side that turns up to the walkways
    steps('u', ...uu(-252, -249.2), -6.6, 5.6, YL, -7.825, 7, 1.2);
    box(...uu(-249.2, -248.2), -6.6, 5.6, -9.5, -7.825, '#83868d', 1, 'u');
    steps('u', ...uu(-248.2, -245.5), -6.6, 5.6, -7.825, YP, 7, 1.2);
    for (const v of [-2.6, 1.6]) {
      rail([m(-252), YL + 0.95, v], [m(-249.2), -6.87, v]);
      rail([m(-248.2), -6.87, v], [m(-245.5), YP + 0.95, v]);
    }
    for (const s of [-1, 1]) {
      const q = s > 0 ? [5.6, 7.2] : [-8.2, -6.6],
        t0 = s > 0 ? 7.2 : -8.2,
        t1 = s > 0 ? B + 0.4 : A - 0.4,
        edge = s > 0 ? B : A,
        ord = (a, c) => (a < c ? [a, c] : [c, a]);
      steps('u', ...uu(-255.5, -249.8), ...q, YL, -6.05, 19, 0.9);
      box(...uu(-249.8, -248.2), ...q, -9.5, -6.05, CON2, 0, 'unsew');
      steps('v', t0, t1, ...ord(...uu(-249.8, -248.2)), -6.05, -3.45, 17, 0.9);
      slope(
        'u',
        ...uu(-255.5, -249.8),
        ...(s > 0 ? [q[0] - 0.14, q[0] + 0.1] : [q[1] - 0.1, q[1] + 0.14]),
        YL,
        -6.05,
        0.95,
        0.9,
      );
      slope(
        'u',
        ...uu(-249.8, -248.0),
        ...(s > 0 ? [q[0] - 0.14, q[0] + 0.1] : [q[1] - 0.1, q[1] + 0.14]),
        -6.05,
        -6.05,
        0.95,
        0.9,
      );
      slope(
        'u',
        ...uu(-255.5, -249.95),
        ...(s > 0 ? [q[1] - 0.1, q[1] + 0.14] : [q[0] - 0.14, q[0] + 0.1]),
        YL,
        -6.05,
        0.95,
        0.9,
      );
      bs(...uu(-248.2, -247.95), ...ord(...q), -9.5, -5.1, CON2);
      slope('v', t0, edge, ...ord(...uu(-250.05, -249.8)), -6.05, -3.6, 0.95, 1.2);
      slope('v', t0, edge, ...ord(...uu(-248.2, -247.95)), -6.05, -3.6, 0.95, 1.2);
      for (const [a, c, d, y] of [
        [-252, -250.05, t0 + s * 0.15, -5.3],
        [-247.95, -245.5, s > 0 ? 5.6 : -6.6, -5.9],
      ]) {
        const r = ord(d, edge);
        bs(...uu(a, c), ...r, -10, y, CON2);
        plant(...uu(a, c), ...r, y, 0.55);
      }
      bs(...uu(-257.5, -252), ...ord(edge, edge + s * 0.3), YL, -7.7, CON);
      box(
        ...uu(-257.2, -252.1),
        ...(s > 0 ? [edge - 0.03, edge] : [edge, edge + 0.03]),
        YL + 0.9,
        -7.7,
        GLASS,
        4,
        s > 0 ? 'n' : 's',
        [1.2, 1.6, 0.92, 0.9],
      );
    }
    // walls of the road underpass, with the parkade door on the Mall side
    box(...uu(-252.2, -246), N, S, -17, YL - 0.5, CON, 0, 'ew');
    solid(...uu(-252.2, -246), N, S, -17, YL - 0.5);
    if (e) {
      b.box(-252.26, -252.2, -2.2, 4.2, -15.3, -12.2, '#23272a', 0, 'w');
      b.box(-252.4, -252.2, -2.5, 4.5, -12.2, -11.8, '#e0b12f', 0, 'udwns');
    }
    for (let v = N + 3; v < S - 1; v += 5.4)
      box(...uu(-252.5, -252.2), v - 0.35, v + 0.35, -15.6, -9.5, CON2, 0, 'nsew');
    for (let v = N + 2; v < S; v += 6)
      b.box(
        ...(m(-254) < m(-260) ? uu(-254, -260) : uu(-260, -254)).sort((p, q) => p - q),
        v,
        v + 0.18,
        -11.16,
        -11.1,
        '#fff6dc',
        8,
        'd',
      );
    // skylights: deep concrete beams, two strips of glass set in a planted bed
    const g0 = -262.2,
      g1 = -254.6,
      T = -2.75;
    for (let v = A + 1.2; v < B; v += 2.45)
      box(...uu(-266.1, -252.6), v - 0.16, v + 0.16, -4.5, -3.45, CON2, 0, 'udnsew');
    for (const [a, c] of [
      [-265.4, g0],
      [-259.2, -257.2],
      [g1, -254.3],
    ]) {
      box(...uu(a, c), A, B, -3.6, T, CON, 0, 'udnsew');
      if (c - a > 1) plant(...uu(a, c), A, B, T, 0.34);
    }
    for (const [a, c] of [
      [g0, -259.2],
      [-257.2, g1],
    ]) {
      for (const [d, f] of [
        [A, -11.6],
        [10.2, B],
      ]) {
        box(...uu(a, c), d, f, -3.6, T, CON, 0, 'udnsew');
        plant(...uu(a, c), d, f, T, 0.34);
      }
      const y0 = -2.6,
        y1 = -2.2,
        ua = m(a),
        uc = m(c),
        n = [0.12 * (uc > ua ? -1 : 1), 0.99, 0];
      b.quad([ua, y0, -11.6], [uc, y1, -11.6], [uc, y1, 10.2], [ua, y0, 10.2], n, '#a8c6cf', 8);
      b.quad(
        [ua, y0 - 0.03, -11.6],
        [uc, y1 - 0.03, -11.6],
        [uc, y1 - 0.03, 10.2],
        [ua, y0 - 0.03, 10.2],
        n.map((z) => -z),
        '#b7d2da',
        8,
      );
      for (let v = -11.6; v <= 10.3; v += 1.363) b.beam([ua, y0 + 0.04, v], [uc, y1 + 0.04, v], 0.09, WHITE);
      for (const [u, y] of [
        [ua, y0],
        [uc, y1],
      ])
        b.beam([u, y + 0.04, -11.6], [u, y + 0.04, 10.2], 0.12, WHITE);
      box(a, c, 0, 0, 0, 0);
    }
    box(...uu(-265.6, -265.4), A, B, -3.1, -2.45, CON2);
    solid(...uu(-265.6, -254.3), A, B, -3.7, -1.5);
    box(...uu(-254.3, -253.9), A, B, -4.4, -2.5, CON2, 0, 'udnsew');
    solid(...uu(-254.3, -253.9), A, B, -4.4, -2.4);
    // plaza-side edge of the walkways, with a gap where the side stairs arrive
    for (const s of [-1, 1]) {
      const [v0, v1] = s < 0 ? [A - 0.35, A] : [B, B + 0.35];
      for (const [a, c] of [
        [-253.9, -250.05],
        [-247.95, -245.5],
      ])
        bs(...uu(a, c), v0, v1, -4.3, -2.4, CON2);
    }
  }

  // ---- the long block that bridges everything: hall ceiling with its round opening, finned rooms and the open gallery below them ----
  const L0 = -305.4,
    L1 = M(L0),
    H0 = -291.4,
    H1 = M(H0),
    DV = -0.9,
    oct = (r, k = 8) =>
      Array.from({ length: k }, (_, i) => {
        const a = ((i + 0.5) / k) * 6.28319;
        return [CC + Math.cos(a) * r, DV + Math.sin(a) * r];
      });
  const plate = (u0, u1, v0, v1, y, n, col, k, hole) => {
    const A2 = [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ].map((p) => new THREE.Vector2(...p)),
      Hs = hole ? [hole.map((p) => new THREE.Vector2(...p)).reverse()] : [];
    if (THREE.ShapeUtils.area(A2) < 0) A2.reverse();
    if (hole && THREE.ShapeUtils.area(Hs[0]) > 0) Hs[0].reverse();
    const all = [...A2, ...Hs.flat()];
    for (const t of THREE.ShapeUtils.triangulateShape(A2, Hs)) {
      const q = t.map((i) => [all[i].x, y, all[i].y]);
      b.tri(q[0], q[1], q[2], [0, n, 0], C(col), k);
    }
  };
  plate(H0, H1, A, B, -6.9, -1, '#d8d5cd', 0, oct(5.25));
  for (const u of [-289, -286.2, -271.3, -268.5])
    for (let v = A + 2; v < B; v += 4.2)
      b.box(u - 0.3, u + 0.3, v - 0.3, v + 0.3, -6.93, -6.9, '#fff4da', 8, 'd');
  plate(H0, H1, N, S, -3, 1, LIGHT, 1, oct(4.7, 24));
  for (const [a, c] of [
    [H0 - 0.75, H0],
    [H1, H1 + 0.75],
  ]) {
    b.quad([a, -3, A], [c, -3, A], [c, -3, B], [a, -3, B], up, LIGHT, 1);
    b.box(a, c, A, B, -3.6, -3.02, CON, 0, 'dnsew');
  }
  box(H0, H1, A, B, -6.9, -3, CON, 0, 'ew');
  for (const [a, c, sg] of [
    [H0 - 0.04, H0, 'w'],
    [H1, H1 + 0.04, 'e'],
  ])
    b.box(a, c, A, B, -5.9, -4.4, GLASS, 4, sg, [1.5, 1.6, 0.9, 0.95]);
  solid(H0, H1, A, B, -6.9, -3.06);
  for (const v of [
    [5.6, 12.7],
    [-12.7, -6.6],
  ]) {
    addBox(-248.22, -247.9, ...v, -6.4, -2);
    addBox(-309.6, -309.28, ...v, -6.4, -2);
  } // back of the side stairs' landings: nothing behind but a closed room
  {
    const P = oct(5.25);
    for (let i = 0; i < 8; i++) {
      const p = P[i],
        q = P[(i + 1) % 8],
        a = ((i + 1) / 8) * 6.28319,
        n = [-Math.cos(a), 0, -Math.sin(a)];
      b.quad([p[0], -6.9, p[1]], [q[0], -6.9, q[1]], [q[0], -2.9, q[1]], [p[0], -2.9, p[1]], n, '#8f8c86');
    }
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * 6.28319,
        c = Math.cos(a),
        s = Math.sin(a);
      b.quad(
        [CC + c * 3.75, -7.35, DV + s * 3.75],
        [CC + c * 4.75, -7.1, DV + s * 4.75],
        [CC + c * 4.75, -2.6, DV + s * 4.75],
        [CC + c * 4.35, -2.6, DV + s * 4.35],
        [-s, 0, c],
        CON2,
      );
      b.quad(
        [CC + c * 3.75, -7.35, DV + s * 3.75],
        [CC + c * 4.75, -7.1, DV + s * 4.75],
        [CC + c * 4.75, -2.6, DV + s * 4.75],
        [CC + c * 4.35, -2.6, DV + s * 4.35],
        [s, 0, -c],
        CON2,
      );
      b.beam([CC + c * 3.75, -7.35, DV + s * 3.75], [CC + c * 4.35, -2.6, DV + s * 4.35], 0.12, '#d3d0c8');
    }
  }
  for (const s of [-1, 1]) {
    const [v0, v1, o] = s < 0 ? [N, A, N] : [B, S, S],
      f = s < 0 ? 'n' : 's',
      fi = s < 0 ? 's' : 'n',
      z = (a, c) => (s < 0 ? [o + a, o + c] : [o - c, o - a]);
    // walkway on top, and the finned rooms under it
    const tops = [
      [-312, -297, -3.2, -3],
      [-297, H0, -3, -3],
      [H1, -261, -3, -3],
      [-261, -246, -3, -3.5],
      [-246, -245.5, -3.5, -3.5],
    ];
    for (const [a, c, ya, yc] of tops)
      b.quad(
        [a, ya, v0],
        [c, yc, v0],
        [c, yc, v1],
        [a, ya, v1],
        up,
        a === -312 || c >= -246 ? '#a5a6aa' : LIGHT,
        1,
      );
    box(L0, L1, v0, v1, -7.7, -3.05, CON, 0, 'dns');
    box(L0, L1, ...z(-0.03, 0.02), -6.85, -3.95, GLASS, 2, f);
    box(L0, L1, v0, v1, -6.6, -4.2, GLASS, 4, fi, [2.4, 1.6, 0.9, 0.9]);
    for (let u = L0 + 0.6; u < L1; u += 1.29)
      b.box(u - 0.13, u + 0.13, ...z(-0.5, 0.1), -6.95, -3.85, CON2, 0, s < 0 ? 'new' : 'sew');
    box(L0 - 6.4, L1 + 6.4, ...z(-0.62, 0.3), -3.85, -2.72, CON2, 0, 'udnsew');
    box(L0, L1, ...z(-0.62, 0.3), -7.75, -6.95, CON2, 0, 'udnsew');
    for (let u = L0 - 6.2; u < L1 + 6.2; u += 2.1) {
      const q = z(0.02, 0.05);
      b.box(u + 0.04, u + 2.06, ...q, -2.72, -1.85, '#c5dde0', 2, 'udns');
      b.box(u - 0.03, u + 0.03, ...z(0, 0.08), -2.72, -1.8, '#c9cdce', 0, 'unsew');
    }
    solid(L0 - 6.5, L1 + 6.5, ...z(0, 0.3), -3.1, -1.8);
    // the open gallery: floor slab, long parapet, dark glass set back, red wall glimpsed behind
    box(L0, L1, v0, v1, -11.1, -10.45, CON, 0, 'udns');
    for (const q of [z(-0.35, 0), s < 0 ? [A - 0.05, A + 0.3] : [B - 0.3, B + 0.05]])
      box(L0, L1, ...q, -11.15, -9.35, CON2, 0, 'udnsew');
    box(L0, L1, ...z(2.0, 2.1), -10.45, -7.7, GLASS, 4, 'ns', [2.75, 2.2, 0.94, 0.96]);
    box(CC - 10.5, CC + 10.5, ...z(-1.15, -0.3), -10.75, -8.8, CON2, 0, 'udnsew');
    solid(L0, L1, ...(s < 0 ? [N - 0.4, A + 0.3] : [B - 0.3, S + 0.4]), -11.15, -3.06);
    for (const [w0, w1] of [
      [L0 - 20.5, L0],
      [L1, L1 + 26],
    ]) {
      b.box(w0, w1, ...z(-0.03, 0.02), -11.15, -2.8, CON, 0, f);
      b.box(w0, w1, ...z(-0.06, 0), -6.85, -3.95, GLASS, 2, f);
      b.box(w0, w1, ...z(-0.06, 0), -9.3, -7.75, GLASS, 2, f);
      for (let u = w0 + 0.4; u < w1; u += 2.58)
        b.box(u - 0.17, u + 0.17, ...z(-0.5, 0.1), -6.95, -3.85, CON2, 0, s < 0 ? 'new' : 'sew');
      for (let u = w0 + 3; u < w1; u += 7.2)
        b.box(u - 0.3, u + 0.3, ...z(-0.35, 0.1), -9.4, -7.7, CON, 0, s < 0 ? 'new' : 'sew');
      for (const [y0, y1, d] of [
        [-3.85, -2.72, -0.62],
        [-7.75, -6.95, -0.62],
        [-11.15, -9.35, -0.42],
      ])
        b.box(w0, w1, ...z(d, 0.1), y0, y1, CON2, 0, 'udnsew');
    }
    for (const d of [9.9, 13.2, 26.2])
      for (const g of [-1, 1])
        for (const [p, y1] of [
          [z(0.15, 0.95), -7.7],
          [s < 0 ? [A - 1, A - 0.3] : [B + 0.3, B + 1], -7.7],
        ]) {
          const u = CC + g * d;
          b.box(u - 0.38, u + 0.38, ...p, -16, y1, CON, 0, 'nsew');
          addBox(u - 0.38, u + 0.38, ...p, -16, -11.1);
        }
    for (const g of [-1, 1]) {
      const u = CC + g * 20;
      b.box(u - 4.5, u + 4.5, ...z(-0.42, -0.36), -11.1, -11.0, '#e0b12f', 0, f);
      b.box(u - 1.1, u + 1.1, ...z(-0.46, -0.38), -10.6, -10.0, '#e8b92e', 0, f);
    }
  }
  box(L0, L1, N - 0.3, N + 0.35, -3.86, -3.85, CON);

  // ---- the dome: sloping glass between white ribs under a round cap, in a ring of plants ----
  {
    const K = 24,
      P = (r, a, y) => [CC + Math.cos(a) * r, y, DV + Math.sin(a) * r];
    b.drum(CC, DV, 6.3, 6.3, -3, -2.75, 32, DK, 0, false);
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * 6.28319,
        c = ((i + 1) / 32) * 6.28319;
      b.quad(P(6.3, a, -2.75), P(6.3, c, -2.75), P(5, c, -2.75), P(5, a, -2.75), up, SOIL, 5);
    }
    b.drum(CC, DV, 5.05, 4.95, -3, -2.35, 32, CON2, 0, false);
    addBox(CC - 4.9, CC + 4.9, DV - 4.9, DV + 4.9, -3, 0.6);
    addBox(CC - 6, CC + 6, DV - 3, DV + 3, -3, -1.9);
    addBox(CC - 3, CC + 3, DV - 6, DV + 6, -3, -1.9);
    for (let i = 0; i < K; i++) {
      const a = (i / K) * 6.28319,
        c = ((i + 1) / K) * 6.28319,
        m = (a + c) / 2,
        q = [P(4.95, a, -2.35), P(4.95, c, -2.35), P(1.7, c, -0.4), P(1.7, a, -0.4)],
        n = [Math.cos(m) * 0.51, 0.86, Math.sin(m) * 0.51];
      b.quad(...q, n, '#a5c6d2', 8);
      b.quad(
        ...q,
        n.map((z) => -z),
        '#c4dde4',
        8,
      );
      b.beam(P(4.97, a, -2.31), P(1.72, a, -0.36), 0.11, WHITE);
      b.leaf(CC + Math.cos(m) * 5.65, DV + Math.sin(m) * 5.65, -2.85, 0.34 + R() * 0.2, G[(R() * 5) | 0]);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 1.5708,
        c = ((i + 1) / 4) * 1.5708;
      b.drum(
        CC,
        DV,
        Math.cos(a) * 1.75,
        Math.cos(c) * 1.75,
        -0.4 + Math.sin(a) * 1.15,
        -0.4 + Math.sin(c) * 1.15,
        20,
        '#e6e8e6',
        0,
        false,
      );
    }
  }
  for (const [u, v] of [
    [-272.6, 8.4],
    [-271.2, 8.8],
    [-269.8, 8.4],
    [-287, 8.6],
    [-288.5, 9],
  ]) {
    const y = -3;
    b.box(u - 0.3, u + 0.3, v - 0.3, v + 0.3, y + 0.38, y + 0.46, '#c8402c', 0, 'udnsew');
    b.box(u - 0.3, u + 0.3, v + 0.24, v + 0.32, y + 0.46, y + 0.95, '#c8402c', 0, 'udnsew');
    for (const a of [-0.26, 0.22]) b.box(u + a, u + a + 0.05, v - 0.26, v + 0.26, y, y + 0.38, '#8d9295');
    addBox(u - 0.3, u + 0.3, v - 0.3, v + 0.3, y, y + 0.9);
  }
  bs(-286.5, -279, 8, 9.6, -3, -2.5, '#94795c', 6);
  b.box(-286.4, -267.2, -17.3, -12.4, 1.0, 1.36, '#eceae5', 0, 'udnsew');
  for (const u of [-284.8, -279.3, -274.3, -268.8])
    for (const v of [-16.3, -13.4]) {
      b.drum(u, v, 0.24, 0.24, -3, 1.02, 14, '#e4e2dc');
      addBox(u - 0.24, u + 0.24, v - 0.24, v + 0.24, -3, 1);
    }
  for (const u of [-282, -276.8, -271.5]) {
    b.box(u - 1.7, u + 1.7, -15.3, -14.3, -2.62, -2.5, '#94795c', 6, 'udnsew');
    b.box(u - 1.4, u + 1.4, -15.1, -14.5, -3, -2.62, CON);
    addBox(u - 1.7, u + 1.7, -15.3, -14.3, -3, -2.5);
  }
  add(b, 'Transportation Centre');

  // ---- forecourts: the south booth with its sign and flags, planted wedge, north beds, buses ----
  const g = new Batch(true),
    gy = (u, v) => terrain(...toXZ(u, v)),
    w = new Batch();
  const bed = (a, c, d, e, h, hedge) => {
    const y = Math.max(gy(a, d), gy(c, d), gy(a, e), gy(c, e)) + h;
    g.box(a, c, d, e, y - 2.5, y, CON2);
    addBox(a, c, d, e, y - 2.5, y + (hedge ? 0.6 : 0));
    if (hedge) g.box(a + 0.25, c - 0.25, d + 0.25, e - 0.25, y, y + 0.55, '#4c6336', 5, 'unsew');
    else {
      g.box(a + 0.2, c - 0.2, d + 0.2, e - 0.2, y, y + 0.02, SOIL, 5, 'u');
      const n = Math.max(2, (((c - a) * (e - d)) / 1.7) | 0);
      for (let i = 0; i < n; i++)
        g.leaf(
          a + 0.55 + R() * Math.max(0, c - a - 1.1),
          d + 0.55 + R() * Math.max(0, e - d - 1.1),
          y - 0.06,
          0.32 + R() * 0.3,
          G[(R() * 5) | 0],
        );
    }
  };
  {
    const u0 = -281.4,
      u1 = -272.8,
      v0 = 31.8,
      v1 = 40.4,
      yt = -13.5,
      yb = -17.6;
    g.box(u0 + 0.9, u1 - 0.9, v0 + 0.6, v1 - 0.7, yb, yt - 1, '#7d8f86', 4, 'nsew', [4.2, 2.3, 0.95, 0.8]);
    g.box(u0, u1, v0, v1, yt - 1.1, yt, CON, 0, 'udnsew');
    g.box(u0 + 0.4, u1 - 0.4, v0 + 0.4, v1 - 0.4, yt, yt + 0.02, '#8b8783', 3, 'u');
    addBox(u0 + 0.9, u1 - 0.9, v0 + 0.6, v1 - 0.7, yb, yt);
    g.box(u0 + 0.9, u1 - 0.9, v1 - 0.72, v1 - 0.66, -15.9, yt - 1.15, '#6fa493', 2, 's');
    for (const u of [u0 + 0.75, u1 - 1.15])
      g.box(u, u + 0.4, v1 - 0.8, v1 - 0.45, yb, yt - 1.1, '#26292b', 0, 'nsew');
    g.box(u0 + 0.25, u0 + 2.2, v1 - 0.05, v1 + 0.12, yt - 1.12, yt + 0.35, '#b3202c', 0, 'udnsew');
    for (const [k, r, x, y] of [
      [0, 0.24, 0, -0.13],
      [1, 0.1, -0.3, 0.14],
      [2, 0.1, -0.11, 0.28],
      [3, 0.1, 0.11, 0.28],
      [4, 0.1, 0.3, 0.14],
    ])
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.2832,
          c = ((i + 1) / 10) * 6.2832,
          o = [u0 + 1.22 + x, yt - 0.4 + y, v1 + 0.13];
        g.tri(
          o,
          [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r * (k ? 1.25 : 0.85), o[2]],
          [o[0] + Math.cos(c) * r, o[1] + Math.sin(c) * r * (k ? 1.25 : 0.85), o[2]],
          [0, 0, 1],
          C('#fff'),
          0,
        );
      }
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 96;
    const x = cv.getContext('2d');
    x.fillStyle = '#2d2b29';
    x.font = '600 62px "Bricolage Grotesque", sans-serif';
    x.textBaseline = 'middle';
    x.letterSpacing = '5px';
    const tw = x.measureText('SIMON FRASER UNIVERSITY').width;
    x.setTransform(Math.min(1, 1010 / tw), 0, 0, 1, 4, 0);
    x.fillText('SIMON FRASER UNIVERSITY', 0, 50);
    const tx = new THREE.CanvasTexture(cv);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    const sg = new THREE.Mesh(
        new THREE.PlaneGeometry(5.7, 0.53),
        new THREE.MeshLambertMaterial({
          map: tx,
          transparent: true,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      ),
      [sx, sz] = toXZ(u0 + 5.45, v1 + 0.012);
    sg.position.set(sx, yt - 0.55, sz);
    sg.rotation.y = (-13.3 * Math.PI) / 180;
    scene.add(sg);
    for (const [d, e] of [
      [u0 - 3.3, u0 + 0.3],
      [u1 - 0.3, u1 + 3.3],
    ]) {
      const y = gy((d + e) / 2, 30.7);
      g.box(d, e, 30.1, 31.4, y - 1.5, yt - 0.42, CON);
      addBox(d, e, 30.1, 31.4, y - 1.5, yt - 0.42);
    }
    for (const [d, e] of [
      [u0 - 2.8, u0 - 0.3],
      [u1 + 0.3, u1 + 2.8],
    ]) {
      for (let i = 0; i < 6; i++) {
        const y = gy((d + e) / 2, 32.4 + i * 0.42) + 0.05;
        g.box(d, e, 32.2 + i * 0.42, 32.62 + i * 0.42, y - 0.5, y, CON2);
      }
      for (const u of [d, e]) g.beam([u, gy(u, 32) + 0.95, 32], [u, gy(u, 35) + 0.9, 35], 0.05, '#c9cdce');
    }
    for (const u of [-286.9, -267.6]) {
      const v = 29.2,
        y = gy(u, v);
      g.beam([u, y - 0.2, v], [u, y + 2.3, v], 0.12, '#6b5a48');
      for (const [a, c, h, r] of [
        [0, 0, 2.2, 1],
        [0.5, 0.3, 1.8, 0.75],
        [-0.5, -0.2, 1.9, 0.8],
      ])
        g.leaf(u + a, v + c, y + h, r, '#6f8f45');
      addTrunk(...toXZ(u, v), 0.16);
    }
    {
      const u = -277.1,
        v = 53,
        y = gy(u, v);
      g.box(u - 0.3, u + 0.3, v - 0.03, v + 0.03, y + 0.35, y + 2.1, '#e8a92e', 0, 'udnsew');
      for (let k = 0; k < 4; k++)
        for (const s of [-1, 1]) {
          const y0 = y + 0.42 + k * 0.42,
            q = [
              [u, y0 + 0.24, v + 0.035],
              [u + s * 0.28, y0, v + 0.035],
              [u + s * 0.28, y0 + 0.18, v + 0.035],
              [u, y0 + 0.42, v + 0.035],
            ];
          g.quad(...q, [0, 0, 1], '#1b1b1b');
        }
      g.beam([u, y - 0.2, v], [u, y + 0.4, v], 0.07, '#8a8f92');
      addBox(u - 0.3, u + 0.3, v - 0.05, v + 0.05, y, y + 2);
    }
    // three Canadian flags: 2:1, red bars a quarter each, eleven-point leaf
    const fc = document.createElement('canvas');
    fc.width = 1024;
    fc.height = 512;
    const fx2 = fc.getContext('2d');
    fx2.scale(1024 / 9600, 512 / 4800);
    fx2.fillStyle = '#d80621';
    fx2.fillRect(0, 0, 9600, 4800);
    fx2.fillStyle = '#ffffff';
    fx2.fill(
      new Path2D(
        'm2400 0h4800v4800h-4800zm2490 4430-45-863a95 95 0 0 1 111-98l859 151-116-320a65 65 0 0 1 20-73l941-762-212-99a65 65 0 0 1-34-79l186-572-542 115a65 65 0 0 1-73-38l-105-247-423 454a65 65 0 0 1-111-57l204-1052-327 189a65 65 0 0 1-91-27l-332-652-332 652a65 65 0 0 1-91 27l-327-189 204 1052a65 65 0 0 1-111 57l-423-454-105 247a65 65 0 0 1-73 38l-542-115 186 572a65 65 0 0 1-34 79l-212 99 941 762a65 65 0 0 1 20 73l-116 320 859-151a95 95 0 0 1 111 98l-45 863z',
      ),
      'evenodd',
    );
    const ft = new THREE.CanvasTexture(fc);
    ft.colorSpace = THREE.SRGBColorSpace;
    ft.anisotropy = 8;
    const fm = new THREE.MeshLambertMaterial({ map: ft, side: THREE.DoubleSide }),
      flags = [];
    [-280.3, -277.1, -273.9].forEach((u, i) => {
      const y = gy(u, 28),
        n = 12,
        p = [],
        uv = [],
        id = [];
      g.drum(u, 28, 0.07, 0.04, y, -6.4, 8, WHITE);
      addBox(u - 0.1, u + 0.1, 27.9, 28.1, y, y + 3);
      for (let k = 0; k <= n; k++)
        for (const yy of [0, 1]) {
          p.push(0, yy, 0);
          uv.push(k / n, yy);
          if (k < n && !yy) {
            const v = k * 2;
            id.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
          }
        }
      const ge = new THREE.BufferGeometry();
      ge.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      ge.setIndex(id);
      const m = new THREE.Mesh(ge, fm),
        [fx, fz] = toXZ(u, 28);
      m.position.set(fx, -7.85, fz);
      m.rotation.y = -0.25;
      m.frustumCulled = false;
      scene.add(m);
      flags.push([ge, i]);
    });
    world.update.push((t) => {
      for (const [ge, i] of flags) {
        const q = ge.attributes.position;
        for (let k = 0; k <= 12; k++) {
          const s = k / 12,
            z = Math.sin(t * 3.1 - s * 5 + i * 1.7) * 0.16 * s,
            dr = -s * s * 0.22;
          for (const j of [0, 1]) q.setXYZ(k * 2 + j, s * 2.6, j * 1.3 + dr, z);
        }
        q.needsUpdate = true;
        ge.computeVertexNormals();
      }
    });
  }
  {
    const poly = (pts, h, top, kind) => {
      const r = pts.flatMap(([u, v]) => toXZ(u, v)),
        y = Math.max(...pts.map(([u, v]) => gy(u, v))) + h;
      w.extrude(r, [], y - 2.5, y, CON2, 0, null, top);
      addPoly(
        r.map((q) => q * 10),
        y - 2.5,
        y,
        '',
      );
      const n = kind,
        U0 = Math.min(...pts.map((p) => p[0])),
        U1 = Math.max(...pts.map((p) => p[0])),
        V2 = Math.min(...pts.map((p) => p[1])),
        V3 = Math.max(...pts.map((p) => p[1]));
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length,
        cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      let k = 0;
      for (let i = 0; i < 400 && k < n; i++) {
        const u = U0 + R() * (U1 - U0),
          v = V2 + R() * (V3 - V2);
        let inn = true;
        for (let a = 0; a < pts.length; a++) {
          const [p0, q0] = pts[a],
            [p1, q1] = pts[(a + 1) % pts.length],
            l = Math.hypot(p1 - p0, q1 - q0),
            d = ((p1 - p0) * (v - q0) - (q1 - q0) * (u - p0)) / l,
            dc = ((p1 - p0) * (cy - q0) - (q1 - q0) * (cx - p0)) / l;
          if (d * Math.sign(dc) < 0.45) inn = false;
        }
        if (inn) {
          g.leaf(u, v, y - 0.06, 0.26 + R() * 0.26, G[(R() * 5) | 0]);
          k++;
        }
      }
    };
    poly(
      [
        [-280.8, 42.2],
        [-273.4, 42.2],
        [-276.5, 47.8],
        [-277.7, 47.8],
      ],
      0.5,
      SOIL,
      26,
    );
    poly(
      [
        [-278.5, 49.2],
        [-275.9, 49.2],
        [-277, 51.4],
        [-277.5, 51.4],
      ],
      0.18,
      SOIL,
      8,
    );
  }
  for (const s of [
    [-286.4, -282.4, 21, 26.4],
    [-282.4, -279.4, 24.4, 26.4],
    [-272.2, -268.2, 21, 26.4],
    [-274.8, -272.2, 24.4, 26.4],
  ])
    bed(...s, 0.45, true);
  for (const s of [
    [-286.2, -282.2, -28.7, -22.8],
    [-282.2, -279.2, -28.7, -27.1],
    [-272.2, -268.1, -28.7, -22.8],
    [-275, -272.2, -28.7, -27.1],
    [-275, -271.4, -34.5, -31],
    [-282, -279, -34.5, -31],
    [-272.2, -269.8, -41, -36.6],
    [-273.6, -272, -46, -41.6],
  ])
    bed(...s, 0.42);
  for (const [u, v, r] of [
    [-277.1, 22.5, 0],
    [-277.3, -23.5, 0],
    [-276.6, -38, 1],
  ]) {
    const y = gy(u, v),
      a = r ? 0.28 : 1.1,
      c = r ? 1.1 : 0.28;
    g.box(u - a, u + a, v - c, v + c, y + 0.38, y + 0.47, '#94795c', 6, 'udnsew');
    g.box(u - a * 0.7, u + a * 0.7, v - c * 0.7, v + c * 0.7, y - 0.3, y + 0.38, CON2);
    addBox(u - a, u + a, v - c, v + c, y, y + 0.5);
  }
  for (let i = 0; i < 3; i++) {
    const y = gy(-277.2, -29) + 0.02;
    g.box(-279.2, -275, -29.6 + i * 0.45, -29.15 + i * 0.45, y - 0.3, y + 0.01 * i, '#d6d3ca');
  }
  for (const [p, q, side] of [
    [[-297, 53.6], [-295.3, 58.2], 1],
    [[-295, 58.9], [-293, 63.6], 1],
    [[-258, 51.2], [-259.3, 57.3], -1],
    [[-259.5, 58], [-261.6, 64], -1],
  ]) {
    const du = q[0] - p[0],
      dv = q[1] - p[1],
      l = Math.hypot(du, dv),
      f = [du / l, dv / l],
      n = [f[1] * side, -f[0] * side],
      P = (a, c, y) => [p[0] + f[0] * a + n[0] * c, y, p[1] + f[1] * a + n[1] * c],
      y = Math.max(gy(...p), gy(...q)) + 2.65,
      T = '#34393c';
    g.quad(
      P(-0.2, -0.2, y + 0.05),
      P(l + 0.2, -0.2, y + 0.05),
      P(l + 0.2, 2, y + 0.05),
      P(-0.2, 2, y + 0.05),
      [0, 1, 0],
      '#7f9a9b',
      2,
    );
    g.quad(P(-0.2, -0.2, y), P(l + 0.2, -0.2, y), P(l + 0.2, 2, y), P(-0.2, 2, y), [0, -1, 0], '#8fa9aa', 2);
    for (const c of [-0.2, 2]) g.beam(P(-0.2, c, y), P(l + 0.2, c, y), 0.13, T);
    for (const a of [-0.2, l / 2, l + 0.2]) g.beam(P(a, -0.2, y), P(a, 2, y), 0.1, T);
    for (const a of [0.1, l - 0.1])
      for (const c of [0, 1.8]) {
        const w = P(a, c, 0);
        g.beam([w[0], gy(w[0], w[2]) - 0.2, w[2]], [w[0], y, w[2]], 0.1, T);
        addBox(w[0] - 0.06, w[0] + 0.06, w[2] - 0.06, w[2] + 0.06, y - 3, y);
      }
    const a0 = P(0.8, 0.35, 0),
      a1 = P(l - 0.8, 0.35, 0),
      yb = gy((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    g.beam([a0[0], yb + 0.22, a0[2]], [a1[0], yb + 0.22, a1[2]], 0.46, CON2);
    for (let t = 0.1; t < 1; t += 0.2) {
      const x = a0[0] + (a1[0] - a0[0]) * t,
        z = a0[2] + (a1[2] - a0[2]) * t;
      addBox(x - 0.35, x + 0.35, z - 0.35, z + 0.35, yb - 0.3, yb + 0.45);
    }
  }
  for (const [a0, a1, b0, b1, v0, v1] of [
    [-304.5, -300.3, -298.6, -294.2, 33, 66],
    [-254.4, -249.2, -257.4, -251, 33, 66],
  ])
    for (let i = 0; i < 95; i++) {
      const t = R(),
        v = v0 + (v1 - v0) * t,
        lo = a0 + (b0 - a0) * t,
        hi = a1 + (b1 - a1) * t,
        u = lo + (hi - lo) * R(),
        r = 0.4 + R() * 0.5;
      g.leaf(
        u,
        v,
        gy(u, v) - 0.12,
        r,
        ['#5f7c3b', '#6f8f45', '#86995a', '#4f6b35', '#8a7a9a'][Math.min(4, (R() * 4.4) | 0)],
      );
    }
  {
    const y = gy(-280.9, -52.2);
    g.box(-281.08, -280.72, -52.3, -52.1, y - 0.2, y + 3.5, '#3f9a45', 0, 'unsew');
    g.box(-281.3, -281.1, -52.3, -52.1, y + 2.2, y + 3.5, '#24568f', 0, 'udnsew');
    addBox(-281.1, -280.7, -52.3, -52.1, y, y + 3);
  }
  // bay signs, and posts, glass and a long bench under the platform canopy
  for (const [u, v] of [[-262.2, -47.6]]) {
    const y = gy(u, v);
    g.box(u - 0.04, u + 0.04, v - 0.04, v + 0.04, y - 0.2, y + 3.1, '#c9cdce');
    g.box(u - 0.05, u + 0.05, v - 0.24, v + 0.24, y + 2.35, y + 3.1, '#24568f', 0, 'udnsew');
    g.box(u - 0.055, u + 0.055, v - 0.24, v + 0.24, y + 2.2, y + 2.35, '#e9b92f', 0, 'udnsew');
    addBox(u - 0.06, u + 0.06, v - 0.06, v + 0.06, y, y + 3);
  }
  {
    const p = [-278, -53.2],
      q = [-288.2, -28.6],
      n = 7,
      at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    for (let i = 0; i < n; i++) {
      const [u, v] = at(i / (n - 1)),
        y = gy(u, v);
      g.box(u - 0.1, u + 0.1, v - 0.1, v + 0.1, y - 0.3, -12.95, '#5b6165', 0, 'nsew');
      addBox(u - 0.1, u + 0.1, v - 0.1, v + 0.1, y, y + 2.5);
      if (i && i % 2 === 0) {
        const [a, c] = at((i - 0.85) / (n - 1)),
          [d, e] = at((i - 0.15) / (n - 1)),
          y0 = gy(a, c),
          y1 = gy(d, e);
        g.beam([a, y0 + 0.45, c], [d, y1 + 0.45, e], 0.42, '#94795c', 6);
        g.quad(
          [a + 0.45, y0 + 0.2, c + 0.2],
          [d + 0.45, y1 + 0.2, e + 0.2],
          [d + 0.45, y1 + 2.2, e + 0.2],
          [a + 0.45, y0 + 2.2, c + 0.2],
          [0.92, 0, 0.38],
          '#9db7c4',
          2,
        );
        g.quad(
          [a + 0.45, y0 + 0.2, c + 0.2],
          [d + 0.45, y1 + 0.2, e + 0.2],
          [d + 0.45, y1 + 2.2, e + 0.2],
          [a + 0.45, y0 + 2.2, c + 0.2],
          [-0.92, 0, -0.38],
          '#9db7c4',
          2,
        );
      }
    }
  }
  add(g, 'Entrance forecourts');
  add(w, 'Entrance planting');

  // ---- buses at the bays ----
  const bus = (u, v, deg, L, label) => {
    const q = new Batch(),
      hw = 1.28,
      B2 = (x0, x1, y0, y1, col, k = 0, f = 'unsew', o = 0) =>
        q.box(x0, x1, -hw - o, hw + o, y0, y1, col, k, f);
    B2(0, L, 0.38, 3.12, '#eceeee');
    B2(0.25, L - 0.25, 3.12, 3.3, '#d5d8d9');
    B2(-0.012, L + 0.012, 0.38, 1.18, '#24568f', 0, 'nsew', 0.012);
    B2(-0.016, L + 0.016, 1.18, 1.27, '#e9b92f', 0, 'nsew', 0.016);
    B2(0.5, L - 0.12, 1.5, 2.62, '#171c20', 2, 'ns', 0.02);
    for (let x = 2; x < L - 1.5; x += 1.55) B2(x, x + 0.07, 1.5, 2.62, '#2c3236', 0, 'ns', 0.03);
    q.box(L, L + 0.03, -1.14, 1.14, 1.15, 2.6, '#171c20', 2, 'udnse');
    q.box(L, L + 0.04, -0.95, 0.95, 2.68, 3.0, '#15181a', 0, 'e');
    for (const s of [-1, 1]) {
      q.box(L, L + 0.04, s * 0.95 - 0.16, s * 0.95 + 0.16, 0.6, 0.82, '#fff7dd', 0, 'e');
      q.box(-0.03, 0, s * 0.98 - 0.12, s * 0.98 + 0.12, 0.9, 1.2, '#b8291f', 0, 'w');
    }
    q.box(-0.02, 0, -0.95, 0.95, 1.6, 2.5, '#171c20', 2, 'w');
    for (const x of [L - 1.1, L * 0.5])
      q.box(x - 0.62, x + 0.62, hw + 0.02, hw + 0.045, 0.42, 2.55, '#20262a', 2, 's');
    for (const x of L > 14 ? [2.3, L * 0.52, L - 2.6] : [2.6, L - 2.6])
      for (const s of [-1, 1])
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * 6.2832,
            c = ((i + 1) / 12) * 6.2832,
            z = s * (hw + 0.03);
          q.tri(
            [x, 0.48, z],
            [x + Math.cos(a) * 0.48, 0.48 + Math.sin(a) * 0.48, z],
            [x + Math.cos(c) * 0.48, 0.48 + Math.sin(c) * 0.48, z],
            [0, 0, s],
            C('#17191b'),
            0,
          );
          q.tri(
            [x, 0.48, z + s * 0.01],
            [x + Math.cos(a) * 0.24, 0.48 + Math.sin(a) * 0.24, z + s * 0.01],
            [x + Math.cos(c) * 0.24, 0.48 + Math.sin(c) * 0.24, z + s * 0.01],
            [0, 0, s],
            C('#8d9295'),
            0,
          );
        }
    if (L > 14)
      for (let i = 0; i < 5; i++)
        B2(L * 0.43 + i * 0.22, L * 0.43 + i * 0.22 + 0.12, 0.4, 3.16, '#2a2e31', 0, 'unsew', 0.03);
    B2(0, L, 0.3, 0.4, '#1d2022', 0, 'dnsew', -0.1);
    const a = ((deg + 13.3) * Math.PI) / 180,
      [x, z] = toXZ(u, v),
      dx = Math.cos(a),
      dz = Math.sin(a),
      y0 = terrain(x, z),
      y1 = terrain(x + dx * L, z + dz * L),
      m = q.mesh(world.mat);
    m.matrixAutoUpdate = true;
    m.position.set(x, y0 + 0.02, z);
    m.rotation.set(0, -a, Math.atan2(y1 - y0, L), 'YXZ');
    scene.add(m);
    m.updateMatrix();
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 42;
    const c = cv.getContext('2d');
    c.fillStyle = '#101314';
    c.fillRect(0, 0, 256, 42);
    c.fillStyle = '#ffb52e';
    c.font = '700 27px "Bricolage Grotesque", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, 128, 22, 246);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.3), new THREE.MeshBasicMaterial({ map: t }));
    d.position.set(L + 0.05, 2.84, 0);
    d.rotation.y = Math.PI / 2;
    m.add(d);
    const r = [
      [0, -hw],
      [L, -hw],
      [L, hw],
      [0, hw],
    ].flatMap(([p, s]) => [(x + dx * p - dz * s) * 10, (z + dz * p + dx * s) * 10]);
    addPoly(r, Math.min(y0, y1), Math.max(y0, y1) + 3.1, '');
  };
  for (const [u, v, d, L, l] of world.buses) bus(u, v, d, L, l);
}
