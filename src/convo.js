// Convocation Mall as it stands after the plaza renewal, drawn from photographs: the two-layer timber and steel roof, the open concrete louvres,
// the covered arcades under the walkways, the granite, the floating ring of the fountain, and the furniture. u runs east, v runs south, metres.
import { W, addBox } from './util.js';
import { C } from './mat.js';

const N = -19,
  S = 17.3,
  A = -12.3,
  B = 12.7,
  Yd = -3.5,
  Ym = -6.8,
  Yp = -6.75,
  n3 = [0, 1, 0];
const CON = '#b3afa6',
  CON2 = '#bfbbb2',
  PALE = '#d2cfc7',
  WOOD = '#b5784c',
  STEEL = '#9da5a8',
  TIM = ['#a06748', '#87523a', '#ae7656'];
/** Open arcades under the walkways: [side, u0, u1, floor, what the back is: 'view' or 'glass'] */
export const ARC = [
  [-1, -245.2, -221.7, Yp, 'view'],
  [1, -245.2, -221.7, Yp, 'view'],
  [1, -211.7, -144.3, Ym, 'glass'],
  [-1, -120.8, -105.3, Yp, 'glass'],
];
export const inArc = (s, u) => ARC.some((a) => a[0] === s && u > a[1] - 0.01 && u < a[2] + 0.01);
// The walkways become an upper level with a floor underneath, the same way the map already treats the two by the AQ stairs.
{
  for (const p of W.plat)
    if (
      p[4] === -3.5 &&
      p[5] === -3.5 &&
      ((p[2] === -19 && (p[0] === -245.5 || p[0] === -150)) || (p[0] === -245.5 && p[3] === 17.3))
    )
      W.up.push(p.slice());
  W.plat.unshift(...ARC.map(([s, a, c, y]) => [a, c, s < 0 ? N : B, s < 0 ? A : S, y, y]));
}

