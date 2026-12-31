import { clamp } from '../core/math.js';
import { G, me } from '../core/state.js';
import { fxc, vh } from '../render/viewport.js';
import { short } from './statistics.js';

/* health of the big monsters nearby: a bar with "left / full" in it. Nests have their own bar, the boss has the big one at the top. */
export function foeBars(at) {
  const k = vh < 480 ? 0.8 : 1,
    near = [];
  for (const f of G.foes) {
    if (f.dead || f.d.sc < 1.9 || f.d.core || f.d.boss) continue;
    const l = Math.hypot(f.x - me.x, f.z - me.z);
    if (l < 24) near.push([l, f]);
  }
  near.sort((a, b) => a[0] - b[0]);
  near.length = Math.min(near.length, 20);
  fxc.save();
  fxc.textBaseline = 'middle';
  fxc.font = `700 ${Math.round(11 * k)}px Karla,sans-serif`;
  for (const [l, f] of near.reverse()) {
    const q = at(f.x, f.y + (f.d.fly || 0) + 1.75 * f.sc * (f.d.elite ? 1.1 : 1), f.z);
    if (!q) continue;
    const t = `${short(Math.max(1, Math.ceil(f.hp)))} / ${short(Math.ceil(f.max))}`,
      H = 14 * k,
      w = Math.max(44 * k, fxc.measureText(t).width + 10 * k),
      x = Math.round(q[0] - w / 2),
      y = Math.round(q[1] - H);
    fxc.globalAlpha = clamp((26 - l) / 6, 0.35, 1);
    fxc.fillStyle = '#0b2530';
    fxc.fillRect(x - 1.5, y - 1.5, w + 3, H + 3);
    fxc.fillStyle = '#4a1c22';
    fxc.fillRect(x, y, w, H);
    fxc.fillStyle = f.d.elite ? '#c77a12' : '#d8392f';
    fxc.fillRect(x, y, w * clamp(f.hp / f.max, 0, 1), H);
    fxc.fillStyle = '#fff';
    fxc.fillText(t, q[0], y + H / 2 + 0.5);
  }
  fxc.restore();
}
