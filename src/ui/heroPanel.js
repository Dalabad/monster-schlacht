import { ENEMIES } from '../config/enemies.js';
import { heroOf } from '../config/heroLooks.js';
import { STATS } from '../config/upgrades.js';
import { WEAPONS } from '../config/weapons.js';
import { me } from '../core/state.js';
import { st } from '../entities/player.js';
import { icon, photo, portrait } from '../render/icons.js';
import { TALLY, painOf } from '../systems/tally.js';
import { statNow, upChips } from './deckView.js';
import { short } from './statistics.js';

/* one hero's panel on the end screen: weapons, monsters and stats */

const whole = (v) => Math.round(v).toLocaleString('en'),
  most = (o, n) =>
    Object.entries(o || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, n),
  foeName = (k) => ENEMIES.find((e) => e.id === k)?.name || 'Other';

const did = (p, k) => p.by?.[k] || [0, 0];

function weaponRows(p) {
  const own = Object.keys(p.w).sort((a, b) => did(p, b)[1] - did(p, a)[1]),
    rest = Object.keys(p.by || {}).filter((k) => !p.w[k] && did(p, k)[1] >= 1),
    top = Math.max(1, ...own.map((k) => did(p, k)[1]));
  const row = (k) => {
    const [kills, damage] = did(p, k);
    return `<div class="arm"><span class="pic"><img src="${icon[k]}" alt=""></span><div><p><b>${WEAPONS[k].name}</b><span><b>${whole(kills)}</b> kills</span><span><b>${short(damage)}</b> damage</span></p><i><u style="width:${(damage / top) * 100}%"></u></i>${p.u[k] ? upChips(k, p.u[k]) : ''}</div></div>`;
  };
  const other = (k) =>
    `<span><em style="background:${TALLY[k]?.[1] || '#fff'}"></em>${TALLY[k]?.[0] || WEAPONS[k]?.name} <b>${short(did(p, k)[1])}</b></span>`;
  return `<div class="loads">${own.map(row).join('')}</div>${rest.length ? `<p class="more">${rest.map(other).join('')}</p>` : ''}`;
}

function monsters(p) {
  const prey = most(p.slain, 6),
    pain = most(painOf(p), 4),
    sum = Math.max(1, p.taken || 0);
  return `${prey.length ? `<div class="foebox"><h4>Defeated</h4><div class="prey">${prey.map(([k, n]) => `<span title="${foeName(k)}">${photo('foe-' + k)}<b>${whole(n)}</b></span>`).join('')}</div></div>` : ''}<div class="foebox"><h4>What hurt ${p === me ? 'you' : 'them'}<b>${whole(p.taken || 0)}</b></h4><div class="pain">${
    pain
      .map(([k, n]) => {
        const part = Math.min(100, Math.round((n / sum) * 100));
        return `<span style="--v:${part}%" title="${foeName(k)}: ${whole(n)}">${photo('foe-' + k)}<b>${part}%</b></span>`;
      })
      .join('') || '<span class="calm">Nothing at all</span>'
  }</div></div>`;
}

const traits = (p) =>
  `<div class="traitbox"><h4>Stats</h4><div class="traits">${
    Object.keys(STATS)
      .filter((k) => st(p, k))
      .map(
        (k) =>
          `<span><img src="${icon[k]}" alt=""><span><b>${statNow(k, st(p, k), p)}</b><small>${STATS[k][0]}</small></span></span>`,
      )
      .join('') || '<small>No upgrades yet</small>'
  }</div></div>`;

export const heroPanel = (p, n, first) =>
  `<section class="hero${Object.keys(p.w).length > 3 ? ' full' : ''}" style="--c:var(--p${p.i + 1});--n:${n}"><div><div class="who"><img class="face" src="${portrait(p.id)}" alt=""><div><div class="nm"><h3>${heroOf(p.id).name}</h3><small>${p === me ? 'You' : 'Partner'}</small>${first ? '<span class="best">Most points</span>' : ''}</div><div class="num"><span><b>${whole(p.kills)}</b> kills</span><span><b>${whole(p.pts)}</b> points</span></div></div></div><div class="fight">${weaponRows(p)}</div>${monsters(p)}${traits(p)}</div></section>`;
