// Skydive: up from wherever you stand, freefall, parachute, and always a landing on ground you can walk on.
import * as THREE from 'three';
import { height, hollow, collide, clamp, damp, angDiff, X0, X1, Z0, Z1 } from './util.js';

const N = 1024,
  HALF = 320,
  LOW = -200,
  SPAN = 450,
  UP = 380,
  OPEN = 95;
/** Height of the highest built surface at every point around you: one top-down render of the building meshes, read back once per jump. */
export class Tops {
  constructor(renderer, scene, mat) {
    this.r = renderer;
    this.scene = scene;
    scene.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.kind) o.layers.enable(3);
    });
    this.cam = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 0.1, SPAN);
    this.cam.layers.set(3);
    this.cam.up.set(0, 0, -1);
    this.rt = new THREE.WebGLRenderTarget(N, N, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    this.px = new Uint8Array(N * N * 4);
    this.x = this.z = 1e9;
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      blending: THREE.NoBlending,
      vertexShader:
        'varying float h; void main(){ vec4 w=modelMatrix*vec4(position,1.); h=w.y; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying float h; void main(){ float v=clamp((h-(${LOW}.))/${SPAN}.,0.,.999)*255.; float a=floor(v), b=floor((v-a)*255.); gl_FragColor=vec4(a/255.,b/255.,1.,1.); }`,
    });
  }
  make(x, z) {
    const r = this.r,
      s = this.scene,
      au = r.shadowMap.autoUpdate,
      rt = r.getRenderTarget(),
      bg = s.background,
      c = new THREE.Color(),
      ca = r.getClearAlpha();
    r.getClearColor(c);
    this.x = x;
    this.z = z;
    this.cam.position.set(x, LOW + SPAN, z);
    this.cam.lookAt(x, 0, z);
    this.cam.updateMatrixWorld();
    s.overrideMaterial = this.mat;
    r.shadowMap.autoUpdate = false;
    s.background = null;
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(s, this.cam);
    r.readRenderTargetPixels(this.rt, 0, 0, N, N, this.px);
    r.setRenderTarget(rt);
    r.setClearColor(c, ca);
    s.background = bg;
    r.shadowMap.autoUpdate = au;
    s.overrideMaterial = null;
  }
  near(x, z) {
    if (Math.abs(x - this.x) > HALF - 60 || Math.abs(z - this.z) > HALF - 60) this.make(x, z);
  }
  built(x, z) {
    const i = Math.floor(((x - this.x + HALF) / (2 * HALF)) * N),
      j = Math.floor(((this.z + HALF - z) / (2 * HALF)) * N);
    if (i < 0 || j < 0 || i >= N || j >= N) return LOW;
    const k = (j * N + i) * 4;
    return this.px[k + 2] ? LOW + ((this.px[k] + this.px[k + 1] / 255) / 255) * SPAN : LOW;
  }
  /** The first thing you would touch coming down here. */
  top(x, z) {
    return Math.max(this.built(x, z), height(x, z));
  }
  /** Ground level if you can stand here in the open, otherwise null. */
  open(x, z) {
    const t = this.top(x, z),
      y = height(x, z, t + 0.3);
    if (t - y > 0.4 || hollow(x, z, y) || collide({ x, z }, y, 0.45)) return null;
    return y;
  }
  roomy(x, z) {
    const y = this.open(x, z);
    if (y === null) return false;
    for (let a = 0; a < 8; a++) {
      const X = x + Math.sin(a * 0.785) * 2,
        Z = z + Math.cos(a * 0.785) * 2,
        q = this.open(X, Z);
      if (q === null || Math.abs(q - y) > 0.9) return false;
    }
    return true;
  }
  nearest(x, z) {
    for (let r = 1.5; r < 240; r += r < 30 ? 1.5 : 4) {
      const n = Math.max(8, Math.round(r * 2));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832,
          X = x + Math.sin(a) * r,
          Z = z + Math.cos(a) * r;
        if (X > X0 + 20 && X < X1 - 20 && Z > Z0 + 20 && Z < Z1 - 20 && this.roomy(X, Z)) return [X, Z];
      }
    }
    return null;
  }
}

/** Starts a jump. st: 1 going up, 2 freefall, 3 parachute. */
export function launch(p, tops) {
  tops.make(p.pos.x, p.pos.z);
  if (p.riding) {
    p.riding = false;
    p.parkBike(p.pos.x, p.pos.z, p.face, p.y);
  }
  p.emote = 0;
  p.home = p.air && p.safe ? [...p.safe] : [p.pos.x, p.pos.z, p.y];
  if (p.air) {
    p.webs.letGo(false);
    p.air = null;
  }
  p.sky = { st: 1, t: 0, y0: p.y, vx: 0, vz: 0, vy: 0, b: 0, alt: 0 };
  p.ground = false;
  p.speed = 0;
  p.pitch = 0.5;
}

