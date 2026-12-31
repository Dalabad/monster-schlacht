import { GROW, HARD, bossHp, grown } from '../config/difficulty.js';
import { ENEMIES } from '../config/enemies.js';
import { NEST } from '../config/nests.js';
import { R } from '../core/math.js';
import { G } from '../core/state.js';
import { up } from './player.js';
import { MAXF } from '../render/foeMesh.js';
import { map } from '../world/activeMap.js';

/* ---------- foes ---------- */
let fid = 0;

export const near = (x, z, r, skip) => {
  let b = null,
    q = r;
  for (const f of G.foes) {
    if (f.dead || skip?.includes(f)) continue;
    const d = Math.hypot(f.x - x, f.z - z) - f.d.r;
    if (d < q) {
      q = d;
      b = f;
    }
  }
  return b;
};

/* no monster appears next to a hero: a spot that is too near moves away from everybody. Only the two halves of a split monster stay where it died. */
export const AWAY = 12,
  CALM = 0.8,
  awayBy = (x, z) => Math.min(99, ...G.players.filter(up).map((p) => Math.hypot(p.x - x, p.z - z)));

function clearSpot(x, z) {
  if (awayBy(x, z) >= AWAY) return [x, z];
  const p = G.players
      .filter(up)
      .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0],
    a = Math.atan2(x - p.x, z - p.z);
  let best = [x, z],
    far = awayBy(x, z);
  for (let i = 0; i < 24; i++) {
    const t = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.27,
      d = AWAY + 0.5 + R() * 3,
      u = p.x + Math.sin(t) * d,
      v = p.z + Math.cos(t) * d,
      e = map.ground(u, v) === null ? -1 : awayBy(u, v);
    if (e >= AWAY) return [u, v];
    if (e > far) {
      far = e;
      best = [u, v];
    }
  }
  return best;
}

/* what a second hero multiplies by k, every further one raises by the same step again */
const foeHealth = (n) => (n < 2 ? 1 : GROW.two + GROW.more * (n - 2));
export const perHero = (k) => 1 + (k - 1) * (G.players.length - 1);

export function addFoe(k, x, z, o = {}) {
  if (G.foes.length >= MAXF) return null;
  if (!o.k && !ENEMIES[k].core) [x, z] = clearSpot(x, z);
  const g = map.ground(x, z);
  if (g === null) return null;
  const d = ENEMIES[k],
    min = G.t / 60,
    h = d.boss
      ? bossHp(G.stage, G.hard, G.players.length)
      : d.hp *
        (G.hard ? HARD.hp : 1) *
        (Math.max(
          d.core ? 1 + min * (G.players.length > 1 ? NEST.coGrow : NEST.grow) : 0,
          grown(min, GROW.hp, GROW.hp2, G.hard),
        ) +
          (G.players.length > 1 ? min * GROW.coHp * (1 + min * 0.12) : 0)) *
        (d.core ? perHero(NEST.two) : foeHealth(G.players.length)) *
        (o.k || 1),
    f = {
      id: (fid = (fid + 1) % 8000),
      k,
      d,
      x,
      z,
      y: g - 1,
      hp: h,
      max: h,
      sc: d.sc * (o.k || 1),
      kid: !!o.k,
      nest: o.nest,
      poor: !!o.poor,
      mad: 0,
      t: R() * 6,
      hit: 0,
      slow: 0,
      dash: 2 + R() * 2,
      born: 0,
      wait: CALM,
      dir: 0,
    };
  G.foes.push(f);
  return f;
}

export const CORE = ENEMIES.findIndex((d) => d.core);
