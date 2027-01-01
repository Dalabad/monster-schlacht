import { heroOf } from '../config/heroLooks.js';
import { COL } from '../core/constants.js';
import { yaw } from '../core/controls.js';
import { $, calm } from '../core/dom.js';
import { PI } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { dropPic } from '../render/placePics.js';
import { needs } from './mateNeeds.js';
import { map } from '../world/activeMap.js';
import { bell, bellOpen } from '../world/bossBell.js';
import { nextNest } from '../world/placeView.js';
import { marks } from '../world/places.js';

export let mapPic;

export let mapN = 0;

/* signs on the maps, all different in shape and colour */
const SIGN = {
  /* something that breaks the armour of a boss */
  weak: (m, r) => {
    m.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2;
      m.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    m.closePath();
    m.fillStyle = '#ffe58a';
    m.stroke();
    m.fill();
  },
  nest: (m, r) => {
    m.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8,
        q = i % 2 ? r * 0.66 : r * 1.12;
      m.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    m.closePath();
    m.fillStyle = '#e8384a';
    m.stroke();
    m.fill();
    m.fillStyle = '#0b2530';
    for (const k of [-1, 1]) {
      m.beginPath();
      m.arc(k * r * 0.28, -r * 0.08, r * 0.17, 0, 7);
      m.fill();
    }
  },
  chest: (m, r) => {
    m.fillStyle = '#b06a2c';
    m.beginPath();
    m.rect(-r, -r * 0.72, r * 2, r * 1.44);
    m.stroke();
    m.fill();
    m.fillStyle = '#ffb52e';
    m.fillRect(-r, -r * 0.2, r * 2, r * 0.3);
    m.fillRect(-r * 0.26, -r * 0.34, r * 0.52, r * 0.66);
  },
  used: (m, r) => {
    m.strokeStyle = '#d8cbb0a0';
    m.lineWidth = r * 0.32;
    m.beginPath();
    m.moveTo(-r * 0.5, -r * 0.5);
    m.lineTo(r * 0.5, r * 0.5);
    m.moveTo(r * 0.5, -r * 0.5);
    m.lineTo(-r * 0.5, r * 0.5);
    m.stroke();
  },
  bell: (m, r) => {
    m.fillStyle = '#ff6a4a';
    m.beginPath();
    m.arc(0, r * 0.75, r * 0.3, 0, 7);
    m.stroke();
    m.fill();
    m.beginPath();
    m.moveTo(-r, r * 0.6);
    m.quadraticCurveTo(-r * 0.6, r * 0.2, -r * 0.6, -r * 0.3);
    m.arc(0, -r * 0.3, r * 0.6, Math.PI, 0);
    m.quadraticCurveTo(r * 0.6, r * 0.2, r, r * 0.6);
    m.closePath();
    m.stroke();
    m.fill();
  },
  shrine: (m, r) => {
    m.fillStyle = '#7dffe0';
    m.beginPath();
    m.moveTo(0, -r * 1.2);
    m.lineTo(r, 0);
    m.lineTo(r * 0.42, 0);
    m.lineTo(r * 0.42, r);
    m.lineTo(-r * 0.42, r);
    m.lineTo(-r * 0.42, 0);
    m.lineTo(-r, 0);
    m.closePath();
    m.stroke();
    m.fill();
  },
  magnet: (m, r) => {
    m.fillStyle = '#c58bff';
    m.beginPath();
    m.moveTo(-r, -r * 0.9);
    m.lineTo(r, -r * 0.9);
    m.lineTo(r * 0.3, r * 0.15);
    m.lineTo(r * 0.3, r);
    m.lineTo(-r * 0.3, r);
    m.lineTo(-r * 0.3, r * 0.15);
    m.closePath();
    m.stroke();
    m.fill();
  },
  shop: (m, r) => {
    m.fillStyle = '#fff';
    m.beginPath();
    m.moveTo(0, -r * 1.15);
    m.lineTo(r * 1.1, -r * 0.1);
    m.lineTo(r * 0.8, -r * 0.1);
    m.lineTo(r * 0.8, r * 0.9);
    m.lineTo(-r * 0.8, r * 0.9);
    m.lineTo(-r * 0.8, -r * 0.1);
    m.lineTo(-r * 1.1, -r * 0.1);
    m.closePath();
    m.stroke();
    m.fill();
    m.fillStyle = '#1c6b78';
    m.fillRect(-r * 0.25, r * 0.2, r * 0.5, r * 0.7);
  },
  royal: (m, r) => {
    m.fillStyle = '#ffe14a';
    m.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -PI / 2 + (i * PI) / 5,
        q = i % 2 ? r * 0.52 : r * 1.25;
      m.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    m.closePath();
    m.stroke();
    m.fill();
  },
  nut: (m, r) => {
    m.fillStyle = '#ffb52e';
    m.beginPath();
    m.ellipse(0, r * 0.15, r * 0.75, r, 0, 0, 7);
    m.stroke();
    m.fill();
    m.fillStyle = '#7a4a22';
    m.beginPath();
    m.ellipse(0, -r * 0.5, r * 0.9, r * 0.5, 0, 0, 7);
    m.stroke();
    m.fill();
  },
  foe: (m, r) => {
    m.fillStyle = '#ff4a2e';
    m.beginPath();
    m.moveTo(0, r);
    m.lineTo(r, -r * 0.8);
    m.lineTo(-r, -r * 0.8);
    m.closePath();
    m.stroke();
    m.fill();
  },
};