export function buildConvo(b, life, R, h) {
  const { wall, fountain } = h,
    M = 10,
    box = (...a) => b.box(...a),
    beam = (p, q, w, c, k = M) => b.beam(p, q, w, c, k);
  // ---- arcades: blade walls carrying the walkway, a dark soffit with cedar slats across it, beams, round lamps ----
  for (const [s, u0, u1, y, back] of ARC) {
    const V = (a, c) => (s < 0 ? [A - c, A - a] : [B + a, B + c]),
      D = s < 0 ? 6.7 : 4.6,
      up = -3.86,
      L = u1 - u0;
    box(u0, u1, ...V(0, D), y - 2, y, CON2, 1, 'u');
    box(u0, u1, ...V(0, D), up, up + 0.05, '#17181a', 0, 'd');
    for (let u = u0 + 0.1; u < u1 - 0.1; u += 0.215)
      box(u, u + 0.085, ...V(0.35, D - 0.3), up - 0.22, up - 0.08, WOOD, 6, 'dew');
    const st = back === 'view' ? 2.93 : 4.68,
      n = Math.round(L / st);
    for (let i = 0; i <= n; i++) {
      const u = Math.min(u1 - 0.22, Math.max(u0 + 0.22, u0 + (L * i) / n)),
        [c, d] = back === 'view' ? V(0.42, 1.75) : V(0.42, 1.25),
        w = back === 'view' ? 0.19 : 0.38;
      box(u - w, u + w, c, d, y, up, CON, 0, 'nsew');
      addBox(u - w, u + w, c, d, y - 0.3, up);
      box(u - 0.17, u + 0.17, ...V(1.2, D), up - 0.36, up, CON2, 0, 'dew');
      if (back === 'view') {
        const [e, f] = V(D - 0.62, D - 0.28);
        box(u - 0.16, u + 0.16, e, f, y, up, CON, 0, 'nsew');
      }
      if (i < n)
        for (const q of [1.5, D - 1.6])
          (b.drum(u + L / n / 2, s < 0 ? A - q : B + q, 0.11, 0.11, up - 0.3, up - 0.1, 10, '#fff1d6', 11),
            box(
              u + L / n / 2 - 0.11,
              u + L / n / 2 + 0.11,
              ...V(q - 0.11, q + 0.11),
              up - 0.31,
              up - 0.3,
              '#fff1d6',
              11,
              'd',
            ));
    }
    const f = s < 0 ? 's' : 'n',
      e = V(back === 'glass' && s > 0 ? D - 1 : D - 0.28, D);
    if (back === 'view') {
      box(u0, u1, ...e, y - 1, y + 0.95, CON, 0, 'nsu');
      for (let i = 0; i < 6; i++)
        box(
          u0,
          u1,
          ...V(D - 0.34, D - 0.3),
          y + 1.02 + i * 0.155,
          y + 1.14 + i * 0.155,
          i % 2 ? '#a9764f' : '#9c6c49',
          6,
          'nsud',
        );
      for (let u = u0 + 2.4; u < u1 - 2; u += 6.1) seat(u, s < 0 ? A - D + 1.15 : B + D - 1.15, y, 2.4);
    } else {
      box(u0, u1, ...e, y, up, '#2b3439', 4, f, [2.86, 2.34, 0.95, 0.93]);
    }
    addBox(u0, u1, ...e, -17, up);
    for (const u of [u0 - 0.3, u1]) {
      if (s < 0 && u > -106) continue;
      box(u, u + 0.3, ...V(0, D), y - 0.3, up, CON, 0, 'ew');
      addBox(u, u + 0.3, ...V(0, D), y - 0.3, up);
    }
  }
  function seat(u, v, y, w) {
    box(u - w / 2, u + w / 2, v - 0.27, v + 0.27, y + 0.36, y + 0.46, PALE, 0, 'udnsew');
    for (const q of [-0.35, 0.35])
      box(u + w * q - 0.12, u + w * q + 0.12, v - 0.2, v + 0.2, y, y + 0.36, CON);
    addBox(u - w / 2, u + w / 2, v - 0.27, v + 0.27, y, y + 0.46);
  }

  // ---- the louvre walls that hold the roof up ----
  const w0 = -214.6,
    w1 = -135.6,
    r0 = -220,
    r1 = -131,
    n0 = -19,
    n1 = 19.7,
    yb = 3.95,
    yt = 6.45;
  for (const s of [-1, 1]) {
    const f = (a, c) => (s < 0 ? [-15.7 - c, -15.7 - a] : [13.9 + a, 13.9 + c]);
    box(w0 - 0.5, w1 + 0.5, ...f(-0.55, 1.0), 3.42, 3.86, CON2, 0, 'udnsew');
    box(w0 - 0.2, w1 + 0.2, ...f(-0.25, 0.8), 3.05, 3.42, CON, 0, 'dnsew');
    if (s < 0) {
      box(w0, w1, ...f(-0.2, 0.75), 0.02, 0.42, CON2, 0, 'udnsew');
      box(w0, w1, ...f(1.9, 3.6), 0.1, 3.5, CON, 0, 'dnsew');
      addBox(w0, w1, ...f(-0.2, 3.6), 0, 3.9);
    } else addBox(w0, w1, ...f(-0.2, 0.8), 0.1, 3.9);
    const n = Math.round((w1 - w0) / 1.175);
    for (let i = 0; i <= n; i++) {
      const u = w0 + ((w1 - w0) * i) / n,
        k = (((i + (s < 0 ? 2 : 5)) % 8) + 8) % 8;
      box(u - 0.085, u + 0.085, ...f(-0.14, 0.78), s < 0 ? 0.4 : i % 2 ? 0.12 : 0.34, 3.06, CON2, 0, 'dnsew');
      if (i === n) break;
      const p = w0 + ((w1 - w0) * (i + 1)) / n;
      if (k < 3) box(u + 0.08, p - 0.08, ...f(0.3, 0.44), s < 0 ? 0.4 : 0.3, 3.06, CON, 0, 'dns');
      else if (s < 0) {
        box(u + 0.3, p - 0.3, ...f(1.7, 1.9), 1.55, 2.7, '#20272b', 4, 's', [1.15, 0.57, 0.9, 0.9]);
        if (i % 2) b.drum(u + 0.59, -15.7 - 1.1, 0.1, 0.12, 2.55, 2.9, 8, '#24272a', M);
      }
    }
    // columns: down to the walkway, and full height with banners where the Mall opens to the library
    const cs = [];
    for (let u = -207.98; u < -136; u += 9.38) cs.push(u);
    for (const u of [w0 + 0.5, ...cs, w1 - 0.5]) {
      const open = s < 0 && u > -203 && u < -150;
      if (open) continue;
      box(u - 0.36, u + 0.36, ...f(-0.02, 0.74), Yd, 3.06, CON, 0, 'nsew');
      addBox(u - 0.36, u + 0.36, ...f(-0.02, 0.74), Yd, 0.2);
    }
    for (const u of [w0 + 1, ...cs, w1 - 1])
      box(u - 0.5, u + 0.5, ...f(0.0, 0.5), 3.84, yb + 0.1, CON, 0, 'nsew');
    if (s > 0) {
      box(w0, w0 + 8.8, ...f(0.18, 0.6), Yd, 0.3, CON, 0, 'udnsew');
      addBox(w0, w0 + 8.8, ...f(0.18, 0.6), Yd, 0.3);
    }
  }
  // the library side: a tall screen of fins in front of the glass, sloping boxes above it, a sill beam, then the shopfront
  {
    const z = [-203, -150],
      g = (a, c) => [N + a, N + c];
    for (const [a, c] of [
      [w0, z[0]],
      [z[1], w1],
    ])
      box(a, c, ...g(-0.05, 0.1), Yd, 0.1, '#39434a', 4, 's', [3.6, 2.34, 0.94, 0.88]);
    box(...z, ...g(-0.05, 0.1), Ym, 0.1, '#22292d', 4, 's', [3.4, 2.34, 0.95, 0.92]);
    addBox(...z, N - 0.5, N + 0.1, -17, 0.1);
    box(...z, N - 0.5, N, -17, Yd, CON, 4, 'n', [4.2, 3.6, 0.62, 0.5]);
    box(...z, ...g(0, 1.15), Ym + 2.72, Ym + 3.16, CON2, 0, 'udnsew');
    let i = 0;
    for (let u = z[0] + 0.6; u < z[1]; u += 1.172, i++) {
      const full = i % 2 === 0;
      box(
        u - 0.1,
        u + 0.1,
        ...g(0.1, full ? 1.35 : 0.95),
        full ? Ym : Ym + 2.35,
        -0.55,
        '#cbc8c0',
        0,
        'dnsew',
      );
      if (full) addBox(u - 0.1, u + 0.1, ...g(0.1, 1.35), Ym, Ym + 2.7);
    }
    for (let k = 0, u = z[0]; u < z[1] - 0.1; u += 2.345, k++) {
      const d = k % 4 < 2 ? 2.7 : 1.5,
        y0 = -0.62,
        c = Math.min(u + 2.345, z[1]),
        P = (q, y, v) => [q, y, v];
      box(u, c, ...g(0, d), -0.1, 0.12, CON, 0, 'udsew');
      b.quad(
        P(u, y0, N + 0.1),
        P(c, y0, N + 0.1),
        P(c, -0.1, N + d),
        P(u, -0.1, N + d),
        [0, -0.95, 0.3],
        CON2,
        0,
      );
      for (const [q, m] of [
        [u, -1],
        [c, 1],
      ])
        b.tri([q, y0, N + 0.1], [q, -0.1, N + d], [q, -0.1, N + 0.1], [m, 0, 0], C(CON2), 0);
    }
    for (let u = -198.6; u < -151; u += 9.4) {
      box(u - 0.42, u + 0.42, -15.75, -14.9, Ym, 3.06, CON2, 0, 'nsew');
      addBox(u - 0.42, u + 0.42, -15.75, -14.9, Ym, 3.5);
      for (const m of [-1, 1]) banner(u, m);
      for (const d of [-1.72, 1.72]) settle(u + d, -14.5, 1, Ym);
      for (const d of [-3.75, 3.75]) {
        box(u + d - 0.75, u + d + 0.75, -14.95, -14.1, Ym, Ym + 0.36, PALE, 0, 'unsew');
        addBox(u + d - 0.75, u + d + 0.75, -14.95, -14.1, Ym, Ym + 0.36);
      }
    }
    for (const u of [-193.9, -175.1, -156.3]) {
      box(u - 2.1, u + 2.1, -17.3, -16.5, Ym, Ym + 0.72, '#8f9596', 0, 'nsew');
      box(u - 2.02, u + 2.02, -17.22, -16.58, Ym + 0.6, Ym + 0.66, '#35281d', 5, 'u');
      addBox(u - 2.1, u + 2.1, -17.3, -16.5, Ym, Ym + 0.8);
      for (let k = 0; k < 7; k++) {
        const q = u - 1.8 + k * 0.6;
        k % 3
          ? life.grass(q, Ym + 0.64, -16.9, 0.55)
          : life.shrub(q, Ym + 0.6, -16.9, 0.3, ['#5b7d2f', '#4b6c2a', '#6d8f3a']);
      }
    }
    box(-202.6, -200.4, -18.6, -17.4, Ym, Ym + 2.3, '#1d2124', M, 'unsew');
    addBox(-202.6, -200.4, -18.6, -17.4, Ym, Ym + 2.3);
  }

  // a red banner hanging in folds from a pole that leans out from its column
  function banner(u, m) {
    const P0 = [u + m * 0.3, -0.35, -14.92],
      P1 = [u + m * 1.62, 1.9, -14.05];
    beam(P0, P1, 0.045, '#8c9396');
    const nx = 9,
      ny = 6,
      at = (i, j) => {
        const t = 0.22 + (0.76 * i) / nx,
          d = j / ny,
          w = Math.sin(i * 1.9 + m) * 0.1 * d + Math.sin(i * 0.8 + 1) * 0.05 * d,
          q = u + m * 0.55;
        const x = P0[0] + (P1[0] - P0[0]) * t;
        return [
          x + (q - x) * d * 0.1,
          P0[1] + (P1[1] - P0[1]) * t - d * (1.55 + (0.3 * i) / nx) - 0.03,
          P0[2] + (P1[2] - P0[2]) * t + w,
        ];
      };
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const p = at(i, j),
          q = at(i + 1, j),
          r = at(i + 1, j + 1),
          t = at(i, j + 1),
          a = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
          c = [t[0] - p[0], t[1] - p[1], t[2] - p[2]],
          n = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]],
          l = Math.hypot(...n) || 1,
          e = n.map((z) => z / l),
          g = e.map((z) => -z),
          col = C(i % 3 === 1 ? '#a5172b' : '#c4203a');
        b.tri(p, q, r, e, col, 12);
        b.tri(p, r, t, e, col, 12);
        b.tri(p, q, r, g, col, 12);
        b.tri(p, r, t, g, col, 12);
      }
  }
  // high-backed cedar bench on a pale plinth with a glass screen either side. s: which way it faces
  function settle(u, v, s, y) {
    const V = (a, c) => (s > 0 ? [v + a, v + c] : [v - c, v - a]);
    box(u - 1.24, u + 1.24, ...V(-0.75, 0.8), y, y + 0.3, PALE, 0, 'unsew');
    addBox(u - 1.24, u + 1.24, ...V(-0.75, 0.8), y, y + 0.5);
    addBox(u - 1.24, u + 1.24, ...V(-0.75, -0.45), y, y + 1.7);
    for (let i = 0; i < 6; i++)
      box(
        u - 1.14,
        u + 1.14,
        ...V(-0.35 + i * 0.165, -0.21 + i * 0.165),
        y + 0.42,
        y + 0.47,
        WOOD,
        6,
        'udnsew',
      );
    for (let i = 0; i < 8; i++)
      box(
        u - 1.14,
        u + 1.14,
        ...V(-0.5 - i * 0.022, -0.45 - i * 0.022),
        y + 0.5 + i * 0.152,
        y + 0.632 + i * 0.152,
        i % 3 ? WOOD : '#a86b41',
        6,
        'udnsew',
      );
    for (const m of [-1, 1]) {
      const q = u + m * 1.19;
      box(q - 0.012, q + 0.012, ...V(-0.7, 0.55), y + 0.3, y + 1.55, '#9aa5a7', M, 'ewun');
      box(q - 0.02, q + 0.02, ...V(-0.72, -0.66), y + 0.3, y + 1.72, STEEL, M);
    }
  }
  for (const u of [-204.6, -183.2, -150.6]) settle(u, 11.7, -1, Ym);

  // ---- the roof: cedar planks across the Mall in two layers, held apart by steel posts and rods, glass on top ----
  for (let u = r0 + 0.5, i = 0; u < r1 - 0.3; u += 0.94, i++) {
    const c = TIM[i % 3];
    for (const d of [-0.075, 0.035])
      box(u + d, u + d + 0.04, n0 + 0.5, n1 - 0.5, yb, yb + 0.23, c, 6, 'dnsew');
    if (i % 2) box(u - 0.04, u + 0.04, n0, n1, yt - 0.3, yt - 0.04, TIM[(i >> 1) % 3], 6, 'dnsew');
    for (let v = n0 + 1.35; v < n1; v += 2.9)
      box(u - 0.05, u + 0.05, v - 0.03, v + 0.03, yb - 0.09, yb + 0.02, STEEL, M, 'dnsew');
  }
  for (let v = n0 + 1.35, j = 0; v < n1; v += 2.9, j++) {
    const hv = j === 4 || j === 8;
    box(r0 + 0.2, r1 - 0.2, v - 0.05, v + 0.05, yb - 0.05, yb + 0.0, '#b4bcbf', M, 'udns');
    box(r0, r1, v - 0.045, v + 0.045, yt - 0.42, yt - 0.3, STEEL, M, 'dns');
    if (hv)
      for (const d of [-0.5, 0.5]) {
        box(r0 + 0.2, r1 - 0.2, v + d - 0.05, v + d + 0.05, yb - 0.05, yb + 0.0, '#b9c1c4', M, 'udns');
      }
    for (let u = r0 + 1.0, i = 0; u < r1; u += 2.82, i++) {
      for (const d of [-0.055, 0.055]) beam([u + d, yb + 0.3, v], [u + d, yt - 0.3, v], 0.035, STEEL);
      const q = v + 2.9,
        e = u + 2.82;
      if (q < n1) beam([u, yb + 0.3, i % 2 ? v : q], [u, yt - 0.35, i % 2 ? q : v], 0.03, '#c2c9cb');
      if (e < r1)
        beam([(i + j) % 2 ? u : e, yb + 0.3, v], [(i + j) % 2 ? e : u, yt - 0.35, v], 0.03, '#c2c9cb');
      if (hv && e < r1) {
        beam([u, yb - 0.02, v - 0.5], [e, yb - 0.02, v + 0.5], 0.05, '#b9c1c4');
        beam([e, yb - 0.02, v - 0.5], [u, yb - 0.02, v + 0.5], 0.05, '#b9c1c4');
      }
    }
  }
  for (const [y, h2, o, t] of [
    [yt - 0.04, 0.3, 0.15, '#b5673f'],
    [yb - 0.02, 0.25, -0.5, '#b5673f'],
  ]) {
    box(r0 - o, r1 + o, n0 - o, n0 - o + 0.09, y, y + h2, t, 6, 'udnsew');
    box(r0 - o, r1 + o, n1 + o - 0.09, n1 + o, y, y + h2, t, 6, 'udnsew');
    box(r0 - o, r0 - o + 0.09, n0 - o, n1 + o, y, y + h2, t, 6, 'udnsew');
    box(r1 + o - 0.09, r1 + o, n0 - o, n1 + o, y, y + h2, t, 6, 'udnsew');
  }
  for (let u = r0; u < r1 - 0.1; u += 1.88) {
    const c = Math.min(u + 1.88, r1),
      m = Math.min(u + 0.13, c);
    box(u, m, n0, n1, yt + 0.2, yt + 0.36, '#e2e5e4', M, 'udnsew');
    if (c > m) box(m, c, n0, n1, yt + 0.24, yt + 0.28, '#a9bfcb', 8, 'udnsew');
  }
  // the black box of speakers and screens, and a line of small lamps
  box(-176.8, -175.4, -0.8, 0.8, 2.35, 3.75, '#16181a', M, 'udnsew');
  box(-176.86, -175.34, -0.86, 0.86, 3.72, 3.8, '#2a2d30', M, 'udnsew');
  for (const d of [-0.7, 0.7]) beam([-176.1, 3.75, d], [-176.1, yt - 0.3, d], 0.04, '#3a3e41');

  // ---- fountain square: raised planters at the corners of the steps, each big one with a small tree ----
  const SOIL = '#35281d',
    bed = (a, c, d, e, y, y1, tree) => {
      wall(a, c, d, e, y, y1, CON);
      box(a - 0.04, c + 0.04, d - 0.04, e + 0.04, y1 - 0.1, y1 + 0.02, CON2, 0, 'nsew');
      box(a, c, d, d + 0.22, y1, y1 + 0.02, CON2, 0, 'u');
      box(a, c, e - 0.22, e, y1, y1 + 0.02, CON2, 0, 'u');
      box(a, a + 0.22, d, e, y1, y1 + 0.02, CON2, 0, 'u');
      box(c - 0.22, c, d, e, y1, y1 + 0.02, CON2, 0, 'u');
      box(a + 0.22, c - 0.22, d + 0.22, e - 0.22, y1 - 0.04, y1 - 0.02, SOIL, 5, 'u');
      life.bed(a + 0.1, c - 0.1, d + 0.1, e - 0.1, y1 - 0.02, false);
      if (tree)
        life.maple(
          (a + c) / 2,
          y1,
          (d + e) / 2,
          tree,
          tree > 2.3 ? ['#6f8f35', '#86a042', '#a8a94a', '#b98a3c'] : ['#b9793a', '#a85a30', '#8f9a40'],
        );
    };
  for (const s of [-1, 1]) {
    const V = (a, c) => (s < 0 ? [A + a, A + c] : [B - c, B - a]);
    bed(-225.4, -219.2, ...V(0, 4.6), Yp - 0.4, -4.35, 2.9);
    bed(-228.3, -223.9, ...V(3.9, 7.0), Yp - 0.4, -5.6, 2.2);
    bed(-131.6, -125, ...V(0, 4.7), -6.3, -4.4, 2.6);
    // tube handrails down the sides of the steps
    const v = s < 0 ? A + 7.35 : B - 7.35,
      rail = (u0, y0, u1, y1, q) => {
        beam([u0, y0 + 0.92, q], [u1, y1 + 0.92, q], 0.042, STEEL);
        for (const [a, y] of [
          [u0, y0],
          [u1, y1],
        ]) {
          beam([a, y, q], [a, y + 0.92, q], 0.038, STEEL);
        }
        beam([u0 - 0.3, y0 + 0.92, q], [u0, y0 + 0.92, q], 0.042, STEEL);
      };
    rail(-221.6, -6.7, -218.9, -6.15, v);
    rail(-214.2, -6.8 + 0.65, -211.9, -6.8, s < 0 ? A + 2.3 : B - 2.3);
    rail(-144.1, -6.8, -140.9, -5.9, s < 0 ? A + 2.3 : B - 2.3);

    // ---- the plaza below the AQ steps: weathered timber platforms, each with a concrete box and a small red maple ----
    for (const [u, m] of [
      [-116, 1],
      [-101.4, -1],
    ]) {
      const [d, e] = V(2.6, 5.0),
        a = u - 3.4,
        c = u + 3.4;
      box(a + 0.25, c - 0.25, d + 0.22, e - 0.22, Yp, Yp + 0.16, '#3a3a38', 0, 'nsew');
      for (let i = 0; i < 14; i++)
        box(
          a,
          c,
          d + (i * (e - d)) / 14 + 0.012,
          d + ((i + 1) * (e - d)) / 14 - 0.012,
          Yp + 0.3,
          Yp + 0.4,
          i % 4 === 1 ? '#8d8175' : '#9c9083',
          6,
          'uew',
        );
      box(a, c, d, e, Yp + 0.16, Yp + 0.38, '#85796d', 6, 'dnsew');
      addBox(a, c, d, e, Yp, Yp + 0.4);
      const p = u + m * 1.9;
      wall(p - 1.15, p + 1.15, d + 0.35, e - 0.35, Yp, Yp + 0.95, CON2);
      box(p - 0.98, p + 0.98, d + 0.52, e - 0.52, Yp + 0.95, Yp + 0.96, SOIL, 5, 'u');
      const v2 = (d + e) / 2;
      life.maple(p, Yp + 0.92, v2, 1.35, ['#8a2f3a', '#a03c34', '#6e2a3a']);
      for (let i = 0; i < 9; i++)
        life.dome(
          p - 0.85 + R() * 1.7,
          Yp + 0.92,
          v2 - 0.6 + R() * 1.2,
          0.24,
          0.22,
          18,
          0,
          [
            ['#6d8f3a', '#8fa344'],
            ['#b04a5a', '#c76a55'],
            ['#5b7d2f', '#7a9444'],
          ][i % 3],
          0.17,
          0.5,
        );
    }
  }

  // ---- cafe tables: pale tops on a steel foot, and wire chairs in red, orange and yellow ----
  for (const [u, v, k] of [
    [-207, 6.9],
    [-200, 8.6],
    [-198, -8.2],
    [-190.5, 7.2, 1],
    [-186.4, -0.6],
    [-184, 9],
    [-187, -7.4],
    [-171, 7.4, 1],
    [-168.5, -9.2],
    [-163.4, 1.4],
    [-161, 8.4],
    [-179, -9.6],
    [-158.4, -7.6, 1],
  ]) {
    const y = Ym,
      t0 = R() * 6;
    if (k) {
      box(u - 0.75, u + 0.75, v - 0.4, v + 0.4, y + 0.71, y + 0.745, '#e4e2dc', M, 'udnsew');
      for (const q of [-0.45, 0.45]) {
        b.drum(u + q, v, 0.03, 0.03, y, y + 0.71, 8, STEEL, M);
        b.drum(u + q, v, 0.24, 0.22, y, y + 0.03, 16, STEEL, M);
      }
    } else {
      b.drum(u, v, 0.44, 0.44, y + 0.715, y + 0.745, 28, '#e4e2dc', M);
      b.drum(u, v, 0.035, 0.035, y, y + 0.715, 10, STEEL, M);
      b.drum(u, v, 0.27, 0.24, y, y + 0.03, 20, STEEL, M);
    }
    b.blob(u, v, 1.05, y, 0.4);
    addBox(u - 0.4, u + 0.4, v - 0.4, v + 0.4, y, y + 0.75);
    const n = k ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const a = k ? (i < 2 ? -1.571 : 1.571) + (R() - 0.5) * 0.2 : t0 + (i * 6.283) / n + (R() - 0.5) * 0.4,
        r = 0.8 + R() * 0.3,
        ox = k ? (i % 2 ? 0.4 : -0.4) : 0;
      chair(
        u + ox + Math.cos(a) * r,
        v + Math.sin(a) * r,
        y,
        a,
        ['#d42f3c', '#ee7a2e', '#f2cf1f'][(i + ((R() * 3) | 0)) % 3],
      );
    }
  }
  function chair(cu, cv, y, a, K) {
    const ca = Math.cos(a),
      sa = Math.sin(a),
      P = (f, w, hh) => [cu + ca * f - sa * w, y + hh, cv + sa * f + ca * w],
      t = 0.021;
    for (const w of [-0.215, 0.215]) {
      beam(P(0.31, w, 0.86), P(0.2, w, 0.46), t, K);
      beam(P(0.2, w, 0.46), P(-0.23, w, 0.45), t, K);
      beam(P(-0.23, w, 0.45), P(-0.05, w, 0.012), t, K);
      beam(P(-0.05, w, 0.012), P(0.34, w, 0.012), t, K);
      beam(P(0.34, w, 0.012), P(0.19, w, 0.45), t, K);
    }
    for (let i = 0; i < 8; i++)
      beam(P(-0.21 + i * 0.054, -0.21, 0.458), P(-0.21 + i * 0.054, 0.21, 0.458), 0.016, K);
    for (let i = 0; i < 7; i++)
      beam(
        P(0.215 + i * 0.0145, -0.215, 0.53 + i * 0.053),
        P(0.215 + i * 0.0145, 0.215, 0.53 + i * 0.053),
        0.017,
        K,
      );
  }

  // ---- the fountain: a black granite ring floating on steel brackets, a shallow basin level with the paving, a steel drum in the middle ----
  const fu = -233.1,
    fv = -1.9,
    lathe = (pr, col, k, seg = 96) => {
      for (let j = 1; j < pr.length; j++) {
        const [q0, y0] = pr[j - 1],
          [q1, y1] = pr[j],
          dr = q1 - q0,
          dy = y1 - y0,
          l = Math.hypot(dr, dy) || 1;
        for (let i = 0; i < seg; i++) {
          const a = (i / seg) * 6.28319,
            c = ((i + 1) / seg) * 6.28319,
            m = (a + c) / 2,
            P = (r, t, y) => [fu + Math.cos(t) * r, Yp + y, fv + Math.sin(t) * r],
            n = [(Math.cos(m) * dy) / l, -dr / l, (Math.sin(m) * dy) / l],
            Q = [P(q0, a, y0), P(q0, c, y0), P(q1, c, y1), P(q1, a, y1)];
          b.tri(Q[0], Q[1], Q[2], n, C(col), k);
          b.tri(Q[0], Q[2], Q[3], n, C(col), k);
        }
      }
    };
  lathe(
    [
      [4.18, 0.37],
      [5.36, 0.37],
      [5.42, 0.39],
      [5.42, 0.47],
      [5.38, 0.5],
      [4.18, 0.5],
      [4.14, 0.48],
      [4.14, 0.39],
      [4.18, 0.37],
    ],
    '#15171a',
    9,
  );
  lathe(
    [
      [4.62, 0.0],
      [4.62, 0.1],
      [4.36, 0.1],
      [4.36, -0.1],
    ],
    '#aaa79f',
    0,
    72,
  );
  lathe(
    [
      [1.68, -0.05],
      [1.68, 0.4],
      [1.62, 0.43],
      [0.01, 0.44],
    ],
    '#c3c8c9',
    13,
    72,
  );
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.2832 + 0.3,
      c = Math.cos(a),
      q = Math.sin(a),
      P = (r, y, w) => [fu + c * r - q * w, Yp + y, fv + q * r + c * w];
    for (const m of [-1, 1]) {
      b.quad(
        P(4.5, 0.02, m * 0.03),
        P(4.8, 0.02, m * 0.03),
        P(5.28, 0.37, m * 0.03),
        P(4.24, 0.37, m * 0.03),
        [-q * m, 0, c * m],
        '#3b3f42',
        M,
      );
    }
    b.quad(
      P(4.8, 0.02, -0.03),
      P(4.8, 0.02, 0.03),
      P(5.28, 0.37, 0.03),
      P(5.28, 0.37, -0.03),
      [c * 0.7, -0.6, q * 0.7],
      '#3b3f42',
      M,
    );
  }
  b.blob(fu, fv, 5.3, Yp, 0.8);
  addBox(fu - 4.4, fu + 4.4, fv - 4.4, fv + 4.4, Yp, Yp + 1.4);
  fountain(fu, fv, Yp);
}
