import { touch } from '../core/dom.js';
import { bits } from '../core/format.js';
import { gfx, runLogs } from '../core/settings.js';
import { G, me, now } from '../core/state.js';
import { maxHp, up } from '../entities/player.js';
import { Net } from '../net/Net.js';
import { Own } from '../net/Own.js';
import { level, ratio } from '../render/quality.js';
import { ren } from '../render/scene.js';
import { vh, vw } from '../render/viewport.js';

/* One log per game and player, only on an own server that collects them (LOG_KEY there) and only if the player allows it. It holds numbers about the game and the speed of the device, no names. */
let logT = 0,
  logF = [];

const logOn = () => !!window.RUN_LOGS && runLogs;
export const logged = (k, ...v) => {
    if (G?.log && G.log.ev.length < 700) G.log.ev.push([Math.round(G.t), k, ...v]);
  },
  logPace = (f) => {
    if (G?.log && !G.hold && !G.over) logF.push(f);
  };

/* single slow frames, which the average hides: how many took longer than 50 ms, and the longest */
let slowF = 0,
  longF = 0;

export const logFrame = (s) => {
  if (!G?.log || G.hold || G.over) return;
  if (s > 0.05) slowF++;
  if (s > longF) longF = s;
};

/* a hero goes down: what hit last ([seconds before, what, damage]), how many monsters were close, how far the nearest partner was */
export function logDown(p) {
  p.wasDown = true;
  p.downAt = G.t;
  logged(
    'down',
    p.i,
    G.foes.filter((f) => !f.dead && Math.hypot(f.x - p.x, f.z - p.z) < 8).length,
    mateFar(p),
    (p.hits || []).map(([t, by, d]) => [+(G.t - t).toFixed(1), by, Math.round(d)]),
  );
}

const mateFar = (p) => {
  const l = G.players.filter((q) => q !== p && up(q)).map((q) => Math.hypot(q.x - p.x, q.z - p.z));
  return l.length ? Math.round(Math.min(...l)) : -1;
};

/* seconds without news: a guest hears only the host, the host hears every guest */
const silentFor = () =>
  G.mode === 'guest'
    ? now - (G.heard ?? now)
    : Math.max(0, ...G.players.filter((p) => p.kind === 'net').map((p) => now - (p.heard ?? now)));

export function logStep(dt) {
  if (!logOn()) return;
  const L = (G.log ||= { ev: [], line: [], fps: [], at: Date.now() });
  for (const p of G.players) {
    if (!!p.down !== !!p.wasDown) {
      p.wasDown = !!p.down;
      logged(p.down ? 'down' : 'up', p.i);
    }
  }
  if (G.boss && !L.boss) {
    L.boss = 1;
    logged('boss');
  }
  if (G.lvl !== L.lvl) L.lvl = G.lvl;
  L.gap = Math.max(L.gap || 0, silentFor());
  logT -= dt;
  if (logT > 0) return;
  logT = 15;
  logRow(L);
}

/* one line of the series, every 15 seconds and once at the end */
function logRow(L) {
  const f = logF.splice(0).sort((a, b) => a - b),
    q = (v) => (v ? Math.round(1 / v) : 0),
    line = Net.health();
  if (L.line.length < 160)
    L.line.push([
      Math.round(G.t),
      G.lvl,
      G.kills,
      G.foes.length,
      ...[0, 1].map((i) => (G.players[i] ? Math.round((G.players[i].hp / maxHp(G.players[i])) * 100) : -1)),
      Math.round(me.earn),
      bits(G.cleared),
      q(f[f.length >> 1]),
      q(f[f.length - 1]),
      level,
      ...[0, 1].flatMap((i) => [Math.round(G.players[i]?.dealt || 0), Math.round(G.players[i]?.taken || 0)]),
      G.boss ? +(G.boss.hp / G.boss.max).toFixed(2) : -1,
      ...G.players
        .slice(2)
        .flatMap((p) => [
          Math.round((p.hp / maxHp(p)) * 100),
          Math.round(p.dealt || 0),
          Math.round(p.taken || 0),
        ]),
      G.foes.filter((f) => !f.dead && Math.hypot(f.x - me.x, f.z - me.z) < 8).length,
      mateFar(me),
      slowF,
      Math.round(longF * 1000),
      +(L.gap || 0).toFixed(1),
      +(line.gap / 1000).toFixed(1),
      Math.round(line.delay),
      line.again,
    ]);
  slowF = longF = L.gap = 0;
}

