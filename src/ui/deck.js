import { $ } from '../core/dom.js';
import { G, me } from '../core/state.js';
import { asFor, claim, mateOf } from '../systems/teamDraft.js';
import { drawStats, picked, setPicked } from './deckView.js';
import { DICE_FREE, rollAge } from './diceRoll.js';
import { buy, closeDeck, shop } from './shop.js';

export let deck = null,
  dt0 = 0;

export let quietTill = 0,
  teamSeen = 0,
  teamKey = '';

export const settle = () => {
  quietTill = performance.now() + 350;
}; /* the panel just changed: a click or key meant for what was there before must not count */

export function choose(i) {
  if (!deck?.[i] || performance.now() < quietTill) return;
  if (shop) buy(i);
  else claim(i);
}

const hint = (e) => {
  const b = e.target.closest?.('.cd')?.querySelector('[data-c]'),
    p = e.target.closest?.('.formate') ? mateOf() : me,
    c0 = b && deck ? deck[+b.dataset.c] : null,
    c = c0 && G.team && !shop ? asFor(p, c0) : c0;
  if (c0 !== (picked?.c0 || null) || (c && p !== picked.p)) {
    setPicked(c ? { c, c0, p } : null);
    if (deck) drawStats();
  }
};

export function setDeck(value) {
  return (deck = value);
}

export function setDt0(value) {
  return (dt0 = value);
}

export function setTeamSeen(value) {
  return (teamSeen = value);
}

export function setTeamKey(value) {
  return (teamKey = value);
}

/* event listeners and first texts, called once by main.js */
export function initDeck() {
  $('leave').onclick = () => {
    if (shop) closeDeck();
  };
  $('right').addEventListener('pointerover', hint);
  $('right').addEventListener('focusin', hint);
  $('right').addEventListener('pointerleave', () => {
    setPicked(null);
    if (deck) drawStats();
  });
  $('dice').onclick = () => {
    if (rollAge(G?.team) >= DICE_FREE && G?.team) G.team.skip = true;
  };
  $('right').onclick = (e) => {
    const b = e.target.closest('[data-c]');
    if (b && deck) choose(+b.dataset.c);
  };
}
