// Two real copies of the game on one server.
import { createRequire } from 'module';
const { chromium } = createRequire(new URL('../package.json', import.meta.url))('playwright-core');
const b = await chromium.launch({
    executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : 'chrome',
    args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--no-proxy-server'],
  }),
  errs = [],
  T = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x),
  sl = (ms) => new Promise((r) => setTimeout(r, ms));
const open = async (name, girl, url = 'http://127.0.0.1:8787/?dev') => {
  const c = await b.newContext({ viewport: { width: 1100, height: 620 } }),
    p = await c.newPage();
  p.setDefaultTimeout(120000);
  p.on('pageerror', (e) => errs.push(name + ' ' + e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(name + ' ' + m.text()));
  await p.goto(url);
  await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
  await p.evaluate(() => __rm.stop());
  if (await p.$('#name')) await p.fill('#name', name);
  if (girl) {
    await p.click('#who');
    await p.click('#sBody [data-b=girl]');
    await p.click('#sTop button:nth-child(3)');
    await p.selectOption('#hat', 'Beanie');
    await p.click('#done');
  }
  return p;
};
const A = await open('Sam'),
  B = await open('Maya', true);
await A.screenshot({ path: 'shots/o_title.png' });
await A.click('#play');
await B.click('#play');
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
  both = (ms) => Promise.all([run(A, ms), run(B, ms)]),
  put = (p, u, v, d) =>
    p.evaluate(
      ([u, v, d]) => {
        const R = __rm,
          [x, z] = R.toXZ(u, v),
          a = ((d + 13.3) * Math.PI) / 180;
        R.player.place(x, z, Math.atan2(Math.cos(a), Math.sin(a)), -6.8);
        R.player.cy = undefined;
      },
      [u, v, d],
    ),
  shot = async (p, n) => {
    await p.evaluate(() => __rm.draw());
    await p.screenshot({ path: `shots/${n}.png` });
  };
await both(1500);
await put(A, -165, 0, 0);
await put(B, -160, 1.2, 180);
await both(1200);
const see = (p) =>
  p.evaluate(() => {
    const o = [...__rm.net.who.values()][0];
    return (
      o && {
        n: o.l.n,
        b: o.l.b,
        h: o.l.h,
        uv: __rm.toUV(o.r.pos.x, o.r.pos.z).map((q) => +q.toFixed(2)),
        y: +o.r.y.toFixed(2),
        em: o.em,
        ride: o.r.riding,
        srv: document.querySelector('#srv').textContent,
      }
    );
  });
let a = await see(A),
  c = await see(B);
T(
  'Each sees the other with the right name and outfit',
  a?.n === 'MAY' && a.b === 'girl' && a.h === 'Beanie' && c?.n === 'SAM' && c.b === 'guy',
  JSON.stringify([a, c]),
);
T('and in the right place', Math.abs(a.uv[0] + 160) < 0.05 && Math.abs(c.uv[0] + 165) < 0.05);
await shot(A, 'o_see');
for (const [k, n] of [
  [1, 'wave'],
  [2, 'dance'],
  [3, 'cheer'],
  [4, 'sit'],
  [5, 'face'],
]) {
  await B.evaluate((k) => __rm.emote(k), k);
  await both(900);
  a = await see(A);
  T('Emote ' + n, a.em === k);
  await shot(A, 'o_' + n);
}
await B.evaluate(() => __rm.keys.add('KeyW'));
await both(400);
a = await see(A);
T('Walking stops the emote', a.em === 0 || (await both(400), (await see(A)).em === 0));
await B.evaluate(() => {
  __rm.keys.clear();
});
await put(B, -160, 1.2, 90);
await both(900);
// smoothness: how evenly the other player moves on screen
await B.evaluate(() => {
  __rm.player.yaw = __rm.player.face;
  __rm.keys.add('KeyW');
});
const bt = run(B, 2600),
  st = await A.evaluate(
    () =>
      new Promise((r) => {
        const t = performance.now(),
          o = [...__rm.net.who.values()][0],
          D = [];
        let l = t,
          px = o.r.pos.x,
          pz = o.r.pos.z;
        const f = () => {
          const n = performance.now(),
            dt = (n - l) / 1000;
          __rm.tick(Math.min(0.1, dt));
          const d = Math.hypot(o.r.pos.x - px, o.r.pos.z - pz) / dt;
          px = o.r.pos.x;
          pz = o.r.pos.z;
          l = n;
          if (n - t > 1000) D.push(d);
          n - t < 2400
            ? setTimeout(f, 30)
            : r([Math.min(...D), Math.max(...D), D.reduce((a, b) => a + b) / D.length]);
        };
        f();
      }),
  );
await bt;
await B.evaluate(() => __rm.keys.clear());
T(
  'Others move smoothly',
  st[0] > 1.2 && st[1] < 7,
  `speed seen ${st.map((q) => q.toFixed(1)).join(' / ')} m/s (walking is 3.4)`,
);
await put(B, -158, 1, 0);
await B.evaluate(() => {
  const P = __rm.player;
  P.parkBike(P.pos.x, P.pos.z, P.yaw, P.y);
  P.toggleBike();
  __rm.keys.add('KeyW');
});
await both(1300);
a = await see(A);
T('Riding shows', a.ride);
await shot(A, 'o_ride');
await B.evaluate(() => __rm.keys.clear());
await A.evaluate(() => __rm.open('#map'));
await shot(A, 'o_map');
await A.evaluate(() => __rm.close());
await put(A, -190, 0, 0);
await put(B, -175, 1.2, 0);
await both(800);
await B.evaluate(() => {
  __rm.sling();
  __rm.player.pitch = -0.6;
  __rm.player.cy = undefined;
  __rm.tick(0.03);
  __rm.webs.shoot();
});
await both(700);
{
  const w = await A.evaluate(() => {
    const o = [...__rm.net.who.values()][0];
    return [!!o.web, o.web?.end.y, o.r.y, !!o.r.swing];
  });
  T('Other players see the web line', w[0] && w[1] > 0 && w[3], JSON.stringify(w));
  await shot(A, 'o_web');
}
await B.evaluate(() => {
  __rm.webs.letGo(false);
  __rm.sling();
});
await both(2500);
T(
  'and see it go',
  await A.evaluate(() => {
    const o = [...__rm.net.who.values()][0];
    return !o.web && !o.r.swing;
  }),
);
await put(A, -190, 0, 0);
await put(B, -160, 1.2, 0);
await both(800);
await B.evaluate(() => __rm.skydive());
await both(1500);
const hi = await see(A);
await B.evaluate(() => {
  for (let i = 0; i < 30; i++) __rm.tick(0.1);
  __rm.player.sky.alt = 200;
});
await both(600);
const ff = await A.evaluate(() => [...__rm.net.who.values()][0].r.sky?.st);
await B.evaluate(() => {
  __rm.keys.add('x');
  const P = __rm.player;
  P.sky.st = 3;
  P.sky.t = 0;
  P.y = 8;
  P.sky.vy = -3;
  P.pos.set(
    ...(() => {
      const [x, z] = __rm.toXZ(-160, 1.2);
      return [x, 8, z];
    })(),
  );
});
await both(900);
const ch = await A.evaluate(() => {
  const o = [...__rm.net.who.values()][0],
    R = __rm;
  R.player.g.visible = false;
  R.cam.position.set(o.r.pos.x - 9, o.r.y + 1, o.r.pos.z - 7);
  R.cam.lookAt(o.r.pos.x, o.r.y + 2.6, o.r.pos.z);
  R.draw();
  return o.r.sky?.st;
});
await A.screenshot({ path: 'shots/o_chute.png' });
await both(9000);
const ld = await see(A);
T(
  'Others see you go up, fall, open the parachute and land',
  hi.y > 100 && ff === 2 && ch === 3 && Math.abs(ld.y + 6.8) < 1.5,
  [hi.y, ff, ch, ld.y].join(),
);
const perf = await A.evaluate(() => {
  const R = __rm,
    i = () => {
      R.draw();
      return [R.renderer.info.render.calls, R.renderer.info.render.triangles];
    };
  return i();
});
console.log('INFO with 1 other', perf);
await B.close();
await both2();
async function both2() {
  await run(A, 700);
}
T('Leaving removes them', await A.evaluate(() => __rm.net.who.size === 0 && __rm.net.count === 1));
console.log(
  'INFO alone',
  await A.evaluate(() => {
    __rm.draw();
    return [__rm.renderer.info.render.calls, __rm.renderer.info.render.triangles];
  }),
);
// 19 bots beside you
const { default: WS } = await import('ws');
const bots = [];
const pos = await A.evaluate(() =>
  Array.from({ length: 19 }, (_, i) => {
    const [x, z] = __rm.toXZ(-160 + (i % 5) * 2.2, -5 + Math.floor(i / 5) * 3);
    return [(x * 100) | 0, -680, (z * 100) | 0];
  }),
);
for (let i = 0; i < 19; i++) {
  const w = new WS('ws://127.0.0.1:8787/ws');
  bots.push(w);
  await new Promise((r) => w.on('open', r));
  w.send(
    JSON.stringify([
      'l',
      {
        n: 'Bot ' + (i + 1),
        b: i % 2 ? 'girl' : 'guy',
        c: [
          ['#a6192e', '#2f5d8a', '#d9a23a', '#47724a', '#d8d3c6'][i % 5],
          ['#48566b', '#2a2c30', '#8a7a5f'][i % 3],
          ['#241a15', '#a8743a', '#d8b46a', '#3f7f86'][i % 4],
          ['#f1cfb2', '#b98560', '#6b432b'][i % 3],
        ],
        h: ['None', 'Cap', 'Raccoon hat', 'None', 'Grad cap', 'Beanie'][i % 6],
      },
    ]),
  );
  w.send(JSON.stringify(['p', ...pos[i], Math.round((i * 33) % 300), 0, 0, i % 6]));
}
await put(A, -170, -1, 0);
await run(A, 2500);
T(
  'A full server of 20',
  await A.evaluate(
    () => __rm.net.who.size === 19 && document.querySelector('#srv').textContent.includes('20 of 20'),
  ),
  await A.evaluate(() => document.querySelector('#srv').textContent),
);
await shot(A, 'o_full');
console.log(
  'INFO full server',
  await A.evaluate(() => {
    const R = __rm;
    R.draw();
    const c = [R.renderer.info.render.calls, R.renderer.info.render.triangles],
      t = performance.now();
    for (let i = 0; i < 100; i++) R.net.update(1 / 60, i / 60, R.cam);
    return [...c, 'others cost ms/frame ' + ((performance.now() - t) / 100).toFixed(2)];
  }),
);
bots.forEach((w) => w.close());
T('No page errors', !errs.length, errs.slice(0, 4).join(' | '));
await b.close();
process.exit(0);
