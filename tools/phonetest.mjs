// Opens the hosted page as a phone, a tablet and a touch laptop. Needs wrangler dev running on 8787.
import { chromium, devices } from 'playwright-core';
const out = process.argv[2] || 'shots',
  U = 'http://127.0.0.1:8787/',
  T = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x);
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  channel: process.env.CHROME ? undefined : 'chrome',
  args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--no-proxy-server'],
});
for (const [n, d] of [
  ['iPhone 13', devices['iPhone 13']],
  ['iPhone 13 landscape', devices['iPhone 13 landscape']],
  ['iPad', devices['iPad (gen 7)']],
  [
    'small Android',
    { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  ],
]) {
  const { defaultBrowserType, ...o } = d,
    c = await b.newContext({ ...o, permissions: ['clipboard-read', 'clipboard-write'] }),
    p = await c.newPage(),
    e = [];
  p.on('pageerror', (x) => e.push(x.message));
  p.on('console', (m) => m.type() === 'error' && e.push(m.text()));
  await p.goto(U);
  await p.waitForSelector('#try');
  await p.waitForTimeout(700);
  const r = await p.evaluate(() => ({
    tw: (() => {
      const g = document.createRange();
      g.selectNodeContents(document.querySelector('h1'));
      return g.getBoundingClientRect().width;
    })(),
    t: document.querySelector('#title p').textContent,
    w: document.documentElement.scrollWidth <= innerWidth,
    h: document.querySelector('h1').getBoundingClientRect(),
    b: document.querySelector('#band').getBoundingClientRect(),
    iw: innerWidth,
  }));
  T(
    n + ': message shown, title fits',
    /needs a computer/.test(r.t) && r.w && r.tw < r.iw * 0.95 && r.h.bottom < r.b.top + 4 && !e.length,
    e.join(),
  );
  await p.screenshot({ path: `${out}/ph_${n.replace(/ /g, '_')}.png` });
  if (n === 'iPhone 13') {
    await p.evaluate(() => {
      delete Navigator.prototype.share;
    });
    await p.tap('#play');
    await p.waitForTimeout(200);
    T(
      'The button copies or shares the link',
      (await p.textContent('#play')) === 'Link copied' &&
        (await p.evaluate(() => navigator.clipboard.readText())) === 'https://sfusimulator.com',
    );
    await p.tap('#crb');
    T(
      'Credits open on a phone',
      await p.evaluate(() => getComputedStyle(document.querySelector('#cred')).display === 'flex'),
    );
    await p.screenshot({ path: `${out}/ph_cred.png` });
    await p.tap('#crx');
    await p.tap('#try');
    await p.waitForSelector('#who', { timeout: 150000 });
    T('Open it here anyway loads the game', !e.length, e.join());
  }
  await c.close();
}
const c = await b.newContext({ viewport: { width: 1366, height: 768 } }),
  p = await c.newPage();
await p.goto(U);
await p.waitForSelector('#who', { timeout: 150000 });
T('Computers get the game', !(await p.$('#try')));
await p.waitForTimeout(500);
await p.screenshot({ path: `${out}/ph_pc.png` });
await b.close();
