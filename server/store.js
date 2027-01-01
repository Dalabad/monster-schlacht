// The players' data: name, best runs and settings (hero, weapon slots, golden acorns, best times ...), in one SQLite file.
// A player is known only by a secret code that the browser made up. The code itself is not stored, only its hash.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';

const MAX_PLAYERS = 20000,
  MAX_BODY = 8192,
  MAX_LOG = 65536,
  MAX_LOGS = 3000,
  CODE = /^[A-HJ-NP-Z2-9]{16}$/;
const hash = (v) => createHash('sha256').update(v).digest('hex');
const int = (v, max) =>
  typeof v === 'number' && isFinite(v) ? Math.min(max, Math.max(0, Math.round(v))) : 0;
const part = (v, d) => (typeof v === 'number' && v >= 0 && v <= 1 ? Math.round(v * 100) / 100 : d);
const text = (v) =>
  String(typeof v === 'string' ? v : '')
    // eslint-disable-next-line no-control-regex -- control and invisible characters are exactly what has to go
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '')
    .trim()
    .slice(0, 16);
const id = (v) => (typeof v === 'string' && /^[a-z]{1,10}$/.test(v) ? v : '');
const run = (r) =>
  r && typeof r === 'object' && id(r.h)
    ? {
        at: int(r.at, 1e14),
        h: r.h,
        p: int(r.p, 1e7),
        k: int(r.k, 1e6),
        t: int(r.t, 1e5),
        hard: !!r.hard,
        easy: !r.hard && !!r.easy,
        won: !!r.won,
        m: id(r.m),
        mn: text(r.mn),
        bot: !!r.bot,
        ...(int(r.n, 4) > 2 && { n: int(r.n, 4) }),
      }
    : null;
const runsOf = (l) =>
  (Array.isArray(l) ? l.slice(0, 50) : [])
    .map(run)
    .filter((r) => r && r.p)
    .sort((a, b) => b.p - a.p)
    .slice(0, 10);
// the graphics details a player chose alone, each only up to its highest value
const DETAILS = { shade: 3, lamps: 1, fx: 2, smooth: 1 };
const detailsOf = (o) =>
  Object.fromEntries(
    Object.entries(DETAILS)
      .filter(([k, most]) => Number.isInteger(o?.[k]) && o[k] >= 0 && o[k] <= most)
      .map(([k]) => [k, o[k]]),
  );
const settingsOf = (o) => ({
  at: int(o.at, 1e14),
  hero: id(o.hero),
  best: int(o.best, 1e5),
  bestHard: int(o.bestHard, 1e5),
  bestEasy: int(o.bestEasy, 1e5),
  hard: o.hard === true,
  easy: o.easy === true,
  slots: int(o.slots, 9),
  slotsOff: int(o.slotsOff, 255),
  banSlots: int(o.banSlots, 9),
  bans: (Array.isArray(o.bans) ? o.bans : []).filter(id).slice(0, 9),
  acorns: int(o.acorns, 1e6),
  nick: text(o.nick),
  muted: o.muted === true,
  fx: part(o.fx, 0.7),
  wep: part(o.wep, 0.6),
  music: part(o.music, 0.5),
  follow: o.follow === true,
  hop: o.hop === true,
  fps: o.fps === true,
  counts: o.counts === true,
  gfx: int(o.gfx, 4),
  gfxOwn: detailsOf(o.gfxOwn),
  logs: o.logs !== false,
  tot: totOf(o.tot),
  book: (Array.isArray(o.book) ? o.book : []).filter(id).slice(0, 60),
});

// all runs of a player so far: counts per hero, weapon and monster
const counts = (o) =>
  Object.fromEntries(
    Object.entries(o && typeof o === 'object' ? o : {})
      .filter(([k]) => id(k))
      .slice(0, 60)
      .map(([k, v]) => [k, int(v, 1e9)]),
  );
const totOf = (o) =>
  o && typeof o === 'object'
    ? {
        n: int(o.n, 1e9),
        won: int(o.won, 1e9),
        t: int(o.t, 1e12),
        k: int(o.k, 1e12),
        d: int(o.d, 1e12),
        h: counts(o.h),
        w: counts(o.w),
        f: counts(o.f),
      }
    : {};

