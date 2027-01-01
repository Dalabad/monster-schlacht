import { snd } from '../audio/playback.js';
import { R } from '../core/math.js';
import { G, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { arrowTrail, duoWear } from '../effects/duoTrail.js';
import { dress } from '../effects/duoSkin.js';
import { near } from '../entities/foes.js';
import { area, hurt, setArm } from '../systems/damage.js';
import { duoPower, missedDuo, shotDuo } from '../systems/duo.js';
import { map } from '../world/activeMap.js';

/* how each weapon wears its duo in flight, see duoWear */
const WEAR = {
  rock: { n: 95, s: 1.25, w: 0.25, halo: 1.7, back: 0.05 },
  log: { n: 130, s: 1.6, w: 0.9, halo: 2.6, back: 0.08 },
  bee: { n: 44, s: 1, w: 0.15, halo: 1.35, back: 0.08 },
  harpoon: { n: 85, s: 1.15, w: 0.5, halo: 1.9, back: 0.05 },
};

/* splinters and dust where a rock hits */
function chips(x, y, z) {
  Fx.dust(x, y, z, 4, 2.4, '#b9bccb', 0.5);
  Fx.many(8, () =>
    Fx.puff(x, y, z, {
      v: [Fx.any(4.5), 1.5 + R() * 4, Fx.any(4.5)],
      s: 0.17,
      e: 0.1,
      l: 0.35 + R() * 0.25,
      c: '#8b8fa6',
      c2: '#5e6278',
      g: 16,
    }),
  );
  snd('knock', x, z);
}

export function moveShots(dt) {
  for (const s of G.shots) {
    if (s.step) {
      s.step(s, dt, s.m.position);
      continue;
    }
    const q = s.m.position;
    if (s.bomb) {
      s.l -= dt;
      let end = s.l <= 0;
      for (let k = 0; k < 2 && !end; k++) {
        q.x += (s.vx * dt) / 2;
        q.y += (s.vy * dt) / 2;
        q.z += (s.vz * dt) / 2;
        const g = map.ground(q.x, q.z);
        end =
          g === null ||
          q.y < g - 0.5 ||
          G.foes.some(
            (f) =>
              !f.dead &&
              !f.under &&
              Math.hypot(f.x - q.x, f.z - q.z) < f.d.r + 0.4 &&
              Math.abs(f.y + 0.5 * f.sc - q.y) < f.sc * 0.8 + 0.5,
          );
      }
      s.m.rotation.x += dt * 14;
      Fx.many(dt * 70, () =>
        Fx.puff(q.x - s.vx * R() * 0.02, q.y, q.z - s.vz * R() * 0.02, {
          v: [Fx.any(0.4), 0.4, Fx.any(0.4)],
          s: 0.4,
          e: 1.1,
          l: 0.45,
          c: '#cfc8c6',
          c2: '#8a8488',
          a: 0.4,
          d: 1,
        }),
      );
      Fx.many(dt * 40, () =>
        Fx.puff(q.x - s.vx * 0.012, q.y, q.z - s.vz * 0.012, {
          s: 0.75,
          e: 0.2,
          l: 0.12,
          c: '#ffb050',
          k: 1,
          add: 1,
          a: 0.7,
        }),
      );
      if (end) {
        s.end = 1;
        const y1 = map.ground(q.x, q.z) ?? q.y;
        ring(q.x, q.z, s.r, '#ffb070', 0.35, y1);
        Fx.explode(q.x, Math.max(y1, q.y - 0.5), q.z, s.r);
        setArm('cannon');
        area(q.x, q.z, s.r, s.d, s.p);
        setArm(null);
        snd('bang', q.x, q.z);
      }
      continue;
    }
    s.l -= dt;
    if (s.l <= 0) {
      s.end = 1;
      if (s.kind === 'arrow' && s.duo) missedDuo(s.p);
      s.duo = null;
    }
    if (s.kind !== 'arrow') s.duo = shotDuo(s.p, s.id, s.duo);
    if (s.w.home) {
      /* each bee keeps its own enemy and looks for a free one when that is gone */ if (
        !s.aim ||
        s.aim.dead ||
        s.aim.under ||
        !G.foes.includes(s.aim)
      )
        s.aim =
          near(
            q.x,
            q.z,
            14,
            G.shots.filter((o) => o !== s && !o.end && o.w?.home).map((o) => o.aim),
          ) || near(q.x, q.z, 14);
      const f = s.aim;
      if (f) {
        const dx = f.x - q.x,
          dy = f.y + 0.5 - q.y,
          dz = f.z - q.z,
          l = Math.hypot(dx, dy, dz) || 1,
          k = Math.min(1, dt * 7);
        s.vx += ((dx / l) * s.w.v - s.vx) * k;
        s.vy += ((dy / l) * s.w.v - s.vy) * k;
        s.vz += ((dz / l) * s.w.v - s.vz) * k;
      }
    }
    q.x += s.vx * dt;
    q.z += s.vz * dt;
    q.y += s.vy * dt;
    if (s.w.roll) {
      const g = map.ground(q.x, q.z);
      if (g === null) s.end = 1;
      else q.y += (g + 0.5 - q.y) * Math.min(1, dt * 14);
      s.m.rotation.x += (dt * s.w.v) / 0.5;
      Fx.many(dt * 34, () =>
        Fx.dust(q.x + Fx.any(1) * Math.cos(s.yaw), q.y - 0.5, q.z - Fx.any(1) * Math.sin(s.yaw), 1, 1.2),
      );
    } else if (s.w.toss) {
      s.vy -= s.w.toss * dt;
      s.m.rotation.x += dt * 11;
      s.m.rotation.z += dt * 5;
      const g = map.ground(q.x, q.z);
      Fx.many(dt * 26, () =>
        Fx.puff(q.x, q.y, q.z, { v: [0, 0.2, 0], s: 0.34, e: 0.12, l: 0.28, c: '#d5d9e4', a: 0.35 }),
      );
      if (g === null || q.y < g + 0.12) {
        s.end = 1;
        if (g !== null) chips(q.x, g + 0.15, q.z);
      }
    } else {
      if (s.w.home) {
        s.yaw = Math.atan2(s.vx, s.vz);
        s.m.rotation.z = Math.sin(now * 38 + s.vx) * 0.22;
        q.y += Math.sin(now * 17 + s.rr * 40 + s.l) * dt * 0.8;
      }
      s.m.rotation.y = s.yaw;
      s.m.rotation.x = -Math.atan2(s.vy, Math.hypot(s.vx, s.vz));
      if (s.m.bub) {
        const k = s.rr * 1.7,
          o = Math.sin(now * 15) * 0.07;
        s.m.bub.position.copy(q);
        s.m.bub.scale.set(k * (1 + o), k * (1 - o), k);
        Fx.many(dt * 26, () =>
          Fx.puff(q.x, q.y, q.z, {
            v: [Fx.any(0.6), 0.4, Fx.any(0.6)],
            s: 0.22,
            e: 0.1,
            l: 0.5,
            c: '#c8f6ff',
            k: 1,
            add: 1,
            a: 0.7,
          }),
        );
      } else if (s.kind === 'arrow' && s.duo) arrowTrail(q, s, dt);
      else if (!s.w.home)
        Fx.many(dt * 55, () =>
          Fx.puff(q.x - s.vx * 0.02, q.y, q.z - s.vz * 0.02, {
            s: 0.3,
            e: 0.08,
            l: 0.2,
            c: '#ffe2a8',
            k: 1,
            add: 1,
            a: 0.45,
          }),
        );
    }
    if (WEAR[s.kind]) {
      const power = duoPower(s.p);
      duoWear(s.m, s.duo, power, dt, WEAR[s.kind], s.vx, s.vz);
      if (s.m.bub) dress(s.m.bub, s.duo, power);
    }
    for (const f of G.foes)
      if (
        !f.dead &&
        !f.under &&
        !s.hit.includes(f) &&
        Math.abs(f.y + 0.5 * f.sc - q.y) < 1.3 * f.sc + 0.5 &&
        Math.hypot(f.x - q.x, f.z - q.z) < f.d.r + s.rr
      ) {
        s.hit.push(f);
        setArm(s.id, s.duo);
        hurt(f, s.d, s.p, s.w.slow);
        setArm(null);
        s.duo = null; // used up: the rest of an arrow's flight looks normal, other shots choose again
        if (s.w.slow)
          Fx.many(6, () =>
            Fx.puff(q.x, q.y, q.z, {
              v: [Fx.any(4), 1 + R() * 3, Fx.any(4)],
              s: 0.3,
              e: 0.12,
              l: 0.4,
              c: '#d6fbff',
              k: 1,
              add: 1,
              g: 9,
            }),
          );
        else if (s.w.roll) Fx.dust(f.x, f.y, f.z, 3, 3);
        if (--s.n <= 0) {
          s.end = 1;
          if (s.w.toss) chips(q.x, q.y, q.z);
          break;
        }
        if (s.w.toss) {
          chips(q.x, q.y, q.z);
          const e = near(q.x, q.z, 8, s.hit);
          if (!e) {
            s.end = 1;
            break;
          }
          const dx = e.x - q.x,
            dz = e.z - q.z,
            l = Math.hypot(dx, dz) || 1,
            T = Math.max(0.28, l / (s.w.v * 0.75));
          s.vx = dx / T;
          s.vz = dz / T;
          s.vy = (e.y + 0.5 * e.sc - q.y) / T + (s.w.toss * T) / 2;
          s.l = 1.5;
          break;
        }
      }
  }
}
