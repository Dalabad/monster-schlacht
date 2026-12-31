import { heroOf } from '../config/heroLooks.js';
import { HERO_STATS } from '../config/heroes.js';
import { DUOS } from '../config/team.js';
import {
  AREA_HELP,
  CAP,
  MAX_WEAPONS,
  RARE,
  STATS,
  STAT_HELP,
  UP_CAP,
  UP_NAME,
  WHY,
  statValue,
  upList,
  upText,
} from '../config/upgrades.js';
import { WEAPONS } from '../config/weapons.js';
import { COL } from '../core/constants.js';
import { mouse } from '../core/controls.js';
import { $ } from '../core/dom.js';
import { personName } from '../core/format.js';
import { G, me } from '../core/state.js';
import { maxHp, st } from '../entities/player.js';
import { icon, portrait } from '../render/icons.js';
import { barred, canArm } from '../systems/cards.js';
import { full, price, purse } from '../systems/economy.js';
import { asFor, canUse, heldBy, isOwn, mateOf } from '../systems/teamDraft.js';
import { deck } from './deck.js';
import { DICE_ROLL, rollAge, wonBy } from './diceRoll.js';
import { drawStall, shop } from './shop.js';

export const cardName = (c) =>
    c.heal ? 'Warm soup' : c.t === 'w' || c.t === 'u' ? WEAPONS[c.k].name : STATS[c.k][0],
  statNow = (k, n, p = me) => statValue(k, n + (k === 'hp' ? HERO_STATS[p.id].hp : k === 'crit' ? 5 : 0));
const statAfter = (p, c) => Math.min(CAP[c.k] || 999, st(p, c.k) + c.n);

export let picked = null;

/* what a weapon has gained, short: the picture of each stat with its number */
export const upChips = (k, u) =>
  `<span class="ups" title="${upList(k, u)}">${Object.keys(UP_CAP)
    .filter((s) => u[s])
    .map(
      (s) =>
        `<span><img src="${icon[s]}" alt="${UP_NAME[s] || 'projectiles'}">+${u[s]}${s === 'multi' ? '' : '%'}</span>`,
    )
    .join('')}</span>`;

const upNow = (p, k, s, n) => {
    const a = p.u[k]?.[s] || 0,
      b = Math.min(UP_CAP[s], a + n);
    return s === 'multi' ? `+${a} → +${b}` : `+${a}% → +${b}%`;
  },
  wUp = (p, c) =>
    c.up.map(([s, n]) => `${s === 'multi' ? 'projectiles' : UP_NAME[s]} ${upNow(p, c.k, s, n)}`).join(', ');
export const upAll = (c) => c.up.map(([s, n]) => upText(c.k, s, n)).join(', '),
  cardGain = (c, p) =>
    c.t === 'w'
      ? 'New weapon'
      : c.t === 'u'
        ? `Weapon upgrade: ${wUp(p, c)}`
        : `${statValue(c.k, c.n, '+')} (${statNow(c.k, st(p, c.k), p)} → ${statNow(c.k, statAfter(p, c), p)})`,
  cls = (c) => (c.t === 'w' ? 'rw' : 'r' + c.r);

/* the duo weapon that this card would make possible for hero p */
const duoOf = (p, k) =>
    DUOS.find((D) => G.players.some((q) => q !== p && ((D.a === k && q.w[D.b]) || (D.b === k && q.w[D.a])))),
  duoTag = (c, p) => {
    const D = c.t === 'w' && canArm(p, c.k) && duoOf(p, c.k);
    return D ? `<span class="duo" style="--d:${D.c}"><b>Duo: ${D.name}</b>${D.text}</span>` : '';
  };

/* a new weapon that the partner already has: both heroes would then want the same upgrade cards */
const sameTag = (c) => {
  const q = mateOf();
  return c.t === 'w' && q?.w[c.k] && canArm(me, c.k)
    ? `<span class="duo same" style="--d:${COL[q.i]}"><b><img src="${portrait(q.id)}" alt="">${heroOf(q.id).name} has this</b>You would compete for its upgrades</span>`
    : '';
};

