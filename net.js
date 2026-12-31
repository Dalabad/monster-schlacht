// Link for two to four players: every guest talks to the host, who passes on what the others need. On claude.ai it uses the page's live room (all players signed in).
// On any other website it links the browsers of the guests directly to the host's over WebRTC (no login), using PeerJS's public matchmaking server.
// On an own server (see server/) the messages go through that server, which works in every network.
// The host runs the battle and shares it 15 times a second.
// Everything received is treated as untrusted: numbers are clamped, ids are looked up.
/* A browser stops the game loop of a hidden tab and slows down its timers, but not those of a worker. So a worker tells when to repeat the last message, and a partner who looks at another window stays connected. */
function steadyTimer(f, ms) {
  let w = null, t = 0; try { const u = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' })); w = new Worker(u); w.onmessage = f; w.onerror = () => { t ||= setInterval(f, ms); }; URL.revokeObjectURL(u); } catch (e) { t = setInterval(f, ms); }
  return () => { w?.terminate(); clearInterval(t); };
}
/* Who has been silent for 20 seconds is gone. After a break of this device itself (hidden tab, sleep) nobody was listening, so the time starts again. */
const SILENT = 20000; function silence(others) { let seen = Date.now(); return drop => { const t = Date.now(); if (t - seen > 3000) for (const q of others.values()) q.at = t; seen = t; for (const [k, q] of others) if (t - q.at > SILENT) drop(k, q); }; }
const Net = {
  api: null, room: null, role: null, peer: null, last: 0, ready: null, seats: new Map(),
  init() { return this.ready ||= (async () => { try { this.api = window.claude?.use ? await window.claude.use('room') || null : window.OWN_SERVER ? serverLink() : await directLink(); } catch (e) {} return this.api; })(); },
  /* keep: who this device was in the room before the page was reloaded, so the others still know it. onAway: the host has been silent for five seconds but may come back */
  async open(code, role, onGone, onAway, keep) {
    await this.init(); if (!this.api) throw Error('offline');
    this.room = await this.api.join('ms-' + code.toLowerCase(), ...(this.api.direct ? [role, keep] : [])); this.role = role; this.onAway = onAway; this.gone = 0; this.told = false; this.peer = null; this.seats = new Map(); this.last = 0; this.onGone = onGone;
    this.off = this.room.onPeers(() => {}, () => this.lost()); this.t0 = performance.now(); this.beat?.(); this.beat = steadyTimer(() => { if (performance.now() - this.last > 2500) this.send({}); }, 3000);
  },
  send(o) { this.last = performance.now(); this.room?.presence({ role: this.role, ...o }).catch(() => {}); },
  mine() { return this.room?.peers().find(p => p.sameTab)?.peer; },
  // for the host: the latest state of each guest, in the order in which they came, at most three. One who is silent for five seconds loses the place.
  guests() {
    if (!this.room || this.role !== 'host') return []; const t = performance.now(); for (const q of this.room.peers()) { if (q.sameTab || q.presence.role !== 'guest') continue; if (!this.seats.has(q.peer) && this.seats.size >= 3) continue; this.seats.set(q.peer, { at: t, p: q.presence }); }
    for (const [k, s] of this.seats) if (t - s.at > 5000) this.seats.delete(k); return [...this.seats].map(([peer, s]) => ({ peer, p: s.p }));
  },
  // for a guest: the latest state of the host, or null
  other() {
    if (!this.room || this.role !== 'guest') return null; const l = this.room.peers().filter(p => !p.sameTab && p.presence.role === 'host');
    const p = (this.peer && l.find(q => q.peer === this.peer)) || l.find(q => !this.fullFor(q.presence)); /* after a reload the host can have another name */
    if (p) { this.peer = p.peer; this.gone = 0; this.told = false; return p.presence; }
    if (this.peer) { this.gone ||= performance.now(); const t = performance.now() - this.gone; if (t > 5000 && !this.told) { this.told = true; this.onAway?.(); } if (t > 60000) this.lost(); } return null;
  },
  /* why there is no partner yet, in plain words */
  trouble() {
    if (!this.room || performance.now() - this.t0 < 7000) return ''; const s = this.room.state?.();
    if (s === 'blocked') return this.role === 'host' ? 'Your friend found the game, but one of your networks blocks the link. Both use the same Wi-Fi, or one of you tries another network, for example a phone hotspot.' : 'Game found, but one of your networks blocks the link. Both use the same Wi-Fi, or one of you tries another network, for example a phone hotspot.';
    if (this.role === 'host') return '';
    return s === 'missing' || !this.api?.direct ? `No game with this code yet. Your friend must have ${this.api?.direct ? 'this same website, not the claude.ai page,' : 'this same claude.ai page (not the GitHub page)'} open and keep it open. Still looking.` : 'Still looking. This can take a few seconds.';
  },
  fullFor(o) { return Array.isArray(o.to) && o.to.filter(Boolean).length >= 3 && !o.to.includes(this.mine()); },
  full() { return this.role === 'guest' && !this.peer && this.room?.peers().some(p => p.presence.role === 'host' && this.fullFor(p.presence)); },
  lost() { const f = this.onGone; this.close(); f?.(); },
  close() { this.beat?.(); this.beat = null; this.off?.(); this.room?.leave?.().catch?.(() => {}); this.room = this.peer = this.role = this.off = this.onGone = this.onAway = null; this.gone = 0; }
};
// numbers packed as printable text, two characters for 0..8280
const ABC = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter(c => c !== '\\').join(''), B = ABC.length;
const pack = v => { v = Math.max(0, Math.min(B * B - 1, Math.round(v))); return ABC[Math.floor(v / B)] + ABC[v % B]; };
const unpack = (s, i) => { const a = ABC.indexOf(s[i]), b = ABC.indexOf(s[i + 1]); return a < 0 || b < 0 ? 0 : a * B + b; };
const packPos = v => pack((v + 200) * 20), unpackPos = (s, i) => unpack(s, i) / 20 - 200;
const num = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
function cleanBuild(b) { const o = { w: {}, s: {}, u: {} }; for (const k in WEAPONS) { if (num(b?.w?.[k], 0, 1)) o.w[k] = 1; for (const s in UP_CAP) { const n = Math.floor(num(b?.u?.[k]?.[s], 0, UP_CAP[s])); if (n && upFits(k, s)) (o.u[k] ||= {})[s] = n; } } for (const k in STATS) { const n = num(b?.s?.[k], 0, CAP[k] || 999); if (n) o.s[k] = Math.floor(n); } return o; }
/* a shared card with its replacements: alt[i] is what hero i sees in that place, because they switched the card itself off. solo: nobody shares, alt holds a card for each hero */
function cleanShared(c) { const o = cleanCard(c), a = o && Array.isArray(c.alt) ? c.alt.slice(0, 4).map(cleanCard) : []; if (a.some(Boolean)) { o.alt = a; if (c.solo) o.solo = 1; } return o; }
function cleanUp(k, r, l) { const two = Array.isArray(l) && l.length > 1, o = []; if (Array.isArray(l)) for (const q of l.slice(0, r > 1 ? 2 : 1)) { const s = q?.[0], m = typeof s === 'string' && Object.hasOwn(UP_CAP, s) && upFits(k, s) ? upMax(s, r, two) : 0; if (m && !o.some(e => e[0] === s)) o.push([s, Math.round(num(q[1], 1, m, 1))]); } return o; }
function cleanCard(c) { if (!c || typeof c !== 'object') return null; const t = c.t === 'w' && Object.hasOwn(WEAPONS, c.k) ? 'w' : c.t === 'u' && Object.hasOwn(WEAPONS, c.k) ? 'u' : c.t === 's' && Object.hasOwn(STATS, c.k) ? 's' : 0; const r = Math.floor(num(c.r, 0, 3)); if (t === 'w' || t === 'u') { const up = cleanUp(c.k, r, c.up); return up.length ? { t, k: c.k, r, n: 1, up } : t === 'w' ? { t, k: c.k, r: 0, n: 1 } : null; } const g = t && STAT_GAIN[c.k][r]; return g ? { t, k: c.k, r, n: Math.round(num(c.n, 1, g[1], g[0])) /* can be below g[0]: XP gain is halved in co-op, and a card shrinks near the maximum */ } : null; }

/* link through the own server, with the same calls as the claude.ai room */
function serverLink() {
  const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
  return { direct: true, join: (name, role, keep) => new Promise((ok, no) => {
    const id = keep?.id || hex(8), key = keep?.key || hex(16), others = new Map(), prune = silence(others), mine = {}, at = new URL('room', location.href); at.protocol = at.protocol === 'https:' ? 'wss:' : 'ws:'; at.hash = ''; at.search = new URLSearchParams({ code: name, role, id, key });
    let ws, open = false, left = false; const post = () => { if (ws?.readyState === 1 && ws.bufferedAmount < 20000) ws.send(JSON.stringify(mine)); };
    const room = { self: { id, key }, state: () => others.size ? 'linked' : 'missing', presence: async o => { for (const k in o) if (o[k] === null) delete mine[k]; else mine[k] = o[k]; post(); },
      peers: () => { prune(k => others.delete(k)); return [{ peer: id, sameTab: true, presence: mine }, ...[...others].map(([k, q]) => ({ peer: k, sameTab: false, presence: q.presence }))]; },
      onPeers: () => () => {}, leave: async () => { left = true; ws?.close(); } };
    const link = () => { if (left) return; ws = new WebSocket(at); ws.onopen = () => { if (Object.keys(mine).length) post(); if (!open) setTimeout(() => { if (!open && ws.readyState === 1) { open = true; ok(room); } }, 150); };
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m?.t === 'p' && typeof m.from === 'string' && m.p && typeof m.p === 'object' && !Array.isArray(m.p)) others.set(m.from, { presence: m.p, at: Date.now() }); else if (m?.t === 'gone') others.delete(m.from); };
      ws.onclose = e => { if (left) return; if (!open) { left = true; no(Error(e.reason || 'offline')); return; } if (e.code < 4000) setTimeout(link, 1200); /* a short break is repaired by itself */ }; };
    link();
  }) };
}

