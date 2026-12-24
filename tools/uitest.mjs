// Clicks through the character screen, the landmark labels, checklist and map, then reloads to check that progress is kept.
import { chromium } from 'playwright-core';
const out = process.argv[2] || 'shots',
  b = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : 'chrome',
    args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader'],
  });
const cx = await b.newContext({ viewport: { width: 1280, height: 720 } }),
  p = await cx.newPage(),
  errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
p.setDefaultTimeout(120000);
const load = async () => {
    await p.goto('file://' + process.cwd() + '/dist/index.html?dev');
    await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
    await p.evaluate(() => __rm.stop());
  },
  shot = async (n) => {
    await p.evaluate(() => {
      __rm.step(3);
    });
    await p.waitForTimeout(700);
    await p.evaluate(() => __rm.draw());
    await p.screenshot({ path: `${out}/${n}.png` });
  },
  T = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x);
await load();
await shot('u0');
await p.click('#who');
await p.click('#sTop button:nth-child(2)');
await p.click('#sHair button:nth-child(4)');
await p.click('#sLeg button:nth-child(3)');
await p.selectOption('#hat', 'Cap');
await shot('u1');
T(
  'Locked hats cannot be picked',
  await p.evaluate(
    () => [...document.querySelectorAll('#hat option')].filter((o) => o.disabled).length === 2,
  ),
);
await p.click('#done');
T(
  'Back on the title screen',
  await p.evaluate(() => !document.querySelector('#title').classList.contains('hide')),
);
await p.click('#play');
const at = (u, v, d, y) =>
  p.evaluate(
    ([u, v, d, y]) => {
      const R = __rm,
        [x, z] = R.toXZ(u, v),
        a = (d * Math.PI) / 180 + (13.3 * Math.PI) / 180;
      R.player.place(x, z, Math.atan2(Math.cos(a), Math.sin(a)), y);
      R.player.pitch = -0.05;
      R.player.cy = undefined;
      R.step(90);
    },
    [u, v, d, y],
  );
await at(28, -2, -20);
await shot('u2');
await at(140, 40, -135);
await shot('u3');
await at(205, 0, -90);
await shot('u4');
const r = await p.evaluate(() => {
  const R = __rm,
    P = R.player,
    bad = [];
  for (const f of R.FINDS) {
    const [a, b, c, d] = f.r;
    let ok = R.finds.got.has(f.id);
    for (let k = 0; k < 600 && !ok; k++) {
      const m = f.d * 0.9,
        u = a - m + Math.random() * (b - a + 2 * m),
        v = c - m + Math.random() * (d - c + 2 * m);
      if (R.finds.dist(f, u, v) > f.d) continue;
      const [x, z] = R.toXZ(u, v),
        y0 = f.max !== undefined ? -5.5 : f.id === 'bus' ? -12 : undefined,
        y = R.height(x, z, y0),
        o = { x, z };
      if (R.hollow(x, z, y) || R.collide(o, y, 0.35)) continue;
      P.place(x, z, 0, y0);
      R.finds.wait = 0;
      for (let i = 0; i < 3; i++) R.tick(1 / 60);
      ok = R.finds.got.has(f.id);
    }
    if (!ok) bad.push(f.n);
  }
  return { bad, n: R.finds.got.size };
});
T('Every landmark can be reached from open ground', !r.bad.length, r.n + ' ' + r.bad);
await p.evaluate(() => {
  __rm.open('#list');
});
await shot('u5');
await p.evaluate(() => {
  __rm.close();
  __rm.open('#map');
});
await shot('u6');
await p.evaluate(() => __rm.close());
await p.waitForTimeout(7600);
await load();
T(
  'Progress, colours and hat kept after a reload',
  await p.evaluate(
    () =>
      __rm.finds.got.size === __rm.finds.total &&
      __rm.player.mats.top.color.getHexString() === '2f5d8a' &&
      document.querySelector('#tally').textContent.includes(`${__rm.finds.total} of`),
  ),
);
await p.click('#who');
T(
  'Raccoon hat unlocked and on',
  await p.evaluate(
    () =>
      __rm.player.hats['Raccoon hat'].visible &&
      !document.querySelector('#hat option[value="Raccoon hat"]').disabled,
  ),
);
await shot('u7');
T('No page errors', !errs.length, errs.slice(0, 3).join(' | '));
await b.close();
