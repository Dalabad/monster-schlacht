import { snd } from '../audio/playback.js';
import { PICKUP } from '../config/drops.js';
import { MAGNET } from '../config/places.js';
import { $ } from '../core/dom.js';
import { R, clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { st, up, xpBoost } from '../entities/player.js';
import { GEMS, gemTier } from '../render/gemMesh.js';
import { fxc, vh } from '../render/viewport.js';
import { useDrop } from './drops.js';
import { LEVEL_GAP, grant, need } from './leveling.js';
import { map } from '../world/activeMap.js';
import { arrow } from '../world/placeView.js';

/* what I collect adds up in one number over my hero, in the colour of the best crystal. The bar at the top lights up in that colour too. */
export function gotXp(i, n = 1, v = GEMS[i][2]) {
  const c = GEMS[i][1],
    q = (G.gain ||= { v: 0, b: 0, i: 0, l: 0, k: 0, t: 0 });
  if (q.l <= 0) {
    q.v = q.b = q.i = 0;
    q.t = now;
  }
  q.v += v * n;
  q.b += v * n * xpBoost();
  q.i = Math.max(q.i, i);
  q.l = 1.3;
  q.k = 1;
  snd('gem', undefined, undefined, i);
  Fx.many(4 + i * 7, () =>
    Fx.puff(me.x + Fx.any(0.5), me.y + 0.6 + R() * 0.8, me.z + Fx.any(0.5), {
      v: [Fx.any(1.5 + i), 1.5 + R() * (2 + i), Fx.any(1.5 + i)],
      s: 0.26 + i * 0.05,
      e: 0.04,
      l: 0.5 + i * 0.12,
      c,
      k: 1,
      add: 1,
    }),
  );
  if (i > 1) ring(me.x, me.z, 1.6 + i * 0.5, c, 0.4, me.y);
  const b = $('xp');
  b.style.setProperty('--c', c);
  b.classList.remove('hit');
  b.offsetWidth;
  b.classList.add('hit');
}

export function drawGain(dt, at) {
  const font = (s) =>
    (fxc.font = `900 ${Math.round(s * (vh < 480 ? 0.7 : 1))}px "Londrina Solid",Impact,sans-serif`);
  let n = 0;
  font(17);
  for (const g of G.gems) {
    const i = g.v ? gemTier(g.v) : 0;
    if (!i || n > 14 || Math.hypot(g.x - me.x, g.z - me.z) > 16) continue;
    const q = at(g.x, (map.ground(g.x, g.z) ?? 0) + 1.35, g.z);
    if (!q) continue;
    n++;
    fxc.strokeText(GEMS[i][2] + ' XP', ...q);
    fxc.fillStyle = GEMS[i][1];
    fxc.fillText(GEMS[i][2] + ' XP', ...q);
  }
  const g = G.gain;
  if (!g || g.l <= 0) return;
  g.l -= dt;
  g.k = Math.max(0, g.k - dt * 6);
  const q = at(me.x, me.y + 1.7 + (1.3 - g.l) * 0.25, me.z),
    top = at(me.x, me.y + 2.5, me.z);
  if (!q || !top) return;
  /* beside the hero, on the side without the nest arrow, and always below the banner that shows a new card */
  if (g.on !== g.t) {
    const w = arrow.visible && at(arrow.position.x, arrow.position.y, arrow.position.z);
    g.on = g.t;
    g.side = w && w[0] > q[0] ? -1 : 1;
  }
  const k = vh < 480 ? 0.7 : 1,
    size = 22 + g.i * 6 + g.k * 8,
    x = q[0] + g.side * 48 * k,
    y0 = Math.max(q[1], top[1] + (size - 12) * k);
  fxc.textAlign = g.side > 0 ? 'left' : 'right';
  font(size);
  fxc.globalAlpha = clamp(g.l * 3, 0, 1);
  const t = `+${Math.round(g.v)} XP`;
  fxc.strokeText(t, x, y0);
  fxc.fillStyle = GEMS[g.i][1];
  fxc.fillText(t, x, y0);
  /* a moment later the part that comes from the XP boosts pops up below it */
  const u = (now - g.t - 0.22) / 0.16;
  if (g.b >= 0.05 && u > 0) {
    const y = y0 + (28 + g.i * 3) * k,
      b = `+${g.b < 10 ? +g.b.toFixed(1) : Math.round(g.b)} bonus`;
    font(20 + g.i * 3 + g.k * 6 + Math.max(0, 1 - Math.abs(u - 1)) * 10);
    fxc.strokeText(b, x, y);
    fxc.fillStyle = '#ffd24a';
    fxc.fillText(b, x, y);
  }
  fxc.textAlign = 'center';
  fxc.globalAlpha = 1;
}

export function gemStep(dt) {
  G.pulls.forEach((t, i) => {
    if (t > 0) G.pulls[i] = Math.max(0, t - dt);
  });
  const mags = map.places.magnet.filter((_, i) => G.pulls[i] > 0);
  if (mags.length)
    for (const g of G.gems)
      if (!g.on && g.v) {
        /* only XP: hearts and other drops stay where they are */ let m = null,
          l = 1e9;
        for (const q of mags) {
          const e = Math.hypot(q.x - g.x, q.z - g.z);
          if (e < l) {
            l = e;
            m = q;
          }
        }
        if (l > MAGNET.orbit + 0.3) {
          const s = Math.min(l - MAGNET.orbit, (MAGNET.speed + l * 0.35) * dt) / l,
            dx = (m.x - g.x) * s,
            dz = (m.z - g.z) * s;
          /* a hero anywhere along this step's path catches it, however fast it flies */
          for (const p of G.players)
            if (up(p) && !g.on) {
              const u = clamp(((p.x - g.x) * dx + (p.z - g.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
              if (Math.hypot(p.x - g.x - dx * u, p.z - g.z - dz * u) < 3.2 * (1 + 0.01 * st(p, 'magnet'))) {
                g.on = 1;
                g.x += dx * u;
                g.z += dz * u;
              }
            }
          if (!g.on) {
            g.x += dx;
            g.z += dz;
          }
        } else {
          const a = Math.atan2(g.z - m.z, g.x - m.x) + dt * 2.4;
          g.x = m.x + Math.cos(a) * MAGNET.orbit;
          g.z = m.z + Math.sin(a) * MAGNET.orbit;
        } /* they circle the machine, so all of them pass a hero who stands there */
      }
  for (const g of G.gems) {
    let p = null,
      l = 1e9;
    for (const q of G.players)
      if (up(q)) {
        const e = Math.hypot(q.x - g.x, q.z - g.z);
        if (e < l) {
          l = e;
          p = q;
        }
      }
    if (!p) continue;
    if (l < PICKUP * (1 + 0.01 * st(p, 'magnet')) || g.on) {
      g.on = 1;
      const s = (15 * dt) / (l || 1);
      g.x += (p.x - g.x) * Math.min(1, s);
      g.z += (p.z - g.z) * Math.min(1, s);
    }
    if (l < 0.8) {
      g.end = 1;
      if (g.v) {
        G.xp += g.v * (1 + xpBoost());
        const i = gemTier(g.v);
        p.took[i]++;
        if (p === me) gotXp(i, 1, g.v);
      } else useDrop(p, g.k);
    }
  }
  if (G.xp >= need() && G.t >= (G.lvlT || 0)) {
    G.xp -= need();
    G.lvl++;
    G.lvlT = G.t + LEVEL_GAP;
    grant();
  } /* one level at a time; the rest of the XP is kept */
}
