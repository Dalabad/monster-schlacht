import { snd } from '../audio/playback.js';
import { R, V, clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { maxHp, up } from '../entities/player.js';
import { reviving } from '../entities/playerView.js';
import { beams } from '../render/gemMesh.js';
import { area, hurt } from './damage.js';
import { logged } from './gameLog.js';
import { heal } from './health.js';
import { grant } from './leveling.js';
import { setSrc } from './tally.js';
import { nearTo } from './team.js';
import { say } from '../ui/message.js';
import { span } from '../weapons/aiming.js';
import { map } from '../world/activeMap.js';
import { CHEST_TIME } from '../world/openChest.js';

/* -1 or 1: the plate of a golden chest that this hero stands on */
export const plateOf = (c, p) =>
  !up(p)
    ? 0
    : Math.hypot(p.x - c.t.x + 3.4, p.z - c.t.z) < 1.7
      ? -1
      : Math.hypot(p.x - c.t.x - 3.4, p.z - c.t.z) < 1.7
        ? 1
        : 0;

export function coop(dt) {
  const host = G.mode !== 'guest',
    pairs = [];
  for (const a of G.players) {
    const b = nearTo(a, 15).sort(
      (p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z),
    )[0];
    if (b && !pairs.some(([p, q]) => (p === a && q === b) || (p === b && q === a))) pairs.push([a, b]);
  }
  G.tether -= dt;
  const hot = G.tether <= 0;
  if (hot) G.tether = 0.2;
  beams.forEach((m, i) => {
    m.visible = i < pairs.length * 2;
  });
  pairs.forEach(([a, b], i) => {
    const l = Math.hypot(a.x - b.x, a.z - b.z);
    if (l <= 1.5) {
      beams[i * 2].visible = beams[i * 2 + 1].visible = false;
      return;
    }
    const A = V(a.x, a.y + 1, a.z),
      Z = V(b.x, b.y + 1, b.z),
      w = 1 - l / 22;
    span(beams[i * 2], A, Z, 0.05 * w);
    span(beams[i * 2 + 1], A, Z, (0.15 + Math.sin(now * 14) * 0.03) * w);
    Fx.many(dt * 40, () => {
      const u = R();
      Fx.puff(A.x + (Z.x - A.x) * u, A.y + (Z.y - A.y) * u, A.z + (Z.z - A.z) * u, {
        v: [Fx.any(1), Fx.any(1), Fx.any(1)],
        s: 0.42,
        e: 0.1,
        l: 0.35,
        c: '#b8fff0',
        k: 1,
        add: 1,
        a: 0.8,
      });
    });
    if (!hot) return;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    for (const f of G.foes.slice()) {
      const u = clamp(((f.x - a.x) * dx + (f.z - a.z) * dz) / (l * l), 0, 1);
      if (Math.hypot(f.x - a.x - dx * u, f.z - a.z - dz * u) < f.d.r + 0.35) {
        setSrc('beam');
        hurt(f, 3.5 + G.lvl * 0.5, null, 0, u < 0.5 ? a : b);
        setSrc('');
      }
    }
  });
  if (host)
    for (const p of G.players)
      if (p.down) {
        const L = nearTo({ ...p, down: false, hp: 1 }, 2.6).filter((q) => q !== p && reviving(q)),
          q = L.find((q) => !q.mv) || L[0],
          old = p.rev;
        /* every helper adds their own speed */ p.helpers = L.length;
        p.rev = clamp(old + (q ? L.reduce((s, h) => s + (h.mv ? dt * 0.4 : dt), 0) : -dt * 0.5), 0, 3);
        /* effort: progress times helpers, so the health depends on how many helped for how long */ p.effort =
          p.rev > old
            ? (old ? p.effort || 0 : 0) + (p.rev - old) * L.length
            : old
              ? ((p.effort || 0) * p.rev) / old
              : 0;
        if (p.rev >= 3) {
          p.wasDown = false;
          logged('up', p.i, +(p.effort / 3).toFixed(1), Math.round(G.t - (p.downAt ?? G.t)));
          p.down = false;
          p.rev = 0;
          p.helpers = 0;
          p.hp = maxHp(p) * Math.min(1, 0.25 + (0.25 * p.effort) / 3);
          p.effort = 0;
          p.inv = 2;
          G.waves.push([p.x, p.z]);
          G.waveN++;
          area(p.x, p.z, 8, 70, null, q);
        }
      }
  if (G.waveN !== G.waveSeen) {
    G.waveSeen = G.waveN;
    const w = G.waves[G.waves.length - 1];
    if (w) {
      ring(w[0], w[1], 8, '#7dffe0', 0.7);
      const y = map.ground(w[0], w[1]) ?? 0;
      Fx.flash(w[0], y + 2, w[1], '#7dffe0', 2.5, 0.5);
      Fx.many(40, () => {
        const a = R() * 6.28;
        Fx.puff(w[0] + Math.cos(a), y + 0.3, w[1] + Math.sin(a), {
          v: [Math.cos(a) * 6, 2 + R() * 5, Math.sin(a) * 6],
          s: 0.5,
          e: 0.1,
          l: 0.9,
          c: '#c8fff2',
          k: 1,
          add: 1,
          d: 1.5,
        });
      });
    }
    snd('rev');
    say('Back on your feet');
  }
  map.peaks.forEach((c, i) => {
    map.spots.beams[i].visible = !(G.open & (1 << i));
    c.on = G.open & (1 << i) ? 0 : new Set(G.players.map((p) => plateOf(c, p)).filter(Boolean)).size;
    if (G.open & (1 << i) || !host) return;
    const { x, z } = c.t,
      on = (p) => plateOf(c, p);
    const solo = G.mode === 'solo';
    /* alone, one plate is enough but takes longer */ if (solo ? on(me) : c.on > 1) {
      c.hold = (c.hold || 0) + dt;
      if (c.hold >= CHEST_TIME()) {
        if (solo) say('The golden chest is open. Full health and an upgrade.');
        G.open |= 1 << i;
        ring(x, z, 9, '#ffd24a', 0.8);
        for (const p of G.players) {
          heal(p, maxHp(p), 'golden chest');
        }
        G.bonus++;
        grant(2);
      }
    } else c.hold = Math.max(0, (c.hold || 0) - dt * 2);
  });
}
