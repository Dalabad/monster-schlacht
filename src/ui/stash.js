import { snd } from '../audio/playback.js';
import { mouse } from '../core/controls.js';
import { $ } from '../core/dom.js';
import { G, me, now } from '../core/state.js';
import { icon } from '../render/icons.js';
import { logOffer, take } from '../systems/cards.js';
import { showGot } from './chosenCards.js';
import { deck, quietTill, settle } from './deck.js';
import { cardGain, cardName, cls } from './deckView.js';

/* Chest cards wait in a corner and never stop the game: keys 1 to 3, or a tap */
export let stashKey = '';
let stashAt = 0,
  stashOf = null;

export function drawStash() {
  const l = G.stash,
    b = $('stash'),
    key = l.length + JSON.stringify(l[0] || 0) + JSON.stringify([me.s, me.u]);
  b.hidden = !l.length || !!deck || G.over;
  if (l[0] !== stashOf) {
    stashOf = l[0];
    stashAt = now;
  }
  const late = !b.hidden && now - stashAt > 5;
  if (late && !b.classList.contains('late')) snd('coin');
  b.classList.toggle('late', late);
  /* nobody picked for 5 seconds: shake and ring once */ if (key === stashKey || !l.length) return;
  stashKey = key;
  b.innerHTML =
    `<b>${mouse ? 'Choose your treasure: press 1, 2 or 3' : 'Tap your treasure'}${l.length > 1 ? ` <small>${l.length} chests waiting</small>` : ''}</b>` +
    l[0]
      .map(
        (c, i) =>
          `<button class="mini ${cls(c)}" data-i="${i}">${mouse ? `<kbd>${i + 1}</kbd>` : ''}<img src="${icon[c.k]}" alt=""><span><b>${cardName(c)}</b><small>${cardGain(
            c,
            me,
          )
            .replace(' upgrade', '')
            .replace(/ (\([^()]*→[^()]*\))$/, ' <em>$1</em>')}</small></span></button>`,
      )
      .join('');
}

export function openStash(i) {
  const c = G.stash[0]?.[i];
  if (!c || deck || G.over || G.hold || performance.now() < quietTill) return;
  logOffer('chest', G.stash[0], 0);
  G.offer = null;
  G.stash.shift();
  settle();
  take(me, c);
  showGot(me, c);
  snd('take');
  drawStash();
}

export function setStashKey(value) {
  return (stashKey = value);
}

/* event listeners and first texts, called once by main.js */
export function initStash() {
  $('stash').onclick = (e) => {
    const b = e.target.closest('button');
    if (b) openStash(+b.dataset.i);
  };
}
