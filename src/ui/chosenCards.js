import { statValue } from '../config/upgrades.js';
import { calm } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { G } from '../core/state.js';
import { icon } from '../render/icons.js';
import { fxc, vh, vw } from '../render/viewport.js';
import { bare } from '../systems/teamDraft.js';
import { deck } from './deck.js';
import { cardName, upAll } from './deckView.js';

/* what a hero just got, shown above them for a moment */
const GOT_TIME = 4.5,
  GOT_COL = ['#c4d3da', '#58b8ff', '#c77dff', '#ffc23d'],
  pics = {};
export const picOf = (k) => {
  if (!pics[k]) {
    pics[k] = new Image();
    pics[k].src = icon[k];
  }
  return pics[k];
};

export function showGot(p, c) {
  if (c.heal) return;
  (p.got ||= []).push({ c: bare(c), l: GOT_TIME });
  if (p.got.length > 3) p.got.shift();
  p.gotMine = [(p.gotMine?.[0] || 0) + 1, bare(c)];
}

export function drawGot(at, dt) {
  if (deck || G.hold) return;
  const k = vh < 480 ? 0.78 : 1;
  for (const p of G.players) {
    if (!p.got?.length) continue;
    for (const g of p.got) g.l -= dt;
    p.got = p.got.filter((g) => g.l > 0);
    const q = at(p.x, p.y + 2.5, p.z);
    if (!q) continue;
    p.got.forEach((g, i) => {
      const c = g.c,
        t = `${cardName(c)} ${c.t === 'w' ? '' : c.t === 'u' ? upAll(c) : statValue(c.k, c.n, '+')}`.trim(),
        age = GOT_TIME - g.l,
        grow = calm ? 1 : clamp(age * 6, 0.05, 1),
        H = 34 * k;
      fxc.save();
      fxc.font = `700 ${Math.round(16 * k)}px Karla,sans-serif`;
      const w = fxc.measureText(t).width + H + 16 * k,
        x = clamp(q[0], w / 2 + 6, vw - w / 2 - 6),
        y = Math.max(H, q[1] - 34 * k) - i * (H + 5);
      fxc.globalAlpha = clamp(g.l * 2.5, 0, 1);
      fxc.translate(x, y);
      fxc.scale(grow, grow);
      const r = H / 2;
      fxc.beginPath();
      fxc.arc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5);
      fxc.arc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2);
      fxc.closePath();
      fxc.fillStyle = '#0b2530ee';
      fxc.fill();
      fxc.lineWidth = 3;
      fxc.strokeStyle = c.t === 'w' ? '#ffb59c' : GOT_COL[c.r];
      fxc.stroke();
      const im = picOf(c.k);
      if (im.complete && im.naturalWidth)
        fxc.drawImage(im, -w / 2 + 5 * k, -H / 2 + 4 * k, H - 8 * k, H - 8 * k);
      fxc.fillStyle = '#fff';
      fxc.textAlign = 'left';
      fxc.textBaseline = 'middle';
      fxc.fillText(t, -w / 2 + H, 1);
      fxc.restore();
    });
  }
}
