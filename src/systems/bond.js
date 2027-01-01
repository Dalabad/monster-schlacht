import { snd } from '../audio/playback.js';
import { BOND, DUOS, bondDamage } from '../config/team.js';
import { clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { burnBond, drawBonds, flashBond, holdBond, onBond, tintBond } from '../effects/bond.js';
import { Fx } from '../effects/Fx.js';
import { msgT, say } from '../ui/message.js';
import { pairsOf, touching } from './bondRules.js';
import { hurt } from './damage.js';
import { setSrc } from './tally.js';
import { nearTo } from './team.js';

/* the duo that `friend` makes possible for a weapon of `p` */
const giftOf = (friend, p) => DUOS.find((D) => p.w[D.a] && friend.w[D.b]);

/* the damage that my bond does to one monster, as one number for several quick hits */
function count(f, d, q) {
  f.burnt = (f.burnt || 0) + d;
  f.burns = (f.burns || 0) + 1;
  if (f.burns % 3 !== 1 || G.nums.length >= 40) return;
  G.nums.push({
    hit: 1,
    c: '#ffb27a',
    x: q.x,
    y: f.y + 1.3 * f.sc,
    z: q.z,
    t: Math.round(f.burnt),
    l: 0.55,
    L: 0.55,
    side: Math.random() * 2 - 1,
  });
  f.burnt = 0;
}

/* one sound for all bonds: of the burning monster that is nearest to me */
function hiss(burning) {
  if (!burning.length) return;
  const far = (f) => Math.hypot(f.x - me.x, f.z - me.z),
    f = burning.reduce((a, b) => (far(b) < far(a) ? b : a));
  snd('burn', f.x, f.z, { n: burning.length, first: now - (G.burnT ?? -9) > 1 });
  G.burnT = now;
}

/* the bond between heroes who are close: it burns every monster that touches it */
export function bondStep(dt) {
  G.tether -= dt;
  const hot = G.tether <= 0,
    d = bondDamage(G.lvl) * BOND.every;
  /* what the last frame was late counts for the next hit, otherwise the damage per second would be too low */
  if (hot) G.tether = Math.max(0, G.tether + BOND.every);
  const burning = [];
  for (const [a, b] of pairsOf(G.players, nearTo)) {
    const o = holdBond(a, b);
    if (!o) continue;
    const fromA = giftOf(o.a, o.b),
      fromB = giftOf(o.b, o.a);
    tintBond(o, fromA?.c, fromB?.c, dt);
    /* a duo went off: a flash runs from the friend to the hero whose weapon got stronger */
    const ta = o.a.duoT || 0,
      tb = o.b.duoT || 0;
    if (fromA && tb > (o.tb ?? tb)) flashBond(o, 1);
    else if (fromB && ta > (o.ta ?? ta)) flashBond(o, -1);
    o.ta = ta;
    o.tb = tb;
    if (Math.hypot(a.x - b.x, a.z - b.z) <= BOND.min) {
      burnBond(o, [], dt);
      continue;
    }
    const L = touching(o.a, o.b, G.foes),
      mine = a === me || b === me;
    burnBond(
      o,
      L.map(([f, u]) => [u, f.d.r]),
      dt,
    );
    if (!L.length) continue;
    if (mine && !G.bondTip && msgT <= 0) {
      G.bondTip = true;
      say('The bond between you burns every monster that touches it.');
    }
    if (!hot) continue;
    for (const [f, u] of L) {
      burning.push(f);
      setSrc('beam');
      hurt(f, d, null, 0, u < 0.5 ? o.a : o.b);
      setSrc('');
      for (const side of [-1, 1]) {
        const q = onBond(o, clamp(u + (side * (f.d.r + 0.1)) / o.u.L.value, 0, 1));
        Fx.puff(q.x, q.y, q.z, {
          s: 1.5,
          e: 0.4,
          l: 0.18,
          c: '#ffe2b0',
          c2: '#ff6a2a',
          k: 1,
          add: 1,
          a: 0.8,
        });
      }
      if (mine) count(f, d, onBond(o, u));
    }
  }
  hiss(burning);
  drawBonds(dt);
}
