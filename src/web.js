// The web slinger: aim at a building or a tree, fire a line, swing on it, and fire again in mid-air.
// While you are off the normal ground the figure is moved by the small physics step below, against the real building geometry,
// so you can hang under a roof, bounce off a wall or stand on top. Collision data is built per building, only near you, and only once you have the tool out.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { height, hollow, collide, clamp, damp, angDiff, toUV, X0, X1, Z0, Z1 } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  RANGE = 85,
  G = 15,
  R = 0.3,
  FEET = 0.34,
  HEAD = 1.4,
  UP = V(0, 1, 0);

/** Everything a web can stick to and a body can bump into. */
export class Solids {
  constructor(scene, world) {
    this.L = [];
    this.near = [];
    this.world = world;
    this.box = new THREE.Box3();
    this.hit = V();
    this.ray = new THREE.Ray();
    scene.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.kind) {
        o.updateMatrixWorld();
        const s =
          o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere);
        this.L.push({ o, c: s.center.clone().applyMatrix4(o.matrixWorld), r: s.radius, bvh: null });
      }
    });
  }
  make(e) {
    // leaves are left out: they are soft
    const g = e.o.geometry,
      p = g.attributes.position.array,
      k = g.attributes.kind.array,
      m = e.o.matrixWorld,
      id = m.elements[0] === 1 && !m.elements[12] && !m.elements[13] && !m.elements[14],
      out = new Float32Array(p.length);
    let n = 0;
    const v = V();
    for (let i = 0, t = 0; i < p.length; i += 9, t += 3) {
      if (k[t] === 5) continue;
      if (id) for (let j = 0; j < 9; j++) out[n++] = p[i + j];
      else
        for (let j = 0; j < 9; j += 3) {
          v.fromArray(p, i + j).applyMatrix4(m);
          out[n++] = v.x;
          out[n++] = v.y;
          out[n++] = v.z;
        }
    }
    if (!n) {
      e.bvh = 0;
      return;
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.BufferAttribute(out.slice(0, n), 3));
    e.bvh = new MeshBVH(q, { maxLeafSize: 8 });
    e.b = q.boundingBox || (q.computeBoundingBox(), q.boundingBox);
  }
  /** Keeps the list of nearby buildings, building at most one a frame unless `now`. */
  look(P, now) {
    let done = 0;
    this.near.length = 0;
    for (const e of this.L) {
      const d = P.distanceTo(e.c) - e.r;
      if (d > RANGE + 45) continue;
      if (e.bvh === null) {
        if (!now && done) continue;
        this.make(e);
        done++;
      }
      if (e.bvh) this.near.push(e);
    }
  }
  /** First thing along a ray: { p, n, d } or null. The ground stops a ray but is not something to hang from. */
  cast(o, d, max) {
    let best = max,
      n = null;
    const r = this.ray;
    r.origin.copy(o);
    r.direction.copy(d);
    for (const e of this.near) {
      if (!r.intersectBox(e.b, this.hit) && !e.b.containsPoint(o)) continue;
      const h = e.bvh.raycastFirst(r, THREE.DoubleSide, 0, best);
      if (h && h.distance < best) {
        best = h.distance;
        n = (n || V()).copy(h.face.normal);
      }
    }
    const T = this.world.treeGrid;
    if (T) {
      const seen = new Set();
      for (let s = 0; s < best; s += 6) {
        const cx = Math.floor((o.x + d.x * s) / 12),
          cz = Math.floor((o.z + d.z * s) / 12);
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++) {
            const k = (cx + i) * 8192 + cz + j;
            if (seen.has(k)) continue;
            seen.add(k);
            const L = T.get(k);
            if (L)
              for (const t of L) {
                const ex = t[0] - o.x,
                  ez = t[2] - o.z,
                  dd = d.x * d.x + d.z * d.z;
                if (dd < 1e-6) continue;
                const q = (ex * d.x + ez * d.z) / dd;
                if (q < 1 || q > best) continue;
                const y = o.y + d.y * q - t[1],
                  w = Math.hypot(ex - d.x * q, ez - d.z * q);
                if (y > t[3] * 0.25 && y < t[3] * 0.97 && w < Math.max(0.35, t[4] * 0.3 * (1.1 - y / t[3]))) {
                  best = q;
                  n = (n || V()).copy(d).negate();
                }
              }
          }
      }
    }
    if (!n) return null;
    const p = o.clone().addScaledVector(d, best);
    for (let s = 2; s < best - 1; s += 1.5) {
      const y = o.y + d.y * s;
      if (y < 60 && y < height(o.x + d.x * s, o.z + d.z * s, y + 0.5) - 0.3) return null;
    }
    if (n.dot(d) > 0) n.negate();
    return { p, n, d: best };
  }
  /** Pushes a ball out of the geometry. Calls back with the way out for every contact. */
  push(c, r, f) {
    const b = this.box,
      q = this.hit;
    for (const e of this.near) {
      b.min.set(c.x - r, c.y - r, c.z - r);
      b.max.set(c.x + r, c.y + r, c.z + r);
      if (!b.intersectsBox(e.b)) continue;
      e.bvh.shapecast({
        intersectsBounds: (x) => x.intersectsBox(b),
        intersectsTriangle: (t) => {
          t.closestPointToPoint(c, q);
          const dx = c.x - q.x,
            dy = c.y - q.y,
            dz = c.z - q.z,
            l = Math.hypot(dx, dy, dz);
          if (l >= r || l < 1e-6) return false;
          const k = (r - l) / l;
          f(dx * k, dy * k, dz * k, dx / l, dy / l, dz / l);
          b.min.set(c.x - r, c.y - r, c.z - r);
          b.max.set(c.x + r, c.y + r, c.z + r);
          return false;
        },
      });
    }
  }
}

