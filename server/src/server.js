// SFU Simulator online. One Room is one game server of up to 20 people. The Lobby picks which one you land in.
// It only passes on names, outfits, positions and emotes. The only things stored are visit counts, kept against a random id from the browser.
// GET /stats is the private page with the totals. Its password is the STATS_PASSWORD secret.
import { DurableObject } from 'cloudflare:workers';

const MAX = 20; // people per server
const TICK = 80; // ms between position updates sent out
const STALE = 70000; // a tab silent for this long is gone (the game pings every 25 s)

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === '/stats') return stats(req, env);
    if (path !== '/ws' && path !== '/hit') return env.ASSETS.fetch(req);
    if (path === '/hit') {
      if (
        req.method !== 'POST' ||
        req.headers.get('Origin') !== new URL(req.url).origin ||
        +req.headers.get('Content-Length') > 40
      )
        return new Response(null, { status: 403 });
      const id = (await req.text()).trim(),
        lb = env.LOBBY.get(env.LOBBY.idFromName('lobby')),
        visitors = ID.test(id) ? await lb.count(id, 'visit') : await lb.visitors();
      return Response.json({ visitors }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (req.headers.get('Upgrade') !== 'websocket')
      return new Response('This address is for the game.', { status: 426 });
    const from = req.headers.get('Origin');
    if (from && from !== new URL(req.url).origin)
      return new Response('Play it on the real site.', { status: 403 }); // other websites cannot use this server
    const lobby = env.LOBBY.get(env.LOBBY.idFromName('lobby')),
      full = [];
    for (let i = 0; i < 6; i++) {
      const n = await lobby.pick(full),
        r = await env.ROOM.get(env.ROOM.idFromName('server-' + n)).fetch(
          new Request('https://room/?n=' + n, req),
        );
      if (r.status !== 503) return r;
      full.push(n);
    }
    return new Response('Every server is busy, try again in a moment.', { status: 503 });
  },
};

const ID = /^[0-9a-f]{16}$/,
  dayOf = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver' }).format(t); // days run on Vancouver time
const page = (body, status = 200, more = {}) =>
  new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>SFU Simulator stats</title><style>body{font:500 17px/1.5 system-ui,sans-serif;background:#1b241e;color:#f7f4ec;max-width:560px;margin:0 auto;padding:32px 20px}h1{font-size:26px;margin:0 0 20px}dl{display:grid;grid-template-columns:1fr auto;gap:8px 20px;margin:0 0 30px}dd{margin:0;font-weight:700;text-align:right}.big dd,.big dt{font-size:22px}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:7px 0;border-top:1px solid rgba(247,244,236,.18)}th:first-child,td:first-child{text-align:left}th{font-size:14px;opacity:.75;border:0}p{font-size:14px;opacity:.75}</style>${body}</html>`,
    {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
        ...more,
      },
    },
  );
