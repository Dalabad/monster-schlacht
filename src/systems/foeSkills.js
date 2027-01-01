import { snd } from '../audio/playback.js';
import {
  CHARGE,
  CHIME,
  DIG,
  DROP,
  HOP,
  ROLL,
  ROOTS,
  SPIT,
  STEAL,
  STORM,
  TRAIL,
  TURN,
  WARD,
} from '../config/skills.js';
import { R } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { up } from '../entities/player.js';
import { say } from '../ui/message.js';
import { pool, spit } from './hazards.js';
import { BOLT, FALL, PATH, frost, strike } from './strikes.js';
import { map } from '../world/activeMap.js';

/* What monsters do besides running at a hero, see config/skills.js */
const ahead = (p, t) => [p.x + (p.gx || 0) * t, p.z + (p.gz || 0) * t];

/* Each skill gets the monster, the nearest hero, the distance and the time. It returns [x, z, speed] when the monster shall not simply run at the hero. dx, dz: direction to the hero */
const SKILLS = {
  spit(f, p, l, dt, dx, dz) {
    f.cast = (f.cast ?? 1 + R()) - dt;
    if (l > SPIT.stop) return null;
    if (f.cast <= 0) {
      f.cast = SPIT.every * (0.85 + R() * 0.3);
      spit(f, p);
    }
    return l < SPIT.near ? [-dx, -dz, 0.7] : [0, 0, 0];
  },
  dig(f, p, l, dt) {
    f.cast = (f.cast ?? 0.5 + R()) - dt;
    if (f.under && (l < DIG.rise || f.cast <= 0)) {
      f.under = 0;
      f.cast = DIG.up;
      f.wait = DIG.calm;
    } else if (!f.under && f.cast <= 0 && l > 4) {
      f.under = 1;
      f.cast = DIG.down;
    }
    return f.under ? [(p.x - f.x) / l, (p.z - f.z) / l, DIG.fast] : null;
  },
  hop(f, p, l, dt, dx, dz) {
    if (f.air > 0) {
      const k = Math.min(1, dt / Math.max(dt, f.air));
      f.x += (f.to[0] - f.x) * k;
      f.z += (f.to[1] - f.z) * k;
      return [0, 0, 0];
    }
    f.cast = (f.cast ?? R() * HOP.rest) - dt;
    if (l > HOP.from) return null;
    if (f.cast > 0) return [dx, dz, 0.3];
    f.cast = HOP.rest * (0.8 + R() * 0.5);
    const [x, z] = ahead(p, HOP.time * 0.5),
      m = Math.hypot(x - f.x, z - f.z) || 1,
      k = Math.min(1, HOP.far / m);
    f.to = [f.x + (x - f.x) * k, f.z + (z - f.z) * k];
    if (map.ground(...f.to) === null) return null;
    f.air = HOP.time;
    strike(...f.to, HOP.r, HOP.time, f.d.a, { by: f.d.id, kind: 1, over: 1 });
    return [0, 0, 0];
  },
  roots(f, p, l, dt, dx, dz) {
    f.cast = (f.cast ?? 1.5) - dt;
    if (f.cast <= 0 && l < ROOTS.from) {
      f.cast = ROOTS.every;
      strike(...ahead(p, ROOTS.warn * 0.6), ROOTS.r, ROOTS.warn, f.d.a, { by: f.d.id });
    }
    return l < ROOTS.near ? [-dx, -dz, 0.8] : null;
  },
  trail(f, p, l) {
    const [x, z] = f.last2 || [1e9, 0];
    if (l < TRAIL.see && Math.hypot(f.x - x, f.z - z) > TRAIL.gap && (G.pools?.length || 0) < TRAIL.most) {
      f.last2 = [f.x, f.z];
      pool(f.x, f.z, TRAIL.r, TRAIL.time, f.d.a, f.d.id, 0, 1);
    }
    return null;
  },
  steal(f, p, l, dt, dx, dz) {
    f.cast = (f.cast ?? 0.4 + R() * 0.6) - dt;
    if (f.cast <= 0 && l < DROP.from) {
      f.cast = DROP.every * (0.8 + R() * 0.4);
      strike(...ahead(p, DROP.time * 0.6), DROP.r, DROP.time, f.d.a, { by: f.d.id, kind: FALL });
    }
    if (!f.away) return null;
    f.away -= dt;
    if (f.away <= 0) f.dead = 1;
    f.dir = Math.atan2(-dx, -dz);
    return [-dx, -dz, STEAL.pace];
  },
  charge,
  chime(f, p, l, dt) {
    f.cast = (f.cast ?? 1 + R() * 2) - dt;
    if (f.cast <= 0 && l < CHIME.from) {
      f.cast = CHIME.every;
      frost(f.x, f.z, CHIME.r, f.d.a, { by: f.d.id });
    }
    return l < CHIME.stop ? [0, 0, 0] : null;
  },
  roll(f, p, l, dt) {
    /* after a hit it rolls on straight, so it does not stay on the hero */
    f.past = f.hitHero ? ROLL.past : Math.max(0, (f.past || 0) - dt);
    f.way = turnTo(f.way ?? f.dir, f.dir, f.past ? 0 : ROLL.turn * dt);
    f.dir = f.way;
    const x = Math.sin(f.way),
      z = Math.cos(f.way),
      rock = map.blocked(f.x + x * 0.8, f.z + z * 0.8, 0.4);
    /* a rock or a hero breaks the snow off */
    if ((rock && rock[2] >= CHARGE.hard && f.grow > 0.15) || f.hitHero) f.grow = 0;
    f.hitHero = 0;
    f.grow = Math.min(1, (f.grow || 0) + (f.d.sp * dt) / ROLL.full);
    return [x, z, 1 + ROLL.pace * f.grow];
  },
  turn(f, p, l, dt) {
    f.way = turnTo(f.way ?? f.dir, f.dir, TURN.rate * dt);
    f.dir = f.way;
    f.cast = (f.cast ?? TURN.every) - dt * (f.hp < f.max * 0.5 ? 1.4 : 1);
    if (f.cast <= 0) {
      f.cast = TURN.every;
      frost(f.x, f.z, TURN.r, f.d.a * 0.5, { boss: 1 });
    }
    return l < f.d.r + 0.3 ? [0, 0, 0] : [Math.sin(f.way), Math.cos(f.way), 1];
  },
  storm,
};

