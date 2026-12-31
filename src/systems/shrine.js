import { snd } from '../audio/playback.js';
import { heroOf } from '../config/heroLooks.js';
import { SHRINE_TIME } from '../config/places.js';
import { $ } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { G, me } from '../core/state.js';
import { up } from '../entities/player.js';
import { plateOf } from './revive.js';
import { map } from '../world/activeMap.js';
import { CHEST_TIME } from '../world/openChest.js';

/* p.act: 'r' while a hero revives the partner. It starts with E and ends when they step away. */
export const shrineTeam = (o) => G.players.filter((p) => up(p) && Math.hypot(p.x - o.x, p.z - o.z) < 3.4);

/* the bar that shows how long a shrine must still be held */
let shrineLast = -1;

export function shrineBar() {
  const g = map.peaks.find(
    (c, i) => !(G.open & (1 << i)) && Math.hypot(c.t.x - me.x, c.t.z - me.z) < 9 && (c.on || c.hold > 0.05),
  );
  $('shr').classList.toggle('gold', !!g);
  if (g && !G.over) {
    const b = $('shr'),
      u = clamp((g.hold || 0) / CHEST_TIME(), 0, 1),
      solo = G.mode === 'solo',
      here = plateOf(g, me);
    b.hidden = false;
    b.className = 'gold';
    b.querySelector('i').style.width = u * 100 + '%';
    b.querySelector('span').textContent =
      solo || g.on > 1 || u > 0.02 ? Math.floor(u * 100) + '%' : `${g.on} of 2`;
    b.querySelector('b').textContent =
      solo || g.on > 1
        ? 'The chest is waking up'
        : here
          ? 'The other plate needs a partner'
          : g.on
            ? 'Step on the other plate'
            : 'Back onto the plates!';
    return;
  }
  const P = map.places.shrine,
    i = P.findIndex(
      (o, k) =>
        !(G.shrines & (1 << k)) &&
        Math.hypot(o.x - me.x, o.z - me.z) < 26 &&
        (G.charge[k] > 0.05 || shrineTeam(o).includes(me)),
    ),
    box = $('shr');
  box.hidden = i < 0 || G.over;
  if (i < 0) {
    shrineLast = -1;
    return;
  }
  const t = shrineTeam(P[i]),
    u = clamp(G.charge[i] / SHRINE_TIME, 0, 1),
    left = Math.ceil((SHRINE_TIME - G.charge[i]) / Math.max(1, t.length));
  box.className = t.length ? '' : 'lost';
  box.querySelector('i').style.width = u * 100 + '%';
  box.querySelector('b').textContent = !t.length
    ? 'Go back into the circle!'
    : t.includes(me)
      ? `Hold the shrine: ${left} s`
      : `${heroOf(t[0].id).name} holds the shrine: ${left} s`;
  box.querySelector('span').textContent = Math.floor(u * 100) + '%';
  if (t.length && left !== shrineLast) {
    if (shrineLast > 0) snd('count', null, null, u);
    shrineLast = left;
  }
}