function cardBody(c) {
  const body = (text, big, small) =>
    `<small>${text}</small><b class="big2">${big}</b><div class="chg">${small}</div>`;
  if (c.heal) {
    const to = Math.min(maxHp(me), me.hp + maxHp(me) * 0.6);
    return body(
      'Restores 60% health',
      full(c) ? 'Not needed' : `+${Math.round(to - me.hp)} health`,
      full(c) ? 'Your health is full' : `${Math.ceil(me.hp)} → ${Math.round(to)}`,
    );
  }
  if (c.t === 'w')
    return (
      body(WEAPONS[c.k].text, 'New', `${WEAPONS[c.k].d} damage, every ${WEAPONS[c.k].cd} s`) +
      sameTag(c) +
      duoTag(c, me)
    );
  if (c.t === 'u')
    return body(
      c.up
        .map(([s]) =>
          s === 'dmg'
            ? 'Hits harder'
            : s === 'rate'
              ? 'Attacks faster'
              : s === 'multi'
                ? 'More at once'
                : AREA_HELP[c.k][0].toUpperCase() + AREA_HELP[c.k].slice(1),
        )
        .join('<br>'),
      c.up
        .map(([s, n]) =>
          s === 'multi'
            ? `+${n} <i>${upText(c.k, s, n).replace(/^\+\d+ /, '')}</i>`
            : `+${n}% <i>${UP_NAME[s]}</i>`,
        )
        .join('<br>'),
      c.up.map(([s, n]) => upNow(me, c.k, s, n)).join('<br>'),
    );
  const own = Object.keys(me.w).filter((k) => WEAPONS[k].more),
    grown = Object.keys(me.w).filter((k) => AREA_HELP[k]),
    help =
      c.k === 'multi' && own.length
        ? own.map((k) => `${WEAPONS[k].name}: ${WEAPONS[k].more.replace(/\d+/, c.n)}`).join('<br>')
        : c.k === 'area'
          ? grown.length
            ? grown.map((k) => `${WEAPONS[k].name}: ${AREA_HELP[k]}`).join('<br>')
            : 'Changes none of your weapons yet'
          : STAT_HELP[c.k];
  return body(
    help,
    statValue(c.k, c.n, '+'),
    `${statNow(c.k, st(me, c.k))} → ${statNow(c.k, statAfter(me, c))}`,
  );
}

// both players side by side; picked = { c: card, p: player who would get it }
export function drawStats() {
  const mate = mateOf(),
    P = mate && !shop ? [me, mate] : [me],
    c = picked?.c,
    to = picked?.p;
  $('stats').className = P.length > 1 ? 'two' : '';
  const arms = (p) => {
    const w = Object.keys(p.w),
      add = c?.t === 'w' && to === p && canArm(p, c.k) ? c.k : null;
    return `<div class="arms" style="--p:${COL[p.i]}"><b>${heroOf(p.id).name}${p === me ? ', you' : ''}</b><span>${Array.from(
      { length: MAX_WEAPONS },
      (_, i) => {
        const k = w[i] || (i === w.length && add),
          up = k && upList(k, p.u[k]),
          now = c?.t === 'u' && to === p && c.k === k;
        return k
          ? `<span class="wp${now ? ' now' : ''}"><img class="${w[i] ? '' : 'add'}" src="${icon[k]}" alt="${WEAPONS[k].name}" title="${WEAPONS[k].name}${up ? `: ${up}` : ''}">${up || now ? `<small>▲${new Set([...Object.keys(p.u[k] || {}), ...(now ? c.up.map((q) => q[0]) : [])]).size}</small>` : ''}</span>`
          : i >= p.slots
            ? '<i class="lock" title="Closed weapon slot"></i>'
            : '<i></i>';
      },
    ).join('')}</span></div>`;
  };
  $('stats').innerHTML =
    `${P.map(arms).join('')}<table><thead><tr><th>Stats</th>${P.map((p) => `<th style="color:${COL[p.i]}">${p === me ? 'You' : heroOf(p.id).name}</th>`).join('')}</tr></thead><tbody>${Object.keys(
      STATS,
    )
      .map((k) => {
        const on = c?.t === 's' && c.k === k;
        return `<tr class="${on ? 'on r' + c.r : P.some((p) => st(p, k)) ? '' : 'nil'}"><th><img src="${icon[k]}" alt="">${STATS[k][0]}</th>${P.map(
          (p) => {
            const up = on && to === p;
            return `<td class="${up ? 'up' : st(p, k) ? 'has' : ''}">${statNow(k, up ? statAfter(p, c) : st(p, k), p)}</td>`;
          },
        ).join('')}</tr>`;
      })
      .join('')}</tbody></table>`;
}

