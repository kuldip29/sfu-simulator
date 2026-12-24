// Explores the whole campus from the start point by walking, running jumps and drops, then reports every pocket you can get into but not out of.
import { chromium } from 'playwright-core';
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  channel: process.env.CHROME ? undefined : 'chrome',
  args: [
    '--use-angle=swiftshader',
    '--use-gl=angle',
    '--enable-unsafe-swiftshader',
    '--js-flags=--max-old-space-size=6000',
  ],
});
const p = await b.newPage();
p.setDefaultTimeout(0);
await p.goto('file://' + process.cwd() + '/dist/index.html?dev');
await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
const A = (process.argv[2] || '-330,110,-120,130').split(',').map(Number);
const r = await p.evaluate((A) => {
  const R = __rm,
    { collide, height } = R;
  R.stop();
  R.begin();
  const S = 0.5,
    st = R.player.pos,
    B = R.bounds,
    t0 = performance.now();
  const id = new Map(),
    X = [],
    Y = [],
    Z = [],
    E = [],
    o = { x: 0, z: 0 };
  const add = (x, y, z) => {
    const k =
      (Math.round((x - B[0]) / S) * 8192 + Math.round((z - B[2]) / S)) * 128 + Math.round((y + 60) / 1.2);
    let i = id.get(k);
    if (i === undefined) {
      i = X.length;
      id.set(k, i);
      X.push(x);
      Y.push(y);
      Z.push(z);
    }
    return i;
  };
  const D = [],
    CO = Math.cos((13.3 * Math.PI) / 180),
    SI = Math.sin((13.3 * Math.PI) / 180);
  for (let a = 0; a < 8; a++) D.push([Math.cos((a * Math.PI) / 4), Math.sin((a * Math.PI) / 4)]);
  const s0 = add(st.x, st.y, st.z);
  if (A.length > 4)
    for (let i = 4; i < A.length; i += 2) {
      const [x, z] = R.toXZ(A[i], A[i + 1]);
      X[0] = x;
      Z[0] = z;
      Y[0] = height(x, z, 60);
    }
  for (let i = 0; i < X.length && i < 9e6; i++) {
    const out = [];
    for (const [dx, dz] of D)
      for (const J of [0, 0.8]) {
        const n = J ? 7 : 3;
        let y = Y[i] + J,
          ok = true;
        o.x = X[i];
        o.z = Z[i];
        for (let k = 0; k < n; k++) {
          const bx = o.x,
            bz = o.z;
          R.stepTo(o, dx * 0.2, dz * 0.2, y, Math.min(y, Y[i]), 0.3);
          if (Math.abs(o.x - bx) + Math.abs(o.z - bz) < 0.02) {
            ok = k > 0;
            break;
          }
          if (!J) y = height(o.x, o.z, y);
        }
        if (!ok || o.x < B[0] + 15 || o.x > B[1] - 15 || o.z < B[2] + 15 || o.z > B[3] - 15) continue;
        const u = o.x * CO + o.z * SI,
          v = -o.x * SI + o.z * CO;
        if (u < A[0] || u > A[1] || v < A[2] || v > A[3]) {
          out.push(0);
          continue;
        }
        const j = add(o.x, height(o.x, o.z, y), o.z);
        if (j !== i) out.push(j);
      }
    E.push(Int32Array.from(new Set(out)));
  }
  const N = E.length,
    deg = new Int32Array(N + 1);
  for (const e of E) for (const j of e) deg[j + 1]++;
  for (let i = 0; i < N; i++) deg[i + 1] += deg[i];
  const rev = new Int32Array(deg[N]),
    at = deg.slice();
  for (let i = 0; i < N; i++) for (const j of E[i]) rev[at[j]++] = i;
  const ok = new Uint8Array(N),
    q = [s0];
  ok[s0] = 1;
  while (q.length) {
    const j = q.pop();
    for (let k = deg[j]; k < deg[j + 1]; k++)
      if (!ok[rev[k]]) {
        ok[rev[k]] = 1;
        q.push(rev[k]);
      }
  }
  const G = [];
  for (let i = 0; i < N; i++) {
    if (ok[i]) continue;
    const [u, v] = R.toUV(X[i], Z[i]);
    let g = G.find(
      (g) =>
        u > g[0] - 1.5 &&
        u < g[1] + 1.5 &&
        v > g[2] - 1.5 &&
        v < g[3] + 1.5 &&
        Y[i] > g[4] - 2 &&
        Y[i] < g[5] + 2,
    );
    if (!g) G.push((g = [u, u, v, v, Y[i], Y[i], 0]));
    g[0] = Math.min(g[0], u);
    g[1] = Math.max(g[1], u);
    g[2] = Math.min(g[2], v);
    g[3] = Math.max(g[3], v);
    g[4] = Math.min(g[4], Y[i]);
    g[5] = Math.max(g[5], Y[i]);
    g[6]++;
  }
  const pip = (p, x, z) => {
      let c = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
        if (
          p[i + 1] > z !== p[j + 1] > z &&
          x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]
        )
          c = !c;
      return c;
    },
    inn = new Map();
  const at2 = (i) => {
      for (const q of R.polys)
        if (
          X[i] > q.bb[0] &&
          X[i] < q.bb[1] &&
          Z[i] > q.bb[2] &&
          Z[i] < q.bb[3] &&
          Y[i] < q.y1 - 1 &&
          Y[i] + 1.6 > q.y0 &&
          pip(q.p, X[i], Z[i])
        )
          return q.name || '?';
      return null;
    },
    IN = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (at2(i)) IN[i] = 1;
  for (let i = 0; i < N; i++)
    if (!IN[i])
      for (const j of E[i])
        if (IN[j]) {
          const n = at2(j),
            [u, v] = R.toUV(X[i], Z[i]),
            k = n + ' ' + Math.round(u / 6) * 6 + ',' + Math.round(v / 6) * 6;
          if (!inn.has(k)) {
            const [a, c] = R.toUV(X[j], Z[j]);
            inn.set(
              k,
              `${n}: (${u.toFixed(1)},${v.toFixed(1)},${Y[i].toFixed(1)})>(${a.toFixed(1)},${c.toFixed(1)},${Y[j].toFixed(1)})`,
            );
          }
        }
  const way = G.map(() => []);
  for (let i = 0; i < N; i++)
    if (ok[i])
      for (const j of E[i])
        if (!ok[j]) {
          const [u, v] = R.toUV(X[j], Z[j]),
            n = G.findIndex(
              (g) =>
                u >= g[0] - 0.01 &&
                u <= g[1] + 0.01 &&
                v >= g[2] - 0.01 &&
                v <= g[3] + 0.01 &&
                Y[j] >= g[4] - 0.01 &&
                Y[j] <= g[5] + 0.01,
            ),
            [a, c] = R.toUV(X[i], Z[i]);
          if (n >= 0 && way[n].length < 4)
            way[n].push(
              `(${a.toFixed(1)},${c.toFixed(1)},${Y[i].toFixed(1)})>(${u.toFixed(1)},${v.toFixed(1)},${Y[j].toFixed(1)})`,
            );
        }
  G.forEach((g, i) => (g.way = way[i]));
  return {
    inn: [...inn.values()],
    N,
    sec: (performance.now() - t0) / 1000,
    G: G.sort((a, c) => c[6] - a[6]).map(
      (g) =>
        `u ${g[0].toFixed(1)}..${g[1].toFixed(1)} v ${g[2].toFixed(1)}..${g[3].toFixed(1)} y ${g[4].toFixed(1)}..${g[5].toFixed(1)} x${g[6]}  from ${g.way.join(' ')}`,
    ),
  };
}, A);
console.log('places reached', r.N, 'in', r.sec.toFixed(0) + 's');
console.log('TRAPS', r.G.length);
r.G.slice(0, 80).forEach((g) => console.log('  ' + g));
console.log('INTO BUILDINGS', r.inn.length);
r.inn.slice(0, 60).forEach((g) => console.log('  ' + g));
await b.close();
