import * as THREE from 'three';
import {
  PLAN,
  stepTo,
  hollow,
  polys,
  boxes,
  stairs,
  collide,
  W,
  X0,
  X1,
  Z0,
  Z1,
  toXZ,
  toUV,
  height,
  placeAt,
  places,
  clamp,
  lerp,
  CO,
  SI,
} from './util.js';
import { buildWorld } from './world.js';
import { buildLandmarks } from './landmarks.js';
import { Player } from './player.js';
import { Raccoons } from './raccoons.js';
import { People } from './people.js';
import { Finds, FINDS } from './finds.js';
import { U } from './mat.js';
import { Net, EMOTES } from './net.js';
import { Tops, launch } from './skydive.js';
import { Webs } from './web.js';
import groundUrl from '../data/ground.webp';
import coreUrl from '../data/core.webp';
import classUrl from '../data/class.png';

const $ = (s) => document.querySelector(s),
  msg = (t) => {
    $('#msg').textContent = t;
  },
  bar = (f) => {
    const i = $('#bar i');
    if (i) i.style.width = f * 100 + '%';
  };
const SPOTS = [
  { id: 'aq', n: 'AQ', pin: [0, 28], at: [-59.5, 0, 0], bike: [-59.5, 2.4] },
  { id: 'mall', n: 'Convocation Mall', pin: [-140, -12], at: [-160, 0, 0, -6.8], bike: [-160, 2.6] },
  { id: 'lower', n: 'Lower bus loop', pin: [-281, 66], at: [-279, 19.3, -90, -14.9], bike: [-275.8, 19.3] },
  { id: 'upper', n: 'Upper bus loop', pin: [290, -34], at: [290, -2.5, -90], bike: [292.6, -2.5] },
];
const pause = () => new Promise((r) => setTimeout(r, 0)),
  dev = /[?#&]dev/.test(location.search) && /^(localhost|127\.0\.0\.1|)$/.test(location.hostname); // the debug handle only exists on your own computer
let store = {};
try {
  store = JSON.parse(localStorage.getItem('raccoon-mountain') || '{}');
} catch {}
const save = () => {
  try {
    localStorage.setItem('raccoon-mountain', JSON.stringify(store));
  } catch {}
};
if (!/^[0-9a-f]{16}$/.test(store.id || '')) {
  store.id = [...crypto.getRandomValues(new Uint8Array(8))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  save();
} // a random number, only used to count each browser once
const hosted = /^http/.test(location.protocol),
  counted = () => {
    if (hosted)
      fetch('/hit', { method: 'POST', body: store.id })
        .then((r) => r.ok && r.json())
        .then((j) => {
          if (j?.visitors > 0) {
            const e = $('#vc');
            e.textContent = `${j.visitors.toLocaleString('en-CA')} ${j.visitors === 1 ? 'visitor' : 'visitors'} so far`;
            e.classList.add('on');
          }
        })
        .catch(() => {});
  };
const fail = (e) => {
  console.error(e);
  $('#title').classList.remove('hide');
  msg(e?.friendly || `The campus did not load: ${e?.message || e}. Reload the page to try again.`);
};
addEventListener('error', (e) => {
  if (!started) fail(e.error || e.message);
});
let started = false;
const slow = setTimeout(() => msg('Still building. Planting about 34,000 trees takes a moment.'), 12000);

const img = async (u) => {
  const i = new Image();
  i.src = u;
  await i.decode();
  const c = document.createElement('canvas');
  c.width = i.naturalWidth;
  c.height = i.naturalHeight;
  c.getContext('2d', { willReadFrequently: true }).drawImage(i, 0, 0);
  return c;
};
// one address for everyone: the www and workers.dev links move on to the main one
if (/^www\.sfusimulator\.com$|\.workers\.dev$/.test(location.hostname))
  location.replace('https://sfusimulator.com/');
else if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) phone();
else boot().catch(fail);

// no mouse on this device: say so before loading a campus it cannot steer through
function phone() {
  clearTimeout(slow);
  document.body.classList.add('phone');
  counted();
  $('#title p').textContent =
    'This one needs a computer. You walk, bike and skydive with a keyboard and mouse, so open sfusimulator.com on a laptop or desktop.';
  const url = 'https://sfusimulator.com';
  $('#menu').innerHTML =
    '<button id="play">Send myself the link</button><button class="lk" id="try">Open it here anyway</button>';
  const b = $('#play'),
    done = (t) => {
      b.textContent = t;
      setTimeout(() => (b.textContent = 'Send myself the link'), 2500);
    };
  b.onclick = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'SFU Simulator', url });
      else {
        await navigator.clipboard.writeText(url);
        done('Link copied');
      }
    } catch (e) {
      if (e.name !== 'AbortError') done('sfusimulator.com');
    }
  };
  $('#crb').onclick = () => $('#cred').classList.add('on');
  $('#crx').onclick = () => $('#cred').classList.remove('on');
  $('#try').onclick = () => {
    document.body.classList.remove('phone');
    $('#title p').textContent = 'It will load, but you need a keyboard and mouse to move.';
    $('#menu').innerHTML =
      '<div id="load"><div id="bar"><i></i></div><div id="msg">Loading the campus</div></div>';
    boot().catch(fail);
  };
}

