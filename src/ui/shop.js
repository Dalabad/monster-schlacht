import { snd } from '../audio/playback.js';
import { grab, mouse } from '../core/controls.js';
import { $ } from '../core/dom.js';
import { R } from '../core/math.js';
import { G, me } from '../core/state.js';
import { lower, maxHp } from '../entities/player.js';
import { icon } from '../render/icons.js';
import { canArm, roll, take } from '../systems/cards.js';
import { full, pay, price, purse } from '../systems/economy.js';
import { heal } from '../systems/health.js';
import { useIt } from '../systems/interact.js';
import { showGot } from './chosenCards.js';
import { deck, setDeck, setDt0 } from './deck.js';
import { drawDeck, setPicked } from './deckView.js';

/* what a card is worth next to a common one: its rarity, and inside the rarity a high roll costs up to 15% more and a low one up to 15% less. A new weapon counts like a good rare card. */
export let shopLvl = 1;

/* the trader's stall uses the card screen */
export let shop = null;

const SAY = {
  hello: [
    'Fresh goods, fair prices!',
    'You look like you need a good deal.',
    'The monsters pay worse than you do.',
    'Look around, but do not touch the soup.',
  ],
  sold: ['A fine choice!', 'You will not regret it.', 'Pleasure doing business.'],
  poor: ['Come back with more coins.', 'Monsters that fall near you drop coins.'],
  fresh: ['Straight from the back of the cart!', 'Something else, then?'],
};

let traderSays = '';

const speak = (k) => {
  const l = SAY[k];
  traderSays = l[Math.floor(R() * l.length)];
};

const RESTOCK = 40,
  swapPrice = (c) => lower(me, 10 + 10 * (c.swaps || 0) + 0.5 * (shopLvl - 1)),
  stockUp = (c) => {
    c.stock = [...roll(me), { t: 's', heal: 1 }];
  };

const usable = (l) => l.filter((q) => q.sold || q.t !== 'w' || canArm(me, q.k));

export function openShop(c) {
  shopLvl = G.lvl;
  /* fixed for this visit, so a price never jumps while you choose */ if (!c.stock || G.t - c.at > RESTOCK) {
    c.at = G.t;
    c.swaps = 0;
    stockUp(c);
  }
  c.stock = usable(c.stock);
  shop = c;
  setDeck(c.stock);
  setPicked(null);
  setDt0(performance.now());
  document.exitPointerLock?.();
  speak(deck.some((q) => !q.sold && purse(me) >= price(me, q)) ? 'hello' : 'poor');
  snd('shop');
  drawDeck(true);
}

export function buy(i) {
  const c = deck[i];
  if (!c || c.sold || full(c) || purse(me) < price(me, c)) return;
  pay(me, c);
  if (c.heal) {
    if (G.mode === 'guest') G.healed = (G.healed || 0) + 1;
    heal(me, maxHp(me) * 0.6, 'soup');
  } else {
    take(me, c);
    showGot(me, c);
    c.sold = 1;
    setDeck((shop.stock = usable(deck)));
  }
  speak('sold');
  setDt0(performance.now());
  snd('coin');
  snd('take');
  drawDeck();
}

/* new goods at once for a few coins; it costs more each time until the free delivery */
export function restock() {
  const c = shop;
  if (!c || purse(me) < swapPrice(c)) return;
  me.spent += swapPrice(c);
  c.swaps = (c.swaps || 0) + 1;
  stockUp(c);
  setDeck((c.stock = usable(c.stock)));
  setPicked(null);
  speak('fresh');
  snd('shop');
  drawDeck(true);
}

export function drawStall() {
  const c = shop;
  $('stall').hidden = !c;
  $('cards').classList.toggle('shop', !!c);
  if (!c) return;
  const w = Math.max(0, Math.ceil(RESTOCK - (G.t - c.at)));
  $('stall').innerHTML =
    `<img src="${icon.trader}" alt=""><div class="says"><b>Trader</b><p>${traderSays}</p></div><div class="till"><span class="coin">${purse(me)}<small> coins</small></span><button class="swap" id="swap"${purse(me) < swapPrice(c) ? ' disabled' : ''}>${mouse ? '<kbd>R</kbd>' : ''}New goods: ${swapPrice(c)} coins</button><small>${w ? `Free delivery in ${w} s` : 'Free delivery on your next visit'}</small></div>`;
}

export function closeDeck(later) {
  setDeck((shop = null));
  $('cards').hidden = true;
  if (G.queue.length) return;
  $('c').focus({ preventScroll: true });
  if (!later) grab();
}

export function setShop(value) {
  return (shop = value);
}

/* event listeners and first texts, called once by main.js */
export function initShop() {
  $('use').onclick = useIt;
}
