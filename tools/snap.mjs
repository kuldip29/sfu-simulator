// node tools/snap.mjs outdir name=u,v,yawdeg(0=east along the axis),pitch[,dist|cam:y] ...   Dev snapshots in a headless browser.
import { chromium } from 'playwright-core';
import fs from 'fs';
const [out, ...shots] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  channel: process.env.CHROME ? undefined : 'chrome',
  args: [
    '--use-angle=swiftshader',
    '--use-gl=angle',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});
const p = await b.newPage({ viewport: { width: 1100, height: 640 } });
const errs = [];
p.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 900));
});
p.on('pageerror', (e) => errs.push('PAGE ' + e.stack?.slice(0, 600)));
const t0 = Date.now();
await p.goto('file://' + process.cwd() + '/dist/index.html?dev');
try {
  await p.waitForFunction(() => window.__rm, null, { timeout: 150000 });
} catch {
  console.log('BOOT FAILED', await p.textContent('#msg'));
}
console.log('boot', Date.now() - t0, 'ms');
if (errs.length) console.log(errs.slice(0, 6).join('\n'));
if (await p.evaluate(() => !!window.__rm)) {
  await p.evaluate(() => {
    __rm.stop();
    __rm.setQ('Medium');
  });
  if (process.env.TOD) await p.evaluate((k) => __rm.setDay(+k), process.env.TOD);
  for (const s of shots) {
    const [n, a] = s.split('='),
      v = a.split(',');
    const r = await p.evaluate(
      ([v]) => {
        const R = __rm,
          f = v.map(Number),
          th = (13.3 * Math.PI) / 180;
        if (v[0] === 'title') {
          R.step(1, f[1]);
        } else if (v[6]) {
          R.begin();
          const [x, z] = R.toXZ(f[0], f[1]);
          R.player.place(x, z, 0);
          R.step(1, 0.001);
          const a = (f[2] * Math.PI) / 180 + th;
          const [cx, cz] = [x, z];
          R.cam.position.set(cx, f[4], cz);
          R.cam.lookAt(
            cx + Math.cos(a) * 10,
            f[4] + Math.tan((f[3] * Math.PI) / 180) * 10,
            cz + Math.sin(a) * 10,
          );
          R.player.g.visible = false;
          R.world.lod(R.cam.position);
          R.draw();
          R.player.g.visible = true;
        } else {
          R.begin();
          const [x, z] = R.toXZ(f[0], f[1]),
            a = (f[2] * Math.PI) / 180 + th;
          R.player.place(x, z, Math.atan2(Math.cos(a), Math.sin(a)));
          R.player.pitch = f[3];
          R.player.cy = undefined;
          for (let i = 0; i < 40; i++) R.tick(1 / 60);
          R.draw();
        }
        return [
          R.renderer.domElement.toDataURL('image/jpeg', 0.88),
          JSON.stringify(R.info()),
          R.renderer.getContext().getError(),
          R.player.pos
            .toArray()
            .map((q) => q.toFixed(1))
            .join(),
        ];
      },
      [v],
    );
    fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from(r[0].split(',')[1], 'base64'));
    console.log(n, r[1], 'gl', r[2], r[3]);
  }
}
if (errs.length) console.log('ERRORS', [...new Set(errs)].slice(0, 8).join('\n'));
await b.close();
