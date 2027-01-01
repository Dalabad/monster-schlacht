import { FIGHTS, GUARD, OPEN, PHASES } from '../config/bossFights.js';

/* The rules of the boss fights that only count, see config/bossFights.js. f: the boss, f.form: its phase from 1 on, f.stun: s that it still lies open */
export const formOf = (f) => f.form || 1,
  /* the number of this phase from one of the lists */
  perForm = (f, list) => list[Math.min(list.length, formOf(f)) - 1],
  needOf = (f) => perForm(f, FIGHTS[f.d.id].need),
  /* the health at which this phase ends */
  gateOf = (f) => f.max * (1 - formOf(f) / PHASES);

/* whether p stands behind the boss */
export const behind = (f, p) => Math.cos(Math.atan2(p.x - f.x, p.z - f.z) - f.dir) < 0;

/* which part of the damage passes. team: the team attack goes through all armour */
export function guardOf(f, p, team) {
  if (f.stun > 0) return OPEN.hit;
  if (team) return 1;
  return f.d.shell && p && behind(f, p) ? GUARD.back : GUARD.part;
}

/* A hit never reaches into the next phase, and what passes the armour never ends one. */
export function bossTakes(f, d, team) {
  const least = gateOf(f) + (f.stun > 0 || team ? 0 : 1);
  return Math.max(0, Math.min(d, f.hp - least));
}