export function sendLog(end) {
  const L = G?.log;
  if (!L || L.sent || !logOn() || G.t < 15) return;
  L.sent = 1;
  for (const p of G.players)
    if (p.down && !p.wasDown) {
      p.wasDown = true;
      logged('down', p.i);
    }
  if (L.line[L.line.length - 1]?.[0] !== Math.round(G.t)) logRow(L);
  let gpu = '';
  try {
    const c = ren.getContext(),
      x = c.getExtension('WEBGL_debug_renderer_info');
    gpu = x ? String(c.getParameter(x.UNMASKED_RENDERER_WEBGL)).slice(0, 90) : '';
  } catch (e) {}
  const o = {
    v: 2,
    game: G.run,
    version: (document.body.textContent.match(/Version (\w+)/) || [])[1] || '',
    mode: G.mode,
    hard: !!G.hard,
    easy: !!G.easy,
    me: me.i,
    end,
    t: Math.round(G.t),
    lvl: G.lvl,
    kills: G.kills,
    players: G.players.map((p) => ({
      hero: p.id,
      kind: p.kind,
      slots: p.slots,
      w: p.w,
      u: p.u,
      s: p.s,
      kills: p.kills,
      pts: p.pts,
      dealt: Math.round(p.dealt || 0),
      taken: Math.round(p.taken || 0),
      crystals: p.took,
      by: Object.fromEntries(Object.entries(p.by || {}).map(([k, v]) => [k, v.map(Math.round)])),
      slain: p.slain || {},
      ban: p.ban,
      drops: p.drops || 0,
      spent: Math.round(p.spent || 0),
      earn: Math.round(p.earn),
      hurtBy: Object.fromEntries(Object.entries(p.hurtBy || {}).map(([k, v]) => [k, v.map(Math.round)])),
      healBy: Object.fromEntries(Object.entries(p.healBy || {}).map(([k, v]) => [k, Math.round(v)])),
    })),
    stage: G.stage,
    columns:
      't,level,kills,foes,hpA%,hpB%,coins,nests,fps,fpsWorst,graphics,dealtA,takenA,dealtB,takenB,boss' +
      G.players
        .slice(2)
        .map((_, i) => ['C', 'D'][i])
        .map((k) => `,hp${k}%,dealt${k},taken${k}`)
        .join('') +
      ',foesNear,partnerFar,slowFrames,longestMs,partnerGap,lineGap,lineDelayMs,reconnects',
    line: L.line,
    events: L.ev,
    device: {
      gpu,
      cores: navigator.hardwareConcurrency || 0,
      touch: !!touch,
      w: vw,
      h: vh,
      dpr: +(devicePixelRatio || 1).toFixed(2),
      ratio: +ratio.toFixed(2),
      graphics: gfx,
      level,
    },
  };
  /* the server takes 64 KB: first the offers go, then the end of the event list */ if (
    JSON.stringify(o).length > 58000
  )
    o.events = o.events.filter((e) => e[1] !== 'offer');
  if (JSON.stringify(o).length > 58000) o.events = o.events.slice(0, 150);
  Own.log(o);
}

/* event listeners and first texts, called once by main.js */
export function initGameLog() {
  addEventListener('pagehide', () => {
    if (G && !G.over) sendLog('closed');
  });
}
