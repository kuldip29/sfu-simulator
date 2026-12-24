// Teleports to every spot, checks each spawn is open ground you can walk away from in all directions, then uses the real buttons, keys and map clicks.
import { chromium } from 'playwright-core';
const out = process.argv[2] || 'shots',
  b = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : 'chrome',
    args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader'],
  });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }),
  errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
p.setDefaultTimeout(120000);
const T = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x),
  shot = async (n) => {
    await p.evaluate(() => __rm.step(3));
    await p.waitForTimeout(500);
    await p.evaluate(() => __rm.draw());
    await p.screenshot({ path: `${out}/${n}.png` });
  };
await p.goto('file://' + process.cwd() + '/dist/index.html?dev');
await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
await p.evaluate(() => __rm.stop());
await p.click('#play');
T(
  'Controls list is up at first',
  await p.evaluate(() => {
    __rm.step(30);
    return getComputedStyle(document.querySelector('#keys')).display !== 'none';
  }),
);
const r = await p.evaluate(() => {
  const R = __rm,
    P = R.player,
    L = [];
  for (const s of R.SPOTS) {
    R.warp(s.id);
    const a = [P.pos.x, P.pos.z, P.y],
      o = { x: a[0], z: a[1] },
      hit = R.collide(o, P.y, 0.45),
      hol = R.hollow(a[0], a[1], P.y),
      bk = { x: P.bike.pos.x, z: P.bike.pos.z },
      bh = R.collide(bk, P.bike.pos.y, 0.4),
      y0 = P.yaw;
    let ways = 0;
    for (let d = 0; d < 8; d++) {
      R.warp(s.id);
      P.yaw = y0 + (d * Math.PI) / 4;
      R.keys.add('KeyW');
      R.tick(1 / 60);
      for (let i = 0; i < 90; i++) R.tick(1 / 60);
      R.keys.clear();
      if (Math.hypot(P.pos.x - a[0], P.pos.z - a[1]) > 3.5 && Math.abs(P.y - a[2]) < 2.5) ways++;
    }
    R.warp(s.id);
    for (let i = 0; i < 40; i++) R.tick(1 / 60);
    L.push([
      s.n,
      !hit && !hol && !bh && ways >= 6 && Math.abs(P.y - a[2]) < 0.05 && Math.abs(P.bike.pos.y - a[2]) < 0.4,
      `y ${a[2].toFixed(2)} bike ${P.bike.pos.y.toFixed(2)} open ways ${ways} ${hit} ${hol} ${bh}`,
    ]);
  }
  return L;
});
r.forEach((q) => T('Spawn: ' + q[0], q[1], q[2]));
for (const s of ['aq', 'mall', 'lower', 'upper']) {
  await p.evaluate((s) => __rm.warp(s), s);
  await p.evaluate(() => __rm.step(60));
  await shot('w_' + s);
}
await p.keyboard.press('t');
await shot('w_map');
const q = await p.evaluate(() => {
  const R = __rm,
    c = document.querySelector('#map canvas'),
    b = c.getBoundingClientRect(),
    [x, y] = R.pinAt(R.SPOTS[1]);
  return [b.left + (x * b.width) / c.width, b.top + (y * b.height) / c.height];
});
await p.mouse.click(q[0], q[1] - 70);
T(
  'A click beside a pin leaves the map open',
  await p.evaluate(() => document.querySelector('#map').classList.contains('on')),
);
await p.mouse.click(...q);
T(
  'Clicking Convocation Mall on the map',
  await p.evaluate(() => {
    const P = __rm.player,
      [u, v] = __rm.toUV(P.pos.x, P.pos.z);
    return Math.abs(u + 160) < 0.5 && __rm.mode() === 'play';
  }),
);
await p.keyboard.press('t');
await p.click('#tp [data-id=upper]');
T(
  'Teleport button, upper loop',
  await p.evaluate(() => __rm.toUV(__rm.player.pos.x, __rm.player.pos.z)[0] > 288),
);
await p.evaluate(() => document.exitPointerLock());
await p.waitForTimeout(300);
await p.evaluate(() => __rm.close());
await p.evaluate(() => __rm.warp('mall'));
await p.keyboard.press('c');
T(
  'C opens the character menu while playing',
  await p.evaluate(() => document.querySelector('#look').classList.contains('on')),
);
await p.click('#sBody [data-b=girl]');
await shot('w_girl');
await p.keyboard.press('c');
T('and C closes it again', await p.evaluate(() => __rm.mode() === 'play'));
const list = () => p.evaluate(() => getComputedStyle(document.querySelector('#keys')).display !== 'none');
await p.evaluate(() => {
  for (let i = 0; i < 1900; i++) __rm.tick(1 / 60);
});
await p.waitForTimeout(1100);
T('and goes away after a while', !(await list()));
await shot('w_nokeys');
await p.keyboard.press('h');
T('H brings it back', await list());
await p.evaluate(() => {
  for (let i = 0; i < 2400; i++) __rm.tick(1 / 60);
});
await p.waitForTimeout(900);
T('and it stays until H again', await list());
await p.keyboard.press('h');
T('H hides it', !(await list()));
await p.evaluate(() => {
  document.exitPointerLock();
});
await p.waitForTimeout(200);
await p.evaluate(() => __rm.close());
await p.evaluate(() => document.querySelector('#hH').click());
T('The button works too', await list());
await p.evaluate(() => {
  __rm.keys.add('KeyW');
  __rm.step(30);
  __rm.keys.clear();
});
await shot('w_hud');
await p.evaluate(() => __rm.open('#set'));
await shot('w_set');
await p.reload();
await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
T('Girl kept after a reload', await p.evaluate(() => __rm.player.kind === 'girl'));
T('No page errors', !errs.length, errs.slice(0, 3).join(' | '));
await b.close();
