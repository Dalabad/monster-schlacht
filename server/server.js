// Serves the game, passes messages between the players of a game and keeps the players' data (store.js), all over one port.
// It never looks into the messages between players: the host's browser runs the battle, and both browsers check what they receive.
import http from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { openStore } from './store.js';

const PORT = +process.env.PORT || 8080,
  DIR = process.env.GAME_DIR || '/app/game',
  VERSION = readVersion();
// Game logs are collected only with a secret of at least 24 characters. Reading them needs it; it is never sent to a browser.
const LOG_KEY = process.env.LOG_KEY || '',
  LOGS = LOG_KEY.length >= 24;
if (LOG_KEY && !LOGS)
  console.error('LOG_KEY is too short (at least 24 characters), so no game logs are collected.');
const MAX_ROOMS = 200,
  MAX_IN_ROOM = 5,
  MAX_PER_ADDRESS = 20,
  MAX_MESSAGE = 32 * 1024,
  MAX_PER_SECOND = 60;
function readVersion() {
  try {
    return readFileSync('/app/version', 'utf8').trim() || 'dev';
  } catch {
    return 'dev';
  }
}

/* All files are read once at the start, so no request can reach any other file. */
const files = new Map();
const put = (name, type, body, cache) =>
  files.set(name, {
    type,
    body,
    zip: gzipSync(body),
    tag: `"${createHash('sha256').update(body).digest('hex').slice(0, 20)}"`,
    cache,
  });
const TYPES = {
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  mp3: 'audio/mpeg',
  svg: 'image/svg+xml',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
};
/* the names in assets/ hold a hash of the content, so browsers may keep these files for good */
for (const f of readdirSync(`${DIR}/assets`)) {
  const type = TYPES[f.split('.').pop()];
  if (type)
    put(`/assets/${f}`, type, readFileSync(`${DIR}/assets/${f}`), 'public, max-age=31536000, immutable');
}
put(
  '/',
  'text/html; charset=utf-8',
  Buffer.from(
    readFileSync(`${DIR}/index.html`, 'utf8').replace(
      '</head>',
      `<script>window.OWN_SERVER = true${LOGS ? '; window.RUN_LOGS = true' : ''}</script></head>`,
    ),
  ),
  'no-cache',
);
files.set('/index.html', files.get('/'));

let store = null;
try {
  store = openStore(process.env.DATA_DIR || '/data', LOGS ? LOG_KEY : '');
} catch (e) {
  console.error(`The database cannot be opened, so scores and settings stay in the browsers: ${e.message}`);
}
/* a proxy on this machine or network tells the real address; anybody else is taken at their own */
const addressOf = (q) => {
  const from = q.socket.remoteAddress || '';
  return (
    (/^(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|^::1$|^f[cd]/i.test(from) &&
      q.headers['x-forwarded-for']?.split(',').pop().trim()) ||
    from
  );
};

const server = http.createServer((q, a) => {
  a.setHeader('X-Content-Type-Options', 'nosniff');
  a.setHeader('Referrer-Policy', 'same-origin');
  const path = (q.url || '/').split('?')[0];
  if (path.startsWith('/api/')) {
    const answer = ([code, o]) => {
      if (a.headersSent) return;
      if (code === 413) a.setHeader('Connection', 'close');
      a.writeHead(code, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      }).end(JSON.stringify(o ?? { error: code }));
    };
    if (!store) {
      answer([503]);
      return;
    }
    store.handle(q, path, addressOf(q)).then(answer, (e) => {
      console.error(e.message);
      answer([500]);
    });
    return;
  }
  if (q.method !== 'GET' && q.method !== 'HEAD') {
    a.writeHead(405).end();
    return;
  }
  if (path === '/health') {
    a.end('ok');
    return;
  }
  const f = files.get(path);
  if (!f) {
    a.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    return;
  }
  a.setHeader('Content-Type', f.type);
  a.setHeader('Cache-Control', f.cache);
  a.setHeader('ETag', f.tag);
  a.setHeader('Vary', 'Accept-Encoding');
  if (q.headers['if-none-match'] === f.tag) {
    a.writeHead(304).end();
    return;
  }
  const zip = /\bgzip\b/.test(q.headers['accept-encoding'] || '');
  if (zip) a.setHeader('Content-Encoding', 'gzip');
  const body = zip ? f.zip : f.body;
  a.setHeader('Content-Length', body.length);
  a.end(q.method === 'HEAD' ? undefined : body);
});

