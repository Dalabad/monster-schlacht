import { HERO_BASE, HERO_STATS } from '../config/heroes.js';
import { SLOTS } from '../config/progress.js';
import { COL } from '../core/constants.js';
import { bans, slots, slotsOff } from '../core/settings.js';
import { G } from '../core/state.js';
import { dropHero, makeHero } from './heroModel.js';
import { free, mesh } from '../render/pool.js';
import { world } from '../render/scene.js';
import { map } from '../world/activeMap.js';

/* ---------- players ---------- */
/* XP boosts belong to the team: every crystal gets the boosts of both heroes, whoever collects it. For that, each boost is half as big with two players. */
export const half = (k, n) => (k === 'xp' && G?.players.length > 1 ? Math.ceil(n / 2) : n),
  xpBoost = () => 0.01 * G.players.reduce((n, p) => n + st(p, 'xp'), 0);

export const base = (p, k) => half(k, HERO_BASE[p.id]?.[k] || 0),
  st = (p, k) => (p.s[k] || 0) + base(p, k),
  lower = (p, v) => Math.round(v * (1 - st(p, 'off') / 100)),
  maxHp = (p) => HERO_STATS[p.id].hp + st(p, 'hp'),
  up = (p) => p && !p.down;

/* slotsOff: one bit for each bought weapon slot that is switched off. It stays owned, but the game offers no weapon for it. */
export const slotOn = (i) => i < SLOTS || (i < slots && !(slotsOff & (1 << i))),
  openSlots = () => {
    let n = 0;
    for (let i = 0; i < slots; i++) n += slotOn(i);
    return n;
  };

export function player(id, i, kind, x, z) {
  const r = makeHero(id, 1),
    ring = mesh('ring', COL[i]);
  r.root.scale.setScalar(1.1);
  world.add(r.root);
  ring.scale.setScalar(0.85);
  const p = {
    id,
    i,
    kind,
    r,
    ring,
    x,
    z,
    y: map.ground(x, z) || 0,
    dir: 0,
    vy: 0,
    air: 0,
    w: { [HERO_STATS[id].w]: 1 },
    s: {},
    u: {},
    slots: kind === 'net' ? SLOTS : kind === 'bot' ? slots : openSlots(),
    ban: kind === 'net' || kind === 'bot' ? [] : [...bans],
    cd: {},
    orb: [],
    cloud: null,
    inv: 0,
    down: false,
    rev: 0,
    took: [0, 0, 0, 0],
    picks: 0,
    look: 0,
    px: 0,
    pz: 0,
    fury: 0,
    swift: 0,
    kills: 0,
    pts: 0,
    earn: 0,
    spent: 0,
    buys: 0,
    chests: 0,
    why: [],
  };
  p.hp = maxHp(p);
  return p;
}

export function dropPlayer(p) {
  if (p.red) for (const [m, c] of p.red) m.color.copy(c);
  if (p.bea) {
    world.remove(p.bea);
    for (const m of p.bea.children) m.material.dispose();
    p.bea = null;
  }
  p.line?.forEach((o) => o.l.forEach(free));
  p.line = null;
  dropHero(p.r);
  free(p.ring);
  p.orb.forEach(free);
  free(p.cloud);
  p.orb = [];
  p.cloud = null;
}
