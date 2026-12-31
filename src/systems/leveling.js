import { G } from '../core/state.js';
import { maxHp, up } from '../entities/player.js';
import { heal } from './health.js';

/* more heroes collect more, so they need more. LEVEL_GAP: seconds of play between two levels, however much XP is waiting */
export const LEVEL_GAP = 15,
  need = () => (6 + G.lvl * 4 + G.lvl * G.lvl * 0.08) * [1, 2.2, 2.6, 3][G.players.length - 1];

/* why: what each waiting pick is for, so that two at the same time do not look like one level */
export function grant(why = 0) {
  G.queue.push(why);
  for (const p of G.players) if (up(p)) heal(p, maxHp(p) * 0.12, 'level');
}
