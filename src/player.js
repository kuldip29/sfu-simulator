import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { height, hollow, stepTo, solidAt, clamp, damp, angDiff, X0, X1, Z0, Z1 } from './util.js';
import { C } from './mat.js';
import { fly, makeChute } from './skydive.js';
import { airStep, airPose } from './web.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const cap = (r, l, m, y = 0) => {
  const g = new THREE.CapsuleGeometry(r, l, 3, 8);
  g.translate(0, y, 0);
  const o = new THREE.Mesh(g, m);
  o.castShadow = true;
  return o;
};
const bx = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
};
const sp = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.castShadow = true;
  return o;
};

export function makeBike(color = '#2b6ea6') {
  const g = new THREE.Group(),
    fr = lam(color),
    bk = lam('#1f2224'),
    al = lam('#b9bec1'),
    tube = (a, b, r, m) => {
      const A = new THREE.Vector3(...a),
        B = new THREE.Vector3(...b),
        l = A.distanceTo(B),
        o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 7), m);
      o.position.copy(A).add(B).multiplyScalar(0.5);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
      o.castShadow = true;
      return o;
    };
  const wheel = (z) => {
    const w = new THREE.Group();
    w.position.set(0, 0.34, z);
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 6, 24), bk);
    t.rotation.y = Math.PI / 2;
    t.castShadow = true;
    const s = [];
    for (let i = 0; i < 5; i++) {
      const c = new THREE.BoxGeometry(0.008, 0.62, 0.008);
      c.rotateX((i * Math.PI) / 5);
      s.push(c);
    }
    w.add(t, new THREE.Mesh(mergeGeometries(s), al));
    return w;
  };
  g.rear = wheel(-0.52);
  const front = new THREE.Group();
  front.position.set(0, 0, 0.4);
  g.front = wheel(0.14);
  front.add(
    g.front,
    tube([0, 0.34, 0.14], [0, 0.95, -0.02], 0.02, fr),
    tube([-0.27, 1.0, -0.08], [0.27, 1.0, -0.08], 0.015, bk),
    tube([0, 0.9, -0.01], [0, 1.0, -0.05], 0.018, bk),
  );
  g.steer = front;
  g.add(
    g.rear,
    front,
    tube([0, 0.32, -0.06], [0, 0.82, -0.2], 0.022, fr),
    tube([0, 0.32, -0.06], [0, 0.82, 0.37], 0.026, fr),
    tube([0, 0.78, -0.19], [0, 0.84, 0.36], 0.022, fr),
    tube([0, 0.34, -0.52], [0, 0.32, -0.06], 0.015, fr),
    tube([0, 0.34, -0.52], [0, 0.78, -0.19], 0.014, fr),
    bx(0.14, 0.05, 0.26, bk, 0, 0.86, -0.22),
  );
  g.crank = new THREE.Group();
  g.crank.position.set(0, 0.32, -0.06);
  g.crank.add(
    bx(0.02, 0.34, 0.03, al),
    bx(0.1, 0.02, 0.06, bk, 0.09, 0.17, 0),
    bx(0.1, 0.02, 0.06, bk, -0.09, -0.17, 0),
  );
  g.add(g.crank);
  return g;
}

