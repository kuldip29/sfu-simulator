import W from '../data/world.json';
export { W };
export const TH = (13.3 * Math.PI) / 180,
  CO = Math.cos(TH),
  SI = Math.sin(TH);
export const toUV = (x, z) => [x * CO + z * SI, -x * SI + z * CO];
export const toXZ = (u, v) => [u * CO - v * SI, u * SI + v * CO];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const angDiff = (a, b) => {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
};
export function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function i16(s) {
  const b = atob(s),
    n = b.length,
    a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i);
  return new Int16Array(a.buffer);
}

export const [X0, X1, Z0, Z1] = W.b;
const H = i16(W.h),
  GW = W.gw,
  GH = W.gh,
  ST = W.step;
export const gridH = (i, j) => H[j * GW + i] / 100;
export function terrain(x, z) {
  const fx = clamp((x - X0) / ST, 0, GW - 1.001),
    fz = clamp((z - Z0) / ST, 0, GH - 1.001),
    i = fx | 0,
    j = fz | 0,
    a = fx - i,
    b = fz - j;
  // same diagonal split as the mesh, so nothing floats or sinks
  const h00 = gridH(i, j),
    h10 = gridH(i + 1, j),
    h01 = gridH(i, j + 1),
    h11 = gridH(i + 1, j + 1);
  return a + b <= 1
    ? h00 + (h10 - h00) * a + (h01 - h00) * b
    : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
export const POND = [-39.4, -21.9, -36.6, 35],
  HEDGE = [18, 43.5, -43, -15.5, 24, 38.5, -37.5, -21.5];
// the pond footbridge is a zigzag: [u, north edge, south edge]
export const BRIDGE = [
  [-41, 5.5, 10.5],
  [-38.5, 5.5, 10.5],
  [-31, 8.6, 12],
  [-21.5, 0.6, 5.6],
  [-20, 0.6, 5.6],
];
export const bridgeV = (u) => {
  let i = 1;
  while (i < BRIDGE.length - 1 && u > BRIDGE[i][0]) i++;
  const a = BRIDGE[i - 1],
    b = BRIDGE[i],
    t = clamp((u - a[0]) / (b[0] - a[0]), 0, 1);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
export const ringY = (u, v) => 1.3 * Math.max(clamp((Math.abs(v) - 46) / 4, 0, 1), u > 49 ? 1 : 0); // three wings of the AQ stand 1.3 m above the lawn; the west wing is level with it
const CT = i16(W.court);
export const courtH = (i, j) => CT[clamp(j, 0, 106) * 107 + clamp(i, 0, 106)] / 100;
export function court(u, v) {
  if (u > POND[0] - 0.6 && u < POND[1] + 0.6) {
    const [a, b] = bridgeV(u);
    if (v > a && v < b) return -0.35;
  }
  const fx = clamp(u + 53, 0, 105.999),
    fz = clamp(v + 53, 0, 105.999),
    i = fx | 0,
    j = fz | 0,
    a = fx - i,
    b = fz - j,
    h00 = courtH(i, j),
    h10 = courtH(i + 1, j),
    h01 = courtH(i, j + 1),
    h11 = courtH(i + 1, j + 1);
  return a + b <= 1
    ? h00 + (h10 - h00) * a + (h01 - h00) * b
    : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
// ---- outdoor stairs: each is a line, a width and a rising profile sampled evenly along it ----
export const stairs = W.steps.map(([r, w, y]) => {
  const p = [],
    s = [0];
  for (let i = 0; i < r.length; i += 2) {
    p.push([r[i] / 10, r[i + 1] / 10]);
    if (i) s.push(s[s.length - 1] + Math.hypot(p[i / 2][0] - p[i / 2 - 1][0], p[i / 2][1] - p[i / 2 - 1][1]));
  }
  const L = s[s.length - 1],
    Y = y.map((q) => q / 100),
    rise = Y[Y.length - 1] - Y[0],
    n = Math.max(2, Math.round(rise / 0.15));
  return { p, s, L, w: w / 10, Y, n, r: rise / n };
});
export const stairY = (S, d) => {
  const f = clamp(d / S.L, 0, 1) * (S.Y.length - 1),
    i = Math.min(f | 0, S.Y.length - 2);
  return S.Y[i] + (S.Y[i + 1] - S.Y[i]) * (f - i);
};
const SG = new Map(),
  sk = (x, z) => Math.floor(x / 8) * 4096 + Math.floor(z / 8);
for (const S of stairs) {
  const seen = new Set();
  for (let i = 1; i < S.p.length; i++) {
    const [a, b] = S.p[i - 1],
      [c, d] = S.p[i],
      n = Math.ceil(Math.hypot(c - a, d - b) / 2) + 1;
    for (let k = 0; k <= n; k++)
      for (const o of [-S.w / 2 - 0.2, 0, S.w / 2 + 0.2])
        for (const q of [-S.w / 2 - 0.2, 0, S.w / 2 + 0.2])
          seen.add(sk(lerp(a, c, k / n) + o, lerp(b, d, k / n) + q));
  }
  for (const k of seen) {
    if (!SG.has(k)) SG.set(k, []);
    SG.get(k).push(S);
  }
}
export function onStairs(x, z, pad = 0) {
  const l = SG.get(sk(x, z));
  if (!l) return null;
  let best = null;
  for (const S of l)
    for (let i = 1; i < S.p.length; i++) {
      const [a, b] = S.p[i - 1],
        [c, d] = S.p[i],
        ex = c - a,
        ez = d - b,
        t = ((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez);
      if (t < -0.01 - pad * 0.3 || t > 1.01 + pad * 0.3) continue;
      if (Math.hypot(x - a - ex * t, z - b - ez * t) > S.w / 2 + pad) continue;
      const y = Math.min(stairY(S, S.s[i - 1] + (S.s[i] - S.s[i - 1]) * t) + S.r * 0.5, S.Y[S.Y.length - 1]);
      if (best === null || y > best) best = y;
    }
  return best;
}
// the main entrance, where roads, stairs, plazas and the roof deck stack up: [u0,u1,v0,v1, height at the low end, at the high end, axis]
const EM = (r) => [-557.5 - r[1], -557.5 - r[0], r[2], r[3], r[5], r[4], r[6]],
  EHALF = [
    [-268.2, -263.4, -8.25, 6.55, -13.2, -11.05],
    [-263.4, -262.2, -8.25, 6.55, -11.05, -11.05],
    [-262.2, -257.5, -8.25, 6.55, -11.05, -8.9],
    [-257.5, -252, -12.3, 12.7, -8.9, -8.9],
    [-252, -249.2, -6.6, 5.6, -8.9, -7.825],
    [-249.2, -248.2, -6.6, 5.6, -7.825, -7.825],
    [-248.2, -245.5, -6.6, 5.6, -7.825, -6.75],
    [-255.5, -249.8, 5.6, 7.2, -8.9, -6.05],
    [-255.5, -249.8, -8.2, -6.6, -8.9, -6.05],
    [-249.8, -248.2, 5.6, 7.2, -6.05, -6.05],
    [-249.8, -248.2, -8.2, -6.6, -6.05, -6.05],
  ],
  EV = [
    [-249.8, -248.2, 7.2, 13.1, -6.05, -3.45, 'v'],
    [-249.8, -248.2, -12.7, -8.2, -3.45, -6.05, 'v'],
  ];
export const ENTR = [
  [-292.3, -265.2, -19.4, 17.7, -14.95, -14.95],
  [-289.3, -268.2, -10.3, 9.2, -13.2, -13.2],
  [-289.3, -268.2, 9.2, 12.5, -13.2, -14.95, 'v'],
  [-289.3, -268.2, -13.6, -10.3, -14.95, -13.2, 'v'],
  ...EHALF,
  ...EHALF.map(EM),
  ...EV,
  ...EV.map((r) => [-557.5 - r[1], -557.5 - r[0], ...r.slice(2)]),
  [-292.1, -265.4, -19.3, 17.6, -3, -3],
  ...[
    [-19.3, -12.3],
    [12.7, 17.6],
  ].flatMap((v) => [
    [-312, -297, ...v, -3.2, -3],
    [-297, -261, ...v, -3, -3],
    [-261, -246, ...v, -3, -3.5],
    [-246, -245.5, ...v, -3.5, -3.5],
  ]),
];
function entrance(x, z, u, v, y) {
  let lo = terrain(x, z),
    best = y === undefined || lo <= y + 0.65 ? lo : null;
  for (const p of ENTR)
    if (u >= p[0] && u <= p[1] && v >= p[2] && v <= p[3]) {
      const t = p[6] ? (v - p[2]) / (p[3] - p[2]) : (u - p[0]) / (p[1] - p[0]),
        h = p[4] + (p[5] - p[4]) * t;
      if (y === undefined) best = Math.max(best, h < -4 ? h : best);
      else if (h <= y + 0.65 && (best === null || h > best)) best = h;
      if (h < lo) lo = h;
    }
  return best === null ? lo : best;
}
// SUB plaza and the AQ terrace beside it: flat floors at three levels [u0,u1,v0,v1,y]
export const SUBF = [
  [-134, -74.2, 17.3, 78.6, -6.9],
  [-80.6, -78.4, 17.3, 69.6, -3.5],
  [-94.6, -78.4, 64.6, 69.6, -3.5],
  [-94.6, -74.2, 64.6, 69.6, 0],
  [-74.2, -66.4, 17.3, 69.6, 0],
  [-105.3, -74.2, -31.4, -19, -6.9],
  [-80.6, -74.2, -72.8, -19, -6.9],
  [-80.6, -78.4, -72.8, -19, -3.5],
  [-74.2, -66.4, -72.8, -19, 0],
];
export const RAMP = [50.6, 68.4]; // |v| range of the ramps at the AQ's two west corners, rising 1.3 m
function subPlaza(u, v, y) {
  if (u > -70.6 && Math.abs(v) > RAMP[0])
    return 1.3 * clamp((Math.abs(v) - RAMP[0]) / (RAMP[1] - RAMP[0]), 0, 1);
  let best = null,
    lo = null;
  for (const p of SUBF)
    if (u >= p[0] && u <= p[1] && v >= p[2] && v <= p[3]) {
      if (lo === null || p[4] < lo) lo = p[4];
      if (y !== undefined && p[4] <= y + 0.65 && (best === null || p[4] > best)) best = p[4];
    }
  return best ?? lo ?? -6.9;
}
// Robert C. Brown Hall: arcades, stairs and decks [u0,u1,v0,v1, low end, high end, axis of the slope, or 'x' for floors drawn with the building]
export const RCBF = [
  [-90.5, -84.5, -160.4, -146.5, -12.33, -12.33],
  [-84.5, -80, -160.4, -134.3, -12.33, -12.33],
  [-82.6, -62, -178.4, -160.4, -12.33, -12.33],
  [-87.4, -84.8, -146.5, -137.2, -12.33, -9.85, 'x'],
  [-87.4, -84.5, -137.2, -121.2, -9.85, -9.85],
  [-84.5, -81, -134, -121.2, -9.85, -9.85],
  [-81.8, -77, -124.8, -110.2, -9.85, -9.85],
  [-84.3, -81.8, -121.2, -112.3, -9.85, -7.25, 'x'],
  [-84.3, -77.8, -112.3, -100.6, -7.25, -7.25],
  [-67, -63, -186.4, -183.3, -12.55, -11.1, 'x', 'u'],
  [-63, -12, -186.4, -183.3, -11.1, -11.1, 'x'],
  [-63, -61, -183.3, -177, -11.1, -11.1, 'x'],
  [-44, -12, -190, -186.4, -11.1, -11.1, 'x'],
  [-28.8, -12, -195.3, -190, -11.1, -11.1, 'x'],
  [-14.2, -12, -183.3, -174, -11.1, -11.1, 'x'],
  [-80.6, -78.4, -101.2, -72.8, -3.5, -3.5, 'x', 0, 1],
];
// the sunken pond court, the plaza beside it and the Education Building's terrace and steps
export const PONDROW = Array.from({ length: 10 }, (_, i) => [
  -9.4 - 0.85 * i,
  -3.8 - 0.6 * i,
  -91.5 + 0.95 * i,
  -90.55 + 0.95 * i,
  -5.6 - 0.15 * (i + 1),
]);
RCBF.push(
  ...PONDROW.map(([a, b, c, d, h]) => [a, b, c, d, h, h, 'x']),
  ...[
    [-21, -9.2, -82, -73.4, -7.1, -7.1],
    [-9, -0.8, -93.5, -91.5, -5.6, -5.6],
    [-5.2, -0.8, -98, -93.5, -5.6, -5.6],
    [-0.8, 3, -98, -94.5, -5.6, -3.48, 'u'],
    [-16.8, -11.6, -97.9, -94.6, -6.93, -6.93],
    [-24.3, 4, -98, -73.4, -7.6, -7.6],
    [-8.6, 10, -109.9, -98, -3.48, -3.48],
    [3, 10, -98, -94.5, -3.48, -3.48],
    [-14.2, 6.5, -118.7, -109.9, -3.48, -3.48],
    [3.6, 6.4, -118.5, -110.6, -6.7, -3.48],
    [4.2, 9.4, -94.5, -82, -3.48, 1.3],
    [4.2, 9.4, -82, -71.9, 1.3, 1.3],
    [24.9, 52, -195, -168.5, -5.88, -5.88],
    [14.4, 24.9, -195, -182.3, -5.88, -5.88],
    [4, 13, -155, -150.5, -6.45, -6.45],
    [5, 13, -150.5, -146.3, -6.45, -8.42],
    [-3.5, 25, -146.3, -131, -8.42, -8.42],
    [59.5, 62, -147, -131, -8.42, -8.42],
    [59.5, 77, -147, -131, -8.42, -8.42],
  ].map((r) => [...r.slice(0, 6), 'x', r[6]]),
);
// a 1 m ground surface for the walk north of Shrum and round to ASB, where the 4 m terrain is too coarse
const FN = i16(W.fine.h);
export const FINE = W.fine,
  fineH = (i, j) => FN[clamp(j, 0, FINE.m - 1) * FINE.n + clamp(i, 0, FINE.n - 1)] / 100,
  inFine = (u, v) => FINE.r.some((q) => u >= q[0] && u <= q[1] && v >= q[2] && v <= q[3]);
function fine(u, v) {
  const fx = u - FINE.u,
    fz = v - FINE.v,
    i = Math.floor(fx),
    j = Math.floor(fz),
    a = fx - i,
    b = fz - j,
    h10 = fineH(i + 1, j),
    h01 = fineH(i, j + 1);
  return a + b <= 1
    ? fineH(i, j) * (1 - a - b) + h10 * a + h01 * b
    : fineH(i + 1, j + 1) * (a + b - 1) + h01 * (1 - a) + h10 * (1 - b);
}
function rcb(u, v, y, t) {
  let b = null;
  for (const p of RCBF)
    if (u >= p[0] && u <= p[1] && v >= p[2] && v <= p[3]) {
      const h =
        p[4] + (p[5] - p[4]) * (p[7] === 'u' ? (u - p[0]) / (p[1] - p[0]) : (v - p[2]) / (p[3] - p[2]));
      if (y === undefined ? !p[8] : h <= y + 0.65) if (b === null || h > b) b = h;
    }
  return b ?? t;
}
/** Ground height. Pass the current y to stand on a deck that has another level underneath it. */
export function height(x, z, y) {
  const st = onStairs(x, z);
  if (st !== null) return st;
  const u = x * CO + z * SI,
    v = -x * SI + z * CO;
  if (Math.abs(u) < 66.5 && Math.abs(v) < 66.9)
    return Math.abs(u) < 53 && Math.abs(v) < 53 ? court(u, v) : ringY(u, v);
  if (u > -312 && u < -245.5 && v > -19.4 && v < 17.7) return entrance(x, z, u, v, y);
  if (u > -450 && u < -66 && v > -19.1 && v < 17.4) {
    if (y !== undefined)
      for (const p of W.up)
        if (u >= p[0] && u <= p[1] && v >= p[2] && v <= p[3] && y > p[4] - 0.65) return p[4];
    for (const p of W.plat)
      if (u >= p[0] && u <= p[1] && v >= p[2] && v <= p[3])
        return p[4] + ((p[5] - p[4]) * (u - p[0])) / (p[1] - p[0]);
  }
  if (
    (Math.abs(u) < 66.5 && v < -66.85 && v > (u < -7.8 ? -72.8 : -71.95)) ||
    (u > -66.5 && u < -33.6 && v > 66.85 && v < 70.9)
  )
    return 1.3; // raised walk around the outside of the AQ
  if (u > -134 && u < -66.4 && v > 17.3 && v < 78.6 && !(u > -74.2 && v > 69.95)) return subPlaza(u, v, y);
  if (u < -66.4 && v < -19 && ((u > -80.6 && v > -72.8) || (u > -105.3 && v > -31.4)))
    return subPlaza(u, v, y);
  if (u > 52 && u < 61 && v > -195 && v < -168.5) return Math.max(-5.865, terrain(x, z)); // the Education terrace runs level to the end of its wall
  if (u > -91 && u < 78 && v > -196 && v < -71.9) return rcb(u, v, y, terrain(x, z));
  if (u > 95 && u < 251 && v > 33 && v < 105 && inFine(u, v))
    return u > 229.2 && u < 244 && v > 73.6 && v < 100.4 ? -2.52 : fine(u, v);
  if (u > 55.8 && u < 67.6 && v > 225 && v < 235.7) return -15 - 0.7 * clamp((v - 233.6) / 2.1, 0, 1); // TASC 2 entrance porch and steps
  if (u > 255 && u < 295 && v > -60 && v < -10)
    for (const p of W.isl) if (u > p[0] && u < p[1] && v > p[2] && v < p[3]) return terrain(x, z) + 0.15; // raised bus islands
  return terrain(x, z);
}

// ---- collision: building outlines in a hash grid, landmark boxes in the campus frame, tree trunks ----
const CELL = 20,
  NX = Math.ceil((X1 - X0) / CELL);
const cell = (x, z) => (((z - Z0) / CELL) | 0) * NX + (((x - X0) / CELL) | 0);
export const polys = [];
const segs = new Map(),
  inside = new Map();
export function addPoly(r, y0, y1, name) {
  const p = [];
  for (let i = 0; i < r.length; i += 2) p.push(r[i] / 10, r[i + 1] / 10);
  const id = polys.length;
  let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9;
  for (let i = 0; i < p.length; i += 2) {
    a = Math.min(a, p[i]);
    b = Math.max(b, p[i]);
    c = Math.min(c, p[i + 1]);
    d = Math.max(d, p[i + 1]);
  }
  polys.push({ p, y0, y1, name, bb: [a, b, c, d] });
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length,
      x0 = p[i],
      z0 = p[i + 1],
      x1 = p[j],
      z1 = p[j + 1],
      seen = new Set(),
      n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 5) + 1;
    for (let k = 0; k <= n; k++)
      for (const ox of [-1.5, 1.5])
        for (const oz of [-1.5, 1.5]) seen.add(cell(lerp(x0, x1, k / n) + ox, lerp(z0, z1, k / n) + oz));
    for (const s of seen) {
      if (!segs.has(s)) segs.set(s, []);
      segs.get(s).push([x0, z0, x1, z1, id]);
    }
  }
  for (let x = a; x < b + CELL; x += CELL)
    for (let z = c; z < d + CELL; z += CELL) {
      const s = cell(Math.min(x, b), Math.min(z, d));
      if (!inside.has(s)) inside.set(s, new Set());
      inside.get(s).add(id);
    }
}
export function pip(p, x, z) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i])
      c = !c;
  return c;
}
export const boxes = []; // [u0,u1,v0,v1,y0,y1]
export const addBox = (...b) => boxes.push(b);
const trunks = new Map();
export const CAR = 0.92; // cars are three circles of this radius
export function addTrunk(x, z, r) {
  const s = cell(x, z);
  if (!trunks.has(s)) trunks.set(s, []);
  trunks.get(s).push(x, z, r);
}