export function openStore(dir, logKey = '') {
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(`${dir}/game.db`);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS players (hash TEXT PRIMARY KEY, id TEXT UNIQUE NOT NULL, name TEXT NOT NULL DEFAULT '', runs TEXT NOT NULL DEFAULT '[]', top INTEGER NOT NULL DEFAULT 0, settings TEXT NOT NULL DEFAULT '{}', made INTEGER NOT NULL, seen INTEGER NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS players_top ON players (top DESC); 
    CREATE TABLE IF NOT EXISTS logs (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, player TEXT NOT NULL, data TEXT NOT NULL) STRICT; PRAGMA user_version = 1;`);
  const addLog = db.prepare('INSERT INTO logs (at, player, data) VALUES (?, ?, ?)'),
    trim = db.prepare('DELETE FROM logs WHERE id <= (SELECT max(id) FROM logs) - ?'),
    logs = db.prepare('SELECT id, at, player, data FROM logs WHERE id > ? ORDER BY id LIMIT 100'),
    wanted = createHash('sha256').update(logKey).digest();
  const one = db.prepare('SELECT * FROM players WHERE hash = ?'),
    best = db.prepare('SELECT id, name, runs FROM players WHERE top > 0 ORDER BY top DESC LIMIT 200'),
    many = db.prepare('SELECT count(*) AS n FROM players'),
    add = db.prepare('INSERT INTO players (hash, id, made, seen) VALUES (?, ?, ?, ?)'),
    set = db.prepare('UPDATE players SET name = ?, runs = ?, top = ?, settings = ?, seen = ? WHERE hash = ?');
  const show = (p) => ({
    id: p.id,
    name: p.name,
    runs: JSON.parse(p.runs),
    settings: JSON.parse(p.settings),
  });
  /* limits per address and minute, so that nobody can fill or block the database */
  const uses = new Map();
  setInterval(() => uses.clear(), 60000).unref();
  const allowed = (address, cost) => {
    const n = (uses.get(address) || 0) + cost;
    uses.set(address, n);
    return n <= 240;
  };
  const body = (q, max = MAX_BODY) =>
    new Promise((ok, no) => {
      let n = 0;
      const l = [];
      q.on('data', (d) => {
        if ((n += d.length) > max) {
          no(413);
          q.pause();
        } else l.push(d);
      });
      q.on('end', () => {
        try {
          const o = JSON.parse(Buffer.concat(l));
          o && typeof o === 'object' && !Array.isArray(o) ? ok(o) : no(400);
        } catch {
          no(400);
        }
      });
      q.on('error', () => no(400));
    });

  return {
    async handle(q, path, address) {
      // → [status, answer]
      if (!allowed(address, 1)) return [429];
      if (path === '/api/scores')
        return q.method === 'GET'
          ? [200, best.all().map((p) => ({ id: p.id, name: p.name, runs: JSON.parse(p.runs) }))]
          : [405];
      /* the logs of finished games, oldest first, 100 at a time: /api/logs?after=<last id> */
      if (path === '/api/logs') {
        if (!logKey) return [404];
        if (q.method !== 'GET') return [405];
        const given = /^Bearer (\S+)$/.exec(q.headers.authorization || '')?.[1] || '';
        if (!timingSafeEqual(createHash('sha256').update(given).digest(), wanted)) {
          allowed(address, 40);
          return [401];
        }
        const after = int(+new URL(q.url, 'http://x').searchParams.get('after'), 1e12);
        return [
          200,
          logs.all(after).map((l) => ({ id: l.id, at: l.at, player: l.player, ...JSON.parse(l.data) })),
        ];
      }
      if (path !== '/api/me' && !(path === '/api/log' && logKey)) return [404];
      const code = /^Player (\S+)$/.exec(q.headers.authorization || '')?.[1];
      if (!code || !CODE.test(code)) return [401];
      const key = hash(code);
      if (path === '/api/log') {
        if (q.method !== 'POST') return [405];
        const p = one.get(key);
        if (!p) return [404];
        if (!allowed(address, 10)) return [429];
        let o;
        try {
          o = await body(q, MAX_LOG);
        } catch (e) {
          return [typeof e === 'number' ? e : 400];
        }
        delete o.id;
        delete o.at;
        delete o.player;
        addLog.run(Date.now(), p.id, JSON.stringify(o));
        trim.run(MAX_LOGS);
        return [200, {}];
      }
      if (q.method === 'GET') {
        const p = one.get(key);
        return p ? [200, show(p)] : [404];
      }
      if (q.method !== 'PUT') return [405];
      let o;
      try {
        o = await body(q);
      } catch (e) {
        return [typeof e === 'number' ? e : 400];
      }
      let p = one.get(key);
      const t = Date.now();
      if (!p) {
        if (!allowed(address, 20) || many.get().n >= MAX_PLAYERS) return [429];
        add.run(key, randomBytes(6).toString('hex'), t, t);
        p = one.get(key);
      }
      const name = 'name' in o ? text(o.name) : p.name,
        runs = 'runs' in o ? runsOf(o.runs) : JSON.parse(p.runs),
        settings =
          o.settings && typeof o.settings === 'object' ? settingsOf(o.settings) : JSON.parse(p.settings);
      set.run(name, JSON.stringify(runs), runs[0]?.p || 0, JSON.stringify(settings), t, key);
      return [200, show(one.get(key))];
    },
    close() {
      db.close();
    },
  };
}