export class Player {
  constructor(scene, cam) {
    this.cam = cam;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.y = 0;
    this.vy = 0;
    this.yaw = 0;
    this.pitch = 0.16;
    this.face = 0;
    this.speed = 0;
    this.phase = 0;
    this.ground = true;
    this.dist = 4.6;
    this.lean = 0;
    this.sens = 1;
    this.riding = false;
    this.walked = 0;
    this.fov = 55;
    this.top = lam('#a6192e');
    const jeans = lam('#48566b'),
      skin = lam('#b98560'),
      hair = lam('#241a15'),
      eye = lam('#1b1512'),
      shoe = lam('#e8e6e0'),
      pack = lam('#2c3336');
    const g = (this.g = new THREE.Group());
    scene.add(g);
    const body = (this.body = new THREE.Group());
    body.position.y = 0.9;
    g.add(body);
    body.add(cap(0.13, 0.08, jeans, 0));
    const torso = (this.torso = new THREE.Group());
    torso.position.y = 0.06;
    body.add(torso);
    const t = cap(0.17, 0.25, this.top, 0.25);
    t.scale.set(1.2, 1, 0.84);
    const hood = sp(0.12, this.top, 0, 0.5, -0.07, 1.15, 0.6, 0.9);
    torso.add(
      t,
      hood,
      bx(0.27, 0.38, 0.15, pack, 0, 0.29, -0.2),
      bx(0.2, 0.14, 0.05, lam('#3a4347'), 0, 0.2, -0.29),
      bx(0.035, 0.32, 0.26, pack, 0.11, 0.34, -0.02),
      bx(0.035, 0.32, 0.26, pack, -0.11, 0.34, -0.02),
    );
    const head = (this.head = new THREE.Group());
    head.position.set(0, 0.56, 0);
    head.scale.setScalar(1.16);
    head.add(
      sp(0.115, skin, 0, 0.09, 0.005, 0.92, 1.12, 1),
      sp(0.122, hair, 0, 0.125, -0.018, 0.98, 1.02, 1.02),
      (this.fringe = bx(0.14, 0.05, 0.06, hair, 0, 0.19, 0.075)),
      sp(0.011, eye, 0.04, 0.09, 0.112),
      sp(0.011, eye, -0.04, 0.09, 0.112),
      sp(0.018, skin, 0, 0.065, 0.118),
    );
    torso.add(head);
    const cg = new THREE.Group();
    const ck = lam('#1c1d20');
    cg.add(
      bx(0.3, 0.015, 0.3, ck, 0, 0.26, 0),
      bx(0.17, 0.07, 0.17, ck, 0, 0.22, 0),
      bx(0.01, 0.1, 0.01, lam('#d8b24a'), 0.14, 0.21, 0.1),
    );
    head.add(cg);
    this.mats = { top: this.top, leg: jeans, hair, skin };
    const lh = (this.long = new THREE.Group());
    lh.add(sp(0.112, hair, 0, 0.02, -0.075, 1.06, 1.55, 0.62));
    for (const s of [-1, 1])
      lh.add(
        sp(0.05, hair, s * 0.098, 0.025, 0.012, 0.62, 2.5, 0.95),
        bx(0.02, 0.006, 0.004, eye, s * 0.042, 0.108, 0.117),
      );
    lh.add(sp(0.016, lam('#b4545a'), 0, 0.028, 0.112, 1.3, 0.45, 0.5));
    head.add(lh);
    this.shape = { t, hips: body.children[0] };
    const dome = (m, sy = 0.86) => sp(0.137, m, 0, 0.146, -0.014, 1, sy, 1.06),
      grey = lam('#8b8a86'),
      black = lam('#26282a'),
      be = new THREE.Group(),
      ca = new THREE.Group(),
      ra = new THREE.Group(),
      band = (m, r, w) => {
        const o = new THREE.Mesh(new THREE.TorusGeometry(r, w, 6, 20).rotateX(Math.PI / 2), m);
        o.position.set(0, 0.14, -0.016);
        o.scale.z = 1.06;
        return o;
      };
    be.add(dome(this.top, 0.98), band(this.top, 0.124, 0.02), sp(0.036, lam('#f0ece2'), 0, 0.285, -0.02));
    ca.add(
      dome(black, 0.84),
      bx(0.17, 0.014, 0.13, black, 0, 0.165, 0.15),
      bx(0.05, 0.035, 0.012, lam('#a6192e'), 0, 0.2, 0.105),
    );
    ra.add(dome(grey, 0.9), band(black, 0.125, 0.018));
    for (const s of [-1, 1])
      ra.add(
        sp(0.042, black, s * 0.085, 0.255, -0.01, 1, 1, 0.5),
        sp(0.026, lam('#d9d5cb'), s * 0.085, 0.252, 0.008, 1, 1, 0.4),
      );
    for (let i = 0; i < 5; i++)
      ra.add(sp(0.04 - i * 0.003, i % 2 ? black : grey, 0, 0.1 - i * 0.05, -0.15 - i * 0.012, 1, 0.85, 0.9));
    head.add(be, ca, ra);
    this.hats = { None: null, Beanie: be, Cap: ca, 'Raccoon hat': ra, 'Grad cap': cg };
    this.setHat('None');
    const limb = (x, y, r, l1, l2, m1, m2, end) => {
      const a = new THREE.Group();
      a.position.set(x, y, 0);
      a.add(cap(r, l1 - r, m1, -l1 / 2));
      const k = new THREE.Group();
      k.position.y = -l1;
      k.add(cap(r * 0.86, l2 - r, m2, -l2 / 2), end);
      a.add(k);
      a.k = k;
      return a;
    };
    const shoeM = () => {
        const s = bx(0.095, 0.075, 0.24, shoe, 0, -0.43, 0.05);
        return s;
      },
      hand = () => sp(0.045, skin, 0, -0.27, 0);
    this.lL = limb(0.085, -0.02, 0.075, 0.42, 0.42, jeans, jeans, shoeM());
    this.lR = limb(-0.085, -0.02, 0.075, 0.42, 0.42, jeans, jeans, shoeM());
    body.add(this.lL, this.lR);
    this.aL = limb(0.215, 0.41, 0.06, 0.28, 0.25, this.top, this.top, hand());
    this.aR = limb(-0.215, 0.41, 0.06, 0.28, 0.25, this.top, this.top, hand());
    torso.add(this.aL, this.aR);
    this.setBody('guy');
    this.chute = makeChute();
    g.add(this.chute);
    this.sky = null;
    const bl = (this.blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        vertexShader:
          'varying vec2 u; void main(){ u=position.xz/.42; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying vec2 u; void main(){ gl_FragColor=vec4(.05,.06,.08,.42*smoothstep(1.,.15,length(u))); }',
      }),
    ));
    scene.add(bl);
    this.bike = makeBike();
    scene.add(this.bike);
    this.bike.state = 'parked';
    this.bike.pos = new THREE.Vector3();
    this.bike.yaw = 0;
    this.away = 0;
  }
  setBody(n) {
    const f = (this.kind = n === 'girl' ? 'girl' : 'guy'),
      g = f === 'girl',
      s = this.shape;
    this.long.visible = g;
    s.t.scale.set(g ? 1.02 : 1.2, 1, g ? 0.78 : 0.84);
    s.hips.scale.set(g ? 1.07 : 1, g ? 0.9 : 1, g ? 0.96 : 1);
    this.aL.position.x = g ? 0.188 : 0.215;
    this.aR.position.x = -this.aL.position.x;
    for (const a of [this.aL, this.aR]) a.scale.set(g ? 0.86 : 1, 1, g ? 0.86 : 1);
    this.torso.scale.y = g ? 0.97 : 1;
  }
  setHat(n) {
    this.fringe.visible = !this.hats[n] || n === 'Grad cap';
    for (const k in this.hats) if (this.hats[k]) this.hats[k].visible = k === n;
  }
  place(x, z, yaw = 0, y) {
    this.sky = this.air = this.swing = null;
    this.webs?.clear();
    this.pos.set(x, height(x, z, y), z);
    this.y = this.pos.y;
    this.vy = 0;
    this.ground = true;
    this.pit = this.free = this.lip = this.safe = null;
    this.jam = 0;
    this.off = this.y;
    this.speed = 0;
    this.face = this.yaw = yaw;
    this.g.position.copy(this.pos);
  }
  parkBike(x, z, yaw, y) {
    const b = this.bike;
    b.state = 'parked';
    b.pos.set(x, height(x, z, y), z);
    b.yaw = yaw;
    b.position.copy(b.pos);
    b.rotation.set(0, yaw, 0.16);
  }
  toggleBike() {
    if (this.riding) {
      this.riding = false;
      const s = this.face + Math.PI / 2;
      this.parkBike(this.pos.x - Math.sin(s) * 0.1, this.pos.z - Math.cos(s) * 0.1, this.face, this.y);
      const o = { x: this.pos.x, z: this.pos.z };
      for (let k = 0; k < 4; k++) stepTo(o, Math.sin(s) * 0.175, Math.cos(s) * 0.175, this.y, this.y, 0.32);
      this.pos.x = o.x;
      this.pos.z = o.z;
      this.speed = Math.min(this.speed, 2);
      return 'off';
    }
    if (this.bike.state === 'stolen') return 'stolen';
    const d = this.bike.pos.distanceTo(this.pos);
    if (d > 4) {
      const s = this.yaw;
      const o = { x: this.pos.x, z: this.pos.z };
      for (let k = 0; k < 8; k++)
        stepTo(o, Math.sin(s + 1.2) * 0.19, Math.cos(s + 1.2) * 0.19, this.y, this.y, 0.5);
      this.parkBike(o.x, o.z, s, this.y);
      this.away = 0;
      return 'called';
    }
    this.riding = true;
    this.bike.state = 'ridden';
    const w = { x: this.pos.x, z: this.pos.z };
    for (let k = 0; k < 20; k++) {
      const dx = this.bike.pos.x - w.x,
        dz = this.bike.pos.z - w.z,
        l = Math.hypot(dx, dz);
      if (l < 0.12) break;
      stepTo(w, (dx / l) * Math.min(l, 0.25), (dz / l) * Math.min(l, 0.25), this.y, this.y, 0.4);
    }
    if (
      Math.abs(this.bike.pos.y - this.y) < 1 &&
      Math.hypot(w.x - this.bike.pos.x, w.z - this.bike.pos.z) < 0.5
    )
      this.pos.copy(this.bike.pos);
    this.face = this.bike.yaw;
    this.away = 0;
    return 'on';
  }
  update(dt, inp, t) {
    if (this.sky) {
      fly(this, this.tops, dt, inp, this.skyEv);
      if (this.sky) {
        this.blob.position.set(this.pos.x, this.y - this.sky.alt + 0.04, this.pos.z);
        this.animate(dt, 0, t);
        return;
      }
      inp = { x: 0, z: 0 };
    }
    if (this.air) {
      const real = airStep(this, dt, inp);
      this.blob.position.set(this.pos.x, height(this.pos.x, this.pos.z, this.y) + 0.03, this.pos.z);
      this.animate(dt, real, t);
      return;
    }
    if (hollow(this.pos.x, this.pos.z, this.y)) {
      if (this.safe) {
        const [x, z, y] = this.safe;
        this.pos.set(x, y, z);
        this.y = y;
        this.vy = 0;
        this.speed = 0;
        this.ground = true;
        this.rescued = true;
      }
    } else if (this.ground) (this.safe ??= [0, 0, 0]).splice(0, 3, this.pos.x, this.pos.z, this.y); // inside a building by any route: straight back out
    let ix = inp.x,
      iz = inp.z;
    const l = Math.hypot(ix, iz);
    if (l > 1) {
      ix /= l;
      iz /= l;
    }
    const moving = l > 0.05,
      want = moving ? Math.atan2(ix, iz) + this.yaw : this.face,
      px = this.pos.x,
      pz = this.pos.z;
    if (this.riding) {
      const top = inp.run ? 14 : 9,
        d = moving ? angDiff(this.face, want) : 0,
        slope =
          (height(px + Math.sin(this.face) * 1.5, pz + Math.cos(this.face) * 1.5, this.y) - this.y) / 1.5;
      const tgt = moving
        ? top * clamp(1.15 - Math.abs(d) * 0.45, 0.25, 1) * clamp(1 - slope * 1.6, 0.4, 1.35)
        : 0;
      this.speed = damp(this.speed, tgt, moving ? (tgt > this.speed ? 1.1 : 2) : inp.brake ? 5 : 0.7, dt);
      const tr = clamp(d * 3.2, -1, 1) * clamp(3.4 - this.speed * 0.13, 1.5, 3.2);
      this.face += tr * dt * clamp(this.speed / 2, 0, 1);
      this.lean = damp(this.lean, -tr * this.speed * 0.025, 7, dt);
      this.steerA = damp(
        this.steerA || 0,
        clamp(d, -0.6, 0.6) * clamp(1.3 - this.speed * 0.08, 0.25, 1),
        8,
        dt,
      );
    } else {
      const tgt = moving ? (inp.run ? 7.6 : 3.4) * Math.min(1, l) : 0;
      this.speed = damp(this.speed, tgt, tgt > this.speed ? 9 : 12, dt);
      if (moving) this.face += angDiff(this.face, want) * (1 - Math.exp(-13 * dt));
      this.lean = damp(this.lean, 0, 8, dt);
    }
    const r = this.riding ? 0.45 : 0.3,
      o = { x: px, z: pz },
      steps = Math.max(1, Math.ceil((this.speed * dt) / 0.22)),
      dx = (Math.sin(this.face) * this.speed * dt) / steps,
      dz = (Math.cos(this.face) * this.speed * dt) / steps;
    let blocked = false;
    if (this.ground) this.off = this.y;
    const wy = Math.min(this.y, this.off ?? this.y); // walls are tested from the height you jumped from, so a hop never carries you over a railing or onto a hollow roof
    for (let i = 0; i < steps; i++) if (stepTo(o, dx, dz, this.y, wy, r)) blocked = true;
    const m = 14;
    this.edge = o.x < X0 + m || o.x > X1 - m || o.z < Z0 + m || o.z > Z1 - m;
    o.x = clamp(o.x, X0 + m, X1 - m);
    o.z = clamp(o.z, Z0 + m, Z1 - m);
    const real = Math.hypot(o.x - px, o.z - pz);
    if (blocked && dt > 0 && real / dt < this.speed * 0.5)
      this.speed = Math.max(real / dt, this.riding ? 0 : this.speed * 0.7);
    this.pos.x = o.x;
    this.pos.z = o.z;
    this.walked += real;
    if (!blocked && this.ground && real > 0.01) {
      this.free = [px, pz, this.y];
      this.jam = 0;
    } else if (moving && real < 0.004 && (this.jam = (this.jam || 0) + dt) > 1.5) {
      // wedged: if no direction works at all, go back to the last open ground
      this.jam = 0;
      let way = false;
      for (let a = 0; a < 12 && !way; a++) {
        const q = { x: o.x, z: o.z };
        for (let k = 0; k < 3; k++)
          stepTo(q, Math.sin(a * 0.5236) * 0.2, Math.cos(a * 0.5236) * 0.2, this.y, wy, r);
        way = Math.hypot(q.x - o.x, q.z - o.z) > 0.3;
      }
      if (!way && this.free) {
        const [x, z, y] = this.free;
        this.pos.set(x, y, z);
        this.y = y;
        this.speed = 0;
        this.ground = true;
        this.rescued = true;
        return;
      }
    }
    const gy = height(o.x, o.z, this.y);
    if (this.ground && inp.jump) {
      this.vy = this.riding ? 3.6 : 4.6;
      this.ground = false;
      this.pit = null;
      this.lip = [px, pz, this.y];
    }
    if (this.ground) {
      if (gy < this.y - 0.75) {
        this.ground = false;
        this.vy = 0;
        this.pit = null;
        this.lip = [px, pz, this.y];
      } else this.y = damp(this.y, gy, 22, dt);
    }
    if (!this.ground) {
      this.vy -= 13.5 * dt;
      this.y += this.vy * dt;
      if (this.y <= gy) {
        this.y = gy;
        this.ground = true;
        this.vy = 0;
        if (this.lip && this.lip[2] - gy > 1.8) this.pit = [o.x, o.z, 0];
      }
    }
    if (this.pit && this.ground) {
      if (Math.hypot(o.x - this.pit[0], o.z - this.pit[1]) > 7) this.pit = null;
      else if (moving && (this.pit[2] += dt) > 4) {
        const [x, z, y] = this.lip;
        this.pit = null;
        this.pos.set(x, y, z);
        this.y = y;
        this.speed = 0;
        this.rescued = true;
        return;
      }
    } // fell somewhere with no way out: back to the edge
    this.pos.y = this.y;
    this.blob.position.set(o.x, gy + 0.03, o.z);
    this.animate(dt, real, t);
  }
  animate(dt, real, t) {
    const g = this.g;
    g.position.copy(this.pos);
    g.rotation.set(0, this.face, 0);
    const { lL, lR, aL, aR, body, torso } = this;
    const v = this.speed;
    body.rotation.y = body.rotation.z = torso.rotation.z = this.head.rotation.y = 0;
    this.chute.visible = this.sky?.st === 3;
    if (this.sky) {
      // going up, belly-down freefall, or hanging under the parachute
      const { st, t: T } = this.sky,
        w = Math.sin(t * 11) * 0.05,
        k = Math.min(1, dt * 7),
        m = (o, x, z, q) => {
          o.rotation.x += (x - o.rotation.x) * k;
          o.rotation.z += (z - o.rotation.z) * k;
          o.k.rotation.x += (q - o.k.rotation.x) * k;
        };
      body.position.set(0, 0.9, 0);
      torso.rotation.set(0, 0, 0);
      const tilt = st === 2 ? 1.32 : 0;
      body.rotation.x += (tilt - body.rotation.x) * k;
      this.head.rotation.x += ((st === 2 ? -0.75 : st === 1 ? -0.35 : 0.15) - this.head.rotation.x) * k;
      if (st === 2) {
        m(aL, -0.35 + w, 1.45, -0.75);
        m(aR, -0.35 - w, -1.45, -0.75);
        m(lL, 0.3 + w, 0.24, 0.75);
        m(lR, 0.3 - w, -0.24, 0.75);
      } else if (st === 1) {
        m(aL, -3, 0.12, 0);
        m(aR, -3, -0.12, 0);
        m(lL, 0.06, 0.03, 0.1);
        m(lR, -0.04, -0.03, 0.1);
      } else {
        const q = Math.sin(t * 1.6) * 0.08;
        m(aL, -2.85, 0.1, -0.1);
        m(aR, -2.85, -0.1, -0.1);
        m(lL, -0.18 + q, 0.05, 0.3);
        m(lR, -0.08 - q, -0.05, 0.25);
        this.chute.scale.setScalar(Math.min(1, 0.2 + T * 1.8));
      }
      g.rotation.set(0, this.face, 0);
      g.rotateZ(this.lean);
      return;
    }
    if (this.swing || (this.air && !this.ground) || (!this.ground && this.flying)) {
      airPose(this, dt, t);
      return;
    }
    this.py = this.y;
    if (this.up) this.up.set(0, 1, 0);
    lL.rotation.z = lR.rotation.z = 0;
    if (this.riding) {
      const b = this.bike;
      b.position.copy(this.pos);
      b.pos.copy(this.pos);
      b.yaw = this.face;
      const sl = Math.atan(
        (height(this.pos.x + Math.sin(this.face) * 0.6, this.pos.z + Math.cos(this.face) * 0.6, this.y) -
          height(this.pos.x - Math.sin(this.face) * 0.6, this.pos.z - Math.cos(this.face) * 0.6, this.y)) /
          1.2,
      );
      this.slope = damp(this.slope || 0, sl, 9, dt);
      b.rotation.set(0, this.face, 0);
      b.rotateX(-this.slope);
      b.rotateZ(this.lean);
      b.rear.rotation.x += real / 0.34;
      b.front.rotation.x += real / 0.34;
      b.steer.rotation.y = this.steerA || 0;
      this.crank = (this.crank || 0) + Math.min((real / 0.34) * 0.42, 0.4);
      b.crank.rotation.x = this.crank;
      g.quaternion.copy(b.quaternion);
      body.position.set(0, 0.98, -0.2);
      body.rotation.x = 0;
      torso.rotation.x = 0.62;
      this.head.rotation.x = -0.5;
      aL.rotation.set(-1.45, 0, 0.12);
      aR.rotation.set(-1.45, 0, -0.12);
      aL.k.rotation.x = aR.k.rotation.x = -0.35;
      const leg = (L, ph) => {
        const fy = 0.32 + Math.cos(ph) * 0.17 - 0.93,
          fz = 0.14 + Math.sin(ph) * 0.17,
          d = Math.min(Math.hypot(fy, fz), 0.835),
          a = Math.acos(clamp(d / 0.84, -1, 1)),
          th = Math.atan2(-fz, -fy);
        L.rotation.x = th - a;
        L.k.rotation.x = 2 * a;
      };
      leg(lL, this.crank);
      leg(lR, this.crank + Math.PI);
      return;
    }
    const run = clamp((v - 3.4) / 4, 0, 1),
      stride = 0.78 + run * 0.72 + v * 0.07;
    this.phase += (real / stride) * Math.PI;
    const p = this.phase,
      k = clamp(v / 2.2, 0, 1),
      s = Math.sin(p),
      A = (0.5 + run * 0.42) * k;
    if (!this.ground) {
      lL.rotation.x = damp(lL.rotation.x, -0.7, 10, dt);
      lR.rotation.x = damp(lR.rotation.x, 0.3, 10, dt);
      lL.k.rotation.x = lR.k.rotation.x = 0.8;
      aL.rotation.x = aR.rotation.x = -0.6;
      return;
    }
    lL.rotation.set(-s * A, 0, 0);
    lR.rotation.set(s * A, 0, 0);
    const kn = (q) => (0.12 + Math.max(0, Math.sin(q)) * (0.75 + run * 0.75)) * k;
    lL.k.rotation.x = kn(p + Math.PI * 0.62 + Math.PI);
    lR.k.rotation.x = kn(p + Math.PI * 0.62);
    const ar = A * (0.8 + run * 0.5);
    aL.rotation.set(s * ar, 0, 0.07);
    aR.rotation.set(-s * ar, 0, -0.07);
    aL.k.rotation.x = aR.k.rotation.x = -0.18 - run * 1.25 * k;
    const br = Math.sin(t * 1.7) * 0.006 * (1 - k);
    body.position.set(
      0,
      0.9 - 0.025 * k - run * 0.03 + Math.abs(Math.cos(p)) * (0.025 + run * 0.04) * k + br,
      0,
    );
    body.rotation.x = 0;
    torso.rotation.x = 0.03 + run * 0.2 * k;
    torso.rotation.y = s * 0.09 * k;
    this.head.rotation.x = -run * 0.15 * k;
    if (this.emote) this.act(this.emote, this.emT || 0);
    if (this.bike.state === 'parked') {
      this.bike.steer.rotation.y = 0.45;
    }
  }
  /** Emotes: 1 wave, 2 dance, 3 cheer, 4 sit, 5 facepalm. Blended in over a fifth of a second. */
  act(n, t) {
    const { lL, lR, aL, aR, body, torso, head } = this,
      e = Math.min(1, t * 5),
      m = (o, k, x) => {
        o[k] += (x - o[k]) * e;
      },
      A = (a, x, z, k) => {
        m(a.rotation, 'x', x);
        m(a.rotation, 'z', z);
        m(a.k.rotation, 'x', k);
      },
      s = Math.sin;
    if (n === 1) {
      A(aR, -2.75, -0.35 + s(t * 11) * 0.32, -0.25);
      m(head.rotation, 'x', -0.08);
    } else if (n === 2) {
      const b = t * 7.4;
      body.position.y += Math.abs(s(b)) * 0.07 * e - 0.04 * e;
      body.rotation.y = s(b / 2) * 0.55 * e;
      body.rotation.z = s(b) * 0.07 * e;
      torso.rotation.z = -s(b) * 0.13 * e;
      A(aL, -1.5 + s(b) * 0.9, 0.45, -1.1);
      A(aR, -1.5 - s(b) * 0.9, -0.45, -1.1);
      m(lL.rotation, 'x', -Math.max(0, s(b)) * 0.5);
      m(lL.k.rotation, 'x', Math.max(0, s(b)) * 0.9);
      m(lR.rotation, 'x', -Math.max(0, -s(b)) * 0.5);
      m(lR.k.rotation, 'x', Math.max(0, -s(b)) * 0.9);
      head.rotation.y = s(b / 2) * 0.3 * e;
    } else if (n === 3) {
      const b = Math.abs(s(t * 6));
      body.position.y += b * 0.2 * e;
      A(aL, -2.9, 0.3 + s(t * 12) * 0.12, -0.1);
      A(aR, -2.9, -0.3 - s(t * 12) * 0.12, -0.1);
      m(head.rotation, 'x', -0.2);
      m(lL.k.rotation, 'x', b * 0.4);
      m(lR.k.rotation, 'x', b * 0.4);
    } else if (n === 4) {
      m(body.position, 'y', 0.17);
      m(torso.rotation, 'x', -0.16);
      for (const [l, q] of [
        [lL, 0.05],
        [lR, -0.05],
      ]) {
        m(l.rotation, 'x', -1.78);
        m(l.rotation, 'z', q);
        m(l.k.rotation, 'x', 0.62);
      }
      A(aL, 0.55, 0.22, 0);
      A(aR, 0.55, -0.22, 0);
    } else if (n === 5) {
      A(aR, -1.75, 0.42, -1.72);
      m(head.rotation, 'x', 0.32);
      m(torso.rotation, 'x', 0.12);
      head.rotation.y = s(t * 5) * 0.12 * e;
    }
  }
  camera(dt, portrait) {
    const c = this.cam,
      want =
        this.air && !this.ground
          ? 6.2 + Math.min(1.6, this.speed * 0.05)
          : this.sky
            ? this.sky.st === 3
              ? 9.5
              : 6.5
            : this.riding
              ? 5.9 + this.speed * 0.09
              : 4.4,
      hy = this.riding ? 1.65 : 1.6,
      side = this.riding || this.sky ? 0 : 0.42,
      cp = Math.cos(this.pitch),
      dx = -Math.sin(this.yaw) * cp,
      dz = -Math.cos(this.yaw) * cp,
      dy = Math.sin(this.pitch);
    this.cy =
      this.cy === undefined || Math.abs(this.cy - this.y) > (this.air ? 9 : 3)
        ? this.y
        : damp(this.cy, this.y, this.air ? 20 : 14, dt);
    const ty = this.cy + hy;
    let sx = -Math.cos(this.yaw) * side,
      sz = Math.sin(this.yaw) * side;
    if (solidAt(this.pos.x + sx * 1.6, ty, this.pos.z + sz * 1.6)) sx = sz = 0;
    this.ox = damp(this.ox || 0, sx, 8, dt);
    this.oz = damp(this.oz || 0, sz, 8, dt);
    const tx = this.pos.x + this.ox,
      tz = this.pos.z + this.oz;
    let d = 0.5;
    for (; d < want; d += 0.2)
      if (solidAt(tx + dx * d, ty + dy * d, tz + dz * d, 0.22)) {
        d -= 0.25;
        break;
      }
    d = clamp(d, 0.5, want);
    this.dist = d < this.dist ? d : damp(this.dist, d, 4, dt);
    this.g.visible = this.dist > 0.9;
    c.position.set(tx + dx * this.dist, ty + dy * this.dist, tz + dz * this.dist);
    c.lookAt(tx - dx * 10, ty - dy * 10, tz - dz * 10);
    const f =
      this.air && !this.ground
        ? 60 + clamp(this.speed - 6, 0, 28) * 0.62
        : this.sky
          ? this.sky.st === 2
            ? 72
            : 64
          : 55 + (this.riding ? clamp(this.speed - 4, 0, 10) * 1.1 : clamp(this.speed - 4, 0, 4) * 1.3);
    this.fov = damp(this.fov, f, 5, dt);
    if (Math.abs(c.fov - this.fov) > 0.02) {
      c.fov = this.fov;
      c.updateProjectionMatrix();
    }
  }
}
