import { heroOf } from '../config/heroLooks.js';
import { COL } from '../core/constants.js';
import { grab, keys } from '../core/controls.js';
import { $ } from '../core/dom.js';
import { bits, clockText } from '../core/format.js';
import { C, setGrabOnUp } from '../core/input.js';
import { leaveRun } from '../core/run.js';
import { G, me } from '../core/state.js';
import { portrait } from '../render/icons.js';
import { purse } from '../systems/economy.js';
import { deck } from './deck.js';
import { keysText } from './keyHints.js';
import { drawPauseSlots } from './weaponSlots.js';
import { drawMap, largePic, signImg, wideMap } from './minimap.js';
import { map } from '../world/activeMap.js';

function drawPause() {
  wideMap(false);
  drawMap($('big'), largePic());
  const P = map.places,
    row = (c, t, n, all) =>
      `<li class="${n >= all ? 'full' : ''}"><img src="${signImg(c)}" alt="">${t}<b>${n} / ${all}</b></li>`;
  $('pface').src = portrait(me.id);
  $('pface').style.setProperty('--c', COL[me.i]);
  $('pwho').textContent =
    `${heroOf(me.id).name}, ${G.stage ? `valley ${G.stage + 1}, ` : ''}level ${G.lvl}${G.hard ? ', hard' : G.easy ? ', easy' : ''}`;
  $('pboth').hidden = G.mode !== 'host' && G.mode !== 'guest';
  $('pnum').innerHTML = [
    [G.t < G.bossAt ? clockText(G.bossAt - G.t) : 'Now', 'until the boss'],
    [me.kills, 'kills'],
    [me.pts, 'points'],
    [purse(me), 'coins'],
  ]
    .map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`)
    .join('');
  drawPauseSlots();
  $('legend').innerHTML =
    row('nest', 'Nests destroyed', bits(G.cleared), P.nest.length) +
    row('chest', 'Chests opened', bits(G.chests), P.chest.length) +
    row('shrine', 'Shrines charged', bits(G.shrines), P.shrine.length) +
    row('magnet', 'Suction machines used', bits(G.mags), P.magnet.length) +
    row('royal', 'Golden chests opened', bits(G.open), map.peaks.length) +
    `<li><img src="${signImg('shop')}" alt="">Traders<b>${P.shop.length}</b></li>`;
}

/* not while cards, a question or the way to the next valley already hold the game */
export const mayPause = () => G && !deck && !G.team && !G.ask && !G.moving && !G.over && $('stop').hidden;

export function pause(esc) {
  if (!G || G.over) return;
  const s = $('stop');
  s.hidden = !s.hidden;
  if (!s.hidden) {
    document.exitPointerLock?.();
    keysText();
    drawPause();
    $('resume').focus();
    for (const k in keys) keys[k] = 0;
  } else {
    C.focus({ preventScroll: true });
    if (esc === true)
      setGrabOnUp(
        true,
      ); /* Escape is still down and would free the mouse again at once, which opens this menu again */
    else grab();
  }
}

/* event listeners and first texts, called once by main.js */
export function initPause() {
  $('pause').onclick = $('resume').onclick = pause;
  $('quit').onclick = $('again').onclick = leaveRun;
}
