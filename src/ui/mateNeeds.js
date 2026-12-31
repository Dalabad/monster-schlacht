import { snd } from '../audio/playback.js';
import { heroOf } from '../config/heroLooks.js';
import { POWER } from '../config/team.js';
import { COL } from '../core/constants.js';
import { $, calm, touch } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { pv } from '../render/drawFoes.js';
import { portrait } from '../render/icons.js';
import { cam } from '../render/scene.js';
import { fxc, vh, vw } from '../render/viewport.js';
import { plateOf } from '../systems/revive.js';
import { mates } from '../systems/team.js';
import { called } from '../systems/teamAttack.js';
import { deck } from './deck.js';
import { mateDoes } from './mateCard.js';
import { map } from '../world/activeMap.js';

/* what a partner needs from me right now: help up, the second plate of a golden chest, or company at a shrine. m: who it is */
function mateNeeds() {
  if (me.down || G.over) return null;
  const L = mates().sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)),
    name = (m) => heroOf(m.id).name,
    flat = Math.hypot;
  let m = L.find((m) => m.down);
  if (m)
    return flat(m.x - me.x, m.z - me.z) > 3 ? { m, k: 'cpr', t: `${name(m)} is down. Revive them` } : null;
  m = called();
  if (m) {
    const near = flat(m.x - me.x, m.z - me.z) < POWER.near + 3,
      key = touch ? 'tap the button' : 'press E';
    return {
      m,
      k: 'pow',
      near,
      t: near
        ? `${name(m)} starts the team attack: ${key}!`
        : `${name(m)} calls you for the team attack: ${key} and run to them`,
    };
  }
  if (!map.peaks.some((c) => plateOf(c, me)))
    for (const m of L)
      if (map.peaks.some((c, i) => !(G.open & (1 << i)) && plateOf(c, m) && c.on < 2))
        return { m, k: 'chest', t: `${name(m)} waits for you at the golden chest` };
  if (map.places.shrine.some((o, k) => !(G.shrines & (1 << k)) && flat(o.x - me.x, o.z - me.z) <= 3.4))
    return null;
  for (const m of L)
    if (
      map.places.shrine.some(
        (o, k) => !(G.shrines & (1 << k)) && G.charge[k] > 0.4 && flat(o.x - m.x, o.z - m.z) < 3.4,
      )
    )
      return { m, k: 'shrine', t: `${name(m)} charges a shrine. Together it is faster` };
  return null;
}

let needWas = '';
export let needs = null;

export function drawNeeds() {
  needs = mateNeeds();
  const b = $('need'),
    k = needs ? needs.k + needs.m.i : '';
  b.hidden = !needs || !!deck;
  if (needs) {
    const m = needs.m,
      t = needs.near ? needs.t : `${needs.t}, ${Math.round(Math.hypot(m.x - me.x, m.z - me.z))} m`;
    if (b.t !== t) {
      b.t = t;
      b.querySelector('span').textContent = t;
    }
    if (k !== needWas) {
      b.className = needs.k;
      b.querySelector('img').src = portrait(m.id);
      b.style.setProperty('--c', COL[m.i]);
      snd('need');
      if (needs.k === 'pow') snd('horn');
    }
  }
  needWas = k;
}

export function mateArrow(m) {
  const call = needs?.m === m;
  if (m.down && Math.hypot(m.x - me.x, m.z - me.z) < 5) return;
  const l = Math.hypot(m.x - me.x, m.z - me.z);
  pv.set(m.x, m.y + 2.5, m.z).project(cam);
  const back = pv.z >= 1;
  let x = pv.x * (back ? -1 : 1),
    y = -pv.y * (back ? -1 : 1);
  const off = back || Math.abs(x) > 0.93 || Math.abs(y) > 0.86,
    c = COL[m.i],
    name = `${heroOf(m.id).name}, ${Math.round(l)} m`;
  fxc.lineWidth = 4;
  fxc.strokeStyle = '#0b2530';
  fxc.font = `900 ${vh < 480 ? Math.round(20 * 0.7) : 20}px "Londrina Solid",Impact,sans-serif`;
  if (!off) {
    if (mateDoes(m)) return;
    const px = ((x + 1) / 2) * vw,
      py = Math.max(l > 7 ? 46 : 24, ((y + 1) / 2) * vh);
    fxc.fillStyle = c;
    fxc.beginPath();
    fxc.moveTo(px - 10, py - 12);
    fxc.lineTo(px + 10, py - 12);
    fxc.lineTo(px, py + 2);
    fxc.closePath();
    fxc.stroke();
    fxc.fill();
    if (l > 7) {
      fxc.strokeText(name, px, py - 18);
      fxc.fillText(name, px, py - 18);
    }
    return;
  }
  const L = Math.hypot(x, y) || 1,
    ex = vw / 2 - (vw < 700 ? 40 : vh < 480 ? 160 : 110),
    ey = vh / 2 - (vh < 480 ? 60 : 130),
    dx = x / L,
    dy = y / L,
    k = Math.min(ex / Math.max(0.001, Math.abs(dx)), ey / Math.max(0.001, Math.abs(dy))),
    px = vw / 2 + dx * k,
    py = Math.max(vh < 480 ? 130 : 200, vh / 2 + dy * k),
    s = (call ? 1.35 : 1) * (calm ? 1 : 1 + Math.sin(now * (call ? 10 : 5)) * (call ? 0.16 : 0.07));
  fxc.save();
  fxc.translate(px, py);
  fxc.rotate(Math.atan2(dy, dx));
  fxc.scale(s, s);
  fxc.fillStyle = c;
  fxc.lineJoin = 'round';
  fxc.lineWidth = 7;
  fxc.beginPath();
  fxc.moveTo(30, 0);
  fxc.lineTo(-10, -20);
  fxc.lineTo(-2, 0);
  fxc.lineTo(-10, 20);
  fxc.closePath();
  fxc.stroke();
  fxc.fill();
  fxc.restore();
  const ty = py + (dy > 0.5 ? -30 : 42);
  fxc.lineWidth = 4;
  const tx = clamp(px, 66, vw - 66);
  fxc.strokeText(name, tx, ty);
  fxc.fillStyle = c;
  fxc.fillText(name, tx, ty);
}
