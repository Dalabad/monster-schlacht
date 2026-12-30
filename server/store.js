// The players' data: name, best runs and settings (hero, weapon slots, golden acorns, best times ...), in one SQLite file.
// A player is known only by a secret code that the browser made up. The code itself is not stored, only its hash.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';

const MAX_PLAYERS = 20000, MAX_BODY = 8192, CODE = /^[A-HJ-NP-Z2-9]{16}$/;
const hash = v => createHash('sha256').update(v).digest('hex');
const int = (v, max) => typeof v === 'number' && isFinite(v) ? Math.min(max, Math.max(0, Math.round(v))) : 0;
const part = (v, d) => typeof v === 'number' && v >= 0 && v <= 1 ? Math.round(v * 100) / 100 : d;
const text = v => String(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '').trim().slice(0, 16);
const id = v => typeof v === 'string' && /^[a-z]{1,10}$/.test(v) ? v : '';
const run = r => r && typeof r === 'object' && id(r.h) ? { at: int(r.at, 1e14), h: r.h, p: int(r.p, 1e7), k: int(r.k, 1e6), t: int(r.t, 1e5), hard: !!r.hard, won: !!r.won, m: id(r.m), mn: text(r.mn), bot: !!r.bot } : null;
const runsOf = l => (Array.isArray(l) ? l.slice(0, 50) : []).map(run).filter(r => r && r.p).sort((a, b) => b.p - a.p).slice(0, 10);
const settingsOf = o => ({ at: int(o.at, 1e14), hero: id(o.hero), best: int(o.best, 1e5), bestHard: int(o.bestHard, 1e5), hard: o.hard === true, slots: int(o.slots, 9), slotsOff: int(o.slotsOff, 255), acorns: int(o.acorns, 1e6), nick: text(o.nick), muted: o.muted === true, fx: part(o.fx, .7), wep: part(o.wep, .6), music: part(o.music, .5), follow: o.follow === true, hop: o.hop === true, fps: o.fps === true });

export function openStore(dir) {
  mkdirSync(dir, { recursive: true }); const db = new DatabaseSync(`${dir}/game.db`);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS players (hash TEXT PRIMARY KEY, id TEXT UNIQUE NOT NULL, name TEXT NOT NULL DEFAULT '', runs TEXT NOT NULL DEFAULT '[]', top INTEGER NOT NULL DEFAULT 0, settings TEXT NOT NULL DEFAULT '{}', made INTEGER NOT NULL, seen INTEGER NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS players_top ON players (top DESC); PRAGMA user_version = 1;`);
  const one = db.prepare('SELECT * FROM players WHERE hash = ?'), best = db.prepare('SELECT id, name, runs FROM players WHERE top > 0 ORDER BY top DESC LIMIT 200'), many = db.prepare('SELECT count(*) AS n FROM players'),
    add = db.prepare('INSERT INTO players (hash, id, made, seen) VALUES (?, ?, ?, ?)'), set = db.prepare('UPDATE players SET name = ?, runs = ?, top = ?, settings = ?, seen = ? WHERE hash = ?');
  const show = p => ({ id: p.id, name: p.name, runs: JSON.parse(p.runs), settings: JSON.parse(p.settings) });
  /* limits per address and minute, so that nobody can fill or block the database */
  const uses = new Map(); setInterval(() => uses.clear(), 60000).unref();
  const allowed = (address, cost) => { const n = (uses.get(address) || 0) + cost; uses.set(address, n); return n <= 240; };
  const body = q => new Promise((ok, no) => { let n = 0; const l = []; q.on('data', d => { if ((n += d.length) > MAX_BODY) { no(413); q.pause(); } else l.push(d); }); q.on('end', () => { try { const o = JSON.parse(Buffer.concat(l)); o && typeof o === 'object' && !Array.isArray(o) ? ok(o) : no(400); } catch { no(400); } }); q.on('error', () => no(400)); });

  return {
    async handle(q, path, address) { // → [status, answer]
      if (!allowed(address, 1)) return [429];
      if (path === '/api/scores') return q.method === 'GET' ? [200, best.all().map(p => ({ id: p.id, name: p.name, runs: JSON.parse(p.runs) }))] : [405];
      if (path !== '/api/me') return [404];
      const code = /^Player (\S+)$/.exec(q.headers.authorization || '')?.[1]; if (!code || !CODE.test(code)) return [401]; const key = hash(code);
      if (q.method === 'GET') { const p = one.get(key); return p ? [200, show(p)] : [404]; }
      if (q.method !== 'PUT') return [405];
      let o; try { o = await body(q); } catch (e) { return [typeof e === 'number' ? e : 400]; }
      let p = one.get(key); const t = Date.now();
      if (!p) { if (!allowed(address, 20) || many.get().n >= MAX_PLAYERS) return [429]; add.run(key, randomBytes(6).toString('hex'), t, t); p = one.get(key); }
      const name = 'name' in o ? text(o.name) : p.name, runs = 'runs' in o ? runsOf(o.runs) : JSON.parse(p.runs), settings = o.settings && typeof o.settings === 'object' ? settingsOf(o.settings) : JSON.parse(p.settings);
      set.run(name, JSON.stringify(runs), runs[0]?.p || 0, JSON.stringify(settings), t, key); return [200, show(one.get(key))];
    },
    close() { db.close(); }
  };
}
