// Chat between two real game windows, plus the server's limits. Needs wrangler dev on 8787.
import { createRequire } from 'module';
const req = createRequire(import.meta.url);
const { chromium } = createRequire(new URL('../package.json', import.meta.url))('playwright-core');
const WS = req('ws');
const b = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : 'chrome',
    args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--no-proxy-server'],
  }),
  errs = [],
  T = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x),
  sl = (ms) => new Promise((r) => setTimeout(r, ms));
const open = async (n) => {
  const p = await (await b.newContext({ viewport: { width: 1100, height: 620 } })).newPage();
  p.setDefaultTimeout(150000);
  p.on('pageerror', (e) => errs.push(n + ' ' + e.message));
  p.on('dialog', (d) => {
    errs.push('DIALOG ' + d.message());
    d.dismiss();
  });
  await p.goto('http://127.0.0.1:8787/?dev');
  await p.waitForFunction(() => window.__rm);
  await p.evaluate(() => __rm.stop());
  await p.fill('#name', n);
  await p.click('#play');
  return p;
};
const A = await open('AAA'),
  B = await open('BBB');
const run = (p, ms) =>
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
    ),
  both = (ms) => Promise.all([run(A, ms), run(B, ms)]);
const put = (p, u, v, d) =>
  p.evaluate(
    ([u, v, d]) => {
      const R = __rm,
        [x, z] = R.toXZ(u, v),
        a = ((d + 13.3) * Math.PI) / 180;
      R.player.place(x, z, Math.atan2(Math.cos(a), Math.sin(a)), -6.8);
      R.player.cy = undefined;
    },
    [u, v, d],
  );
await both(1500);
await put(A, -160, 1.5, 180);
await put(B, -166, 0, 0);
await both(1200);
const x0 = await A.evaluate(() => __rm.player.pos.x);
await A.keyboard.press('Enter');
T('Enter opens the chat box', await A.evaluate(() => document.activeElement.id === 'chat'));
await A.keyboard.type('wwww hey, race you to the AQ');
await run(A, 400);
T('Typing W does not walk', await A.evaluate((x) => Math.abs(__rm.player.pos.x - x) < 0.01, x0));
await A.keyboard.press('Enter');
await both(700);
const bub = await B.evaluate(() => [...document.querySelectorAll('#tags .bub.on')].map((e) => e.textContent));
T('The other player sees the bubble', bub.includes('wwww hey, race you to the AQ'), JSON.stringify(bub));
T(
  'You see your own bubble',
  await A.evaluate(
    () => document.querySelector('.tag.me .bub.on')?.textContent === 'wwww hey, race you to the AQ',
  ),
);
await B.evaluate(() => {
  __rm.player.g.visible = true;
  __rm.draw();
});
await B.screenshot({ path: 'shots/chat_b.png' });
await A.evaluate(() => __rm.draw());
await A.screenshot({ path: 'shots/chat_a.png' });
await A.keyboard.press('Enter');
await A.keyboard.type('too fast');
await A.keyboard.press('Enter');
T(
  'Second message within 2 s is held back',
  await A.evaluate(
    () =>
      /2 seconds/.test(document.querySelector('#say').textContent) && document.activeElement.id === 'chat',
  ),
);
await A.keyboard.press('Escape');
T(
  'Esc cancels without opening settings',
  await A.evaluate(() => document.activeElement.id !== 'chat' && !document.querySelector('.pane.on')),
);
await sl(2100);
await A.keyboard.press('Enter');
await A.keyboard.type('<img src=x onerror=alert(1)><b>bold</b>');
await A.keyboard.press('Enter');
await both(600);
T(
  'HTML shows as plain text',
  await B.evaluate(() =>
    [...document.querySelectorAll('#tags .bub.on')].some(
      (e) => e.textContent === '<img src=x onerror=alert(1)><b>bold</b>' && !e.querySelector('img,b'),
    ),
  ),
);
await sl(2100);
await A.keyboard.press('Enter');
await A.keyboard.type('x'.repeat(200));
await A.keyboard.press('Enter');
await both(600);
T(
  'Capped at 120 characters',
  await B.evaluate(() =>
    [...document.querySelectorAll('#tags .bub.on')].some((e) => e.textContent === 'x'.repeat(120)),
  ),
);
await both(9500);
T('Bubbles fade after a few seconds', await B.evaluate(() => !document.querySelector('#tags .bub.on')));
// server side limits with a raw connection that skips the game's own checks
const w = new WS('ws://127.0.0.1:8787/ws');
await new Promise((r) => w.on('open', r));
w.send('["l",{"n":"BOT"}]');
await sl(300);
for (const m of ['one', 'two', 'three']) w.send(JSON.stringify(['c', m]));
w.send(JSON.stringify(['c', 'a\u0000b\nc']));
w.send(JSON.stringify(['c', 5]));
await both(800);
const got = await B.evaluate(() => [...document.querySelectorAll('#tags .bub')].map((e) => e.textContent));
T(
  'Server allows one per 2 s and drops junk',
  got.includes('one') && !got.includes('two') && !got.includes('three'),
  JSON.stringify(got),
);
await sl(2000);
w.send(JSON.stringify(['c', 'a\u0000b\nc']));
await both(600);
T(
  'Control characters stripped',
  (await B.evaluate(() => [...document.querySelectorAll('#tags .bub')].map((e) => e.textContent))).includes(
    'ab c',
  ),
);
w.close();
T('No page errors or popups', !errs.length, errs.join(' | '));
await b.close();
process.exit(0);