/* the draft for two in two groups: cards that both can take, and cards that only this player sees. keyed = the cards from left to right, for the number keys */
export let keyed = [];

const faces = (l) =>
  `<span class="gf">${l.map((p) => `<img src="${portrait(p.id)}" alt="" style="--p:${COL[p.i]}">`).join('')}</span>`;

function groups(html, mate) {
  const all = deck.map((c, i) => i),
    mineOnly = all.filter((i) => deck[i].alt),
    both = all.filter((i) => !deck[i].alt);
  keyed = [...both, ...mineOnly];
  const box = (cls, l, who, title, text) =>
    l.length
      ? `<section class="gp ${cls}" style="--n:${l.length};--p:${COL[me.i]}"><header>${faces(who)}<b>${title}</b><small>${text}</small></header>${l.map((i) => html[i]).join('')}</section>`
      : '';
  const his = heldBy(mate.i),
    away =
      his >= 0 &&
      isOwn(
        deck[his],
      ); /* the partner took a card that is not on this screen: say it where the player looks, on the shared cards */
  return (
    (away
      ? box(
          'both away',
          both,
          [mate],
          `${heroOf(mate.id).name} chose a card of their own`,
          'All shared cards are free for you',
        ).replace(`--p:${COL[me.i]}`, `--p:${COL[mate.i]}`)
      : box('both', both, [me, mate], 'Shared', `For you or ${heroOf(mate.id).name}: one hero per card`)) +
    box('own', mineOnly, [me], 'Only yours', `${heroOf(mate.id).name} cannot take these`)
  );
}