async function boot() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: $('#c'),
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    throw {
      friendly:
        'This needs WebGL 2, and the browser could not start it. Try turning on hardware acceleration, or use a recent Chrome, Edge or Firefox.',
    };
  }
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  $('#c').addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    $('#title').classList.remove('hide');
    $('#menu').innerHTML = '<button id="play">Reload</button>';
    $('#play').onclick = () => location.reload();
  });
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(55, 1, 0.12, 24000);
  const ground = await img(groundUrl),
    core = await img(coreUrl),
    cc = await img(classUrl);
  bar(0.1);
  await pause();
  const cd = cc.getContext('2d').getImageData(0, 0, cc.width, cc.height).data,
    cls = new Uint8Array(cc.width * cc.height);
  for (let i = 0; i < cls.length; i++) cls[i] = cd[i * 4];
  const world = await buildWorld(scene, { ground, core, cls }, async (f) => {
    bar(f);
    await pause();
  });
  msg('Modelling the AQ');
  const lm = buildLandmarks(scene, world);
  bar(0.85);
  await pause();
  const player = new Player(scene, cam),
    start = () => {
      const [x, z] = toXZ(-242.8, 0.2);
      player.place(x, z, Math.atan2(CO, SI));
      player.pitch = 0.1;
      const [bx, bz] = toXZ(-240, 5.5);
      player.riding = false;
      player.parkBike(bx, bz, Math.atan2(CO, SI));
    };
  start();
  // ---- the day: morning, midday, evening, then back the same way, 6 minutes a step with a pause at each. Read off the real clock, so everyone online has the same light ----
  const STEP = 360,
    dayAt = (s) => {
      const c = (s / STEP) % 4,
        l = c < 2 ? c : 4 - c,
        i = Math.min(1, Math.floor(l)),
        f = l - i;
      return i + f * f * (3 - 2 * f);
    };
  let hold = dev ? 1 : null,
    dayT = 0;
  const day = () => world.setTime(hold ?? dayAt(Date.now() / 1000), renderer);
  day();

  // ---- sound: three tiny synthesised effects ----
  let ac;
  const vol = () => (store.vol ?? 0.5) * 0.22,
    tone = (f0, f1, t0, d, type = 'sine', g = 1) => {
      if (!ac || !vol()) return;
      const o = ac.createOscillator(),
        a = ac.createGain(),
        t = ac.currentTime + t0;
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + d);
      a.gain.setValueAtTime(0, t);
      a.gain.linearRampToValueAtTime(vol() * g, t + 0.012);
      a.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(a).connect(ac.destination);
      o.start(t);
      o.stop(t + d + 0.02);
    };
  const sound = (n) => {
    if (n === 'chitter')
      for (let i = 0; i < 7; i++)
        tone(820 + Math.random() * 500, 540 + Math.random() * 200, i * 0.062, 0.055, 'triangle', 0.8);
    if (n === 'got') [523, 659, 784].forEach((f, i) => tone(f, f, i * 0.09, 0.22, 'triangle'));
    if (n === 'bell') [0, 0.16].forEach((t) => tone(2100, 2080, t, 0.5, 'sine', 0.7));
    if (n === 'hush') tone(300, 180, 0, 0.5, 'sine', 0.9);
  };

  // ---- online ----
  const status = () => {
    const e = $('#srv');
    if (e)
      e.textContent =
        !net?.able || store.solo
          ? ''
          : net.on
            ? `Server ${net.server}, ${net.count} of ${net.max} players`
            : net.state === 'joining'
              ? 'Finding a server'
              : net.state === 'retry'
                ? 'Playing solo, trying to reconnect'
                : '';
  };
  let net = null;
  const myLook = () => ({
      n: store.name || '',
      b: player.kind,
      c: ['top', 'leg', 'hair', 'skin'].map((k) => '#' + player.mats[k].color.getHexString()),
      h: store.hat || 'None',
    }),
    online = () => {
      if (net.able && !store.solo) net.start();
      else net.stop();
    };
  net = new Net(scene, player, {
    id: store.id,
    look: myLook,
    status,
    joined: (s, c) =>
      say(
        c > 1
          ? `You are on server ${s} with ${c - 1} other ${c === 2 ? 'person' : 'people'}.`
          : `You are the first one on server ${s}.`,
      ),
    came: (n) => {
      if (sayT <= 1) say(`${n} joined.`);
    },
    web: (o, a) => webs.other(o, a),
  });
  // ---- chat: Enter to type, bubbles over heads ----
  {
    const i = $('#chat'),
      shut = () => {
        i.classList.remove('on');
        i.blur();
        cv.focus();
      };
    i.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        shut();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const r = i.value.trim() ? net.chat(i.value) : 'empty';
        if (r === 'slow') {
          say('One message every 2 seconds.');
          return;
        }
        if (r === 'offline') say('Chat works when you are online.');
        shut();
      }
    });
    i.addEventListener('keyup', (e) => e.stopPropagation());
    i.addEventListener('blur', () => i.classList.remove('on'));
  }
  // ---- skydive ----
  player.tops = new Tops(renderer, scene, world.mat);
  player.skyEv = (e) => {
    if (e === 'free') say('Freefall. WASD to steer, Shift to dive, Space for the parachute.');
    if (e === 'chute') {
      tone(420, 120, 0, 0.35, 'triangle', 1);
      say('Parachute open. Steer for a landing spot.');
    }
    if (e === 'roof') say('Not on the roof. Off you go.');
    if (e === 'land') {
      [392, 523].forEach((f, i) => tone(f, f, i * 0.1, 0.2, 'triangle'));
      $('#alt').textContent = '';
      const n = placeAt(player.pos.x, player.pos.z);
      say(n ? `Landed at ${n}.` : 'Safe landing.');
    }
  };
  // ---- web slinger ----
  const webs = new Webs(scene, world, player, (e) => {
    if (e === 'shoot') $('#hud').dataset.shots = (+$('#hud').dataset.shots || 0) + 1;
    if (e === 'shoot') {
      tone(2600, 700, 0, 0.09, 'sawtooth', 0.45);
      tone(500, 1900, 0.02, 0.07, 'triangle', 0.8);
      tone(1200, 260, 0.11, 0.09, 'square', 0.22);
    }
    if (e === 'miss') {
      tone(900, 420, 0, 0.08, 'triangle', 0.4);
      if (sayT <= 0) say('Nothing in reach there. Aim at a building or a tree, up to 85 m away.');
    }
    if (e === 'go') tone(260, 520, 0, 0.16, 'sine', 0.7);
    if (e === 'land') tone(150, 60, 0, 0.13, 'sine', 1);
  });
  let slung = 0;
  const sling = () => {
    if (player.sky?.st === 1) return;
    webs.equip();
    $('#hud').classList.toggle('web', webs.on);
    $('#hW').setAttribute('aria-pressed', webs.on);
    if (webs.on) {
      tone(700, 1400, 0, 0.1, 'triangle', 0.6);
      if (slung++ < 3) {
        say(
          'Aim at a building or tree and click to swing. Click again mid-air for a new line, Space to let go, Shift to pull in.',
        );
        sayT = 7;
      }
    } else if (player.air) say('Put away. Walk off the edge to get down.');
  };
  const skydive = () => {
    if (player.sky) return;
    launch(player, player.tops);
    tone(160, 900, 0, 1.1, 'sine', 0.9);
    say('Hold on.');
  };
  const emote = (n) => {
    if (player.sky || player.air) return;
    if (player.riding || !player.ground) {
      say('Get off the bike and stand still to emote.');
      return;
    }
    player.emote = n;
    player.emT = 0;
  };

  // ---- HUD ----
  let sayT = 0,
    placeT = 0,
    lastPlace = '';
  const say = (t) => {
      $('#say').textContent = t;
      $('#say').classList.add('s');
      sayT = 4.2;
    },
    count = () => {
      const n = rac.items.length - rac.left;
      $('#tally').innerHTML =
        `${n} of ${rac.items.length} things back<span>${finds.got.size} of ${finds.total} landmarks</span><span id="srv"></span>`;
      status();
    };
  const finds = new Finds(store, save, {
    found: (f, n) => {
      sound('got');
      count();
      say(`Found ${f.n}, ${n} of ${finds.total}. ${f.t}`);
      sayT = 7;
      if (n === finds.total)
        setTimeout(() => {
          wear('Raccoon hat');
          say('Every landmark found. The raccoons made you a hat.');
          sound('got');
        }, 7200);
    },
  });
  const rac = new Raccoons(scene, player, world, {
    say,
    sound,
    count,
    win: () => {
      store.won = 1;
      wear('Grad cap');
      setTimeout(() => {
        open('#win');
        sound('got');
      }, 900);
    },
  });
  const ppl = new People(scene, player, rac);
  count();
  const mm = $('#mm').getContext('2d'),
    mapBase = document.createElement('canvas');
  {
    mapBase.width = 2048;
    mapBase.height = Math.round((2048 * (Z1 - Z0)) / (X1 - X0));
    const g = mapBase.getContext('2d'),
      k = 2048 / (X1 - X0);
    g.drawImage(ground, 0, 0, mapBase.width, mapBase.height);
    const P = (r, f, uv) => {
      g.beginPath();
      for (let i = 0; i < r.length; i += 2) {
        const [x, z] = uv ? toXZ(r[i], r[i + 1]) : [r[i] / 10, r[i + 1] / 10];
        g[i ? 'lineTo' : 'moveTo']((x - X0) * k, (z - Z0) * k);
      }
      g.closePath();
      g.fillStyle = f;
      g.fill();
      g.strokeStyle = 'rgba(60,56,48,.55)';
      g.stroke();
    };
    P([-66.5, -67, 66.5, -67, 66.5, 67, -66.5, 67], '#e9e3d5', true);
    P([-312, -19, -245.5, -19, -245.5, 17.3, -312, 17.3], '#cfc8ba', true);
    for (const p of W.plat) P([p[0], p[2], p[1], p[2], p[1], p[3], p[0], p[3]], '#cfc8ba', true);
    g.save();
    g.beginPath();
    for (const [i, [u, v]] of [
      [-53, -53],
      [53, -53],
      [53, 53],
      [-53, 53],
    ].entries()) {
      const [x, z] = toXZ(u, v);
      g[i ? 'lineTo' : 'moveTo']((x - X0) * k, (z - Z0) * k);
    }
    g.clip();
    g.drawImage(ground, 0, 0, mapBase.width, mapBase.height);
    g.restore();
    P([-39.4, -36.6, -21.9, -36.6, -21.9, 35, -39.4, 35], '#5d8296', true);
    for (const p of W.up) P([p[0], p[2], p[1], p[2], p[1], p[3], p[0], p[3]], '#cfc8ba', true);
    for (const b of W.bld) if (b[5] !== 'canopy' && (b[7] === 0 || b[7] === 9)) P(b[0], '#ddd6c7');
    for (const q of PLAN) {
      const [a, b, c, d] = q;
      P(q.length > 4 ? q : [a, c, b, c, b, d, a, d], '#ddd6c7', true);
    }
    for (const [r] of W.solids) P(r, '#e9e3d5');
  }
  const K = 2048 / (X1 - X0);
  const drawMini = () => {
    const s = 392,
      z = player.riding ? 1.35 : 1.9;
    mm.save();
    mm.fillStyle = '#56683a';
    mm.fillRect(0, 0, s, s);
    mm.translate(s / 2, s / 2);
    mm.rotate(player.yaw + Math.PI);
    mm.scale(z / K, z / K);
    const px = (player.pos.x - X0) * K,
      pz = (player.pos.z - Z0) * K;
    mm.drawImage(mapBase, -px, -pz);
    mm.restore();
    const dot = (x, zz, c, r) => {
      const dx = (x - player.pos.x) * z,
        dz = (zz - player.pos.z) * z,
        a = player.yaw + Math.PI;
      let X = dx * Math.cos(a) - dz * Math.sin(a),
        Y = dx * Math.sin(a) + dz * Math.cos(a);
      const m = Math.max(Math.abs(X), Math.abs(Y)) / (s / 2 - 14);
      if (m > 1) {
        X /= m;
        Y /= m;
        r *= 0.75;
      }
      mm.beginPath();
      mm.arc(s / 2 + X, s / 2 + Y, r, 0, 7);
      mm.fillStyle = c;
      mm.fill();
      mm.lineWidth = 3;
      mm.strokeStyle = '#1b241e';
      mm.stroke();
    };
    for (const i of rac.items) if (i.r) dot(i.r.x, i.r.z, '#ffd34d', 9);
    for (const o of net.who.values()) if (o.seen) dot(o.r.pos.x, o.r.pos.z, '#ff7a59', 8);
    if (!player.riding) dot(player.bike.pos.x, player.bike.pos.z, '#63b4ee', 8);
    mm.save();
    mm.translate(s / 2, s / 2);
    mm.rotate(Math.PI + player.yaw - player.face);
    mm.rotate(Math.PI);
    mm.beginPath();
    mm.moveTo(0, -16);
    mm.lineTo(11, 12);
    mm.lineTo(0, 6);
    mm.lineTo(-11, 12);
    mm.closePath();
    mm.fillStyle = '#fff';
    mm.fill();
    mm.lineWidth = 3;
    mm.strokeStyle = '#1b241e';
    mm.stroke();
    mm.restore();
  };
  const drawMap = () => {
    const c = $('#map canvas'),
      g = c.getContext('2d'),
      mx = -760,
      mz = -330,
      k = c.width / (X1 - mx);
    g.drawImage(
      mapBase,
      (mx - X0) * K,
      (mz - Z0) * K,
      (X1 - mx) * K,
      (c.height / k) * K,
      0,
      0,
      c.width,
      c.height,
    );
    const at = (x, z) => [(x - mx) * k, (z - mz) * k];
    g.font = '700 22px Bricolage, system-ui';
    g.textAlign = 'center';
    g.lineJoin = 'round';
    const used = SPOTS.map((s) => {
      const [x, y] = at(...toXZ(...s.pin));
      return [x, y, 108];
    });
    for (const p of [...places].sort((a, b) => b.r - a.r)) {
      const [x, y] = at(p.x, p.z),
        w = g.measureText(p.n).width / 2 + 5;
      if (
        x < 0 ||
        y < 0 ||
        x > c.width ||
        y > c.height ||
        used.some((u) => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < 25)
      )
        continue;
      used.push([x, y, w]);
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(250,247,238,.9)';
      g.strokeText(p.n, x, y + 5);
      g.fillStyle = '#23302a';
      g.fillText(p.n, x, y + 5);
    }
    for (const f of FINDS) {
      const got = finds.got.has(f.id);
      if (f.hide && !got) continue;
      const [x, y0] = at(f.pos.x, f.pos.z),
        y = y0 + 24;
      g.beginPath();
      g.arc(x, y, 11, 0, 7);
      g.fillStyle = got ? '#2f6b45' : 'rgba(250,247,238,.9)';
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = got ? '#f7f4ec' : '#2f6b45';
      g.stroke();
      if (got) {
        g.beginPath();
        g.moveTo(x - 5, y);
        g.lineTo(x - 1, y + 4.5);
        g.lineTo(x + 5.5, y - 4.5);
        g.stroke();
      }
    }
    for (const i of rac.items)
      if (i.r) {
        const [x, y] = at(i.r.x, i.r.z);
        g.beginPath();
        g.arc(x, y, 11, 0, 7);
        g.fillStyle = '#ffd34d';
        g.fill();
        g.lineWidth = 2.5;
        g.strokeStyle = '#1b241e';
        g.stroke();
      }
    const [x, y] = at(player.pos.x, player.pos.z);
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI - player.face);
    g.beginPath();
    g.moveTo(0, -21);
    g.lineTo(14, 15);
    g.lineTo(0, 7);
    g.lineTo(-14, 15);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    g.lineWidth = 3;
    g.stroke();
    g.restore();
    drawPins(g);
    g.font = '700 18px Bricolage, system-ui';
    for (const o of net.who.values())
      if (o.seen) {
        const [x, y] = at(o.r.pos.x, o.r.pos.z);
        g.beginPath();
        g.arc(x, y, 9, 0, 7);
        g.fillStyle = '#ff7a59';
        g.fill();
        g.lineWidth = 2.5;
        g.strokeStyle = '#1b241e';
        g.stroke();
        g.lineWidth = 4;
        g.strokeStyle = 'rgba(27,36,30,.9)';
        g.strokeText(o.l.n, x, y - 15);
        g.fillStyle = '#fff';
        g.fillText(o.l.n, x, y - 15);
      }
  };

  // ---- teleport: one fixed, checked spawn per place [u, v, heading, floor hint] ----
  const pinAt = (s) => {
    const c = $('#map canvas'),
      mx = -760,
      mz = -330,
      k = c.width / (X1 - mx),
      [x, z] = toXZ(...s.pin);
    return [(x - mx) * k, (z - mz) * k];
  };
  const drawPins = (g) => {
    g.font = '700 22px Bricolage, system-ui';
    g.textAlign = 'center';
    for (const s of SPOTS) {
      const [x, y] = pinAt(s),
        w = (s.w = g.measureText(s.n).width / 2 + 16);
      g.beginPath();
      g.roundRect(x - w, y - 18, w * 2, 36, 9);
      g.fillStyle = '#a6192e';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = '#f7f4ec';
      g.stroke();
      g.fillStyle = '#fff';
      g.fillText(s.n, x, y + 7.5);
    }
  };
  const warp = (id) => {
    const s = SPOTS.find((q) => q.id === id),
      [x, z] = toXZ(s.at[0], s.at[1]),
      a = (s.at[2] * Math.PI) / 180 + Math.atan2(SI, CO),
      yaw = Math.atan2(Math.cos(a), Math.sin(a));
    player.riding = false;
    player.place(x, z, yaw, s.at[3]);
    player.pitch = 0.1;
    player.cy = undefined;
    player.vel.set(0, 0, 0);
    if (player.bike.state !== 'stolen') {
      const [bx, bz] = toXZ(s.bike[0], s.bike[1]);
      player.parkBike(bx, bz, yaw, s.at[3]);
      player.away = 0;
    }
    lastPlace = '';
    placeT = 0;
    $('#place').classList.remove('s');
    close();
    say(`${s.n}. Your bike came along.`);
    if (player.bike.state === 'stolen') say(s.n);
    sound('bell');
  };

  // ---- the controls list: up for the first half minute of play, then H or the button brings it back until pressed again ----
  let keyT = 30;
  const keysOn = (on) => {
      const k = $('#keys');
      keyT = 0;
      k.classList.remove('fade');
      k.classList.toggle('off', !on);
      $('#hH').setAttribute('aria-expanded', on);
    },
    keysToggle = () => keysOn($('#keys').classList.contains('off') || $('#keys').classList.contains('fade'));

  // ---- input ----
  const keys = new Set();
  let mode = 'title',
    drag = false,
    jump = false;
  const cv = $('#c'),
    lock = () => {
      try {
        const p = cv.requestPointerLock?.();
        p?.catch?.(() => {});
      } catch {}
    },
    panes = ['#set', '#map', '#win', '#list', '#look', '#cred'];
  let looking = false,
    lookYaw = 0;
  const open = (id) => {
      panes.forEach((p) => $(p).classList.remove('on'));
      $(id).classList.add('on');
      if (id === '#map') drawMap();
      if (id === '#list') {
        finds.list($('#ll'));
        $('#lh').textContent = `${finds.got.size} of ${finds.total} landmarks`;
        $('#lp').textContent =
          finds.got.size === finds.total
            ? 'All of them. You know this mountain better than most grads.'
            : 'Walk up to one to tick it off. Find them all for a hat.';
      }
      $('#totp').style.display = $('#sky').style.display = mode === 'title' ? 'none' : '';
      looking = id === '#look';
      if (looking) {
        fillHats();
        $('#title').classList.add('hide');
        lookYaw = player.face;
      }
      mode = mode === 'title' ? 'title' : 'pause';
      $('#hud').classList.remove('on');
      keys.clear();
      document.exitPointerLock?.();
    },
    close = () => {
      if (looking) {
        looking = false;
        player.cy = undefined;
        if (mode === 'title') $('#title').classList.remove('hide');
      }
      panes.forEach((p) => $(p).classList.remove('on'));
      if (mode === 'pause') {
        mode = 'play';
        $('#hud').classList.add('on');
        cv.focus();
        lock();
      }
    };
  addEventListener('keydown', (e) => {
    if (e.target.matches?.('input,select') && e.code !== 'Escape') return;
    if (e.repeat) {
      if (mode === 'play') e.preventDefault();
      return;
    }
    const c = e.code;
    if (mode === 'play') {
      keys.add(c);
      if (c === 'Space') jump = true;
      if (c === 'Enter' && !player.sky && !$('.pane.on')) {
        e.preventDefault();
        if (!net.on) say('Chat works when you are online.');
        else {
          keys.clear();
          const i = $('#chat');
          i.value = '';
          i.classList.add('on');
          i.focus();
        }
        return;
      }
      if (c === 'KeyF') skydive();
      if (c === 'KeyR') sling();
      if (c === 'KeyH') keysToggle();
      if (c === 'KeyE' && !player.sky && !player.air) {
        const r = player.toggleBike();
        player.used = true;
        say(
          {
            on: 'Pedalling. Shift goes faster.',
            off: 'Bike parked. Do not leave it alone too long.',
            called: 'Your bike is beside you. Press E to get on.',
            stolen: 'A raccoon has your bike. Follow the blue dot.',
          }[r],
        );
        if (r === 'on' || r === 'called') sound('bell');
      }
      if (c === 'KeyM' || c === 'KeyT') open('#map');
      if (c === 'KeyC') open('#look');
      if (c === 'KeyL') open('#list');
      if (/^(Digit|Numpad)[1-5]$/.test(c)) emote(+c.at(-1));
      if (c === 'Escape' && !document.pointerLockElement) open('#set');
      if (/Arrow|Space/.test(c)) e.preventDefault();
    } else if (
      c === 'Escape' ||
      ((c === 'KeyM' || c === 'KeyT') && $('#map').classList.contains('on')) ||
      (c === 'KeyC' && looking) ||
      (c === 'KeyL' && $('#list').classList.contains('on'))
    )
      close();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && mode === 'play' && had) open('#set');
    had = !!document.pointerLockElement;
    if (had) {
      webs.at = null;
      $('#ret').style.left = $('#ret').style.top = '';
    }
  });
  let had = false;
  cv.addEventListener('mousedown', (e) => {
    drag = true;
    if (mode !== 'play') return;
    if (e.button === 0 && webs.on) {
      if (document.pointerLockElement) fire();
      else down = [e.clientX, e.clientY];
    }
    if (!document.pointerLockElement) lock();
  });
  let down = null;
  const fire = () => {
      if (webs.shoot() === 'bike') say('Get off the bike first. Press E.');
    },
    aimAt = (e) => {
      const r = document.pointerLockElement ? null : cv.getBoundingClientRect();
      webs.at = r && [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2];
      const q = $('#ret').style;
      q.left = r ? e.clientX + 'px' : '';
      q.top = r ? e.clientY + 'px' : '';
    }; // some browsers and previews never let a page capture the mouse: there the crosshair follows the cursor, a click shoots and a drag looks around
  addEventListener('mouseup', (e) => {
    if (down && mode === 'play' && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7) {
      if (!document.pointerLockElement) aimAt(e);
      fire();
    }
    down = null;
  });
  addEventListener('mouseup', () => (drag = false));
  addEventListener('mousemove', (e) => {
    if (mode === 'play' && webs.on) aimAt(e);
    if (mode !== 'play' || !(document.pointerLockElement || drag)) return;
    const k = 0.0023 * player.sens,
      mx = clamp(e.movementX, -200, 200),
      my = clamp(e.movementY, -200, 200);
    player.yaw -= mx * k;
    player.pitch = clamp(player.pitch + my * k, webs.on || player.air ? -1.3 : -0.5, 1.25);
    idle = 0;
  });
  let idle = 0;
  $('#map').onclick = (e) => {
    if (e.target.id === 'map') close();
  };
  $('#mapx').onclick = close;
  {
    const c = $('#map canvas'),
      hit = (e) => {
        const r = c.getBoundingClientRect(),
          x = ((e.clientX - r.left) * c.width) / r.width,
          y = ((e.clientY - r.top) * c.height) / r.height;
        return SPOTS.find((s) => {
          const [a, b] = pinAt(s);
          return Math.abs(x - a) < (s.w || 60) + 6 && Math.abs(y - b) < 24;
        });
      };
    c.onclick = (e) => {
      const s = hit(e);
      if (s) warp(s.id);
    };
    c.onmousemove = (e) => {
      c.style.cursor = hit(e) ? 'pointer' : '';
    };
    for (const s of SPOTS) {
      const b = document.createElement('button');
      b.className = 'go';
      b.dataset.id = s.id;
      b.textContent = s.n;
      b.onclick = () => warp(s.id);
      $('#tp').append(b);
    }
  }
  for (const [id, p] of [
    ['#hC', '#look'],
    ['#hT', '#map'],
    ['#totp', '#map'],
  ])
    $(id).onclick = () => open(p);
  $('#hH').onclick = () => {
    keysToggle();
    cv.focus();
    lock();
  };
  $('#crs').onclick = () => open('#cred');
  $('#hF').onclick = () => {
    cv.focus();
    lock();
    skydive();
  };
  $('#hW').onclick = () => {
    cv.focus();
    lock();
    sling();
  };
  $('#sky').onclick = () => {
    close();
    skydive();
  };
  $('#resume').onclick = close;
  $('#keep').onclick = close;
  $('#lk2').onclick = close;
  $('#done').onclick = close;
  $('#crx').onclick = close;
  $('#crb').onclick = () => {
    if (started) open('#cred');
  };
  $('#relook').onclick = () => open('#look');
  $('#unstick').onclick = () => {
    start();
    close();
  };

  // ---- quality ----
  let q = store.q || 'Auto',
    scale = 1,
    lvl = 'High';
  const PRE = {
    Low: [1, 1.1e6, 1024, 70, 0, 0],
    Medium: [1.5, 2.3e6, 2048, 100, 18, 1],
    High: [2, 3.7e6, 4096, 130, 24, 1],
  };
  const size = () => {
    const w = innerWidth,
      h = innerHeight,
      [d, mx] = PRE[lvl],
      dpr = Math.min(devicePixelRatio, d, Math.sqrt(mx / (w * h))) * (q === 'Auto' ? scale : 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  };
  const preset = (l) => {
    lvl = l;
    const p = PRE[l],
      s = world.sun.shadow;
    if (s.mapSize.x !== p[2]) {
      s.mapSize.set(p[2], p[2]);
      s.map?.dispose();
      s.map = null;
    }
    world.treeRange = p[3] + 40;
    world.grass.visible = !!p[5];
    world.grassR = p[4];
    if (world.mall)
      for (const o of [world.mall.mesh, ...world.mall.more()])
        o.material = l === 'Low' ? world.mall.plain : world.mall.fine;
    size();
  };
  const setQ = (v) => {
    q = v;
    scale = 1;
    preset(v === 'Auto' ? 'High' : v);
  };
  setQ(q);
  addEventListener('resize', size);
  let acc = 0,
    fr = 0,
    good = 0;
  const auto = (dt) => {
    acc += dt;
    fr++;
    if (acc < 1) return;
    const ms = (acc / fr) * 1000;
    if ($('#sf').checked)
      $('#fps').textContent =
        `${Math.round(1000 / ms)} fps, ${lvl}${q === 'Auto' ? ` at ${Math.round(scale * 100)}%` : ''}`;
    acc = fr = 0;
    if (q !== 'Auto' || document.hidden) return;
    if (ms > 19.5) {
      good = 0;
      if (scale > 0.72) {
        scale -= 0.1;
        size();
      } else if (lvl !== 'Low') {
        scale = 1;
        preset(lvl === 'High' ? 'Medium' : 'Low');
      }
    } else if (ms < 17.4 && ++good > 6 && scale < 1) {
      good = 0;
      scale = Math.min(1, scale + 0.1);
      size();
    }
  };
  const bind = (id, k, f, d) => {
    const e = $(id);
    if (store[k] !== undefined) e.value = store[k];
    e.oninput = () => {
      store[k] = e.value;
      save();
      f(e.value);
    };
    f(e.value, true);
  };
  bind('#q', 'q', (v, first) => {
    if (!first) setQ(v);
  });
  bind('#sens', 'sens', (v) => (player.sens = +v));
  bind('#vol', 'vol', (v) => (store.vol = +v));
  $('#sf').onchange = (e) => {
    if (!e.target.checked) $('#fps').textContent = '';
  };
  // ---- character: four colours and a hat ----
  const LOOK = {
    top: ['#sTop', 'Hoodie', ['#a6192e', '#2f5d8a', '#d9a23a', '#47724a', '#2b2d30', '#d8d3c6']],
    leg: ['#sLeg', 'Pants', ['#48566b', '#2a2c30', '#8a7a5f', '#6b4a3a', '#5d6b52', '#b9b4a8']],
    hair: ['#sHair', 'Hair', ['#241a15', '#5a3a22', '#a8743a', '#d8b46a', '#8a3b1e', '#3f7f86']],
    skin: ['#sSkin', 'Skin', ['#f1cfb2', '#dba97e', '#b98560', '#936140', '#6b432b', '#472c1d']],
  };
  for (const k in LOOK) {
    const [el, name, cols] = LOOK[k],
      set = (c) => {
        player.mats[k].color.set(c);
        store[k] = c;
        save();
        [...$(el).children].forEach((b) =>
          b.setAttribute('aria-pressed', b.classList.toggle('on', b.dataset.c === c)),
        );
      };
    cols.forEach((c, i) => {
      const b = document.createElement('button');
      b.style.background = c;
      b.dataset.c = c;
      b.setAttribute('aria-label', `${name} colour ${i + 1}`);
      b.onclick = () => set(c);
      $(el).append(b);
    });
    set(store[k] || { top: cols[0], leg: cols[0], hair: cols[0], skin: cols[2] }[k]);
  }
  const body = (n) => {
    player.setBody(n);
    store.body = player.kind;
    save();
    for (const b of $('#sBody').children)
      b.setAttribute('aria-pressed', b.classList.toggle('on', b.dataset.b === player.kind));
  };
  for (const b of $('#sBody').children) b.onclick = () => body(b.dataset.b);
  body(store.body);
  const fillHats = () => {
      const ok = { 'Raccoon hat': finds.got.size === finds.total, 'Grad cap': !!store.won },
        why = { 'Raccoon hat': 'find every landmark', 'Grad cap': 'get all ten things back' };
      $('#hat').innerHTML = '';
      for (const n in player.hats) {
        const o = new Option(why[n] && !ok[n] ? `${n} (${why[n]})` : n, n);
        o.disabled = why[n] && !ok[n];
        $('#hat').append(o);
      }
      $('#hat').value = store.hat || 'None';
    },
    wear = (n) => {
      player.setHat(n);
      store.hat = n;
      save();
    };
  $('#hat').onchange = (e) => wear(e.target.value);
  player.setHat(store.hat || 'None');

  // ---- title flyover, then play ----
  // [camera from, camera to, look at], all in the campus frame
  const FLY = [
    [
      [-262, 88, -7],
      [-282, 66, -11],
      [-278.5, 0, -8],
    ],
    [
      [-128, 64, 44],
      [-104, -58, 34],
      [0, 0, 0],
    ],
    [
      [-256, 9, 6],
      [-240, 4, 0],
      [-150, 0, -1.5],
    ],
    [
      [150, 44, 20],
      [214, 40, 16],
      [205, 112, 0],
    ],
    [
      [-318, -98, 24],
      [-392, -118, 27],
      [-385, -20, -4],
    ],
    [
      [70, 112, 40],
      [10, 128, 46],
      [-40, -30, 0],
    ],
  ];
  let flyT = 0;
  const fly = (dt) => {
      flyT += dt;
      const D = 10,
        [a, b, l] = FLY[Math.floor(flyT / D) % FLY.length],
        k = (flyT % D) / D,
        p = a.map((q, i) => lerp(q, b[i], k)),
        [x, z] = toXZ(p[0], p[1]),
        [lx, lz] = toXZ(l[0], l[1]);
      cam.position.set(x, p[2], z);
      cam.lookAt(lx, l[2], lz);
      shot.set(lx, l[2], lz);
      if (cam.fov !== 50) {
        cam.fov = 50;
        cam.updateProjectionMatrix();
      }
    },
    shot = new THREE.Vector3();
  const begin = () => {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    mode = 'play';
    $('#title').classList.add('hide');
    $('#legal').style.opacity = 0.6;
    $('#hud').classList.add('on');
    cv.focus();
    lock();
    player.cy = undefined;
    online();
    setTimeout(() => {
      if (sayT <= 0) say('Yellow dots on the map are raccoons with your stuff.');
    }, 1500);
  };
  let aimed = null,
    time = 0;
  const focus = new THREE.Vector3();
  const tick = (dt, real = dt) => {
    time += dt;
    U.uTime.value = time;
    if ((dayT += real) > 0.25) {
      dayT = 0;
      day();
    }
    const inp = { x: 0, z: 0, run: false, jump: false };
    if (mode === 'play') {
      const k = (c) => keys.has(c);
      inp.z = (k('KeyW') || k('ArrowUp')) - (k('KeyS') || k('ArrowDown'));
      inp.x = (k('KeyA') || k('ArrowLeft')) - (k('KeyD') || k('ArrowRight'));
      inp.run = k('ShiftLeft') || k('ShiftRight');
      inp.jump = jump;
      inp.brake = k('KeyS');
      jump = false;
    }
    if (mode !== 'pause') {
      if (mode === 'play') {
        if (player.emote) {
          player.emT += dt;
          if (inp.x || inp.z || inp.jump || player.riding || player.emT > EMOTES[player.emote][2])
            player.emote = 0;
        }
        player.update(dt, inp, time);
        if (!player.sky || (player.sky.alt < 12 && player.sky.st > 1)) rac.update(dt, time);
        if (player.rescued) {
          player.rescued = false;
          player.cy = undefined;
          say('A raccoon threw you a rope. Back up you go.');
        }
        if (player.edge && sayT <= 0) say('The mountain keeps going. The map does not.');
      } else {
        rac.list.forEach((r) => {
          r.g.visible = true;
          r.pose(dt, time);
        });
        player.animate(dt, 0, time);
      }
      for (const f of world.update) f(time);
      ppl.update(dt, time, mode === 'play' ? player.pos : cam.position);
    }
    if (mode === 'title' && !looking)
      cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.19, innerWidth, innerHeight);
    else if (cam.view?.enabled) cam.clearViewOffset(); // on the title screen the campus sits above the red band
    if (looking) {
      player.g.visible = true;
      if (mode === 'pause') player.animate(dt, 0, time);
      const a = lookYaw + 0.38,
        s = player.riding ? 4.4 : 3.1,
        cx = Math.sin(a),
        cz = Math.cos(a),
        side = innerWidth > 760 ? 0.75 : 0;
      cam.position.set(player.pos.x + cx * s, player.y + 1.45, player.pos.z + cz * s);
      cam.lookAt(player.pos.x - cz * side, player.y + 1.02, player.pos.z + cx * side);
      if (cam.fov !== 42) {
        cam.fov = 42;
        cam.updateProjectionMatrix();
      }
    } else if (mode === 'title') fly(dt);
    else if (mode === 'play') player.camera(dt);
    if (mode !== 'title' || looking) {
      focus.copy(player.pos);
      if (player.sky) {
        focus.y = player.y - player.sky.alt;
        if (player.sky.st > 1) $('#alt').textContent = `${Math.max(0, Math.round(player.sky.alt))} m`;
      } else if ($('#alt').textContent) $('#alt').textContent = '';
      if (mode === 'play') {
        idle += dt;
        if (player.riding && idle > 1.6 && player.speed > 2) {
          let d = (player.face - player.yaw) % 6.2832;
          if (d > Math.PI) d -= 6.2832;
          if (d < -Math.PI) d += 6.2832;
          player.yaw += d * (1 - Math.exp(-1.4 * dt));
        }
      }
    } else focus.copy(cam.position).lerp(shot, 0.6);
    webs.frame(dt, world.sun);
    if (webs.on) {
      const a = webs.aim;
      if (a !== aimed) {
        if (!a !== !aimed) $('#ret').classList.toggle('hit', !!a);
        aimed = a;
      }
    }
    net.update(dt, time, cam);
    const S = world.sun.shadow.camera,
      half = mode === 'title' ? 130 : player.sky && player.sky.alt > 45 ? 190 : 68;
    if (S.right !== half) {
      S.left = S.bottom = -half;
      S.right = S.top = half;
      S.updateProjectionMatrix();
    }
    world.follow(cam.position, focus);
    world.lod(cam.position);
    world.tufts(player.pos);
    if (mode === 'play') {
      sayT -= dt;
      if (sayT <= 0) $('#say').classList.remove('s');
      placeT -= dt;
      if (placeT < -0.3) {
        const n = placeAt(player.pos.x, player.pos.z);
        if (n && n !== lastPlace && FINDS.some((f) => f.place === n)) {
          lastPlace = n;
          placeT = 0;
        } else if (n && n !== lastPlace) {
          lastPlace = n;
          $('#place').textContent = n;
          $('#place').classList.add('s');
          placeT = 2.6;
        } else {
          placeT = 0;
          $('#place').classList.remove('s');
        }
      }
      finds.update(dt, player, cam);
      if (keyT > 0 && (keyT -= dt) <= 0) {
        $('#keys').classList.add('fade');
        setTimeout(() => {
          if ($('#keys').classList.contains('fade')) keysOn(false);
        }, 800);
      }
      if (++mmF % 2 === 0) drawMini();
    }
  };
  let mmF = 0;
  // shadows are redrawn every second frame, which nobody can see at 60 a second, and it halves their cost
  scene.traverse((o) => {
    if (o.isInstancedMesh || (o.isMesh && o.parent === scene && !o.children.length && o !== player.blob)) {
      if (o.matrixAutoUpdate) {
        o.updateMatrix();
        if (o.isInstancedMesh || (!o.frustumCulled === false && o.geometry.attributes.position?.count > 200))
          o.matrixAutoUpdate = false;
      }
    }
  });
  let drawn = 0,
    lastT = null;
  renderer.shadowMap.autoUpdate = false;
  const draw = () => {
    const S = world.sun.shadow;
    if (drawn++ % 2 === 0 || !S.map || S.camera.right !== lastT) {
      renderer.shadowMap.needsUpdate = true;
      lastT = S.camera.right;
    }
    renderer.render(scene, cam);
  };
  bar(0.95);
  tick(0.016);
  await renderer.compileAsync(scene, cam);
  await pause();
  draw();
  bar(1);
  clearTimeout(slow);
  started = true;
  $('#menu').innerHTML =
    '<button id="play">Play</button><button class="lk" id="who">Character</button><button class="lk" id="opts">Settings</button>';
  counted();
  if (net.able) {
    $('#menu').insertAdjacentHTML(
      'afterbegin',
      '<label id="nm"><span>Your name, 3 letters</span><input id="name" maxlength="3" autocomplete="off" spellcheck="false" placeholder="SFU"></label>',
    );
    const e = $('#name');
    const abc = (s) => [...(s || '').replace(/[^\p{L}]/gu, '').toUpperCase()].slice(0, 3).join('');
    e.value = store.name = abc(store.name);
    e.oninput = (q) => {
      if (q?.isComposing) return;
      e.value = store.name = abc(e.value);
      save();
    };
    e.addEventListener('compositionend', () => e.oninput());
    e.onkeydown = (q) => {
      q.stopPropagation();
      if (q.key === 'Enter') begin();
    };
    $('#onrow').style.display = '';
    $('#son').checked = !store.solo;
    $('#son').onchange = (q) => {
      store.solo = q.target.checked ? 0 : 1;
      save();
      if (mode !== 'title') online();
      status();
    };
  }
  $('#play').onclick = begin;
  $('#who').onclick = () => open('#look');
  $('#opts').onclick = () => open('#set');
  if (dev)
    window.__rm = {
      webs,
      sling,
      skydive,
      dayAt,
      setDay: (k) => {
        hold = k;
        day();
      },
      net,
      emote,
      SPOTS,
      warp,
      pinAt,
      finds,
      FINDS,
      open,
      close,
      store,
      stepTo,
      hollow,
      polys,
      boxes,
      bounds: [X0, X1, Z0, Z1],
      stairs,
      THREE,
      scene,
      cam,
      renderer,
      world,
      player,
      rac,
      ppl,
      lm,
      collide,
      height,
      toXZ,
      toUV,
      begin,
      tick,
      draw,
      keys,
      setQ,
      step(n = 1, dt = 1 / 60) {
        for (let i = 0; i < n; i++) tick(dt);
        draw();
      },
      stop() {
        renderer.setAnimationLoop(null);
      },
      mode: () => mode,
      info: () => ({ ...renderer.info.render }),
    };
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const r = clamp((now - last) / 1000, 0, 0.25);
    last = now;
    tick(Math.min(r, 0.05));
    draw();
    auto(r);
  });
}
