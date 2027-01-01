import { snd } from '../audio/playback.js';
import { STEAL } from '../config/skills.js';
import { $, calm } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { say } from './message.js';
import { fxc, vh, vw } from '../render/viewport.js';

/* Money you can see: coins jump out of a beaten monster and fly to the counter, golden acorns fly there from above the hero. Host and guest both go by what this hero has earned, me.earn. */
let nutPic = null;

export function drawCoins(dt, at) {
  const l = (G.fly ||= []),
    src = (G.coinSrc ||= []),
    more = me.earn - (G.coinSeen ?? me.earn),
    box = (id) => $(id).getBoundingClientRect();
  G.coinSeen = me.earn;
  if (more < 0) {
    /* only a thief takes coins */
    G.nums.push({ x: me.x, y: me.y + 2.4, z: me.z, t: `${more} coins`, c: '#ff8a7a', l: 1.4 });
    say(
      `A Magpie stole ${-more} ${more === -1 ? 'coin' : 'coins'}! Beat it within ${STEAL.time} s and get back twice as much.`,
    );
    snd('coin');
  }
  if (more > 0) {
    const o = src.length ? src : [[me.x, me.y + 1.5, me.z]],
      big = more >= 8;
    if (big) {
      const p = o[o.length - 1];
      G.nums.push({ x: p[0], y: p[1] + 1.4, z: p[2], t: `+${more} coins`, c: '#ffd24a', l: 1.4 });
      snd('coin');
    }
    for (let i = 0; i < Math.min(more, 10) && l.length < 30; i++) {
      const p = at(...o[o.length - 1 - (i % o.length)]) || [vw / 2, vh * 0.6];
      l.push({
        x: clamp(p[0], 0, vw),
        y: clamp(p[1], 0, vh),
        a: Math.random() * 6.28,
        h: 26 + Math.random() * 34,
        l: -i * 0.04,
        d: 0.75 + Math.random() * 0.2,
        v: 0,
      });
    }
    const g = (G.coinGot ||= { v: 0, l: 0 });
    if (g.l <= 0) g.v = 0;
    g.v += more;
    g.l = 2;
    src.length = 0;
  }
  if (!l.length && !(G.coinGot?.l > 0)) return;
  const A = box('coins'),
    B = box('nuts'),
    k = vh < 480 ? 0.75 : 1;
  fxc.save();
  for (const c of l) {
    c.l += dt;
    if (c.l < 0) continue;
    const T = c.nut ? B : A,
      u = Math.min(1, c.l / c.d),
      sx = c.x + Math.cos(c.a) * c.h * Math.min(1, u * 3),
      sy = c.y + Math.sin(c.a) * c.h * 0.5 * Math.min(1, u * 3) - Math.sin(Math.min(1, u * 2) * Math.PI) * 30,
      w = Math.max(0, (u - 0.25) / 0.75) ** 2,
      x = sx + (T.left + 16 - sx) * w,
      y = sy + (T.top + T.height / 2 - sy) * w;
    if (c.nut) {
      nutPic ||= Object.assign(new Image(), {
        src:
          /url\("?(.*?)"?\)$/.exec(
            getComputedStyle($('nuts').querySelector('.nut')).backgroundImage.replace(/\\"/g, '"'),
          )?.[1] || '',
      });
      const z = (46 - 22 * w) * k;
      if (nutPic.naturalWidth) {
        fxc.shadowColor = '#ffd24a';
        fxc.shadowBlur = 16;
        fxc.drawImage(nutPic, x - z / 2, y - z / 2, z, z * 1.1);
        fxc.shadowBlur = 0;
      }
    } else {
      const r = 8 * k,
        q = Math.max(0.15, Math.abs(Math.cos(c.l * 11 + c.a)));
      fxc.fillStyle = '#7a4a08';
      fxc.beginPath();
      fxc.ellipse(x, y, r * q + 2, r + 2, 0, 0, 6.3);
      fxc.fill();
      fxc.fillStyle = '#ffd24a';
      fxc.beginPath();
      fxc.ellipse(x, y, r * q, r, 0, 0, 6.3);
      fxc.fill();
      fxc.fillStyle = '#fff3b0';
      fxc.beginPath();
      fxc.ellipse(x, y, r * q * 0.5, r * 0.55, 0, 0, 6.3);
      fxc.fill();
    }
    if (u >= 1) {
      c.out = true;
      if (!calm && !(G.coinPulse > now)) {
        G.coinPulse = now + 0.16;
        $(c.nut ? 'nuts' : 'coins').animate?.(
          [{ transform: 'none' }, { transform: `scale(${c.nut ? 1.4 : 1.14})` }, { transform: 'none' }],
          c.nut ? 420 : 150,
        );
      }
    }
  }
  G.fly = l.filter((c) => !c.out);
  const g = G.coinGot;
  if (g?.l > 0) {
    g.l -= dt;
    fxc.globalAlpha = clamp(g.l * 2, 0, 1);
    fxc.textAlign = 'left';
    fxc.textBaseline = 'middle';
    fxc.lineWidth = 4;
    fxc.strokeStyle = '#0b2530';
    fxc.font = `900 ${Math.round(20 * k)}px "Londrina Solid",Impact,sans-serif`;
    const x = (matchMedia('(max-height:480px)').matches ? Math.max(A.right, B.right) : A.right) + 9,
      y = A.top + A.height / 2;
    fxc.strokeText('+' + g.v, x, y);
    fxc.fillStyle = '#ffd24a';
    fxc.fillText('+' + g.v, x, y);
  }
  fxc.restore();
}