/* rooms: code -> Map(player id -> socket). A room has one host and holds nothing but its open connections. */
const rooms = new Map(),
  perAddress = new Map();
const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE });
const refuse = (s, why) => s.end(`HTTP/1.1 ${why}\r\nConnection: close\r\n\r\n`);
server.on('upgrade', (q, s, head) => {
  s.on('error', () => {});
  let u;
  try {
    u = new URL(q.url, 'http://x');
  } catch {
    return refuse(s, '400 Bad Request');
  }
  const code = u.searchParams.get('code'),
    role = u.searchParams.get('role'),
    id = u.searchParams.get('id'),
    key = u.searchParams.get('key');
  if (
    u.pathname !== '/room' ||
    !/^ms-[a-z]{4}$/.test(code) ||
    !/^(host|guest)$/.test(role) ||
    !/^[a-f0-9]{16}$/.test(id) ||
    !/^[a-f0-9]{32}$/.test(key)
  )
    return refuse(s, '400 Bad Request');
  try {
    if (
      q.headers.origin &&
      new URL(q.headers.origin).hostname !== new URL('http://' + q.headers.host).hostname
    )
      return refuse(s, '403 Forbidden');
  } catch {
    return refuse(s, '403 Forbidden');
  } // only this site's own page may connect
  const address = addressOf(q);
  if ((perAddress.get(address) || 0) >= MAX_PER_ADDRESS) return refuse(s, '429 Too Many Requests');
  wss.handleUpgrade(q, s, head, (w) => join(w, { code, role, id, key, address }));
});
const send = (w, o) => {
  if (w.readyState === 1 && w.bufferedAmount < 200000) w.send(JSON.stringify(o));
};
function join(w, me) {
  w.on('error', () => {});
  let room = rooms.get(me.code);
  const old = room?.get(me.id);
  if (old && old.me.key !== me.key) return w.close(4003, 'refused');
  if (!old && me.role === 'host' && room && [...room.values()].some((o) => o.me.role === 'host'))
    return w.close(4001, 'taken');
  if (!old && room && room.size >= MAX_IN_ROOM) return w.close(4002, 'full');
  if (!room) {
    if (rooms.size >= MAX_ROOMS) return w.close(4002, 'full');
    rooms.set(me.code, (room = new Map()));
  }
  if (old) old.terminate();
  w.me = me;
  w.alive = true;
  room.set(me.id, w);
  perAddress.set(me.address, (perAddress.get(me.address) || 0) + 1);
  const others = () => [...room.values()].filter((o) => o !== w && o.me.role !== me.role); // guests and hosts see each other, guests do not see guests
  for (const o of others()) if (o.last) send(w, { t: 'p', from: o.me.id, p: o.last });
  let n = 0,
    since = Date.now();
  w.on('pong', () => {
    w.alive = true;
  });
  w.on('message', (data, binary) => {
    const t = Date.now();
    if (t - since > 1000) {
      since = t;
      n = 0;
    }
    if (binary || ++n > MAX_PER_SECOND) return;
    /* a player asks whether the line still works. This is not for the others. */
    const ping = data.length < 20 && /^ping:(\d{1,12})$/.exec(data.toString());
    if (ping) {
      w.alive = true;
      send(w, { t: 'pong', n: +ping[1] });
      return;
    }
    let p;
    try {
      p = JSON.parse(data);
    } catch {
      return;
    }
    if (!p || typeof p !== 'object' || Array.isArray(p)) return;
    w.last = p;
    w.alive = true;
    for (const o of others()) send(o, { t: 'p', from: me.id, p });
  });
  w.on('close', () => {
    const left = (perAddress.get(me.address) || 1) - 1;
    left ? perAddress.set(me.address, left) : perAddress.delete(me.address);
    if (room.get(me.id) !== w) return;
    room.delete(me.id);
    for (const o of others()) send(o, { t: 'gone', from: me.id });
    if (!room.size) rooms.delete(me.code);
  });
}
setInterval(() => {
  for (const w of wss.clients) {
    if (w.alive === false) {
      w.terminate();
      continue;
    }
    w.alive = false;
    w.ping();
  }
}, 20000).unref();

server.listen(PORT, () => console.log(`Monster Schlacht, version ${VERSION}, on port ${PORT}`));
for (const s of ['SIGTERM', 'SIGINT'])
  process.on(s, () => {
    for (const w of wss.clients) w.terminate();
    const end = () => {
      try {
        store?.close();
      } catch {}
      store = null;
      process.exit(0);
    };
    server.close(end);
    setTimeout(end, 1500);
  });