const signPic = {};
export const signImg = (k) =>
  (signPic[k] ||= (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const m = c.getContext('2d');
    m.translate(24, 24);
    m.strokeStyle = '#0b2530';
    m.lineWidth = 5;
    m.lineJoin = 'round';
    SIGN[k](m, 16);
    return c.toDataURL();
  })());

/* a drop on the maps: the picture of its model with a light rim, so that the dark bomb stands out too */
const DROP_N = 96,
  dropSigns = [];
function dropSign(i) {
  if (dropSigns[i]) return dropSigns[i];
  const c = document.createElement('canvas'),
    m = c.getContext('2d'),
    rim = 7,
    n = DROP_N - 4 * rim;
  c.width = c.height = DROP_N;
  const ring = (r, colour) => {
    const s = document.createElement('canvas'),
      q = s.getContext('2d');
    s.width = s.height = DROP_N;
    for (let a = 0; a < 24; a++)
      q.drawImage(
        dropPic[i],
        2 * rim + Math.cos((a * PI) / 12) * r,
        2 * rim + Math.sin((a * PI) / 12) * r,
        n,
        n,
      );
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = colour;
    q.fillRect(0, 0, DROP_N, DROP_N);
    m.drawImage(s, 0, 0);
  };
  ring(rim * 1.7, '#0b2530');
  ring(rim, '#fff');
  m.imageSmoothingQuality = 'high';
  m.drawImage(dropPic[i], 2 * rim, 2 * rim, n, n);
  return (dropSigns[i] = c);
}

const MINI_R = 78;

