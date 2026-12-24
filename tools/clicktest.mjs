// Real mouse clicks on the normal build (no debug handle), both with the mouse captured and inside a frame that is not allowed to capture it.
import { chromium } from 'playwright-core';
import http from 'http';
import fs from 'fs';
const out = process.argv[2] || 'shots';
const srv = http
  .createServer((q, r) => {
    r.setHeader('content-type', 'text/html');
    r.end(
      q.url.startsWith('/frame')
        ? '<body style="margin:0"><iframe sandbox="allow-scripts" src="/" style="border:0;width:1100px;height:620px"></iframe>'
        : fs.readFileSync('dist/index.html'),
    );
  })
  .listen(8123);
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  channel: process.env.CHROME ? undefined : 'chrome',
  args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--no-proxy-server'],
});
for (const [n, u] of [
  ['captured', '/'],
  ['framed', '/frame'],
]) {
  const p = await b.newPage({ viewport: { width: 1100, height: 620 } });
  p.setDefaultTimeout(200000);
  await p.goto('http://127.0.0.1:8123' + u);
  const f = n === 'framed' ? p.frames()[1] : p.mainFrame();
  await f.waitForSelector('#play', { timeout: 200000 });
  await f.click('#play');
  await p.waitForTimeout(3000);
  await p.keyboard.press('r');
  await p.waitForTimeout(3000);
  const look = () =>
    f.evaluate(() => ({
      lock: !!document.pointerLockElement,
      on: document.querySelector('#hud').classList.contains('web'),
      hit: document.querySelector('#ret').classList.contains('hit'),
      say: document.querySelector('#say').textContent,
      shots: +document.querySelector('#hud').dataset.shots || 0,
    }));
  const a = await look();
  if (n === 'captured') {
    await p.mouse.move(550, 200);
  } else await p.mouse.move(330, 120);
  await p.waitForTimeout(2500);
  await p.mouse.down();
  await p.waitForTimeout(200);
  await p.mouse.up();
  await p.waitForTimeout(1500);
  const c = await look();
  console.log(c.shots > 0 ? 'PASS' : 'FAIL', n, JSON.stringify([a, c]));
  await p.screenshot({ path: `${out}/c_${n}.png` });
  await p.close();
}
await b.close();
srv.close();
