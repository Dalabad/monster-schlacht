import { heroOf } from '../config/heroLooks.js';
import { COL } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { hero, nick } from '../core/settings.js';
import { Net } from '../net/Net.js';
import { pv } from '../render/drawFoes.js';
import { cam } from '../render/scene.js';
import { fxc, vh, vw } from '../render/viewport.js';
import { mySeat, stage } from './menu.js';

/* the badges stand below the feet, but never behind the panel, over the edge of the screen or over each other */
function placeBadges() {
  const b = $('rdy'),
    on = !!stage.mates.length && !!$('pl');
  if (b.hidden === on) b.hidden = !on;
  if (!on) return;
  const p = $('pick').getBoundingClientRect(),
    side = vw - p.right > 210,
    L = side ? p.right + 6 : 6,
    floor = side ? vh : p.top,
    all = [
      [$('rme'), stage.r],
      ...[...document.querySelectorAll('.rit')]
        .slice(0, stage.mates.length)
        .map((e, k) => [e.firstElementChild, stage.mates[k].r]),
    ],
    cell = (vw - 6 - L) / all.length;
  all.forEach(([e, r], k) => {
    const low = stage.tight && k % 2,
      from = stage.tight ? L + 3 : L + cell * k + (k ? 3 : 0),
      to = stage.tight ? vw - 6 : L + cell * (k + 1) - 3;
    pv.copy(r.root.position);
    pv.y -= 0.12;
    pv.project(cam);
    const w = e.offsetWidth / 2,
      h = e.offsetHeight;
    e.style.transform = `translate(${Math.round(clamp(((pv.x + 1) / 2) * vw, from + w, Math.max(from + w, to - w)) - w)}px,${Math.round(stage.tight ? Math.min(vh * 0.72, floor - 2 * h - 14) + (low ? h + 6 : 0) : Math.min(((1 - pv.y) / 2) * vh + 8, floor - h - 6))}px)`;
  });
}

/* names over the heroes in the lobby */
export function names() {
  if (!Net.room && !names.on) return;
  fxc.clearRect(0, 0, vw, vh);
  names.on = !!Net.room;
  if (!Net.room || !$('lead').hidden || !$('myst').hidden || !$('opts').hidden) {
    $('rdy').hidden = true;
    return;
  }
  cam.updateMatrixWorld();
  fxc.textAlign = 'center';
  fxc.lineJoin = 'round';
  placeBadges();
  let nr = 0;
  const k = [1, 1, 1, 0.85, 0.72][stage.mates.length + 1];
  for (const [r, id, who, c] of [
    [stage.r, hero, nick || 'You', COL[mySeat()]],
    ...stage.mates.map((m) => [m.r, m.id, m.q.nick || 'Your friend', COL[m.q.i]]),
  ]) {
    pv.copy(r.root.position);
    pv.y += 2.05;
    pv.project(cam);
    if (pv.z >= 1) continue;
    const x = ((pv.x + 1) / 2) * vw,
      y = ((1 - pv.y) / 2) * vh - (stage.tight && nr % 2 ? 44 : 0),
      most = stage.tight ? 104 : 220;
    nr++;
    fxc.strokeStyle = '#0b2530';
    fxc.lineWidth = 6;
    fxc.fillStyle = c;
    fxc.font = `900 ${Math.round(30 * k)}px "Londrina Solid",Impact,sans-serif`;
    fxc.strokeText(heroOf(id).name, x, y);
    fxc.fillText(heroOf(id).name, x, y);
    fxc.font = `700 ${k < 1 ? 13 : 15}px Karla,sans-serif`;
    fxc.lineWidth = 4;
    fxc.fillStyle = '#fff';
    fxc.strokeText(who, x, y + 18, most);
    fxc.fillText(who, x, y + 18, most);
  }
}
