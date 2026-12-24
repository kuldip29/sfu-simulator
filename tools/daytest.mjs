// The day cycle: stays inside morning..evening, never jumps, repeats, and the three looks appear on time.
import { chromium } from 'playwright-core';
const out = process.argv[2] || 'shots';
const b = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : 'chrome',
    args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader'],
  }),
  p = await b.newPage({ viewport: { width: 1100, height: 620 } }),
  errs = [];
p.on('pageerror', (e) => errs.push(e.message));
const T = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x);
await p.goto('file://' + process.cwd() + '/dist/index.html?dev');
await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
const r = await p.evaluate(() => {
  const R = __rm;
  R.stop();
  let lo = 9,
    hi = -9,
    big = 0,
    turn = 0,
    last = null;
  for (let s = 0; s <= 1440; s += 0.25) {
    const k = R.dayAt(1.7e9 + s);
    lo = Math.min(lo, k);
    hi = Math.max(hi, k);
    R.setDay(k);
    const d = R.world.sunDir.clone();
    if (last) {
      big = Math.max(big, d.angleTo(last) * 57.3);
    }
    last = d;
  }
  return {
    lo,
    hi,
    big,
    rep: Math.abs(R.dayAt(1.7e9) - R.dayAt(1.7e9 + 1440)),
    at: [0, 360, 720, 1080].map((s) => R.dayAt(s)),
  };
});
T(
  'Only morning to evening, no night',
  r.lo >= 0 && r.hi <= 2 && r.hi > 1.99 && r.lo < 0.01,
  `${r.lo.toFixed(2)} to ${r.hi.toFixed(2)}`,
);
T('Never jumps', r.big < 0.2, `largest sun move in one quarter-second update ${r.big.toFixed(3)} degrees`);
T('Repeats every 24 minutes: morning, midday, evening, midday', r.rep < 1e-6 && r.at.join() === '0,1,2,1');
await p.evaluate(() => {
  const R = __rm;
  R.begin();
  const [x, z] = R.toXZ(-112, 0),
    a = (13.3 * Math.PI) / 180;
  R.player.place(x, z, Math.atan2(Math.cos(a), Math.sin(a)), -6.75);
  R.player.cy = undefined;
});
for (const k of [0, 0.5, 1, 1.5, 1.8, 2]) {
  await p.evaluate((k) => {
    __rm.setDay(k);
    __rm.step(3);
  }, k);
  await p.screenshot({ path: `${out}/d${k}.png` });
}
await p.evaluate(() => {
  __rm.setDay(null);
  __rm.tick(0.3);
});
T(
  'Runs by the real clock',
  await p.evaluate(() => Math.abs(__rm.world.tod - __rm.dayAt(Date.now() / 1000)) < 0.01),
);
await p.evaluate(() => __rm.open('#set'));
T('No time setting left', await p.evaluate(() => !document.querySelector('#tod')));
T('No page errors', !errs.length, errs.join());
await b.close();
