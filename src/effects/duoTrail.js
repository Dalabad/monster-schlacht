import { R } from '../core/math.js';
import { Fx } from './Fx.js';

/* What a shot with a duo effect looks like in flight, so that it is noticed before it hits. One look for each effect; no normal weapon uses them. */

/* a point on the way that the shot has flown in this frame */
const along = (q, s, dt) => {
  const k = R() * dt;
  return [q.x - s.vx * k, q.y - s.vy * k, q.z - s.vz * k];
};

/* burning: a bright head, flames that rise, dark smoke behind */
function flames(q, s, dt) {
  Fx.many(dt * 60, () =>
    Fx.puff(q.x, q.y, q.z, { s: 1.15, e: 0.5, l: 0.09, c: '#ffdf8a', c2: s.duo.c, k: 1, add: 1, a: 0.9 }),
  );
  Fx.many(dt * 150, () =>
    Fx.puff(...along(q, s, dt), {
      v: [Fx.any(0.7), 1 + R() * 1.6, Fx.any(0.7)],
      s: 0.7,
      e: 0.12,
      l: 0.24 + R() * 0.24,
      c: '#ffe07a',
      c2: '#f0380a',
      k: 3,
      add: 1,
      a: 0.9,
    }),
  );
  Fx.many(dt * 36, () =>
    Fx.puff(...along(q, s, dt), {
      v: [Fx.any(0.4), 1.2 + R(), Fx.any(0.4)],
      s: 0.35,
      e: 1,
      l: 0.6,
      c: '#4a3c42',
      c2: '#8a8084',
      a: 0.4,
      d: 1,
    }),
  );
}

/* charged: a violet glow with white sparks that jump off to all sides */
function charge(q, s, dt) {
  Fx.many(dt * 60, () =>
    Fx.puff(q.x, q.y, q.z, { s: 1.3, e: 0.6, l: 0.1, c: '#e8e0ff', c2: '#7a5cff', k: 1, add: 1, a: 0.9 }),
  );
  Fx.many(dt * 130, () =>
    Fx.puff(...along(q, s, dt), {
      v: [Fx.any(5), Fx.any(5), Fx.any(5)],
      s: 0.34,
      e: 0.06,
      l: 0.16 + R() * 0.14,
      c: '#ffffff',
      c2: '#8f7bff',
      k: 2,
      add: 1,
    }),
  );
}

const LOOK = { blast: flames, chain: charge };

export const duoTrail = (q, s, dt) => LOOK[s.duo.do]?.(q, s, dt);
