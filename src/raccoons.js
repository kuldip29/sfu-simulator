import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { height, collide, toXZ, rng, clamp, damp, angDiff, insideBuilding, CO, SI } from './util.js';
import { C } from './mat.js';

export const ITEMS = [
  // what, colour, size, campus-frame spot
  ['your U-Pass', '#2f6fb0', [0.16, 0.02, 0.1], [-30, 46]],
  ['your left shoe', '#e8e6e0', [0.12, 0.1, 0.28], [48, -8]],
  ['a lab report due at 11:59', '#f4f1e6', [0.24, 0.03, 0.3], [-60, 0]],
  ['your graphing calculator', '#2b2f33', [0.12, 0.04, 0.22], [-176, 9]],
  ['half a burrito', '#d9b98a', [0.12, 0.12, 0.26], [-234, 11]],
  ['your laptop charger', '#f0f0f0', [0.14, 0.06, 0.14], [-318, 8]],
  ['the good umbrella', '#a6192e', [0.07, 0.07, 0.5], [-398, -62]],
  ['your student card', '#c8102e', [0.16, 0.02, 0.1], [262, 8]],
  ['a breadboard, fully wired', '#f2efe4', [0.3, 0.04, 0.12], [243, 90]],
  ['your group project', '#7a5aa6', [0.26, 0.06, 0.32], [92, 4]],
];
const tint = (g, c) => {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count,
    a = new Float32Array(n * 3),
    k = C(c);
  for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
};
const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, q = 10) => {
  const g = new THREE.SphereGeometry(r, q, 8);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return tint(g, c);
};
const G = {};
function geos() {
  if (G.body) return;
  const gy = '#77736d',
    dk = '#1d1c1c',
    lt = '#d8d3c8';
  G.body = mergeGeometries([
    ball(0.2, 0, 0.0, 0, gy, 0.92, 0.88, 1.45),
    ball(0.15, 0, -0.06, 0.05, '#a39d92', 0.9, 0.8, 1.5),
  ]);
  const ear = (s) => {
    const g = new THREE.ConeGeometry(0.045, 0.09, 6);
    g.rotateZ(-s * 0.25);
    g.translate(s * 0.085, 0.145, -0.02);
    return tint(g, '#5b5752');
  };
  G.head = mergeGeometries([
    ball(0.135, 0, 0.02, 0, gy, 1.1, 0.92, 0.95),
    ball(0.07, 0, -0.02, 0.11, lt, 0.85, 0.72, 1.1),
    ball(0.05, 0.062, 0.03, 0.09, dk, 1.35, 0.8, 0.8),
    ball(0.05, -0.062, 0.03, 0.09, dk, 1.35, 0.8, 0.8),
    ball(0.055, 0.07, 0.085, 0.065, lt, 1.2, 0.4, 0.8),
    ball(0.055, -0.07, 0.085, 0.065, lt, 1.2, 0.4, 0.8),
    ball(0.014, 0.05, 0.038, 0.13, '#f7f5ee'),
    ball(0.014, -0.05, 0.038, 0.13, '#f7f5ee'),
    ball(0.022, 0, 0.0, 0.188, dk),
    ear(1),
    ear(-1),
  ]);
  const leg = new THREE.CylinderGeometry(0.042, 0.035, 0.2, 6);
  leg.translate(0, -0.1, 0);
  G.leg = mergeGeometries([tint(leg, '#4a4743'), ball(0.045, 0, -0.195, 0.02, dk, 1, 0.5, 1.4, 7)]);
  const t = [];
  for (let i = 0; i < 6; i++) {
    const r = 0.078 - Math.abs(i - 2.2) * 0.009,
      g = new THREE.CylinderGeometry(r * 0.97, r, 0.1, 8);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -0.05 - i * 0.095);
    t.push(tint(g, i % 2 ? dk : '#8b867e'));
  }
  t.push(ball(0.05, 0, 0, -0.6, dk));
  G.tail = mergeGeometries(t);
  const b = (w, h, d, x, y, z, c) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    return tint(g, c);
  };
  G.cap = mergeGeometries([
    b(0.26, 0.014, 0.26, 0, 0.165, -0.01, '#17181b'),
    b(0.15, 0.06, 0.15, 0, 0.13, -0.01, '#17181b'),
    b(0.01, 0.09, 0.01, 0.12, 0.12, 0.1, '#d8b24a'),
  ]);
}
let seq = 0;
class Raccoon {
  constructor(scene, m, x, z, kind) {
    this.id = seq++;
    this.kind = kind;
    this.home = [x, z];
    this.x = x;
    this.z = z;
    this.y = height(x, z);
    this.yaw = Math.random() * 6.28;
    this.v = 0;
    this.ph = Math.random() * 9;
    this.st = kind === 'grad' ? 'sit' : 'idle';
    this.t = Math.random() * 4;
    this.up = 0;
    this.item = null;
    this.S = kind === 'boss' ? 1.9 : 1.35 + Math.random() * 0.35;
    const g = (this.g = new THREE.Group()),
      add = (geo, p) => {
        const o = new THREE.Mesh(geo, m);
        o.castShadow = geo === G.body || geo === G.head || geo === G.tail;
        p.add(o);
        return o;
      };
    this.tr = new THREE.Group();
    this.tr.position.y = 0.27;
    g.add(this.tr);
    add(G.body, this.tr);
    this.head = add(G.head, this.tr);
    this.head.position.set(0, 0.12, 0.3);
    this.tail = add(G.tail, this.tr);
    this.tail.position.set(0, 0.05, -0.25);
    this.legs = [
      [0.1, 0.17],
      [-0.1, 0.17],
      [0.1, -0.17],
      [-0.1, -0.17],
    ].map(([a, b]) => {
      const l = add(G.leg, this.tr);
      l.position.set(a, -0.07, b);
      return l;
    });
    if (kind === 'grad' || kind === 'boss') add(G.cap, this.head);
    g.scale.setScalar(this.S);
    scene.add(g);
  }
  carry(item, scene) {
    this.item = item;
    const [, c, s] = item.def,
      m = new THREE.Mesh(
        new THREE.BoxGeometry(...s.map((q) => q * 1.15)),
        new THREE.MeshLambertMaterial({ color: c }),
      );
    m.position.set(0, -0.07, 0.23);
    m.castShadow = true;
    this.head.add(m);
    this.prop = m;
  }
  drop() {
    if (this.prop) {
      this.head.remove(this.prop);
      this.prop = null;
    }
    const i = this.item;
    this.item = null;
    return i;
  }
  step(dt, dir, sp) {
    const off = angDiff(this.yaw, dir),
      tr = sp > 4 ? 13 : 7;
    this.yaw += clamp(off, -tr * dt, tr * dt);
    this.v = damp(this.v, Math.abs(off) > 0.9 ? sp * 0.12 : sp, sp > 4 ? 11 : 7, dt);
    const ox = this.x,
      oz = this.z,
      o = { x: ox + Math.sin(this.yaw) * this.v * dt, z: oz + Math.cos(this.yaw) * this.v * dt };
    let hit = collide(o, this.y, 0.28, 0.6);
    const h = height(o.x, o.z, this.y);
    if (Math.abs(h - this.y) > 0.8) {
      hit = true;
      o.x = ox;
      o.z = oz;
    }
    this.x = o.x;
    this.z = o.z;
    this.y = damp(this.y, height(o.x, o.z, this.y), 16, dt);
    return hit;
  }
  pose(dt, t) {
    const g = this.g;
    g.position.set(this.x, this.y, this.z);
    g.rotation.y = this.yaw;
    const want =
      this.st === 'stare' || this.st === 'sit' || this.st === 'talk' || this.st === 'cheer' ? 1 : 0;
    this.up = damp(this.up, want, 9, dt);
    const u = this.up;
    this.ph += (this.v * dt * 7) / this.S;
    const k = clamp(this.v / 2, 0, 1),
      b = Math.abs(Math.sin(this.ph)) * 0.05 * k;
    this.tr.position.y =
      0.27 + u * 0.05 + b + (this.st === 'cheer' ? Math.abs(Math.sin(t * 7 + this.id)) * 0.22 : 0);
    this.tr.rotation.x = -u * 1.18 + Math.sin(this.ph) * 0.07 * k;
    this.head.rotation.x = u * 1.12 + (this.st === 'loot' ? 0.7 + Math.sin(t * 9 + this.id) * 0.2 : 0);
    this.head.position.y = 0.12 + u * 0.06;
    this.head.rotation.y =
      this.st === 'idle'
        ? Math.sin(t * 0.8 + this.id) * 0.4
        : this.st === 'talk'
          ? Math.sin(t * 1.3) * 0.5
          : 0;
    this.head.rotation.z = this.st === 'dizzy' ? Math.sin(t * 10) * 0.25 : 0;
    this.tail.rotation.x = 0.25 + u * 0.9 - k * 0.35;
    this.tail.rotation.y = Math.sin(t * 2.2 + this.id) * 0.35 + Math.sin(this.ph) * 0.2 * k;
    const a = Math.sin(this.ph) * 0.95 * k;
    this.legs[0].rotation.x =
      a + u * (this.st === 'talk' ? -0.5 + Math.sin(t * 5) * 0.6 : this.st === 'cheer' ? -1.9 : 0.35);
    this.legs[1].rotation.x = -a + u * (this.st === 'cheer' ? -1.9 : 0.35);
    this.legs[2].rotation.x = -a + u * 1.1;
    this.legs[3].rotation.x = a + u * 1.1;
  }
}

