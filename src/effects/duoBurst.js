import { V, R } from '../core/math.js';
import { G } from '../core/state.js';
import { mesh } from '../render/pool.js';
import { map } from '../world/activeMap.js';
import { Fx } from './Fx.js';
import { ring } from './bursts.js';
import { LOOKS, motes } from './duoLooks.js';

/* The moment in which a duo effect goes off on an enemy. Short, and mostly at its feet and sides, so that the enemy stays visible. */

const BITS = 90; // pieces in the air at once, all effects together

/* solid pieces that fly off: w wide and l long */
function pieces(n, colors, x, y, z, v, w, l) {
  Fx.many(n, (i) => {
    if (G.bits.length >= BITS) return;
    const m = mesh('b', colors[i % colors.length], 1, 1),
      a = R() * 6.28,
      o = v * (0.5 + R() * 0.5);
    m.castShadow = false;
    m.position.set(x, y, z);
    m.rotation.set(R() * 3, a, R() * 3);
    m.scale.set(w, w, l).multiplyScalar(0.7 + R() * 0.7);
    G.bits.push({ m, v: V(Math.cos(a) * o, 3 + R() * 4, Math.sin(a) * o), l: 0.55 });
  });
}

/* crystals that shoot up in a circle around the enemy and lean outwards */
function crystals(n, x, z, r, size) {
  const turn = R() * 6.28;
  Fx.many(n, (i) => {
    const a = turn + i * 2.4, // the golden angle: spread evenly for any number
      u = x + Math.cos(a) * r,
      w = z + Math.sin(a) * r,
      y = map.ground(u, w);
    if (y === null) return;
    const m = mesh('spike', ['#e4faff', '#8fdcff', '#4fb8f0'][i % 3], 1, 1);
    m.position.set(u, y - 0.1, w);
    m.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    G.fx.push({ m, r: size * (0.8 + R() * 0.5), l: 0.55, L: 0.55, pop: 1 });
  });
}

const BURST = {
  fire(D, f, y, r) {
    if (D.do === 'blast') {
      Fx.explode(f.x, y - 0.4, f.z, 1.8);
      return;
    }
    Fx.puff(f.x, y, f.z, { s: r * 1.9, e: r * 0.9, l: 0.16, c: '#ff8a1e', c2: '#e03a08', k: 1, a: 0.75 });
    motes(D, 12, 1.5 * f.sc, () => [f.x + Fx.any(f.d.r), y - 0.3 + Fx.any(0.3), f.z + Fx.any(f.d.r)]);
  },
  poison(D, f, y, r) {
    Fx.puff(f.x, y, f.z, { s: r * 1.5, e: r * 2, l: 0.25, c: '#9be83c', c2: '#3c8a1c', a: 0.7 });
    Fx.many(12, () =>
      Fx.puff(f.x, y, f.z, {
        v: [Fx.any(4), 1.5 + R() * 3, Fx.any(4)],
        s: 0.34,
        e: 0.14,
        l: 0.5,
        c: '#b8f84a',
        c2: '#2f8a14',
        k: 1,
        g: 12,
      }),
    );
  },
  ice(D, f, y, r) {
    const wide = D.do === 'blast';
    crystals(wide ? 9 : 6, f.x, f.z, wide ? r * 0.6 : f.d.r + 0.35, wide ? 0.62 : 0.45);
    pieces(wide ? 7 : 4, ['#dff8ff', '#7fd4ff'], f.x, y, f.z, wide ? 6 : 4, 0.1, 0.3);
    Fx.many(7, () =>
      Fx.puff(f.x, y - 0.3, f.z, {
        v: [Fx.any(r * 2), 0.4 + R(), Fx.any(r * 2)],
        s: 0.5,
        e: 1.3,
        l: 0.4,
        c: '#f4fdff',
        c2: '#48b4f0',
        a: 0.6,
        d: 3,
      }),
    );
  },
  charge(D, f, y, r) {
    Fx.puff(f.x, y, f.z, { s: r * 1.7, e: r * 0.7, l: 0.15, c: '#8a66ff', c2: '#4a24e0', k: 1, a: 0.8 });
    motes(D, 10, 1.3, () => [f.x, y, f.z]);
  },
  stone(D, f, y, r) {
    pieces(11, ['#8b8fa6', '#c8ccd8', '#5e6278'], f.x, y, f.z, 7, 0.26, 0.3);
    Fx.dust(f.x, f.y, f.z, 9, r * 1.6, '#c4c7d2', 0.75);
    motes(D, 8, 1.4, () => [f.x + Fx.any(0.8), f.y + 0.3, f.z + Fx.any(0.8)]);
  },
  gold(D, f, y, r) {
    pieces(10, ['#ffc21e', '#fff0a0', '#d88408'], f.x, y, f.z, 8, 0.07, 0.55);
    Fx.puff(f.x, y, f.z, { s: r * 0.9, e: r * 0.4, l: 0.13, c: '#ffc428', k: 1, a: 0.8 });
    motes(D, 9, 1.5, () => [f.x + Fx.any(0.6), y, f.z + Fx.any(0.6)]);
  },
};

/* r: how far the effect reaches */
export function duoBurst(D, f, r) {
  ring(f.x, f.z, r, LOOKS[D.look].glow, 0.3);
  BURST[D.look](D, f, f.y + 0.6 * f.sc, r);
}

/* what stays on an enemy while it burns, is poisoned or is frozen cold */
export const clingTo = (f, D, n) =>
  motes(D, n, 1.1, () => [f.x + Fx.any(f.d.r * 0.8), f.y + R() * f.sc, f.z + Fx.any(f.d.r * 0.8)]);
