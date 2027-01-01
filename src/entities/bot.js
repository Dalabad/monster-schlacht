import { WAVE } from '../systems/strikes.js';
import { G, me } from '../core/state.js';
import { near } from './foes.js';
import { walk } from './movement.js';
import { map } from '../world/activeMap.js';

/* ---------- computer partner ---------- */
export function bot(p, dt) {
  if (p.down) return;
  const m =
    (!me.down && G.players.find((q) => q !== p && q.down && Math.hypot(q.x - p.x, q.z - p.z) < 25)) || me;
  let gx,
    gz,
    tight = false;
  if (m.down) {
    gx = m.x + 1;
    gz = m.z;
    tight = true;
  } else {
    const c = map.peaks.findIndex((k, i) => !(G.open & (1 << i)) && Math.hypot(k.t.x - m.x, k.t.z - m.z) < 6);
    if (c >= 0) {
      const t = map.peaks[c].t,
        s = m.x < t.x ? 1 : -1;
      gx = t.x + 3.4 * s;
      gz = t.z;
      tight = true;
    } else {
      const f = near(m.x, m.z, 14),
        a = f ? Math.atan2(f.x - m.x, f.z - m.z) + 1.9 : m.dir + 2.4;
      p.ga =
        p.ga === undefined
          ? a
          : p.ga + Math.atan2(Math.sin(a - p.ga), Math.cos(a - p.ga)) * Math.min(1, dt * 0.9);
      const b = p.ga + (p.i - 1) * 2.1;
      /* several of them spread around me */ gx = m.x + Math.sin(b) * 5;
      gz = m.z + Math.cos(b) * 5;
    }
  }
  /* out of red circles and clouds first, unless a friend needs help */
  const bad =
    !m.down &&
    [...G.strikes.filter((s) => s.kind !== WAVE), ...(G.pools || [])].find(
      (q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r + 0.4,
    );
  if (bad) {
    const a = Math.atan2(p.x - bad.x, p.z - bad.z);
    gx = p.x + Math.sin(a) * 4;
    gz = p.z + Math.cos(a) * 4;
  }
  const dx = gx - p.x,
    dz = gz - p.z,
    l = Math.hypot(dx, dz);
  p.go = l > (p.go ? (tight ? 0.5 : 0.8) : tight ? 0.7 : 2);
  walk(p, p.go ? dx / l : 0, p.go ? dz / l : 0, dt, p.stuck);
  if (Math.hypot(m.x - p.x, m.z - p.z) > 34 || (m.y - p.y > 7 && l > 8)) {
    const x = m.x - Math.sin(m.dir) * 2,
      z = m.z - Math.cos(m.dir) * 2,
      q = map.ground(x, z) !== null ? [x, z] : [m.x, m.z];
    p.x = q[0];
    p.z = q[1];
    p.y = Math.max(m.y, map.ground(...q));
    p.vy = 0;
  }
}
