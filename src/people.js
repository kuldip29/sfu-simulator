// A few students: walking between buildings, talking, waiting for the bus, sitting on benches. All drawn as a dozen instanced meshes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { W, height, collide, toXZ, toUV, clamp, damp, angDiff, insideBuilding, rng } from './util.js';
import { C } from './mat.js';

const SKIN = ['#f0c9a4', '#e2b088', '#c98f63', '#a66f47', '#7d4f32', '#5d3a26', '#d9a67b', '#b98560'],
  HAIR = ['#1d1612', '#2b1d14', '#4b2f1c', '#7a5230', '#b98a4e', '#17181b', '#17181b', '#8d3f25'],
  TOP = [
    '#a6192e',
    '#2f4d73',
    '#39463c',
    '#d9d4c8',
    '#5d5f66',
    '#b9772e',
    '#7b8fa6',
    '#4c3a5e',
    '#1f2326',
    '#c7b299',
    '#3f6f68',
    '#e4e1da',
  ],
  LEG = ['#33415a', '#23272d', '#55606f', '#7d7362', '#2c2c30', '#8c8f92'],
  SHOE = ['#e8e6e0', '#25272a', '#9a5b3c', '#c9cdd1'],
  PACK = ['#2c3336', '#3d5a80', '#7a3b3b', '#54604a', '#b58a3a'];
// waypoints in the campus frame and the height they start from
const ROUTES = [
  [
    -6.75,
    [
      [-88, -4.6],
      [-130, -4.7],
      [-180, -4.8],
      [-224, -4.8],
      [-224, 5],
      [-180, 5.2],
      [-130, 5.2],
      [-88, 5],
    ],
    6,
  ],
  [
    -3.5,
    [
      [-90, 15.2],
      [-160, 15.2],
      [-243, 15.2],
      [-160, 14.6],
    ],
    2,
  ],
  [
    1.3,
    [
      [-51, 56],
      [51, 56],
      [51, -56],
      [-51, -56],
    ],
    5,
  ],
  [
    1.3,
    [
      [-46, -51],
      [0, -51],
      [46, -51],
      [0, -51.4],
    ],
    1,
  ],
  [
    0,
    [
      [-58, 3],
      [-50, 3.2],
      [-41, 7.4],
      [-58, 9],
    ],
    1,
  ],
  [
    0,
    [
      [-17, 1],
      [-9, -2.8],
      [10, -3.1],
      [27, -1.4],
      [47, 0.4],
      [27, -1],
      [10, -2.8],
    ],
    2,
  ],
  [
    2,
    [
      [154, -1],
      [200, 0],
      [256, 0],
      [200, 1],
    ],
    3,
  ],
  [
    3.3,
    [
      [268, 2],
      [281, 6],
      [300, 5],
      [314, 5],
      [300, 6],
    ],
    2,
  ],
  [
    -13.2,
    [
      [-286, -7],
      [-272, -6],
      [-271, 6],
      [-286, 7],
    ],
    1,
  ],
  [
    -6.9,
    [
      [-97.4, 5],
      [-97.4, 20],
      [-90.5, 27],
      [-90.5, 60],
      [-90.5, 75],
      [-90.6, 40],
      [-91, 25],
      [-97.4, 19],
    ],
    4,
  ],
  [
    -3.5,
    [
      [-79.5, 22],
      [-79.5, 62],
      [-79.5, 40],
    ],
    1,
  ],
  [
    0,
    [
      [-72, 24],
      [-72, 64],
      [-71.4, 40],
    ],
    2,
  ],
  [
    -3,
    [
      [-332, -14],
      [-372, -15.5],
      [-376, 0],
      [-372, 14],
      [-334, 14.6],
    ],
    2,
  ],
  [
    -2.6,
    [
      [238, 88],
      [239, 108],
      [239, 135],
      [238.6, 110],
    ],
    1,
  ],
  [
    2.2,
    [
      [109, 15.5],
      [149, 15.5],
      [149, 22],
      [142, 25.5],
      [149, 21],
      [148, 15.6],
    ],
    1,
  ],
  [
    -3,
    [
      [-100, -15.5],
      [-120, -15.4],
      [-142, -15.6],
      [-120, -16],
    ],
    1,
  ],
];
const GROUPS = [
  [-6.75, -102, -1, 3],
  [-6.75, -176, 12, 2],
  [-6.75, -214, -11.4, 2],
  [1.3, 6, 59.5, 2],
  [1.3, 59.6, -8, 3],
  [-13.2, -284, 3.6, 2],
  [3.2, 282, 10, 2],
  [2.2, 141, 24.4, 2],
  [-2.6, 236, 94.8, 2],
  [-3, -318, -15.8, 2],
  [-6.9, -101, 23.4, 3],
  [-6.9, -97.6, -25.4, 2],
  [-6.9, -91.2, 33.4, 2],
];
const WAIT = [
  [273.9, -22, 90],
  [273.7, -24.8, 70],
  [281.9, -22.4, 90],
  [290, -21.4, 90],
  [290.2, -17.6, 130],
  [262.4, -22.6, 100],
];