/* the angle a, turned towards b by at most m */
function turnTo(a, b, m) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + Math.max(-m, Math.min(m, d));
}

/* the boss Stormcrow: it circles above a hero and calls lightning, then lands on a marked spot and walks for a while */
function storm(f, p, l, dt, dx, dz) {
  const rage = f.hp < f.max * 0.5,
    all = G.players.filter(up);
  f.cast = (f.cast ?? 2) - dt;
  if (f.cast <= 0) {
    f.cast = rage ? STORM.fast : STORM.every;
    const mark = (q, t, off) => {
      const [x, z] = ahead(q, t),
        a = R() * 6.28;
      strike(x + Math.sin(a) * off, z + Math.cos(a) * off, STORM.r, STORM.warn, STORM.a, {
        boss: 1,
        kind: BOLT,
      });
    };
    for (const q of all) {
      mark(q, STORM.warn * 0.8, 0);
      mark(q, STORM.warn * 0.4, 4);
      if (rage) mark(q, STORM.warn, 6);
    }
  }
  if (f.phase === undefined) {
    f.high = 1;
    f.phase = STORM.up;
  }
  f.phase -= dt;
  if (!f.high) {
    if (f.phase > 0) return null;
    f.high = 1;
    f.phase = STORM.up;
  }
  const landing = G.strikes.some((s) => s.leap);
  if (f.phase <= STORM.landWarn && !landing && f.phase > 0) {
    const q = all[Math.floor(R() * all.length)] || p;
    strike(...ahead(q, 0.5), STORM.landR, STORM.landWarn, STORM.landA, { leap: 1, boss: 1, kind: 1 });
  }
  if (f.phase <= 0) {
    f.high = 0;
    f.phase = STORM.down;
    return null;
  }
  if (landing) return [0, 0, 0];
  /* around the hero, and closer or farther as needed */
  const k = Math.max(-1, Math.min(1, (l - STORM.round) / 4)),
    x = dz + dx * k,
    z = -dx + dz * k,
    m = Math.hypot(x, z) || 1;
  f.dir = Math.atan2(x, z);
  return [x / m, z / m, 1.5];
}

