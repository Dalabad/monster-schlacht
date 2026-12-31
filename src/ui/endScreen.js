import { ENEMIES, FIR, GRIM } from '../config/enemies.js';
import { heroOf } from '../config/heroLooks.js';
import { SLOTS, SLOT_COST, acornsFor } from '../config/progress.js';
import { RUN_TIME } from '../config/rules.js';
import { STATS } from '../config/upgrades.js';
import { WEAPONS } from '../config/weapons.js';
import { $ } from '../core/dom.js';
import { bits, clockText } from '../core/format.js';
import { acorns, best, bestEasy, bestHard, slots } from '../core/settings.js';
import { G, me } from '../core/state.js';
import { st } from '../entities/player.js';
import { icon, portrait } from '../render/icons.js';
import { statNow, upChips } from './deckView.js';
import { battle, totTiles } from './statistics.js';
import { map } from '../world/activeMap.js';

export function endScreen(won, rec) {
  $('end').className = 'over ' + (won ? 'won' : 'lost');
  $('et').textContent = won
    ? `${ENEMIES[G.stage % 2 ? GRIM : FIR].name} has fallen`
    : G.stage
      ? `Valley ${G.stage + 1} wins`
      : 'The forest wins';
  $('es').textContent = won
    ? G.stage
      ? `${G.stage + 1} valleys can sleep in peace again.`
      : 'The valley can sleep in peace again.'
    : G.stage
      ? `You saved ${G.stage === 1 ? 'one valley' : G.stage + ' valleys'}, and that counts as a victory.`
      : G.t < RUN_TIME && !G.rung
        ? 'The Hollow Fir was still asleep.'
        : 'You made it to the Hollow Fir. So close!';
  $('leaves').innerHTML = Array.from(
    { length: 18 },
    (_, i) =>
      `<i style="left:${(i * 37 + 9) % 100}%;--d:${(-i * 1.37).toFixed(2)}s;--t:${7 + (i % 5)}s;--z:${8 + ((i * 5) % 9)}px"></i>`,
  ).join('');
  $('sum').innerHTML = [
    [
      G.hard ? 'Time, hard' : G.easy ? 'Time, easy' : 'Time',
      clockText(G.t),
      rec ? 'New best' : `Best ${clockText(G.hard ? bestHard : G.easy ? bestEasy : best)}`,
      G.stage || G.rung ? 0 : G.t / RUN_TIME, // how far it was to the boss
    ],
    ['Level', G.lvl, ''],
    ['Nests', bits(G.cleared), `of ${map.places.nest.length}`, bits(G.cleared) / map.places.nest.length],
  ]
    .map(
      ([k, v, x, part]) =>
        `<div${x === 'New best' ? ' class="rec"' : ''}><small>${k}</small><b>${v}</b><small>${x}</small>${part ? `<i class="mw"><u style="width:${Math.min(1, part) * 100}%"></u></i>` : ''}</div>`,
    )
    .join('');
  {
    const cost = SLOT_COST[slots - SLOTS],
      was = acorns - G.acorns;
    $('sum').insertAdjacentHTML(
      'beforeend',
      `<div class="nutbox"><i class="nut"></i><p><b>+${G.acorns}</b> golden acorns${won ? ` <small>${acornsFor(0, true, G.hard, G.easy)} of them for the win</small>` : ''}</p>${cost ? `<div class="nb"><i style="--a:${Math.min(1, was / cost) * 100}%;--b:${Math.min(1, acorns / cost) * 100}%"></i></div><small>${acorns >= cost ? `Weapon slot ${slots + 1} is ready to unlock` : `${acorns} of ${cost} for weapon slot ${slots + 1}`}</small>` : `<small>${acorns} in total</small>`}</div>`,
    );
  }
  $('tots').innerHTML = totTiles();
  $('end').classList.remove('stats');
  $('eswap').textContent = 'Show the stats';
  const top = Math.max(...G.players.map((p) => p.pts)),
    duo = G.players.length > 1;
  $('who').className = G.players.length > 2 ? 'many' : '';
  $('who').style.setProperty('--k', G.players.length);
  $('who').innerHTML = [me, ...G.players.filter((p) => p !== me)]
    .map(
      (p, i) =>
        `<div class="hero" style="--c:var(--p${p.i + 1});--n:${i}"><img class="face" src="${portrait(p.id)}" alt=""><div class="nm"><h3>${heroOf(p.id).name}</h3><small>${p === me ? 'You' : 'Partner'}</small>${duo && top && p.pts === top ? '<span class="best">Most points</span>' : ''}</div><div class="num"><span><b>${p.kills}</b> kills</span><span><b>${p.pts}</b> points</span></div><div class="kit"><div class="arm"><b>Weapons</b>${Object.keys(
          p.w,
        )
          .map(
            (k) =>
              `<img src="${icon[k]}" alt="${WEAPONS[k].name}" title="${WEAPONS[k].name}">${p.u[k] ? upChips(k, p.u[k]) : ''}`,
          )
          .join('')}</div>${battle(p)}<ul>${Object.keys(STATS)
          .map(
            (k) =>
              `<li class="${st(p, k) ? 'has' : ''}"><img src="${icon[k]}" alt=""><span>${STATS[k][0]}</span><b>${statNow(k, st(p, k), p)}</b></li>`,
          )
          .join('')}</ul></div></div>`,
    )
    .join('');
}
