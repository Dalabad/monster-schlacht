import { BOND } from '../config/team.js';
import { clamp } from '../core/math.js';

/* each hero and the nearest one in reach; no pair twice */
export function pairsOf(players, near) {
  const pairs = [];
  for (const a of players) {
    const b = near(a, BOND.near).sort(
      (p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z),
    )[0];
    if (b && !pairs.some(([p, q]) => (p === a && q === b) || (p === b && q === a))) pairs.push([a, b]);
  }
  return pairs;
}

/* the monsters that touch the line between two heroes, and where: 0 at a, 1 at b */
export function touching(a, b, foes) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    l2 = dx * dx + dz * dz || 1;
  return foes
    .map((f) => [f, clamp(((f.x - a.x) * dx + (f.z - a.z) * dz) / l2, 0, 1)])
    .filter(([f, u]) => !f.dead && Math.hypot(f.x - a.x - dx * u, f.z - a.z - dz * u) < f.d.r + BOND.reach);
}
