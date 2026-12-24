// 45 fake players: checks the 20 limit, overflow, refilling, leaving, names, bad input and traffic.
import WebSocket from 'ws';
const U = process.argv[2] || 'ws://127.0.0.1:8787/ws',
  sl = (ms) => new Promise((r) => setTimeout(r, ms)),
  T = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + x);
const L = (n) => ({ n, b: 'girl', c: ['#a6192e', '#48566b', '#241a15', '#b98560'], h: 'Cap' });
const join = (n, look = L(n)) =>
  new Promise((ok, no) => {
    const w = new WebSocket(U),
      p = { w, ev: [], names: new Map(), pos: new Map(), msgs: 0, bytes: 0 };
    w.on('open', () => w.send(JSON.stringify(['l', look])));
    w.on('message', (d) => {
      d = String(d);
      p.msgs++;
      p.bytes += d.length;
      if (d === 'pong') return (p.pong = 1);
      const m = JSON.parse(d);
      if (m[0] === 'w') {
        p.id = m[1];
        p.room = m[2];
        p.name = m[5];
        for (const q of m[4]) {
          p.names.set(q[0], q[1].n);
          if (q[2]) p.pos.set(q[0], q[2]);
        }
        ok(p);
      }
      if (m[0] === 'j') p.names.set(m[1], m[2].n);
      if (m[0] === 'q') p.names.delete(m[1]);
      if (m[0] === 'l') p.names.set(m[1], m[2].n);
      if (m[0] === 'p') for (const s of m[1]) p.pos.set(s[0], s.slice(1));
    });
    w.on('close', (c) => (p.closed = c));
    w.on('error', no);
  });
const A = [];
for (let i = 0; i < 20; i++) A.push(await join('P' + i));
const cnt = (a) => {
  const c = {};
  for (const p of a) if (!p.closed) c[p.room] = (c[p.room] || 0) + 1;
  return c;
};
T('First 20 share one server', new Set(A.map((p) => p.room)).size === 1, JSON.stringify(cnt(A)));
A.push(await join('Extra'));
T('Player 21 gets a new server', A[20].room !== A[0].room, 'server ' + A[20].room);
A.push(...(await Promise.all(Array.from({ length: 24 }, (_, i) => join('Q' + i)))));
await sl(500);
const c = cnt(A);
T(
  '45 at once: nobody over 20, no empty spares',
  Object.values(c).every((n) => n <= 20) && Object.keys(c).length === 3,
  JSON.stringify(c),
);
T(
  'Everyone knows everyone on their server',
  A.every((p) => p.names.size === c[p.room] - 1 && !p.names.has(p.id)),
);
T(
  'Ids unique per server',
  Object.keys(c).every((r) => new Set(A.filter((p) => p.room == r).map((p) => p.id)).size === c[r]),
);
const R = A.filter((p) => p.room === A[0].room);
R[0].w.send(JSON.stringify(['p', 1234, -50, 999, 31, 34, 1, 0]));
await sl(250);
T(
  'Position reaches the server mates only',
  R.slice(1).every((p) => p.pos.get(R[0].id)?.[0] === 1234) &&
    A.filter((p) => p.room !== A[0].room).every((p) => ![...p.pos.values()].some((s) => s[0] === 1234)),
);
A.forEach((p) => {
  p.msgs = p.bytes = 0;
});
let sent = 0;
for (let k = 0; k < 50; k++) {
  for (const p of A) {
    p.w.send(JSON.stringify(['p', k * 30, 0, p.id * 100, 10, 34, 0, 0]));
    sent++;
  }
  await sl(100);
}
await sl(300);
const sec = 5.3;
T(
  'Everyone moving for 5 s: smooth batches',
  R.every((p) => p.msgs > 35 && p.msgs < 60),
  `${(R[5].msgs / sec).toFixed(1)} messages/s and ${(R[5].bytes / sec / 1024).toFixed(1)} KB/s per player`,
);
T(
  'Nobody dropped',
  A.every((p) => !p.closed),
);
const gone = R.slice(0, 5);
gone.forEach((p) => p.w.close());
await sl(500);
T(
  'Leavers disappear',
  R.slice(5).every((p) => p.names.size === 14),
);
const N2 = await Promise.all(Array.from({ length: 6 }, (_, i) => join('N' + i)));
await sl(300);
const c2 = cnt([...A, ...N2]);
T(
  'New people fill the gaps, no fourth server',
  Object.keys(c2).length === 3 && Object.values(c2).every((n) => n <= 20),
  JSON.stringify(c2),
);
N2[0].w.send('ping');
await sl(150);
T('Ping answered', N2[0].pong === 1);
const ns = [];
for (const n of ['sam', 'S1a-m', 'Maya Singh', '', '<b>', 'zoë', 'sam']) {
  const p = await join(n);
  ns.push(p.name);
  if (n) p.w.close();
  else p.w.close();
}
T('Names are up to 3 letters, repeats allowed', ns.join() === 'SAM,SAM,MAY,SFU,B,ZOË,SAM', ns.join(' | '));
const b = N2[1],
  z = N2[2];
b.w.send('garbage');
b.w.send('["p","x"]');
b.w.send(JSON.stringify(['p', 1e9, 0, 0, 0, 0, 0, 0]));
b.w.send('{"a":1}');
await sl(200);
T('Bad messages ignored', !b.closed && ![...z.pos.values()].some((s) => s[0] === 1e9));
for (let i = 0; i < 200; i++) z.w.send(JSON.stringify(['p', i, 0, 0, 0, 0, 0, 0]));
await sl(500);
T('Flooding gets you disconnected', z.closed === 1008, z.closed);
const bad = await join('look', { n: 'look', b: 'x', c: ['red;', 5], h: '<img>' });
await sl(200);
T('Bad outfit made safe', !bad.closed);
[...A, ...N2, bad].forEach((p) => p.w.close());
await sl(800);
const f = await join('Fresh');
T('After everyone leaves, the next server starts clean', f.names.size === 0, 'server ' + f.room);
f.w.close();
await sl(200);
process.exit(0);
