import { createRequire } from 'module';
import { execSync, spawn } from 'child_process';
import WS from 'ws';
const { chromium } = createRequire(new URL('../package.json', import.meta.url))('playwright-core');
const b = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : 'chrome',
    args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--no-proxy-server'],
  }),
  T = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x),
  sl = (ms) => new Promise((r) => setTimeout(r, ms)),
  errs = [];
const p = await (await b.newContext({ viewport: { width: 1100, height: 620 } })).newPage();
p.setDefaultTimeout(120000);
p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:8787/?dev');
await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
await p.evaluate(() => __rm.stop());
await p.fill('#name', 'Sam');
await p.click('#play');
await sl(800);
const run = (ms) =>
  p.evaluate(
    (ms) =>
      new Promise((r) => {
        const t = performance.now();
        let l = t;
        const f = () => {
          const n = performance.now();
          __rm.tick(Math.min(0.1, (n - l) / 1000));
          l = n;
          n - t < ms ? setTimeout(f, 30) : r();
        };
        f();
      }),
    ms,
  );
const bots = [],
  pos = await p.evaluate(() =>
    Array.from({ length: 6 }, (_, i) => {
      const [x, z] = __rm.toXZ(-197, -3.4 + i * 1.35);
      return [(x * 100) | 0, -680, (z * 100) | 0];
    }),
  );
for (let i = 0; i < 6; i++) {
  const w = new WS('ws://127.0.0.1:8787/ws');
  bots.push(w);
  w.on('error', () => {});
  await new Promise((r) => w.on('open', r));
  w.send(
    JSON.stringify([
      'l',
      {
        n: ['Maya', 'Arjun', 'Zoe', 'Sam', 'Lin', 'Noor'][i],
        b: i % 2 ? 'guy' : 'girl',
        c: [
          ['#a6192e', '#2f5d8a', '#d9a23a', '#47724a', '#d8d3c6', '#2b2d30'][i],
          '#48566b',
          ['#241a15', '#a8743a', '#d8b46a'][i % 3],
          ['#f1cfb2', '#b98560', '#6b432b'][i % 3],
        ],
        h: ['None', 'Cap', 'Beanie', 'None', 'Raccoon hat', 'Grad cap'][i],
      },
    ]),
  );
  w.send(JSON.stringify(['p', ...pos[i], -134, 0, 0, i]));
}
await p.evaluate(() => {
  const R = __rm,
    [x, z] = R.toXZ(-203.2, 0),
    a = (13.3 * Math.PI) / 180;
  R.player.place(x, z, Math.atan2(Math.cos(a), Math.sin(a)), -6.8);
  R.player.cy = undefined;
});
await run(1600);
await p.evaluate(() => {
  const R = __rm,
    c = R.cam,
    [x, z] = R.toXZ(-201.2, 0),
    [a, d] = R.toXZ(-197, 0);
  R.player.g.visible = false;
  c.position.set(x, -5.5, z);
  c.lookAt(a, -5.9, d);
  c.updateMatrixWorld();
  R.draw();
});
await p.screenshot({ path: 'shots/o_close.png' });
const srv = () => p.evaluate(() => [document.querySelector('#srv').textContent, __rm.net.who.size]);
execSync('pkill -f "[w]rangler"; pkill -f "[w]orkerd"; true', { shell: '/bin/bash' });
await sl(1500);
await run(400);
let s = await srv();
T('Server goes down: game keeps running solo', /solo/.test(s[0]) && s[1] === 0, s[0]);
const before = await p.evaluate(() => __rm.player.pos.x);
await p.evaluate(() => __rm.keys.add('KeyW'));
await run(900);
await p.evaluate(() => __rm.keys.clear());
T('You can still walk', await p.evaluate((b) => Math.abs(__rm.player.pos.x - b) > 1, before));
spawn('npx', ['wrangler', 'dev', '--port', '8787'], {
  cwd: process.env.ONLINE || '.',
  detached: true,
  stdio: 'ignore',
}).unref();
let ok = false;
for (let i = 0; i < 70 && !ok; i++) {
  await sl(1000);
  ok = await p.evaluate(() => __rm.net.on);
}
T('Reconnects by itself', ok, (await srv())[0]);
await p.evaluate(() => {
  __rm.open('#set');
});
await p.click('#son');
T(
  '"Play with others" off leaves the server',
  await p.evaluate(() => !__rm.net.on && document.querySelector('#srv').textContent === ''),
);
await p.click('#son');
await sl(1500);
T('and on joins again', await p.evaluate(() => __rm.net.on));
const q = await (await b.newContext()).newPage();
q.on('pageerror', (e) => errs.push(e.message));
await q.goto(new URL('../dist/index.html?dev', import.meta.url).href);
await q.waitForFunction(() => window.__rm, null, { timeout: 150000 });
T(
  'The double-click file still plays solo, no name box',
  await q.evaluate(
    () =>
      !__rm.net.able &&
      !document.querySelector('#name') &&
      document.querySelector('#onrow').style.display === 'none',
  ),
);
T('No page errors', !errs.length, errs.join('|'));
await b.close();
process.exit(0);