export function fly(p, tops, dt, inp, ev) {
  const s = p.sky;
  s.t += dt;
  let { x, z } = p.pos;
  tops.near(x, z);
  if (s.st === 1) {
    const k = Math.min(1, s.t / 2.6),
      y = s.y0 + UP * (1 - Math.pow(1 - k, 2.4));
    p.y = y;
    if (k >= 1) {
      s.st = 2;
      s.t = 0;
      s.vy = 0;
      ev('free');
    }
  } else {
    let ix = inp.x,
      iz = inp.z;
    const l = Math.hypot(ix, iz);
    if (l > 1) {
      ix /= l;
      iz /= l;
    }
    const on = l > 0.05 && !s.go,
      want = on ? Math.atan2(ix, iz) + p.yaw : p.face,
      turn = angDiff(p.face, want),
      max = s.st === 2 ? 3.2 : 1.9;
    p.face += clamp(turn * 3, -max, max) * dt;
    p.lean = damp(p.lean, on ? clamp(-turn, -1, 1) * 0.45 : 0, 4, dt);
    const top = s.st === 2 ? (on ? 26 : 0) : on ? 12 : 4.5;
    let vx = Math.sin(p.face) * top,
      vz = Math.cos(p.face) * top;
    if (s.go) {
      const dx = s.go[0] - x,
        dz = s.go[1] - z,
        d = Math.hypot(dx, dz);
      if (d > 0.4) {
        const v = Math.min(13, d * 1.8 + 0.8);
        vx = (dx / d) * v;
        vz = (dz / d) * v;
        p.face += angDiff(p.face, Math.atan2(dx, dz)) * Math.min(1, dt * 4);
      } else vx = vz = 0;
    }
    s.vx = damp(s.vx, vx, s.go ? 5 : 1.6, dt);
    s.vz = damp(s.vz, vz, s.go ? 5 : 1.6, dt);
    if (s.go && !vx && !vz) s.vx = s.vz = 0;
    const alt = (s.alt = p.y - tops.top(x, z));
    s.vy = damp(
      s.vy,
      s.st === 2 ? (inp.run ? -44 : -31) : alt < 5 ? -3.4 : inp.run ? -13 : -6.6,
      s.st === 2 ? 0.75 : 2.2,
      dt,
    );
    if (s.st === 2 && (alt < OPEN || (inp.jump && s.t > 0.5))) {
      s.st = 3;
      s.t = 0;
      ev('chute');
    }
    const n = Math.max(1, Math.ceil((Math.hypot(s.vx, s.vz) * dt) / 0.5));
    for (let i = 0; i < n; i++)
      for (const [a, b] of [
        [(s.vx * dt) / n, 0],
        [0, (s.vz * dt) / n],
      ]) {
        const X = clamp(x + a, X0 + 20, X1 - 20),
          Z = clamp(z + b, Z0 + 20, Z1 - 20);
        if (tops.top(X, Z) > p.y + 0.35) {
          if (s.go) s.vy = Math.max(s.vy, 7);
          continue;
        }
        x = X;
        z = Z;
      } // walls stop you; on the way off a roof you hop over them
    p.y += s.vy * dt;
    const t = tops.top(x, z);
    if (p.y <= t) {
      const y = tops.open(x, z),
        done = y !== null && (!s.go || Math.hypot(s.go[0] - x, s.go[1] - z) < 1.2 || tops.roomy(x, z));
      if (done) {
        p.pos.set(x, y, z);
        p.y = y;
        p.sky = null;
        p.ground = true;
        p.vy = 0;
        p.speed = 0;
        p.lean = 0;
        p.safe = p.free = p.pit = p.lip = null;
        p.off = y;
        p.cy = undefined;
        ev('land');
        return;
      }
      p.y = t;
      s.vy = 7.5;
      s.b++;
      s.go = tops.nearest(x, z) || p.home;
      if (s.b === 1) ev('roof');
      if (s.b > 14) {
        const [X, Z] = s.go;
        p.place(X, Z, p.face);
        p.sky = null;
        ev('land');
        return;
      }
    }
  }
  p.pos.set(x, p.y, z);
  p.speed = Math.min(39, Math.hypot(s.vx, s.vz));
}

/** The parachute: a curved ram-air canopy and its lines, hanging over the figure's shoulders. */
export function makeChute() {
  const g = new THREE.Group(),
    red = new THREE.MeshLambertMaterial({ color: '#c4122f' }),
    white = new THREE.MeshLambertMaterial({ color: '#f1ede4' }),
    line = new THREE.MeshLambertMaterial({ color: '#e8e6e0' }),
    put = (geo, m, x, y, z, rz = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.z = rz;
      o.castShadow = true;
      g.add(o);
      return o;
    };
  const R = 3.9,
    C = 9,
    P = (a) => [Math.sin(a) * R, 2.1 + Math.cos(a) * R];
  for (let i = 0; i < C; i++) {
    const a = (i - (C - 1) / 2) * 0.2,
      [x, y] = P(a);
    const o = put(new THREE.BoxGeometry(0.8, 0.2, 2.1), i % 2 ? white : red, x, y, -0.1, -a);
    o.rotation.x = 0.1;
  }
  const A = new THREE.Vector3(),
    B = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  for (const s of [-1, 1])
    for (const a of [0.12, 0.42, 0.8])
      for (const z of [-0.95, 0.75]) {
        const [x, y] = P(a * s);
        A.set(s * 0.2, 1.75, 0);
        B.set(x, y - 0.1, z);
        const l = A.distanceTo(B),
          o = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, l, 4), line);
        o.position.copy(A).add(B).multiplyScalar(0.5);
        o.quaternion.setFromUnitVectors(up, B.clone().sub(A).normalize());
        g.add(o);
      }
  g.visible = false;
  return g;
}