/* the boss Kingtusk: it stands and shows its path, then it runs along it until something hard stops it */
function charge(f, p, l, dt) {
  const still = [0, 0, 0];
  if (f.stun > 0) return still;
  if (f.rush > 0) {
    const s = CHARGE.speed * dt,
      x = f.x + Math.sin(f.way) * s,
      z = f.z + Math.cos(f.way) * s,
      nose = 1.6,
      rock = map.blocked(x + Math.sin(f.way) * nose, z + Math.cos(f.way) * nose, 0.7);
    f.dir = f.way;
    f.rush -= s;
    if (rock && rock[2] >= CHARGE.hard) {
      f.rush = 0;
      f.stun = CHARGE.stun;
    } else if (map.ground(x, z) === null) f.rush = 0;
    else {
      f.x = x;
      f.z = z;
    }
    return still;
  }
  if (f.aim > 0) {
    f.aim -= dt;
    f.dir = f.way;
    if (f.aim <= 0) f.rush = CHARGE.far;
    return still;
  }
  const rage = f.hp < f.max * 0.5;
  f.cast = (f.cast ?? CHARGE.first) - dt;
  if (f.cast > 0) return null;
  f.cast = rage ? CHARGE.fast : CHARGE.every;
  const all = G.players.filter(up),
    q = all[Math.floor(R() * all.length)] || p;
  f.way = Math.atan2(q.x - f.x, q.z - f.z);
  f.aim = CHARGE.aim;
  for (let m = 2; m < CHARGE.far; m += 2.6)
    strike(f.x + Math.sin(f.way) * m, f.z + Math.cos(f.way) * m, CHARGE.r, CHARGE.aim, 0, { kind: PATH });
  return still;
}
const NAMES = Object.keys(SKILLS);

export function useSkill(f, p, l, dt, calm) {
  const name = NAMES.find((k) => f.d[k]);
  if (!name) return null;
  if (calm) {
    f.under = 0;
    return null;
  }
  const d = l || 1;
  return SKILLS[name](f, p, d, dt, (p.x - f.x) / d, (p.z - f.z) / d);
}

/* what everybody sees: the way up and down, the mound, the circle of a warden. Host and guests */
export function skillLooks(dt) {
  const wardens = G.foes.filter((f) => f.d.ward && !f.dead);
  for (const w of wardens) {
    w.glow = (w.glow ?? 0) - dt;
    if (w.glow > 0) continue;
    w.glow = 1.2;
    if (Math.hypot(w.x - me.x, w.z - me.z) < 50) ring(w.x, w.z, WARD.r, '#b6f06a', 1.2);
  }
  for (const f of G.foes) {
    f.warded =
      wardens.length > 0 &&
      !f.d.core &&
      !f.d.boss &&
      wardens.some((w) => w !== f && Math.hypot(w.x - f.x, w.z - f.z) < WARD.r);
    if (f.air > 0) f.air = Math.max(0, f.air - dt);
    if (f.d.steal && (f.away > 0 || f.took)) Fx.sparks(f.x, f.y + 1.6, f.z, dt * 30, '#ffd24a', 1.5);
    if (f.d.charge) chargeLooks(f, dt);
    if (f.d.roll) rollLooks(f, dt);
    if (!f.d.dig) continue;
    if (!!f.under !== !!f.was) {
      f.was = f.under;
      Fx.dust(f.x, f.y, f.z, 9, 3, '#8a6248', 0.8);
      if (!f.under) snd('fall', f.x, f.z);
    }
    f.sink = (f.sink || 0) + ((f.under ? 1 : 0) - (f.sink || 0)) * Math.min(1, dt * 10);
    if (f.under) Fx.dust(f.x, f.y, f.z, dt * 16, 1.2, '#8a6248', 0.5);
  }
}

