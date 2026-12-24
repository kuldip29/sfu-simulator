// A bronze runner on the real statue's pad in the AQ gardens, in tribute to Terry Fox. An original low-poly figure, not a copy of Stephen Harman's 2001 bronze:
// only its place, size (2.9 m) and light brown finish follow the real one. He runs on an artificial right leg.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toXZ, height, addBox } from './util.js';

export function buildFox(scene) {
  const parts = { skin: [], cloth: [], metal: [] },
    V = (x, y, z) => new THREE.Vector3(x, y, z),
    up = V(0, 1, 0);
  const put = (k, g) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    parts[k].push(g);
  };
  const ball = (k, x, y, z, rx, ry = rx, rz = rx, rot = [0, 0, 0], d = 14) => {
    const g = new THREE.SphereGeometry(1, d, Math.round(d * 0.7));
    g.scale(rx, ry, rz);
    g.rotateX(rot[0]);
    g.rotateY(rot[1]);
    g.rotateZ(rot[2]);
    g.translate(x, y, z);
    put(k, g);
  };
  // a limb: rings of changing radius along a line, so calves and forearms swell and taper
  const limb = (k, a, b, r, flat = 1, seg = 12) => {
    const d = b.clone().sub(a),
      l = d.length(),
      g = new THREE.CylinderGeometry(1, 1, l, seg, r.length - 1, false),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = 0.5 - p.getY(i) / l,
        f = t * (r.length - 1),
        n = Math.min(r.length - 2, f | 0),
        q = r[n] + (r[n + 1] - r[n]) * (f - n);
      p.setX(i, p.getX(i) * q);
      p.setZ(i, p.getZ(i) * q * flat);
    }
    g.translate(0, 0, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up.clone().negate(), d.normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    g.computeVertexNormals();
    put(k, g);
  };
  const ring = (k, c, r, w, n, sz = 1) => {
    const g = new THREE.TorusGeometry(r, w, 6, 18);
    g.scale(1, sz, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().normalize()));
    g.translate(c.x, c.y, c.z);
    put(k, g);
  };
  const box = (k, x, y, z, a, b, c, rot = [0, 0, 0]) => {
    const g = new THREE.BoxGeometry(a, b, c);
    g.rotateX(rot[0]);
    g.rotateY(rot[1]);
    g.rotateZ(rot[2]);
    g.translate(x, y, z);
    put(k, g);
  };

  // ---- torso in a loose T-shirt, leaning into the run ----
  {
    const g = new THREE.CylinderGeometry(1, 1, 0.58, 36, 18, true),
      p = g.attributes.position,
      prof = [
        [0, 0.184, 0.13],
        [0.18, 0.17, 0.12],
        [0.42, 0.172, 0.122],
        [0.66, 0.192, 0.128],
        [0.84, 0.188, 0.116],
        [0.94, 0.13, 0.088],
        [1, 0.07, 0.066],
      ];
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / 0.58 + 0.5,
        n = Math.min(
          prof.length - 2,
          prof.findIndex((q, j) => j < prof.length - 1 && t <= prof[j + 1][0] + 1e-6),
        ),
        [t0, a0, c0] = prof[n],
        [t1, a1, c1] = prof[n + 1],
        f = (t - t0) / (t1 - t0),
        A = Math.atan2(p.getZ(i), p.getX(i)),
        fold = 1 + 0.05 * Math.sin(A * 6 + t * 11) * (1 - t) + 0.028 * Math.sin(A * 3 - t * 15);
      p.setXYZ(
        i,
        Math.cos(A) * (a0 + (a1 - a0) * f) * fold,
        0.91 + t * 0.58,
        Math.sin(A) * (c0 + (c1 - c0) * f) * fold + t * 0.07,
      );
    }
    g.computeVertexNormals();
    put('cloth', g);
  }
  ring('cloth', V(0, 1.488, 0.07), 0.068, 0.011, V(0, 1, 0.12));
  ball('cloth', 0, 0.95, 0, 0.165, 0.05, 0.116);
  ring('cloth', V(0, 0.918, 0), 0.178, 0.009, V(0, 1, 0), 0.72);
  ball('cloth', 0, 1.36, 0.06, 0.172, 0.075, 0.108, [0.12, 0, 0]);
  // ---- neck and head: curly hair, brow, nose, jaw and ears, deliberately no likeness ----
  limb('skin', V(0, 1.47, 0.062), V(0, 1.58, 0.085), [0.062, 0.052, 0.054]);
  ball('skin', 0, 1.672, 0.098, 0.077, 0.1, 0.092, [0.08, 0, 0], 20);
  ball('skin', 0, 1.615, 0.125, 0.054, 0.045, 0.056);
  ball('skin', 0, 1.583, 0.148, 0.026, 0.018, 0.02);
  ball('skin', 0, 1.7, 0.172, 0.056, 0.012, 0.016);
  box('skin', 0, 1.667, 0.192, 0.02, 0.046, 0.026, [-0.22, 0, 0]);
  ball('skin', 0, 1.648, 0.2, 0.016, 0.011, 0.012);
  ball('skin', 0, 1.62, 0.178, 0.024, 0.006, 0.012);
  for (const s of [-1, 1]) {
    ball('skin', s * 0.078, 1.665, 0.09, 0.012, 0.026, 0.018);
    ball('skin', s * 0.03, 1.683, 0.178, 0.013, 0.007, 0.008);
    ball('skin', s * 0.046, 1.645, 0.155, 0.026, 0.022, 0.02);
  }
  {
    let h = 7;
    const R = () => (h = (h * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) {
      const a = R() * 6.283,
        e = Math.acos(1 - R() * 1.32),
        x = Math.sin(e) * Math.cos(a),
        z = Math.sin(e) * Math.sin(a),
        y = Math.cos(e);
      if (z > 0.42 && y < 0.62) continue;
      const g = new THREE.IcosahedronGeometry(0.02 + R() * 0.011, 1);
      g.translate(x * 0.088, 1.69 + y * 0.1, 0.084 + z * 0.1);
      g.computeVertexNormals();
      put('skin', g);
    }
  }
  // ---- arms, elbows bent ----
  const arm = (s, e, w, curl) => {
    const sh = V(0.178 * s, 1.415, 0.055);
    ball('cloth', sh.x, sh.y - 0.005, sh.z, 0.072, 0.066, 0.07);
    limb('cloth', sh, sh.clone().lerp(e, 0.55), [0.07, 0.073, 0.076, 0.072]);
    ring('cloth', sh.clone().lerp(e, 0.55), 0.066, 0.008, e.clone().sub(sh));
    limb('skin', sh.clone().lerp(e, 0.4), e, [0.05, 0.052, 0.045, 0.038]);
    ball('skin', e.x, e.y, e.z, 0.04);
    limb('skin', e, w, [0.039, 0.046, 0.041, 0.031, 0.026]);
    const d = w.clone().sub(e).normalize(),
      h = w.clone().addScaledVector(d, 0.045);
    ball('skin', h.x, h.y, h.z, 0.034, 0.04, 0.046);
    for (let i = 0; i < 4; i++) {
      const q = h
        .clone()
        .add(V((i - 1.5) * 0.006, 0.026 - i * 0.018, 0))
        .addScaledVector(d, 0.034);
      ball('skin', q.x - s * 0.004, q.y, q.z, 0.012, 0.011, 0.02 + curl);
      ball('skin', q.x - s * 0.024, q.y, q.z - 0.006, 0.015, 0.0105, 0.012);
    }
    ball('skin', h.x - s * 0.012, h.y + 0.034, h.z + 0.012, 0.012, 0.012, 0.026);
  };
  arm(1, V(0.268, 1.165, 0.075), V(0.17, 1.225, 0.292), 0.002);
  arm(-1, V(-0.285, 1.185, -0.14), V(-0.262, 1.0, 0.06), 0.002);
  // ---- shorts ----
  const hipL = V(0.088, 0.94, 0),
    hipR = V(-0.088, 0.94, 0),
    kL = V(0.102, 0.545, 0.085),
    kR = V(-0.1, 0.53, 0.105),
    half = (a, b, t) => a.clone().lerp(b, t);
  for (const [h, k] of [
    [hipL, kL],
    [hipR, kR],
  ]) {
    limb('cloth', V(h.x, 0.975, 0), half(h, k, 0.52), [0.1, 0.112, 0.115, 0.118, 0.122], 1.06, 16);
    ring('cloth', half(h, k, 0.52), 0.116, 0.009, k.clone().sub(h));
  }
  ring('cloth', V(0, 0.985, 0), 0.15, 0.014, V(0, 1, 0), 0.78);
  // ---- left leg kicked back ----
  const aL = V(0.1, 0.47, -0.335);
  limb('skin', half(hipL, kL, 0.42), kL, [0.084, 0.082, 0.072, 0.058]);
  ball('skin', kL.x, kL.y, kL.z + 0.008, 0.056, 0.06, 0.058);
  limb('skin', kL, aL, [0.054, 0.064, 0.062, 0.048, 0.036, 0.034]);
  ball('skin', 0.102, 0.5, -0.1, 0.046, 0.05, 0.085, [0.2, 0, 0]);
  const sock = (a, b) => {
    limb('cloth', a, b, [0.042, 0.043, 0.042]);
    ring('cloth', a, 0.04, 0.007, b.clone().sub(a));
  };
  sock(half(kL, aL, 0.74), aL);
  // a running shoe: sole, upper, toe cap, tongue, laces and stripes, built flat and then turned
  const shoe = (at, rx) => {
    const g0 = { cloth: [], metal: [] },
      add = (k, g) => g0[k].push(g.index ? g.toNonIndexed() : g),
      B = (k, x, y, z, a, b, c, r = 0) => {
        const g = new THREE.BoxGeometry(a, b, c);
        g.rotateX(r);
        g.translate(x, y, z);
        add(k, g);
      },
      S = (k, x, y, z, a, b, c) => {
        const g = new THREE.SphereGeometry(1, 14, 9);
        g.scale(a, b, c);
        g.translate(x, y, z);
        add(k, g);
      };
    B('metal', 0, -0.082, 0.062, 0.084, 0.022, 0.225);
    S('metal', 0, -0.082, 0.172, 0.043, 0.012, 0.05);
    S('metal', 0, -0.082, -0.045, 0.041, 0.012, 0.035);
    S('cloth', 0, -0.044, 0.0, 0.042, 0.05, 0.064);
    S('cloth', 0, -0.05, 0.085, 0.043, 0.036, 0.09);
    S('cloth', 0, -0.058, 0.155, 0.041, 0.024, 0.05);
    B('cloth', 0, 0.006, 0.03, 0.04, 0.045, 0.012, -0.5);
    for (let i = 0; i < 4; i++)
      B('metal', 0, -0.006 - i * 0.009, 0.052 + i * 0.022, 0.052, 0.005, 0.006, 0.3);
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) B('metal', s * 0.042, -0.045, 0.04 + i * 0.022, 0.004, 0.04, 0.008, 0.5);
    for (const k in g0)
      for (const g of g0[k]) {
        g.rotateX(rx);
        g.translate(at.x, at.y, at.z);
        g.deleteAttribute('uv');
        parts[k].push(g);
      }
  };
  shoe(aL, 1.28);
  // ---- artificial right leg, planted: socket with rim and straps, hinged knee, steel shank, ankle ----
  const aR = V(-0.1, 0.118, 0.165),
    sk = kR.clone().sub(hipR).normalize();
  limb('cloth', half(hipR, kR, 0.42), half(hipR, kR, 0.92), [0.088, 0.086, 0.078, 0.062]);
  ring('metal', half(hipR, kR, 0.58), 0.088, 0.009, sk);
  ring('metal', half(hipR, kR, 0.8), 0.076, 0.007, sk);
  for (const s of [-1, 1]) {
    box('metal', kR.x + s * 0.056, kR.y + 0.035, kR.z - 0.008, 0.012, 0.16, 0.026, [-0.2, 0, 0]);
    const g = new THREE.CylinderGeometry(0.026, 0.026, 0.02, 14);
    g.rotateZ(Math.PI / 2);
    g.translate(kR.x + s * 0.062, kR.y - 0.015, kR.z);
    put('metal', g);
  }
  {
    const g = new THREE.CylinderGeometry(0.034, 0.034, 0.1, 14);
    g.rotateZ(Math.PI / 2);
    g.translate(kR.x, kR.y - 0.015, kR.z);
    put('metal', g);
  }
  limb('metal', V(kR.x, kR.y - 0.03, kR.z), half(kR, aR, 0.2), [0.044, 0.036, 0.03]);
  limb('metal', half(kR, aR, 0.16), half(kR, aR, 0.94), [0.021, 0.021]);
  for (const t of [0.22, 0.55, 0.86]) ring('metal', half(kR, aR, t), 0.025, 0.008, aR.clone().sub(kR));
  limb('metal', V(kR.x, kR.y - 0.05, kR.z - 0.035), half(kR, aR, 0.5).add(V(0, 0, -0.026)), [0.008, 0.008]);
  limb('metal', half(kR, aR, 0.86), aR, [0.027, 0.034, 0.036]);
  shoe(aR, 0);

  // ---- bronze, with darker cloth and brighter worn metal ----
  const M = { skin: '#7d6349', cloth: '#614b37', metal: '#988062' },
    root = new THREE.Group(),
    fig = new THREE.Group(),
    U = 39.3,
    VV = -6.15,
    [x, z] = toXZ(U, VV),
    y =
      Math.max(
        ...[
          [-1.4, -1.3],
          [1.4, -1.3],
          [1.4, 1.3],
          [-1.4, 1.3],
        ].map(([a, c]) => height(...toXZ(U + a, VV + c))),
      ) + 0.04;
  for (const k in parts) {
    for (const g of parts[k]) if (!g.attributes.normal) g.computeVertexNormals();
    const m = new THREE.Mesh(
      mergeGeometries(parts[k]),
      new THREE.MeshPhongMaterial({ color: M[k], specular: '#4a4136', shininess: k === 'cloth' ? 16 : 34 }),
    );
    m.castShadow = m.receiveShadow = true;
    fig.add(m);
  }
  const stone = (c, a, b, d, px, py, pz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), new THREE.MeshLambertMaterial({ color: c }));
    m.position.set(px, py, pz);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    return m;
  };
  stone('#c4beb1', 2.85, 0.7, 2.6, 0, -0.35, 0);
  stone('#8e887d', 1.5, 0.3, 1.5, 0, 0.15, 0);
  stone('#7a746a', 1.62, 0.06, 1.62, 0, 0.03, 0);
  stone('#8a6a45', 0.62, 0.2, 0.03, 0, 0.165, 0.76);
  fig.scale.setScalar(1.48);
  fig.position.set(0, 0.28, -0.1);
  const turn = new THREE.Group();
  turn.add(fig);
  turn.rotation.y = -0.55;
  root.add(turn);
  root.position.set(x, y, z);
  root.rotation.y = (-13.3 * Math.PI) / 180;
  scene.add(root);
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  addBox(U - 0.85, U + 0.85, VV - 0.85, VV + 0.85, y - 1, y + 2.9);
}
