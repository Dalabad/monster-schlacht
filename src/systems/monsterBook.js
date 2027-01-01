import { ENEMIES } from '../config/enemies.js';
import { NEST_KINDS } from '../config/nests.js';
import { tot } from './tally.js';

/* The monsters that this player has unlocked in the guide. A kind with a nest needs a destroyed nest, all others a kill.
   It counts for the hero who does it and for everybody close to it. */
export let book = [];

export const hasNest = (id) => NEST_KINDS.some((n) => ENEMIES[n.foe].id === id);

/* older saves have no such list, but they know which monsters the player has beaten */
export const known = (id) => book.includes(id) || (!hasNest(id) && !!tot.f?.[id]);

/* adds to the list and never removes: a save from another device must not lock a monster again. Returns whether something is new. */
export function addToBook(ids) {
  if (!Array.isArray(ids)) return false;
  const next = ENEMIES.filter((e) => !e.core && (book.includes(e.id) || ids.includes(e.id))).map((e) => e.id),
    more = next.length > book.length;
  book = next;
  return more;
}

/* which monster the fall of f unlocks, '' for none */
export function unlocks(f) {
  const first = ENEMIES.findIndex((e) => e.core);
  if (f.d.core) return ENEMIES[NEST_KINDS[f.k - first].foe].id;
  return hasNest(f.d.id) ? '' : f.d.id;
}
