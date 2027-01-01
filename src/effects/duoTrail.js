import { R } from '../core/math.js';
import { Fx } from './Fx.js';
import { LOOKS, halo, motes } from './duoLooks.js';
import { dress } from './duoSkin.js';

/* What a shot with a duo effect looks like in flight, so that it is noticed before it hits. No normal weapon looks like this. */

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

/* arrows are small and fast: a long trail of their own */
const ARROW = { fire: flames, charge };

export const arrowTrail = (q, s, dt) => ARROW[s.duo.look]?.(q, s, dt);

/* Every other weapon wears the skin of its duo and loses particles of it.
   o.n: particles in a second, o.s: their size, o.w: how wide the weapon is, o.back: seconds of its way that they are spread over, o.halo: size of the glow. vx, vz: how it moves */
export function duoWear(m, D, power, dt, o, vx = 0, vz = 0) {
  dress(m, D, power);
  if (!D) return;
  const q = m.position,
    { w = 0.2, back = 0.03 } = o;
  halo(D, q.x, q.y, q.z, o.halo, dt, power, [vx, 0, vz]);
  motes(D, dt * o.n * power, o.s, () => {
    const k = R() * back;
    return [q.x - vx * k + Fx.any(w), q.y + Fx.any(w * 0.6), q.z - vz * k + Fx.any(w)];
  });
}

/* n particles on the way that an axe has just flown around hero p. a: its angle, r: how far out it is */
export const duoArc = (D, p, a, r, n) =>
  motes(D, n, 1, () => {
    const b = a - R() * 0.9;
    return [p.x + Math.cos(b) * r, p.y + 0.95, p.z + Math.sin(b) * r];
  });

/* the duo burns or freezes inside the spore cloud. Most of it is low and at the edge, so that the hero stays visible */
export function duoCloud(D, p, r, dt) {
  const [, main, light] = LOOKS[D.look].skin.c;
  motes(D, dt * 130, 1.9, () => {
    const a = R() * 6.28,
      q = (0.35 + 0.65 * Math.sqrt(R())) * r;
    return [p.x + Math.cos(a) * q, p.y + 0.15 + R() * 0.4, p.z + Math.sin(a) * q];
  });
  Fx.many(dt * 40, () => {
    const a = R() * 6.28,
      q = Math.sqrt(R()) * r * 0.85;
    Fx.puff(p.x + Math.cos(a) * q, p.y + 0.25, p.z + Math.sin(a) * q, {
      s: 1.6,
      e: 2.6,
      l: 0.6,
      c: D.look === 'ice' ? light : main,
      c2: main,
      a: 0.36,
    });
  });
}
