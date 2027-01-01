import { snd } from '../audio/playback.js';
import { CHARGE, DIG, DROP, HOP, ROOTS, SPIT, STEAL, TRAIL, WARD } from '../config/skills.js';
import { R } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { up } from '../entities/player.js';
import { say } from '../ui/message.js';
import { pool, spit } from './hazards.js';
import { FALL, PATH, strike } from './strikes.js';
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
    strike(...f.to, HOP.r, HOP.time, f.d.a, { by: f.d.id, kind: 1 });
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
};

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

/* what guests have to know about a monster: 1 below ground, 2 in the air, 3 flees with coins, 4 charges, 5 stunned */
export const stateOf = (f) =>
  f.under ? 1 : f.air > 0 ? 2 : f.away > 0 ? 3 : f.stun > 0 ? 5 : f.rush > 0 ? 4 : 0;

export function readState(f, s) {
  f.under = s === 1 ? 1 : 0;
  if (s === 2 && !f.flew) f.air = HOP.time;
  f.flew = s === 2;
  f.took = s === 3;
  f.rush = s === 4 ? 1 : 0;
  f.stun = s === 5 ? 1 : 0;
}

/* how far above its place a monster is drawn */
export const liftOf = (f) =>
  (f.air > 0 ? Math.sin((f.air / HOP.time) * Math.PI) * HOP.high : 0) - (f.sink || 0) * f.sc * 0.82;
