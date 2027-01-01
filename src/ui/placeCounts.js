import { $ } from '../core/dom.js';
import { bits } from '../core/format.js';
import { showCounts } from '../core/settings.js';
import { G } from '../core/state.js';
import { vh, vw } from '../render/viewport.js';
import { map } from '../world/activeMap.js';
import { signImg } from './minimap.js';
import { edge } from './screenEdge.js';

/* How many nests, chests and so on of the valley are done: in the pause menu, and as a setting also below the small map. */
const row = (sign, name, n, all) =>
  `<li class="${n >= all ? 'full' : ''}"><img src="${signImg(sign)}" alt=""><span>${name}</span><b>${n} / ${all}</b></li>`;

export function countRows() {
  const P = map.places;
  return (
    row('nest', 'Nests destroyed', bits(G.cleared), P.nest.length) +
    row('chest', 'Chests opened', bits(G.chests), P.chest.length) +
    row('shrine', 'Shrines charged', bits(G.shrines), P.shrine.length) +
    row('magnet', 'Suction machines used', bits(G.mags), P.magnet.length) +
    row('royal', 'Golden chests opened', bits(G.open), map.peaks.length) +
    `<li><img src="${signImg('shop')}" alt=""><span>Traders</span><b>${P.shop.length}</b></li>`
  );
}

/* what stands below the map on the right: the stats, and on touch screens the jump button and the camera joystick */
const BELOW = ['tiles', 'jump', 'look'],
  GAP = 2;

const fits = () => {
  const end = $('btns').getBoundingClientRect().bottom + GAP;
  return BELOW.every((id) => {
    const r = $(id).getBoundingClientRect();
    return !r.height || r.top >= end;
  });
};

let rowsKey = '',
  placeKey = '';

/* with names where there is room, otherwise only signs and numbers, and nothing if even they would cover something. Phones never show it, see belt.css. */
export function drawCounts() {
  const l = $('counts');
  if (!showCounts) {
    l.hidden = true;
    rowsKey = placeKey = '';
    return;
  }
  const rows = [G.cleared, G.chests, G.shrines, G.mags, G.open, G.stage, map.places.nest.length].join();
  if (rows !== rowsKey) {
    rowsKey = rows;
    l.innerHTML = countRows();
  }
  const place = [vw, vh, edge, $('tiles').childElementCount].join();
  if (place === placeKey) return;
  placeKey = place;
  l.hidden = false;
  l.className = '';
  if (fits()) return;
  l.className = 'small';
  l.hidden = !fits();
}