export function drawDeck(fresh) {
  const mate = shop ? null : mateOf(),
    t = shop ? null : G.team,
    broke = shop && deck.every((c) => c.sold || purse(me) < price(me, c)),
    nth = (i) => (t && mate ? deck.filter((c, j) => (!c.alt === !deck[i].alt ? j < i : !c.alt)).length : i),
    mine = t ? heldBy(me.i) : -1,
    his = t && mate ? heldBy(mate.i) : -1,
    name = mate && heroOf(mate.id).name,
    more = t ? (G.mode === 'guest' ? t.q || 0 : G.queue.length) : 0;
  $('cards').hidden = false;
  drawStall();
  $('ct').hidden = !!shop;
  if (t) $('ct').innerHTML = WHY[t.w] + (more ? ` <small>then ${more} more</small>` : '');
  $('leave').hidden = !shop;
  $('deck').className =
    (fresh ? 'fresh' : '') +
    (deck.length > 4 ? ' five' : deck.length > 3 ? ' four' : '') +
    (t && mate ? ' grouped' : '');
  keyed = deck.map((c, i) => i);
  const html = deck.map((c0, i) => {
    if (t && c0.solo && !c0.alt[me.i]) return '';
    const c = t ? asFor(me, c0) : c0,
      cm = mate && asFor(mate, c0),
      me1 = mine === i,
      own = !!(t && c0.alt),
      him = his === i && !own,
      no = t && !canUse(me, c),
      shut = t?.r && rollAge(t) >= DICE_ROLL && (wonBy(t) === me.i ? !me1 : i === t.r[0]);
    return `<div class="cd ${c.t === 'w' ? 'rw' : 'r' + (c.r || 0)}${c.heal ? ' meal' : ''}${c.sold ? ' sold' : ''}${him ? ' taken' : ''}" style="--i:${i}${mate ? `;--p:${COL[mate.i]}` : ''}"><button class="card${me1 ? ' mine' : ''}" data-c="${i}"${t ? ` aria-pressed="${me1}"` : ''}${(shop && (c.sold || full(c) || purse(me) < price(me, c))) || shut || no ? ' disabled' : ''}>${mouse ? `<kbd>${nth(i) + 1}</kbd>` : ''}${me1 ? '<span class="yours">Your choice</span>' : him ? `<span class="yours his">${name} chose this</span>` : ''}<span class="rar">${c.heal ? 'Meal' : c.t === 'w' ? 'Weapon' : RARE[c.r || 0].name + (c.t === 'u' ? ' upgrade' : '')}</span><span class="art ${c.t === 's' ? 'emblem' : c.t === 'u' ? 'better' : ''}"><img src="${icon[c.heal ? 'soup' : c.k]}" alt=""></span><h3>${cardName(c)}</h3>${cardBody(c)}${shop && !c.sold ? `<span class="cost${purse(me) < price(me, c) ? ' far' : ''}">${price(me, c)}<small>${purse(me) < price(me, c) ? `${price(me, c) - purse(me)} more needed` : 'coins'}</small></span>` : ''}${no && !him ? `<span class="cost">${barred(me, c.k) ? 'You switched this off' : c.t === 'w' ? 'No free slot' : 'Already at the maximum'}</span>` : ''}</button>${mate && !own ? `<span class="formate${canUse(mate, c0) ? '' : ' cant'}"><img src="${portrait(mate.id)}" alt=""><span><b>${name}${canUse(mate, c0) ? (cm.t === 'w' ? ' gets a new weapon' : cm.t === 'u' ? ' upgrades' : ' gets') : ' cannot take it'}</b>${canUse(mate, c0) ? (cm.t === 'w' ? '' : cm.t === 'u' ? wUp(mate, cm) : `${statNow(cm.k, st(mate, cm.k), mate)} → ${statNow(cm.k, statAfter(mate, cm), mate)}`) : cm.t === 'w' ? 'No free slot' : 'At the maximum'}</span>${duoTag(cm, mate)}</span>` : ''}</div>`;
  });
  $('deck').innerHTML = t && mate ? groups(html, mate) : html.join('');
  $('cn').textContent = shop
    ? broke
      ? 'Not enough coins for another card.'
      : 'Better goods cost more. Prices rise with your level and with each purchase.'
    : rollAge(t) < DICE_ROLL
      ? ''
      : mate
        ? mine < 0
          ? t.r
            ? `${personName(mate)} won the roll. Pick another card.`
            : mate.kind === 'bot'
              ? `You choose first, then ${name} takes one of the others.`
              : his >= 0
                ? isOwn(deck[his])
                  ? `${name} chose a card of their own.`
                  : `${name} chose ${cardName(asFor(mate, deck[his]))}. ${deck[his].alt ? 'You have another card in that place, so you can take yours.' : 'Take it too, and the dice decide.'}`
                : deck.some((c) => c.alt)
                  ? 'Take one card. If you both want the same shared card, the dice decide.'
                  : 'Each card can be taken only once. If you both want the same one, the dice decide.'
          : t.r && wonBy(t) === me.i
            ? `You won the roll. ${his < 0 ? `${personName(mate)} picks another card.` : ''}`
            : his < 0 && mate.kind === 'net'
              ? `Waiting for ${name}. You can still change your card.`
              : ''
        : t && mine >= 0 && G.players[1]
          ? 'Waiting for the others. You can still change your card.'
          : '';
  drawStats();
}

export function setPicked(value) {
  return (picked = value);
}
