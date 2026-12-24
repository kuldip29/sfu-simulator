// 90 random skydives: every one must land on open ground you can walk away from, outside all buildings.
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
const put = (u, v, d) =>
    p.evaluate(
      ([u, v, d]) => {
        const R = __rm,
          [x, z] = R.toXZ(u, v),
          a = ((d + 13.3) * Math.PI) / 180;
        R.player.place(x, z, Math.atan2(Math.cos(a), Math.sin(a)));
        R.player.cy = undefined;
      },
      [u, v, d],
    ),
  shot = async (n) => {
    await p.evaluate(() => __rm.draw());
    await p.screenshot({ path: `${out}/${n}.png` });
  },
  go = (s) =>
    p.evaluate((s) => {
      for (let i = 0; i < s * 60; i++) __rm.tick(1 / 60);
    }, s);
await put(-160, 0, 0);
await p.keyboard.press('f');
T('F launches you', await p.evaluate(() => __rm.player.sky?.st === 1));
await go(1.2);
await shot('s_up');
await go(2);
await p.evaluate(() => {
  __rm.player.pitch = 0.75;
  __rm.keys.add('KeyW');
});
await go(2.5);
await shot('s_free');
console.log(
  'INFO draw calls, triangles high up',
  await p.evaluate(() => {
    __rm.draw();
    return [__rm.renderer.info.render.calls, __rm.renderer.info.render.triangles];
  }),
);
await p.evaluate(() => {
  __rm.keys.clear();
});
await p.keyboard.press(' ');
await go(2);
T('Space opens the parachute', await p.evaluate(() => __rm.player.sky?.st === 3));
await p.evaluate(() => {
  __rm.player.pitch = 0.3;
});
await go(1);
await shot('s_chute');
let k = 0;
while (k++ < 90 && (await p.evaluate(() => !!__rm.player.sky && __rm.player.sky.alt > 9))) await go(1);
await p.evaluate(() => {
  __rm.player.pitch = 0.1;
});
await go(0.5);
await shot('s_low');
await go(12);
T('and you land', await p.evaluate(() => !__rm.player.sky && __rm.player.ground));
await shot('s_land');
await put(-160, 0, 0);
await p.evaluate(() => {
  const P = __rm.player;
  P.parkBike(P.pos.x, P.pos.z, P.yaw, P.y);
  P.toggleBike();
  __rm.skydive();
});
T(
  'From the bike: bike stays parked',
  await p.evaluate(() => !__rm.player.riding && __rm.player.bike.state === 'parked'),
);
await go(1);
await p.evaluate(() => __rm.warp('aq'));
T('Teleporting mid-air is safe', await p.evaluate(() => !__rm.player.sky && Math.abs(__rm.player.y) < 0.1));
const r = await p.evaluate(() => {
  const R = __rm,
    P = R.player,
    bad = [];
  let roofs = 0,
    max = 0,
    seed = 5,
    t = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const u = -420 + rnd() * 700,
      v = -190 + rnd() * 420,
      [x, z] = R.toXZ(u, v);
    P.place(x, z, rnd() * 6.28);
    R.skydive();
    P.yaw = rnd() * 6.28;
    const ks = [[], ['KeyW'], ['KeyW', 'ShiftLeft'], ['KeyA']][i % 4];
    ks.forEach((k) => R.keys.add(k));
    let n = 0,
      bo = 0;
    while (P.sky && n++ < 60 * 120) {
      R.tick(1 / 60);
      bo = P.sky?.b || bo;
      if (n % 200 === 0) P.yaw = rnd() * 6.28;
    }
    R.keys.clear();
    if (bo) roofs++;
    max = Math.max(max, n / 60);
    const a = [P.pos.x, P.pos.z, P.y],
      at = R.toUV(a[0], a[1])
        .map((q) => q.toFixed(0))
        .join();
    if (P.sky) {
      bad.push(at + ' never landed');
      continue;
    }
    const top = P.tops.built(a[0], a[1]);
    if (R.hollow(a[0], a[1], a[2])) bad.push(at + ' in a building');
    else if (top > a[2] + 0.5) bad.push(at + ' under something ' + (top - a[2]).toFixed(1));
    let best = 0;
    for (let d = 0; d < 8 && best < 6; d++) {
      P.place(a[0], a[1], 0, a[2] + 0.1);
      P.yaw = d * 0.785;
      R.keys.add('KeyW');
      for (let i = 0; i < 180; i++) R.tick(1 / 60);
      R.keys.clear();
      best = Math.max(best, Math.hypot(P.pos.x - a[0], P.pos.z - a[1]));
    }
    if (best < 5) bad.push(at + ' walled in ' + best.toFixed(1));
  }
  const t0 = performance.now();
  P.tops.make(0, 0);
  t = performance.now() - t0;
  return { bad, roofs, max, t };
});
T(
  '90 random jumps land well',
  !r.bad.length,
  `${r.roofs} touched a roof first, longest ${r.max.toFixed(0)} s, scan ${r.t.toFixed(0)} ms. ${r.bad.join(' | ')}`,
);
T('No page errors', !errs.length, errs.slice(0, 2).join());
await b.close();
