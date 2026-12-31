import { Board } from './Board.js';

// Leaderboard. On claude.ai all players share one list: the page's database holds one document per player, scores/<player id>,
// and only that player can change it. On an own server (see server/) that server keeps the list and the settings. Anywhere else the list stays on this device.
// Everything read from the database was written by other people: names are cut and escaped, numbers clamped, heroes looked up.
/* The player's data on an own server. Each browser has a secret player code; entering it on another device brings name, runs, slots and acorns along. */
export const Own = {
  KEY: 'monster-schlacht-player',
  code: '',
  id: null,
  loaded: false,
  timer: 0,
  on: () => !!window.OWN_SERVER,
  clean: (v) =>
    String(v)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, ''),
  valid: (v) => /^[A-HJ-NP-Z2-9]{16}$/.test(v),
  show() {
    return this.code.replace(/(.{4})(?=.)/g, '$1-');
  },
  begin() {
    try {
      this.code = localStorage.getItem(this.KEY) || '';
    } catch (e) {}
    if (!this.valid(this.code)) {
      const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      this.code = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => A[b % 32]).join('');
      this.remember();
    }
  },
  remember() {
    try {
      localStorage.setItem(this.KEY, this.code);
    } catch (e) {}
  },
  async ask(method, body, code = this.code, extra) {
    const c = new AbortController(),
      t = setTimeout(() => c.abort(), 6000);
    try {
      const r = await fetch('api/me', {
        method,
        headers: { Authorization: 'Player ' + code, ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body),
        signal: c.signal,
        ...extra,
      });
      if (r.status === 404) return null;
      if (!r.ok)
        throw Object.assign(Error('HTTP ' + r.status), { code: r.status === 429 ? 'limit' : 'unavailable' });
      return await r.json();
    } catch (e) {
      e.code ||= 'unavailable';
      if (typeof e.code !== 'string') e.code = 'unavailable';
      throw e;
    } finally {
      clearTimeout(t);
    }
  },
  // the settings that the server has, or null
  async load() {
    const p = await this.ask('GET');
    this.loaded = true;
    if (p) this.id = p.id;
    return p?.settings?.at ? p.settings : null;
  },
  // several changes in a row are sent once. Nothing is sent before the server's state is known, so it is never overwritten blindly.
  push(settings) {
    this.next = settings;
    clearTimeout(this.timer);
    if (this.on() && this.loaded) this.timer = setTimeout(() => this.flush(), 700);
  },
  flush(last) {
    clearTimeout(this.timer);
    const s = this.next;
    if (!s || !this.loaded) return;
    this.next = null;
    this.ask('PUT', { settings: s }, this.code, last && { keepalive: true }).then(
      (p) => {
        this.id = p?.id || this.id;
      },
      () => {
        this.next ||= s;
        if (!last) this.timer = setTimeout(() => this.flush(), 15000);
      },
    );
  },
  log(o) {
    if (!this.on()) return;
    const body = JSON.stringify(o);
    fetch('api/log', {
      method: 'POST',
      headers: { Authorization: 'Player ' + this.code, 'Content-Type': 'application/json' },
      body,
      keepalive: body.length < 60000,
    }).catch(() => {});
  },
  // the same calls as claude.ai's database, as far as the leaderboard needs them
  db: {
    doc: () => ({
      get: async () => {
        const p = await Own.ask('GET');
        if (p) Own.id = Board.id = p.id;
        return { data: () => p };
      },
      set: async (d) => {
        const p = await Own.ask('PUT', d);
        Own.id = Board.id = p.id;
        Own.again?.();
      },
    }),
    collection: () => ({
      onSnapshot(ok) {
        const get = async () => {
          try {
            const r = await fetch('api/scores');
            if (!r.ok) throw 0;
            const l = await r.json();
            if (!Array.isArray(l)) throw 0;
            Board.id = Own.id || Board.id;
            if (Board.note.startsWith('The server')) Board.note = '';
            ok({ metadata: { fromCache: false }, docs: l.map((p) => ({ id: p.id, data: () => p })) });
          } catch (e) {
            Board.note = 'The server does not answer. You see older scores.';
            Board.seen();
          }
        };
        Own.again = get;
        get();
        setInterval(() => {
          if (!document.hidden && !document.getElementById('lead').hidden) get();
        }, 15000);
      },
    }),
  },
};
