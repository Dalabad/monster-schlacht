import { heroOf } from '../config/heroLooks.js';
import { G, me } from '../core/state.js';
import { up } from '../entities/player.js';

/* the other heroes; is another one near this hero, near me, or are any two near each other? */
export const mates = () => G.players.filter((p) => p !== me),
  nearTo = (p, r) =>
    G.players.filter((q) => q !== p && up(p) && up(q) && Math.hypot(p.x - q.x, p.z - q.z) < r),
  together = (r) => nearTo(me, r).length > 0,
  anyPair = (r) => G.players.some((p) => nearTo(p, r).length);

export const namesOf = (l) =>
  l
    .map((p) => heroOf(p.id).name)
    .join(', ')
    .replace(/, ([^,]*)$/, ' and $1');