export class People {
  constructor(scene, player, rac) {
    const R = (this.R = rng(77)),
      L = (this.list = []);
    this.p = player;
    this.rac = rac;
    const pick = (a) => a[(R() * a.length) | 0];
    const mk = (u, v, y, o) => {
      const [x, z] = toXZ(u, v),
        q = { x, z },
        y0 = height(x, z, y + 0.3);
      collide(q, y0, 0.3);
      if (insideBuilding(q.x, q.z)) return null;
      const s = 0.93 + R() * 0.13,
        p = {
          x: q.x,
          z: q.z,
          y: height(q.x, q.z, y0 + 0.3),
          yaw: 0,
          v: 0,
          ph: R() * 6,
          s,
          w: 0.9 + R() * 0.2,
          head: 0,
          arm: 0,
          jump: 0,
          cool: R() * 6,
          t: R() * 9,
          hair: (R() * 4) | 0,
          pack: R() < 0.55,
          cup: false,
          c: {
            skin: pick(SKIN),
            hair: pick(HAIR),
            top: pick(TOP),
            leg: pick(LEG),
            shoe: pick(SHOE),
            pack: pick(PACK),
          },
          ...o,
        };
      p.home = [p.x, p.z];
      L.push(p);
      return p;
    };
    for (const [y, r, n] of ROUTES)
      for (let i = 0; i < n; i++) {
        const k = Math.floor((i / n) * r.length),
          p = mk(...r[k], y, {
            st: 'walk',
            r,
            k: (k + 1) % r.length,
            pace: 1.15 + R() * 0.5,
            dir: 1,
            cup: R() < 0.25,
            off: (R() - 0.5) * 1.3,
          });
        if (p) p.pack = R() < 0.75;
      }
    for (const [y, u, v, n] of GROUPS) {
      const rot = R() * 6;
      for (let i = 0; i < n; i++) {
        const a = rot + (i / n) * 6.283,
          g = 0.62 + n * 0.05,
          p = mk(u + Math.cos(a) * g, v + Math.sin(a) * g, y, { st: 'talk', cup: R() < 0.4 });
        if (p) {
          const [cx, cz] = toXZ(u, v);
          p.yaw = p.yaw0 = Math.atan2(cx - p.x, cz - p.z);
        }
      }
    }
    for (const [u, v, d] of WAIT) {
      const p = mk(u, v, 3.5, { st: 'wait' });
      if (p) p.yaw = p.yaw0 = Math.PI / 2 - ((d - 90 + 13.3) * Math.PI) / 180;
    }
    const used = [];
    for (const [bx, bz, a] of W.benches) {
      const x = bx / 10,
        z = bz / 10,
        [u, v] = toUV(x, z);
      if (
        a === undefined ||
        !(Math.abs(u) > 52 || Math.abs(v) > 52) ||
        Math.hypot(x, z) > 330 ||
        insideBuilding(x, z) ||
        used.length > 7 ||
        used.some((q) => Math.hypot(q[0] - x, q[1] - z) < 38)
      )
        continue;
      used.push([x, z]);
      const r = (a * Math.PI) / 180,
        n = R() < 0.45 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const s = n === 2 ? (i ? 0.42 : -0.42) : (R() - 0.5) * 0.8;
        L.push({
          x: x + Math.cos(r) * s,
          z: z - Math.sin(r) * s,
          y: height(x, z),
          yaw: r + Math.PI,
          yaw0: r + Math.PI,
          v: 0,
          ph: 0,
          s: 0.95 + R() * 0.1,
          w: 1,
          head: 0,
          arm: 0,
          jump: 0,
          cool: 3,
          t: R() * 9,
          hair: (R() * 4) | 0,
          pack: false,
          cup: R() < 0.5,
          st: 'sit',
          c: {
            skin: pick(SKIN),
            hair: pick(HAIR),
            top: pick(TOP),
            leg: pick(LEG),
            shoe: pick(SHOE),
            pack: pick(PACK),
          },
        });
      }
    }
    // body parts, each with its pivot at the joint
    const sph = (r, x, y, z, a = 1, b = 1, c = 1) => {
        const g = new THREE.SphereGeometry(r, 10, 8);
        g.scale(a, b, c);
        g.translate(x, y, z);
        return g;
      },
      cap = (r, l, y) => {
        const g = new THREE.CapsuleGeometry(r, l, 3, 8);
        g.translate(0, y, 0);
        return g;
      },
      box = (w, h, d, x, y, z) => {
        const g = new THREE.BoxGeometry(w, h, d);
        g.translate(x, y, z);
        return g;
      };
    const torso = cap(0.165, 0.27, 0.27);
    torso.scale(1.18, 1, 0.82);
    const N = L.length,
      m = new THREE.MeshLambertMaterial(),
      inst = (g, key, n = N) => {
        const o = new THREE.InstancedMesh(g, m, n);
        o.frustumCulled = false;
        o.castShadow = true;
        o.receiveShadow = true;
        o.key = key;
        scene.add(o);
        return o;
      };
    const hairs = [
      sph(0.122, 0, 0.125, -0.02, 0.98, 1.02, 1.02),
      (() => {
        const g = sph(0.13, 0, 0.08, -0.04, 1, 1.5, 0.95);
        return g;
      })(),
      (() => {
        const g = sph(0.122, 0, 0.125, -0.02, 0.98, 1.02, 1.02);
        return g;
      })(),
      sph(0.13, 0, 0.15, -0.005, 1, 0.85, 1),
    ];
    this.M = {
      hip: inst(cap(0.128, 0.08, 0), 'leg'),
      torso: inst(torso, 'top'),
      head: inst(sph(0.115, 0, 0.09, 0.005, 0.92, 1.14, 1), 'skin'),
      thigh: inst(cap(0.073, 0.34, -0.21), 'leg', N * 2),
      shin: inst(cap(0.062, 0.34, -0.2), 'leg', N * 2),
      shoe: inst(box(0.092, 0.075, 0.24, 0, -0.42, 0.05), 'shoe', N * 2),
      arm: inst(cap(0.055, 0.22, -0.14), 'top', N * 2),
      fore: inst(cap(0.047, 0.2, -0.12), 'top', N * 2),
      hand: inst(sph(0.045, 0, -0.27, 0), 'skin', N * 2),
      pack: inst(box(0.27, 0.38, 0.15, 0, 0.29, -0.2), 'pack'),
      cup: inst(new THREE.CylinderGeometry(0.04, 0.032, 0.12, 8), 'cup'),
      bun: inst(sph(0.055, 0, 0.2, -0.12), 'hair'),
      eyes: inst(mergeGeometries([sph(0.012, 0.04, 0.095, 0.108), sph(0.012, -0.04, 0.095, 0.108)]), 'eye'),
    };
    this.hair = hairs.map((g) => inst(g, 'hair'));
    const col = new THREE.Color(),
      set = (o, i, h) => o.setColorAt(i, col.copy(C(h)));
    L.forEach((p, i) => {
      for (const [n, o] of Object.entries(this.M)) {
        const h = o.key === 'cup' ? '#f2efe8' : o.key === 'eye' ? '#241a15' : p.c[o.key];
        o.count === N * 2 ? (set(o, i * 2, h), set(o, i * 2 + 1, h)) : set(o, i, h);
      }
      this.hair.forEach((o) => set(o, i, p.hair === 3 ? p.c.pack : p.c.hair));
    });
    const T = () => new THREE.Matrix4();
    this.t = {
      root: T(),
      body: T(),
      tor: T(),
      hd: T(),
      a: T(),
      b: T(),
      r: T(),
      z: new THREE.Matrix4().makeScale(0, 0, 0),
    };
    this.first = true;
    this.update(0, 0, player.pos);
  }
  think(p, dt, t) {
    const P = this.p,
      dx = P.pos.x - p.x,
      dz = P.pos.z - p.z,
      d = Math.hypot(dx, dz),
      near = d < 3.2 && Math.abs(P.y - p.y) < 1.2;
    p.cool -= dt;
    p.t += dt;
    p.jump = Math.max(0, p.jump - dt);
    // a raccoon running past is worth a fright
    if (p.cool <= 0 && p.st !== 'sit' && this.rac)
      for (const r of this.rac.list) {
        const rx = r.x - p.x,
          rz = r.z - p.z;
        if (Math.abs(rx) < 2.4 && Math.abs(rz) < 2.4 && r.v > 1 && Math.abs(r.y - p.y) < 1) {
          p.jump = 1.5;
          p.cool = 14;
          p.scare = Math.atan2(rx, rz);
          break;
        }
      }
    let look = 0;
    if (near) look = clamp(angDiff(p.yaw, Math.atan2(dx, dz)), -1.1, 1.1);
    else if (p.st === 'talk') look = Math.sin(t * 0.7 + p.ph) * 0.35;
    else if (p.st !== 'walk') look = Math.sin(t * 0.35 + p.ph * 2) * 0.6;
    p.head = damp(p.head, look, 5, dt);
    if (p.jump > 0) {
      p.v = damp(p.v, 0, 12, dt);
      p.yaw += angDiff(p.yaw, p.scare) * Math.min(1, dt * 10);
      const o = { x: p.x - Math.sin(p.scare) * dt * 0.9, z: p.z - Math.cos(p.scare) * dt * 0.9 };
      collide(o, p.y, 0.28);
      if (Math.abs(height(o.x, o.z, p.y) - p.y) < 0.4) {
        p.x = o.x;
        p.z = o.z;
      }
      return;
    }
    if (p.st !== 'walk') {
      if (p.yaw0 !== undefined) p.yaw += angDiff(p.yaw, p.yaw0) * Math.min(1, dt * 3);
      if (d < 0.55 && p.st !== 'sit' && Math.abs(P.y - p.y) < 1) {
        const o = { x: p.x - (dx / (d || 1)) * dt * 1.6, z: p.z - (dz / (d || 1)) * dt * 1.6 };
        collide(o, p.y, 0.28);
        p.x = o.x;
        p.z = o.z;
      } else if (p.home && d > 2) {
        p.x = damp(p.x, p.home[0], 1.5, dt);
        p.z = damp(p.z, p.home[1], 1.5, dt);
      }
      return;
    }
    const w = p.r[p.k],
      n = p.r[(p.k + 1) % p.r.length],
      l = Math.hypot(n[0] - w[0], n[1] - w[1]) || 1,
      [tx, tz] = toXZ(w[0] - ((n[1] - w[1]) / l) * p.off, w[1] + ((n[0] - w[0]) / l) * p.off),
      ex = tx - p.x,
      ez = tz - p.z;
    if (Math.hypot(ex, ez) < 1.1) {
      p.k = (p.k + 1) % p.r.length;
      p.stuck = 0;
      return;
    }
    let want = Math.atan2(ex, ez) + (p.dodge > 0 ? p.side : 0),
      sp = p.pace;
    p.dodge = (p.dodge || 0) - dt;
    if (d < 1.5 && Math.abs(angDiff(p.yaw, Math.atan2(dx, dz))) < 0.8) {
      want += angDiff(p.yaw, Math.atan2(dx, dz)) > 0 ? -0.9 : 0.9;
      if (d < 0.75) sp = 0;
    }
    p.yaw += clamp(angDiff(p.yaw, want), -3.2 * dt, 3.2 * dt);
    p.v = damp(p.v, sp, 5, dt);
    const o = { x: p.x + Math.sin(p.yaw) * p.v * dt, z: p.z + Math.cos(p.yaw) * p.v * dt };
    collide(o, p.y, 0.28);
    const h = height(o.x, o.z, p.y),
      ok = Math.abs(h - p.y) < 0.5,
      mv = ok ? Math.hypot(o.x - p.x, o.z - p.z) : 0;
    if (ok) {
      p.x = o.x;
      p.z = o.z;
    }
    p.ph += (mv / (0.74 * p.s)) * Math.PI;
    if (mv < p.v * dt * 0.35 && sp > 0) {
      p.stuck = (p.stuck || 0) + dt;
      if (p.stuck > 0.35 && !(p.dodge > 0)) {
        p.dodge = 0.9;
        p.side = (p.side || 1.3) * -1;
      }
      if (p.stuck > 6) {
        p.k = (p.k + 1) % p.r.length;
        p.stuck = 0;
      }
    } else p.stuck = Math.max(0, (p.stuck || 0) - dt * 0.3);
  }
  update(dt, t, eye) {
    this.sv = this.sv || new THREE.Vector3();
    const { root, body, tor, hd, a, b, r, z } = this.t,
      M = this.M,
      S = (o, i, m) => o.setMatrixAt(i, m),
      rx = (m, p, x, y, zz, ang, rz = 0) => {
        m.makeRotationX(ang);
        if (rz) m.premultiply(r.makeRotationZ(rz));
        m.setPosition(x, y, zz);
        return m.premultiply(p);
      };
    this.list.forEach((p, i) => {
      const d = Math.hypot(p.x - eye.x, p.z - eye.z);
      if (d < 190 || this.first) this.think(p, dt, t);
      p.y = this.first ? p.y : damp(p.y, height(p.x, p.z, p.y), 14, dt);
      if (d > 230) {
        if (p.off230) return;
        p.off230 = true;
        for (const o of Object.values(M))
          if (o.count === this.list.length * 2) {
            S(o, i * 2, z);
            S(o, i * 2 + 1, z);
          } else S(o, i, z);
        this.hair.forEach((o) => S(o, i, z));
        return;
      }
      p.off230 = false;
      const sit = p.st === 'sit',
        k = p.st === 'walk' ? clamp(p.v / 1.1, 0, 1) : 0,
        s = Math.sin(p.ph),
        J = p.jump > 0 ? Math.min(1, p.jump * 2, (1.5 - p.jump) * 9) : 0,
        hop = J ? Math.abs(Math.sin(p.jump * 9)) * 0.12 * J : 0,
        idle = Math.sin(t * 1.5 + i) * 0.006,
        talk = p.st === 'talk' ? Math.max(0, Math.sin(t * 0.6 + i * 2.1)) : 0;
      root.makeRotationY(p.yaw);
      root.scale(this.sv.set(p.s * p.w, p.s, p.s * p.w));
      root.setPosition(p.x, p.y + hop, p.z);
      body
        .makeTranslation(
          0,
          sit ? 0.56 : 0.9 - 0.02 * k + Math.abs(Math.cos(p.ph)) * 0.022 * k + idle,
          sit ? 0.02 : 0,
        )
        .premultiply(root);
      S(M.hip, i, body);
      rx(tor, body, 0, 0.06, 0, sit ? -0.08 : 0.03 - J * 0.12);
      tor.multiply(r.makeRotationY(s * 0.07 * k));
      S(M.torso, i, tor);
      S(M.pack, i, p.pack && !sit ? tor : z);
      hd.makeRotationY(p.head);
      hd.multiply(r.makeRotationX(sit ? 0.15 : 0));
      hd.setPosition(0, 0.57, 0);
      hd.premultiply(tor);
      hd.scale(this.v3 || (this.v3 = new THREE.Vector3(1.14, 1.14, 1.14)));
      S(M.head, i, hd);
      S(M.eyes, i, hd);
      this.hair.forEach((o, n) => S(o, i, n === p.hair ? hd : z));
      S(M.bun, i, p.hair === 2 ? hd : z);
      for (const q of [0, 1]) {
        const sg = q ? -1 : 1,
          A = -sg * s * 0.42 * k;
        rx(a, body, sg * 0.082, -0.02, 0, sit ? -1.5 : A);
        S(M.thigh, i * 2 + q, a);
        const kn = sit
          ? 1.45
          : (0.1 + Math.max(0, Math.sin(p.ph + Math.PI * (0.62 + (q ? 0 : 1)))) * 0.8) * k;
        rx(b, a, 0, -0.42, 0, kn);
        S(M.shin, i * 2 + q, b);
        S(M.shoe, i * 2 + q, b);
        const hold = p.cup && q === 1,
          up = J ? -2.7 * J : 0,
          sw = sg * s * 0.36 * k;
        rx(
          a,
          tor,
          sg * 0.215,
          0.42,
          0,
          up || (hold ? -0.5 : sit ? -0.55 : sw - talk * (q ? 0.25 : 0.7)),
          sg * (0.08 + J * 0.35),
        );
        S(M.arm, i * 2 + q, a);
        rx(
          b,
          a,
          0,
          -0.28,
          0,
          J
            ? -0.3
            : hold
              ? -1.45
              : sit
                ? -0.75
                : -0.2 - talk * (0.6 + Math.sin(t * 5 + i) * 0.35) * (q ? 0.4 : 1),
        );
        S(M.fore, i * 2 + q, b);
        S(M.hand, i * 2 + q, b);
        if (q === 1) {
          if (hold && !J) {
            r.makeRotationX(Math.PI / 2);
            r.setPosition(0, -0.29, 0.04);
            r.premultiply(b);
            S(M.cup, i, r);
          } else S(M.cup, i, z);
        }
      }
    });
    for (const o of [...Object.values(M), ...this.hair]) o.instanceMatrix.needsUpdate = true;
    this.first = false;
  }
}
