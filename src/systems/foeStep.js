import { snd } from '../audio/playback.js';
import { HARD, foePace } from '../config/difficulty.js';
import { CHILL_RANGE } from '../config/heroes.js';
import { NEST } from '../config/nests.js';
import { ROLL, STORM } from '../config/skills.js';
import { PI, R } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { CALM, addFoe } from '../entities/foes.js';
import { base, up } from '../entities/player.js';
import { bossStep } from './bossFight.js';
import { harm } from './health.js';
import { skillLooks, useSkill } from './foeSkills.js';
import { kill } from './kills.js';
import { few, pickFoe, ringSpot } from './spawner.js';
import { strikes } from './strikes.js';
import { steal } from './thief.js';
import { map } from '../world/activeMap.js';

export function moveFoes(dt) {
  strikes(dt);
  bossStep(dt);
  skillLooks(dt);
  const L = G.players.filter(up);
  for (const f of G.foes) {
    f.t += dt;
    f.born = Math.min(1, f.born + dt * 3);
    f.wait = Math.max(0, (f.wait || 0) - dt);
    /* a new one does no harm yet */ f.hit = Math.max(0, f.hit - dt);
    f.slow = Math.max(0, f.slow - dt);
    let p = null,
      l = 1e9;
    for (const q of L) {
      const e = Math.hypot(q.x - f.x, q.z - f.z);
      if (e < l) {
        l = e;
        p = q;
      }
    }
    if (f.d.core) {
      f.y = map.ground(f.x, f.z) ?? f.y;
      continue;
    }
    if (f.d.mend && (f.cast = (f.cast ?? 1.5) - dt) <= 0) {
      f.cast = 3;
      if (Math.hypot(f.x - me.x, f.z - me.z) < 45) ring(f.x, f.z, 8, '#9fff8a', 0.7);
      for (const o of G.foes)
        if (o !== f && !o.dead && !o.d.core && !o.d.boss && Math.hypot(o.x - f.x, o.z - f.z) < 8) {
          if (G.mode !== 'guest') o.hp = Math.min(o.max, o.hp + o.max * 0.22);
          Fx.puff(o.x, o.y + o.sc, o.z, {
            v: [0, 1.5, 0],
            s: 0.5,
            e: 0.1,
            l: 0.6,
            c: '#b8ff9a',
            k: 1,
            add: 1,
          });
        }
    }
    if (f.d.blink && G.mode !== 'guest' && p && (f.cast = (f.cast ?? 2 + R() * 2) - dt) <= 0) {
      f.cast = 3.5 + R() * 2;
      if (l > 8 && l < 34) {
        const a = p.dir + PI + R() - 0.5,
          x = p.x + Math.sin(a) * 6,
          z = p.z + Math.cos(a) * 6,
          y = map.ground(x, z);
        if (y !== null) {
          const poof = () =>
            Fx.many(12, () =>
              Fx.puff(f.x, f.y + 1, f.z, {
                v: [Fx.any(3), Fx.any(3), Fx.any(3)],
                s: 0.5,
                e: 0.1,
                l: 0.45,
                c: '#b8a0ff',
                k: 1,
                add: 1,
              }),
            );
          poof();
          f.x = x;
          f.z = z;
          f.y = y;
          f.born = 0.2;
          f.wait = CALM;
          poof();
        }
      }
    }
    if (G.mode === 'guest') {
      const k = Math.min(1, dt * 9);
      if (Math.hypot(f.tx - f.x, f.tz - f.z) > 9) {
        f.x = f.tx;
        f.z = f.tz;
      }
      f.x += (f.tx - f.x) * k;
      f.z += (f.tz - f.z) * k;
      if (f.face !== undefined) f.dir = f.face;
      else if (f.rush || f.took || f.high || f.d.roll) {
        if (Math.hypot(f.tx - f.x, f.tz - f.z) > 0.02) f.dir = Math.atan2(f.tx - f.x, f.tz - f.z);
      } else if (p && !f.stun) f.dir = Math.atan2(p.x - f.x, p.z - f.z);
    } else if (p) {
      const dx = (p.x - f.x) / (l || 1),
        dz = (p.z - f.z) / (l || 1);
      let sp =
          f.d.sp *
          (G.hard ? HARD.speed : 1) *
          (f.slow ? 0.5 : 1) *
          (l < CHILL_RANGE && !f.d.boss ? 1 - base(p, 'chill') / 100 : 1) *
          foePace(G.t / 60),
        vx = dx,
        vz = dz;
      f.dir = Math.atan2(dx, dz);
      f.mad -= dt;
      const calm = f.nest !== undefined && l > NEST.sight && f.mad <= 0;
      if (calm) {
        const h = map.places.nest[f.nest],
          a = h.x - f.x,
          b = h.z - f.z,
          e = Math.hypot(a, b) || 1;
        if (e > 9) {
          vx = a / e;
          vz = b / e;
          sp *= 0.7;
        } else {
          vx = Math.sin(f.id + f.t * 0.2);
          vz = Math.cos(f.id + f.t * 0.2);
          sp *= 0.25;
        }
        f.dir = Math.atan2(vx, vz);
      }
      const go = useSkill(f, p, l, dt, calm);
      if (go) {
        vx = go[0];
        vz = go[1];
        sp *= go[2];
      }
      if (f.d.mend && !calm && l < 11) {
        vx = -dx;
        vz = -dz;
      }
      if (f.d.dash && !calm) {
        f.dash -= dt;
        if (f.dash < 0) f.dash = 4.5;
        if (f.dash < 0.9) {
          sp *= 4.2;
          vx = f.ax;
          vz = f.az;
          f.dir = Math.atan2(vx, vz);
        } else if (f.dash < 1.5) {
          sp = 0;
          f.ax = dx;
          f.az = dz;
        }
      }
      if (l < f.d.r + 0.3 && !f.d.dash && !go) {
        vx = vz = 0;
      }
      for (const o of G.foes)
        if (o !== f) {
          const a = f.x - o.x,
            b = f.z - o.z,
            m = f.d.r + o.d.r;
          if (Math.abs(a) < m && Math.abs(b) < m) {
            const q = a * a + b * b;
            if (q < m * m && q > 1e-4) {
              const s = Math.sqrt(q);
              vx += (a / s) * 0.7;
              vz += (b / s) * 0.7;
            }
          }
        }
      const nx = f.x + vx * sp * dt,
        nz = f.z + vz * sp * dt;
      if (map.ground(nx, nz) !== null) {
        f.x = nx;
        f.z = nz;
      }
      if (
        !f.wait &&
        !f.under &&
        !(f.air > 0) &&
        /* whoever jumps over its landing is not hurt by its touch either */ !(f.d.hop && p.air > 0.08) &&
        l < f.d.r * (1 + ROLL.size * (f.grow || 0)) + 0.75 &&
        Math.abs(p.y - f.y) < 1.5 + f.sc * 0.3
      ) {
        if (f.d.boom) {
          kill(f);
          continue;
        }
        if (f.d.steal && !f.away) steal(f, p);
        f.hitHero = 1;
        if (!(f.stun > 0))
          harm(
            p,
            f.d.a * (1 + ROLL.hit * (f.grow || 0)),
            f.d.boss,
            f.d.boss ? (f.rush > 0 ? 'boss charge' : 'boss touch') : f.d.id,
          );
      }
      if (l > (f.roam ? 48 : 70) && !f.d.boss && f.nest === undefined && !f.away) {
        const s = ringSpot();
        if (s) [f.x, f.z] = s;
      }
    }
    const g = (map.ground(f.x, f.z) ?? f.y) + (f.high ? STORM.high : 0);
    f.y += (g - f.y) * Math.min(1, dt * (f.d.storm ? 4 : 7));
    if (me && !me.down) {
      const e = Math.hypot(me.x - f.x, me.z - f.z);
      if (f.d.push && e < 4.5) {
        me.px += ((me.x - f.x) / e) * 22 * dt;
        me.pz += ((me.z - f.z) / e) * 22 * dt;
      }
      if (f.d.slow && e < 4) me.mire = 1;
    }
  }
  if (me) {
    me.mired = me.mire;
    me.mire = 0;
  }
  if (G.boss && !G.boss.dead && G.mode !== 'guest') {
    if (!(G.boss.stun > 0 || G.boss.rush > 0)) G.slam -= dt;
    if (G.slam <= 0) {
      G.slam = G.hard ? HARD.slamEvery : 5;
      /* no shock ring from the air */
      if (!G.boss.high) G.slams++;
      for (const p of G.players)
        if (!G.boss.high && up(p) && p.air < 0.08 && Math.hypot(p.x - G.boss.x, p.z - G.boss.z) < 12)
          harm(p, G.hard ? HARD.slam : 15, 1, 'boss ring');
      for (let i = 0; i < few(4); i++)
        addFoe(G.stage ? pickFoe(G.t / 60) : 0, G.boss.x + R() * 6 - 3, G.boss.z + R() * 6 - 3);
    }
  }
  if (G.boss && G.slams !== G.slamsSeen) {
    G.slamsSeen = G.slams;
    ring(G.boss.x, G.boss.z, 12, '#ff5a3c', 0.5);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 6.28;
      Fx.dust(G.boss.x + Math.cos(a) * 5, G.boss.y, G.boss.z + Math.sin(a) * 5, 2, 5, '#a88a7a', 1.3);
    }
    snd('slam', G.boss.x, G.boss.z);
    G.shake = 0.4;
  }
}
