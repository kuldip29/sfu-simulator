// Online play: the connection, and up to 19 other players drawn from one set of instanced meshes, so a full server costs about the same as one extra crowd of students.
// Raccoons, stolen things, landmarks and your parked bike stay your own. If there is no server the game simply runs solo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Player, makeBike } from './player.js';
import { angDiff, lerp, clamp } from './util.js';

const N = 20,
  DELAY = 0.24,
  SLOTS = ['top', 'leg', 'hair', 'skin'];
export const EMOTES = [
  null,
  ['Wave', '👋', 3],
  ['Dance', '🕺', 12],
  ['Cheer', '🎉', 3],
  ['Sit', '🌿', 1e9],
  ['Facepalm', '🤦', 3.5],
];

/** Figures for other players. Bakes the player model once, joint by joint, and poses each copy with the player's own animation. */
class Figures {
  constructor(scene) {
    const tp = (this.tp = new Player(new THREE.Scene(), null)),
      name = {
        g: tp.g,
        body: tp.body,
        torso: tp.torso,
        head: tp.head,
        long: tp.long,
        chute: tp.chute,
        lL: tp.lL,
        lR: tp.lR,
        aL: tp.aL,
        aR: tp.aR,
        lLk: tp.lL.k,
        lRk: tp.lR.k,
        aLk: tp.aL.k,
        aRk: tp.aR.k,
      };
    for (const k in name) name[k].name = k;
    this.hats = [];
    for (const k in tp.hats)
      if (tp.hats[k]) {
        tp.hats[k].name = 'hat:' + k;
        this.hats.push(k);
      }
    const col = [0, 1, 2, 3].map(() => new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3));
    this.col = col;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float slot; attribute vec3 c0, c1, c2, c3;',
        )
        .replace(
          '#include <color_vertex>',
          '#include <color_vertex>\nif (slot > .5) vColor.rgb = slot < 1.5 ? c0 : slot < 2.5 ? c1 : slot < 3.5 ? c2 : c3;',
        );
    };
    const bake = (meshes, rel) => {
      const out = [];
      for (const m of meshes) {
        m.updateMatrix();
        const g = m.geometry.clone();
        g.applyMatrix4(rel ? rel(m) : m.matrix);
        g.deleteAttribute('uv');
        const n = g.attributes.position.count,
          s = SLOTS.findIndex((k) => tp.mats[k] === m.material) + 1,
          c = m.material.color,
          a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
        g.setAttribute('slot', new THREE.BufferAttribute(new Float32Array(n).fill(s), 1));
        out.push(g.index ? g.toNonIndexed() : g);
      }
      const g = mergeGeometries(out);
      col.forEach((a, i) => g.setAttribute('c' + i, a));
      const o = new THREE.InstancedMesh(g, mat, N);
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      o.visible = false;
      scene.add(o);
      return o;
    };
    this.parts = [];
    const kids = (j) => j.children.filter((c) => c.isMesh && c !== tp.fringe);
    for (const j of [
      'body',
      'torso',
      'head',
      'long',
      'chute',
      'lL',
      'lR',
      'aL',
      'aR',
      'lLk',
      'lRk',
      'aLk',
      'aRk',
      ...this.hats.map((h) => 'hat:' + h),
    ]) {
      const o = j === 'g' ? tp.g : tp.g.getObjectByName(j);
      if (kids(o).length) this.parts.push([j, bake(kids(o))]);
    }
    this.parts.push(['fringe', bake([tp.fringe])]);
    const bk = makeBike();
    bk.updateMatrixWorld(true);
    const bm = [];
    bk.traverse((o) => o.isMesh && bm.push(o));
    this.parts.push(['bike', bake(bm, (m) => m.matrixWorld)]);
    this.z = new THREE.Matrix4().makeScale(0, 0, 0);
    this.m = new THREE.Matrix4();
    this.slim = new THREE.Matrix4().makeScale(0.87, 1, 0.94);
    for (const o of this.parts) for (let i = 0; i < N; i++) o[1].setMatrixAt(i, this.z);
    this.free = Array.from({ length: N }, (_, i) => N - 1 - i);
  }
  /** A skeleton without meshes that Player.animate can drive. */
  rig() {
    const g = this.tp.g.clone(true),
      dead = [];
    g.traverse((o) => o.isMesh && dead.push(o));
    dead.forEach((o) => o.removeFromParent());
    const q = (n) => g.getObjectByName(n),
      bike = new THREE.Group();
    bike.rear = new THREE.Object3D();
    bike.front = new THREE.Object3D();
    bike.steer = new THREE.Object3D();
    bike.crank = new THREE.Object3D();
    bike.pos = new THREE.Vector3();
    bike.state = 'ridden';
    const r = Object.create(Player.prototype);
    Object.assign(r, {
      g,
      bike,
      pos: new THREE.Vector3(),
      y: 0,
      speed: 0,
      phase: 0,
      face: 0,
      lean: 0,
      riding: false,
      ground: true,
      emote: 0,
      emT: 0,
      shape: { t: new THREE.Object3D(), hips: new THREE.Object3D() },
    });
    for (const k of ['body', 'torso', 'head', 'long', 'chute', 'lL', 'lR', 'aL', 'aR']) r[k] = q(k);
    for (const k of ['lL', 'lR', 'aL', 'aR']) r[k].k = q(k + 'k');
    r.node = Object.fromEntries(
      this.parts.map(([j]) => [j, j === 'fringe' ? r.head : j === 'bike' ? bike : q(j)]),
    );
    return r;
  }
  look(i, l) {
    const c = (this.c ??= new THREE.Color());
    l.c.forEach((h, k) => {
      c.set(h);
      this.col[k].setXYZ(i, c.r, c.g, c.b);
      this.col[k].needsUpdate = true;
    });
  }
  put(i, r, l) {
    r.g.updateMatrixWorld(true);
    if (r.riding) r.bike.updateMatrixWorld(true);
    const girl = l.b === 'girl',
      bare = l.h === 'None' || l.h === 'Grad cap';
    for (const [j, o] of this.parts) {
      const show =
        j === 'bike'
          ? r.riding
          : j === 'chute'
            ? r.sky?.st === 3
            : j === 'long'
              ? girl
              : j === 'fringe'
                ? bare
                : j.startsWith('hat:')
                  ? j === 'hat:' + l.h
                  : true;
      o.setMatrixAt(
        i,
        !show
          ? this.z
          : girl && j === 'torso'
            ? this.m.copy(r.node[j].matrixWorld).multiply(this.slim)
            : r.node[j].matrixWorld,
      );
    }
  }
  hide(i) {
    for (const [, o] of this.parts) o.setMatrixAt(i, this.z);
  }
  done(any) {
    for (const [, o] of this.parts) {
      o.visible = any;
      o.instanceMatrix.needsUpdate = true;
    }
  }
}

