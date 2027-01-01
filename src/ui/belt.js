import { DROPS } from '../config/drops.js';
import { heroOf } from '../config/heroLooks.js';
import { STATS, UP_CAP, UP_NAME, statValue, upList } from '../config/upgrades.js';
import { WEAPONS } from '../config/weapons.js';
import { COL } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { G, me } from '../core/state.js';
import { icon, portrait } from '../render/icons.js';
import { duoMates } from '../systems/duo.js';
import { canPress, useAt } from '../systems/interact.js';
import { mates } from '../systems/team.js';
import { pressPower } from '../systems/teamAttack.js';

/* The belt at the bottom of the screen: weapons on the left, the hero with health, XP and team attack in the middle, stats on the right */

const ATTACK = ['dmg', 'rate', 'area', 'multi', 'crit'],
  SURVIVE = ['hp', 'armor', 'regen', 'leech'],
  BOOST_ICON = { fury: 'dmg', swift: 'speed' };

const kindOf = (k) => (ATTACK.includes(k) ? 'attack' : SURVIVE.includes(k) ? 'survive' : 'other');

/* values that were on the belt before, so that a new one can show itself. null: nothing was shown yet in this run */
let seen = null,
  gearKey = '',
  friendKey = '',
  boostKey = '',
  powKey = '';

const pop = (id, value, next) => {
  next[id] = value;
  return seen && seen[id] !== value ? ' pop' : '';
};

const weaponSlot = (k, next) => {
  const u = me.u[k] || {},
    ups = Object.keys(UP_CAP).filter((s) => u[s]);
  return `<div class="slot${pop(k, JSON.stringify(u), next)}" data-w="${k}" title="${WEAPONS[k].name}${ups.length ? `: ${upList(k, u)}` : ''}"><div class="pic"><img src="${icon[k]}" alt="${WEAPONS[k].name}"></div><div class="ups">${ups
    .map(
      (s) =>
        `<span><img src="${icon[s]}" alt="${UP_NAME[s] || 'projectiles'}">${s === 'multi' ? `+${u[s]}` : `${u[s]}%`}</span>`,
    )
    .join('')}</div><div class="friends"></div></div>`;
};

const statTile = (k, next) =>
  `<div class="stat ${kindOf(k)}${pop(k, me.s[k], next)}" title="${STATS[k][0]}"><img src="${icon[k]}" alt="${STATS[k][0]}"><b>${statValue(k, me.s[k], '+').replace(' / s', '')}</b></div>`;

/* own weapons and stats. Stats keep the order of STATS, so each one stays in its place */
export function gear() {
  if (!G.t) {
    seen = null;
    gearKey = boostKey = powKey = '';
    $('face').src = portrait(me.id);
    for (const q of mates()) portrait(q.id); // photographed now, because it would stutter during the run
  }
  const key = JSON.stringify([me.w, me.u, me.s]);
  if (key === gearKey) return;
  gearKey = key;
  friendKey = '';
  const next = {};
  $('weapons').innerHTML = Object.keys(me.w)
    .map((k) => weaponSlot(k, next))
    .join('');
  $('tiles').innerHTML = Object.keys(STATS)
    .filter((k) => me.s[k])
    .map((k) => statTile(k, next))
    .join('');
  seen = next;
  drawFriends();
}

/* on a weapon: the friends who make a duo with it, grey while they are too far away */
function drawFriends() {
  const slots = [...$('weapons').children],
    friends = slots.map((e) => duoMates(e.dataset.w)),
    key = friends.map((l) => l.map(({ q, on }) => `${q.i}${on}`)).join('|');
  if (key === friendKey) return;
  friendKey = key;
  slots.forEach((e, i) => {
    e.querySelector('.friends').innerHTML = friends[i]
      .map(
        ({ q, on }) =>
          `<img class="${on ? '' : 'far'}" style="--c:${COL[q.i]}" src="${portrait(q.id)}" alt="Duo with ${heroOf(q.id).name}${on ? '' : ', too far away'}">`,
      )
      .join('');
  });
}

/* Fury and Swift: a ring that runs empty */
function drawBoosts() {
  const l = DROPS.filter((d) => d.time && me[d.id] > 0),
    b = $('boost'),
    key = l.map((d) => d.id).join();
  if (key !== boostKey) {
    boostKey = key;
    b.hidden = !l.length;
    b.innerHTML = l
      .map(
        (d) =>
          `<div style="--c:${d.c}" title="${d.name}"><img src="${icon[BOOST_ICON[d.id]]}" alt="${d.name}"></div>`,
      )
      .join('');
  }
  l.forEach((d, i) => b.children[i].style.setProperty('--u', `${Math.min(100, (me[d.id] / d.time) * 100)}%`));
}

/* the team attack: a ring that fills up, and who is still missing once somebody has pressed */
function drawPower() {
  const b = $('pow'),
    two = !!G.players[1],
    full = G.pow >= 1,
    L = mates(),
    m = L.find((q) => q.powT > 0),
    press = full && canPress() && useAt?.k === 'pow',
    key = [two, G.pow, m?.i, me.powT > 0, press].join();
  if (key === powKey) return;
  powKey = key;
  b.hidden = !two;
  if (!two) return;
  b.className = full ? 'full' : '';
  b.style.setProperty('--u', `${G.pow * 100}%`);
  b.setAttribute('aria-label', full ? 'Team attack, ready' : `Team attack, ${Math.floor(G.pow * 100)}% full`);
  b.querySelector('kbd').hidden = !press;
  const s = b.querySelector('small');
  s.textContent = !full
    ? ''
    : m
      ? `${heroOf(m.id).name} is ready!`
      : me.powT > 0
        ? `Waiting for ${L.length > 1 ? 'the others' : heroOf(L[0].id).name}`
        : '';
  s.hidden = !s.textContent;
}

export function drawBelt() {
  gear();
  drawFriends();
  drawBoosts();
  drawPower();
}

/* event listeners, called once by main.js */
export function initBelt() {
  $('pow').onclick = () => {
    if (G?.pow >= 1 && !(me.powT > 0) && canPress()) pressPower();
  };
}
