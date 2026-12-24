// Shrum Science Centre, Kinesiology wing, the level walk along its north side, and the renovated north and east fronts of the Applied Sciences Building.
// Plan from the 2025 aerial photo, every level from the LiDAR scan. Shrum's bands checked by eye against Jun 2011 Street View of the same bar from the AQ walk;
// the red ASB entrance against SFU's own photos and project rendering of the finished renovation.
import * as THREE from 'three';
import { addBox } from './util.js';
import { Batch } from './mat.js';

const CON = '#aaa498',
  LITE = '#bcb6aa',
  DARK = '#8b857a',
  GRAV = '#8d867d',
  WHITE = '#dedcd5',
  GL = ['#43545c', '#4d5f68', '#394950', '#5a6d76'],
  BLIND = '#d5dad8',
  FR = '#2f3335',
  RAILC = '#6f767a',
  RED = '#c4122f',
  LOW = -17;
export function buildKin(add, R, rail, sign) {
  const b = new Batch(true),
    solid = (u0, u1, v0, v1, y1, y0 = LOW) => addBox(u0, u1, v0, v1, y0, y1);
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
  const roof = (r, y, sides = 'nsew') => {
    b.box(...r, y - 0.16, y - 0.14, GRAV, 3, 'u');
    for (const c of sides) {
      const q = side(c, ...r);
      q.f(q.S[0], q.S[1], -0.35, 0.02, y - 0.2, y, LITE);
    }
  };
  const band = (r, top, faces, low = top - 3.8, hi = 1.3, w = 1.55, col = CON) => {
    for (const [k, a, c] of faces) {
      const q = side(k, ...r),
        s0 = a ?? q.S[0],
        s1 = c ?? q.S[1],
        n = Math.max(1, Math.round((s1 - s0) / 2.5)),
        p = (s1 - s0) / n,
        F = q.f;
      F(s0, s1, -0.6, 0, top - hi, top, col);
      F(s0, s1, -0.6, -0.02, top - hi - 0.08, top - hi, DARK, 0, 'd' + k);
      F(s0, s1, -0.6, 0, low, top - hi - w, col);
      for (let i = 0; i < n; i++) {
        const x = s0 + i * p,
          bl = R() < 0.36;
        F(x, x + p, -0.6, -0.4, top - hi - w, top - hi, bl ? BLIND : GL[(R() * 4) | 0], bl ? 0 : 2, k);
        F(x - 0.05, x + 0.05, -0.45, -0.32, top - hi - w, top - hi, FR, 0, 'nsew');
        if (!bl && R() < 0.5)
          F(x + p * 0.68 - 0.03, x + p * 0.68 + 0.03, -0.45, -0.34, top - hi - w, top - hi, FR, 0, 'nsew');
      }
    }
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
  const block = (r, y, faces, deep) => {
    roof(r, y);
    walls(r, y - 3.8, deep, '#9a958a');
    b.box(r[0] + 0.6, r[1] - 0.6, r[2] + 0.6, r[3] - 0.6, LOW, y - 3.8, DARK, 0, 'nsew');
    b.box(r[0] + 0.6, r[1] - 0.6, r[2] + 0.6, r[3] - 0.6, y - 3.8, y - 0.2, DARK, 0, 'nsew');
    solid(...r, y);
    band(r, y, faces);
    if (deep) band(r, y - 3.8, deep, LOW, 1, 1.5, '#a39e93');
  };

  // ---- Shrum Kinesiology: a long two-storey bar with low flat wings on both sides ----
  block([86, 146, 74.5, 86.6], 5.14, [['n'], ['s', 86, 108.5], ['s', 143.3, 146], ['e']], [['s', 88, 108.5]]);
  block(
    [146, 174.9, 74.5, 86.6],
    5.8,
    [['n'], ['s']],
    [
      ['n', 146, 174.9],
      ['s', 146, 172],
    ],
  );
  block([106, 144, 65.5, 74.5], 1.24, [['n', 106, 121.6], ['n', 128.4, 144], ['e'], ['w']]);
  block([108.5, 143.3, 86.6, 118.3], 1.24, [['w'], ['e']], [['w'], ['e']]);
  block(
    [90, 171, 118.3, 130.5],
    1.2,
    [['n', 90, 108.5], ['n', 143.3, 171], ['s', 90, 121], ['s', 131.5, 171], ['w']],
    [
      ['s', 90, 121],
      ['s', 131.5, 171],
      ['n', 143.3, 169],
    ],
  );
  block([121, 131.5, 130.5, 151], 1.2, [['w'], ['e']], [['w'], ['e']]);
  block(
    [92, 156, 151, 165],
    1.2,
    [['n', 92, 121], ['n', 131.5, 156], ['s', 92, 122], ['s', 132, 156], ['w'], ['e']],
    [['s', 92, 122], ['s', 132, 156], ['e'], ['w']],
  );
  for (const r of [
    [104.6, 108.5, 88, 117.6],
    [143.3, 146.2, 88, 117.6],
  ]) {
    b.box(...r, LOW, -3, CON, 0, 'unsew');
    solid(...r, -2.4);
  }
  // vent shafts in pairs on the roofs, and small plant
  for (const [u, v, y] of [
    [107.8, 84.6, 5.14],
    [144.2, 80.2, 5.14],
    [144.2, 85.4, 5.14],
    [88, 85, 5.14],
    [107.8, 121.4, 1.2],
    [143.8, 121.4, 1.2],
  ])
    for (const d of [-0.95, 0.95])
      b.box(u - 1.6, u + 1.6, v + d - 0.5, v + d + 0.5, y - 0.1, y + 1.1, LITE, 0, 'unsew');
  b.box(123, 130, 83, 85.8, 5, 6.3, '#9aa0a1', 0, 'unsew');
  for (const u of [122.6, 128.7]) b.box(u - 1.2, u + 1.2, 148.6, 157.4, 1.1, 2.6, LITE, 0, 'unsew');
  for (let i = 0; i < 16; i++) {
    const u = 131 + R() * 9,
      v = 101 + R() * 15,
      s = 0.4 + R() * 0.7;
    b.box(
      u - s,
      u + s,
      v - s * 0.7,
      v + s * 0.7,
      1.1,
      1.7 + R() * 1.3,
      ['#a9adad', '#8e9494', '#c1c4c3'][(R() * 3) | 0],
      0,
      'unsew',
    );
  }
  // white barrel vaults: over the door on the walk, and at the far south end
  const vault = (u0, u1, v0, v1, y, h, ends) => {
    const n = 12,
      c = (u0 + u1) / 2,
      r = (u1 - u0) / 2,
      P = (i) => {
        const a = (Math.PI * i) / n;
        return [c - Math.cos(a) * r, y + Math.sin(a) * h];
      };
    for (let i = 0; i < n; i++) {
      const [a, p] = P(i),
        [d, q] = P(i + 1),
        m = (Math.PI * (i + 0.5)) / n;
      b.quad([a, p, v0], [d, q, v0], [d, q, v1], [a, p, v1], [-Math.cos(m), Math.sin(m), 0], '#eceeec', 0);
      b.quad(
        [a, p - 0.12, v0],
        [d, q - 0.12, v0],
        [d, q - 0.12, v1],
        [a, p - 0.12, v1],
        [Math.cos(m), -Math.sin(m), 0],
        '#cfd2cf',
        0,
      );
      for (const [v, s] of ends) {
        b.quad([a, y, v], [d, y, v], [d, q, v], [a, p, v], [0, 0, s], '#86a0a8', 2);
        b.beam([a, p, v + s * 0.05], [d, q, v + s * 0.05], 0.16, '#eceeec');
      }
    }
    for (const t of [0.28, 0.5, 0.72])
      for (const [v, s] of ends) {
        const u = u0 + (u1 - u0) * t,
          k = Math.sqrt(1 - Math.pow((u - c) / r, 2));
        b.beam([u, y, v + s * 0.04], [u, y + h * k, v + s * 0.04], 0.09, '#eceeec');
      }
  };
  vault(122.2, 127.8, 63.9, 75, 1.9, 2.5, [[64.3, -1]]);
  vault(122, 132, 159.5, 170.5, 1.3, 2.2, [[170.2, 1]]);
  b.box(122, 132, 165, 170.2, LOW, 1.3, CON, 0, 'sew');
  solid(122, 132, 165, 170.2, 3);
  for (const u of [121.6, 127.6]) {
    b.box(u, u + 0.8, 63.9, 65.6, -4, 1.9, LITE, 0, 'nsewu');
    solid(u, u + 0.8, 63.9, 65.6, 1.9);
  }
  b.box(122.4, 127.6, 65.4, 65.5, -3.6, 1.9, GL[1], 2, 'n');
  b.box(122.4, 127.6, 65.2, 65.45, -0.9, -0.5, LITE, 0, 'udn');
  for (const u of [122.5, 123.8, 125, 126.2, 127.5])
    b.box(u - 0.05, u + 0.05, 65.28, 65.42, -3.6, 1.9, '#e2e5e4', 0, 'nsew');
  for (const u of [124.8, 125.2]) b.box(u - 0.02, u + 0.02, 65.2, 65.26, -2.9, -2.1, '#c9cdce', 0, 'nsew');

  // ---- the walk: dead level paving along the building, joints every 1.5 m, and its link round to ASB ----
  const pave = (u0, u1, v0, v1, y, along) => {
    b.box(u0, u1, v0, v1, y - 0.25, y - 0.004, '#8f8b82', 0, 'unsew');
    const L = along === 'u' ? u1 - u0 : v1 - v0,
      n = Math.round(L / 1.5);
    for (let i = 0; i < n; i++) {
      const a = (L * i) / n + 0.015,
        c = (L * (i + 1)) / n - 0.015,
        col = ['#c9c3b7', '#c3bdb1', '#cec8bd', '#bfb9ad'][(R() * 4) | 0];
      along === 'u'
        ? b.box(u0 + a, u0 + c, v0, v1, y - 0.02, y, col, 0, 'u')
        : b.box(u0, u1, v0 + a, v0 + c, y - 0.02, y, col, 0, 'u');
    }
  };
  const W = -3.57,
    E = -2.52;
  pave(106.2, 159.6, 57.9, 60.7, W, 'u');
  pave(159.6, 163.6, 57.9, 66, W, 'v');
  {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const v = 66 + i * 1.2,
        y0 = W + ((E - W) * i) / n,
        y1 = W + ((E - W) * (i + 1)) / n;
      b.quad(
        [159.6, y0, v + 0.012],
        [163.6, y0, v + 0.012],
        [163.6, y1, v + 1.19],
        [159.6, y1, v + 1.19],
        [0, 0.98, -0.17],
        ['#c9c3b7', '#c3bdb1', '#cec8bd'][i % 3],
        0,
      );
    }
  }
  pave(159.6, 229.2, 72, 73.6, E, 'u');
  pave(121.6, 128.4, 60.7, 65.5, W, 'v');
  b.box(105, 106.02, 47, 74.5, LOW, 2.35, CON, 0, 'unsew');
  solid(105, 106.02, 47, 74.5, 2.4);
  for (const u of [112, 134, 150]) {
    b.box(u - 1.3, u + 1.3, 61.4, 61.85, W - 0.2, W + 0.46, LITE, 0, 'unsew');
    solid(u - 1.3, u + 1.3, 61.4, 61.85, W + 0.46, W - 0.2);
  }
  for (let i = 0; i < 46; i++) {
    const u = 107 + R() * 36;
    if (u > 120.5 && u < 129.5) continue;
    b.leaf(u, 64.2 + R() * 0.9, W + 0.12, 0.34 + R() * 0.3, ['#4f7038', '#5f7f3d', '#466434'][i % 3]);
  }
  add(b, 'Shrum Kinesiology');

  // ===================== Applied Sciences Building: renovated fronts =====================
  const a = new Batch(true),
    f = -2.52;
  {
    const X = 229.2;
    // two rows of big windows in white panels, piers between every pair
    const front = (k, at, s0, s1, y0) => {
      const o = k === 'n' ? -1 : 1,
        F = (p, q, d0, d1, y0, y1, col, kind = 0, fc = 'udnsew') => {
          const l = Math.min(at + o * d0, at + o * d1),
            h = Math.max(at + o * d0, at + o * d1);
          k === 'n' ? a.box(p, q, l, h, y0, y1, col, kind, fc) : a.box(l, h, p, q, y0, y1, col, kind, fc);
        },
        n = Math.round((s1 - s0) / 6.2),
        w = (s1 - s0) / n;
      F(s0, s1, -0.6, 0.12, y0, 5.3, WHITE);
      F(s0, s1, 0.1, 0.15, 1.28, 1.36, '#b9b7b0', 0, 'ud' + k);
      for (let i = 0; i <= n; i++) {
        const c = Math.min(Math.max(s0 + i * w, s0 + 0.3), s1 - 0.3);
        F(c - 0.3, c + 0.3, 0.1, 0.5, y0, 5.3, '#cbc8c0');
      }
      for (let i = 0; i < n; i++)
        for (const [p, q] of [
          [-1.35, 0.95],
          [2.55, 4.45],
        ]) {
          const m = s0 + (i + 0.5) * w,
            h = w / 2 - 0.75;
          F(m - h, m + h, 0.1, 0.16, p, q, '#f1f1ee');
          for (let j = 0; j < 3; j++) {
            const u = m - h + 0.1 + ((2 * h - 0.1) * j) / 3,
              bl = R() < 0.22;
            F(
              u,
              u + (2 * h - 0.1) / 3 - 0.1,
              0.15,
              0.18,
              p + 0.1,
              q - 0.1,
              bl ? BLIND : GL[(R() * 4) | 0],
              bl ? 0 : 2,
              k,
            );
          }
          F(m - h, m + h, 0.16, 0.75, q + 0.02, q + 0.1, '#b9bcbb');
        }
    };
    front('n', 73.75, 175.4, 229, -3.2);
    front('e', 232.75, 99.9, 126.2, -3.2);
    front('e', 235.35, 126.4, 161, -2.2);
    // the porch: pale concrete columns carrying a roof with a long glass opening
    const V = [75.1, 81.3, 87.6, 93.9, 100];
    for (const v of V) {
      a.box(235.3, 236.25, v - 0.45, v + 0.45, f - 1, 5.3, '#cdc8bc', 0, 'nsew');
      addBox(235.3, 236.25, v - 0.45, v + 0.45, f - 1, 5.3);
      a.box(X, 235.4, v - 0.2, v + 0.2, 4.75, 5.3, '#cdc8bc', 0, 'dns');
    }
    a.box(235.2, 236.35, 74.2, 100.5, 4.55, 5.32, '#d5d1c6', 0, 'udnsew');
    for (const r of [
      [X - 0.3, 230.8, 73.4, 101],
      [235.3, 237, 73.4, 101],
      [230.8, 235.3, 73.4, 76.5],
      [230.8, 235.3, 98.3, 101],
    ])
      a.box(...r, 5.27, 5.95, WHITE, 0, 'udnsew');
    a.box(230.8, 235.3, 76.5, 98.3, 5.6, 5.66, '#a9c6cc', 2, 'ud');
    for (let i = 0; i <= 13; i++) {
      const v = 76.5 + (i * 21.8) / 13;
      a.box(230.8, 235.3, v - 0.06, v + 0.06, 5.5, 5.78, '#f1f1ee', 0, 'udns');
    }
    // back wall of the porch: glass above and below a white floor band
    a.box(X, X + 0.1, 74.5, 99.8, f - 0.5, 5.3, '#33434a', 2, 'e');
    a.box(X, X + 0.22, 74.5, 99.8, 0.95, 1.75, WHITE, 0, 'ude');
    for (let v = 74.6; v < 99.9; v += 1.58) {
      a.box(X + 0.08, X + 0.2, v - 0.05, v + 0.05, f, 0.95, '#e6e8e7', 0, 'nse');
      a.box(X + 0.08, X + 0.2, v - 0.05, v + 0.05, 1.75, 5.3, '#e6e8e7', 0, 'nse');
    }
    for (const y of [-0.3, 3.3])
      a.box(X + 0.08, X + 0.18, 74.5, 99.8, y - 0.05, y + 0.05, '#e6e8e7', 0, 'ude');
    for (const v of [74.3, 99.9]) a.box(X, 235.4, v - 0.35, v + 0.15, f - 0.5, 5.3, WHITE, 0, 'nsew');
    addBox(X, 235.4, 73.8, 74.5, f - 1, 5.3);
    addBox(X, 235.4, 99.5, 100.2, f - 1, 5.3);
    // the red portal, black sign over three pairs of doors
    const p0 = 81.9,
      p1 = 87.1,
      x1 = X + 3,
      h = 0.9;
    for (const v of [p0, p1 - 0.28]) {
      a.box(X, x1, v, v + 0.28, f - 0.5, h, RED, 0, 'nsewu');
      addBox(X, x1, v, v + 0.28, f - 1, h);
    }
    a.box(X, x1, p0, p1, h - 0.42, h, RED, 0, 'udnsew');
    a.box(X + 0.1, X + 0.34, p0 + 0.28, p1 - 0.28, f - 0.3, h - 0.42, RED, 0, 'e');
    a.box(X + 0.3, X + 0.5, p0 + 0.5, p1 - 0.5, 0.0, 0.42, '#15181a', 0, 'udnsew');
    sign('Applied Sciences Building', X + 0.53, (p0 + p1) / 2, 0.21, 3.7, 0.27, 90, '#f4f4f1', 500);
    a.box(X + 0.32, X + 0.38, p0 + 0.5, p1 - 0.5, f, 0, '#2c3a40', 2, 'e');
    for (let i = 0; i <= 6; i++) {
      const v = p0 + 0.5 + ((p1 - p0 - 1) * i) / 6;
      a.box(X + 0.36, X + 0.46, v - 0.045, v + 0.045, f, 0, '#d9dcdb', 0, 'nse');
      if (i % 2)
        (a.box(X + 0.46, X + 0.54, v - 0.12, v - 0.08, f + 0.85, f + 1.5, '#eceeed', 0, 'nsew'),
          a.box(X + 0.46, X + 0.54, v + 0.08, v + 0.12, f + 0.85, f + 1.5, '#eceeed', 0, 'nsew'));
    }
    for (const y of [f + 0.02, -0.04])
      a.box(X + 0.36, X + 0.46, p0 + 0.5, p1 - 0.5, y, y + 0.08, '#d9dcdb', 0, 'ude');
    for (const v of [83.2, 85.8])
      a.box(X + 1.2, X + 2.2, v - 0.5, v + 0.5, h - 0.45, h - 0.42, '#fff3d8', 8, 'd');
    // unit paving in three greys, bollards, benches
    a.box(X, 244, 73.6, 100.4, f - 0.3, f - 0.006, '#77746d', 0, 'unse');
    for (let u = X; u < 243.9; u += 0.92)
      for (let v = 73.6; v < 100.3; v += 0.92)
        a.box(
          u + 0.01,
          Math.min(244, u + 0.91),
          v + 0.01,
          Math.min(100.4, v + 0.91),
          f - 0.02,
          f,
          ['#b9b6ae', '#a9a69e', '#c6c3bb', '#8f8c86', '#b1aea6'][(R() * 5) | 0],
          0,
          'u',
        );
    for (const v of [78, 82, 86.8, 90.6]) {
      a.drum(243.2, v, 0.11, 0.11, f, f + 0.95, 10, '#24282a');
      a.drum(243.2, v, 0.13, 0.09, f + 0.95, f + 1.02, 10, '#24282a');
      addBox(243.08, 243.32, v - 0.12, v + 0.12, f, f + 1);
    }
    for (const v of [90.7, 96.9]) {
      a.box(237.4, 237.95, v - 1.4, v + 1.4, f + 0.38, f + 0.46, '#94795c', 6, 'udnsew');
      for (const d of [-1.1, 1]) a.box(237.5, 237.85, v + d, v + d + 0.12, f, f + 0.38, '#3b403f', 0, 'nsew');
      addBox(237.4, 237.95, v - 1.4, v + 1.4, f, f + 0.46);
    }
    add(a, 'ASB entrance');
  }
}
