// The web slinger: latching, swinging, chaining lines, roofs, and random swings that must always end somewhere you can walk away from.
import { chromium } from 'playwright-core';
const out = process.argv[2] || 'shots';
const b = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : 'chrome',
    args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader'],
  }),
  p = await b.newPage({ viewport: { width: 1100, height: 620 } }),
  errs = [];
p.setDefaultTimeout(400000);
p.on('pageerror', (e) => errs.push(e.stack.slice(0, 400)));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const T = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x);
await p.goto('file://' + process.cwd() + '/dist/index.html?dev');
await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
await p.evaluate(() => __rm.stop());
await p.click('#play');
await p.evaluate(() => {
  const R = __rm;
  window.put = (u, v, d, pitch, y) => {
    const [x, z] = R.toXZ(u, v),
      a = ((d + 13.3) * Math.PI) / 180;
    R.player.place(x, z, Math.atan2(Math.cos(a), Math.sin(a)), y);
    R.player.pitch = pitch;
    R.player.cy = undefined;
    for (let i = 0; i < 30; i++) R.tick(1 / 60);
  };
  window.go = (s, f) => {
    for (let i = 0; i < s * 60; i++) {
      R.tick(1 / 60);
      f?.();
    }
  };
});
const shot = async (n) => {
  await p.evaluate(() => __rm.draw());
  await p.screenshot({ path: `${out}/${n}.png` });
};
await p.keyboard.press('r');
T(
  'R takes it out',
  await p.evaluate(() => __rm.webs.on && document.querySelector('#hud').classList.contains('web')),
);
let r = await p.evaluate(() => {
  put(-190, 0, 0, -0.45, -6.8);
  const t = performance.now(),
    s = __rm.webs.shoot(),
    ms = performance.now() - t;
  go(0.06);
  return [s, __rm.webs.line?.end.y, ms];
});
T('Latches onto the Mall roof', r[0] === 'ok' && r[1] > 3, JSON.stringify(r));
await shot('w_fire');
r = await p.evaluate(() => {
  let top = 0,
    hi = -99,
    lo = 99;
  __rm.keys.add('KeyW');
  go(1.1, () => {
    const P = __rm.player;
    top = Math.max(top, P.air?.v.length() || 0);
    hi = Math.max(hi, P.y);
  });
  return [top, hi, !!__rm.player.air?.rope];
});
T('Swings', r[0] > 6 && r[1] > -6 && r[2], JSON.stringify(r));
await shot('w_swing');
r = await p.evaluate(() => {
  const a = __rm.player.swing?.a.clone();
  __rm.player.pitch = -0.35;
  go(0.1);
  const s = __rm.webs.shoot();
  go(0.35);
  return [s, a && a.distanceTo(__rm.player.swing.a), __rm.webs.lines.filter((l) => l.live).length];
});
T('New line in mid-swing', r[0] === 'ok' && r[1] > 1 && r[2] === 2, JSON.stringify(r));
await shot('w_chain');
await p.keyboard.press('Space');
await p.evaluate(() => go(0.25));
T('Space lets go', await p.evaluate(() => !__rm.player.swing && !!__rm.player.air));
await shot('w_free');
r = await p.evaluate(() => {
  __rm.keys.clear();
  go(4);
  const P = __rm.player;
  return [P.ground, !P.air, P.y];
});
T('Lands and walks on', r[0] && r[1], JSON.stringify(r));
r = await p.evaluate(() => {
  put(92, 0, 180, -0.38);
  const s = __rm.webs.shoot();
  let hi = -99;
  for (let i = 0; i < 40 && __rm.player.y < 12; i++) {
    go(0.2);
    hi = Math.max(hi, __rm.player.y);
    if (!__rm.player.swing) {
      __rm.player.pitch = -0.5;
      __rm.webs.shoot();
    }
  }
  return [s, hi];
});
T('Climbs the outside of the AQ', r[0] === 'ok' && r[1] > 5, JSON.stringify(r));
await shot('w_climb');
r = await p.evaluate(() => {
  const R = __rm,
    P = R.player,
    [x, z] = R.toXZ(0, -60);
  R.webs.letGo(false);
  P.place(x, z, 0);
  P.pos.y = P.y = 24;
  P.ground = false;
  P.air = { v: new R.THREE.Vector3(), t: 0 };
  go(3);
  const y = P.y;
  R.keys.add('KeyW');
  P.yaw = Math.PI / 2 - 0.23;
  go(1.5);
  R.keys.clear();
  go(0.3);
  return [y, P.y, P.ground, !!P.air];
});
T('Stands and walks on the AQ roof', r[0] > 12 && r[1] > 12 && r[2] && r[3], JSON.stringify(r));
await p.evaluate(() => {
  __rm.player.pitch = 0.3;
  go(0.4);
});
await shot('w_roof');
await p.evaluate(() => {
  put(-160, 0, 0, 0.1, -6.8);
  __rm.sling();
});
T('R puts it away', await p.evaluate(() => !__rm.webs.on));
await p.evaluate(() => {
  __rm.sling();
  __rm.warp('aq');
});
T('Teleport is safe', await p.evaluate(() => !__rm.player.air));
r = await p.evaluate(() => {
  const R = __rm;
  put(-160, 60, 0, 0.1);
  R.skydive();
  go(3);
  let n = 0,
    s;
  while (R.player.sky && n++ < 600) {
    go(0.1);
    R.player.pitch = 0.6;
    if (R.player.sky?.alt < 70) {
      go(0.02);
      s = R.webs.shoot();
      if (s === 'ok') break;
    }
  }
  return [s, !!R.player.swing];
});
T('Catches you out of a skydive', r[0] === 'ok' && r[1], JSON.stringify(r));
r = await p.evaluate(() => {
  const R = __rm,
    P = R.player;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    bad = [];
  let shots = 0,
    hits = 0,
    worst = 0,
    resc = 0,
    roofs = 0,
    ms = 0,
    frames = 0;
  for (let i = 0; i < 160; i++) {
    const u = -440 + rnd() * 760,
      v = -190 + rnd() * 400,
      [x, z] = R.toXZ(u, v);
    if (R.hollow(x, z, R.height(x, z))) continue;
    P.place(x, z, rnd() * 6.28);
    P.pitch = -0.2 - rnd() * 0.7;
    P.cy = undefined;
    go(0.2);
    const at = [u | 0, v | 0];
    R.keys.add('KeyW');
    for (let k = 0; k < 5; k++) {
      shots++;
      P.yaw += (rnd() - 0.5) * 1.6;
      go(0.05);
      if (R.webs.shoot() === 'ok') hits++;
      const t0 = performance.now();
      if (rnd() < 0.3) R.keys.add('ShiftLeft');
      go(0.4 + rnd() * 1.2, () => {
        if (!Number.isFinite(P.y) || P.y < -300 || P.y > 400) bad.push(['far', ...at]);
        if (P.rescued) resc++;
      });
      R.keys.delete('ShiftLeft');
      ms += performance.now() - t0;
      frames += 60;
      worst = Math.max(worst, P.air?.v.length() || 0);
      if (rnd() < 0.5) R.webs.letGo(true);
    }
    R.webs.letGo(false);
    R.keys.clear();
    go(5);
    if (P.air && P.ground) {
      roofs++;
      let ok = false;
      for (let a = 0; a < 6 && !ok; a++) {
        P.yaw = a * 1.05;
        R.keys.add('KeyW');
        R.keys.add('ShiftLeft');
        go(4, () => {});
        R.keys.clear();
        go(2.5);
        ok = !P.air || P.ground;
      }
      if (!ok) bad.push(['roof', ...at]);
    } else if (P.air) {
      const [a, c] = R.toUV(P.pos.x, P.pos.z);
      bad.push(['hang', ...at, a | 0, c | 0, P.y | 0]);
    } else if (R.hollow(P.pos.x, P.pos.z, P.y)) bad.push(['inside', ...at]);
    if (bad.length > 8) break;
  }
  return { bad, shots, hits, worst, resc, roofs, ms: ms / frames };
});
T('160 random swings end well', !r.bad.length, JSON.stringify(r));
T('No page errors', !errs.length, errs.slice(0, 2).join());
await b.close();
