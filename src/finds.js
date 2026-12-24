// The landmark checklist: floating name labels as you get close, a tick when you reach one, and a panel with a line about each.
// Facts checked Dec 2026 against SFU News, the SFU Library, SFU Facilities and The Peak.
import * as THREE from 'three';
import { toXZ, toUV, height } from './util.js';

// name, footprint in the campus frame [u0,u1,v0,v1], label height, how near counts as reached, fact, place = the banner name it replaces
export const FINDS = [
  {
    id: 'aq',
    n: 'AQ Pond',
    r: [-39, -22, -36, 35],
    y: 3,
    d: 6,
    t: 'The middle of the Academic Quadrangle. Arthur Erickson and Geoffrey Massey designed the campus, which opened in 1965.',
  },
  {
    id: 'fox',
    n: 'Terry Fox Statue',
    r: [38.6, 40, -6.9, -5.5],
    g: 4.1,
    d: 6,
    t: 'Terry studied kinesiology here before his Marathon of Hope in 1980. His mother Betty unveiled the bronze in 2001.',
  },
  {
    id: 'avo',
    n: 'The Avocado',
    r: [-5, -3, -11.2, -9.2],
    g: 3.1,
    d: 5,
    t: 'Officially Oval Reflections, by Carlos Basanta. He says it is neither an egg nor an avocado, but an egg-avocado.',
  },
  {
    id: 'mall',
    n: 'Convocation Mall',
    place: 'Convocation Mall',
    r: [-185, -125, -9, 9],
    y: 1.5,
    d: 2,
    t: 'Where every grad crosses the stage, under a glass roof because this is Burnaby Mountain.',
  },
  {
    id: 'bus',
    n: 'Transportation Centre',
    place: 'Transportation Centre',
    r: [-289, -268, -10, 9],
    y: 0.5,
    d: 4,
    t: 'The front door of campus, with the bus loop underneath.',
  },
  {
    id: 'rcb',
    n: 'Robert C. Brown Hall',
    place: 'Robert C. Brown Hall',
    r: [-88, -14, -183, -76],
    y: 6,
    d: 7,
    t: 'Named for a dean of arts who was also acting president in 1993.',
  },
  {
    id: 'court',
    n: 'The Hidden Pond',
    hide: 'There is more than one pond',
    r: [-21, -5, -97, -76],
    y: -2.6,
    d: 1,
    max: -5,
    t: 'Tucked below the AQ between Brown Hall and Education. Plenty of grads never find it.',
  },
];

export class Finds {
  constructor(store, save, ev) {
    this.store = store;
    this.save = save;
    this.ev = ev;
    this.got = new Set((store.found || []).filter((i) => FINDS.some((f) => f.id === i)));
    this.hud = document.querySelector('#tags');
    this.wait = 0;
    for (const f of FINDS) {
      const u = (f.r[0] + f.r[1]) / 2,
        v = (f.r[2] + f.r[3]) / 2,
        [x, z] = toXZ(u, v);
      f.pos = new THREE.Vector3(x, f.g ? height(x, z) + f.g : f.y, z);
      const e = (f.el = document.createElement('div'));
      e.className = 'tag';
      this.hud.append(e);
      f.o = 0;
      this.label(f);
    }
  }
  label(f) {
    const g = this.got.has(f.id);
    f.el.textContent = f.hide && !g ? '?' : f.n;
    f.el.classList.toggle('got', g);
  }
  get total() {
    return FINDS.length;
  }
  dist(f, u, v) {
    const [a, b, c, d] = f.r;
    return Math.hypot(Math.max(0, a - u, u - b), Math.max(0, c - v, v - d));
  }
  update(dt, p, cam) {
    const [u, v] = toUV(p.pos.x, p.pos.z),
      w = innerWidth,
      h = innerHeight,
      V = (this.v ??= new THREE.Vector3()),
      show = [];
    this.wait -= dt;
    for (const f of FINDS) {
      const d = this.dist(f, u, v),
        far = f.hide && !this.got.has(f.id) ? 16 : f.r[1] - f.r[0] < 6 ? 34 : 48;
      if (
        d <= f.d &&
        p.ground &&
        this.wait <= 0 &&
        !this.got.has(f.id) &&
        (f.max === undefined || p.y < f.max)
      ) {
        this.got.add(f.id);
        this.store.found = [...this.got];
        this.save();
        this.label(f);
        this.wait = 5;
        this.ev.found(f, this.got.size);
      }
      let to = d < far ? 1 - Math.max(0, d - far * 0.72) / (far * 0.28) : 0;
      if (f.max !== undefined && !this.got.has(f.id) && p.y > f.max + 3) to = 0;
      if (to > 0 || f.o > 0.01) {
        V.copy(f.pos).project(cam);
        if (V.z > 1) to = 0;
        f.sx = ((V.x + 1) / 2) * w;
        f.sy = ((1 - V.y) / 2) * h;
        if (f.sx < -60 || f.sx > w + 60 || f.sy > h * 0.94) to = 0;
        f.sy = Math.max(f.sy, 92);
      }
      f.o += (to - f.o) * Math.min(1, dt * 7);
      if (f.o > 0.02) show.push([d, f]);
      else if (f.on) {
        f.on = false;
        f.el.style.opacity = 0;
      }
    }
    show.sort((a, b) => a[0] - b[0]);
    const used = [];
    show.forEach(([, f], i) => {
      if (i > 3) {
        f.el.style.opacity = 0;
        return;
      }
      f.on = true;
      const L = (f.w ??= f.el.offsetWidth);
      let y = f.sy;
      for (const q of used)
        if (Math.abs(q[0] - f.sx) < (q[2] + L) / 2 + 8 && Math.abs(q[1] - y) < 40) y = q[1] - 42;
      if (y < 60) y = f.sy + 42;
      used.push([f.sx, y, L]);
      f.el.style.opacity = f.o.toFixed(2);
      f.el.style.transform = `translate(-50%,-100%) translate(${f.sx.toFixed(1)}px,${y.toFixed(1)}px)`;
    });
  }
  list(el) {
    el.innerHTML = '';
    for (const f of FINDS) {
      const g = this.got.has(f.id),
        li = document.createElement('li');
      li.className = g ? 'got' : '';
      const b = document.createElement('b'),
        s = document.createElement('span');
      b.textContent = g || !f.hide ? f.n : '???';
      s.textContent = g ? f.t : f.hide ? f.hide + '.' : 'Not found yet.';
      li.append(b, s);
      el.append(li);
    }
  }
}
