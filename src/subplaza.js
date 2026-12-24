// The plaza in front of the Student Union Building: flat concrete between the Mall walkway, the raised AQ walk and the SUB, with the glass bridge over its south end.
// Layout from the map and the 2025 aerial photo, levels from the LiDAR scan, details checked by eye against visitor panoramas from September 2021.
import { addBox as box0, addTrunk, toXZ, RAMP } from './util.js';
import { Batch, C } from './mat.js';

const CON = '#aca79e',
  CON2 = '#bcb8af',
  AGG = '#8f8b82',
  WHITE = '#e8ebeb',
  STEEL = '#33393d',
  G = ['#4f7038', '#5f7f3d', '#6b8b45', '#476433'];
// the north side of the Mall mirrors the south, so its pieces are built with v flipped
class Flip extends Batch {
  constructor(m) {
    super(true);
    this.m = m;
  }
  tri(a, b, c, n, ...r) {
    const f = (q) => q && [q[0], q[1], q[2] * this.m];
    return super.tri(f(a), f(b), f(c), f(n), ...r);
  }
}
export function subPlaza(done, R, rail, m = 1) {
  const b = new Flip(m),
    P = -6.9,
    D = -3.5,
    S = m > 0 ? 17.3 : 19,
    up = [0, 1, 0],
    addBox = (a, c, d, e, y0, y1) => (m > 0 ? box0(a, c, d, e, y0, y1) : box0(a, c, -e, -d, y0, y1)),
    trunk = (u, v, r) => addTrunk(...toXZ(u, v * m), r);
  const flat = (a, c, d, e, y, col, k = 0) => b.quad([a, y, d], [c, y, d], [c, y, e], [a, y, e], up, col, k),
    solid = (a, c, d, e, y0, y1, col, k = 0, f = 'unsew', fac) => {
      b.box(a, c, d, e, y0, y1, col, k, f, fac);
      addBox(a, c, d, e, y0, y1);
    };
  // ---- floor: cast slabs with open joints, and a field of dark granite planks by the entrance ----
  const slabs = (a, c, d, e, s = 3.9) => {
    const nu = Math.max(1, Math.round((c - a) / s)),
      nv = Math.max(1, Math.round((e - d) / s)),
      pu = (c - a) / nu,
      pv = (e - d) / nv;
    flat(a, c, d, e, P - 0.02, '#77746d');
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++)
        flat(
          a + i * pu + 0.015,
          a + (i + 1) * pu - 0.015,
          d + j * pv + 0.015,
          d + (j + 1) * pv - 0.015,
          P,
          ['#c3c0b8', '#bebbb3', '#c8c5bd', '#b9b6ae'][(R() * 4) | 0],
        );
  };
  if (m < 0) slabs(-105.3, -80.6, S, 31.4, 2.4);
  else {
    slabs(-100, -80.6, S, 78.6);
    slabs(-128, -100, 28.6, 37);
    slabs(-134, -128, 28.6, 78.6);
    slabs(-80.6, -78.4, S, 78.6, 2.2);
    flat(-78.4, -74.2, 69.6, 78.6, P, '#b9b6ae');
  }
  if (m < 0) slabs(-80.6, -78.4, S, 70, 2.2);
  if (m > 0) {
    flat(-134, -100, S, 28.6, P - 0.02, '#55575a');
    const cols = ['#9c9d9b', '#8f9190', '#a9a8a4', '#7f8180', '#b0aea9', '#969795'];
    for (let v = S; v < 28.55; v += 0.283)
      for (let u = -134 - R() * 1.4; u < -100;) {
        const l = 1 + R() * 0.9,
          a = Math.max(u, -134),
          c = Math.min(u + l, -100);
        if (c - a > 0.1) {
          const g = a > -109.6 && c < -102.6 && v > 21;
          flat(a + 0.008, c - 0.008, v + 0.008, v + 0.275, P, g ? '#7b7d7c' : cols[(R() * 6) | 0]);
        }
        u += l;
      }
  }
  if (m > 0) addBox(-134.3, -134, S, 21.4, P - 3, -3.05); // Maggie Benston's corner carries on to the Mall
  // steel grate over the service shaft
  if (m > 0) {
    flat(-89.8, -87.6, 26, 34.6, P + 0.004, '#4a4e51');
    for (let v = 26.1; v < 34.6; v += 0.22)
      b.box(-89.8, -87.6, v, v + 0.05, P, P + 0.02, '#83888b', 0, 'uns');
    for (let u = -89.8; u <= -87.5; u += 0.55)
      b.box(u - 0.02, u + 0.02, 26, 34.6, P, P + 0.024, '#8f9497', 0, 'uew');
  }

  // ---- under the Mall's south walkway: open between deep concrete piers, timber slats overhead ----
  {
    const a = m > 0 ? -122.5 : -105.3,
      c = -83,
      B = m > 0 ? 12.7 : 12.3,
      y = P + 0.05;
    b.box(a, c, B, S, y - 1, y, '#b3afa6', 0, 'us');
    b.box(a, c, B, S, D - 0.74, D - 0.7, '#5a4230', 6, 'd');
    for (let u = a + 0.3; u < c; u += 0.62)
      b.box(u, u + 0.16, B + 0.4, S - 0.4, D - 0.92, D - 0.74, '#7c5638', 6, 'dew');
    for (const v of [B, S - 0.55]) b.box(a, c, v, v + 0.55, D - 0.95, D - 0.5, CON, 0, 'dns');
    for (let u = -121.6; u < -84; u += 4.35) {
      if (u < a + 0.5) continue;
      solid(u - 0.38, u + 0.38, S - 2.2, S - 0.02, y, D - 0.7, AGG, 0, 'nsew');
      solid(u - 0.25, u + 0.25, B + 0.05, B + 0.75, y, D - 0.7, AGG, 0, 'nsew');
    }
    solid(a - 0.4, a, B, S, P - 1, D - 0.1, CON, 0, 'e');
    solid(c, -80.7, B, S, P - 1, D - 0.05, CON, 0, 'sw');
    solid(-80.7, -76, B, B + 0.3, P - 1, D - 0.05, CON, 0, 's');
    for (const [u0, u1] of [[-82.8, -81.2]]) {
      b.box(u0, u1, S - 0.01, S + 0.06, P + 1, P + 2.3, '#2e3437', 0, 'udsew');
      b.box(u0 + 0.08, u1 - 0.08, S + 0.06, S + 0.07, P + 1.08, P + 2.22, '#d9d3c2', 0, 's');
    }
    b.box(-76.3, -74.2, S - 0.32, S, P - 1, -0.9, CON, 0, 'swe');
    addBox(-76.3, -74.2, S - 0.32, S, P - 1, -0.9);
    // the flank of the AQ stairs, seen through the piers
    for (const [u0, y0, u1, y1] of [
      [-95, -6.75, -91, -5.7],
      [-91, -5.7, -88.5, -5.7],
      [-88.5, -5.7, -83, D],
    ])
      b.quad([u0, P - 0.5, B], [u1, P - 0.5, B], [u1, y1, B], [u0, y0, B], [0, 0, 1], CON2, 0);
  }

  // ---- AQ side: a raised walk on columns, trees growing up behind it, lit rooms beyond ----
  const a = -80.6,
    c = -78.4,
    e = m > 0 ? 69.6 : 71.95,
    g = m > 0 ? 64.6 : 71.95;
  if (m < 0) b.box(a - 0.05, a + 0.1, 31.4, e, P - 3.6, P, CON, 0, 'w');
  flat(a, c, S, g, D, '#b0ada5');
  b.box(a, c, S, e, D - 0.6, D - 0.02, CON, 0, 'dnsew');
  b.box(a - 0.12, a + 0.25, S, g, D - 0.95, D + 1, AGG, 0, 'udnsew');
  addBox(a - 0.12, a + 0.25, S, g, D - 0.95, D + 1.05);
  b.box(a - 0.16, a + 0.29, S, g, D + 1, D + 1.06, CON2, 0, 'udnsew');
  b.box(c - 0.2, c, S + 0.4, g, D - 0.6, D + 0.95, CON2, 0, 'udnsew');
  addBox(c - 0.2, c, S + 0.4, g, D - 0.6, D + 1);
  if (m < 0) solid(c, -74.2, e - 0.3, e, P - 3, D + 1, CON2);
  for (let v = 22.4; v < 64; v += 7.9) {
    solid(a + 0.05, a + 0.5, v - 0.55, v + 0.55, P, D - 0.6, AGG, 0, 'nsew');
    b.box(a, -74.4, v - 0.2, v + 0.2, D - 1, D - 0.6, CON, 0, 'udnsew');
  }
  b.box(-78.4, -74.6, S, e, P - 0.3, P + 0.14, '#4d4030', 5, 'unsew');
  for (let i = 0; i < 70; i++)
    b.leaf(-77.9 + R() * 3, S + 2 + R() * 47, P + 0.02, 0.22 + R() * 0.28, G[(R() * 4) | 0]);
  b.box(-74.6, -74.2, S, e, P - 1, -3.4, '#857f74', 4, 'w', [3.4, 2.15, 0.9, 0.84]);
  b.box(-74.9, -74.2, S, e, -3.5, -0.02, CON, 0, 'dwns');
  addBox(-74.7, -74.2, S, e, P - 1, -0.1);
  for (let i = 0; i < 9; i++) {
    const v = S + 2.2 + i * 5.4;
    b.box(-74.64, -74.6, v, v + 1.9, P + 0.9, P + 2.9, i % 3 ? '#e3ad57' : '#c98a3a', 0, 'w');
  }
  // guards where the Mall walkway meets it
  solid(-83, a, S - 0.35, S, D - 0.7, D + 1, CON2, 0, 'udnsew');
  solid(c, -76, S - 0.35, S, D - 0.7, D + 1, CON2, 0, 'udnsew');
  // ---- AQ terrace, level with the concourse ----
  flat(-74.2, -66.4, S, e, 0, '#c2c0ba', 1);
  b.box(-74.2, -66.4, S, e, -1, -0.02, CON, 0, 'ns');
  solid(-74.35, -74, S, g, -0.9, 1, CON2, 0, 'udnsew');
  if (m > 0) solid(-78.4, -66.4, e, e + 0.35, P - 1, 1, CON2, 0, 'udnsew');
  // the planted bed at each corner carries a long ramp from the terrace up to the raised walk around the AQ
  {
    const x0 = -70.6,
      x1 = -66.5,
      v0 = RAMP[0],
      v1 = RAMP[1],
      H = 1.3,
      Y = (v) => H * Math.min(1, Math.max(0, (v - v0) / (v1 - v0))),
      n = 12,
      GR = ['#6f8f45', '#688840'];
    for (let i = 0; i < n; i++) {
      const a = v0 + ((v1 - v0) * i) / n,
        c = v0 + ((v1 - v0) * (i + 1)) / n,
        mid = (v) => -69.55 + ((v - v0) / (v1 - v0)) * 1.7,
        r = 0.85,
        q = (p0, p1, s0, s1, dy, col, k) =>
          b.quad([p0, Y(a) + dy, a], [p1, Y(a) + dy, a], [s1, Y(c) + dy, c], [s0, Y(c) + dy, c], up, col, k);
      q(x0 + 0.2, mid(a) - r, x0 + 0.2, mid(c) - r, 0.004, GR[i & 1], 5);
      q(mid(a) + r, x1, mid(c) + r, x1, 0.004, GR[i & 1], 5);
      q(mid(a) - r, mid(a) + r, mid(c) - r, mid(c) + r, 0.004, '#d0cdc5', 0);
      const h0 = Math.max(0.34, Y(a) + 0.34),
        h1 = Math.max(0.34, Y(c) + 0.34);
      b.quad([x0 + 0.2, h0, a], [x0, h0, a], [x0, h1, c], [x0 + 0.2, h1, c], up, CON2, 0);
      for (const [x, s] of [
        [x0, -1],
        [x0 + 0.2, 1],
      ])
        b.quad([x, -0.2, a], [x, -0.2, c], [x, h1, c], [x, h0, a], [s, 0, 0], CON2, 0);
      addBox(x0, x0 + 0.2, a, c, -0.5, h1 + 0.5);
    }
    for (const s of [-1, 1]) {
      const o = (v) => -69.55 + ((v - v0) / (v1 - v0)) * 1.7 + s * 0.95;
      b.beam([o(v0 + 0.6), Y(v0 + 0.6) + 0.92, v0 + 0.6], [o(v1), H + 0.92, v1], 0.05, '#5f676c');
      for (let k = 0; k <= 9; k++) {
        const v = v0 + 0.6 + ((v1 - v0 - 0.6) * k) / 9;
        b.beam([o(v), Y(v), v], [o(v), Y(v) + 0.92, v], 0.045, '#5f676c');
      }
    }
    b.box(x0 - 0.03, x0 + 0.23, v0 - 0.22, v0 + 0.02, -0.2, 0.42, CON2, 0, 'udnsew');
    // landing at the top, then the raised walk along the outside of the AQ
    flat(x0, x1, v1, e, H, '#c2c0ba', 1);
    b.box(x0, x0 + 0.25, v1, e, -0.2, H + 1, CON2, 0, 'udnsew');
    addBox(x0, x0 + 0.25, v1, e, -0.5, H + 1);
    // the floor runs in under the building beside it (to 72.5) so there is no crack along its wall
    const z1 = m > 0 ? 70.9 : 71.95,
      w1 = m > 0 ? -33.6 : 66.5;
    flat(x1, w1, 66.49, z1, H, '#c2c0ba', 1);
    if (m < 0) {
      flat(x0, -7.8, z1, 72.9, H, '#c2c0ba', 1);
      flat(-74.2, x0, z1, 72.9, 0, '#c2c0ba', 1);
    }
    b.box(x1, w1, 66.49, z1, -1.5, H - 0.02, CON, 0, m > 0 ? 'se' : 's');
    if (m > 0) solid(w1, w1 + 0.3, 66.85, z1, 0, H + 1, CON2);
    else {
      /* balustrade: src/edu.js */
    }
    // parapet where the raised halls meet the terrace
    solid(-66.75, -66.42, 48.4, 66.6, -0.3, H + 0.95, CON2, 0, 'udnsew');
    b.box(-66.8, -66.37, 48.35, 66.65, H + 0.95, H + 1.02, '#cfccc4', 0, 'udnsew');
  }

  if (m < 0) return northPlaza(b, R, solid, flat, trunk, P, S, done);
  // ---- planting bed and the long timber bench with light under its edge ----
  const bench = (u0, u1, v0, v1) => {
    const y = P;
    b.box(u0 + 0.18, u1 - 0.18, v0 + 0.18, v1 - 0.18, y, y + 0.34, '#a9a69e', 0, 'nsew');
    b.box(u0 + 0.14, u1 - 0.14, v0 + 0.14, v1 - 0.14, y + 0.28, y + 0.35, '#ffc46a', 0, 'nsew');
    b.box(u0 - 0.06, u1 + 0.06, v0 - 0.06, v1 + 0.06, y - 0.0, y + 0.012, '#e9c48a', 0, 'u');
    const along = v1 - v0 > u1 - u0;
    b.box(u0, u1, v0, v1, y + 0.36, y + 0.5, '#8a7159', 6, 'dnsew');
    flat(u0, u1, v0, v1, y + 0.48, '#5d4a39');
    for (let t = along ? u0 : v0; t < (along ? u1 : v1) - 0.05; t += 0.115)
      along
        ? b.box(
            t,
            t + 0.085,
            v0,
            v1,
            y + 0.48,
            y + 0.505,
            ['#9b826a', '#8c745d', '#a68d74'][(R() * 3) | 0],
            6,
            'uew',
          )
        : b.box(
            u0,
            u1,
            t,
            t + 0.085,
            y + 0.48,
            y + 0.505,
            ['#9b826a', '#8c745d', '#a68d74'][(R() * 3) | 0],
            6,
            'uns',
          );
    addBox(u0, u1, v0, v1, y, y + 0.5);
  };
  bench(-88.2, -86.4, 35.4, 61);
  bench(-88.2, -86.6, 67.4, 74.4);
  bench(-96.2, -92.9, 28.3, 31.6);
  bench(-96.2, -92.9, 34.9, 38.2);
  b.box(-86.2, -83.4, 35.4, 61, P - 0.2, P + 0.05, '#4a3f2f', 5, 'unsew');
  for (let i = 0; i < 1100; i++) {
    const u = -86.1 + R() * 2.6,
      v = 35.6 + R() * 25.2,
      h = 0.45 + R() * 0.4,
      t = R() * 6.28,
      q = G[(R() * 4) | 0];
    for (const o of [0, 2.1])
      for (const k of [0.4, -0.4])
        b.tri(
          [u - 0.09, P + 0.04, v],
          [u + 0.09, P + 0.04, v],
          [u + Math.cos(t + o) * 0.26, P + h, v + Math.sin(t + o) * 0.22],
          [0, 0.9, k],
          C(q),
          5,
        );
  }
  addBox(-86.2, -83.4, 35.4, 61, P - 0.2, P + 0.12);
  // ---- light well with its bar fence ----
  solid(-95.4, -92.7, 40.6, 57.4, P - 0.2, P + 0.16, '#d0cdc5');
  flat(-95, -93.1, 41, 57, P + 0.17, '#1c2022');
  for (const [p, q] of [
    [
      [-95, 41],
      [-93.1, 41],
    ],
    [
      [-93.1, 41],
      [-93.1, 57],
    ],
    [
      [-93.1, 57],
      [-95, 57],
    ],
  ]) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      n = Math.round(l / 0.16);
    for (let i = 0; i <= n; i++) {
      const u = p[0] + ((q[0] - p[0]) * i) / n,
        v = p[1] + ((q[1] - p[1]) * i) / n;
      b.box(u - 0.03, u + 0.03, v - 0.03, v + 0.03, P + 0.16, P + 1.3, '#5f676c', 0, 'nsew');
    }
    b.beam([p[0], P + 1.3, p[1]], [q[0], P + 1.3, q[1]], 0.07, '#5f676c');
  }
  addBox(-95.1, -93, 40.9, 57.1, P, P + 1.35);
  // three red umbrellas with tables
  for (const q of [
    [-92.5, 23.4],
    [-86.6, 22.4],
    [-84, 28.4],
  ])
    umbrella(b, ...q, P, trunk);

  // ---- the two-level glass bridge from the AQ to the SUB ----
  {
    const u0 = -94.6,
      u1 = -74.2,
      v0 = 64.6,
      v1 = e,
      GL = '#a9d3ce';
    for (const [x0, x1, y] of [
      [u0, c, D],
      [u0, u1, 0],
    ]) {
      flat(x0, x1, v0, v1, y, '#aeb6b5');
      b.box(x0, x1, v0, v1, y - 0.45, y - 0.02, '#c3cccb', 0, 'dnsew');
      for (const v of [v0, v1 - 0.06]) {
        const t = y === 0 ? 1.15 : 3.0;
        b.box(x0, x1, v, v + 0.06, y, y + t, GL, 2, 'uns');
        addBox(x0, x1, v - 0.04, v + 0.1, y - 0.4, y + 1.2);
        for (let u = x0; u <= x1 + 0.01; u += 1.7)
          b.box(u - 0.03, u + 0.03, v - 0.05, v + 0.11, y - 0.4, y + t + 0.05, WHITE, 0, 'nsew');
        b.box(x0, x1, v - 0.03, v + 0.09, y + t, y + t + 0.07, WHITE, 0, 'udns');
      }
    }
    solid(u0 - 0.2, u0, v0, v1, D, 1.2, '#39505c', 2, 'e');
    for (const u of [-88.6, -81.4])
      for (const v of [v0 + 0.7, v1 - 0.7]) {
        b.drum(u, v, 0.2, 0.2, P, D - 0.4, 10, '#c9cdcc');
        trunk(u, v, 0.22);
      }
  }
  // ---- glass canopy on steel posts at the west end, silver tiles behind it ----
  {
    const y = -3.7;
    b.box(-130.4, -125.6, 18.2, 31.2, y, y + 0.1, '#9fd0cb', 8, 'ud');
    for (let v = 18.4; v < 31.3; v += 2.1) b.beam([-130.4, y + 0.14, v], [-125.6, y + 0.14, v], 0.12, STEEL);
    for (const u of [-130, -126])
      for (const v of [19, 24.8, 30.6]) {
        b.drum(u, v, 0.1, 0.1, P, y, 8, '#6f777a');
        trunk(u, v, 0.12);
      }
    for (let v = S + 0.3; v < 31; v += 0.75)
      for (let k = 0; k < 5; k++)
        b.box(
          -131.75,
          -131.66,
          v,
          v + 0.71,
          P + k * 0.72,
          P + k * 0.72 + 0.68,
          ['#a8adb0', '#b5babc', '#9fa5a8'][(k * 3 + ((v * 4) | 0)) % 3],
          0,
          'ens',
        );
  }
  // the sandwich board every campus cafe needs
  {
    const u = -98.4,
      v = 24.6;
    b.quad(
      [u - 0.3, P, v - 0.22],
      [u + 0.3, P, v - 0.22],
      [u + 0.3, P + 1, v],
      [u - 0.3, P + 1, v],
      [0, 0.2, -1],
      '#23282b',
      0,
    );
    b.quad(
      [u - 0.3, P, v + 0.22],
      [u + 0.3, P, v + 0.22],
      [u + 0.3, P + 1, v],
      [u - 0.3, P + 1, v],
      [0, 0.2, 1],
      '#23282b',
      0,
    );
    b.quad(
      [u - 0.22, P + 0.2, v - 0.19],
      [u + 0.22, P + 0.2, v - 0.19],
      [u + 0.22, P + 0.6, v - 0.1],
      [u - 0.22, P + 0.6, v - 0.1],
      [0, 0.2, -1],
      '#e9d9b8',
      0,
    );
    trunk(u, v, 0.3);
  }
  done(b);
}
function umbrella(b, u, v, P, trunk) {
  b.drum(u, v, 0.04, 0.04, P, P + 2.6, 8, '#d5d8d9');
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * 6.2832,
      s = ((i + 1) / 8) * 6.2832,
      A = [u + Math.cos(t) * 1.5, P + 2.2, v + Math.sin(t) * 1.5],
      B = [u + Math.cos(s) * 1.5, P + 2.2, v + Math.sin(s) * 1.5],
      T = [u, P + 2.72, v];
    b.quad(
      A,
      B,
      T,
      T,
      [Math.cos(t + 0.39) * 0.3, 0.95, Math.sin(t + 0.39) * 0.3],
      i % 2 ? '#d8432a' : '#cf3c25',
      0,
    );
    b.quad(A, B, T, T, [0, -1, 0], '#a5301e', 0);
  }
  b.drum(u, v, 0.5, 0.5, P + 0.7, P + 0.74, 14, '#cfd2d2');
  trunk(u, v, 0.5);
  for (const t of [0.4, 2.5, 4.6]) {
    const x = u + Math.cos(t) * 0.95,
      z = v + Math.sin(t) * 0.95;
    b.box(x - 0.2, x + 0.2, z - 0.2, z + 0.2, P, P + 0.44, '#3a3e41');
    b.box(x - 0.22, x + 0.22, z - 0.22, z + 0.22, P + 0.44, P + 0.48, '#c9402a', 0, 'udnsew');
  }
}
// the small plaza between the library and the AQ stairs: pale slabs, a low wall, two umbrellas, stone seats and one planted tree
function northPlaza(b, R, solid, flat, trunk, P, S, done) {
  solid(-105.5, -105.1, S, 31.6, P - 6.5, P + 1, CON2, 0, 'unsew');
  solid(-105.1, -80.7, 31.2, 31.6, P - 3, P + 1, CON2, 0, 'unsew');
  for (const [u, v] of [
    [-93.7, 23.4],
    [-86, 23.9],
  ])
    umbrella(b, u, v, P, trunk);
  solid(-99.4, -92.8, 28.9, 30.2, P, P + 0.48, '#d9d7d1');
  solid(-103.6, -102.5, 22.4, 28.6, P, P + 0.48, '#d9d7d1');
  solid(-88.4, -83.4, 27.4, 31, P, P + 0.6, CON2);
  flat(-88.1, -83.7, 27.7, 30.7, P + 0.61, '#4d4030', 5);
  b.beam([-86, P + 0.5, 29.2], [-86, P + 2.4, 29.2], 0.16, '#5b4a3a');
  for (const [x, z, y, r] of [
    [0, 0, 2.2, 1.35],
    [0.8, 0.5, 1.9, 0.9],
    [-0.9, -0.3, 2, 1],
    [0.2, -0.7, 2.6, 0.8],
  ])
    b.leaf(-86 + x, 29.2 + z, P + y, r, G[(R() * 4) | 0]);
  for (let i = 0; i < 9; i++)
    b.leaf(-87.7 + R() * 3.6, 28 + R() * 2.4, P + 0.55, 0.3 + R() * 0.2, G[(R() * 4) | 0]);
  done(b);
}
