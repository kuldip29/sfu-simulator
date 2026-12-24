// Visit counting and the private page. Needs wrangler dev with STATS_PASSWORD=test-pass-123 and a fresh database.
import WebSocket from 'ws';
const B = 'http://127.0.0.1:8787',
  sl = (ms) => new Promise((r) => setTimeout(r, ms)),
  T = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x),
  id = (n) => String(n).padStart(16, '0');
const hit = (i, o = B) =>
    fetch(B + '/hit', { method: 'POST', body: i, headers: o ? { Origin: o } : {} }).then((r) => r.status),
  play = (i, f = 1) =>
    new Promise((r) => {
      const w = new WebSocket('ws://127.0.0.1:8787/ws');
      w.on('open', () => w.send(JSON.stringify(['l', { n: 'ABC' }, i, f])));
      w.on('message', () => r(w));
    });
const page = (p) =>
    fetch(B + '/stats', {
      headers: p === undefined ? {} : { Authorization: 'Basic ' + Buffer.from(':' + p).toString('base64') },
    }),
  num = async () => {
    const h = await (await page('test-pass-123')).text(),
      g = (s) => +h.match(new RegExp(s + '</dt><dd>([\\d,]+)'))[1].replace(',', '');
    return {
      v: g('Total visitors'),
      p: g('Total players'),
      now: g('Playing right now'),
      open: g('page was opened'),
      plays: g('pressed Play'),
      peak: g('at once'),
      day: h.match(/<td>(\d{4}-\d\d-\d\d)<\/td><td>(\d+)<\/td><td>(\d+)<\/td><td>(\d+)/)?.slice(1),
    };
  };
T(
  'Starts at zero',
  Object.values(await num())
    .slice(0, 6)
    .every((v) => v === 0),
);
for (let i = 1; i <= 5; i++) await hit(id(i));
await hit(id(1));
await hit(id(1));
const a = await play(id(1)),
  b = await play(id(2));
await sl(400);
let n = await num();
T(
  '5 visitors, 2 players, 2 online',
  n.v === 5 && n.open === 7 && n.p === 2 && n.plays === 2 && n.now === 2,
  JSON.stringify(n),
);
a.close();
b.close();
await sl(500);
const c = await play(id(1)),
  d = await play(id(3), 0);
await sl(400);
n = await num();
T(
  'Same person again is not a new player, reconnects do not count',
  n.p === 2 && n.plays === 3 && n.now === 2 && n.peak === 2,
  JSON.stringify(n),
);
T('Today matches', n.day[1] === '5' && n.day[2] === '2' && n.day[3] === '3', n.day.join());
c.close();
d.close();
T(
  'Junk and other sites are refused',
  (await hit('hello')) === 200 &&
    (await hit(id(9), 'https://evil.example')) === 403 &&
    (await hit(id(9), null)) === 403 &&
    (await hit('x'.repeat(500))) === 403 &&
    (await num()).v === 5,
);
T('No password: locked', (await page()).status === 401);
T(
  'Wrong password: locked',
  (await page('nope')).status === 401 && !(await (await page('nope')).text()).includes('Total'),
);
const s = [];
for (let i = 0; i < 20; i++) s.push((await page('guess' + i)).status);
T('Guessing gets locked out', s.at(-1) === 429 && (await page('test-pass-123')).status === 429);
process.exit(0);