export class Raccoons {
  constructor(scene, player, world, ev) {
    geos();
    this.scene = scene;
    this.p = player;
    this.ev = ev;
    this.list = [];
    this.got = [];
    this.caught = 0;
    this.cool = 70;
    this.done = false;
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const R = rng(21),
      mk = (x, z, k) => {
        const r = new Raccoon(scene, this.mat, x, z, k);
        this.list.push(r);
        return r;
      };
    this.items = ITEMS.map((d) => ({ def: d, name: d[0], got: false }));
    for (const it of this.items) {
      let [x, z] = toXZ(...it.def[3]),
        n = 0;
      while (insideBuilding(x, z) && n++ < 60) {
        const a = n * 2.4,
          q = toXZ(it.def[3][0] + Math.cos(a) * n * 0.8, it.def[3][1] + Math.sin(a) * n * 0.8);
        x = q[0];
        z = q[1];
      }
      const o = { x, z };
      collide(o, height(x, z), 0.4);
      const r = mk(o.x, o.z, 'thief');
      r.carry(it, scene);
      it.r = r;
    }
    for (const [x, z] of world.bins) {
      if (insideBuilding(x, z)) continue;
      const n = 1 + (R() < 0.45 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const a = R() * 6.28,
          r = mk(x + Math.cos(a) * 0.85, z + Math.sin(a) * 0.85, 'bin');
        r.bin = [x, z];
        r.st = 'loot';
        r.yaw = Math.atan2(x - r.x, z - r.z);
        r.t = 5 + R() * 20;
      }
    }
    const fe = Math.atan2(CO, SI);
    this.grads = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 6; j++) {
        const [x, z] = toXZ(-152 + i * 2.2 + R() * 0.3, -6 + j * 2 + R() * 0.3),
          r = mk(x, z, 'grad');
        r.yaw = r.seat = fe;
        r.seatPos = r.home;
        this.grads.push(r);
      }
    {
      const [x, z] = toXZ(-138.6, 0),
        r = mk(x, z, 'boss');
      r.st = 'talk';
      r.yaw = r.seat = fe + Math.PI;
      r.seatPos = r.home;
      this.boss = r;
      this.grads.push(r);
    }
    this.cer = 'on';
    this.cerT = 0;
  }
  get left() {
    return this.items.filter((i) => !i.got).length;
  }
  flee(r) {
    r.st = 'flee';
    r.t = 0;
    r.turn = 0;
  }
  update(dt, t) {
    const P = this.p,
      px = P.pos.x,
      pz = P.pos.z;
    this.cool -= dt;
    let near = null,
      nd = 1e9;
    for (const r of this.list) {
      const dx = r.x - px,
        dz = r.z - pz,
        d = Math.hypot(dx, dz);
      if (d > 130 && r.st !== 'flee' && r.st !== 'ride') {
        r.g.visible = false;
        continue;
      }
      r.g.visible = d < 170;
      {
        const n = d < 45;
        if (r.nearL !== n) {
          r.nearL = n;
          r.legs.forEach((l) => (l.visible = n));
          r.head.castShadow = r.tail.castShadow = n;
        }
      }
      r.t += dt;
      const away = Math.atan2(dx, dz),
        dy = Math.abs(r.y - P.y);
      switch (r.st) {
        case 'idle': {
          if (r.t > (r.next || 3)) {
            r.t = 0;
            r.next = 2 + Math.random() * 4;
            r.walk = Math.random() < 0.55;
            r.dir =
              Math.hypot(r.x - r.home[0], r.z - r.home[1]) > 9
                ? Math.atan2(r.home[0] - r.x, r.home[1] - r.z)
                : Math.random() * 6.28;
          }
          if (r.step(dt, r.walk ? r.dir : r.yaw, r.walk ? 1 : 0)) r.dir = (r.dir || 0) + 2.1;
          if (r.kind === 'thief' && r.item && d < 11 && dy < 4) {
            r.st = 'stare';
            r.t = 0;
            this.ev.sound('chitter');
            this.ev.say(`That raccoon has ${r.item.name}. Catch it.`);
          } else if (r.kind === 'bin' && d < 2.6) this.flee(r);
          else if (r.kind === 'bin' && r.t > 2 && Math.random() < dt * 0.1) {
            r.st = 'return';
            r.t = 0;
          }
          if (
            r.kind === 'bin' &&
            this.cool < 0 &&
            this.got.length &&
            d > 5 &&
            d < 16 &&
            dy < 2 &&
            !P.riding
          ) {
            r.st = 'sneak';
            r.t = 0;
            this.cool = 95;
          }
          break;
        }
        case 'loot':
          r.v = 0;
          if (d < 3.2 && dy < 3) {
            r.st = 'stare';
            r.t = 0;
            r.scare = 1;
          } else if (r.t > 30) {
            r.st = 'idle';
            r.t = 0;
          }
          break;
        case 'return': {
          const a = Math.atan2(r.bin[0] - r.x, r.bin[1] - r.z);
          r.step(dt, a, 1.6);
          if (Math.hypot(r.bin[0] - r.x, r.bin[1] - r.z) < 1.0 || r.t > 12) {
            r.st = 'loot';
            r.t = 0;
            r.v = 0;
            r.yaw = a;
          }
          break;
        }
        case 'stare':
          r.v = 0;
          r.yaw += clamp(angDiff(r.yaw, away + Math.PI), -8 * dt, 8 * dt);
          if (r.t > (r.item ? 0.5 : 1.3) || d < (r.item ? 6 : 1.6)) this.flee(r);
          break;
        case 'flee': {
          const tired = r.t > 8,
            sp = (r.item ? 7 : 5) * (tired ? 0.5 : 1) * (d > 22 ? 0.6 : 1);
          let a = away + Math.sin(r.t * 2.3 + r.id) * 0.5 + (r.turn || 0);
          r.turn = damp(r.turn || 0, 0, 0.9, dt);
          if (r.step(dt, a, sp))
            r.turn =
              (r.turn >= 0 ? 1 : -1) * Math.min(2.4, Math.abs(r.turn || 0) + 5 * dt + 0.35 * Math.random());
          if (d > 34 || (!r.item && r.t > 4)) {
            r.st = 'idle';
            r.t = 0;
            if (r.item) r.home = [r.x, r.z];
          }
          break;
        }
        case 'sneak': {
          r.step(dt, away + Math.PI, r.t < 0.5 ? 1 : 3.1);
          if (P.speed > 5 || r.t > 14 || P.riding) {
            r.st = 'idle';
            r.t = 0;
          } else if (d < 1.15 && dy < 1.2 && this.got.length) {
            const it = this.got.splice((Math.random() * this.got.length) | 0, 1)[0];
            it.got = false;
            it.r = r;
            r.kind = 'thief';
            r.carry(it, this.scene);
            this.flee(r);
            r.safe = 1.6;
            this.ev.sound('chitter');
            this.ev.say(`Pickpocketed. A raccoon took back ${it.name}.`);
            this.ev.count();
          }
          break;
        }
        case 'dizzy':
          r.v = 0;
          if (r.t > 3.5) {
            r.st = 'idle';
            r.t = 0;
            r.kind = 'plain';
          }
          break;
        case 'ride':
          this.ride(r, dt, d, away, t);
          break;
        case 'scatter':
          if (r.step(dt, r.dir, 5.5)) r.dir += 1.3;
          if (r.t > 5) {
            r.st = 'idle';
            r.home = [r.x, r.z];
          }
          break;
      }
      if (r.safe > 0) r.safe -= dt;
      else if (r.item && d < (P.riding ? 1.75 : 1.4) && dy < 1.6 && r.st !== 'stare') {
        const it = r.drop();
        it.got = true;
        it.r = null;
        this.got.push(it);
        this.caught++;
        r.st = 'dizzy';
        r.t = 0;
        this.cool = Math.max(this.cool, 45);
        this.ev.sound('got');
        this.ev.say(`Got back ${it.name}.`);
        this.ev.count();
        if (!this.left && !this.done) {
          this.done = true;
          this.finish();
        }
      }
      if (r.item && d < nd) {
        nd = d;
        near = r;
      }
      if (r.st !== 'ride') r.pose(dt, t);
    }
    this.near = nd < 40 ? near : null;
    this.ceremony(dt, t);
    this.bikeThief(dt);
  }
  ceremony(dt, t) {
    const b = this.boss,
      d = Math.hypot(b.home[0] - this.p.pos.x, b.home[1] - this.p.pos.z);
    this.cerT += dt;
    if (this.done) {
      if (this.cer === 'party')
        for (const r of this.grads) if (r.st === 'sit' || r.st === 'talk') r.st = 'cheer';
      return;
    }
    if (this.cer === 'on' && d < 15) {
      this.cer = 'hush';
      this.cerT = 0;
      this.ev.say("You've interrupted convocation.");
      this.ev.sound('hush');
    }
    if (this.cer === 'hush') {
      let c = 1e9;
      for (const r of this.grads) {
        const a = Math.atan2(this.p.pos.x - r.x, this.p.pos.z - r.z);
        r.yaw += clamp(angDiff(r.yaw, a), -6 * dt, 6 * dt);
        if (r === b) ((r.st = 'stare'), (r.t = 0));
        c = Math.min(c, Math.hypot(this.p.pos.x - r.x, this.p.pos.z - r.z));
      }
      if (c < 3) {
        this.cer = 'off';
        this.cerT = 0;
        this.ev.sound('chitter');
        for (const r of this.grads) {
          r.st = 'scatter';
          r.t = 0;
          r.dir = Math.atan2(r.x - this.p.pos.x, r.z - this.p.pos.z) + (Math.random() - 0.5);
        }
      } else if (d > 24) {
        this.cer = 'on';
        for (const r of this.grads) {
          r.yaw = r.seat;
          r.st = r === b ? 'talk' : 'sit';
        }
      }
    }
    if (this.cer === 'off' && d > 45 && this.cerT > 25) this.reseat('on');
  }
  reseat(s) {
    this.cer = s;
    for (const r of this.grads) {
      [r.x, r.z] = r.seatPos;
      r.home = r.seatPos;
      r.y = height(r.x, r.z);
      r.v = 0;
      r.yaw = r.seat;
      r.st = r === this.boss ? 'talk' : 'sit';
      r.g.visible = true;
    }
  }
  finish() {
    this.reseat('party');
    this.ev.win();
  }
  bikeThief(dt) {
    const P = this.p,
      b = P.bike;
    if (b.state !== 'parked' || P.riding) return;
    const d = b.pos.distanceTo(P.pos);
    if (d < 16 || !P.used) {
      P.away = 0;
      return;
    }
    P.away += dt;
    if (P.away < 35) return;
    P.away = 0;
    if (Math.random() > 0.6) return;
    const r = this.list.find((r) => r.kind === 'plain' || (r.kind === 'bin' && !r.g.visible));
    if (!r) return;
    r.st = 'ride';
    r.x = b.pos.x;
    r.z = b.pos.z;
    r.y = b.pos.y;
    r.yaw = b.yaw;
    r.t = 0;
    r.v = 0;
    b.state = 'stolen';
    this.rider = r;
    this.ev.say('A raccoon is riding your bike. Badly.');
    this.ev.sound('bell');
  }
  ride(r, dt, d, away, t) {
    const b = this.p.bike;
    r.g.visible = true;
    if (b.state !== 'stolen') {
      r.st = 'idle';
      r.t = 0;
      r.home = [r.x, r.z];
      this.rider = null;
      return;
    }
    if (r.t > (r.next2 || 0)) {
      r.next2 = r.t + 1.5 + Math.random() * 2;
      r.dir = d > 30 ? away + Math.PI + (Math.random() - 0.5) : r.yaw + (Math.random() - 0.5) * 2.4;
    }
    if (r.step(dt, r.dir + Math.sin(t * 3) * 0.35, 4.6)) r.dir += 2;
    b.position.set(r.x, r.y, r.z);
    b.pos.copy(b.position);
    b.yaw = r.yaw;
    b.rotation.set(0, r.yaw, Math.sin(t * 4.1) * 0.16);
    b.rear.rotation.x += (r.v * dt) / 0.34;
    b.front.rotation.x += (r.v * dt) / 0.34;
    b.crank.rotation.x += r.v * dt * 1.2;
    b.steer.rotation.y = Math.sin(t * 5) * 0.4;
    r.up = 1;
    r.pose(dt, t);
    r.g.position.y += 0.83;
    r.g.position.x -= Math.sin(r.yaw) * 0.2;
    r.g.position.z -= Math.cos(r.yaw) * 0.2;
    r.tr.rotation.x = -0.75;
    if (d < 2) {
      r.st = 'dizzy';
      r.t = 0;
      this.p.parkBike(r.x, r.z, r.yaw, r.y);
      const o = { x: r.x + Math.cos(r.yaw) * 1.1, z: r.z - Math.sin(r.yaw) * 1.1 };
      collide(o, r.y, 0.3);
      r.x = o.x;
      r.z = o.z;
      this.rider = null;
      this.ev.say('Bike recovered. The raccoon has no licence.');
      this.ev.sound('got');
    }
  }
}
