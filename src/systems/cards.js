import { CAP, STATS, STAT_GAIN, UP_CAP, makeUp, rollRarity, upFits } from '../config/upgrades.js';
import { WEAPONS } from '../config/weapons.js';
import { R } from '../core/math.js';
import { G, me } from '../core/state.js';
import { base, half, st } from '../entities/player.js';
import { logged } from './gameLog.js';
import { asFor, canUse } from './teamDraft.js';
import { gear } from '../ui/belt.js';
import { shop } from '../ui/shop.js';

/* cards */
export const canArm = (p, k) => !p.w[k] && Object.keys(p.w).length < p.slots;

const luckyRarity = rollRarity;
export const lootRarity = (loot, luck) => Math.max(+loot || 0, luckyRarity(luck)),
  barred = (p, k) =>
    p.ban.includes(
      k,
    ); /* switched off by this player on the Unlocks page: never offered to them, but still to the partner */

export function roll(p, loot, all = false) {
  /* all: nothing else is left, so offer the switched off ones too */ const may = (k) =>
    all ||
    !barred(
      p,
      k,
    ); /* loot: a chest holds no new weapons, but its stats are always at least rare; 2: a giant acorn, epic and legendary ones */
  const rollRarity = (l) => lootRarity(loot, l);
  const mix = (a) =>
      a
        .map((x) => [R(), x])
        .sort((x, y) => x[0] - y[0])
        .map((x) => x[1]),
    W = mix(Object.keys(WEAPONS).filter((k) => canArm(p, k) && may(k)));
  const S = mix(Object.keys(STATS).filter((k) => st(p, k) < (CAP[k] || 999) && may(k)))
    .map((k) => {
      const r = rollRarity(st(p, 'luck')),
        g = STAT_GAIN[k][r];
      return (
        g && {
          t: 's',
          k,
          r,
          n: Math.min((CAP[k] || 999) - st(p, k), half(k, g[0] + Math.floor(R() * (g[1] - g[0] + 1)))),
        }
      );
    })
    .filter(Boolean);
  /* no free slot: improve weapons the hero has instead, also the same one twice with different stats */
  const full = Object.keys(p.w).length >= p.slots,
    U = [];
  for (const chance of [0.6, 0.4]) {
    const k = full && R() < chance && mix(Object.keys(p.w).filter((k) => canUp(p, k) && may(k)))[0];
    if (!k) continue;
    const q = rollRarity(st(p, 'luck')),
      c = { t: 'u', k, r: q, n: 1, up: makeUp(k, q, p.u[k]) };
    if (c.up.length && !U.some((o) => sameCard(o, c, [p]))) U.push(c);
  }
  if (!all && !S.length) return roll(p, loot, true);
  return mix(
    [...U, ...(!loot && W.length && R() < 0.6 ? [{ t: 'w', k: W[0], r: 0, n: 1 }] : []), ...S].slice(0, 3),
  );
}

/* two cards that would be the same choice for these heroes. Upgrades of one weapon are different ones if they raise different stats; for a hero without that weapon both would only be the new weapon. */
const upKey = (c) =>
  c.up
    .map((q) => q[0])
    .sort()
    .join();
export const sameCard = (a, b, ps) =>
  a.k === b.k && !(a.up && b.up && ps.every((p) => p.w[a.k]) && upKey(a) !== upKey(b));

/* is there anything left to raise on this weapon? With a card: anything of what the card gives */
export const canUp = (p, k, up) =>
  (up ? up.map((q) => q[0]) : Object.keys(UP_CAP).filter((s) => s !== 'multi' && upFits(k, s))).some(
    (s) => (p.u[k]?.[s] || 0) < UP_CAP[s],
  );

/* what was on offer when this player chose, so that the choices can be judged. why: 0 a level, 1 to 3 the other reasons of grant(), 'chest' or 'shop' */
const cardKey = (c) => `${c.t}:${c.k}:${c.r || 0}${c.up ? ':' + c.up.map((q) => q[0]).join('+') : ''}`;
export const logOffer = (why, l, sec) =>
  logged('offer', me.i, why, sec, l.filter(Boolean).map(cardKey).join(' '));

export function take(p, c) {
  if (p === me && shop)
    logOffer(
      'shop',
      shop.stock.filter((q) => q && !q.heal && !q.sold),
      0,
    );
  else if (p === me && G.offer) {
    const o = G.offer;
    G.offer = null;
    logOffer(
      o.w,
      o.c.filter((q) => canUse(me, q)).map((q) => asFor(me, q)),
      Math.round((performance.now() - o.at) / 1000),
    );
  }
  logged('card', p.i, c.t, c.k, c.r ?? 0, c.t === 'u' ? c.up.map((q) => q.join(' ')).join(', ') : c.n || 0);
  if (c.t === 'w') {
    if (canArm(p, c.k)) p.w[c.k] = 1;
  } else if (c.t === 'u') {
    if (p.w[c.k]) {
      const u = (p.u[c.k] ||= {});
      for (const [s, n] of c.up) u[s] = Math.min(UP_CAP[s], (u[s] || 0) + n);
    }
  } else {
    p.s[c.k] = Math.min((CAP[c.k] || 999) - base(p, c.k), (p.s[c.k] || 0) + c.n);
    if (c.k === 'hp') p.hp += c.n;
  }
  if (p === me) gear();
}