async function same(a, b) {
  const e = new TextEncoder(),
    [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', e.encode(s))));
  return crypto.subtle.timingSafeEqual(x, y);
}
async function stats(req, env) {
  const want = env.STATS_PASSWORD;
  if (!want || want.length < 8)
    return page(
      '<h1>Stats are locked</h1><p>Set a password of at least 8 characters first: npx wrangler secret put STATS_PASSWORD</p>',
      503,
    );
  const lobby = env.LOBBY.get(env.LOBBY.idFromName('lobby'));
  if (await lobby.lockedOut())
    return page('<h1>Too many wrong passwords</h1><p>Try again in 10 minutes.</p>', 429);
  let got = null;
  const h = req.headers.get('Authorization') || '';
  if (h.startsWith('Basic '))
    try {
      got = new TextDecoder().decode(Uint8Array.from(atob(h.slice(6)), (c) => c.charCodeAt(0)));
      got = got.slice(got.indexOf(':') + 1);
    } catch {}
  if (got === null || !(await same(got, want))) {
    if (got !== null) await lobby.wrong();
    return page('<h1>Password needed</h1>', 401, {
      'WWW-Authenticate': 'Basic realm="SFU Simulator stats", charset="UTF-8"',
    });
  }
  const s = await lobby.totals(),
    n = (v) => Number(v || 0).toLocaleString('en-CA'),
    row = (a, b) => `<dt>${a}</dt><dd>${n(b)}</dd>`;
  return page(
    `<h1>SFU Simulator</h1><dl class="big">${row('Total visitors', s.visitors)}${row('Total players', s.players)}${row('Playing right now', s.now)}</dl><dl>${row('Times the page was opened', s.visits)}${row('Times someone pressed Play', s.plays)}${row('Most players at once', s.peak)}</dl><table><tr><th>Day</th><th>Visitors</th><th>Players</th><th>Plays</th></tr>${s.days.map((d) => `<tr><td>${d.d}</td><td>${n(d.visitors)}</td><td>${n(d.players)}</td><td>${n(d.plays)}</td></tr>`).join('') || '<tr><td>Nobody yet</td></tr>'}</table><p>Visitors opened the page, players pressed Play. Each browser counts once, so one person on two computers counts as two. Days are in Vancouver time.</p>`,
  );
}

/** Knows how many people are on each server. Random among the ones that have people and space; a new one only when all of those are full. */
export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.q = (s, ...a) => ctx.storage.sql.exec(s, ...a);
    this.q('CREATE TABLE IF NOT EXISTS rooms (n INTEGER PRIMARY KEY, c INTEGER, t INTEGER)');
    this.q('CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, played INTEGER) WITHOUT ROWID');
    this.q(
      'CREATE TABLE IF NOT EXISTS seen (d TEXT, id TEXT, played INTEGER, PRIMARY KEY (d, id)) WITHOUT ROWID',
    );
    this.q(
      'CREATE TABLE IF NOT EXISTS days (d TEXT PRIMARY KEY, visitors INTEGER DEFAULT 0, players INTEGER DEFAULT 0, plays INTEGER DEFAULT 0) WITHOUT ROWID',
    );
    this.q('CREATE TABLE IF NOT EXISTS tot (k TEXT PRIMARY KEY, v INTEGER) WITHOUT ROWID');
    this.bad = [];
  }
  add(k, n = 1) {
    if (n) this.q('INSERT INTO tot VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = v + ?2', k, n);
  }
  /** what: 'visit' when the page opens, 'play' when someone joins. A new id is a new visitor, its first play makes it a player. */
  count(id, what) {
    const d = dayOf(Date.now()),
      play = what === 'play' ? 1 : 0,
      p = this.q('SELECT played FROM people WHERE id = ?', id).toArray()[0],
      s = this.q('SELECT played FROM seen WHERE d = ? AND id = ?', d, id).toArray()[0];
    this.add(play ? 'plays' : 'visits');
    if (!p) {
      this.q('INSERT INTO people VALUES (?, ?)', id, play);
      this.add('visitors');
    } else if (play && !p.played) this.q('UPDATE people SET played = 1 WHERE id = ?', id);
    if (play && !p?.played) this.add('players');
    if (!s) this.q('INSERT INTO seen VALUES (?, ?, ?)', d, id, play);
    else if (play && !s.played) this.q('UPDATE seen SET played = 1 WHERE d = ? AND id = ?', d, id);
    const isNewDay = !this.q('SELECT 1 FROM days WHERE d = ?', d).toArray().length;
    this.q(
      'INSERT INTO days VALUES (?1, ?2, ?3, ?4) ON CONFLICT(d) DO UPDATE SET visitors = visitors + ?2, players = players + ?3, plays = plays + ?4',
      d,
      s ? 0 : 1,
      play && !s?.played ? 1 : 0,
      play,
    );
    if (isNewDay) this.q('DELETE FROM seen WHERE d < ?', dayOf(Date.now() - 172800000)); // who came on which day is only needed while that day lasts
    return this.visitors();
  }
  /** the public number on the title screen */
  visitors() {
    return this.q("SELECT v FROM tot WHERE k = 'visitors'").toArray()[0]?.v || 0;
  }
  async totals() {
    const t = Object.fromEntries(
        this.q('SELECT k, v FROM tot')
          .toArray()
          .map((r) => [r.k, r.v]),
      ),
      rooms = this.q('SELECT n FROM rooms WHERE c > 0').toArray(),
      c = await Promise.all(
        rooms.map((r) =>
          this.env.ROOM.get(this.env.ROOM.idFromName('server-' + r.n))
            .size()
            .catch(() => 0),
        ),
      );
    return {
      ...t,
      now: c.reduce((a, b) => a + b, 0),
      days: this.q('SELECT * FROM days ORDER BY d DESC LIMIT 60').toArray(),
    };
  }
  lockedOut() {
    const n = Date.now();
    this.bad = this.bad.filter((t) => n - t < 600000);
    return this.bad.length >= 20;
  }
  wrong() {
    this.bad.push(Date.now());
  }
  pick(full = []) {
    const now = Date.now(),
      all = this.ctx.storage.sql
        .exec('SELECT n, c, t FROM rooms WHERE c > 0')
        .toArray()
        .filter((r) => now - r.t < 180000 && !full.includes(r.n)); // a server that stopped reporting counts as empty
    const open = all.filter((r) => r.c < MAX);
    let n;
    if (open.length) n = open[(Math.random() * open.length) | 0].n;
    else {
      const used = new Set([...all.map((r) => r.n), ...full]);
      n = 1;
      while (used.has(n)) n++;
    }
    this.ctx.storage.sql.exec(
      'INSERT INTO rooms VALUES (?1, 1, ?2) ON CONFLICT(n) DO UPDATE SET c = CASE WHEN t > ?2 - 180000 THEN c + 1 ELSE 1 END, t = ?2',
      n,
      now,
    );
    return n; // hold the seat until the room reports its real count
  }
  report(n, c) {
    this.ctx.storage.sql.exec(
      'INSERT INTO rooms VALUES (?1, ?2, ?3) ON CONFLICT(n) DO UPDATE SET c = ?2, t = ?3',
      n,
      c,
      Date.now(),
    );
    const now = this.q('SELECT SUM(c) AS s FROM rooms WHERE t > ?', Date.now() - 180000).one().s || 0;
    this.q("INSERT INTO tot VALUES ('peak', ?1) ON CONFLICT(k) DO UPDATE SET v = MAX(v, ?1)", now);
  }
}

