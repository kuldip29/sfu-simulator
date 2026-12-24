// Technology & Science Complex 1 and 2. Outlines from OpenStreetMap, every roof level from the LiDAR scan,
// facades checked by eye against Jul 2024 Street View and SFU's own building photos. Bay spacing is inferred.
import { addBox, height, toXZ } from './util.js';
import { Batch } from './mat.js';

const CON = '#b7b3aa',
  LITE = '#c8c5bd',
  DARK = '#8d8a83',
  INN = '#565b5c',
  GRAV = '#8f8c86',
  WHITE = '#e9ebea',
  GL = ['#4a6472', '#54707f', '#40596a', '#5f7c89'],
  OPAL = '#c4d3d4',
  FR = '#dde1e0',
  LOW = -18,
  H = 4.3;
export function buildTasc(add, R, rail, sign) {
  let b = new Batch(true);
  const side = (k, r) => {
    const ns = k === 'n' || k === 's',
      at = k === 'n' ? r[2] : k === 's' ? r[3] : k === 'w' ? r[0] : r[1],
      o = k === 'n' || k === 'w' ? -1 : 1;
    return {
      S: ns ? [r[0], r[1]] : [r[2], r[3]],
      f: (s0, s1, d0, d1, y0, y1, col, kind = 0, fc = 'udnsew') => {
        const p = at + o * d0,
          q = at + o * d1,
          l = Math.min(p, q),
          h = Math.max(p, q);
        ns ? b.box(s0, s1, l, h, y0, y1, col, kind, fc) : b.box(l, h, s0, s1, y0, y1, col, kind, fc);
      },
    };
  };
  // storeys of grouped windows: clear glass over an opal panel, set back in the concrete
  const bays = (r, k, s0, s1, top, o) => {
    const F = side(k, r).f,
      ew = k === 'n' || k === 's' ? 'ew' : 'ns',
      n = Math.max(1, Math.round((s1 - s0) / o.bay)),
      w = (s1 - s0) / n;
    let up = top;
    for (let i = 0; i < 4; i++) {
      const head = top - 1.2 - i * H,
        sill = head - 2.45;
      if (head < -14.2) break;
      F(s0, s1, -0.5, 0, head, up, CON, 0, 'd' + k);
      F(s0, s1, 0, 0.03, head + 1.02, head + 1.07, DARK, 0, 'ud' + k);
      if (o.shade) F(s0, s1, 0, 0.7, head + 0.03, head + 0.11, WHITE, 0, 'ud' + k + ew);
      up = sill;
      for (let j = 0; j <= n; j++) {
        const c = s0 + j * w,
          a = Math.max(s0, c - o.pier),
          e = Math.min(s1, c + o.pier);
        F(a, e, -0.5, 0, sill, head, CON, 0, k + ew);
      }
      for (let j = 0; j < n; j++) {
        const a = s0 + j * w + o.pier,
          e = a + w - 2 * o.pier,
          bl = R() < 0.3;
        F(a, e, -0.5, -0.3, sill + 0.72, head, bl ? '#cfd6d4' : GL[(R() * 4) | 0], bl ? 0 : 2, k);
        F(a, e, -0.5, -0.3, sill, sill + 0.72, OPAL, 0, k);
        F(a, e, -0.3, -0.22, sill + 0.68, sill + 0.76, FR, 0, 'ud' + k);
        F(a, e, -0.5, 0, sill - 0.02, sill, LITE, 0, 'u');
        for (const t of o.mull) {
          const x = a + (e - a) * t;
          F(x - 0.04, x + 0.04, -0.3, -0.22, sill, head, FR, 0, k + ew);
        }
      }
    }
    F(s0, s1, -0.5, 0, LOW, up, CON, 0, 'u' + k);
  };
  const T2 = { bay: 7.4, pier: 0.95, mull: [0.25, 0.5, 0.75] },
    T1 = { bay: 5.2, pier: 0.3, mull: [0.34, 0.67], shade: 1 };
  // one block: faces listed get windows, the rest plain concrete
  const block = (r, top, faces, o) => {
    for (const k of 'nsew') {
      const S = side(k, r),
        cut = faces
          .filter((q) => q[0] === k)
          .map((q) => [q[1] ?? S.S[0], q[2] ?? S.S[1]])
          .sort((a, c) => a[0] - c[0]);
      let s = S.S[0];
      for (const [a, c] of cut) {
        if (a - s > 0.05) S.f(s, a, -0.5, 0, LOW, top, CON, 0, k);
        bays(r, k, a, c, top, o);
        s = c;
      }
      if (S.S[1] - s > 0.05) S.f(s, S.S[1], -0.5, 0, LOW, top, CON, 0, k);
      S.f(...S.S, -0.45, 0.04, top - 0.02, top + 0.12, LITE);
    }
    b.box(r[0] + 0.5, r[1] - 0.5, r[2] + 0.5, r[3] - 0.5, LOW, top - 0.5, INN, 0, 'nsew');
    b.box(r[0] + 0.3, r[1] - 0.3, r[2] + 0.3, r[3] - 0.3, top - 0.52, top - 0.5, GRAV, 3, 'u');
    for (const k of 'nsew') {
      const S = side(k, r);
      S.f(...S.S, -0.46, -0.44, top - 0.5, top, LITE, 0, { n: 's', s: 'n', e: 'w', w: 'e' }[k]);
    }
    addBox(...r, LOW, top);
  };

  // ---- TASC 2 ----
  block([-4.4, 41, 194, 207.5], -2, [['n', 7.6, 41], ['w']], T2);
  block([5.4, 41, 207.5, 220.3], -2, [['w']], T2);
  block([41, 55, 207.5, 220.3], -2, [], T2);
  block([41, 55, 194.5, 207.5], 2.2, [['n']], T2);
  block([6.8, 55, 220.3, 230.7], -6.1, [['s'], ['w'], ['e', 225.4, 230.7]], T2);
  const SP = [55, 66.9, 179.6, 212],
    TW = [55, 66.9, 212, 225];
  block(
    SP,
    2.2,
    [
      ['n', 55, 58],
      ['n', 62.3, 66.9],
      ['w', 179.6, 194.5],
    ],
    T2,
  );
  block([66.9, 114, 179.2, 207.5], -2, [['n'], ['s', 66.9, 114]], T2);
  block([114, 141, 179.7, 206.9], 1.1, [['n'], ['e'], ['s', 121.5, 141]], T2);
  block([115.9, 121.5, 206.9, 212.1], 1.1, [['s']], T2);
  // the entrance tower: glass behind rows of white louvres, under a thin roof that sails out past it
  block(TW, -1.1, [], T2);
  for (const [k, s0, s1] of [
    ['s', 57.6, 66.9],
    ['e', 215.4, 225],
  ]) {
    const F = side(k, TW).f,
      c = k === 's' ? 'ew' : 'ns';
    F(s0, s1, 0, 0.25, -10.6, -1.1, '#39505d', 2, k + c);
    for (let y = -10.3; y < -1.3; y += 0.92)
      F(s0 - (k === 's' ? 0.5 : 0.3), s1 + 0.55, 0.3, 1.05, y, y + 0.13, WHITE, 0, 'udnsew');
    for (let i = 0; i <= 3; i++) {
      const x = s0 + ((s1 - s0) * i) / 3;
      F(x - 0.07, x + 0.07, 0.25, 0.4, -10.6, -1.1, WHITE, 0, k + c);
    }
  }
  bays(TW, 's', 55, 57.6, -1.1, { ...T2, bay: 3, pier: 0.5, mull: [0.5] });
  b.box(54.3, 69.6, 211.4, 227.8, -0.85, -0.6, WHITE, 0, 'udnsew');
  b.box(55.6, 68.3, 212.6, 226.5, -1.1, -0.85, '#b4b8b8', 0, 'dnsew');
  // entrance porch, steps and doors
  const f = -15,
    e0 = 56.2,
    e1 = 67.4;
  b.box(e0, e1, 225, 229.7, -12.5, -11.25, LITE, 0, 'udnsew');
  for (const u of [56.8, 60, 63.6, 66.8]) {
    b.box(u - 0.4, u + 0.4, 228.7, 229.5, f, -12.5, LITE, 0, 'nsew');
    addBox(u - 0.4, u + 0.4, 228.7, 229.5, f - 1, -12.5);
  }
  sign('Technology & Science Complex 2', (e0 + e1) / 2, 229.72, -11.85, 8, 0.5, 0, '#4b4e50');
  b.box(57.4, 66.3, 225, 225.12, f, -12.5, '#2f434e', 2, 's');
  for (let i = 0; i <= 8; i++) {
    const u = 57.4 + (i * 8.9) / 8;
    b.box(u - 0.05, u + 0.05, 225.1, 225.22, f, -12.5, FR, 0, 'sew');
  }
  b.box(57.4, 66.3, 225.1, 225.22, -12.95, -12.85, FR, 0, 'sud');
  for (const u of [60.5, 61.1, 62.7, 63.3])
    b.box(u, u + 0.05, 225.22, 225.3, f + 0.85, f + 1.5, '#8d9497', 0, 'nsew');
  b.box(e0 - 0.4, e1 + 0.2, 225, 233.6, f - 2, f, '#c6c2b9', 1, 'usew');
  for (let i = 0; i < 5; i++)
    b.box(
      e0 - 0.4,
      e1 + 0.2,
      233.6 + i * 0.42,
      234.02 + i * 0.42,
      f - 2,
      f - 0.14 * (i + 1),
      i % 2 ? '#bdb9b0' : '#c6c2b9',
      0,
      'usew',
    );
  for (const u of [56.4, 60, 63.6, 66.9]) rail(b, [u, f, 233.4], [u, f - 0.7, 235.7], 0.95, 2.4, '#aeb4b6');
  const g = (u, v) => height(...toXZ(u, v)) + 0.035;
  for (let v = 235.7; v < 243.4; v += 0.77)
    for (let u = 56.4; u < 67; u += 1.06)
      b.quad(
        [u + 0.02, g(u, v), v + 0.02],
        [u + 1.04, g(u + 1.06, v), v + 0.02],
        [u + 1.04, g(u + 1.06, v + 0.77), v + 0.75],
        [u + 0.02, g(u, v + 0.77), v + 0.75],
        [0, 1, 0],
        ['#bdb9b0', '#c6c2b9', '#b4b0a7'][(R() * 3) | 0],
        0,
      );
  // plant on the roofs: white ducts, tanks and pale blue pipe racks, placed from the aerial photo
  const kit = (u0, u1, v0, v1, y, h, c = WHITE) => b.box(u0, u1, v0, v1, y - 0.6, y + h, c, 0, 'unsew');
  for (const q of [
    [18, 50, 196, 197.6, -2, 1],
    [12, 52, 217, 218.6, -2, 1],
    [28, 35, 200, 215, -2, 4.6],
    [22, 27.5, 199, 206, -2, 2.4],
    [21, 23, 201, 213, -2, 1.1, '#b65a3c'],
    [42, 44, 209, 217, -2, 1.1, '#b65a3c'],
    [73.5, 77, 184, 203, -2, 1.5],
    [82, 92, 190, 194, -2, 1.5],
    [88, 93, 184, 188.5, -2, 2.2],
    [103, 111, 187, 197, -2, 2.8],
    [78, 108, 180.6, 182.6, -2, 0.9],
    [118, 121, 193.5, 196.5, 1.1, 1.2],
  ])
    kit(...q);
  for (const u of [105, 109]) b.drum(u, 192, 1.6, 1.6, 0.7, 2.6, 14, '#f3f4f2');
  for (const v of [184.2, 202.4]) {
    for (const h of [0.7, 1.4, 2.1]) b.beam([72, -2 + h, v], [113.5, -2 + h, v], 0.12, '#7fa3b3');
    for (let u = 72; u < 114; u += 5.2) b.beam([u, -2.6, v], [u, 0.2, v], 0.1, '#9fb4bb');
  }
  add(b, 'TASC 2');

  // ---- TASC 1: three long wings in a row, joined by two taller stair halls ----
  b = new Batch(true);
  block([154.2, 197.4, 187.1, 198.1], 0.62, [['n'], ['w']], T1);
  block([159.7, 197.4, 198.1, 203], 0.3, [['w']], T1);
  block([155.4, 197.4, 203, 212.6], 0, [['s'], ['w']], T1);
  block([206.8, 243, 184.9, 197], 0.62, [['n']], T1);
  block([206.8, 243, 197, 209.8], 0, [['s']], T1);
  block([252.4, 283.5, 182.3, 194], 0.62, [['n'], ['e']], T1);
  block([252.4, 286, 194, 207.7], 0, [['s'], ['e']], T1);
  b.box(286, 288.2, 197.9, 201.5, LOW, -0.6, CON, 0, 'unse');
  addBox(286, 288.2, 197.9, 201.5, LOW, -0.6);
  for (const r of [
    [197.4, 206.8, 184.3, 211.8],
    [243, 252.4, 181.8, 209.5],
  ]) {
    block(r, 2.56, [], T1);
    for (const k of 'ns') {
      const F = side(k, r).f,
        [a, c] = r;
      F(a + 0.7, c - 0.7, 0, 0.2, LOW, 1.6, '#3d5260', 2, k + 'ew');
      if (k === 'n' && a < 200) continue;
      for (let y = -12; y < 1.5; y += 0.34)
        F(a + 0.5, c - 0.5, 0.5, 0.72, y, y + 0.12, '#9a7450', 6, 'ud' + k + 'ew');
      for (const u of [a + 0.5, (a + c) / 2, c - 0.5])
        F(u - 0.09, u + 0.09, 0.2, 0.8, LOW, 1.7, '#5d6365', 0, k + 'ew');
    }
    b.box(r[0] - 0.9, r[1] + 0.9, r[2] - 1.3, r[3] + 1.5, 2.56, 2.8, '#7c8083', 0, 'udnsew');
  }
  // white curved roof lights, glazed on the north side
  for (const [a, c] of [
    [172.4, 193],
    [212.4, 238],
    [257.5, 277.8],
  ]) {
    const v0 = 195.6,
      n = 8,
      y0 = -0.1,
      P = (i) => {
        const t = ((Math.PI / 2) * i) / n;
        return [v0 + 7 * Math.sin(t), y0 + 3.7 * Math.cos(t)];
      };
    b.box(a, c, v0 - 0.02, v0, y0, y0 + 3.7, '#6f95a6', 2, 'n');
    b.box(a - 0.2, c + 0.2, v0 - 1.1, v0 + 0.15, y0 + 3.6, y0 + 3.74, WHITE, 0, 'udnsew');
    for (let u = a; u <= c + 0.1; u += (c - a) / 10)
      b.box(u - 0.05, u + 0.05, v0 - 0.1, v0, y0, y0 + 3.6, FR, 0, 'new');
    for (let i = 0; i < n; i++) {
      const [p, q] = P(i),
        [s, t] = P(i + 1),
        m = ((Math.PI / 2) * (i + 0.5)) / n;
      b.quad([a, q, p], [c, q, p], [c, t, s], [a, t, s], [0, Math.cos(m), Math.sin(m)], '#eef0ee', 0);
      for (const [u, o] of [
        [a, -1],
        [c, 1],
      ])
        b.quad([u, y0, p], [u, y0, s], [u, t, s], [u, q, p], [o, 0, 0], '#dfe3e2', 0);
    }
  }
  for (const [u0, u1, v0, v1, h] of [
    [219, 231, 188.4, 190.6, 1.3],
    [245, 250, 184, 188, 1.2],
    [166, 170, 189.5, 191.5, 1],
    [262, 270, 185, 187.5, 1.2],
  ])
    kit(u0, u1, v0, v1, u0 > 243 && u0 < 252 ? 2.56 : 0.62, h, '#9aa0a1');
  add(b, 'TASC 1');
}
