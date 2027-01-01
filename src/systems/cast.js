import { ENEMIES, isNew } from '../config/enemies.js';

/* Which monsters appear in a run. Each run has only some of them, so the guide fills up over several games.
   Everything follows from the number of the run, so all players of a game get the same answer. */
const ALWAYS = 'stump', // the first minute needs a weak one
  KEEP = { usual: 4, strong: 2, later: 0.6 }; // how many of the others in the first valley, of its strong ones, and which part of the new ones in each later valley

/* random numbers that only depend on the seed, the same on every device */
const dice = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

const GROUPS = () => {
  const all = ENEMIES.filter((e) => !e.boss && !e.core && e.id !== ALWAYS),
    first = all.filter((e) => !isNew(e)),
    valleys = [...new Set(all.map(isNew))].filter(Boolean);
  return [
    [first.filter((e) => !e.elite), KEEP.usual],
    [first.filter((e) => e.elite), KEEP.strong],
    ...valleys.map((v) => {
      const fresh = all.filter((e) => isNew(e) === v);
      return [fresh, Math.round(fresh.length * KEEP.later)];
    }),
  ];
};

/* the ids of all monsters of this run, bosses included. Those of later valleys still wait for their valley. */
export function castOf(run) {
  const roll = dice(run),
    cast = new Set([ALWAYS, ...ENEMIES.filter((e) => e.boss).map((e) => e.id)]);
  for (const [group, n] of GROUPS()) {
    const left = [...group];
    for (let i = 0; i < n && left.length; i++)
      cast.add(left.splice(Math.floor(roll() * left.length), 1)[0].id);
  }
  return cast;
}

/* the boss of a valley. Each has a home valley; where none is at home, any of them comes, but never the same one twice in a row. */
export function bossOf(run, stage) {
  const all = ENEMIES.filter((e) => e.boss);
  let last = null;
  for (let s = 0; s <= stage; s++) {
    const home = all.filter((e) => e.home === s),
      l = (home.length ? home : all).filter((e) => e !== last);
    last = l[Math.floor(dice((run + 7919 * (s + 1)) | 0)() * l.length)];
  }
  return last;
}