/* Servers that help two browsers find each other. RELAY is for networks that block direct links (many mobile and guest networks):
   the free relays that PeerJS comes with no longer exist, so put the entry of an own TURN service here, for example
   { urls: ['turn:…:80', 'turn:…:443?transport=tcp'], username: '…', credential: '…' } */
const RELAY = [];
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...RELAY] };
/* direct browser-to-browser link with the same calls as the claude.ai room */
async function directLink() {
  if (!window.RTCPeerConnection) return null;
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  return { direct: true, join: (name, role) => new Promise((ok, no) => {
    const hostId = 'monster-schlacht-' + name, peer = role === 'host' ? new Peer(hostId, { config: ICE }) : new Peer({ config: ICE }), others = new Map(), prune = silence(others); let mine = {}, open = false, left = false, retry = 0, attempt = null, state = 'search';
    /* search: nothing found yet, missing: no game has this code, blocked: both sides found each other but the networks let no link through */
    const judge = c => setTimeout(() => { if (!left && !c.open && !others.size && c.peerConnection?.remoteDescription) state = 'blocked'; }, 11000);
    const add = c => { c.on('open', () => { others.set(c.peer, { c, presence: {}, at: Date.now() }); c.send(mine); }); c.on('data', d => { const o = others.get(c.peer); if (o && d && typeof d === 'object' && !Array.isArray(d)) { o.presence = d; o.at = Date.now(); } }); const gone = () => { if (others.get(c.peer)?.c === c) others.delete(c.peer); }; c.on('close', gone); c.on('error', gone); };
    const call = () => { if (left || others.size || peer.destroyed || peer.disconnected) return; if (attempt) { if (Date.now() - attempt.at < 14000) return; attempt.c.close(); } const c = peer.connect(hostId, { serialization: 'json', reliable: true }); if (!c) return; attempt = { c, at: Date.now() }; add(c); judge(c); };
    const room = { state: () => others.size ? 'linked' : state, presence: async o => { for (const k in o) if (o[k] === null) delete mine[k]; else mine[k] = o[k]; for (const q of others.values()) if (q.c.open && (q.c.dataChannel?.bufferedAmount || 0) < 20000) q.c.send(mine); },
      peers: () => { prune((k, q) => { q.c.close(); others.delete(k); }); return [{ peer: peer.id, sameTab: true, presence: mine }, ...[...others].map(([k, q]) => ({ peer: k, sameTab: false, presence: q.presence }))]; },
      onPeers: () => () => {}, leave: async () => { left = true; clearInterval(retry); peer.destroy(); } };
    const wait = setTimeout(() => { if (!open) { peer.destroy(); no(Error('timeout')); } }, 12000);
    peer.on('open', () => { if (open) return; open = true; clearTimeout(wait); if (role !== 'host') { call(); retry = setInterval(call, 2500); } ok(room); });
    peer.on('connection', c => { if (role === 'host' && others.size < 4) { add(c); judge(c); } else c.close(); });
    peer.on('disconnected', () => { if (!left && !peer.destroyed) setTimeout(() => { if (!left && !peer.destroyed) peer.reconnect(); }, 2000); });
    peer.on('error', e => { if (e.type === 'peer-unavailable') { state = 'missing'; attempt = null; } if (!open) { clearTimeout(wait); peer.destroy(); no(e); } });
  }) };
}