// ---------------------------------------------------------------- what a web looks like
const SEG = 48;
let RG, RM, SM, SGm;
function parts() {
  if (RG) return;
  const p = [],
    ix = [];
  for (let s = 0; s < 3; s++)
    for (let i = 0; i <= SEG; i++)
      for (let k = 0; k < 3; k++) {
        p.push(i / SEG, k * 2.0944, s * 2.0944);
        if (i < SEG) {
          const a = (s * (SEG + 1) + i) * 3 + k,
            b = (s * (SEG + 1) + i) * 3 + ((k + 1) % 3);
          ix.push(a, b, a + 3, b, b + 3, a + 3);
        }
      }
  RG = new THREE.BufferGeometry();
  RG.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  RG.setIndex(ix);
  // three strands twisted together; loose and wavy while it flies out, then it snaps tight
  RM = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      A: { value: V() },
      B: { value: V() },
      uK: { value: 0 },
      uT: { value: 0 },
      uF: { value: 1 },
      uS: { value: 0 },
      uL: { value: new THREE.Color(1, 1, 1) },
    },
    vertexShader: `uniform vec3 A,B; uniform float uK,uT,uS; varying float vL; varying vec3 vN;
    void main(){ float t=position.x*uK; vec3 d=B-A; float L=length(d); d/=max(L,.001); vec3 s=normalize(cross(d,abs(d.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.))), u=cross(s,d); float loose=1.-smoothstep(.0,.28,uT); float along=t*L;
      vec3 c=A+d*along; float env=sin(min(t/max(uK,.01),1.)*3.1416); c+=(s*sin(along*1.7-uT*38.)+u*cos(along*1.4-uT*33.))*loose*env*.42; c+=s*sin(along*.9+uT*46.)*exp(-uT*7.)*env*.16; c.y-=uS*env*L*.12;
      float tw=along*5.+position.z; float rad=.011+.05*loose+.035*smoothstep(.93,1.,t)+.012*(1.-smoothstep(0.,.03,t)); vec3 o=s*cos(tw)+u*sin(tw); c+=o*rad; float dist=length(cameraPosition-c); float w=max(.0075,dist*.00075); vec3 n=s*cos(position.y)+u*sin(position.y); vN=n; vL=.72+.28*sin(along*9.+position.z*2.); gl_Position=projectionMatrix*viewMatrix*vec4(c+n*w,1.); }`,
    fragmentShader: `uniform float uF; uniform vec3 uL; varying float vL; varying vec3 vN; void main(){ float l=.62+.38*max(0.,normalize(vN).y); gl_FragColor=vec4(uL*vec3(.95,.97,1.)*l*vL*1.12,uF);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  // the splat where it lands: spokes with sagging threads between them
  SGm = new THREE.PlaneGeometry(1, 1);
  SM = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
    uniforms: {
      uT: { value: 0 },
      uF: { value: 1 },
      uR: { value: 0 },
      uL: { value: new THREE.Color(1, 1, 1) },
    },
    vertexShader:
      'varying vec2 u; void main(){ u=(uv-.5)*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT,uF,uR; uniform vec3 uL; varying vec2 u; void main(){ float r=length(u), N=11., a=(atan(u.y,u.x)+3.1416)/6.2832*N+uR, i=floor(a), f=fract(a); float h=fract(sin(mod(i,N)*12.9+uR*7.)*43758.5), h2=fract(sin(mod(i+1.,N)*12.9+uR*7.)*43758.5); float len=mix(.62+.38*h,.62+.38*h2,f)*smoothstep(0.,.13,uT); float w=fwidth(r)*1.1+.006; float sp=1.-smoothstep(w,w*2.,min(f,1.-f)*r*6.2832/N); sp*=step(r,mix(.62+.38*h,.62+.38*h2,step(.5,f))*smoothstep(0.,.13,uT)); float sag=r*(1.+.20*sin(f*3.1416)); float q=pow(sag,.72)*6.5; float ri=1.-smoothstep(w*3.,w*6.,abs(fract(q)-.5)*1.); ri*=step(sag,len)*step(.1,r); float core=1.-smoothstep(.05,.13,r); float al=clamp(max(max(sp,ri*.8),core),0.,1.)*uF; if(al<.02) discard; gl_FragColor=vec4(uL*vec3(.95,.97,1.),al*.95);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
}
export class Line {
  constructor(scene) {
    parts();
    this.m = new THREE.Mesh(RG, RM.clone());
    this.s = new THREE.Mesh(SGm, SM.clone());
    this.m.frustumCulled = false;
    this.m.renderOrder = 5;
    this.s.renderOrder = 4;
    this.m.visible = this.s.visible = false;
    scene.add(this.m, this.s);
    this.live = false;
    this.end = V();
    this.far = 1;
  }
  fire(from, to, n) {
    this.live = true;
    this.t = 0;
    this.cut = -1;
    const u = this.m.material.uniforms;
    u.A.value.copy(from);
    u.B.value.copy(to);
    u.uF.value = 1;
    u.uS.value = 0;
    this.end.copy(to);
    this.far = Math.max(0.05, Math.min(0.16, from.distanceTo(to) / 420));
    this.s.position.copy(to).addScaledVector(n, 0.02);
    this.s.lookAt(to.x + n.x, to.y + n.y, to.z + n.z);
    this.s.scale.setScalar(1.25 + Math.random() * 0.4);
    this.s.material.uniforms.uR.value = Math.random() * 6;
    this.s.visible = false;
  }
  drop() {
    if (this.live && this.cut < 0) this.cut = 0;
  }
  update(dt, from, light) {
    if (!this.live) {
      this.m.visible = this.s.visible = false;
      return;
    }
    this.t += dt;
    const u = this.m.material.uniforms,
      q = this.s.material.uniforms;
    u.uT.value = this.t;
    u.uK.value = Math.min(1, this.t / this.far);
    this.m.visible = true;
    u.uL.value.copy(light);
    q.uL.value.copy(light);
    const at = this.t - this.far;
    this.s.visible = at > 0;
    q.uT.value = Math.max(0, at);
    if (this.cut < 0) {
      if (from) u.A.value.copy(from);
    } else {
      this.cut += dt;
      const A = u.A.value;
      A.y -= dt * (2 + this.cut * 9);
      A.x += (this.end.x - A.x) * dt * 0.8;
      A.z += (this.end.z - A.z) * dt * 0.8;
      u.uS.value = Math.min(1, this.cut * 2);
      const f = clamp(1.4 - this.cut, 0, 1);
      u.uF.value = f;
      q.uF.value = f;
      if (f <= 0) this.live = false;
      return;
    }
    u.uF.value = q.uF.value = 1;
  }
}

/** The tool itself, and every line drawn for you and for other players. */
export class Webs {
  constructor(scene, world, player, ev) {
    this.scene = scene;
    this.world = world;
    this.p = player;
    this.ev = ev;
    this.on = false;
    this.at = null;
    this.lines = []; // at: where the cursor points when the mouse is not captured, otherwise the middle of the view
    this.light = new THREE.Color(1, 1, 1);
    this.hand = 1;
    this.f = 0;
    this.aim = null;
    this.o = V();
    this.d = V();
    this.h = V();
    player.webs = this;
  }
  gear() {
    // a small launcher on each wrist
    if (this.kit) return;
    const dk = new THREE.MeshLambertMaterial({ color: '#23272b' }),
      al = new THREE.MeshLambertMaterial({ color: '#b9c0c4' }),
      red = new THREE.MeshLambertMaterial({ color: '#c4122f', emissive: '#c4122f', emissiveIntensity: 0.55 });
    this.kit = [];
    for (const a of [this.p.aL, this.p.aR]) {
      const g = new THREE.Group(),
        add = (geo, m, x, y, z, rx = 0) => {
          const o = new THREE.Mesh(geo, m);
          o.position.set(x, y, z);
          o.rotation.x = rx;
          o.castShadow = true;
          g.add(o);
          return o;
        };
      add(new THREE.CylinderGeometry(0.061, 0.057, 0.085, 12), dk, 0, -0.185, 0);
      add(new THREE.TorusGeometry(0.06, 0.007, 6, 16), al, 0, -0.148, 0, Math.PI / 2);
      add(new THREE.TorusGeometry(0.057, 0.007, 6, 16), al, 0, -0.223, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(0.05, 0.075, 0.026), al, 0, -0.185, 0.062);
      add(new THREE.CylinderGeometry(0.009, 0.012, 0.05, 8), dk, 0, -0.235, 0.064);
      add(new THREE.SphereGeometry(0.009, 8, 6), red, 0, -0.17, 0.077);
      a.k.add(g);
      this.kit.push(g);
    }
  }
  equip(on = !this.on) {
    this.on = on;
    if (on) {
      this.gear();
      this.solids ??= new Solids(this.scene, this.world);
      this.solids.look(this.p.pos, false);
      if (this.p.riding) this.p.toggleBike();
    } else {
      this.aim = null;
      if (this.p.air?.rope) this.letGo(false);
    }
    this.kit?.forEach((g) => (g.visible = on));
  }
  wrist(p, hand, out) {
    const a = hand > 0 ? p.aR : p.aL;
    out.set(0, -0.27, 0.03);
    a.k.updateWorldMatrix(true, false);
    return out.applyMatrix4(a.k.matrixWorld);
  }
  /** Where a shot would land: the centre of the view, with a little help when it narrowly misses. */
  find() {
    const c = this.p.cam,
      s = this.solids,
      o = this.o.copy(c.position);
    c.updateMatrixWorld();
    const e = c.matrixWorld.elements,
      f = this.at
        ? this.d.set(this.at[0], this.at[1], 0.5).unproject(c).sub(c.position).normalize()
        : this.d.set(-e[8], -e[9], -e[10]),
      rx = V(e[0], e[1], e[2]),
      uy = V(e[4], e[5], e[6]),
      P = this.p.pos,
      skip = Math.max(0, f.x * (P.x - o.x) + f.y * (this.p.y + 1.2 - o.y) + f.z * (P.z - o.z));
    const q = V(),
      st = V();
    for (const [a, b] of [
      [0, 0],
      [0, 0.03],
      [-0.035, 0.02],
      [0.035, 0.02],
      [0, 0.075],
      [-0.08, 0.05],
      [0.08, 0.05],
    ]) {
      q.copy(f).addScaledVector(rx, a).addScaledVector(uy, b).normalize();
      st.copy(o).addScaledVector(q, skip);
      const h = s.cast(st, q, RANGE);
      if (
        h &&
        Math.hypot(h.p.x - P.x, h.p.y - this.p.y - 1.2, h.p.z - P.z) < RANGE &&
        Math.hypot(h.p.x - P.x, h.p.y - this.p.y - 1.2, h.p.z - P.z) > 1.6
      )
        return h;
    }
    return null;
  }
  shoot() {
    const p = this.p;
    if (!this.on) return 'off';
    if (p.riding) return 'bike';
    if (p.sky && p.sky.st === 1) return 'sky';
    this.solids.look(p.pos, true);
    const h = this.find();
    if (!h) {
      this.ev('miss');
      return 'miss';
    }
    if (p.sky) {
      p.air = { v: V(p.sky.vx, p.sky.vy, p.sky.vz), t: 0 };
      p.sky = null;
    }
    if (!p.air) {
      const s = p.speed;
      p.air = { v: V(Math.sin(p.face) * s, p.ground ? 0 : p.vy, Math.cos(p.face) * s), t: 0 };
    }
    p.emote = 0;
    p.ground = false;
    this.line?.drop();
    this.hand = -this.hand;
    const from = this.wrist(p, this.hand, this.h),
      A = p.air,
      L = Math.hypot(h.p.x - p.pos.x, h.p.y - p.y - HEAD, h.p.z - p.pos.z),
      up = h.p.y - p.y;
    this.line = this.free();
    this.line.fire(from, h.p, h.n);
    A.rope = { a: h.p, L, n: h.n, zip: up < 4.5 || L > up * 3.2, t: 0 };
    A.surf = false;
    const k = 1 / L;
    A.v.x += (h.p.x - p.pos.x) * k * 4.5;
    A.v.z += (h.p.z - p.pos.z) * k * 4.5;
    A.v.y = Math.max(A.v.y, up > 3 ? 5.4 : 2.5);
    p.swing = { a: h.p, hand: this.hand };
    this.ev('shoot');
    return 'ok';
  }
  letGo(hop = true) {
    const p = this.p,
      A = p.air;
    if (!A?.rope) return;
    A.rope = null;
    p.swing = null;
    this.line?.drop();
    if (hop) {
      const s = Math.hypot(A.v.x, A.v.z);
      A.v.x *= 1.06;
      A.v.z *= 1.06;
      A.v.y = Math.max(A.v.y + 3.2, 4.4);
      if (s > 41) A.v.multiplyScalar(41 / s);
      this.ev('go');
    }
  }
  free() {
    let l = this.lines.find((q) => !q.live);
    if (!l) this.lines.push((l = new Line(this.scene)));
    return l;
  }
  /** Clears your own line at once, for teleports and rescues. */
  clear() {
    if (this.line) {
      this.line.live = false;
      this.line.m.visible = this.line.s.visible = false;
      this.line = null;
    }
  }
  frame(dt, sun) {
    this.light.copy(sun.color).lerp(UPC, 0.55);
    if (this.on) {
      if (++this.f % 4 === 0) this.solids.look(this.p.pos, false);
      if (this.f % 3 === 0 && !this.p.riding && !(this.p.sky?.st === 1)) this.aim = this.find();
      else if (this.p.riding) this.aim = null;
    }
    for (const l of this.lines)
      if (l.live || l.m.visible)
        l.update(
          dt,
          l === this.line && l.cut < 0
            ? this.wrist(this.p, this.hand, this.h)
            : l.own
              ? this.wrist(l.own, l.hand, this.h)
              : null,
          this.light,
        );
  }
  /** Another player's line: `a` is where it is stuck, or null. */
  other(o, a) {
    const r = o.r;
    if (a) {
      if (!o.web || o.web.end.distanceTo(a) > 0.3) {
        o.web?.drop();
        if (o.web) o.web.own = null;
        o.wh = -(o.wh || 1);
        const l = (o.web = this.free());
        l.own = r;
        l.hand = o.wh;
        r.swing = { a: a.clone(), hand: o.wh };
        l.fire(
          this.wrist(r, o.wh, this.h),
          a,
          this.d.set(r.pos.x - a.x, r.pos.y - a.y, r.pos.z - a.z).normalize(),
        );
      }
    } else if (o.web) {
      o.web.drop();
      o.web.own = null;
      o.web = null;
      r.swing = null;
    }
  }
}
const UPC = new THREE.Color(1, 1, 1);

/** One frame of being in the air, on a line, or on a roof. Hands back to normal walking as soon as you are on ordinary ground. */
export function airStep(p, dt, inp) {
  const A = p.air,
    v = A.v,
    W = p.webs,
    S = W.solids,
    rope = A.rope,
    c = (p._c ??= V());
  A.t += dt;
  if (W.f % 2 === 0) S.look(p.pos, false);
  let ix = inp.x,
    iz = inp.z;
  const l = Math.hypot(ix, iz);
  if (l > 1) {
    ix /= l;
    iz /= l;
  }
  const mv = l > 0.05,
    want = mv ? Math.atan2(ix, iz) + p.yaw : p.face,
    wx = mv ? Math.sin(want) : 0,
    wz = mv ? Math.cos(want) : 0;
  if (inp.jump) {
    if (rope) W.letGo(true);
    else if (A.surf || A.coy > 0) {
      v.y = 6.2;
      A.surf = false;
      A.coy = 0;
    }
  }
  A.coy = A.surf ? 0.12 : (A.coy || 0) - dt;
  const R0 = A.rope;
  if (R0) R0.t += dt;
  const n = clamp(Math.ceil((v.length() * dt) / 0.16), 1, 10),
    h = dt / n;
  let surf = false,
    floor = false,
    bump = 0;
  let { x, z } = p.pos,
    y = p.y;
  for (let i = 0; i < n; i++) {
    v.y -= (R0 ? G * 0.92 : v.y > 0 ? G : G * 1.12) * h;
    if (A.surf && !R0) {
      const sp = inp.run ? 7.6 : 3.6;
      v.x = damp(v.x, wx * sp, 11, h);
      v.z = damp(v.z, wz * sp, 11, h);
    } else if (mv) {
      const k = R0 ? 8.5 : 7,
        s = v.x * wx + v.z * wz;
      if (R0 || s < 13) {
        v.x += wx * k * h;
        v.z += wz * k * h;
      }
    }
    if (R0 && R0.t > W.line.far) {
      // the line: it only ever pulls. It shortens a little by itself so a low swing clears the ground
      const dx = R0.a.x - x,
        dy = R0.a.y - y - HEAD,
        dz = R0.a.z - z,
        d = Math.hypot(dx, dy, dz) || 1;
      const g = height(x, z, y),
        low = R0.a.y - R0.L - HEAD < g + 1.3;
      if (low && !R0.zip) {
        v.y += (G * 0.55 + clamp((g + 2.2 - y) * 5, 0, 14)) * h;
        v.x += (dx / d) * 7 * h;
        v.z += (dz / d) * 7 * h;
      }
      R0.L -= (R0.zip ? 17 : inp.run ? 12 : low ? 13 : 0.9) * h;
      R0.L = clamp(R0.L, R0.zip ? 0.9 : 3, d + 0.02);
      if (R0.zip) {
        const k = (34 * h) / d;
        v.x += dx * k;
        v.y += dy * k + G * 0.6 * h;
        v.z += dz * k;
      }
      if (d > R0.L) {
        const s = (v.x * dx + v.y * dy + v.z * dz) / d,
          k = (d - R0.L) / d;
        const pull = Math.min(d - R0.L, 0.5);
        x += (dx / d) * pull;
        y += (dy / d) * pull;
        z += (dz / d) * pull;
        if (s < 0) {
          v.x -= (dx / d) * s;
          v.y -= (dy / d) * s;
          v.z -= (dz / d) * s;
        }
        if (inp.run || low) {
          const q = Math.min((k * d) / h, 9) * 0.06;
          v.x += (dx / d) * q;
          v.y += (dy / d) * q;
          v.z += (dz / d) * q;
        }
      }
      if (R0.zip && d < 2.2) {
        A.done = true;
      }
      const f = 1 - 0.045 * h;
      v.multiplyScalar(f);
    }
    const m = v.length(),
      top = 41;
    if (m > top) v.multiplyScalar(top / m);
    const ox = x,
      oz = z;
    x += v.x * h;
    y += v.y * h;
    z += v.z * h;
    x = clamp(x, X0 + 20, X1 - 20);
    z = clamp(z, Z0 + 20, Z1 - 20);
    // ground first, then the buildings, at the feet and at the head
    let g = height(x, z, y);
    if (g > y + 0.7) {
      x = ox;
      z = oz;
      bump = Math.max(bump, Math.hypot(v.x, v.z));
      v.x *= -0.15;
      v.z *= -0.15;
      g = height(x, z, y);
    }
    if (y <= g) {
      y = g;
      if (v.y < 0) {
        bump = Math.max(bump, -v.y * 0.5);
        v.y = 0;
      }
      surf = floor = true;
    }
    for (const o of [FEET, HEAD]) {
      c.set(x, y + o, z);
      S.push(c, R, (a, b, e, nx, ny, nz) => {
        c.x += a;
        c.y += b;
        c.z += e;
        const s = v.x * nx + v.y * ny + v.z * nz;
        if (s < 0) {
          const q = ny > 0.55 ? 1 : 1.12;
          bump = Math.max(bump, -s);
          v.x -= nx * s * q;
          v.y -= ny * s * q;
          v.z -= nz * s * q;
        }
        if (o === FEET && ny > 0.55) surf = true;
      });
      x = c.x;
      y = c.y - o;
      z = c.z;
    }
  }
  // caught between two things with nothing underfoot: you can jump off at once, and after a second and a half you are put back where you last stood
  if (!surf && !A.rope && Math.hypot(x - p.pos.x, y - p.y, z - p.pos.z) < 0.9 * dt) {
    A.stk = (A.stk || 0) + dt;
    if (A.stk > 0.25) A.coy = 0.1;
    if (A.stk > 1.5 && p.safe) {
      const [a, b, d] = p.safe;
      p.place(a, b, p.face, d);
      p.rescued = true;
      return 0;
    }
  } else A.stk = 0;
  const real = Math.hypot(x - p.pos.x, z - p.pos.z);
  if (A.done && R0) {
    A.done = false;
    W.letGo(false);
    v.y = Math.max(v.y, 5.2);
    v.x *= 0.5;
    v.z *= 0.5;
  }
  if (surf && !A.surf && bump > 4) W.ev('land');
  A.surf = surf;
  p.pos.set(x, y, z);
  p.y = y;
  const sp = Math.hypot(v.x, v.z);
  p.speed = Math.min(39, sp);
  const tf = mv && (surf || sp < 2) ? want : sp > 1.5 ? Math.atan2(v.x, v.z) : p.face;
  p.face += angDiff(p.face, tf) * (1 - Math.exp(-(surf ? 13 : 5) * dt));
  p.lean = 0;
  p.vy = v.y;
  p.ground = surf && !A.rope;
  if (floor && !A.rope) {
    // back on ordinary ground
    if (hollow(x, z, y)) {
      if ((A.in = (A.in || 0) + dt) > 0.1 && p.safe) {
        const [a, b, d] = p.safe;
        p.place(a, b, p.face, d);
        p.rescued = true;
      }
      return real;
    }
    if (!collide({ x, z }, y, 0.29)) {
      p.air = null;
      p.ground = true;
      p.vy = 0;
      p.off = y;
      p.pit = p.lip = p.free = null;
      p.jam = 0;
      p.speed = Math.min(sp, 7.6);
    }
  }
  if (y < -400) {
    const [a, b, d] = p.safe || [0, 0, 0];
    p.place(a, b, p.face, d);
  }
  return real;
}

const M4 = new THREE.Matrix4(),
  aX = V(),
  aY = V(),
  aZ = V();
/** Poses the figure on a line or falling. Used for you and for other players. */
export function airPose(p, dt, t) {
  const { g, lL, lR, aL, aR, body, torso, head } = p,
    k = Math.min(1, dt * 9),
    m = (o, x, z, q) => {
      o.rotation.x += (x - o.rotation.x) * k;
      o.rotation.z += (z - o.rotation.z) * k;
      o.k.rotation.x += (q - o.k.rotation.x) * k;
    },
    S = p.swing,
    vy = (p.pvy = damp(p.pvy || 0, dt > 0 ? clamp((p.y - (p.py ?? p.y)) / dt, -40, 40) : 0, 8, dt));
  p.py = p.y;
  body.position.set(0, 0.9, 0);
  torso.rotation.set(0, 0, 0);
  body.rotation.y = body.rotation.z = 0;
  const u = (p.up ??= V(0, 1, 0));
  if (S) {
    aX.set(S.a.x - p.pos.x, S.a.y - p.y - 1.3, S.a.z - p.pos.z)
      .normalize()
      .lerp(UP, 0.22)
      .normalize();
    u.lerp(aX, Math.min(1, dt * 8)).normalize();
  } else u.lerp(UP, Math.min(1, dt * 6)).normalize();
  aZ.set(Math.sin(p.face), 0, Math.cos(p.face)).addScaledVector(
    u,
    -(Math.sin(p.face) * u.x + Math.cos(p.face) * u.z),
  );
  if (aZ.lengthSq() < 0.01) aZ.set(0, 0, 1);
  aZ.normalize();
  aY.copy(u);
  aX.crossVectors(aY, aZ);
  g.quaternion.setFromRotationMatrix(M4.makeBasis(aX, aY, aZ));
  g.position.copy(p.pos).addScaledVector(UP, 1.15).addScaledVector(u, -1.15);
  if (S) {
    const [a, b, s] = S.hand > 0 ? [aR, aL, 1] : [aL, aR, -1],
      f = clamp(vy / 9, -1, 1),
      w = Math.sin(t * 3) * 0.05;
    body.rotation.x += (0.06 - body.rotation.x) * k;
    m(a, -3.02, s * 0.1, -0.04);
    m(b, 0.55 + f * 0.25, -s * -0.0 + s * 0.55 * 1, -0.55);
    m(lL, -0.55 - f * 0.75 + w, 0.06, 0.75 - f * 0.45);
    m(lR, -0.15 - f * 0.55 - w, -0.06, 1.15 - f * 0.5);
    head.rotation.x += (-0.3 - head.rotation.x) * k;
  } else {
    const d = clamp(p.speed / 25, 0, 1),
      fl = Math.sin(t * 9) * 0.1;
    body.rotation.x += (0.18 + d * 0.5 - body.rotation.x) * k;
    if (vy > 1) {
      m(aL, -2.3 + fl, 0.5, -0.3);
      m(aR, -2.3 - fl, -0.5, -0.3);
      m(lL, -1.15, 0.08, 1.5);
      m(lR, -0.35, -0.08, 1.1);
    } else {
      m(aL, -1.1 + fl, 1.15, -0.45);
      m(aR, -1.1 - fl, -1.15, -0.45);
      m(lL, -0.5 + fl, 0.16, 0.9);
      m(lR, 0.15 - fl, -0.16, 0.8);
    }
    head.rotation.x += ((vy > 1 ? -0.35 : 0.2) - head.rotation.x) * k;
  }
}
