// Drives the built game with real key state and checks the things that break: stairs, walls, bike, raccoons, win.
import { chromium } from 'playwright-core';
import fs from 'fs';
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  channel: process.env.CHROME ? undefined : 'chrome',
  args: [
    '--use-angle=swiftshader',
    '--use-gl=angle',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});
const p = await b.newPage({ viewport: { width: 900, height: 560 } }),
  errs = [];
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
p.on('pageerror', (e) => errs.push('PAGE ' + e.stack?.slice(0, 500)));
await p.goto('file://' + process.cwd() + '/dist/index.html?dev');
await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
const out = await p.evaluate(() => {
  const R = __rm,
    P = R.player,
    L = [],
    th = (13.3 * Math.PI) / 180,
    yaw = (d) => {
      const a = (d * Math.PI) / 180 + th;
      return Math.atan2(Math.cos(a), Math.sin(a));
    };
  R.stop();
  R.begin();
  const T = (n, ok, x) => L.push((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x),
    uv = () => R.toUV(P.pos.x, P.pos.z).map((q) => +q.toFixed(1));
  window.onerror = null;
  const go = (u, v, d, keys, s) => {
    const [x, z] = R.toXZ(u, v);
    P.place(x, z, yaw(d));
    P.yaw = yaw(d);
    R.keys.clear();
    keys.forEach((k) => R.keys.add(k));
    for (let i = 0; i < s * 60; i++) R.tick(1 / 60);
    R.keys.clear();
    for (let i = 0; i < 20; i++) R.tick(1 / 60);
    return uv();
  };
  let q = go(-205, 4, 0, ['KeyW', 'ShiftLeft'], 30);
  T('Mall to AQ on foot', q[0] > -60 && Math.abs(P.y) < 1, q + ' y=' + P.y.toFixed(2));
  q = go(-243, -2, 180, ['KeyW', 'ShiftLeft'], 14);
  T(
    'Plaza down to buses, up to West Mall',
    q[0] < -315 && Math.abs(P.y + 6.75) < 0.3,
    q + ' y=' + P.y.toFixed(2),
  );
  q = go(40, 3, 0, ['KeyW'], 12);
  T('AQ gardens out the east side', q[0] > 66, q + ' y=' + P.y.toFixed(2));
  q = go(-80, 15.9, 180, ['KeyW', 'ShiftLeft'], 36);
  T('Upper walkway, AQ to West Mall', q[0] < -325 && P.y > -3.8, q + ' y=' + P.y.toFixed(2));
  for (const [n, u, v, d] of [
    ['east end, north side', -140, -11.4, 0],
    ['east end, south side', -140, 11.8, 0],
    ['west end, north side', -211, -11.4, 180],
    ['west end, south side', -211, 11.8, 180],
  ]) {
    const [x, z] = R.toXZ(u, v);
    P.place(x, z, yaw(d), -3.5);
    const y0 = P.y;
    q = [0, 0];
    P.yaw = yaw(d);
    R.keys.add('KeyW');
    for (let i = 0; i < 150; i++) R.tick(1 / 60);
    R.keys.clear();
    const y1 = P.y;
    P.yaw = yaw(d + 180);
    R.keys.add('KeyW');
    for (let i = 0; i < 200; i++) R.tick(1 / 60);
    R.keys.clear();
    T(
      'Mall side stair, ' + n,
      y0 > -3.6 && y1 < -5.8 && P.y > -3.6,
      [y0, y1, P.y].map((h) => h.toFixed(2)),
    );
  }
  q = go(-175.1, 0, -90, ['KeyW'], 7);
  T('Mall, open arcade on the north side', q[1] < -15, q + ' y=' + P.y.toFixed(2));
  q = go(-62, 0, -90, ['KeyW'], 18);
  T('AQ west wing, up the steps to the north wing', P.y > 1.2, q + ' y=' + P.y.toFixed(2));
  q = go(-278.75, 2, 90, ['KeyW'], 5);
  T('Hall, down the steps to the south forecourt', q[1] > 18 && P.y < -14, q + ' y=' + P.y.toFixed(2));
  q = go(-278.75, -20.5, 90, ['KeyW'], 4);
  T('North forecourt, up the steps into the hall', Math.abs(P.y + 13.2) < 0.2, q + ' y=' + P.y.toFixed(2));
  q = go(-258.5, 28, -90, ['KeyW', 'ShiftLeft'], 9);
  T('East road runs through', q[1] < -30 && P.y < -14.5, q + ' y=' + P.y.toFixed(2));
  q = go(-298, -27, 90, ['KeyW', 'ShiftLeft'], 9);
  T('West road runs through', q[1] > 25 && P.y < -14, q + ' y=' + P.y.toFixed(2));
  for (const [n, u, v, d, e] of [
    ['south-east', -256.4, 6.4, 0, 90],
    ['north-east', -256.4, -7.4, 0, -90],
    ['south-west', -301.1, 6.4, 180, 90],
    ['north-west', -301.1, -7.4, 180, -90],
  ]) {
    const [x, z] = R.toXZ(u, v);
    P.place(x, z, yaw(d), -8.9);
    P.yaw = yaw(d);
    const w = (dd, s) => {
      P.yaw = yaw(dd);
      R.keys.add('KeyW');
      for (let i = 0; i < s * 60; i++) R.tick(1 / 60);
      R.keys.clear();
    };
    w(d, 4.5);
    w(e, 4);
    q = uv();
    T('Side stair, ' + n + ', up to the walkway', Math.abs(P.y + 3.3) < 0.4, q + ' y=' + P.y.toFixed(2));
  }
  q = go(-390, -70, 90, ['KeyW'], 9);
  T('West Mall north stairs', P.y > -14.6, q + ' y=' + P.y.toFixed(2));
  q = go(4.8, 45, 90, ['KeyW'], 12);
  T('AQ, up the steps to the south wing', q[1] > 66 && P.y > 1.2, q + ' y=' + P.y.toFixed(2));
  q = go(-52, 8, 0, ['KeyW'], 11);
  T('Pond bridge', q[0] > -20 && P.y > -0.7, q + ' y=' + P.y.toFixed(2));
  q = go(-30, -50, 90, ['KeyW'], 9);
  T('Pond blocks walking', q[1] < -36, q);
  q = go(14.5, 46, -90, ['KeyW'], 7);
  T('Mound climbable', P.y > 4, q + ' y=' + P.y.toFixed(2));
  q = go(-97.4, 6, 90, ['KeyW'], 5);
  T(
    'Mall to the SUB plaza, between the piers',
    q[1] > 18.5 && Math.abs(P.y + 6.9) < 0.1,
    q + ' y=' + P.y.toFixed(2),
  );
  q = go(-102.2, -20, -90, ['KeyW'], 2);
  T('North plaza is flat', Math.abs(P.y + 6.9) < 0.1, q + ' y=' + P.y.toFixed(2));
  q = go(-102.2, -24, 90, ['KeyW'], 5);
  T('North plaza to the Mall, between the piers', q[1] > -11, q + ' y=' + P.y.toFixed(2));
  q = go(-86.1, -149.5, 90, ['KeyW'], 5);
  T('Brown Hall, first outside stairs', P.y > -10 && q[1] > -137.5, q + ' y=' + P.y.toFixed(2));
  q = go(-83, -123.5, 90, ['KeyW'], 5);
  T('Brown Hall, second outside stairs', P.y > -7.5 && q[1] > -112.5, q + ' y=' + P.y.toFixed(2));
  q = go(-69, -184.6, 0, ['KeyW'], 10);
  T(
    'Brown Hall, steps from the road up to the deck',
    Math.abs(P.y + 11.1) < 0.1 && q[0] > -45,
    q + ' y=' + P.y.toFixed(2),
  );
  {
    const [x, z] = R.toXZ(-79.5, -60);
    P.place(x, z, yaw(-90), -3.5);
    P.yaw = yaw(-90);
    R.keys.add('KeyW');
    for (let i = 0; i < 900; i++) R.tick(1 / 60);
    R.keys.clear();
    q = uv();
    T(
      'Raised walk from the AQ over to Brown Hall',
      q[1] < -99 && Math.abs(P.y + 3.5) < 0.1,
      q + ' y=' + P.y.toFixed(2),
    );
  }
  {
    const [x, z] = R.toXZ(6.8, -69.5);
    P.place(x, z, yaw(-90), 1.5);
    const w = (d, t) => {
      P.yaw = yaw(d);
      R.keys.add('KeyW');
      for (let i = 0; i < t * 60; i++) R.tick(1 / 60);
      R.keys.clear();
      for (let i = 0; i < 15; i++) R.tick(1 / 60);
    };
    w(-90, 8.6);
    q = uv();
    T(
      'AQ stairs down to the Education plaza',
      Math.abs(P.y + 3.48) < 0.1 && q[1] < -94,
      q + ' y=' + P.y.toFixed(2),
    );
    P.place(...R.toXZ(4, -96.2), yaw(180), -3.4);
    w(180, 2.2);
    q = uv();
    T('Plaza steps down to the pond landing', Math.abs(P.y + 5.6) < 0.1, q + ' y=' + P.y.toFixed(2));
    P.place(...R.toXZ(-6.4, -92), yaw(120), -5.5);
    w(122, 4.2);
    q = uv();
    T('Broad steps down beside the pond', P.y < -6.8, q + ' y=' + P.y.toFixed(2));
    P.place(...R.toXZ(5, -111.5), yaw(-90), -3.4);
    w(-90, 10);
    q = uv();
    T('Plaza steps down to the north court', P.y < -8 && q[1] < -131, q + ' y=' + P.y.toFixed(2));
  }
  {
    let bad = 0,
      n = 0,
      calls = 0;
    for (const [u, v] of [
      [33, -127],
      [-13.2, -105],
      [9.4, -112],
      [58.6, -139],
      [60, -136],
      [-82.8, -155],
      [-75, -186],
      [6, -125],
      [24, -150],
      [50, -152.6],
      [-60, -187],
      [-66, -68],
      [86, -153],
      [99, -126],
    ])
      for (let d = 0; d < 360; d += 45) {
        const [x, z] = R.toXZ(u, v);
        P.riding = false;
        P.bike.state = 'parked';
        P.place(x, z, yaw(d), 1.5);
        if (R.hollow(x, z, P.y)) continue;
        P.bike.pos.set(0, 0, 0);
        n++;
        const a = P.toggleBike();
        if (a === 'called') calls++;
        P.toggleBike();
        R.keys.add('KeyW');
        for (let i = 0; i < 40; i++) R.tick(1 / 60);
        R.keys.clear();
        if (R.hollow(P.pos.x, P.pos.z, P.y)) bad++;
        if (P.riding) P.toggleBike();
        if (R.hollow(P.pos.x, P.pos.z, P.y)) bad++;
      }
    T(
      'Calling the bike beside walls (' + calls + ' calls) never puts you inside a building',
      !bad && calls > 60,
      bad + ' of ' + n,
    );
    P.riding = false;
    P.bike.state = 'parked';
  }
  q = go(110, 59.3, 0, ['KeyW'], 13);
  T(
    'Walk north of Shrum runs straight and level',
    q[0] > 148 && Math.abs(q[1] - 59.3) < 0.3 && Math.abs(P.y + 3.57) < 0.06,
    q + ' y=' + P.y.toFixed(2),
  );
  {
    let w = 0;
    for (let u = 107; u < 163; u += 0.5)
      for (let v = 58; v < 60.7; v += 0.5) {
        const [x, z] = R.toXZ(u, v);
        w = Math.max(w, Math.abs(R.height(x, z) + 3.58));
      }
    T('No bumps anywhere on it', w < 0.05, w.toFixed(3));
  }
  {
    const [x, z] = R.toXZ(161.6, 59);
    P.place(x, z, yaw(90));
    const w = (d, t) => {
      P.yaw = yaw(d);
      R.keys.add('KeyW');
      R.keys.add('ShiftLeft');
      for (let i = 0; i < t * 60; i++) R.tick(1 / 60);
      R.keys.clear();
    };
    w(90, 1.9);
    P.place(...R.toXZ(162, 72.8), yaw(0), -2.4);
    w(0, 10.2);
    q = uv();
    T('On round to the front of ASB', q[0] > 228 && Math.abs(P.y + 2.52) < 0.1, q + ' y=' + P.y.toFixed(2));
    P.place(...R.toXZ(242, 84.5), yaw(180), -2.5);
    w(180, 4);
    q = uv();
    T('Up to the red ASB doors', q[0] < 230.4, q + ' y=' + P.y.toFixed(2));
  }
  {
    const bad = [];
    let n = 0;
    for (const bike of [0, 1])
      for (const [u, v, d] of [
        [-60, -68, -90],
        [-40, -68, -90],
        [-20, -68, -90],
        [-69, -69.5, -90],
        [-69, -69.5, -135],
        [-70, -40, 180],
        [-70, 40, 180],
        [-72.5, -60, -90],
        [-72.5, -68, 180],
        [-72.5, -68, -135],
        [-79.5, -50, 180],
        [-79.5, -60, -90],
        [-50, 67.5, 90],
      ])
        for (const wait of [10, 25, 40]) {
          const [x, z] = R.toXZ(u, v);
          P.riding = false;
          P.place(x, z, yaw(d), v === -50 || u === -79.5 ? -3.5 : 1.5);
          if (bike) {
            P.parkBike(x, z, yaw(d), P.y);
            P.riding = true;
            P.bike.state = 'ridden';
          }
          P.yaw = yaw(d);
          const y0 = P.y;
          R.keys.add('KeyW');
          R.keys.add('ShiftLeft');
          n++;
          let lo = 9;
          for (let i = 0; i < 150; i++) {
            if (i >= wait && P.ground) {
              dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
              dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
            }
            R.tick(1 / 60);
            lo = Math.min(lo, P.y);
          }
          R.keys.clear();
          if (lo < y0 - 2) bad.push([bike ? 'bike' : 'foot', u, v, d, lo.toFixed(1)].join(' '));
        }
    P.riding = false;
    P.bike.state = 'parked';
    T(
      'AQ edges: ' + n + ' running jumps, on foot and by bike, never go over a wall',
      !bad.length,
      [...new Set(bad)].join(' | '),
    );
  }
  {
    const [x, z] = R.toXZ(-71, -77);
    P.place(x, z, 0);
    P.lip = [...R.toXZ(-60, -69), 1.3];
    P.lip = [P.lip[0], P.lip[1], 1.3];
    P.pit = [P.pos.x, P.pos.z, 0];
    R.keys.add('KeyW');
    for (let i = 0; i < 330; i++) {
      P.yaw += 0.05;
      R.tick(1 / 60);
    }
    R.keys.clear();
    T('Stuck in a pit: put back on the edge', P.y > 1, uv() + ' y=' + P.y.toFixed(2));
  }
  for (const m of [-1, 1]) {
    q = go(-69.5, 47.5 * m, 90 * m + (m > 0 ? -5 : 5), ['KeyW'], 6);
    T(
      'AQ west ' + (m < 0 ? 'north' : 'south') + ' ramp up to the raised walk',
      P.y > 1.2 && Math.abs(q[1]) > 66.5,
      q + ' y=' + P.y.toFixed(2),
    );
  }
  q = go(-64, -69.4, 0, ['KeyW'], 24);
  T(
    'Raised walk along the north of the AQ is level',
    q[0] > 0 && q[0] < 66 && Math.abs(P.y - 1.3) < 0.25,
    q + ' y=' + P.y.toFixed(2),
  );
  {
    const o = [];
    for (const v of [-71, -69.4, -67.5])
      for (let u = 64; u < 76; u += 0.25) {
        const h = (t) => {
            const [x, z] = R.toXZ(t, v);
            return R.height(x, z, 1.6);
          },
          d = Math.abs(h(u + 0.25) - h(u));
        if (d > 0.3) o.push(u + ',' + v + ' ' + d.toFixed(2));
      }
    T('AQ raised walk meets the path at its east end', !o.length, o.join(' | '));
  }
  {
    const bad = [];
    for (let u = -73.8; u < 66.4; u += 0.5)
      for (let v = -71.7; v < 69; v += 0.5) {
        const west = u < -66.8 && Math.abs(v) > 20,
          out = u > -66.4 && v < -66.95,
          so = u > -66.4 && u < -33.8 && v > 66.95 && v < 69.1;
        if (!west && !out && !so) continue;
        const h = (a, c) => {
            const [x, z] = R.toXZ(a, c);
            return R.height(x, z, 1.6);
          },
          y = h(u, v);
        for (const [a, c] of [
          [0.25, 0],
          [0, 0.25],
        ]) {
          const y2 = h(u + a, v + c);
          if (Math.abs(y2 - y) > 0.08 && !(Math.abs(u + 70.6) < 0.5) && !(Math.abs(u + 66.5) < 0.6))
            bad.push(u.toFixed(1) + ',' + v.toFixed(1) + ' ' + (y2 - y).toFixed(2));
        }
      }
    T(
      'AQ outer walks and west terrace have no bumps',
      !bad.length,
      bad.length + ' ' + bad.slice(0, 5).join(' | '),
    );
  }
  q = go(-91, 24, 90, ['KeyW'], 16);
  T(
    'SUB plaza, south under the glass bridge',
    q[1] > 71 && Math.abs(P.y + 6.9) < 0.1,
    q + ' y=' + P.y.toFixed(2),
  );
  q = go(-84, 72, 90, ['KeyW'], 8);
  T('SUB plaza, down the south stairs', q[1] > 88 && P.y < -9, q + ' y=' + P.y.toFixed(2));
  {
    const [x, z] = R.toXZ(-79.5, 20);
    P.place(x, z, yaw(90), -3.4);
    R.keys.clear();
    R.keys.add('KeyW');
    for (let i = 0; i < 480; i++) R.tick(1 / 60);
    R.keys.clear();
    T(
      'Raised walk beside the SUB plaza',
      Math.abs(P.y + 3.5) < 0.1 && R.toUV(P.pos.x, P.pos.z)[1] > 40,
      R.toUV(P.pos.x, P.pos.z).map((q) => q.toFixed(1)) + ' y=' + P.y.toFixed(2),
    );
  }
  for (const [n, u, v, d] of [
    ['Library wall', -175, 0, -90],
    ['Student side wall', -175, 0, 90],
    ['ASB wall', 250, 118, 180],
    ['West Mall wall', -314, 8, 180],
  ]) {
    const a = go(u, v, d, ['KeyW', 'ShiftLeft'], 6),
      [x, z] = R.toXZ(...a);
    T(n + ' is solid', Math.hypot(a[0] - u, a[1] - v) < 30, a);
  }
  {
    let bad = [],
      n = 0,
      last = '';
    for (const S of R.stairs) {
      const go2 = (a, b, y0, y1) => {
        const yw = Math.atan2(b[0] - a[0], b[1] - a[1]);
        P.place(a[0] - Math.sin(yw) * 0.2, a[1] - Math.cos(yw) * 0.2, yw);
        P.y = P.pos.y = y0;
        R.keys.clear();
        R.keys.add('KeyW');
        let top = P.y,
          lo = P.y;
        const pts = y1 > y0 ? S.p.slice(1) : S.p.slice(0, -1).reverse();
        let i = 0;
        for (let k = 0; k < (S.L / 3 + 3) * 60 && i < pts.length; k++) {
          P.yaw = Math.atan2(pts[i][0] - P.pos.x, pts[i][1] - P.pos.z);
          R.tick(1 / 60);
          if (Math.hypot(pts[i][0] - P.pos.x, pts[i][1] - P.pos.z) < 0.45) i++;
        }
        R.keys.clear();
        last =
          R.toUV(P.pos.x, P.pos.z).map((q) => q.toFixed(1)) +
          ' y' +
          P.y.toFixed(1) +
          ' want ' +
          R.toUV(...(pts[i] || pts[0])).map((q) => q.toFixed(1));
        return i === pts.length;
      };
      const y0 = S.Y[0],
        y1 = S.Y[S.Y.length - 1],
        a = S.p[0],
        z = S.p[S.p.length - 1];
      n++;
      const up = go2(a, S.p[1], y0, y1),
        lastUp = ' stuck ' + last,
        dn = go2(z, S.p[S.p.length - 2], y1, y0);
      if (!up || !dn) bad.push(R.toUV(...a).map(Math.round) + (up ? ' down' : ' up') + (up ? last : lastUp));
    }
    T(
      'Outdoor stairs climbable both ways',
      bad.length === 0,
      n - bad.length + ' of ' + n + ' ' + bad.join(' | '),
    );
  }
  P.placeBike = 0;
  {
    const [x, z] = R.toXZ(-205, 10);
    P.place(x, z, yaw(0));
    P.parkBike(x, z, yaw(0));
    P.yaw = yaw(0);
    const a = P.toggleBike();
    R.keys.add('KeyW');
    R.keys.add('ShiftLeft');
    let top = 0;
    for (let i = 0; i < 600; i++) {
      R.tick(1 / 60);
      top = Math.max(top, P.speed);
    }
    R.keys.clear();
    T('Bike rides', a === 'on' && top > 10, 'top ' + top.toFixed(1) + ' m/s, at ' + uv());
    for (let i = 0; i < 90; i++) R.tick(1 / 60);
    T('Bike gets off', P.toggleBike() === 'off', '');
  }
  // catch every thief by chasing on foot with a simple pursuit
  let times = [];
  for (const it of R.rac.items) {
    if (!it.r) continue;
    const r = it.r,
      nm = it.name;
    r.st = 'idle';
    r.t = 0;
    let best = null;
    for (let k = 0; k < 24 && !best; k++) {
      const a = k * 0.7,
        x = r.x + Math.cos(a) * 12,
        z = r.z + Math.sin(a) * 12;
      if (Math.abs(R.height(x, z) - r.y) < 1) {
        P.place(x, z, 0);
        best = 1;
      }
    }
    let t = 0,
      tries = 0,
      dodge = 0,
      side = 1.35;
    R.keys.clear();
    R.keys.add('KeyW');
    R.keys.add('ShiftLeft');
    while (it.r && t < 60) {
      R.rac.cool = 99;
      const ox = P.pos.x,
        oz = P.pos.z;
      P.yaw = Math.atan2(it.r.x - P.pos.x, it.r.z - P.pos.z) + (dodge > 0 ? side : 0);
      dodge -= 1 / 60;
      R.tick(1 / 60);
      t += 1 / 60;
      if (it.r && Math.floor(t / 12) > tries) {
        tries++;
        const k = tries * 1.9 + 1,
          x = r.x + Math.cos(k) * 5,
          z = r.z + Math.sin(k) * 5;
        if (Math.abs(R.height(x, z) - r.y) < 1) P.place(x, z, 0);
      }
      if (Math.hypot(P.pos.x - ox, P.pos.z - oz) < 0.03) {
        if (dodge <= 0) {
          dodge = 0.9;
          side = -side * (1 + 0.0);
        }
      }
    }
    R.keys.clear();
    times.push(
      nm.split(' ').slice(-2).join(' ') +
        ' ' +
        (it.r
          ? 'NOT CAUGHT at ' +
            R.toUV(r.x, r.z).map((q) => q.toFixed(1)) +
            ' y' +
            r.y.toFixed(1) +
            ' ' +
            r.st +
            ' | me ' +
            uv() +
            ' y' +
            P.y.toFixed(1) +
            ' v' +
            P.speed.toFixed(1) +
            ' ground ' +
            P.ground
          : t.toFixed(0) + 's'),
    );
    for (let i = 0; i < 30; i++) R.tick(1 / 60);
  }
  T(
    'All items recoverable',
    times.every((s) => !/NOT/.test(s)),
    times.join(', '),
  );
  T('Win state', R.rac.done, document.querySelector('#tally').textContent);
  P.used = true;
  R.rac.done = false;
  {
    // pickpocket: stand still near a bin raccoon with the cooldown spent
    const rr = R.rac.list.find((r) => r.kind === 'bin'),
      n0 = R.rac.got.length;
    R.rac.cool = -1;
    rr.st = 'idle';
    rr.t = 0;
    let t = 0,
      ok = 0;
    const a = rr.yaw;
    for (let k = 0; k < 20 && !ok; k++) {
      const x = rr.x + Math.cos(k) * 8,
        z = rr.z + Math.sin(k) * 8;
      if (Math.abs(R.height(x, z) - rr.y) < 0.6) {
        P.place(x, z, 0);
        ok = 1;
      }
    }
    while (t < 60 && R.rac.got.length === n0) {
      if (rr.st === 'return' || rr.st === 'loot') {
        rr.st = 'idle';
        rr.t = 0;
      }
      R.rac.cool = Math.min(R.rac.cool, rr.st === 'sneak' ? 50 : -1);
      R.tick(1 / 60);
      t += 1 / 60;
    }
    T('Raccoon pickpockets you', R.rac.got.length < n0, t.toFixed(0) + 's');
  }
  {
    // leave the bike alone until a raccoon takes it, then chase it down
    const [x, z] = R.toXZ(-232, 9);
    P.parkBike(x, z, 0);
    const [a, c] = R.toXZ(-150, 4);
    P.place(a, c, 0);
    let t = 0;
    while (P.bike.state !== 'stolen' && t < 900) {
      R.tick(1 / 20);
      t += 1 / 20;
    }
    T('Raccoon steals the bike', P.bike.state === 'stolen', t.toFixed(0) + 's alone');
    P.place(x, z, 0);
    t = 0;
    R.keys.add('KeyW');
    R.keys.add('ShiftLeft');
    while (P.bike.state === 'stolen' && t < 120) {
      const b = P.bike.pos;
      P.yaw = Math.atan2(b.x - P.pos.x, b.z - P.pos.z);
      R.tick(1 / 60);
      t += 1 / 60;
    }
    R.keys.clear();
    T('Bike can be won back', P.bike.state === 'parked', t.toFixed(0) + 's');
  }
  {
    const [x, z] = R.toXZ(-232, 9),
      [a, c] = R.toXZ(-150, 4);
    P.place(a, c, 0);
    P.parkBike(x, z, 0);
    let t = 0;
    while (P.bike.state !== 'stolen' && t++ < 18000) R.tick(1 / 20);
    P.parkBike(x, z, 0);
    for (let i = 0; i < 100; i++) R.tick(1 / 20);
    T('Reclaimed bike stays put', P.bike.pos.distanceTo({ x, y: P.bike.pos.y, z }) < 0.1, '');
  }
  {
    const W2 = R.ppl.list.filter((p) => p.st === 'walk'),
      bad = [];
    R.keys.clear();
    const far = new Map();
    for (const p of W2) far.set(p, [p.x, p.z, 0]);
    for (let i = 0; i < 3600; i++)
      for (const p of W2) {
        R.ppl.think(p, 1 / 30, i / 30);
        p.y += (R.height(p.x, p.z, p.y) - p.y) * 0.3;
        const f = far.get(p);
        f[2] = Math.max(f[2], Math.hypot(p.x - f[0], p.z - f[1]));
      }
    for (const p of W2) {
      const f = far.get(p);
      if (f[2] < 8) bad.push(R.toUV(p.x, p.z).map((q) => q.toFixed(0)) + ' went ' + f[2].toFixed(0) + ' m');
    }
    T(
      'Students keep walking',
      !bad.length,
      W2.length + ' walkers of ' + R.ppl.list.length + ' ' + bad.join(' | '),
    );
  }
  {
    const t0 = performance.now();
    for (let i = 0; i < 400; i++) R.tick(1 / 60);
    L.push(
      'INFO game logic ' +
        ((performance.now() - t0) / 400).toFixed(2) +
        ' ms per frame on this 2-core machine',
    );
  }
  return L;
});
console.log(out.join('\n'));
if (errs.length) console.log('ERRORS', errs.slice(0, 5).join('\n'));
await b.close();
process.exit(errs.length || out.some((s) => s.startsWith('FAIL')) ? 1 : 0);
