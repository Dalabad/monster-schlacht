import { heroOf } from '../config/heroLooks.js';
import { nick } from './settings.js';
import { me } from './state.js';

export const clockText = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/* the dice are about the two people, so they show player names. Without one, the partner is called by the hero. As text for HTML. */
export const personName = (p) =>
    p === me ? nick || 'You' : (p.kind === 'net' && p.nick) || heroOf(p.id).name,
  safeText = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export const bits = (n) => {
  let c = 0;
  for (; n; n &= n - 1) c++;
  return c;
};
