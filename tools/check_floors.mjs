// Looks straight down on every plaza, walkway and courtyard edge: reports holes (nothing drawn where you can stand) and flicker (two surfaces at the same height).
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'url';
const exe = process.env.CHROME,
  b = await chromium.launch({
    executablePath: exe,
    channel: exe ? undefined : 'chrome',
    args: [
      '--use-angle=swiftshader',
      '--use-gl=angle',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  }),
  p = await b.newPage();
await p.goto(pathToFileURL(process.cwd() + '/dist/index.html').href + '?dev');
await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
const r = await p.evaluate(() => {
  const R = window.__rm,
    tri = new Map(),
    key = (a, c) => a + ',' + c,
    V = R.scene.position.constructor,
    A = new V(),
    B = new V(),
    C = new V();
  R.scene.updateMatrixWorld(true);
  R.scene.traverse((m) => {
    if (
      !m.isMesh ||
      m.isInstancedMesh ||
      m.renderOrder === -4 ||
      !m.visible ||
      m.geometry.type === 'SphereGeometry'
    )
      return;
    const g = m.geometry,
      P = g.attributes.position,
      I = g.index,
      n = I ? I.count : P.count;
    if (!P) return;
    for (let i = 0; i < n; i += 3) {
      const q = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k));
      A.fromBufferAttribute(P, q[0]).applyMatrix4(m.matrixWorld);
      B.fromBufferAttribute(P, q[1]).applyMatrix4(m.matrixWorld);
      C.fromBufferAttribute(P, q[2]).applyMatrix4(m.matrixWorld);
      const ar = (B.x - A.x) * (C.z - A.z) - (B.z - A.z) * (C.x - A.x);
      if (Math.abs(ar) < 1e-5) continue;
      const up = ar < 0;
      if (!up) continue;
      const x0 = Math.min(A.x, B.x, C.x),
        x1 = Math.max(A.x, B.x, C.x),
        z0 = Math.min(A.z, B.z, C.z),
        z1 = Math.max(A.z, B.z, C.z);
      if (x1 < -480 || x0 > 90 || z1 < -130 || z0 > 150 || x1 - x0 > 600) continue;
      const t = [A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z, ar, m.name || m.type];
      for (let a = Math.floor(x0 / 4); a <= Math.floor(x1 / 4); a++)
        for (let c = Math.floor(z0 / 4); c <= Math.floor(z1 / 4); c++) {
          const k = key(a, c);
          if (!tri.has(k)) tri.set(k, []);
          tri.get(k).push(t);
        }
    }
  });
  const hits = (x, z) => {
    const o = [];
    for (const t of tri.get(key(Math.floor(x / 4), Math.floor(z / 4))) || []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz, ar] = t,
        u = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / ar,
        v = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / ar;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      o.push([ay + u * (by - ay) + v * (cy - ay), t[10]]);
    }
    return o;
  };
  const holes = [],
    flick = [];
  let n = 0;
  const lev = [0.5, -2.6, -5.5, -8.5, -12.8];
  for (let u = -449; u < 66; u += 0.3713)
    for (let v = -71.7; v < 78; v += 0.4117) {
      const spine = u < -66 && u > -449 && v > -18.9 && v < 17.2,
        ring = Math.abs(u) < 66 && Math.abs(v) < 66 && (Math.abs(u) > 48.8 || Math.abs(v) > 45.8);
      const side =
        u < -66.6 &&
        !(u > -74.2 && v > 69.5) &&
        !(u > -74.6 && u < -74) &&
        ((v > 17.5 && u > -133.5 && !(u < -86 && v > 27.4)) ||
          (v > 17.5 && v < 78 && u > -97 && u < -81) ||
          (v < -19.2 && (u > -80.4 || (u > -105 && v > -31))));
      const walk = (Math.abs(u) < 66 && v < -66.2 && v > -71.8) || (u > -66 && u < -34 && v > 66.2 && v < 69);
      if (!spine && !ring && !side && !walk) continue;
      const [x, z] = R.toXZ(u, v),
        H = hits(x, z),
        seen = new Set();
      if (Math.hypot(u + 278.75, v + 0.9) < 5.2) continue;
      for (const y0 of ring || walk ? [2] : side ? [0.5, -3, -6.4] : lev) {
        const h = R.height(x, z, y0);
        if (seen.has(h.toFixed(2)) || h > y0 + 0.7) continue;
        seen.add(h.toFixed(2));
        n++;
        const near = H.filter((q) => q[0] < h + 0.75 && q[0] > h - 0.6).sort((a, c) => c[0] - a[0]);
        if (!near.length) {
          holes.push([u, v, h]);
          continue;
        }
        if (near.length > 1 && near[0][0] - near[1][0] < 0.003)
          flick.push([u, v, h, near[0][1] + ' / ' + near[1][1]]);
      }
    }
  const group = (L) => {
    const G = [];
    for (const q of L) {
      const g = G.find(
        (g) =>
          Math.abs(g.h - q[2]) < 0.6 &&
          q[0] > g.u0 - 1 &&
          q[0] < g.u1 + 1 &&
          q[1] > g.v0 - 1 &&
          q[1] < g.v1 + 1,
      );
      if (g) {
        g.u0 = Math.min(g.u0, q[0]);
        g.u1 = Math.max(g.u1, q[0]);
        g.v0 = Math.min(g.v0, q[1]);
        g.v1 = Math.max(g.v1, q[1]);
        g.n++;
      } else G.push({ u0: q[0], u1: q[0], v0: q[1], v1: q[1], h: q[2], n: 1, w: q[3] });
    }
    return G.filter((g) => g.n > 2)
      .sort((a, c) => c.n - a.n)
      .slice(0, 25)
      .map(
        (g) =>
          `u ${g.u0.toFixed(1)}..${g.u1.toFixed(1)} v ${g.v0.toFixed(1)}..${g.v1.toFixed(1)} y ${g.h.toFixed(2)} x${g.n} ${g.w || ''}`,
      );
  };
  return { n, holes: group(holes), flick: group(flick) };
});
console.log('spots checked', r.n);
console.log('HOLES', r.holes.length);
r.holes.forEach((q) => console.log('  ' + q));
console.log('FLICKER', r.flick.length);
r.flick.forEach((q) => console.log('  ' + q));
await b.close();
