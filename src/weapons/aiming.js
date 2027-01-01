import * as THREE from 'three';
import { PI } from '../core/math.js';
import { G } from '../core/state.js';
import { near } from '../entities/foes.js';
import { hurt, setArm } from '../systems/damage.js';
import { map } from '../world/activeMap.js';

/* ---------- weapons ---------- */
const v2 = new THREE.Vector3(),
  upv = new THREE.Vector3(0, 1, 0);

export function span(m, a, b, w) {
  v2.copy(b).sub(a);
  const l = v2.length() || 0.01;
  m.position.copy(a).addScaledVector(v2, 0.5);
  m.quaternion.setFromUnitVectors(upv, v2.divideScalar(l));
  m.scale.set(w, l, w);
}

/* Weapons that do more than fly straight. Each gets the hero, the weapon, damage, area and extra projectiles, and says whether it was used. A shot with `step` moves itself. */
const SIDES = [0, PI, PI / 2, -PI / 2, PI / 4];
export const ahead = (p, f) => (p.look = Math.atan2(f.x - p.x, f.z - p.z));

/* hit every monster around q once; the list in s.hit remembers them. true: the shot has used up its hits */
export function graze(s, q, r) {
  for (const f of G.foes)
    if (
      !f.dead &&
      !f.under &&
      !s.hit.includes(f) &&
      Math.abs(f.y + 0.5 * f.sc - q.y) < 1.3 * f.sc + 0.7 &&
      Math.hypot(f.x - q.x, f.z - q.z) < f.d.r + r
    ) {
      s.hit.push(f);
      setArm(s.id, s.duo);
      hurt(f, s.d, s.p);
      setArm(null);
      s.duo = null; // used up: the shot chooses again
      if (--s.n <= 0) return true;
    }
  return false;
}

/* move over the ground at the height of the chest. false: a wall or the edge of the map */
export function skim(q, vx, vz, dt) {
  const x = q.x + vx * dt,
    z = q.z + vz * dt,
    g = map.ground(x, z);
  if (g === null || g > q.y + 0.7) return false;
  q.x = x;
  q.z = z;
  q.y += (g + 0.95 - q.y) * Math.min(1, dt * 9);
  return true;
}

/* one target for each of n projectiles: all different, the nearest first. Only when there are fewer enemies do several share one, side by side (off). */
export function volley(p, r, n) {
  const L = G.foes
      .filter((f) => !f.dead && !f.under)
      .map((f) => [Math.hypot(f.x - p.x, f.z - p.z) - f.d.r, f])
      .filter((q) => q[0] < r)
      .sort((a, b) => a[0] - b[0])
      .slice(0, n),
    m = L.length;
  return !m
    ? []
    : Array.from({ length: n }, (_, i) => {
        const k = Math.floor(i / m);
        return { f: L[i % m][1], off: (k % 2 ? 1 : -1) * Math.ceil(k / 2) };
      });
}

/* the direction of strike i: the nearest enemy that the strikes before it did not hit, otherwise another side */
export const sideOf = (p, i, a0, r, done) => {
  const f = i && near(p.x, p.z, r, done);
  return !i ? a0 : f ? Math.atan2(f.x - p.x, f.z - p.z) : a0 + SIDES[i % SIDES.length];
};
