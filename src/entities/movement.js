import { FROST } from '../config/skills.js';
import { snd } from '../audio/playback.js';
import { DROPS } from '../config/drops.js';
import { GLIDE, HERO_STATS } from '../config/heroes.js';
import { SPEED } from '../config/rules.js';
import { CARRY } from '../config/team.js';
import { PI } from '../core/math.js';
import { me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { st } from './player.js';
import { carries } from '../systems/giantAcorn.js';
import { map } from '../world/activeMap.js';

const okStep = (p, x, z) => {
  const g = map.ground(x, z);
  return g !== null && g - p.y < 0.95;
};

/* Walls too high for a jump: jump at the wall and keep running towards it, and the hero climbs, so nobody is trapped in a ravine. */
const CLIMB = 7;
export const wallAt = (p, dx, dz) => {
  const l = Math.hypot(dx, dz);
  if (l < 0.3) return false;
  const g = map.ground(p.x + (dx / l) * 0.5, p.z + (dz / l) * 0.5);
  return g !== null && g - p.y >= 0.9;
};

function climb(p, dx, dz, dt) {
  if (!((p.climb || (p.air > 0.12 && p.vy <= 1)) && wallAt(p, dx, dz))) {
    if (p.climb) {
      p.climb = 0;
      p.vy = 3;
    }
    return false;
  }
  p.climb = (p.climb || 0) + dt;
  p.vy = 0;
  p.air = 0.2;
  p.y += CLIMB * (carries(p) ? CARRY.speed : 1) * dt;
  p.mv = true;
  p.stuck = false;
  turn(p, Math.atan2(dx, dz), dt);
  p.lx = p.x;
  p.lz = p.z;
  if ((p.grip = (p.grip || 0) - dt) <= 0) {
    p.grip = 0.2;
    Fx.dust(p.x + dx * 0.4, p.y, p.z + dz * 0.4, 1.2, 2, '#c8b8a8', 0.6);
    if (p === me) snd('step');
  }
  return true;
}

export function walk(p, dx, dz, dt, jump) {
  if (climb(p, dx, dz, dt)) return;
  const hs = HERO_STATS[p.id],
    g0 = map.ground(p.x, p.z) ?? p.y,
    wet = map.tileAt(p.x, p.z)?.river && p.y < g0 + 0.1 && !hs.swims,
    sp =
      SPEED *
      hs.sp *
      (1 + 0.01 * st(p, 'speed')) *
      (wet ? 0.65 : 1) *
      (p.mired ? 0.6 : 1) *
      (p.frost > 0 ? FROST.pace : 1) *
      (p.swift > 0 ? DROPS[3].sp : 1) *
      (carries(p) ? CARRY.speed : 1) *
      dt;
  p.stuck = false;
  let nx = p.x + dx * sp + p.px * dt,
    nz = p.z + dz * sp + p.pz * dt;
  p.px *= 1 - Math.min(1, dt * 5);
  p.pz *= 1 - Math.min(1, dt * 5);
  if (!okStep(p, nx, nz)) {
    p.stuck = true;
    nx = p.x;
    nz = p.z;
    for (const t of [0.5, -0.5, 1, -1, 1.4, -1.4]) {
      const c = Math.cos(t),
        s = Math.sin(t),
        x = p.x + (dx * c - dz * s) * sp * c,
        z = p.z + (dx * s + dz * c) * sp * c;
      if (okStep(p, x, z)) {
        nx = x;
        nz = z;
        break;
      }
    }
  }
  const b = map.blocked(nx, nz, 0.38);
  if (b) {
    const l = Math.hypot(nx - b[0], nz - b[1]) || 1,
      x = b[0] + ((nx - b[0]) / l) * (b[2] + 0.39),
      z = b[1] + ((nz - b[1]) / l) * (b[2] + 0.39);
    if (okStep(p, x, z)) {
      nx = x;
      nz = z;
    } else {
      nx = p.x;
      nz = p.z;
    }
  }
  p.x = nx;
  p.z = nz;
  const g = map.ground(nx, nz) ?? g0;
  p.vy -= 26 * dt;
  if (GLIDE[p.id] && p.air > 0.1) p.vy = Math.max(p.vy, -GLIDE[p.id]);
  if (p.air < 0.12 && jump) {
    p.vy = hs.jump;
    p.air = 1;
    if (p === me) snd('jump');
  }
  const y = p.y + p.vy * dt;
  if (y <= g || (p.air < 0.05 && p.vy <= 0 && p.y - g < 0.95)) {
    p.y += (g - p.y) * Math.min(1, dt * 22);
    if (Math.abs(g - p.y) < 0.02) p.y = g;
    p.vy = 0;
    if (p === me) {
      if (p.air > 0.3) snd('land');
      p.paces = (p.paces || 0) + Math.hypot(p.x - (p.lx ?? p.x), p.z - (p.lz ?? p.z));
      p.lx = p.x;
      p.lz = p.z;
      if (p.paces > 2.1) {
        p.paces = 0;
        snd(wet ? 'splash' : 'step');
      }
    }
    p.air = 0;
  } else {
    p.y = y;
    p.air += dt;
  }
  p.mv = Math.hypot(dx, dz) > 0.05;
  if (p.mv) turn(p, Math.atan2(dx, dz), dt);
}

/* auto jump: a terrace ahead that one jump can climb */
export const ledge = (p, x, z) => {
  const top = HERO_STATS[p.id].jump ** 2 / 52 - 0.15;
  return (
    Math.hypot(x, z) > 0.2 &&
    [0.45, 0.8].some((d) => {
      const g = map.ground(p.x + x * d, p.z + z * d);
      return g !== null && g - p.y > 0.95 && g - p.y < top;
    })
  );
};

export function turn(p, a, dt) {
  let d = a - p.dir;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  p.dir += d * Math.min(1, dt * 12);
}

/* a hero who is down lies with the whole body on the ground: not over an edge, not into a wall, tilted on a slope. Only the picture turns and moves a little, the place for the rescue stays. */
const BODY = 2.2,
  FLAT = Array.from({ length: 5 }, (_, i) => [0, 0.45, -0.45].map((s) => [i / 4, s])).flat();

export function bed(p) {
  const key = [p.x, p.z, p.dir].map((v) => Math.round(v * 8)).join();
  if (p.bedKey === key) return p.bed;
  p.bedKey = key;
  const g0 = map.ground(p.x, p.z) ?? p.y;
  let best = null;
  for (const [far, n] of [
    [0, 1],
    [0.6, 8],
    [1.2, 12],
    [1.7, 16],
  ]) {
    for (let j = 0; j < n; j++) {
      const b = (j / n) * 2 * PI,
        x = p.x + Math.sin(b) * far,
        z = p.z + Math.cos(b) * far,
        y = map.ground(x, z);
      if (y === null || Math.abs(y - g0) > 0.8) continue;
      for (let i = 0; i < 16; i++) {
        const turnBy = (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * PI) / 8,
          dir = p.dir + turnBy,
          s = Math.sin(dir),
          c = Math.cos(dir),
          head = map.ground(x - s * BODY, z - c * BODY);
        if (head === null) continue;
        let off = 0;
        for (const [t, w] of FLAT) {
          const h = map.ground(x - s * BODY * t + c * w, z - c * BODY * t - s * w);
          off = Math.max(off, h === null ? 9 : Math.abs(h - y - (head - y) * t));
        }
        const cost =
          off * 10 +
          Math.max(0, Math.abs(head - y) - 0.9) * 10 +
          (map.blocked(x - s * BODY * 0.7, z - c * BODY * 0.7, 0.4) ? 1.5 : 0) +
          far * 0.5 +
          Math.abs(turnBy) * 0.12;
        if (!best || cost < best.cost) best = { x, z, y, dir, off, tilt: Math.atan2(head - y, BODY), cost };
      }
    }
    if (best && best.off < 0.12) break;
  }
  return (p.bed = best || { x: p.x, z: p.z, y: g0, dir: p.dir, off: 0, tilt: 0 });
}

/* whoever goes down in the air falls. The partner's own device does it for them. */
export function sink(p, dt) {
  if (p.kind === 'net') return;
  const g = map.ground(p.x, p.z) ?? p.y;
  p.climb = 0;
  p.vy = Math.min(p.vy, 0) - 26 * dt;
  p.y = Math.max(g, p.y + p.vy * dt);
  if (p.y <= g) {
    p.vy = 0;
    p.air = 0;
  }
}