/* near: round map around the hero, up is where the camera looks. Otherwise the whole valley, north up. */
export function drawMap(cv, pic, near) {
  const m = cv.getContext('2d'),
    W = cv.width,
    c = W / 2,
    k = near ? c / MINI_R : W / (map.diam * 1.1),
    ox = near ? me.x : 0,
    oz = near ? me.z : 0,
    C = near ? Math.cos(yaw) : 1,
    S = near ? Math.sin(yaw) : 0,
    u = near ? W / 220 : W / 460,
    at = (x, z) => {
      const a = (x - ox) * k,
        b = (z - oz) * k;
      return [a * C - b * S, a * S + b * C];
    };
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.clearRect(0, 0, W, W);
  m.translate(c, c);
  m.save();
  if (near) {
    m.beginPath();
    m.arc(0, 0, c, 0, 7);
    m.clip();
    m.fillStyle = '#0f3a48';
    m.fillRect(-c, -c, W, W);
    m.rotate(yaw);
    m.translate(-me.x * k, -me.z * k);
  }
  const s = map.diam * 1.1 * k;
  if (near) {
    /* only the part around the hero */ const f = pic.width / s,
      h = c * 1.02,
      sx = (me.x * k - h + s / 2) * f,
      sy = (me.z * k - h + s / 2) * f,
      sw = 2 * h * f,
      x0 = Math.max(0, sx),
      y0 = Math.max(0, sy),
      x1 = Math.min(pic.width, sx + sw),
      y1 = Math.min(pic.height, sy + sw);
    if (x1 > x0 && y1 > y0)
      m.drawImage(
        pic,
        x0,
        y0,
        x1 - x0,
        y1 - y0,
        x0 / f - s / 2,
        y0 / f - s / 2,
        (x1 - x0) / f,
        (y1 - y0) / f,
      );
  } else m.drawImage(pic, -s / 2, -s / 2, s, s);
  m.restore();
  const rim = c - 11 * u,
    sign = (kind, x, z, r, keep) => {
      let [a, b] = at(x, z);
      const l = Math.hypot(a, b);
      if (near && l > rim) {
        if (!keep) return;
        a *= rim / l;
        b *= rim / l;
      }
      m.save();
      m.translate(a, b);
      m.strokeStyle = '#0b2530';
      m.lineWidth = 2.4 * u;
      m.lineJoin = 'round';
      SIGN[kind](m, r * u);
      m.restore();
    };
  for (const [kind, o, i] of marks) {
    const bit = 1 << i;
    if (kind === 'nest') {
      if (!(G.cleared & bit)) sign('nest', o.x, o.z, 6.5);
      else sign('used', o.x, o.z, 5);
    } else if (kind === 'chest') sign(G.chests & bit ? 'used' : 'chest', o.x, o.z, 5.5);
    else if (kind === 'shrine') sign(G.shrines & bit ? 'used' : 'shrine', o.x, o.z, 7);
    else if (kind === 'magnet') sign(G.mags & bit && !(G.pulls[i] > 0) ? 'used' : 'magnet', o.x, o.z, 6);
    else sign('shop', o.x, o.z, 7);
  }
  if (bellOpen()) sign('bell', bell.x, bell.z, 8);
  map.peaks.forEach((p, i) => sign(G.open & (1 << i) ? 'used' : 'royal', p.t.x, p.t.z, 8));
  {
    const n = near && !G.boss && nextNest();
    if (n) {
      const [a, b] = at(n.x, n.z);
      if (Math.hypot(a, b) > rim) sign('nest', n.x, n.z, 6, true);
    }
  }
  for (const g of G.gems)
    if (g.k) {
      const [a, b] = at(g.x, g.z);
      if (near && Math.hypot(a, b) > rim) continue;
      const r = 10 * u;
      m.drawImage(dropSign(g.k - 1), a - r, b - r, 2 * r, 2 * r);
    }
  for (const f of G.foes) if (f.d.elite || f.d.boss) sign('foe', f.x, f.z, f.d.boss ? 10 : 6, f.d.boss);
  for (const o of G.boss?.things || []) if (o.on < 1) sign('weak', o.x, o.z, 7, true);
  if (G.nut) {
    const q = G.nut,
      o = map.places.shrine[q.to];
    if (q.by < 0) sign('nut', q.x, q.z, 8, true);
    else sign('nut', o.x, o.z, 9, true);
  }
  /* what the camera sees, then the heroes as arrows that point where they run */
  {
    const [a, b] = at(me.x, me.z),
      v = near ? -PI / 2 : Math.atan2(-Math.cos(yaw), -Math.sin(yaw)),
      r = near ? c * 0.8 : 62 * u,
      g = m.createRadialGradient(a, b, 0, a, b, r);
    g.addColorStop(0, '#ffffff70');
    g.addColorStop(1, '#ffffff00');
    m.fillStyle = g;
    m.beginPath();
    m.moveTo(a, b);
    m.arc(a, b, r, v - 0.5, v + 0.5);
    m.closePath();
    m.fill();
  }
  for (const p of [...G.players].reverse()) {
    let [a, b] = at(p.x, p.z);
    const l = Math.hypot(a, b),
      far = near && l > rim;
    if (far) {
      a *= rim / l;
      b *= rim / l;
    }
    const face = p === me && !p.mv ? yaw + PI : p.dir /* standing still, my own arrow shows where I look */,
      dx = Math.sin(face),
      dz = Math.cos(face),
      t = far ? Math.atan2(b, a) : Math.atan2(dx * S + dz * C, dx * C - dz * S),
      r = (p === me ? 11 : 10) * u;
    m.save();
    m.translate(a, b);
    m.rotate(t);
    m.beginPath();
    m.moveTo(r * 1.25, 0);
    m.lineTo(-r * 0.85, -r * 0.85);
    m.lineTo(-r * 0.4, 0);
    m.lineTo(-r * 0.85, r * 0.85);
    m.closePath();
    m.lineJoin = 'round';
    m.strokeStyle = p === me ? '#fff' : '#0b2530';
    m.lineWidth = 5.5 * u;
    m.stroke();
    if (needs?.m === p && !calm) {
      const w = (now * 1.4) % 1;
      m.save();
      m.globalAlpha = 1 - w;
      m.beginPath();
      m.arc(0, 0, r * (1 + w * 2.2), 0, 7);
      m.strokeStyle = COL[p.i];
      m.lineWidth = 4 * u;
      m.stroke();
      m.restore();
      m.beginPath();
      m.moveTo(r * 1.25, 0);
      m.lineTo(-r * 0.85, -r * 0.85);
      m.lineTo(-r * 0.4, 0);
      m.lineTo(-r * 0.85, r * 0.85);
      m.closePath();
    }
    m.fillStyle = p.down ? '#ff4a5e' : COL[p.i];
    m.strokeStyle = '#0b2530';
    m.lineWidth = 2 * u;
    m.stroke();
    m.fill();
    m.restore();
    if (!near) {
      m.font = `700 ${11 * u}px Karla,sans-serif`;
      m.textAlign = 'center';
      m.lineWidth = 3.5 * u;
      m.strokeStyle = '#0b2530';
      m.fillStyle = COL[p.i];
      const n = p === me ? 'You' : heroOf(p.id).name;
      m.strokeText(n, a, b - 15 * u);
      m.fillText(n, a, b - 15 * u);
    }
  }
  if (near) {
    const a = -PI / 2 + yaw,
      x = Math.cos(a) * (c - 9 * u),
      y = Math.sin(a) * (c - 9 * u);
    m.font = `800 ${13 * u}px Karla,sans-serif`;
    m.textAlign = 'center';
    m.textBaseline = 'middle';
    m.lineWidth = 4 * u;
    m.strokeStyle = '#0b2530';
    m.fillStyle = '#fff';
    m.strokeText('N', x, y);
    m.fillText('N', x, y);
    m.textBaseline = 'alphabetic';
  }
}

export const largePic = () => mapPic,
  wideMap = (on) => {
    $('wide').hidden = !on;
    if (on) drawMap($('wide'), largePic());
  };

export let tabAt = 0;

export function setMapPic(value) {
  return (mapPic = value);
}

export function setMapN(value) {
  return (mapN = value);
}

export function setTabAt(value) {
  return (tabAt = value);
}

/* event listeners and first texts, called once by main.js */
export function initMinimap() {
  $('mini').onclick = () => {
    if (G) wideMap($('wide').hidden);
  };
  $('wide').onclick = () => wideMap(false);
}
