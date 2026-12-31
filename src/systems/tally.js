import { ENEMIES, FIR, GRIM } from '../config/enemies.js';
import { HERO_STATS } from '../config/heroes.js';
import { WEAPONS } from '../config/weapons.js';
import { G, me } from '../core/state.js';
import { num } from '../net/validate.js';

export let tot = {};

/* ---------- statistics ---------- */
/* p.by: what each weapon of a hero did [kills, damage]; p.slain: how many of each monster. The host counts and sends it once with the end of the run. tot: all runs of this player so far. */
export let src = '';

export const TALLY = {
  duo: ['Duo weapons', '#ffb050'],
  beam: ['Light beam', '#7dffe0'],
  team: ['Team attack', '#ffd24a'],
  other: ['Explosions', '#ff8a5a'],
};

export const tally = (p, id, k, d) => {
  const q = ((p.by ||= {})[id] ||= [0, 0]);
  q[0] += k;
  q[1] += d;
};

const cleanCount = (o, ok, max = 1e9) => {
    const l = {};
    if (o && typeof o === 'object')
      for (const k in o)
        if (ok(k) && Object.keys(l).length < 60) {
          const v = Math.round(num(o[k], 0, max));
          if (v) l[k] = v;
        }
    return l;
  },
  isFoe = (k) => ENEMIES.some((e) => e.id === k),
  isArm = (k) => Object.hasOwn(WEAPONS, k) || Object.hasOwn(TALLY, k);

export function cleanTot(o) {
  const n = (k) => Math.round(num(o?.[k], 0, 1e12));
  return {
    n: n('n'),
    won: n('won'),
    t: n('t'),
    k: n('k'),
    d: n('d'),
    h: cleanCount(o?.h, (k) => Object.hasOwn(HERO_STATS, k)),
    w: cleanCount(o?.w, isArm),
    f: cleanCount(o?.f, isFoe),
  };
}

/* what hurt a hero, as damage per monster. The host keeps every kind of hit, all those of a boss count as the boss. */
export const painOf = (p) => {
  if (p.pain) return p.pain;
  const l = {};
  for (const [k, [, d]] of Object.entries(p.hurtBy || {})) {
    const id = isFoe(k) ? k : k.startsWith('boss') ? ENEMIES[G.stage % 2 ? GRIM : FIR].id : '';
    if (id) l[id] = Math.round((l[id] || 0) + d);
  }
  return l;
};

/* all monsters this hero met, the most dangerous one first */
export function foesOf(p) {
  const pain = painOf(p),
    slain = p.slain || {};
  return [...new Set([...Object.keys(pain), ...Object.keys(slain)])]
    .map((id) => ({ id, lost: pain[id] || 0, slain: slain[id] || 0 }))
    .sort((a, b) => b.lost - a.lost || b.slain - a.slain);
}

export function readTally(l) {
  if (Array.isArray(l))
    G.players.forEach((p, i) => {
      const q = l[i];
      if (!Array.isArray(q)) return;
      p.by = {};
      for (const k in q[0])
        if (isArm(k) && Array.isArray(q[0][k])) p.by[k] = [num(q[0][k][0], 0, 1e7), num(q[0][k][1], 0, 1e12)];
      p.slain = cleanCount(q[1], isFoe);
      p.dealt = num(q[2], 0, 1e12);
      p.taken = num(q[3], 0, 1e12);
      p.pain = cleanCount(q[4], isFoe);
    });
}

export function addTotals(won) {
  if (G.t < 15) return;
  const up1 = (o, k, v) => {
    o[k] = Math.round((o[k] || 0) + v);
  };
  tot = cleanTot(tot);
  tot.n++;
  if (won) tot.won++;
  tot.t += Math.round(G.t);
  tot.k += me.kills;
  tot.d += Math.round(me.dealt || 0);
  up1(tot.h, me.id, 1);
  for (const k in me.by) if (me.by[k][0]) up1(tot.w, k, me.by[k][0]);
  for (const k in me.slain) up1(tot.f, k, me.slain[k]);
}

export function setTot(value) {
  return (tot = value);
}

export function setSrc(value) {
  return (src = value);
}
