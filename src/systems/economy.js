import { chestPrice, priceOf } from '../config/economy.js';
import { RARE, STAT_GAIN, upMax } from '../config/upgrades.js';
import { clamp } from '../core/math.js';
import { G, me } from '../core/state.js';
import { half, lower, maxHp } from '../entities/player.js';
import { shop, shopLvl } from '../ui/shop.js';

const valueOf = (c) => {
  if (!c || c.heal) return 1;
  if (c.t === 'w') return 2;
  const r = c.r || 0;
  if (c.t === 'u')
    return (
      RARE[r].cost *
      (0.85 + (0.3 * c.up.reduce((n, [s, v]) => n + v / upMax(s, r, c.up.length > 1), 0)) / c.up.length)
    );
  const [a, b] = STAT_GAIN[c.k][r] || [1, 1],
    lo = half(c.k, a),
    hi = half(c.k, b);
  return RARE[r].cost * (hi > lo ? 0.85 + 0.3 * clamp((c.n - lo) / (hi - lo), 0, 1) : 1);
};

export const chestCost = (p) => lower(p, chestPrice(p.chests)),
  full = (c) => !!c.heal && Math.round(me.hp) >= Math.round(maxHp(me)),
  purse = (p) => Math.max(0, Math.floor(p.earn - p.spent)),
  price = (p, c) => lower(p, priceOf(p.buys, shop && p === me ? shopLvl : G.lvl) * valueOf(c)),
  pay = (p, c) => {
    p.spent += price(p, c);
    p.buys++;
  },
  payChest = (p) => {
    p.spent += chestCost(p);
    p.chests++;
  };
