// Education Building, the plaza beside it and the sunken pond court below the Academic Quadrangle.
// Plan from the 2025 aerial photo, levels from the LiDAR scan. Cladding checked by eye against Nov 2022 visitor panoramas and Jul 2024 / May 2023 Street View, after the 2021 renovation.
import * as THREE from 'three';
import { addBox, toXZ, PONDROW } from './util.js';
import { Batch } from './mat.js';

const CON = '#aea89c',
  LITE = '#beb8ad',
  DARK = '#8b857a',
  GRAV = '#8d867d',
  CHAR = '#666563',
  BRZ = '#918b82',
  WHITE = '#d9d6cd',
  SOIL = '#4d4030',
  GL = ['#43545c', '#4d5f68', '#394950', '#5a6d76'],
  BLIND = '#d5dad8',
  FR = '#2f3335',
  RAILC = '#6f767a',
  G = ['#4f7038', '#5f7f3d', '#466434', '#6b8b45'];
export function buildEducation(scene, world, add, R, rail) {
  const b = new Batch(true),
    LOW = -16;
  const side = (k, u0, u1, v0, v1) => {
    const ns = k === 'n' || k === 's',
      at = k === 'n' ? v0 : k === 's' ? v1 : k === 'w' ? u0 : u1,
      o = k === 'n' || k === 'w' ? -1 : 1;
    return {
      S: ns ? [u0, u1] : [v0, v1],
      f: (s0, s1, d0, d1, y0, y1, col, kind = 0, f = 'udnsew') => {
        const p = at + o * d0,
          q = at + o * d1,
          l = Math.min(p, q),
          h = Math.max(p, q);
        ns ? b.box(s0, s1, l, h, y0, y1, col, kind, f) : b.box(l, h, s0, s1, y0, y1, col, kind, f);
      },
    };
  };
  const roof = (u0, u1, v0, v1, y, sides = 'nsew') => {
    b.box(u0, u1, v0, v1, y - 0.16, y - 0.14, GRAV, 3, 'u');
    for (const c of sides) {
      const q = side(c, u0, u1, v0, v1);
      q.f(q.S[0], q.S[1], -0.3, 0.02, y - 0.22, y, '#8f9092');
    }
  };
  // one storey: cladding above and below a long window, vertical panel joints
  const band = (r, top, faces, col, low = top - 3.7, hi = 1.15, w = 1.45) => {
    for (const [k, a, c] of faces) {
      const q = side(k, ...r),
        s0 = a ?? q.S[0],
        s1 = c ?? q.S[1],
        n = Math.max(1, Math.round((s1 - s0) / 2.6)),
        p = (s1 - s0) / n,
        F = q.f;
      F(s0, s1, -0.5, 0, top - hi, top, col);
      F(s0, s1, -0.5, 0, low, top - hi - w, col);
      for (let i = 0; i < n; i++) {
        const x = s0 + i * p,
          bl = R() < 0.4;
        F(x, x + p, -0.5, -0.3, top - hi - w, top - hi, bl ? BLIND : GL[(R() * 4) | 0], bl ? 0 : 2, k);
        F(x - 0.045, x + 0.045, -0.35, -0.22, top - hi - w, top - hi, FR, 0, 'nsew');
        F(x - 0.012, x + 0.012, -0.02, 0.012, top - hi, top - 0.22, '#33363a', 0, k);
        F(x - 0.012, x + 0.012, -0.02, 0.012, low, top - hi - w, '#33363a', 0, k);
      }
    }
  };
  const solid = (u0, u1, v0, v1, y1, y0 = LOW) => addBox(u0, u1, v0, v1, y0, y1),
    core = (u0, u1, v0, v1, y, col = DARK) => {
      b.box(u0, u1, v0, v1, LOW, y, col, 0, 'nsew');
      solid(u0, u1, v0, v1, y);
    };
  const leaves = (u0, u1, v0, v1, y, n, r = 0.4) => {
    for (let i = 0; i < n; i++)
      b.leaf(
        u0 + R() * (u1 - u0),
        v0 + R() * (v1 - v0),
        typeof y === 'function' ? 0 : y + R() * 0.15,
        r * (0.7 + R() * 0.6),
        G[(R() * 4) | 0],
      );
  };

  // plain lower walls, left open where a lower row of windows is set in
  const walls = (r, y, deep, col) => {
    for (const k of 'nsew') {
      const ns = k === 'n' || k === 's',
        S = ns ? [r[0], r[1]] : [r[2], r[3]],
        cut = (deep || [])
          .filter((q) => q[0] === k)
          .map((q) => [q[1] ?? S[0], q[2] ?? S[1]])
          .sort((a, c) => a[0] - c[0]);
      let s = S[0];
      const put = (a, c) => {
        if (c - a < 0.05) return;
        ns ? b.box(a, c, r[2], r[3], LOW, y, col, 0, k) : b.box(r[0], r[1], a, c, LOW, y, col, 0, k);
      };
      for (const [a, c] of cut) {
        put(s, a);
        s = c;
      }
      put(s, S[1]);
    }
  };
  // ---- the three long bars, the stems joining them and the low gravel roofs between ----
  const A = [7, 88, -168.5, -155.5],
    B = [6.5, 96, -131, -118.6],
    C1 = [19, 111, -104, -91.5];
  for (const [r, y, lo] of [
    [A, -2.68, -6.38],
    [B, -1.07, -4.77],
    [C1, 2.6, -1.1],
    [[35, 51.5, -183, -168.5], -2.3, -6],
    [[34, 51, -147, -131], -1.08, -4.78],
    [[34, 51.5, -118.6, -104], 2.6, -1.1],
  ]) {
    roof(...r, y);
    solid(...r, y);
    b.box(r[0] + 0.5, r[1] - 0.5, r[2] + 0.5, r[3] - 0.5, y - 1.2, y - 0.2, DARK, 0, 'nsew');
    walls(
      r,
      lo,
      r === A
        ? [['w'], ['n', 14.6, 24.5]]
        : r === B
          ? [['n', 6.5, 25], ['n', 59.5, 84], ['w']]
          : r === C1
            ? [['n', 75, 111], ['e']]
            : null,
      r === C1 ? CON : '#9a958c',
    );
    b.box(r[0] + 0.5, r[1] - 0.5, r[2] + 0.5, r[3] - 0.5, LOW, lo, DARK, 0, 'nsew');
  }
  band(A, -2.68, [['n', 7, 35], ['n', 51.5, 88], ['s', 7, 38.5], ['s', 47.5, 88], ['w'], ['e']], CHAR);
  band(A, -6.38, [['w'], ['n', 14.6, 24.5]], CON, LOW);
  b.box(39, 47.4, -168.5, -155, -2.7, -2.3, BRZ, 0, 'unsew');
  solid(39, 47.4, -155.5, -154.6, -2.3);
  b.box(39, 47.4, -155.5, -154.6, LOW, -2.4, BRZ, 0, 'unsew');
  band(B, -1.07, [['n', 6.5, 34], ['n', 51, 96], ['s', 75, 96], ['e'], ['w', -126, -118.6]], CHAR);
  band(B, -4.77, [['n', 6.5, 25], ['n', 59.5, 84], ['w']], CON, LOW);
  band(C1, 2.6, [['n', 19, 34], ['n', 51.5, 111], ['w'], ['e']], BRZ);
  band(C1, -1.1, [['n', 75, 111], ['e']], CON, LOW);
  b.box(19, 111, -91.6, -91.5, -1, 2.6, BRZ, 0, 's');
  // dark west porch of the middle bar, with its doors
  b.box(6.4, 6.5, -131, -126, -4.8, -1.07, CHAR, 0, 'wns');
  b.box(6.36, 6.42, -129.8, -127.4, -4.3, -1.9, '#1d2022', 0, 'w');
  b.box(6.33, 6.38, -129.4, -127.8, -4.3, -2.1, '#9fb0b4', 2, 'w');
  band([35, 51.5, -183, -168.5], -2.3, [['w'], ['e'], ['n', 35, 38.3], ['n', 47.7, 51.5]], BRZ, -6);
  band([34, 51, -147, -131], -1.08, [['w'], ['e'], ['n', 34, 38.5], ['n', 47.3, 51]], BRZ);
  band([34, 51.5, -118.6, -104], 2.6, [['w'], ['e'], ['n', 34, 38.5], ['n', 47.3, 51.5]], BRZ);
  for (const [r, y, f] of [
    [[25, 34, -146, -131], -4.7, [['w'], ['n']]],
    [[51, 59.5, -146, -131], -4.7, [['e'], ['n']]],
    [[29.5, 38.5, -153, -147], -4.72, [['n'], ['w']]],
    [[47.5, 53, -153, -147], -4.72, [['n'], ['e']]],
    [[38.5, 47.5, -154.6, -147], -3.3, []],
    [[10, 34, -118.6, -104], -1.07, []],
    [[10, 19, -104, -91.5], -1.07, []],
    [[51.5, 75, -118.6, -104], -1.05, [['e']]],
    [[16, 68.8, -91.5, -77], 1.43, []],
  ]) {
    roof(...r, y);
    core(...r, y - 0.2, '#9a958c');
    solid(...r, y);
    if (f.length) band(r, y, f, r[0] === 51.5 ? CON : '#a39e95');
  }
  b.box(15.9, 16, -91.5, -77, -3, 1.43, CON, 0, 'w');
  // pale panelled wall along the plaza: long low windows and a door
  {
    const F = side('w', 10, 19, -118.6, -91.5).f;
    F(-118.6, -91.5, -0.05, 0.02, -3.6, -1.07, WHITE);
    for (let v = -118.6; v < -91.6; v += 1.7) F(v - 0.012, v + 0.012, 0, 0.03, -3.5, -1.1, '#a9a69d', 0, 'w');
    for (const [p, q] of [
      [-113.4, -107.5],
      [-106, -100.4],
      [-99, -94.2],
    ]) {
      F(p - 0.12, q + 0.12, 0, 0.06, -3.12, -1.98, '#f0efe9');
      F(p, q, 0.05, 0.07, -3, -2.1, GL[2], 2, 'w');
      for (let v = p + 1.9; v < q - 0.5; v += 1.9)
        F(v - 0.04, v + 0.04, 0.05, 0.1, -3, -2.1, '#f0efe9', 0, 'nsew');
    }
    F(-117.6, -115.2, 0, 0.05, -3.48, -1.6, FR);
    F(-117.4, -115.4, 0.04, 0.07, -3.46, -1.7, GL[3], 2, 'w');
    F(-115.35, -114.2, 0.02, 0.9, -3.48, -2.9, CON);
  }
  // roof lights: glazed strips along the bars, square lanterns on the stems, boxes at the corners
  const strip = (u0, u1, v, y0, y1) => {
    const n = Math.round((u1 - u0) / 1.3);
    b.quad([u0, y1, v], [u1, y1, v], [u1, y0, v + 1.3], [u0, y0, v + 1.3], [0, 0.84, 0.54], '#9fc2c6', 2);
    for (let i = 0; i <= n; i++) {
      const u = u0 + ((u1 - u0) * i) / n;
      b.beam([u, y1 + 0.02, v], [u, y0 + 0.03, v + 1.3], 0.07, '#dfe5e4');
    }
  };
  strip(10, 38.5, -121, -1.05, -0.35);
  strip(56, 75, -121, -1.05, -0.35);
  strip(19.4, 38.3, -91.5, 1.46, 2.4);
  strip(47.8, 90, -91.5, 1.46, 2.4);
  for (const [v, y] of [
    [-164.8, -2.3],
    [-153.2, -2.3],
    [-136, -1.08],
    [-108.6, 2.6],
  ]) {
    b.box(40.8, 46, v - 1.7, v + 1.7, y - 0.1, y + 0.45, '#5c625f', 0, 'nsew');
    b.quad(
      [40.8, y + 0.45, v - 1.7],
      [46, y + 0.45, v - 1.7],
      [46, y + 0.9, v],
      [40.8, y + 0.9, v],
      [0, 0.96, -0.26],
      '#7fa0a4',
      2,
    );
    b.quad(
      [40.8, y + 0.9, v],
      [46, y + 0.9, v],
      [46, y + 0.45, v + 1.7],
      [40.8, y + 0.45, v + 1.7],
      [0, 0.96, 0.26],
      '#7fa0a4',
      2,
    );
    for (let i = 0; i < 6; i++)
      b.box(40.8 + i * 1.02, 40.88 + i * 1.02, v - 1.7, v + 1.7, y + 0.42, y + 0.5, '#3b403d');
  }
  for (const [v, y] of [
    [-169.4, -2.3],
    [-132.8, -1.08],
    [-105.3, 2.6],
  ])
    for (const u of [36.4, 49.1]) {
      b.box(u - 1.3, u + 1.3, v - 1, v + 1, y - 0.1, y + 0.4, '#e6e8e6', 0, 'unsew');
      b.box(u - 1, u + 1, v - 0.7, v + 0.7, y + 0.4, y + 0.43, '#7f979d', 2, 'u');
    }
  // paired vent towers: board-marked concrete with louvres, glass sloping between
  for (const [v, d, y, yr] of [
    [-183, -1, -0.1, -5.9],
    [-147, -1, 1.1, -4.7],
    [-118.6, -1, 4.8, -1],
    [-97, 1, 4.9, 2.6],
  ]) {
    for (const [p, q] of [
      [38.5, 40.9],
      [45.1, 47.5],
    ]) {
      const v0 = d < 0 ? v - 4.6 : v,
        v1 = d < 0 ? v + 0.4 : v + 5.2;
      b.box(p, q, v0, v1, yr - 2, y, LITE, 0, 'unsew');
      solid(p, q, v0, v1, y);
      for (let k = 0; k < 9; k++) {
        const h = y - 0.35 - k * 0.24;
        if (h < yr + 0.3) break;
        b.box(p + 0.25, q - 0.25, v0 - 0.03, v0, h - 0.12, h, '#6f6a5c', 0, 'nu');
        b.box(p + 0.25, q - 0.25, v1, v1 + 0.03, h - 0.12, h, '#6f6a5c', 0, 'su');
      }
    }
    const vs = d < 0 ? [v, v - 4] : [v + 5, v + 0.6];
    b.quad(
      [40.9, y - 1.6, vs[0]],
      [45.1, y - 1.6, vs[0]],
      [45.1, yr + 0.5, vs[1]],
      [40.9, yr + 0.5, vs[1]],
      [0, 0.75, -0.66],
      '#8fb3b8',
      2,
    );
    for (let i = 0; i < 5; i++)
      b.beam([40.9 + i * 1.05, y - 1.57, vs[0]], [40.9 + i * 1.05, yr + 0.53, vs[1]], 0.08, '#5c625f');
    if (d < 0) {
      b.box(40.9, 45.1, v - 4, v, yr - 2, yr + 0.5, DARK, 0, 'nu');
      solid(40.9, 45.1, v - 4, v, y - 1.6);
    }
  }

  // ---- east end: the big sloping green roof with its three rows of roof lights, and the glass lean-to in the east court ----
  {
    const u0 = 68.8,
      u1 = 107.6,
      v0 = -91.5,
      v1 = -72.8,
      yn = 5.1,
      ys = 6.5,
      P = (u, v) => [u, yn + ((ys - yn) * (v - v0)) / (v1 - v0), v];
    b.quad(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), [0, 1, 0], '#75674a', 5);
    for (const [p, q] of [
      [P(u0, v0), P(u1, v0)],
      [P(u1, v0), P(u1, v1)],
      [P(u0, v1), P(u1, v1)],
      [P(u0, v0), P(u0, v1)],
    ])
      b.beam(
        p.map((c, i) => (i === 1 ? c + 0.1 : c)),
        q.map((c, i) => (i === 1 ? c + 0.1 : c)),
        0.5,
        '#d9dad6',
      );
    for (const [p, q, n] of [
      [
        [u0, v0],
        [u1, v0],
        [0, 0, -1],
      ],
      [
        [u1, v0],
        [u1, v1],
        [1, 0, 0],
      ],
      [
        [u1, v1],
        [u0, v1],
        [0, 0, 1],
      ],
      [
        [u0, v1],
        [u0, v0],
        [-1, 0, 0],
      ],
    ])
      b.quad([p[0], LOW, p[1]], [q[0], LOW, q[1]], P(...q), P(...p), n, '#b7b2a7', 0);
    solid(u0, u1, v0, v1, 5.8);
    band([u0, u1, v0, v1], 4.6, [['e', -90.5, -73.5]], BRZ, -0.4, 0.5, 2.6);
    for (let i = 0; i < 3; i++) {
      const u = 73.4 + i * 3.45,
        p = P(u, -87),
        q = P(u, -75.6);
      b.quad(
        [u, p[1] + 0.3, p[2]],
        [u + 1.7, p[1] + 0.9, p[2]],
        [u + 1.7, q[1] + 0.9, q[2]],
        [u, q[1] + 0.3, q[2]],
        [-0.33, 0.94, 0],
        '#7f979d',
        2,
      );
      b.quad(
        [u + 1.7, p[1] + 0.9, p[2]],
        [u + 2.6, p[1] + 0.1, p[2]],
        [u + 2.6, q[1] + 0.1, q[2]],
        [u + 1.7, q[1] + 0.9, q[2]],
        [0.66, 0.75, 0],
        '#e6e8e6',
        0,
      );
      for (let k = 0; k <= 9; k++) {
        const a = P(u, -87 + k * 1.267);
        b.beam([u, a[1] + 0.34, a[2]], [u + 1.7, a[1] + 0.94, a[2]], 0.12, '#e6e8e6');
      }
    }
    b.box(79.5, 89.5, -109.5, -104, LOW, -1.6, '#b9bcbb', 0, 'unsew');
    solid(79.5, 89.5, -111, -104, -1.6);
    b.quad(
      [79.5, -1.6, -109.5],
      [89.5, -1.6, -109.5],
      [89.5, -3.2, -111],
      [79.5, -3.2, -111],
      [0, 0.68, -0.73],
      '#8fb3b8',
      2,
    );
    b.box(79.5, 89.5, -111, -110.9, LOW, -3.2, '#8fb3b8', 2, 'n');
    for (let i = 0; i <= 8; i++)
      b.beam([79.5 + i * 1.25, -1.57, -109.5], [79.5 + i * 1.25, -3.17, -111], 0.08, '#dfe5e4');
  }

  // ---- north terrace above the road, with its pale panelled wall ----
  {
    const y = -5.88;
    b.box(14, 51, -195, -168.5, y - 0.4, y, '#8f7a5a', 5, 'u');
    b.box(51, 61, -195, -168.5, LOW, y + 0.015, '#a49e94', 0, 'unse');
    for (const r of [
      [26, 33.5, -184, -173],
      [33.5, 52, -195, -183.4],
      [17.5, 26, -192, -188],
      [22, 26, -188, -184],
    ])
      b.box(...r, y - 0.3, y + 0.015, '#a49e94', 0, 'u');
    for (const [r, f] of [
      [[14, 61, -195.4, -195], 'udnsew'],
      [[14, 14.4, -195, -182], 'udnsew'],
      [[14, 24.9, -182.3, -181.9], 'udnsew'],
      [[24.5, 24.9, -181.9, -168.5], 'udnsew'],
    ]) {
      b.box(...r, LOW, y + 0.8, '#b5b4ae', 0, f);
      solid(...r, y + 0.85);
    }
    for (let u = 15.6; u < 61; u += 1.6)
      b.box(u - 0.015, u + 0.015, -195.43, -195.4, -12, y + 0.75, '#8b8a85', 0, 'n');
    for (const u of [19, 24.5, 30, 36.5, 52])
      b.box(u - 0.9, u + 0.9, -195.45, -195.4, -9.2, -8.75, '#2d3133', 0, 'n');
    rail(b, [14.2, y + 0.8, -195.2], [61, y + 0.8, -195.2], 0.55, 2.4, RAILC);
    b.box(22, 26, -187.2, -184.4, y, y + 0.6, '#77736a', 0, 'unsew');
    solid(22, 26, -187.2, -184.4, y + 0.6, y);
    leaves(15.5, 33, -194, -188, y, 26, 0.35);
    leaves(26, 34.5, -172.5, -169.2, y, 16, 0.4);
    b.box(4, 7, -168.5, -155, LOW, -5.5, WHITE, 0, 'unsew');
    solid(4, 7, -168.5, -155, -4.6);
    for (let k = 0; k < 3; k++)
      b.box(4, 6.9, -168 + k * 4.4, -167.6 + k * 4.4, -5.5, -4.7, WHITE, 0, 'unsew');
  }

  // ---- north court: wide steps, planted paving and the white pergola bed; east court: the stone circle ----
  {
    b.box(4, 13, -155, -150.5, -9, -6.45, '#cfcabf', 0, 'unsew');
    for (let i = 0; i < 12; i++) {
      const v = -150.5 + (i * 4.2) / 12,
        y = -6.45 - ((i + 1) * 2.0) / 12;
      b.box(5, 13, v, v + 0.37, -9.4, y, i % 2 ? '#b9b3a7' : '#a39d92', 0, 'uews');
    }
    b.box(4, 5, -150.5, -146.3, -9, -6.3, CON, 0, 'unsew');
    solid(4, 5, -150.5, -146.3, -5.6);
    rail(b, [13, -6.45, -150.5], [13, -8.45, -146.3], 1, 1.4, RAILC);
    for (let k = 0; k < 4; k++)
      addBox(12.95, 13.1, -150.5 + k * 1.05, -149.45 + k * 1.05, -9, -5.5 - k * 0.5);
    b.box(18.5, 29.5, -151.5, -147, LOW, -6.9, CON, 0, 'unsew');
    solid(18.5, 29.5, -151.5, -147, -5.4);
    leaves(19, 29, -151, -147.5, -6.8, 24, 0.5);
    for (const u of [18.8, 22.3, 25.8, 29.2]) {
      for (const v of [-151.2, -147.3])
        b.box(u - 0.07, u + 0.07, v - 0.07, v + 0.07, -6.9, -5.3, WHITE, 0, 'nsew');
      b.box(u - 0.06, u + 0.06, -151.4, -147.1, -5.4, -5.25, WHITE);
    }
    for (const v of [-151.2, -147.3]) b.box(18.6, 29.4, v - 0.06, v + 0.06, -5.3, -5.15, WHITE);
    for (let u = -5; u < 22; u += 2.6)
      for (let v = -143.6; v < -133; v += 1.5)
        if (R() < 0.42) {
          const l = 1 + R() * 1.1,
            p = u + R();
          for (let i = 0; i < 4; i++)
            b.leaf(p + (l * i) / 4, v, -8.42, 0.16 + R() * 0.14, R() < 0.22 ? '#7a3f3a' : G[(R() * 4) | 0]);
        }
    for (const [u0, u1, v0, v1] of [
      [-3.5, 25, -146.3, -131],
      [59.5, 77, -147, -131],
    ]) {
      b.box(u0, u1, v0, v1, -9.2, -8.43, '#8c877e', 0, 'unsew');
      for (let u = u0; u < u1 - 0.1; u += 1.9)
        for (let v = v0; v < v1 - 0.1; v += 1.02)
          b.box(
            u + 0.02,
            Math.min(u1, u + 1.88),
            v + 0.02,
            Math.min(v1, v + 1),
            -8.44,
            -8.42,
            ['#bdb7ab', '#b3ada1', '#c5bfb3', '#a9a398'][(R() * 4) | 0],
            0,
            'u',
          );
    }
    const c = [70, -143],
      y = -8.45;
    b.drum(c[0], c[1], 4.9, 4.9, y - 0.3, y - 0.3 + 0.34, 36, '#c9c3b6');
    for (const [r, t, h] of [
      [4.3, 0.45, 0.45],
      [2.9, 0.4, 0.42],
    ])
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 6.283;
        if ((a > 4.3 && a < 5) || (r < 3 && a > 0.6 && a < 1.2)) continue;
        const u = c[0] + Math.cos(a) * r,
          v = c[1] + Math.sin(a) * r;
        b.box(u - t, u + t, v - t, v + t, y, y + h, i % 3 ? '#a9a498' : '#bcb7ab', 0, 'unsew');
        addBox(u - t, u + t, v - t, v + t, y, y + h);
      }
    b.drum(c[0], c[1], 0.7, 0.6, y, y + 0.6, 14, '#8f8b82');
    addBox(c[0] - 0.6, c[0] + 0.6, c[1] - 0.6, c[1] + 0.6, y, y + 0.6);
  }

  // ---- plaza between Brown Hall and Education, level with their roofs ----
  {
    const y = -3.48,
      PAV = ['#8f8b84', '#969189', '#89857e'];
    b.box(-24.3, 10, -109.9, -98, LOW, y - 0.02, '#77746d', 0, 'uns');
    b.box(3, 10, -98, -94.5, LOW, y - 0.02, '#77746d', 0, 'uwse');
    b.box(-14.2, 6.5, -118.8, -109.9, LOW, y - 0.02, '#77746d', 0, 'unsew');
    for (let u = -8.6; u < 10; u += 1.55)
      for (let v = -109.9; v < -94.6; v += 1.54) {
        if (v > -98.2 && u < 3) continue;
        b.box(
          u + 0.02,
          Math.min(10, u + 1.53),
          v + 0.02,
          Math.min(-94.5, v + 1.52),
          y - 0.03,
          y,
          PAV[(R() * 3) | 0],
          0,
          'u',
        );
      }
    for (let i = 0; i < 900; i++) {
      const u = -13.8 + R() * 16.8,
        v = -118.2 + R() * 7.8,
        s = 0.04 + R() * 0.08;
      b.box(
        u - s,
        u + s,
        v - s * 0.8,
        v + s * 0.8,
        y - 0.02,
        y + s * 0.6,
        ['#b5b1a8', '#8d8a84', '#c9c5bb', '#77756f'][(R() * 4) | 0],
        0,
        'unsew',
      );
    }
    for (const [u, v, r] of [
      [2.4, -110.6, 0.42],
      [2.9, -111.5, 0.35],
      [1.6, -110.4, 0.33],
    ]) {
      b.drum(u, v, r, r * 0.7, y - 0.05, y - 0.05 + r * 1.1, 7, '#7d7a75');
    }
    for (const r of [
      [-14.2, 3.6, -119, -118.7],
      [3.3, 3.6, -118.7, -111.2],
      [-14.2, -13.9, -118.7, -109.9],
    ]) {
      b.box(...r, LOW, y + 0.75, '#c2bcad', 0, 'udnsew');
      solid(...r, y + 0.8);
    }
    b.box(-12, -2, -127, -119, LOW, -4.87, GRAV, 3, 'unsew');
    solid(-12, -2, -127, -119, -4.87);
    b.box(-12, -2, -123.5, -121, -4.9, -4.5, '#7a5a45', 5, 'unsew');
    b.box(6.1, 7.6, -109.2, -108, y, y + 0.75, '#a7a195', 0, 'unsew');
    solid(6.1, 7.6, -109.2, -108, y + 0.75, y);
    for (let i = 0; i < 7; i++) b.leaf(6.5 + R() * 0.7, -109 + R() * 0.8, y + 0.95, 0.3, '#7fa348');
    // steps down to the north court
    for (let i = 0; i < 18; i++) {
      const v = -110.6 - ((i + 1) * 7.9) / 18,
        h = y - ((i + 1) * 3.22) / 18;
      b.box(3.6, 6.4, v, v + 0.45, LOW, h, i % 2 ? '#aaa498' : '#b4aea2', 0, 'unew');
    }
    b.box(6.4, 6.7, -118.6, -109.9, LOW, y + 0.9, CON, 0, 'udnsew');
    solid(6.4, 6.7, -118.6, -110.4, y + 0.95);
    solid(6.4, 10, -118.8, -118.5, y + 0.9);
    b.box(6.4, 10, -118.8, -118.5, LOW, y + 0.9, CON, 0, 'udnsew');
    // planter and low wall on the edge above the pond
    b.box(-6, -0.2, -101, -98.4, y, y + 0.62, '#c9ccca', 0, 'unsew');
    solid(-6, -0.2, -101, -98.4, y + 0.65, y);
    leaves(-5.7, -0.5, -100.7, -98.8, y + 0.6, 22, 0.3);
    b.box(-8.7, 3, -98.3, -98, LOW, y + 0.55, '#c2bcad', 0, 'udnsew');
    solid(-24.3, 3, -98.35, -98, y + 1);
  }

  // ---- the pond court ----
  {
    const Y = -5.6,
      W = -7.2,
      ST = ['#a39e93', '#9b968b', '#aaa59a'],
      wall = '#b9b4a9';
    const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 17.5).rotateX(-Math.PI / 2), world.waterMat),
      [px, pz] = toXZ(-11.4, -89.6);
    m.position.set(px, W, pz);
    m.rotation.y = (-13.3 * Math.PI) / 180;
    scene.add(m);
    b.box(-24.3, 4, -98, -73.4, -8.1, -7.6, '#5d5a3c', 0, 'u');
    for (const [u, v, r] of [
      [-17.2, -89.5, 0.5],
      [-15.3, -88, 0.62],
      [-13.9, -90.6, 0.48],
    ]) {
      b.drum(u, v, r, r * 0.65, -7.7, -7.7 + 0.5 + r * 0.45, 8, '#c9c6bd');
      addBox(u - r * 0.7, u + r * 0.7, v - r * 0.7, v + r * 0.7, -7.7, -6.8);
    }
    // white stone stage with its bench
    b.box(-16.8, -11.6, -97.9, -94.6, -7.6, -6.93, '#dedad0', 0, 'unsew');
    b.box(-15.6, -12.9, -96.9, -95.8, -6.93, -6.45, '#cfcabf', 0, 'unsew');
    addBox(-15.6, -12.9, -96.9, -95.8, -6.93, -6.45);
    b.box(-24.3, -5.2, -98.05, -97.95, -7.6, -3.5, wall, 0, 's');
    b.box(-19, -11, -97.95, -97.85, -7, -4.6, '#3b2f25', 6, 's');
    for (let u = -18.9; u < -11; u += 0.28)
      b.box(u, u + 0.12, -97.86, -97.78, -7, -4.6, '#5a4636', 6, 'usew');
    // landing, the way under the plaza, and the steps beside it
    b.box(-9, -0.8, -98, -91.5, -8, Y, '#9d988e', 0, 'uws');
    b.box(-5.2, -0.8, -98.06, -97.97, Y, -3.5, wall, 0, 's');
    b.box(-4.4, -1.4, -97.98, -97.9, Y, Y + 1.75, '#14181a', 0, 's');
    b.box(-2.6, -2.2, -97.4, -92.4, Y, Y + 0.012, '#4b4e50', 0, 'u');
    for (let i = 0; i < 13; i++) {
      const u = -0.8 + (i * 3.8) / 13,
        h = Y + ((i + 1) * 2.12) / 13;
      b.box(u, u + 0.32, -97.95, -94.5, -8, h, ST[i % 3], 0, 'uws');
    }
    b.box(-0.8, 4.2, -94.5, -94.2, -8, -4.6, CON, 0, 'uns');
    b.box(3, 4.2, -94.5, -91.5, -8, -3.5, CON, 0, 'uws');
    rail(b, [-0.8, Y, -94.4], [3, -3.48, -94.4], 1, 1.3, RAILC);
    rail(b, [3, -3.48, -94.4], [4.2, -3.48, -94.4], 1, 1.2, RAILC);
    solid(-0.8, 3, -94.5, -94.2, -2.6, -9);
    solid(3, 4.2, -94.55, -94.2, -2.4, -9);
    // broad steps running down along the water, their ends cut in a sawtooth
    PONDROW.forEach(([u0, u1, v0, v1, h], i) => {
      b.box(u0, u1, v0, v1 + 0.02, -8, h, ST[i % 3], 0, 'unsew');
      if (i === 0) b.box(u0, u1, v0, v0 + 0.12, h, h + 0.004, '#d9d6cd', 0, 'u');
    });
    b.box(-21, -9.2, -82, -73.4, -8, -7.1, '#a39e93', 0, 'unw');
    // planted bank
    const RR = (v) => (v < -82 ? -3.8 - 0.6 * Math.max(0, (v + 91.5) / 0.95) : -9.2),
      hy = (u, v) => {
        const w = (v + 91.5) / 18.1,
          t = Math.max(0, Math.min(1, (u + 9.4) / 13.4)),
          a = -5.75 - 1.35 * Math.min(1, w * 1.9),
          e = -3.7 + 4.9 * w;
        return a + 0.12 + (e - a) * Math.pow(t, 1.35);
      };
    for (let i = 0; i < 12; i++)
      for (let k = 0; k < 6; k++) {
        const v0 = -91.5 + (i * 18.1) / 12,
          v1 = v0 + 18.1 / 12,
          U = (v, j) => RR(v) + ((4.2 - RR(v)) * j) / 6,
          q = (v, j) => [U(v, j), hy(U(v, j), v), v];
        b.quad(q(v0, k), q(v0, k + 1), q(v1, k + 1), q(v1, k), [-0.3, 0.9, -0.3], SOIL, 5);
      }
    for (let i = 0; i < 150; i++) {
      const v = -91.2 + R() * 17.4,
        u = RR(v) + 0.4 + R() * (3.6 - RR(v));
      b.leaf(u, v, hy(u, v) + 0.12, 0.3 + R() * 0.5, G[(R() * 4) | 0]);
    }
    for (let i = 0; i < 12; i++) {
      const v0 = -91.5 + (i * 18.1) / 12,
        v1 = v0 + 18.1 / 12;
      addBox(RR(v1 - 0.05), 4.2, v0, v1, -9, hy(0, v0) + 2.4);
    }
    b.box(-10.4, -5.2, -97.95, -93.5, -8, -5.85, SOIL, 5, 'unsew');
    leaves(-10, -5.5, -97.6, -93.9, -5.8, 26, 0.4);
    solid(-10.4, -5.2, -97.95, -93.5, -4.4);
    rail(b, [-5.2, Y, -97.8], [-5.2, Y, -93.5], 1, 1.5, RAILC);
    rail(b, [-5.2, Y, -93.5], [-9, Y, -93.5], 1, 1.5, RAILC);
    rail(b, [-0.8, Y, -91.5], [-3.7, Y, -91.5], 1, 1.4, RAILC);
    rail(b, [-3.8, Y, -91.5], [-9.5, -7.1, -82.2], 1, 1.6, RAILC);
    rail(b, [-9, Y, -93.5], [-9, Y, -91.5], 1, 1, RAILC);
    addBox(-9.1, -8.9, -93.5, -91.6, -8, Y + 1);
    solid(-3.6, 3, -91.6, -91.3, Y + 1.05, -9);
    solid(-0.85, -0.6, -94.4, -91.4, Y + 1.05, -9);
    // Japanese maples leaning over the water, and the tall birch by the stairs
    const maple = (u, v, y, s, lean, cols) => {
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + u,
          e = [u + Math.cos(a) * 1.5 * s + lean, y + 3.1 * s, v + Math.sin(a) * 1.3 * s],
          mid = [u + Math.cos(a) * 0.4 * s + lean * 0.3, y + 1.4 * s, v + Math.sin(a) * 0.35 * s];
        b.beam([u, y, v], mid, 0.17 * s, '#5b5046');
        b.beam(mid, e, 0.11 * s, '#5b5046');
      }
      for (let i = 0; i < 22; i++) {
        const a = R() * 6.28,
          d = Math.sqrt(R()) * 3 * s;
        b.leaf(
          u + lean + Math.cos(a) * d,
          v + Math.sin(a) * d,
          y + (2.7 + R() * 1.3 - d * 0.12) * s,
          (0.55 + R() * 0.55) * s,
          cols[(R() * cols.length) | 0],
        );
      }
      addBox(u - 0.2, u + 0.2, v - 0.2, v + 0.2, y - 1, y + 3);
    };
    const GO = ['#8fa83a', '#a3b245', '#7d9a38', '#b59a3a'],
      GR = ['#6f9440', '#7fa348', '#5f8438'];
    maple(-7.6, -95.6, -5.9, 1.25, -1.2, GO);
    maple(-6.5, -84.5, -6.2, 1.35, -1.6, GO);
    maple(-3, -80, -4, 1.3, -0.4, GR);
    maple(-8, -77.4, -6.4, 1.15, -0.5, ['#b5813a', '#a3b245', '#8fa83a']);
    maple(0.6, -87.6, -4.2, 1.1, 0, GR);
    {
      const u = 12.4,
        v = -80;
      b.beam([u, 0, v], [u - 0.3, 9, v], 0.34, '#cfc9bd');
      for (let i = 0; i < 46; i++) {
        const t = R(),
          a = R() * 6.28,
          d = (1 - t * 0.65) * 3 * Math.sqrt(R());
        b.leaf(
          u + Math.cos(a) * d,
          v + Math.sin(a) * d,
          2.6 + t * 10,
          0.7 + R() * 0.6,
          ['#8fae4a', '#7d9a40', '#a3b84f'][i % 3],
        );
      }
      addBox(u - 0.3, u + 0.3, v - 0.3, v + 0.3, -2, 8);
    }
    for (const [u, v, h] of [
      [-0.4, -91.8, Y],
      [4.6, -95.2, -3.48],
    ]) {
      b.drum(u, v, 0.2, 0.2, h, h + 0.62, 12, '#cfcabf');
      b.drum(u, v, 0.23, 0.18, h + 0.62, h + 0.62 + 0.08, 12, '#5f676c');
      addBox(u - 0.2, u + 0.2, v - 0.2, v + 0.2, h, h + 0.7);
    }
    // glazed lower level under the walk and along Brown Hall
    b.box(-24.3, 4.2, -73.5, -73.4, -8, 1.3, CON, 0, 'n');
    b.box(-21, -9.4, -73.6, -73.5, -6.95, -4.5, GL[1], 2, 'n');
    for (let u = -21; u < -9.3; u += 1.45)
      b.box(u - 0.05, u + 0.05, -73.7, -73.55, -7.1, -4.4, FR, 0, 'nsew');
    solid(-24.3, 4.2, -73.6, -73.3, 1.3);
    solid(-24.3, 4.2, -73.3, -72.2, 1.2);
    b.box(-24.3, -20.8, -98, -73.4, -5.35, -4.2, '#bab5aa', 0, 'udnse');
    b.box(-22.5, -22.4, -98, -73.4, -7.6, -5.35, GL[0], 2, 'e');
    for (let v = -98; v < -73.4; v += 2.05) {
      b.box(-22.42, -22.3, v - 0.05, v + 0.05, -7.6, -5.35, FR, 0, 'nsew');
      b.box(-22.2, -21.7, v - 0.12, v + 0.12, -7.6, -5.35, '#c2bcad', 0, 'nsew');
    }
    b.box(-22.4, -19.4, -98, -82, -7.6, -6.98, '#a7a195', 0, 'unse');
    leaves(-22, -20, -97, -83, -6.95, 18, 0.22);
    solid(-24.3, -19.4, -98, -82, -5.9);
    solid(-24.3, -20.8, -98, -73.4, -4.2);
    solid(-24.3, -21, -82, -73.4, -4.2);
  }

  // ---- broad stairs from the plaza up to the AQ, in angled concrete walls ----
  {
    const n = 30,
      y0 = -3.48,
      r = 4.78 / n,
      t = 12.5 / n;
    for (let i = 0; i < n; i++) {
      const v = -94.5 + i * t;
      b.box(4.2, 9.4, v, v + t + 0.02, LOW, y0 + (i + 1) * r, i % 2 ? '#a8a297' : '#b1ab9f', 0, 'un');
    }
    b.box(4.2, 9.4, -82, -71.9, LOW, 1.3, '#b5b0a5', 0, 'uns');
    for (const [p, q, s] of [
      [3.8, 4.2, -1],
      [9.4, 9.8, 1],
    ]) {
      for (const [u, e] of [
        [p, -1],
        [q, 1],
      ])
        b.quad([u, LOW, -95.2], [u, LOW, -82], [u, 2.35, -82], [u, -2.5, -95.2], [e, 0, 0], CON, 0);
      b.quad([p, -2.5, -95.2], [q, -2.5, -95.2], [q, 2.35, -82], [p, 2.35, -82], [0, 0.94, -0.34], LITE, 0);
      b.quad([p, LOW, -95.2], [q, LOW, -95.2], [q, -2.5, -95.2], [p, -2.5, -95.2], [0, 0, -1], CON, 0);
      b.box(p, q, -82, -72, LOW, 2.35, CON, 0, 'unsew');
      for (let k = 0; k < 10; k++) solid(p, q, -95.2 + k * 1.32, -93.88 + k * 1.32, -2.0 + k * 0.485);
      solid(p, q, -82, -72, 2.35);
      const u = s < 0 ? 4.35 : 9.25;
      b.beam([u, -2.45, -94.5], [u, 2.25, -82], 0.05, RAILC);
    }
    b.quad([9.8, -1.2, -91.5], [16, -1.1, -91.5], [16, 1.1, -73], [9.8, 1.1, -73], [0, 0.99, -0.1], SOIL, 5);
    solid(9.8, 16, -91.5, -72.2, 1.2);
    for (let i = 0; i < 40; i++) {
      const v = -91 + R() * 17.5;
      b.leaf(10.3 + R() * 5.2, v, -1 + ((v + 91) / 17.5) * 2.1, 0.35 + R() * 0.4, G[(R() * 4) | 0]);
    }
  }
  // ---- planted edge and glass lean-to beside the AQ walk, and the old concrete balustrade ----
  b.box(16, 68.8, -77, -72.3, LOW, 1.05, SOIL, 5, 'unsew');
  solid(16, 68.8, -77, -72.2, 1.1);
  leaves(16.5, 39, -76.4, -73, 1.1, 46, 0.42);
  leaves(45.5, 68, -76.4, -73, 1.1, 46, 0.42);
  b.box(39.8, 44.8, -77.4, -72.9, 1, 1.5, '#6b6444', 0, 'unsew');
  b.quad(
    [39.8, 3.9, -72.9],
    [44.8, 3.9, -72.9],
    [44.8, 1.5, -77.4],
    [39.8, 1.5, -77.4],
    [0, 0.88, -0.47],
    '#8fa8a0',
    2,
  );
  for (const u of [39.8, 44.8])
    b.tri(
      [u, 1.5, -77.4],
      [u, 1.5, -72.9],
      [u, 3.9, -72.9],
      [u < 42 ? -1 : 1, 0, 0],
      new THREE.Color('#8fa8a0'),
      2,
    );
  b.box(39.8, 44.8, -72.95, -72.9, 1.5, 3.9, '#8fa8a0', 2, 's');
  for (let i = 0; i <= 5; i++) {
    b.beam([39.8 + i, 3.95, -72.9], [39.8 + i, 1.55, -77.4], 0.12, '#6b6444');
    b.beam([39.8 + i, 1.4, -72.88], [39.8 + i, 3.95, -72.88], 0.12, '#6b6444');
  }
  b.beam([39.8, 3.95, -72.9], [44.8, 3.95, -72.9], 0.14, '#6b6444');
  solid(39.8, 44.8, -77.4, -72.7, 3.9);
  for (const [u0, u1, v] of [
    [-68.5, -24.6, -73],
    [-24.6, 3.8, -72.1],
    [9.8, 66.4, -72.1],
  ]) {
    b.box(u0, u1, v - 0.2, v + 0.2, LOW, 1.62, CON, 0, 'unsew');
    b.box(u0, u1, v - 0.22, v + 0.22, 2.05, 2.36, LITE, 0, 'udnsew');
    for (let u = u0 + 0.6; u < u1; u += 3.2)
      for (const d of [0, 0.55]) b.box(u + d, u + d + 0.28, v - 0.15, v + 0.15, 1.6, 2.06, CON, 0, 'nsew');
    addBox(u0, u1, v - 0.2, v + 0.2, -2, 2.4);
  }
  b.box(-25, -24.2, -73.4, -71.95, LOW, 2.36, CON, 0, 'unsew');
  solid(-26.9, -24.2, -76, -72.85, 2.4);
  solid(-25, -24.2, -73.4, -71.95, 2.4);
  add(b, 'Education Building and pond court');
}