const HATS = ['None', 'Beanie', 'Cap', 'Raccoon hat', 'Grad cap'],
  HEX = /^#[0-9a-f]{6}$/i;
// Names are up to three letters, arcade style. Two people can have the same one.
const cleanName = (s) =>
  [
    ...String(s ?? '')
      .slice(0, 40)
      .normalize('NFC')
      .replace(/[^\p{L}]/gu, '')
      .toUpperCase(),
  ]
    .slice(0, 3)
    .join('') || 'SFU';
const cleanLook = (l) => ({
  n: cleanName(l?.n),
  b: l?.b === 'girl' ? 'girl' : 'guy',
  c: [0, 1, 2, 3].map((i) => (HEX.test(l?.c?.[i]) ? l.c[i] : '#888888')),
  h: HATS.includes(l?.h) ? l.h : 'None',
});
const pub = (l) => ({ n: l.n, b: l.b, c: l.c, h: l.h });
const LIM = [
  [-200000, 200000],
  [-60000, 60000],
  [-200000, 200000],
  [-4000, 4000],
  [0, 400],
  [0, 15],
  [0, 5],
  [-200000, 200000],
  [-60000, 60000],
  [-200000, 200000],
]; // the last three, only sent on a web line, are where it is stuck

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.dirty = new Set();
    this.rate = new Map();
    this.timer = null;
    this.told = 0;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  live() {
    const now = Date.now(),
      out = [];
    for (const w of this.ctx.getWebSockets()) {
      if (w.readyState !== 1) continue;
      const a = w.deserializeAttachment(),
        seen = Math.max(a.t, this.ctx.getWebSocketAutoResponseTimestamp(w)?.getTime() || 0);
      if (now - seen > STALE || (!a.look && now - a.t > 10000)) {
        this.gone(w);
        try {
          w.close(4000, 'idle');
        } catch {}
      } else out.push([w, a]);
    }
    return out;
  }
  async fetch(req) {
    const n = +new URL(req.url).searchParams.get('n'),
      now = this.live();
    if (now.length >= MAX) {
      await this.tell(n, now.length);
      return new Response('full', { status: 503 });
    }
    const used = new Set(now.map((q) => q[1].id));
    let id = 1;
    while (used.has(id)) id++;
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, room: n, t: Date.now(), look: null, s: null });
    this.ctx.waitUntil(this.tell(n, now.length + 1));
    setTimeout(() => this.live(), 10500); // a connection that never says hello loses its seat
    return new Response(null, { status: 101, webSocket: client });
  }
  size() {
    return this.live().filter((q) => q[1].look).length;
  }
  async tell(n, c) {
    this.told = Date.now();
    try {
      await this.env.LOBBY.get(this.env.LOBBY.idFromName('lobby')).report(n, c);
    } catch {}
  }
  all(msg, not) {
    const s = JSON.stringify(msg);
    for (const [w, a] of this.live())
      if (w !== not && a.look)
        try {
          w.send(s);
        } catch {}
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 600) return ws.close(1008, 'bad message');
    const now = Date.now(),
      r = this.rate.get(ws) || [now, 0];
    if (now - r[0] > 5000) {
      r[0] = now;
      r[1] = 0;
    }
    if (++r[1] > 120) return ws.close(1008, 'too fast');
    this.rate.set(ws, r);
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    const a = ws.deserializeAttachment();
    if (!Array.isArray(m)) return;
    if (m[0] === 'l') {
      // name and outfit: the first one is the hello
      const first = !a.look;
      a.look = cleanLook(m[1]);
      a.t = now;
      ws.serializeAttachment(a);
      if (first && ID.test(m[2]) && m[3] === 1)
        this.ctx.waitUntil(
          this.env.LOBBY.get(this.env.LOBBY.idFromName('lobby'))
            .count(m[2], 'play')
            .catch(() => {}),
        );
      if (first) {
        const others = this.live()
          .filter((q) => q[0] !== ws && q[1].look)
          .map((q) => [q[1].id, pub(q[1].look), q[1].s]);
        ws.send(JSON.stringify(['w', a.id, a.room, MAX, others, a.look.n]));
        this.all(['j', a.id, pub(a.look)], ws);
      } else this.all(['l', a.id, pub(a.look)]);
    } else if (m[0] === 'c' && a.look) {
      // chat: one line, at most 120 characters, one every 2 seconds
      const t =
        typeof m[1] === 'string'
          ? [
              ...m[1]
                .replace(/\s+/g, ' ')
                .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, '')
                .trim(),
            ]
              .slice(0, 120)
              .join('')
          : '';
      if (!t || now - (a.ct || 0) < 1900) return;
      a.ct = now;
      a.t = now;
      ws.serializeAttachment(a);
      this.all(['c', a.id, t], ws);
    } else if (m[0] === 'p' && a.look) {
      // position in cm, heading, speed, flags, emote, and where a web line is stuck
      const s = m.slice(1, 11);
      if (
        (s.length !== 7 && s.length !== 10) ||
        s.some((q, i) => !Number.isInteger(q) || q < LIM[i][0] || q > LIM[i][1])
      )
        return;
      a.s = s;
      a.t = now;
      ws.serializeAttachment(a);
      this.dirty.add(a.id);
      this.timer ??= setTimeout(() => this.flush(a.room), TICK);
    }
  }
  flush(n) {
    this.timer = null;
    const L = this.live(),
      p = L.filter((q) => this.dirty.has(q[1].id) && q[1].s).map((q) => [q[1].id, ...q[1].s]);
    this.dirty.clear();
    if (p.length) {
      const s = JSON.stringify(['p', p]);
      for (const [w, a] of L)
        if (a.look && (p.length > 1 || p[0][0] !== a.id))
          try {
            w.send(s);
          } catch {}
    }
    if (Date.now() - this.told > 60000) this.ctx.waitUntil(this.tell(n, L.length));
  }
  gone(ws) {
    const a = ws.deserializeAttachment();
    if (!a || a.gone) return;
    a.gone = 1;
    try {
      ws.serializeAttachment(a);
    } catch {}
    this.rate.delete(ws);
    const s = JSON.stringify(['q', a.id]);
    let c = 0;
    for (const w of this.ctx.getWebSockets()) {
      if (w === ws || w.readyState !== 1 || w.deserializeAttachment().gone) continue;
      c++;
      if (a.look)
        try {
          w.send(s);
        } catch {}
    }
    this.ctx.waitUntil(this.tell(a.room, c));
  }
  webSocketClose(ws, code) {
    this.gone(ws);
    try {
      [1004, 1005, 1006, 1015].includes(code) ? ws.close() : ws.close(code);
    } catch {}
  }
  webSocketError(ws) {
    this.gone(ws);
  }
}
