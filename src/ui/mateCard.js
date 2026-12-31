import { snd } from '../audio/playback.js';
import { heroOf } from '../config/heroLooks.js';
import { SHIELD } from '../config/team.js';
import { COL } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { personName, safeText } from '../core/format.js';
import { G } from '../core/state.js';
import { portrait } from '../render/icons.js';
import { mates } from '../systems/team.js';
import { asFor, heldBy, isOwn, online } from '../systems/teamDraft.js';
import { deck } from './deck.js';
import { cardName } from './deckView.js';
import { setMsgT } from './message.js';
import { shop } from './shop.js';

/* what the online partner is doing while the game waits: pause, card, shop or nothing */
export const mateDoes = (m) => {
  return !G || !m || m.kind !== 'net' || G.over
    ? ''
    : m.paused
      ? 'pause'
      : G.team
        ? heldBy(m.i) >= 0
          ? 'set'
          : 'card'
        : m.picking === 2
          ? 'shop'
          : '';
};

export const DOES = {
  set: ['has chosen a card', '', 'Chosen'],
  pause: ['paused the game', 'The game goes on when they come back.', 'Paused'],
  card: ['is choosing a card', 'The game goes on after their choice.', 'Choosing'],
  shop: ['is shopping at the trader', 'The game goes on after their visit.', 'Trader'],
};

export let mateWas = '';

export function mateCard() {
  const M = mates(),
    many = M.length > 1,
    left = many && G.team ? M.filter((p) => heldBy(p.i) < 0).length : 0,
    m = many ? M.find((p) => mateDoes(p) === 'pause') || M.find((p) => mateDoes(p) === 'shop') || M[0] : M[0],
    bot1 = m?.kind === 'bot' && !!G.team && !!deck,
    took = G.team && m ? heldBy(m.i) : -1,
    d =
      many && G.team && mateDoes(m) !== 'pause'
        ? left
          ? 'card'
          : 'set'
        : bot1
          ? took >= 0
            ? 'set'
            : 'card'
          : mateDoes(m),
    mine = !!deck || !$('stop').hidden,
    big = d === 'pause' && !mine,
    key =
      d +
      big +
      mine +
      m?.id +
      took +
      left +
      (many && G.team ? M.map((p) => +(heldBy(p.i) >= 0)).join('') : '') +
      (G.team?.n || 0);
  $('mate').hidden = !big;
  if (big) {
    $('msg').hidden = true;
    setMsgT(0);
  }
  if (big && d !== 'pause') $('mate').querySelector('.tm i').style.width = m.left * 100 + '%';
  if (key === mateWas) return;
  mateWas = key;
  const look = d === 'card' ? 'choosing' : d /* .card is the look of an upgrade card */,
    name = m ? heroOf(m.id).name : '',
    net = online();
  if (big) {
    const b = $('mate');
    b.className = look;
    b.style.setProperty('--c', COL[m.i]);
    b.querySelector('img').src = portrait(m.id);
    b.querySelector('b').textContent = `${name} ${DOES[d][0]}`;
    b.querySelector('span').textContent = DOES[d][1];
    snd('mate');
  }
  for (const e of document.querySelectorAll('.mstat')) {
    e.hidden = !(net || bot1) || !mine;
    e.style.setProperty('--c', COL[m?.i || 0]);
    e.className = 'mstat ' + (many && G.team && d !== 'pause' ? 'each' : look);
    e.innerHTML = `<i class="ic"></i>${
      many && G.team && d !== 'pause'
        ? M.map((p) => {
            const ok = heldBy(p.i) >= 0;
            return `<span class="who1${ok ? ' ok' : ''}" style="--c:${COL[p.i]}"><img src="${portrait(p.id)}" alt=""><span><b>${safeText(personName(p))}</b><small>${ok ? '✓ Has chosen' : 'Still choosing'}</small></span></span>`;
          }).join('')
        : d === 'set' && G.team
          ? `${name} chose ${isOwn(G.team.c[took]) ? 'a card of their own' : cardName(asFor(m, G.team.c[took]))}`
          : bot1
            ? `${name} waits for your choice`
            : d
              ? `${name} ${DOES[d][0]}${d === 'pause' || d === 'set' ? '' : ' too'}`
              : shop
                ? `The game goes on. You are safe here for ${SHIELD} s`
                : many
                  ? 'The others wait for you'
                  : `${name} is ready and waits for you`
    }`;
  }
}

export function setMateWas(value) {
  return (mateWas = value);
}
