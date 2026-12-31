import { snd } from '../audio/playback.js';
import { COL } from '../core/constants.js';
import { $, calm } from '../core/dom.js';
import { personName, safeText } from '../core/format.js';
import { clamp } from '../core/math.js';
import { G, me } from '../core/state.js';
import { st } from '../entities/player.js';
import { icon, portrait } from '../render/icons.js';
import { mateOf } from '../systems/teamDraft.js';
import { Dice } from './Dice.js';
import { cardName } from './deckView.js';

/* Both want the same card: one dice roll per draft. t.r is [card, dice of hero 0, dice of hero 1], t.at the moment this device saw it. The winner keeps the card, the other one picks again. */
export const DICE_ROLL = 1300;
const DICE_SHOW = 2100;
export const DICE_FREE = 1550,
  rollAge = (t) => (t?.r ? performance.now() - t.at : 1e9),
  wonBy = (t) => (t?.r ? (t.r[1] > t.r[2] ? 0 : 1) : -1);

/* Luck helps a little: 10 points more luck than the partner are 1.5 points more chance to win, at most 70 to 30. */
export const diceOdds = (i) => {
  const [a, b] = G.players,
    o = 0.5 + clamp((st(a, 'luck') - st(b, 'luck')) * 0.0015, -0.2, 0.2);
  return i ? 1 - o : o;
};

/* Two twenty-sided gem dice (dice.js). One stops early, the other keeps everybody waiting. The rolled face turns to the viewer and the number also appears large below the die. */
const FIRST = 700,
  LAST = 1250,
  KNOCK = [0.31, 0.53, 0.7, 0.84]
    .flatMap((k, i) => [
      [k * FIRST, i],
      [k * LAST, i],
    ])
    .sort((a, b) => a[0] - b[0]); /* when a die hits the table */

export function drawDice(t) {
  const b = $('dice'),
    a = rollAge(t),
    on = a < DICE_SHOW && !t.skip;
  if (b.hidden === on) b.hidden = !on;
  if (!on) return;
  const w = wonBy(t),
    c = t.c[t.r[0]],
    who = G.players[w],
    name = personName(who),
    title = b.querySelector('.dt'),
    small = b.querySelector('.ds'),
    late = t.n % 2,
    order = me.i === 1 ? [1, 0] : [0, 1]; /* on each screen the own die is on the left */
  if (b.of !== t) {
    /* a new roll, also when the last match had one in the same draft */
    b.of = t;
    b.dataset.p = 0;
    b.className = (c.t === 'w' ? 'rw' : 'r' + (c.r || 0)) + (calm ? ' calm' : '');
    b.style.setProperty('--w', COL[w]);
    b.innerHTML = `<div class="rays"></div><div class="dbox"><p class="dt">You both want this card</p><div class="drow">${order
      .map((i, at) => {
        const p = G.players[i];
        return `<div class="dp ${at ? 'r' : 'l'}${i === w ? ' win' : ' lose'}${i === late ? ' late' : ''}" style="--p:${COL[i]}"><div class="toss"></div><strong class="num">${t.r[i + 1]}</strong><span class="dn"><img src="${portrait(p.id)}" alt=""><b>${safeText(personName(p))}<small>${Math.round(diceOdds(i) * 100)}% chance</small></b></span></div>`;
      })
      .join(
        `<div class="prize"><span class="pem"><img src="${icon[c.k]}" alt=""></span><b>${cardName(c)}</b></div>`,
      )}</div><small class="ds">The higher number gets it. Luck helps a little.</small></div><div class="sparks">${Array.from({ length: 34 }, (_, i) => `<i style="--a:${Math.round(i * 137.5) % 360}deg;--r:${Math.round(20 + Math.random() * 40)}cqmin;--s:${Math.round(6 + Math.random() * 9)}px;--t:${(Math.random() * 0.25).toFixed(2)}s;--c:${['#ffd24a', '#fff', COL[w]][i % 3]}"></i>`).join('')}</div>`;
  }
  const at = [...b.querySelectorAll('.toss')];
  Dice.draw(
    b,
    at
      .map((e, k) => [e, order[k]])
      .map(([e, i]) => ({
        die: i,
        box: e.getBoundingClientRect(),
        v: t.r[i + 1],
        ms: i === late ? LAST : FIRST,
        late: i === late,
        win: i === w,
      })),
    [COL[0], COL[1]],
    a,
    DICE_ROLL,
    calm,
  );
  if (!title) return;
  let p = +b.dataset.p;
  if (p < KNOCK.length && a >= KNOCK[p][0] && a < DICE_ROLL) {
    b.dataset.p = p + 1;
    if (!calm) snd('dice', undefined, undefined, 1 - KNOCK[p][1] * 0.22);
  }
  if (a >= FIRST && a < DICE_ROLL && !b.classList.contains('wait') && !calm) {
    b.classList.add('wait');
    title.textContent = `${G.players[1 - late] === me ? 'You have' : `${personName(G.players[1 - late])} has`} ${t.r[2 - late]} …`;
    snd('drum');
  }
  if (a >= DICE_ROLL && !b.classList.contains('end')) {
    b.classList.add('end');
    const hi = Math.max(t.r[1], t.r[2]),
      lo = Math.min(t.r[1], t.r[2]);
    title.textContent = `${who === me ? 'You win' : `${name} wins`}: ${hi} beats ${lo}!`;
    small.textContent =
      who === me
        ? `${cardName(c)} is yours. ${personName(mateOf())} picks another card.`
        : 'Pick another card.';
    snd(who === me ? 'dicewin' : 'dicelose');
  }
}