/** Pushes a circle of radius r standing at height y out of everything solid. Writes into o.{x,z}; returns true if it touched. */
export function collide(o, y, r, tall = 1.6) {
  let hit = false;
  for (let it = 0; it < 2; it++) {
    const c = cell(o.x, o.z),
      L = segs.get(c);
    if (L)
      for (const s of L) {
        const P = polys[s[4]];
        if (y + 0.45 > P.y1 || y + tall < P.y0) continue;
        const dx = s[2] - s[0],
          dz = s[3] - s[1],
          t = clamp(((o.x - s[0]) * dx + (o.z - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1),
          ex = o.x - s[0] - dx * t,
          ez = o.z - s[1] - dz * t,
          d = Math.hypot(ex, ez);
        if (d < r && d > 1e-5) {
          const k = (r - d) / d;
          o.x += ex * k;
          o.z += ez * k;
          hit = true;
        }
      }
    let [u, v] = toUV(o.x, o.z),
      m = false;
    if (u > -480 && u < 330)
      for (const b of boxes) {
        if (
          u < b[0] - r ||
          u > b[1] + r ||
          v < b[2] - r ||
          v > b[3] + r ||
          y + 0.45 > b[5] ||
          y + tall < b[4]
        )
          continue;
        const a = [u - b[0] + r, b[1] + r - u, v - b[2] + r, b[3] + r - v],
          k = a.indexOf(Math.min(...a));
        if (k === 0) u = b[0] - r;
        else if (k === 1) u = b[1] + r;
        else if (k === 2) v = b[2] - r;
        else v = b[3] + r;
        m = true;
      }
    if (m) {
      [o.x, o.z] = toXZ(u, v);
      hit = true;
    }
    const T = trunks.get(c);
    if (T)
      for (let i = 0; i < T.length; i += 3) {
        const ex = o.x - T[i],
          ez = o.z - T[i + 1],
          R = r + T[i + 2],
          d = Math.hypot(ex, ez);
        if (d < R && d > 1e-5) {
          const k = (R - d) / d;
          o.x += ex * k;
          o.z += ez * k;
          hit = true;
        }
      }
  }
  return hit;
}
/** Would someone at height y end up inside a building here? Building outlines are hollow and have no floor, so this is never allowed. */
export function hollow(x, z, y) {
  const I = inside.get(cell(x, z));
  if (!I) return false;
  let g;
  for (const id of I) {
    const P = polys[id];
    if (y + 1.6 <= P.y0 || x < P.bb[0] || x > P.bb[1] || z < P.bb[2] || z > P.bb[3] || !pip(P.p, x, z))
      continue;
    g ??= height(x, z, y);
    if (g < P.y1 - 0.5 && g + 1.6 > P.y0) return true;
  }
  return false;
}
/** One short step, shared by the player and tools/check_traps.mjs. y: feet now, wy: feet when last on the ground. Moves o, returns true if something was in the way. */
export function stepTo(o, dx, dz, y, wy, r) {
  const x0 = o.x,
    z0 = o.z,
    was = hollow(x0, z0, y),
    bad = (hit) =>
      height(o.x, o.z, y) > y + 0.62 ||
      (!was && hollow(o.x, o.z, y)) ||
      (hit && height(o.x, o.z, y) < wy - 1.2 && height(x0, z0, y) > wy - 1.2);
  for (const [a, c] of [
    [dx, dz],
    [dx, 0],
    [0, dz],
  ]) {
    o.x = x0 + a;
    o.z = z0 + c;
    const hit = collide(o, wy, r);
    if (!bad(hit)) return hit || a !== dx || c !== dz;
  }
  o.x = x0;
  o.z = z0;
  return true;
}
/** Is a point inside something solid? Used by the camera. */
export function solidAt(x, y, z, pad = 0.15) {
  if (y < height(x, z, y) + 0.12) return true;
  const I = inside.get(cell(x, z));
  if (I)
    for (const id of I) {
      const P = polys[id];
      if (y > P.y0 && y < P.y1 + pad && pip(P.p, x, z)) return true;
    }
  const T = trunks.get(cell(x, z));
  if (T)
    for (let i = 0; i < T.length; i += 3)
      if (
        T[i + 2] === CAR &&
        Math.hypot(x - T[i], z - T[i + 1]) < CAR + 0.3 &&
        y < height(T[i], T[i + 1]) + 1.75
      )
        return true;
  const [u, v] = toUV(x, z);
  if (u > -480 && u < 330)
    for (const b of boxes)
      if (
        u > b[0] - pad &&
        u < b[1] + pad &&
        v > b[2] - pad &&
        v < b[3] + pad &&
        y > b[4] - pad &&
        y < b[5] + pad
      )
        return true;
  return false;
}
export const insideBuilding = (x, z) => {
  const I = inside.get(cell(x, z));
  if (I) for (const id of I) if (pip(polys[id].p, x, z)) return true;
  return false;
};

// buildings modelled by hand, for the map [u0,u1,v0,v1]
export const PLAN = [
  [-61, -14, -183, -174],
  [-81, -63, -171, -159],
  [-88, -14, -174, -149],
  [-84, -14, -149, -125],
  [-81.5, -8.6, -125, -101],
  [-70, -24.3, -101, -76],
  [7, 88, -168.5, -155.5],
  [35, 51.5, -183, -168.5],
  [25, 59.5, -155.5, -131],
  [6.5, 96, -131, -118.6],
  [10, 75, -118.6, -104],
  [10, 111, -104, -91.5],
  [16, 68.8, -91.5, -77],
  [68.8, 107.6, -91.5, -72.8],
  [86, 175, 74.5, 86.6],
  [106, 144, 65.5, 74.5],
  [108.5, 143.3, 86.6, 118.3],
  [90, 171, 118.3, 130.5],
  [121, 131.5, 130.5, 151],
  [92, 156, 151, 165],
  [
    7.6, 193.6, 45, 194.1, 45, 194.8, 54.7, 194.8, 54.7, 179.6, 70.2, 179.6, 70.2, 178.4, 109.1, 178.5, 109.1,
    179.7, 141, 179.7, 141, 206.9, 121.5, 206.9, 121.5, 212.1, 115.9, 212.1, 115.9, 206.9, 66.9, 207.5, 66.9,
    229.7, 56.1, 229.7, 56.1, 230.7, 6.8, 230.7, 6.8, 220, 5.4, 218.6, 5.4, 207.5, -4.4, 207.5, -4.4, 193.2,
  ],
  [
    154.2, 187.1, 197.2, 187.1, 197.2, 184.3, 206.8, 184.3, 206.8, 184.9, 243.2, 184.9, 243.2, 181.8, 252,
    181.8, 252, 182.4, 283.5, 182.2, 283.5, 192.9, 285.9, 192.9, 285.9, 197.8, 288.2, 197.8, 288.2, 201.5,
    286.5, 201.6, 286.6, 207.7, 252.6, 207.7, 252.6, 209.4, 206.8, 209.8, 206.8, 211.7, 197.6, 211.7, 197.6,
    212.6, 156.3, 212.6, 156.3, 206.3, 154.4, 206.4, 154.3, 203, 159.7, 202.9, 159.7, 198.2, 154.2, 198.1,
  ],
];
const PL = W.names.map(([n, a]) => ({ n, x: a[0] / 10, z: a[1] / 10, r: a[2] / 10 }));
export const places = PL;
export function placeAt(x, z) {
  const [u, v] = toUV(x, z);
  if (Math.abs(u) < 67 && Math.abs(v) < 67)
    return Math.abs(u) < 53 && Math.abs(v) < 53 ? 'AQ Gardens' : 'Academic Quadrangle';
  if (u > -245 && u < -76 && v > -19 && v < 17.3) return 'Convocation Mall';
  if (u > -310 && u <= -245 && Math.abs(v) < 20) return 'Transportation Centre';
  if (u > -470 && u <= -310 && v > -60 && v < 22) return 'West Mall Centre';
  let best = null,
    bd = 1e9;
  for (const p of PL) {
    const d = Math.hypot(x - p.x, z - p.z) - p.r * 0.75;
    if (d < 14 && d < bd && p.r < 100) {
      bd = d;
      best = p.n;
    }
  }
  return best;
}
