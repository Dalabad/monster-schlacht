import { calm } from '../core/dom.js';
import { PI, clamp } from '../core/math.js';
import { fxc, vh } from '../render/viewport.js';

/* the number of a hit: small and light, it hops up and falls to the side. A critical hit is the same in gold and a little larger. q: place on the screen */
const HITFONT = '"Londrina Solid",Impact,sans-serif';

export function hitNumber(n, q) {
  const u = 1 - n.l / n.L,
    small = vh < 480 ? 0.7 : 1,
    text = n.t >= 10000 ? (n.t / 1000).toFixed(n.t < 1e5 ? 1 : 0) + 'k' : '' + n.t;
  fxc.save();
  fxc.lineJoin = 'round';
  fxc.textBaseline = 'middle';
  if (n.hit === 3) {
    /* a hero is hurt: red with a white rim, it jumps out and drops */
    const k = calm ? 1 : u < 0.12 ? 2 - (u / 0.12) * 0.9 : 1.1 - Math.min(0.1, u - 0.12),
      size = Math.round((n.own ? 46 : 28) * small);
    fxc.translate(
      q[0] + n.side * 30 * u * small,
      q[1] + (-46 * Math.sin((Math.min(1, u * 1.6) * PI) / 2) + 60 * Math.max(0, u - 0.5) ** 2) * small,
    );
    fxc.scale(k, k);
    fxc.globalAlpha = clamp((1 - u) * 3, 0, 1);
    fxc.font = `900 ${size}px ${HITFONT}`;
    fxc.lineWidth = size * 0.34;
    fxc.strokeStyle = '#3a0510';
    fxc.strokeText(text, 0, 2);
    fxc.lineWidth = size * 0.17;
    fxc.strokeStyle = '#fff';
    fxc.strokeText(text, 0, 0);
    fxc.fillStyle = '#f01f38';
    fxc.fillText(text, 0, 0);
    fxc.restore();
    return;
  }
  const crit = n.hit === 2;
  fxc.translate(q[0] + n.side * 26 * u * small, q[1] + (-70 * u + 78 * u * u) * small);
  fxc.globalAlpha = clamp((1 - u) * 2.6, 0, crit ? 1 : 0.92);
  fxc.font = `900 ${Math.round((crit ? 24 : 19) * small)}px ${HITFONT}`;
  fxc.lineWidth = crit ? 4.5 : 3.5;
  fxc.strokeStyle = '#0b2530';
  fxc.strokeText(text, 0, 0);
  fxc.fillStyle = n.c || (crit ? '#ffc928' : '#eaf6f8');
  fxc.fillText(text, 0, 0);
  fxc.restore();
}
