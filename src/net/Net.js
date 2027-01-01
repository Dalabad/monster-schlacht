import { directLink } from './directLink.js';
import { steadyTimer } from './heartbeat.js';
import { serverLink } from './serverLink.js';

export const Net = {
  api: null,
  room: null,
  role: null,
  peer: null,
  last: 0,
  ready: null,
  seats: new Map(),
  init() {
    return (this.ready ||= (async () => {
      try {
        this.api = window.claude?.use
          ? (await window.claude.use('room')) || null
          : window.OWN_SERVER
            ? serverLink()
            : await directLink();
      } catch (e) {}
      return this.api;
    })());
  },
  /* keep: who this device was in the room before the page was reloaded, so the others still know it. onAway: the host has been silent for five seconds but may come back */
  async open(code, role, onGone, onAway, keep) {
    await this.init();
    if (!this.api) throw Error('offline');
    this.room = await this.api.join('ms-' + code.toLowerCase(), ...(this.api.direct ? [role, keep] : []));
    this.role = role;
    this.onAway = onAway;
    this.gone = 0;
    this.told = false;
    this.peer = null;
    this.seats = new Map();
    this.last = 0;
    this.onGone = onGone;
    this.off = this.room.onPeers(
      () => {},
      () => this.lost(),
    );
    this.t0 = performance.now();
    this.beat?.();
    this.beat = steadyTimer(() => {
      if (performance.now() - this.last > 2500) this.send({});
    }, 3000);
  },
  send(o) {
    this.last = performance.now();
    this.room?.presence({ role: this.role, ...o }).catch(() => {});
  },
  /* the line to the server since the last call: longest silence and longest answer in ms, and new connections. Only on an own server. */
  health() {
    return this.room?.health?.() || { gap: 0, delay: 0, again: 0 };
  },
  mine() {
    return this.room?.peers().find((p) => p.sameTab)?.peer;
  },
  // for the host: the latest state of each guest, in the order in which they came, at most three. One who is silent for five seconds loses the place.
  guests() {
    if (!this.room || this.role !== 'host') return [];
    const t = performance.now();
    for (const q of this.room.peers()) {
      if (q.sameTab || q.presence.role !== 'guest') continue;
      if (!this.seats.has(q.peer) && this.seats.size >= 3) continue;
      this.seats.set(q.peer, { at: t, p: q.presence });
    }
    for (const [k, s] of this.seats) if (t - s.at > 5000) this.seats.delete(k);
    return [...this.seats].map(([peer, s]) => ({ peer, p: s.p }));
  },
  // for a guest: the latest state of the host, or null
  other() {
    if (!this.room || this.role !== 'guest') return null;
    const l = this.room.peers().filter((p) => !p.sameTab && p.presence.role === 'host');
    const p =
      (this.peer && l.find((q) => q.peer === this.peer)) ||
      l.find((q) => !this.fullFor(q.presence)); /* after a reload the host can have another name */
    if (p) {
      this.peer = p.peer;
      this.gone = 0;
      this.told = false;
      return p.presence;
    }
    if (this.peer) {
      this.gone ||= performance.now();
      const t = performance.now() - this.gone;
      if (t > 5000 && !this.told) {
        this.told = true;
        this.onAway?.();
      }
      if (t > 60000) this.lost();
    }
    return null;
  },
  /* why there is no partner yet, in plain words */
  trouble() {
    if (!this.room || performance.now() - this.t0 < 7000) return '';
    const s = this.room.state?.();
    if (s === 'blocked')
      return this.role === 'host'
        ? 'Your friend found the game, but one of your networks blocks the link. Both use the same Wi-Fi, or one of you tries another network, for example a phone hotspot.'
        : 'Game found, but one of your networks blocks the link. Both use the same Wi-Fi, or one of you tries another network, for example a phone hotspot.';
    if (this.role === 'host') return '';
    return s === 'missing' || !this.api?.direct
      ? `No game with this code yet. Your friend must have ${this.api?.direct ? 'this same website, not the claude.ai page,' : 'this same claude.ai page (not the GitHub page)'} open and keep it open. Still looking.`
      : 'Still looking. This can take a few seconds.';
  },
  fullFor(o) {
    return Array.isArray(o.to) && o.to.filter(Boolean).length >= 3 && !o.to.includes(this.mine());
  },
  full() {
    return (
      this.role === 'guest' &&
      !this.peer &&
      this.room?.peers().some((p) => p.presence.role === 'host' && this.fullFor(p.presence))
    );
  },
  lost() {
    const f = this.onGone;
    this.close();
    f?.();
  },
  close() {
    this.beat?.();
    this.beat = null;
    this.off?.();
    this.room?.leave?.().catch?.(() => {});
    this.room = this.peer = this.role = this.off = this.onGone = this.onAway = null;
    this.gone = 0;
  },
};
