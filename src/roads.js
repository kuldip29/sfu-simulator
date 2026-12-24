// Roads, kerbs, paths and markings: flat shapes cut along the terrain's own triangles, so they lie exactly on the ground with sharp edges.
import * as THREE from 'three';
import { W, X0, Z0, gridH, terrain, clamp, courtH, court, toXZ } from './util.js';
import { U, C } from './mat.js';

const ST = W.step,
  TILE = 62; // one mesh per 62 x 62 terrain cells
function slice(poly, k, lines) {
  // cut a convex polygon along one family of grid lines
  const f = k === 0 ? (p) => p[0] : k === 1 ? (p) => p[1] : (p) => p[0] + p[1];
  let lo = 1e9,
    hi = -1e9;
  for (const p of poly) {
    const q = f(p);
    lo = Math.min(lo, q);
    hi = Math.max(hi, q);
  }
  let rest = poly;
  for (let c = Math.floor(lo + 0.012) + 1; c < hi - 0.012; c++) {
    const a = [],
      b = [];
    for (let i = 0; i < rest.length; i++) {
      const p = rest[i],
        q = rest[(i + 1) % rest.length],
        fp = f(p) - c,
        fq = f(q) - c;
      if (fp <= 0) a.push(p);
      if (fp >= 0) b.push(p);
      if (fp * fq < 0) {
        const t = fp / (fp - fq),
          m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        a.push(m);
        b.push(m);
      }
    }
    if (a.length > 2) lines.push(a);
    rest = b;
    if (rest.length < 3) return;
  }
  lines.push(rest);
}
export function buildRoads(scene) {
  const tiles = new Map(),
    V2 = (x, y) => new THREE.Vector2(x, y),
    n = [0, 0, 0];
  const nAt = (i, j) => {
    i = clamp(i, 1, W.gw - 2);
    j = clamp(j, 1, W.gh - 2);
    const a = (gridH(i - 1, j) - gridH(i + 1, j)) / (2 * ST),
      b = (gridH(i, j - 1) - gridH(i, j + 1)) / (2 * ST),
      l = Math.hypot(a, 1, b);
    return [a / l, 1 / l, b / l];
  };
  const normal = (fx, fz) => {
    const i = fx | 0,
      j = fz | 0,
      a = fx - i,
      b = fz - j,
      A = nAt(i, j),
      B = nAt(i + 1, j),
      D = nAt(i, j + 1),
      E = nAt(i + 1, j + 1);
    for (let k = 0; k < 3; k++)
      n[k] = (A[k] * (1 - a) + B[k] * a) * (1 - b) + (D[k] * (1 - a) + E[k] * a) * b;
    return n;
  };
  const hy = (a, b) => terrain(X0 + a * ST, Z0 + b * ST),
    flat = ([a, b, c]) => {
      // does one flat triangle already follow the ground to within 22 mm?
      const ya = hy(...a),
        yb = hy(...b),
        yc = hy(...c),
        len = Math.max(
          Math.hypot(a[0] - b[0], a[1] - b[1]),
          Math.hypot(c[0] - b[0], c[1] - b[1]),
          Math.hypot(a[0] - c[0], a[1] - c[1]),
        ),
        n = Math.max(2, Math.ceil(len * 4));
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n - i; j++) {
          const u = i / n,
            v = j / n,
            w = 1 - u - v;
          if (
            Math.abs(
              hy(a[0] * u + b[0] * v + c[0] * w, a[1] * u + b[1] * v + c[1] * w) - (ya * u + yb * v + yc * w),
            ) > 0.022
          )
            return false;
        }
      return true;
    };
  let count = 0;
  for (const [hex, polys] of W.ov) {
    const col = C(hex),
      asphalt =
        hex === '#7a7a7d' || hex === '#858588'
          ? 1
          : hex === '#d9d9d6' || hex === '#e9e9e5' || hex === '#e3b23c'
            ? 2
            : 0;
    for (const rings of polys) {
      const R = rings.map((r) => {
          const o = [];
          for (let i = 0; i < r.length; i += 2)
            o.push(V2((r[i] / 100 - X0) / ST, (r[i + 1] / 100 - Z0) / ST));
          return o;
        }),
        all = R.flat();
      const TR = THREE.ShapeUtils.triangulateShape(R[0], R.slice(1)).map((t) =>
          t.map((i) => [all[i].x, all[i].y]),
        ),
        cut = !TR.every(flat); // cut a whole piece or none of it, so edges always meet
      for (const t of TR) {
        let L = [t];
        if (cut)
          for (let k = 0; k < 3; k++) {
            const o = [];
            for (const p of L) slice(p, k, o);
            L = o;
          }
        for (const p of L) {
          let cx = 0,
            cz = 0;
          for (const q of p) {
            cx += q[0] / p.length;
            cz += q[1] / p.length;
          }
          const key = ((cx / TILE) | 0) + ',' + ((cz / TILE) | 0);
          if (!tiles.has(key)) tiles.set(key, { p: [], n: [], c: [], i: [], m: new Map() });
          const T = tiles.get(key);
          for (let i = 1; i < p.length - 1; i++) {
            let a = p[0],
              b = p[i],
              c = p[i + 1];
            const ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
            if (Math.abs(ar) < 1e-9) continue;
            if (ar > 0) [b, c] = [c, b];
            for (const q of [a, b, c]) {
              const x = X0 + q[0] * ST,
                z = Z0 + q[1] * ST,
                id = Math.round(x * 500) * 4194304 + Math.round(z * 500);
              let v = T.m.get(id);
              if (v === undefined || T.l !== hex) {
                if (T.l !== hex) {
                  T.m.clear();
                  T.l = hex;
                }
                v = T.p.length / 3;
                T.m.set(id, v);
                T.p.push(x, terrain(x, z) + 0.026, z);
                normal(q[0], q[1]);
                T.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0);
                T.c.push(col.r * 255, col.g * 255, col.b * 255, asphalt * 100);
              }
              T.i.push(v);
            }
            count++;
          }
        }
      }
    }
  }
  // drawn right after the terrain and before everything else: later layers simply paint over earlier ones, nothing can flicker
  const m = paintMaterial();
  for (const T of tiles.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(T.n), 4, true));
    const ca = new THREE.BufferAttribute(new Uint8Array(T.c.map(Math.round)), 4, true);
    g.setAttribute('rcol', ca);
    g.setAttribute('color', ca);
    g.setIndex(T.i);
    T.m = null;
    const q = new THREE.Mesh(g, m);
    q.receiveShadow = true;
    q.matrixAutoUpdate = false;
    q.renderOrder = -4;
    scene.add(q);
  }
  return count;
}
// flat paint on the ground: drawn right after it, so it can neither flicker nor float
let PM;
function paintMaterial() {
  if (PM) return PM;
  const m = new THREE.MeshLambertMaterial({
    vertexColors: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1.5,
    polygonOffsetUnits: -6,
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 rcol; varying float vK; varying vec2 vQ;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvK=rcol.a*2.55; vColor.rgb=rcol.rgb; vQ=position.xz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uNoise; varying float vK; varying vec2 vQ;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      { float a=texture2D(uNoise,vQ*.006).r, b=texture2D(uNoise,vQ*.05).r, d=texture2D(uNoise,vQ*1.9).g; diffuseColor.rgb *= vK>1.5 ? .94+.1*d : vK>.5 ? .86+.14*a+.06*b+.1*d : .84+.16*b+.16*d; }`,
      );
  };
  return (PM = m);
}
/** Garden paths inside the AQ: cut along the court's own 1 m triangles, so their edges are sharp and follow the lawn. */
export function buildCourtPaths(scene) {
  const p = [],
    n = [],
    col = [],
    V2 = (x, y) => new THREE.Vector2(x, y);
  const nAt = (a, b) => {
    const i = a | 0,
      j = b | 0,
      f = (i, j) => [(courtH(i - 1, j) - courtH(i + 1, j)) / 2, (courtH(i, j - 1) - courtH(i, j + 1)) / 2],
      A = f(Math.round(a), Math.round(b)),
      l = Math.hypot(A[0], 1, A[1]),
      [x, z] = toXZ(A[0] / l, A[1] / l);
    return [x, 1 / l, z];
  };
  for (const [hex, polys] of W.cp) {
    const c = C(hex);
    for (const rings of polys) {
      const R = rings.map((r) => {
          const o = [];
          for (let i = 0; i < r.length; i += 2) o.push(V2(r[i] / 100 + 53, r[i + 1] / 100 + 53));
          return o;
        }),
        all = R.flat();
      for (const t of THREE.ShapeUtils.triangulateShape(R[0], R.slice(1))) {
        let L = [t.map((i) => [all[i].x, all[i].y])];
        for (let k = 0; k < 3; k++) {
          const o = [];
          for (const q of L) slice(q, k, o);
          L = o;
        }
        for (const q of L)
          for (let i = 1; i < q.length - 1; i++) {
            let a = q[0],
              b = q[i],
              d = q[i + 1];
            const ar = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
            if (Math.abs(ar) < 1e-9) continue;
            if (ar > 0) [b, d] = [d, b];
            for (const e of [a, b, d]) {
              const u = e[0] - 53,
                v = e[1] - 53,
                [x, z] = toXZ(u, v);
              p.push(x, court(u, v) + 0.02, z);
              n.push(...nAt(e[0], e[1]));
              col.push(c.r, c.g, c.b, 0);
            }
          }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  const a = new THREE.Float32BufferAttribute(col, 4);
  g.setAttribute('rcol', a);
  g.setAttribute('color', a);
  const m = new THREE.Mesh(g, paintMaterial());
  m.receiveShadow = true;
  m.renderOrder = -4;
  scene.add(m);
}
