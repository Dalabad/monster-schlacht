import { R } from '../core/math.js';
import { Fx } from './Fx.js';

/* What duo effects are made of. Each look has its own particles and colours, used on the weapon, on its way and at the hit.
   Adding light is hardly visible on the bright ground, so every look also has strong colours that cover what is behind them. */

const ROOM = 480; // of the 700 particles of a set. Above this the looks stop, so that they never push out other effects

const roomy = () => Fx.sets.every((S) => S.l.length < ROOM);

/* skin: three colours from dark to bright for the surface of the weapon, size of the pattern, how fast it moves up, 1 if it jumps like lightning */
export const LOOKS = {
  fire: {
    skin: { c: ['#8f1c04', '#ff6a14', '#ffe884'], size: 5, rise: 1.6 },
    glow: '#ff5a10',
    mote(x, y, z, s) {
      const k = R();
      if (k < 0.22)
        Fx.puff(x, y + 0.1, z, {
          v: [Fx.any(0.4), 1.4 + R(), Fx.any(0.4)],
          s: 0.3 * s,
          e: 0.9 * s,
          l: 0.55,
          c: '#4a3c42',
          c2: '#8a8084',
          a: 0.38,
          d: 1,
        });
      else
        Fx.puff(x, y, z, {
          v: [Fx.any(0.6), 1 + R() * 1.7, Fx.any(0.6)],
          s: (0.5 + R() * 0.25) * s,
          e: 0.1 * s,
          l: 0.24 + R() * 0.24,
          c: k < 0.7 ? '#ff9a24' : '#ffe07a',
          c2: k < 0.7 ? '#d02a06' : '#f0380a',
          k: 3,
          add: k < 0.7 ? 0 : 1,
          a: 0.9,
        });
    },
  },
  poison: {
    skin: { c: ['#1d5a12', '#63c226', '#e2ff7a'], size: 4, rise: -0.5 },
    glow: '#4fae1c',
    mote(x, y, z, s) {
      const drop = R() < 0.45;
      Fx.puff(x, y, z, {
        v: [Fx.any(0.5), drop ? 0.4 : 0.8 + R() * 0.7, Fx.any(0.5)],
        s: (drop ? 0.24 : 0.3) * s,
        e: (drop ? 0.1 : 0.85) * s,
        l: drop ? 0.4 : 0.55,
        c: drop ? '#c8ff58' : '#86d83a',
        c2: drop ? '#3c9a18' : '#3a7a2a',
        a: drop ? 1 : 0.5,
        k: drop ? 1 : 0,
        g: drop ? 6 : 0,
        d: 1,
      });
    },
  },
  ice: {
    skin: { c: ['#1f8fd6', '#8fe2ff', '#ffffff'], size: 3.4, rise: 0 },
    glow: '#2fa8ee',
    mote(x, y, z, s) {
      if (R() < 0.45)
        Fx.puff(x, y, z, {
          v: [Fx.any(0.4), -0.2 - R() * 0.4, Fx.any(0.4)],
          s: 0.35 * s,
          e: 0.95 * s,
          l: 0.5,
          c: '#e8fbff',
          c2: '#58bdf2',
          a: 0.5,
          d: 1,
        });
      else
        Fx.puff(x, y, z, {
          v: [Fx.any(1.2), 0.6 + R(), Fx.any(1.2)],
          s: (0.3 + R() * 0.2) * s,
          e: 0.08,
          l: 0.4,
          c: '#ffffff',
          c2: '#1e9cf0',
          k: 2,
          g: 5,
          w: 9,
        });
    },
  },
  charge: {
    skin: { c: ['#3a22b8', '#7a5cff', '#ffffff'], size: 4.5, rise: 0, jump: 1 },
    glow: '#6a48ff',
    mote(x, y, z, s) {
      const white = R() < 0.5;
      Fx.puff(x, y, z, {
        v: [Fx.any(5), Fx.any(5), Fx.any(5)],
        s: (white ? 0.4 : 0.55) * s,
        e: 0.08,
        l: 0.14 + R() * 0.14,
        c: white ? '#ffffff' : '#8a66ff',
        c2: white ? '#8f7bff' : '#4a24e0',
        k: 2,
        add: white ? 1 : 0,
      });
    },
  },
  stone: {
    skin: { c: ['#8a90a6', '#e2e5ee', '#3c4152'], size: 3.2, rise: 0 },
    glow: '#e6eaf4',
    mote(x, y, z, s) {
      const grit = R() < 0.6;
      Fx.puff(x, y, z, {
        v: [Fx.any(grit ? 2 : 0.6), grit ? 1.5 + R() * 2 : 0.5, Fx.any(grit ? 2 : 0.6)],
        s: (grit ? 0.2 : 0.4) * s,
        e: (grit ? 0.12 : 1.1) * s,
        l: 0.45,
        c: grit ? '#6a6f84' : '#d4d7e0',
        c2: grit ? '#454959' : '#9a9eae',
        a: grit ? 1 : 0.5,
        k: grit ? 1 : 0,
        g: grit ? 13 : 0,
        d: grit ? 0 : 1.5,
      });
    },
  },
  gold: {
    skin: { c: ['#a85a00', '#ffb81c', '#fffbd0'], size: 2.2, rise: 2.4 },
    glow: '#f09a08',
    mote(x, y, z, s) {
      const light = R() < 0.4;
      Fx.puff(x, y, z, {
        v: [Fx.any(1.8), 0.6 + R() * 1.6, Fx.any(1.8)],
        s: (0.42 + R() * 0.25) * s,
        e: 0.1,
        l: 0.3 + R() * 0.2,
        c: light ? '#fff6c0' : '#ffb410',
        c2: light ? '#ffc020' : '#b86200',
        k: 2,
        g: 7,
        w: 12,
        add: light ? 1 : 0,
      });
    },
  },
};

/* n particles of a duo, each at a place that `at` gives as [x, y, z]. s: size */
export function motes(D, n, s, at) {
  if (!roomy()) return;
  const { mote } = LOOKS[D.look];
  Fx.many(n, (i) => mote(...at(i), s));
}

/* a soft patch of strong colour behind the weapon, so that it stands out from any ground. Call it in every frame. v: how the weapon moves */
export function halo(D, x, y, z, s, dt, a = 1, v = [0, 0, 0]) {
  if (!roomy()) return;
  Fx.many(dt * 45, () =>
    /* one step back, because it moves before it is drawn */
    Fx.puff(x - v[0] * dt, y - v[1] * dt, z - v[2] * dt, {
      v,
      s: s * 1.1,
      e: s * 0.8,
      l: 0.1,
      c: LOOKS[D.look].glow,
      k: 1,
      a: a * 0.7,
    }),
  );
}
