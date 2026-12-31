import { HERO_STATS } from '../config/heroes.js';
import { Own } from './Own.js';
import { num } from './validate.js';

export const Board = {
  KEY: 'monster-schlacht-runs',
  MAX: 10,
  db: null,
  id: null,
  rows: new Map(),
  note: '',
  ready: null,
  seen: () => {},
  busy: Promise.resolve(),
  nick(v) {
    return (
      String(typeof v === 'string' ? v : '')
        // eslint-disable-next-line no-control-regex -- control and invisible characters are exactly what has to go
        .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '')
        .trim()
        .slice(0, 16)
    );
  },
  esc(v) {
    return String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  },
  run(r) {
    if (!r || typeof r !== 'object' || !Object.hasOwn(HERO_STATS, r.h)) return null;
    const mate = Object.hasOwn(HERO_STATS, r.m) ? r.m : '';
    return {
      at: Math.round(num(r.at, 0, 1e14)),
      h: r.h,
      p: Math.round(num(r.p, 0, 1e7)),
      k: Math.round(num(r.k, 0, 1e6)),
      t: Math.round(num(r.t, 0, 1e5)),
      hard: !!r.hard,
      easy: !r.hard && !!r.easy,
      won: !!r.won,
      m: mate,
      mn: this.nick(r.mn),
      bot: !!r.bot,
      ...(num(r.n, 0, 4) > 2 && { n: Math.round(num(r.n, 0, 4)) }) /* size of a team of three or four */,
    };
  },
  merge(...lists) {
    const by = new Map();
    for (const l of lists)
      for (const q of Array.isArray(l) ? l.slice(0, 50) : []) {
        const r = this.run(q);
        if (r && r.p) by.set(r.at, r);
      }
    return [...by.values()].sort((a, b) => b.p - a.p).slice(0, this.MAX);
  },
  local() {
    try {
      return this.merge(JSON.parse(localStorage.getItem(this.KEY) || '[]'));
    } catch (e) {
      return [];
    }
  },
  init(seen) {
    this.seen = seen;
    return (this.ready ||= (async () => {
      if (Own.on()) {
        this.db = Own.db;
        this.id = Own.id || 'me';
      } else
        try {
          const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]),
            id = await user?.id();
          if (!db) return;
          this.db = db;
          this.id = id || null;
        } catch (e) {
          return;
        }
      const late = setTimeout(() => {
        this.note = 'The shared list does not answer yet.';
        this.seen();
      }, 10000);
      this.db.collection('scores').onSnapshot(
        (s) => {
          if (!s.metadata.fromCache) {
            clearTimeout(late);
            if (this.note.startsWith('The shared')) this.note = '';
          }
          this.rows = new Map(s.docs.map((d) => [d.id, d.data()]));
          this.seen();
        },
        () => {
          clearTimeout(late);
          this.note = 'The shared list cannot be reached. You see the scores of this device.';
          this.db = null;
          this.seen();
        },
      );
      if (this.local().length) this.save();
    })());
  },
  add(r) {
    const l = this.merge(this.local(), [r]);
    try {
      localStorage.setItem(this.KEY, JSON.stringify(l));
    } catch (e) {}
    this.save();
  },
  // one write after the other; scores from this device and from the player's other devices are joined
  save() {
    return (this.busy = this.busy.then(() => this.write()).catch(() => {}));
  },
  async write() {
    if (!this.db || !this.id) {
      this.seen();
      return;
    }
    const ref = this.db.doc('scores/' + this.id);
    for (let i = 0; i < 2; i++)
      try {
        const old = await ref.get(),
          was = old.data() || {},
          next = { name: this.name(), runs: this.merge(was.runs, this.local()) };
        if (JSON.stringify([was.name, was.runs]) !== JSON.stringify([next.name, next.runs]))
          await ref.set(next);
        if (this.note.startsWith('Your')) this.note = '';
        this.seen();
        return;
      } catch (e) {
        if (e?.code !== 'unavailable') {
          this.note =
            e?.code === 'invalid_argument'
              ? 'Your scores stay on this device: the owner of this page has to share it with you as Contributor.'
              : 'Your score could not be shared. It is saved on this device.';
          this.seen();
          return;
        }
        await new Promise((q) => setTimeout(q, 600 + Math.random() * 900));
      }
  },
  name: () => '',
  // every run of every player, best first
  list() {
    const out = [],
      put = (id, name, runs, mine) => {
        for (const r of this.merge(runs)) out.push({ ...r, name: this.nick(name) || 'No name', mine });
      };
    for (const [id, d] of this.rows) put(id, d?.name, d?.runs, id === this.id);
    if (!this.db || !this.id || !this.rows.has(this.id) || this.note.startsWith('Your')) {
      for (let i = out.length; i--;) if (out[i].mine) out.splice(i, 1);
      put('', this.name(), this.local(), true);
    }
    return out.sort((a, b) => b.p - a.p);
  },
};
