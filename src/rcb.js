// Robert C. Brown Hall: long concrete bars stepping up the hill, each 2.58 m above the last, joined by wings with low gravel roofs between.
// Plan from the 2025 aerial photo, every roof and ground level from the LiDAR scan, details checked by eye against Street View (Jul 2024 on the road, Jun 2011 on the west lawn).
import { addBox, RCBF } from './util.js';
import { Batch, C } from './mat.js';

const CON = '#aea89c',
  LITE = '#beb8ad',
  DARK = '#8b857a',
  GRAV = '#8d867d',
  GL = ['#4d5f68', '#5a6d76', '#43545c', '#66797f'],
  BLIND = '#d5dad8',
  FR = '#3b3f3e',
  RAILC = '#d3dae2';
export function buildRCB(add, R, rail) {
  const b = new Batch(true);
  // a strip along one side of a block: s runs along it, d is the distance outwards
  const side = (k, u0, u1, v0, v1) => {
    const ns = k === 'n' || k === 's',
      at = k === 'n' ? v0 : k === 's' ? v1 : k === 'w' ? u0 : u1,
      o = k === 'n' || k === 'w' ? -1 : 1,
      S = ns ? [u0, u1] : [v0, v1];
    return {
      S,
      f: (s0, s1, d0, d1, y0, y1, col, kind = 0, f = 'udnsew') => {
        const p = at + o * d0,
          q = at + o * d1,
          l = Math.min(p, q),
          h = Math.max(p, q);
        ns ? b.box(s0, s1, l, h, y0, y1, col, kind, f) : b.box(l, h, s0, s1, y0, y1, col, kind, f);
      },
      out: k,
    };
  };
  const roof = (u0, u1, v0, v1, y) => b.box(u0, u1, v0, v1, y - 0.16, y - 0.14, GRAV, 3, 'u');
  const rim = (u0, u1, v0, v1, y, sides) => {
    for (const c of sides)
      side(c, u0, u1, v0, v1).f(
        ...(c === 'n' || c === 's' ? [u0, u1] : [v0, v1]),
        -0.35,
        0.02,
        y - 0.2,
        y,
        LITE,
      );
  };
  // one storey: deep concrete band, ribbon window set back, concrete sill. faces: [side, from, to]
  const band = (u0, u1, v0, v1, top, faces, low = top - 3.7) => {
    for (const [k, a, c] of faces) {
      const q = side(k, u0, u1, v0, v1),
        s0 = a ?? q.S[0],
        s1 = c ?? q.S[1],
        n = Math.max(1, Math.round((s1 - s0) / 2.45)),
        p = (s1 - s0) / n,
        F = q.f;
      F(s0, s1, -0.6, 0, top - 1.15, top, CON);
      F(s0, s1, -0.6, -0.02, top - 1.24, top - 1.15, DARK, 0, 'd' + k);
      F(s0, s1, -0.6, 0, low, top - 2.62, CON);
      for (let i = 0; i < n; i++) {
        const x = s0 + i * p,
          bl = R() < 0.34;
        F(x, x + p, -0.6, -0.42, top - 2.62, top - 1.15, bl ? BLIND : GL[(R() * 4) | 0], bl ? 0 : 2, k);
        F(x - 0.05, x + 0.05, -0.45, -0.34, top - 2.62, top - 1.15, FR, 0, 'nsew');
        if (!bl && R() < 0.5)
          F(x + p * 0.7 - 0.03, x + p * 0.7 + 0.03, -0.45, -0.36, top - 2.62, top - 1.15, FR, 0, 'nsew');
      }
      F(s0, s1, -0.45, -0.36, top - 2.66, top - 2.6, FR);
    }
  };
  const solid = (u0, u1, v0, v1, y0, y1) => addBox(u0, u1, v0, v1, y0, y1),
    E = -14.2,
    LOW = -16;
  const base = (u0, u1, v0, v1, y1) => {
    b.box(u0, u1, v0, v1, LOW, y1, DARK, 0, 'nsew');
  };

  // ---- the bars: [west end, east end, north, south, roof, ground at the west end] ----
  const T = [
    [-61, E, -183.3, -174.2, -7.8],
    [-88, E, -158.9, -149, -5.18, -12.33],
    [-84.7, E, -134, -124.8, -2.61, -9.85],
    [-81.6, -8.6, -109.9, -101.2, -0.03, -7.25],
    [-69, -26.8, -85.4, -76, 2.55],
  ];
  // wings joining each bar to the one below it: [centre, half width, north, south, roof]
  const W = [
    [-58.4, 4.6, -174.2, -158.9, -5.18],
    [-25.1, 4.8, -174.2, -158.9, -5.18],
    [-58.4, 4.6, -149, -134, -2.61],
    [-25.1, 4.8, -149, -134, -2.61],
    [-58.4, 4.6, -124.8, -109.9, -0.03],
    [-25.1, 4.8, -124.8, -109.9, -0.03],
    [-42.1, 4.7, -101.2, -85.4, 2.55],
  ];
  for (const [u0, u1, v0, v1, y] of T) {
    roof(u0, u1, v0, v1, y);
    rim(u0, u1, v0, v1, y, 'nsew');
  }
  for (const [c, h, v0, v1, y] of W) {
    roof(c - h, c + h, v0 - 0.4, v1 + 0.4, y + 0.005);
    rim(c - h, c + h, v0, v1 + 0.2, y, 'ew');
    b.box(c - h, c + h, v0 - 0.6, v0 + 0.3, y - 3.5, y, CON, 0, 'nsew');
    band(c - h, c + h, v0, v1, y, [['w'], ['e']]);
    solid(c - h, c + h, v0 - 0.6, v1, LOW, y);
  }
  band(-61, E, -183.3, -174.2, -7.8, [['n', -61, -41.2], ['n', -37.8, E], ['e'], ['w', -183.3, -177]]);
  base(-61, E, -183.3, -174.2, -11.3);
  solid(-61, E, -183.3, -174.2, LOW, -7.8);
  // front door in the north bar
  b.box(-41.2, -37.8, -183.3, -182.7, -8.95, -7.8, CON, 0, 'udnsew');
  b.box(-41.2, -37.8, -182.3, -182.1, -11.1, -8.9, '#2d3538', 2, 'n');
  for (const u of [-41.2, -40.1, -39.5, -38.9, -37.85])
    b.box(u, u + 0.07, -182.4, -182.28, -11.1, -8.9, '#8b2f2b', 0, 'nsew');
  for (const [i, west] of [
    [1, -78.4],
    [2, -75],
    [3, -70],
  ]) {
    const [u0, u1, v0, v1, y, g] = T[i],
      lo = y - 3.7,
      In = u0 + 3.5;
    band(u0, u1, v0, v1, y, [['w'], ['n'], ['e'], ['s', u0, west], ...(i === 3 ? [['s', -24.3, u1]] : [])]);
    b.box(u0, In + 4, v0, v1, lo - 0.02, lo, LITE, 0, 'd');
    solid(u0, u1, v0, v1, lo, y);
    base(In, u1, v0 + (i === 1 ? 1.7 : 0), v1, lo);
    solid(In, u1, v0 + (i === 1 ? 1.7 : 0), v1, LOW, lo);
    // open ground floor under the west end: glass set back behind deep columns, beams overhead
    const gq = (a, c, d, e, f) => b.box(a, c, d, e, g + 0.12, lo - 0.35, GL[1], 2, f);
    gq(In - 0.05, In, v0 + 1.7, v1, 'w');
    for (let v = v0 + 1.7; v < v1; v += 1.55) b.box(In - 0.13, In - 0.02, v, v + 0.08, g, lo, FR, 0, 'nsew');
    if (i === 1) {
      gq(In, -81.2, v0 + 1.62, v0 + 1.68, 'n');
      for (let u = In; u < -81.4; u += 1.5) b.box(u, u + 0.08, v0 + 1.55, v0 + 1.66, g, lo, FR, 0, 'nsew');
    }
    const nc = 4,
      pv = (v1 - v0 - 1.6) / (nc - 1);
    for (let k = 0; k < nc; k++) {
      const v = v0 + 0.8 + k * pv;
      b.box(u0 + 0.75, u0 + 1.75, v - 0.2, v + 0.2, g - 0.4, lo, LITE, 0, 'nsew');
      solid(u0 + 0.75, u0 + 1.75, v - 0.2, v + 0.2, g - 0.4, lo);
      b.box(u0 + 0.1, In, v - 0.16, v + 0.16, lo - 0.34, lo, CON, 0, 'dnsew');
    }
  }
  {
    const [u0, u1, v0, v1, y] = T[4];
    band(u0, u1, v0, v1, y, [['n'], ['e'], ['w'], ['s']]);
    base(u0, u1, v0, v1, y - 3.7);
    solid(u0, u1, v0, v1, LOW, y);
    b.box(-45.4, -38.8, -82.2, -76.6, y - 0.1, y + 0.95, '#9aa0a1', 0, 'udnsew');
    b.box(-44, -40.4, -81, -78, y + 0.9, y + 1.5, '#7f8688', 0, 'unsew');
  }

  // ---- low gravel roofs, each tucked 85 cm under the bar to its south side, with a slanted skylight along the bar ----
  for (const [u0, u1, v0, v1, y, f] of [
    [-53.8, -29.9, -174.2, -158.9, -8.62, ''],
    [-20.3, E, -174.2, -158.9, -8.62, 'e'],
    [-78.4, -63, -149, -134, -6.03, 'w'],
    [-53.8, -29.9, -149, -134, -6.03, ''],
    [-20.3, E, -149, -134, -6.03, 'e'],
    [-75, -63, -124.8, -109.9, -3.45, 'w'],
    [-53.8, -29.9, -124.8, -109.9, -3.45, ''],
    [-20.3, E, -124.8, -109.9, -3.45, 'e'],
    [-70, -46.8, -101.2, -85.4, -0.82, 'w'],
    [-37.4, -24.3, -101.2, -76, -0.82, 'e'],
  ]) {
    roof(u0, u1, v0, v1, y);
    if (f) {
      band(u0, u1, v0, v1, y, [[f]]);
      rim(u0, u1, v0, v1, y, f);
    }
    base(u0, u1, v0, v1, y - 0.2);
    solid(u0, u1, v0, v1, LOW, y);
    const yt = y + 0.8,
      d = 1.25,
      n = Math.round((u1 - u0) / 1.25);
    b.quad(
      [u0 + 0.1, yt, v0 + 0.03],
      [u1 - 0.1, yt, v0 + 0.03],
      [u1 - 0.1, y, v0 + d],
      [u0 + 0.1, y, v0 + d],
      [0, 0.84, 0.54],
      '#9fc2c6',
      2,
    );
    for (let i = 0; i <= n; i++) {
      const u = Math.min(u1 - 0.12, u0 + 0.1 + ((u1 - u0 - 0.2) * i) / n);
      b.beam([u, yt + 0.02, v0 + 0.03], [u, y + 0.03, v0 + d], 0.07, '#d4dcdc');
    }
  }

  // ---- paired concrete fins where each wing lands on the bar below, sloping glass between them ----
  for (const [c, v, y] of [
    [-58.2, -174.2, -5.18],
    [-24.8, -174.2, -5.18],
    [-58.2, -149, -2.61],
    [-24.8, -149, -2.61],
    [-58.2, -124.8, -0.03],
    [-24.8, -124.8, -0.03],
    [-41.8, -101.2, 2.55],
  ]) {
    const yr = y - 2.62,
      yt = y + 0.95;
    for (const s of [-1, 1]) {
      const a = c + s * 1.35,
        e = c + s * 2.55,
        l = Math.min(a, e),
        h = Math.max(a, e),
        P = [
          [v + 0.5, yr - 0.2],
          [v + 0.5, yt],
          [v - 2.3, yt],
          [v - 4.2, yt - 1.9],
          [v - 4.2, yr - 0.2],
        ];
      for (const [u, n] of [
        [l, -1],
        [h, 1],
      ])
        for (let i = 1; i < 4; i++)
          b.tri(
            [u, P[0][1], P[0][0]],
            [u, P[i][1], P[i][0]],
            [u, P[i + 1][1], P[i + 1][0]],
            [n, 0, 0],
            C(LITE),
            0,
          );
      for (let i = 1; i < 4; i++) {
        const [p, q] = [P[i], P[i + 1]],
          N = i === 1 ? [0, 1, 0] : i === 2 ? [0, 0.7, -0.7] : [0, 0, -1];
        b.quad(
          [l, p[1], p[0]],
          [h, p[1], p[0]],
          [h, q[1], q[0]],
          [l, q[1], q[0]],
          N,
          i === 1 ? DARK : LITE,
          0,
        );
      }
      b.quad([l, yr, v + 0.5], [h, yr, v + 0.5], [h, yt, v + 0.5], [l, yt, v + 0.5], [0, 0, 1], LITE, 0);
    }
    b.quad(
      [c - 1.35, y + 0.1, v - 0.3],
      [c + 1.35, y + 0.1, v - 0.3],
      [c + 1.35, yr + 0.25, v - 3.7],
      [c - 1.35, yr + 0.25, v - 3.7],
      [0, 0.78, -0.62],
      '#8fb3b8',
      2,
    );
    for (const t of [-1.3, -0.43, 0.43, 1.3])
      b.beam([c + t, y + 0.14, v - 0.3], [c + t, yr + 0.29, v - 3.7], 0.08, '#d4dcdc');
  }

  // ---- west wings: roof terraces over a glazed ground floor, and the outside stairs climbing past them ----
  for (const [u0, u1, v0, v1, y, g] of [
    [-84.5, -78.4, -149, -134, -8.6, -12.33],
    [-81.5, -75, -124.8, -109.9, -6, -9.85],
  ]) {
    const In = u0 + 2.5;
    b.box(u0, u1, v0, v1, y - 0.7, y, '#a39d94', 0, 'ud');
    b.box(u0, u0 + 0.35, v0, v1, y - 0.75, y + 0.7, CON, 0, 'udnsew');
    b.box(u0 - 0.02, u0 + 0.38, v0, v1, y + 0.7, y + 0.76, LITE, 0, 'udnsew');
    b.box(In, u1, v0, v1, LOW, y - 0.7, DARK, 0, 'w');
    b.box(In - 0.06, In - 0.01, v0, v1, g + 0.12, y - 1, GL[0], 2, 'w');
    solid(u0, u1, v0, v1, y - 0.75, y + 0.76);
    solid(In, u1, v0, v1, LOW, y);
    for (let v = v0 + 0.8; v < v1; v += 2.68) {
      b.box(u0 + 0.35, u0 + 1.2, v - 0.17, v + 0.17, g - 0.4, y - 0.7, LITE, 0, 'nsew');
      solid(u0 + 0.35, u0 + 1.2, v - 0.17, v + 0.17, g - 0.4, y - 0.7);
      b.box(In - 0.14, In - 0.03, v, v + 0.09, g, y - 0.7, FR, 0, 'nsew');
    }
    b.box(u0 - 0.02, In, v1 - 0.3, v1 + 0.02, LOW, g + 2.5, CON, 0, 'ns');
    solid(u0, In, v1 - 0.3, v1, LOW, g + 2.5);
    b.box(u1 - 1.6, u1 - 0.5, v0 + 4, v1 - 5, y, y + 0.5, LITE, 0, 'unsew');
    for (let i = 0; i < 7; i++)
      b.leaf(
        u1 - 1.05 + (R() - 0.5) * 0.5,
        v0 + 4.6 + i * 0.8,
        y + 0.4,
        0.3 + R() * 0.25,
        ['#55723c', '#658244', '#7a5a35'][i % 3],
      );
  }
  for (const [u0, u1, v0, v1, y0, y1] of [
    [-87.4, -84.8, -146.5, -137.2, -12.33, -9.85],
    [-84.3, -81.8, -121.2, -112.3, -9.85, -7.25],
  ]) {
    const n = 15,
      r = (y1 - y0) / n,
      t = (v1 - v0) / n;
    for (let i = 0; i < n; i++) {
      b.box(u0, u1, v0 + i * t, v0 + (i + 1) * t + 0.02, y0 - 1.2 + i * r, y0 + (i + 1) * r, LITE, 0, 'unew');
      b.box(
        u0,
        u1,
        v0 + i * t - 0.01,
        v0 + i * t + 0.06,
        y0 + (i + 1) * r - 0.035,
        y0 + (i + 1) * r + 0.003,
        '#dcd6ca',
        0,
        'un',
      );
    }
    b.box(u0, u1, v1, v1 + 2.9, y1 - 1.5, y1 + 0.005, '#b3aea4', 0, 'unsew');
    for (const u of [u0 - 0.12, u1 + 0.12]) {
      b.quad(
        [u, y0 - 1, v0],
        [u, y0 - 1, v1],
        [u, y1 + 0.12, v1],
        [u, y0 + 0.12, v0],
        [u < u0 ? -1 : 1, 0, 0],
        CON,
        0,
      );
      rail(b, [u, y0, v0], [u, y1, v1], 1, 1.6, RAILC);
      for (let k = 0; k < 6; k++)
        addBox(
          u - 0.06,
          u + 0.06,
          v0 + ((v1 - v0) * k) / 6,
          v0 + ((v1 - v0) * (k + 1)) / 6,
          y0 - 1 + ((y1 - y0) * k) / 6,
          y0 + 1 + ((y1 - y0) * k) / 6,
        );
    }
  }

  // ---- north-west pavilion by the road: a big flat concrete hat on fin columns ----
  {
    const y = -8.62,
      g = -12.33;
    for (const [u0, u1, v0, v1, f] of [
      [-81.2, -63, -170.9, -158.9, 'nws'],
      [-75.2, -63, -177, -170.9, 'nw'],
    ]) {
      b.box(u0, u1, v0, v1, y - 1.2, y - 0.16, CON, 0, 'dnsew');
      roof(u0, u1, v0, v1, y);
      rim(u0, u1, v0, v1, y, f);
      solid(u0, u1, v0, v1, y - 1.2, y);
    }
    const A = [
      [-78.6, -61, -168.3, -158.9],
      [-72.6, -61, -174.4, -168.3],
    ];
    for (const [u0, u1, v0, v1] of A) {
      b.box(u0, u1, v0, v1, g, y - 1.2, GL[2], 2, 'nw');
      solid(u0, u1, v0, v1, LOW, y - 1.2);
    }
    const col = (u, v, w) => {
      const q = w ? [u - 0.45, u + 0.45, v - 0.17, v + 0.17] : [u - 0.17, u + 0.17, v - 0.45, v + 0.45];
      b.box(...q, g - 0.4, y - 1.2, LITE, 0, 'nsew');
      solid(...q, g - 0.4, y - 1.2);
    };
    for (let i = 0; i < 5; i++) col(-79.2, -168.6 + i * 2.25, 1);
    for (let i = 0; i < 3; i++) col(-78.2 + i * 2.2, -169, 0);
    for (let i = 0; i < 3; i++) col(-73.2, -174.4 + i * 2.3, 1);
    for (let i = 0; i < 5; i++) col(-72 + i * 2.1, -175, 0);
    for (const [k, a, c, at] of [
      ['w', -168.3, -158.9, -78.6],
      ['w', -174.4, -168.3, -72.6],
      ['n', -72.6, -62, -174.4],
      ['n', -78.6, -72.6, -168.3],
    ])
      for (let s = a; s < c; s += 1.5)
        k === 'w'
          ? b.box(at - 0.1, at + 0.01, s, s + 0.08, g, y - 1.2, FR, 0, 'nsew')
          : b.box(s, s + 0.08, at - 0.1, at + 0.01, g, y - 1.2, FR, 0, 'nsew');
    // glass lean-to against the first wing, and the recessed corner by the steps
    b.quad(
      [-63, -5.6, -173.6],
      [-63, -5.6, -165],
      [-66, y, -165],
      [-66, y, -173.6],
      [-0.72, 0.7, 0],
      '#a9c4c6',
      2,
    );
    for (let v = -173.6; v <= -165; v += 1.43) b.beam([-63, -5.57, v], [-66, y + 0.03, v], 0.08, '#dfe5e4');
    b.box(-63.2, -61, -177, -174.2, LOW, y, DARK, 0, 'nw');
    solid(-63, -61, -177, -174.2, LOW, y);
  }

  // ---- the deck along the road ----
  {
    const y = -11.1;
    for (const [u0, u1, v0] of [
      [-63, -44, -186.4],
      [-44, -28.8, -190],
      [-28.8, -12, -195.3],
    ]) {
      b.box(u0, u1, v0, -183.3, y - 0.5, y, '#bab4a9', 0, 'u');
      b.box(u0, u1, v0, v0 + 0.4, LOW, y + 0.85, CON, 0, 'udnsew');
      solid(u0, u1, v0, v0 + 0.4, LOW, y + 0.9);
      b.box(
        u0,
        u0 + 0.4,
        v0,
        v0 + (u0 === -44 ? 3.6 : u0 === -63 ? 0 : 5.3),
        LOW,
        y + 0.85,
        CON,
        0,
        'udnsew',
      );
      if (u0 !== -63) solid(u0, u0 + 0.4, v0, u0 === -44 ? -186.4 : -190, LOW, y + 0.9);
    }
    b.box(-12.4, -12, -195.3, -174, LOW, y + 0.85, CON, 0, 'udnsew');
    solid(-12.4, -12, -195.3, -174, LOW, y + 0.9);
    b.box(E, -12, -183.3, -174, y - 0.5, y, '#bab4a9', 0, 'u');
    b.box(E, -12, -174.3, -174, LOW, y + 0.85, CON, 0, 'udnsew');
    solid(E, -12, -174.3, -174, LOW, y + 0.9);
    for (let i = 0; i < 6; i++) {
      const u = -67 + (i * 4) / 6,
        h = -12.55 + ((i + 1) * 1.45) / 6;
      b.box(u, u + 4 / 6 + 0.02, -186.4, -183.6, h - 1.6, h, LITE, 0, 'uwns');
      b.box(u - 0.01, u + 0.06, -186.4, -183.6, h - 0.035, h + 0.004, '#dcd6ca', 0, 'uw');
    }
    for (const v of [-186.4, -183.6]) rail(b, [-67, -12.55, v], [-63, y, v], 1, 1.4, '#5f676c');
    b.box(-63.2, -61, -183.6, -177, LOW, y, CON, 0, 'uw');
    b.box(-63.2, -62.9, -183.6, -177, LOW, y + 0.9, CON, 0, 'udnsew');
    solid(-63.2, -62.9, -183.6, -177, LOW, y + 0.9);
    solid(-67, -63, -183.6, -183.3, LOW, y + 0.9);
    b.box(-67, -63, -183.6, -183.3, LOW, y + 0.4, CON, 0, 'udnsew');
    for (const u of [-55, -48, -33, -24, -18]) {
      const v = u < -44 ? -185.6 : u < -29 ? -188.9 : -194;
      b.box(u - 1.6, u + 1.6, v - 0.25, v + 0.25, y, y + 0.45, LITE, 0, 'unsew');
      solid(u - 1.6, u + 1.6, v - 0.25, v + 0.25, y, y + 0.45);
    }
  }

  // ---- south end: raised walk on columns from the AQ, a planted court beside it, and the concrete pergola along the AQ walk ----
  {
    const D = -3.5,
      a = -80.6,
      c = -78.4,
      v0 = -101.2,
      v1 = -71.95;
    b.box(a, c, v0, v1, D - 0.6, D, '#b0ada5', 0, 'udns');
    for (const [p, q] of [
      [a - 0.12, a + 0.25],
      [c - 0.2, c],
    ]) {
      b.box(p, q, v0, v1, D - 0.95, D + 1, CON, 0, 'udnsew');
      b.box(p - 0.03, q + 0.03, v0, v1, D + 1, D + 1.06, LITE, 0, 'udnsew');
      solid(p, q, v0, v1, D - 0.95, D + 1.05);
    }
    for (let v = v1 - 4; v > v0 + 2; v -= 7.6) {
      b.box(a, a + 0.6, v - 0.4, v + 0.4, LOW, D - 0.6, LITE, 0, 'nsew');
      solid(a, a + 0.6, v - 0.4, v + 0.4, LOW, D - 0.6);
      b.box(a, -70, v - 0.18, v + 0.18, D - 1.05, D - 0.6, CON, 0, 'dns');
    }
    b.box(a + 0.3, c - 0.25, v0 - 0.04, v0 + 0.02, D, D + 2.15, '#2d3538', 2, 's');
    b.box(-78.4, -70, -101.2, -85.4, -7.6, -6.8, '#4d4030', 5, 'uw');
    for (let i = 0; i < 34; i++)
      b.leaf(
        -77.6 + R() * 7,
        -100.4 + R() * 14.4,
        -6.7,
        0.35 + R() * 0.4,
        ['#4f7038', '#5f7f3d', '#466434'][i % 3],
      );
    for (const [u, v] of [
      [-74.6, -97.5],
      [-73.6, -93],
      [-75, -88.8],
    ]) {
      b.beam([u, -6.9, v], [u + 0.3, -2.2, v + 0.2], 0.26, '#5a4636');
      for (let i = 0; i < 9; i++)
        b.leaf(
          u + (R() - 0.5) * 3.6,
          v + (R() - 0.5) * 3.6,
          -2 + R() * 2.6,
          1.1 + R() * 0.7,
          ['#6f9440', '#5f8438', '#7fa348'][i % 3],
        );
    }
    solid(-78.4, -70, -101.2, -85.4, LOW, -2.6);
    // low roof and planter in the corner between the terrace and the south bar
    b.box(-78.4, -69, -85.4, -73.1, LOW, -0.8, CON, 0, 'unw');
    roof(-78, -69.2, -85, -73.4, -0.62);
    solid(-78.4, -69, -85.4, -73.1, LOW, 1.05);
    b.box(-78.4, -66.5, -73.2, -72.85, -1, 1.02, CON, 0, 'udnsew');
    solid(-78.4, -66.5, -73.2, -72.85, -8, 1.05);
    b.box(-74.35, -74, -73.2, -71.9, -1, 1, LITE, 0, 'udnsew');
    solid(-74.35, -74, -73.2, -71.9, -8, 1.05);
    b.box(-70.6, -70.35, -73.2, -71.9, -0.2, 2.3, LITE, 0, 'udnsew');
    solid(-70.6, -70.35, -73.2, -71.9, -0.5, 2.35);
    b.box(-70.6, -68.99, -73.22, -72.83, 1, 2.3, CON, 0, 'udnsew');
    solid(-70.6, -66.4, -73.2, -72.85, -8, 2.35);
    b.box(-78.4, -78.05, -85.4, -73.2, -1, 1.02, CON, 0, 'udnsew');
    b.box(-77.6, -73.4, -76.8, -73.5, -0.8, 0.35, LITE, 0, 'unsew');
    for (let i = 0; i < 12; i++)
      b.leaf(
        -77.2 + R() * 3.4,
        -76.4 + R() * 2.5,
        0.4,
        0.35 + R() * 0.3,
        ['#7a5a45', '#8a6a4a', '#55723c'][i % 3],
      );
    b.box(-76.8, -75.2, -84, -77, -0.8, 1.4, '#9fb0b6', 0, 'unsew');
    b.box(-76.8, -72, -79, -77.2, -0.8, 1.4, '#9fb0b6', 0, 'unsew');
    b.box(-71, -26.8, -76, -73.2, -2.2, -2.18, '#55524c', 0, 'u');
    solid(-69, -26.8, -76, -72.85, LOW, 2.4);
    for (let u = -64.6; u < -27; u += 1.05) b.box(u, u + 0.2, -76.1, -73.3, 1.95, 2.45, CON, 0, 'udew');
    b.box(-64.8, -26.8, -76.15, -75.85, 2.4, 2.55, LITE, 0, 'uns');
    b.box(-27.1, -26.8, -76, -73, LOW, 2.4, CON, 0, 'e');
  }

  // ---- paving for every floor you can stand on ----
  for (const [u0, u1, v0, v1, y0, y1, o] of RCBF)
    if (o !== 'x') b.box(u0, u1, v0, v1, y0 - 3, y0, '#b8b3a8', 0, 'unsew');
  // picnic tables under the bars
  for (const [u, v, g] of [
    [-86.8, -152, -12.33],
    [-89.4, -155.5, -12.33],
    [-86.6, -129.5, -9.85],
    [-83.1, -105.4, -7.25],
  ]) {
    b.box(u - 0.4, u + 0.4, v - 0.9, v + 0.9, g + 0.7, g + 0.78, '#9a958c', 0, 'udnsew');
    b.box(u - 0.25, u + 0.25, v - 0.6, v + 0.6, g, g + 0.7, CON, 0, 'nsew');
    for (const s of [-1, 1])
      b.box(u + s * 0.75 - 0.17, u + s * 0.75 + 0.17, v - 0.85, v + 0.85, g, g + 0.44, CON, 0, 'unsew');
    addBox(u - 0.95, u + 0.95, v - 0.9, v + 0.9, g, g + 0.75);
  }
  add(b, 'Robert C. Brown Hall');
}