/* it turns as far as it moves, leaves snow behind and is as big as it has grown */
function rollLooks(f, dt) {
  const m = Math.hypot(f.x - (f.wasX ?? f.x), f.z - (f.wasZ ?? f.z));
  f.wasX = f.x;
  f.wasZ = f.z;
  f.plain ??= f.sc;
  const big = f.plain * (1 + ROLL.size * (f.grow || 0));
  if (f.sc - big > 0.3) Fx.dust(f.x, f.y + 0.5, f.z, 16, 4, '#eef7ff', 1);
  f.sc = big;
  if (m < 2) f.spin = ((f.spin || 0) + m / (0.75 * f.sc)) % 6.2832;
  if (m > 0) Fx.dust(f.x, f.y, f.z, dt * 9, 1, '#eef7ff', 0.5);
}

function chargeLooks(f, dt) {
  if (f.stun > 0) {
    if (!f.dazed) {
      f.dazed = 1;
      say(`${f.d.name} is stunned and takes double damage!`);
      snd('slam', f.x, f.z);
      G.shake = Math.max(G.shake, 0.4);
      Fx.dust(f.x, f.y, f.z, 26, 5, '#a88a7a', 1.4);
    }
    for (let i = 0; i < 4; i++) {
      const a = f.t * 4 + i * 1.57;
      Fx.puff(f.x + Math.sin(a) * 2.2, f.y + f.sc * 1.9, f.z + Math.cos(a) * 2.2, {
        s: 0.5,
        e: 0.1,
        l: 0.22,
        c: '#ffe58a',
        k: 1,
        add: 1,
      });
    }
    if (G.mode !== 'guest') f.stun -= dt;
  } else f.dazed = 0;
  if (f.rush > 0) Fx.dust(f.x, f.y, f.z, dt * 50, 3, '#a88a7a', 1.2);
}

const ROUND = 60; // steps for a direction

/* what guests have to know about a monster: 1 below ground, 2 in the air, 3 flees with coins, 4 charges, 5 stunned, 6 flies high, 10 to 29 how far it has grown, from 30 on its direction */
export const stateOf = (f) =>
  f.under
    ? 1
    : f.air > 0
      ? 2
      : f.away > 0
        ? 3
        : f.stun > 0
          ? 5
          : f.rush > 0
            ? 4
            : f.high
              ? 6
              : f.d.roll
                ? 10 + Math.round((f.grow || 0) * 19)
                : f.d.turn
                  ? 30 + (((Math.round((f.dir / (Math.PI * 2)) * ROUND) % ROUND) + ROUND) % ROUND)
                  : 0;

export function readState(f, s) {
  f.under = s === 1 ? 1 : 0;
  if (s === 2 && !f.flew) f.air = HOP.time;
  f.flew = s === 2;
  f.took = s === 3;
  f.rush = s === 4 ? 1 : 0;
  f.stun = s === 5 ? 1 : 0;
  f.high = s === 6 ? 1 : 0;
  if (f.d.roll) f.grow = s >= 10 ? Math.min(1, (s - 10) / 19) : 0;
  if (f.d.turn && s >= 30) f.face = ((s - 30) / ROUND) * Math.PI * 2;
}

/* how far above its place a monster is drawn */
export const liftOf = (f) =>
  (f.air > 0 ? Math.sin((f.air / HOP.time) * Math.PI) * HOP.high : 0) - (f.sink || 0) * f.sc * 0.82;
