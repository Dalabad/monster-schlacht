import { $, calm, touch } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { autoCam } from '../core/settings.js';
import { G, me, now } from '../core/state.js';
import { fxc, vh, vw } from '../render/viewport.js';
import { canPress, shopNear, useAt } from '../systems/interact.js';
import { mates } from '../systems/team.js';
import { map } from '../world/activeMap.js';

/* where the partner is: a sign over the head, or an arrow at the edge of the screen when out of view */
/* a key with an E above everything that can be used: small and pale from afar, large and bouncing where the key works */
export function keyCaps(at) {
  if (!canPress()) return;
  const P = map.places,
    l = [],
    add = (o, y, h, id) => {
      const d = Math.hypot(o.x - me.x, o.z - me.z);
      if (d < 15) l.push([d, o.x, y + h, o.z, useAt?.k === id || useAt?.k + useAt?.i === id]);
    };
  P.chest.forEach((c, i) => {
    if (!(G.chests & (1 << i))) add(c, c.t.y, 2.9, 'chest' + i);
  });
  P.magnet.forEach((c, i) => {
    if (!((G.mags | G.askMags) & (1 << i))) add(c, c.t.y, 3.5, 'magnet' + i);
  });
  P.shop.forEach((c) => add(c, c.t.y, 5.2, c === shopNear ? 'shop' : ''));
  if (me.act !== 'r')
    for (const m of mates())
      if (m.down) add(m, m.y, 2.6, Math.hypot(m.x - me.x, m.z - me.z) < 2.6 ? 'r' : '');
  let spot = null;
  for (const [d, x, y, z, on] of l) {
    const q = at(x, y - (on ? 0.5 : 0), z);
    if (!q) continue;
    if (on) {
      spot = q;
      continue;
    }
    /* the one in reach gets the full prompt */ const s =
        (on ? 21 + (calm ? 0 : Math.sin(now * 7) * 2.5) : 12) * (vh < 480 ? 0.75 : 1),
      py = Math.max(s + 14, q[1] - (on && !calm ? Math.abs(Math.sin(now * 3.5)) * 7 : 0)),
      box = (dy, c) => {
        const r = s * 0.32,
          X = q[0] - s,
          Y = py - s + dy,
          w = s * 2;
        fxc.beginPath();
        fxc.moveTo(X + r, Y);
        fxc.arcTo(X + w, Y, X + w, Y + w, r);
        fxc.arcTo(X + w, Y + w, X, Y + w, r);
        fxc.arcTo(X, Y + w, X, Y, r);
        fxc.arcTo(X, Y, X + w, Y, r);
        fxc.closePath();
        fxc.fillStyle = c;
        fxc.fill();
      };
    fxc.save();
    fxc.globalAlpha = on ? 1 : clamp((15 - d) / 6, 0, 0.8);
    const lack = on && useAt.lack;
    box(s * 0.3, '#0b2530');
    if (on) {
      fxc.shadowColor = lack ? '#ff8a7a' : '#ffd24a';
      fxc.shadowBlur = 22;
    }
    box(0, on ? (lack ? '#c9d3d6' : '#ffd24a') : '#f2fffc');
    fxc.shadowBlur = 0;
    fxc.fillStyle = '#0b2530';
    fxc.textAlign = 'center';
    fxc.textBaseline = 'middle';
    fxc.font = `900 ${Math.round(s * 1.45)}px "Londrina Solid",Impact,sans-serif`;
    fxc.fillText('E', q[0], py + s * 0.06);
    fxc.restore();
  }
  const b = $('use').style;
  if (spot) {
    const w = $('use').offsetWidth / 2 + 8;
    b.left = clamp(spot[0], w, vw - w) + 'px';
    b.top = clamp(spot[1], 165, vh - 90) + 'px';
    b.bottom = 'auto';
    b.translate = '0 -100%';
  } else b.left = b.top = b.bottom = b.translate = '';
}

const cap = (k, t) =>
  `<span>${k
    .split(' ')
    .map((x) => `<kbd>${x}</kbd>`)
    .join('')}${t}</span>`;

export function keysText() {
  $('keys').innerHTML = touch
    ? autoCam
      ? 'Left joystick: run. The camera follows. Right joystick: look around.'
      : 'Left joystick: run. Right joystick or a swipe: turn the camera.'
    : cap('W A S D', 'run') +
      cap('Space', 'jump') +
      cap('Mouse', 'look') +
      cap('E', 'trade') +
      cap('Tab', 'large map') +
      cap('1 2 3', 'pick a card') +
      cap('Esc', 'pause');
}
