import { STEAL } from '../config/skills.js';
import { G } from '../core/state.js';
import { purse } from './economy.js';

/* A thief takes coins from the hero it touches and flies off. Only the host decides; guests see it by their coins, see ui/coins.js */
export function steal(f, p) {
  /* a guest's own device counts what it spends and tells the host */
  const n = Math.min(STEAL.most, p.kind === 'net' ? p.purse || 0 : purse(p));
  p.earn -= n;
  f.loot = { p, n };
  f.away = STEAL.time;
}

/* beaten in time: the hero gets it back and as much again */
export function payBack(f) {
  const { p, n } = f.loot;
  if (G.players.includes(p)) p.earn += n * STEAL.back;
  f.loot = null;
}