export class Net {
  constructor(scene, player, ev) {
    this.scene = scene;
    this.p = player;
    this.ev = ev;
    this.who = new Map();
    this.state = 'off';
    this.now = 0;
    this.sent = '';
    this.next = 0;
    this.tries = 0;
    this.look = '';
    this.lookT = 0;
    this.sort = 0;
    this.tags = document.querySelector('#tags');
    this.url = /^http/.test(location.protocol)
      ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`
      : '';
    setInterval(() => {
      if (this.ws?.readyState === 1) this.ws.send('ping');
    }, 25000);
  }
  get able() {
    return !!this.url;
  }
  get on() {
    return this.state === 'on';
  }
  get count() {
    return this.on ? this.who.size + 1 : 1;
  }
  start() {
    if (!this.url || this.want) return;
    this.want = true;
    this.tries = 0;
    this.dial();
  }
  stop() {
    this.want = false;
    clearTimeout(this.again);
    const w = this.ws;
    this.ws = null;
    w?.close(1000);
    this.clear();
    this.state = 'off';
    this.ev.status();
  }
  dial() {
    if (!this.want) return;
    this.state = this.tries ? 'retry' : 'joining';
    this.ev.status();
    let w;
    try {
      w = new WebSocket(this.url);
    } catch {
      return this.lost();
    }
    this.ws = w;
    const t = setTimeout(() => w.close(), 12000);
    w.onopen = () => {
      this.look = JSON.stringify(this.ev.look());
      w.send(`["l",${this.look},"${this.ev.id}",${this.joined ? 0 : 1}]`);
      this.joined = true;
    };
    w.onmessage = (e) => {
      if (w !== this.ws || e.data === 'pong') return;
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m[0] === 'w') clearTimeout(t);
      this.get(m);
    };
    w.onclose = () => {
      clearTimeout(t);
      if (w === this.ws) this.lost();
    };
  }
  lost() {
    this.ws = null;
    this.clear();
    if (!this.want) return;
    this.state = 'retry';
    this.ev.status();
    this.again = setTimeout(
      () => this.dial(),
      Math.min(60000, 1500 * 2 ** this.tries++) * (0.7 + Math.random() * 0.6),
    );
  }
  clear() {
    for (const id of [...this.who.keys()]) this.drop(id);
    this.fig?.done(false);
  }
  get(m) {
    if (m[0] === 'w') {
      this.clear();
      this.id = m[1];
      this.server = m[2];
      this.max = m[3];
      this.name = m[5];
      this.tries = 0;
      this.state = 'on';
      this.sent = '';
      for (const [id, l, s] of m[4]) this.add(id, l, s);
      this.ev.status();
      this.ev.joined(this.server, this.count);
    } else if (m[0] === 'j') {
      this.add(m[1], m[2]);
      this.ev.status();
      this.ev.came(m[2].n);
    } else if (m[0] === 'l') {
      if (m[1] === this.id) this.name = m[2].n;
      const o = this.who.get(m[1]);
      if (o) {
        o.l = m[2];
        this.fig.look(o.i, o.l);
        o.r.setBody(o.l.b);
        this.label(o);
      }
    } else if (m[0] === 'c') {
      const o = this.who.get(m[1]);
      if (o) this.bubble(o.el.firstChild, m[2], o);
    } else if (m[0] === 'q') {
      this.drop(m[1]);
      this.ev.status();
    } else if (m[0] === 'p')
      for (const s of m[1]) {
        const o = this.who.get(s[0]);
        if (o) this.snap(o, s.slice(1));
      }
  }
  add(id, l, s) {
    if (id === this.id) return;
    if (this.who.has(id)) this.drop(id);
    this.fig ??= new Figures(this.scene);
    const i = this.fig.free.pop();
    if (i === undefined) return;
    const r = this.fig.rig(),
      el = document.createElement('div');
    el.className = 'tag pl';
    el.innerHTML = '<i class="bub"></i><span></span>';
    this.tags.append(el);
    const o = { id, i, l, r, el, q: [], em: 0, o: 0 };
    r.setBody(l.b);
    this.fig.look(i, l);
    this.label(o);
    this.who.set(id, o);
    if (s) this.snap(o, s);
  }
  drop(id) {
    const o = this.who.get(id);
    if (!o) return;
    o.el.remove();
    this.ev.web?.(o, null);
    this.fig.hide(o.i);
    this.fig.free.push(o.i);
    this.who.delete(id);
  }
  label(o) {
    const e = EMOTES[o.em];
    o.el.lastChild.textContent = e ? `${o.l.n} ${e[1]}` : o.l.n;
  }
  snap(o, s) {
    const t = performance.now() / 1000,
      l = o.q.at(-1);
    if (l && t - l.t > 0.4) o.q.push({ ...l, t: t - 0.1, v: 0 });
    o.q.push({
      t,
      x: s[0] / 100,
      y: s[1] / 100,
      z: s[2] / 100,
      f: s[3] / 100,
      v: s[4] / 10,
      fl: s[5],
      em: s[6],
      w: s.length > 9 ? [s[7] / 100, s[8] / 100, s[9] / 100] : null,
    });
    if (o.q.length > 30) o.q.shift();
  }
  /** Sends where you are (only when it changed), then moves and draws everyone else a quarter second behind, so steps stay smooth. */
  /** a chat bubble over a head; the length of time it stays grows with the message */
  bubble(b, text, o) {
    b.textContent = text;
    b.classList.add('on');
    clearTimeout(b.t);
    b.t = setTimeout(
      () => {
        b.classList.remove('on');
        if (o) o.talk = false;
      },
      Math.min(9, 4 + [...text].length / 15) * 1000,
    );
    if (o) o.talk = true;
  }
  chat(text) {
    const t = [...text.replace(/\s+/g, ' ').trim()].slice(0, 120).join(''),
      now = performance.now();
    if (!t) return 'empty';
    if (!this.on || this.ws?.readyState !== 1) return 'offline';
    if (now - (this.chatT || 0) < 2000) return 'slow';
    this.chatT = now;
    this.ws.send(JSON.stringify(['c', t]));
    this.me ??= Object.assign(document.createElement('div'), {
      className: 'tag pl me',
      innerHTML: '<i class="bub"></i>',
    });
    if (!this.me.isConnected) this.tags.append(this.me);
    this.bubble(this.me.firstChild, t);
    return 'ok';
  }
  update(dt, t, cam) {
    if (this.me?.firstChild.classList.contains('on')) {
      const P = this.p,
        V = (this.V ??= new THREE.Vector3());
      V.set(P.pos.x, P.y + (P.riding ? 2.25 : 2.1), P.pos.z);
      V.project(cam);
      this.me.style.opacity = V.z < 1 ? 1 : 0;
      this.me.style.transform = `translate(-50%,-100%) translate(${(((V.x + 1) / 2) * innerWidth).toFixed(1)}px,${(((1 - V.y) / 2) * innerHeight).toFixed(1)}px)`;
    }
    const P = this.p,
      now = performance.now() / 1000;
    if (this.on && now >= this.next) {
      this.next = now + 0.1;
      const f = Math.atan2(Math.sin(P.face), Math.cos(P.face)),
        s = JSON.stringify([
          'p',
          ...[P.pos.x * 100, P.y * 100, P.pos.z * 100, f * 100, P.speed * 10].map(Math.round),
          (P.riding ? 1 : 0) | (P.ground ? 0 : 2) | (P.sky ? P.sky.st << 2 : 0),
          P.emote || 0,
          ...(P.swing ? [P.swing.a.x * 100, P.swing.a.y * 100, P.swing.a.z * 100].map(Math.round) : []),
        ]);
      if (s !== this.sent && this.ws?.readyState === 1) {
        this.sent = s;
        this.ws.send(s);
      }
      if (now > this.lookT) {
        this.lookT = now + 1;
        const l = JSON.stringify(this.ev.look());
        if (l !== this.look) {
          this.look = l;
          this.ws.send(`["l",${l}]`);
        }
      }
    }
    if (!this.who.size) {
      if (this.fig && this.shown) {
        this.fig.done(false);
        this.shown = false;
      }
      return;
    }
    const V = (this.V ??= new THREE.Vector3()),
      at = now - DELAY;
    this.shown = true;
    for (const o of this.who.values()) {
      const Q = o.q;
      if (!Q.length) continue;
      while (Q.length > 2 && Q[1].t <= at) Q.shift();
      const a = Q[0],
        b = Q[1] || a,
        k = b === a ? 1 : clamp((at - a.t) / (b.t - a.t || 1), 0, 1),
        r = o.r,
        jump = Math.hypot(b.x - a.x, b.z - a.z) > 9,
        K = jump ? (k < 1 ? 0 : 1) : k,
        x = lerp(a.x, b.x, K),
        z = lerp(a.z, b.z, K),
        y = lerp(a.y, b.y, K),
        real = o.seen ? Math.hypot(x - r.pos.x, z - r.pos.z) : 0,
        n = k < 1 ? a : b,
        ff = a.f + angDiff(a.f, b.f) * K;
      const tr = o.seen && dt > 0 ? angDiff(r.face, ff) / dt : 0;
      r.pos.set(x, y, z);
      r.y = y;
      r.face = ff;
      r.riding = !!(n.fl & 1);
      r.ground = !(n.fl & 2);
      const st = n.fl >> 2;
      r.sky = st ? (r.sky?.st === st ? r.sky : { st, t: 0 }) : null;
      if (r.sky) r.sky.t += dt;
      r.speed = lerp(a.v, b.v, K);
      r.lean += ((r.riding ? -tr * r.speed * 0.025 : 0) - r.lean) * Math.min(1, dt * 7);
      r.lean = clamp(r.lean, -0.5, 0.5);
      if (n.em !== o.em) {
        o.em = n.em;
        r.emT = 0;
        this.label(o);
      }
      r.emote = n.em;
      r.emT += dt;
      o.seen = true;
      r.flying = !!n.w || (!r.ground && r.speed > 9 && !st);
      this.ev.web?.(o, n.w ? (this.W ??= new THREE.Vector3()).set(...n.w) : null);
      r.animate(dt, real > 3 ? 0 : real, t + o.id);
      this.fig.put(o.i, r, o.l);
      V.set(x, y + (r.emote === 4 ? 1.35 : r.riding ? 2.25 : 2.1), z);
      const d = V.distanceTo(cam.position);
      V.project(cam);
      o.d = d;
      o.sx = ((V.x + 1) / 2) * innerWidth;
      o.sy = ((1 - V.y) / 2) * innerHeight;
      const to = V.z < 1 && d < 60 && !o.under ? Math.min(1, (60 - d) / 15) : 0;
      o.o += (to - o.o) * Math.min(1, dt * 8 + (dt ? 0 : 1));
      if (o.o > 0.02) {
        o.el.style.opacity = o.o.toFixed(2);
        o.el.style.transform = `translate(-50%,-100%) translate(${o.sx.toFixed(1)}px,${o.sy.toFixed(1)}px) scale(${clamp(1.12 - d / 90, 0.6, 1).toFixed(2)})`;
        o.vis = true;
      } else if (o.vis) {
        o.vis = false;
        o.el.style.opacity = 0;
      }
    }
    this.fig.done(true);
    if (--this.sort > 0) return;
    this.sort = 8;
    const on = [];
    for (const o of [...this.who.values()].filter((q) => q.seen).sort((a, b) => a.d - b.d)) {
      const w = (o.el.lastChild.textContent.length * 8.4 + 22) / 2;
      o.under = !o.talk && on.some((q) => Math.abs(q[0] - o.sx) < q[2] + w && Math.abs(q[1] - o.sy) < 27);
      if (!o.under) on.push([o.sx, o.sy, w]);
    } // in a crowd the nearest names win
  }
}
