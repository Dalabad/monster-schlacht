import { snd } from '../audio/playback.js';
import { BEAR, BOSS } from '../config/enemies.js';
import { GLOOM } from '../config/skills.js';
import { R } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { up } from '../entities/player.js';
import { mesh } from '../render/pool.js';
import { pool } from './hazards.js';
import { harm } from './health.js';
import { say } from '../ui/message.js';
import { map } from '../world/activeMap.js';

/* warnings on the ground: the ring grows until it reaches the full circle, then it strikes. Host and guest draw them alike, only the host hurts. */
export function warn(x, z, r, t) {
  ring(x, z, r, '#ff4a3c', t);
  const y = (map.ground(x, z) ?? 0) + 0.13,
    m = mesh('disc', '#ff4a3c', 0.28);
  m.position.set(x, y, z);
  G.fx.push({ m, r, l: t, L: t, still: 1 });
  const e = mesh('wave', '#ffd0a0');
  e.position.set(x, y + 0.02, z);
  G.fx.push({ m: e, r, l: t, L: t, still: 1 });
}

/* kind 0: roots, 1: something lands, 2: a cloud of spores */
function burst(x, z, r, kind) {
  const y = map.ground(x, z) ?? 0;
  for (let i = 0; i < (kind ? 0 : 6); i++) {
    const a = (i / 6) * 6.28 + R(),
      q = r * (0.25 + R() * 0.55),
      m = mesh('spike', '#6b4430', 1, 1);
    m.position.set(x + Math.cos(a) * q, y - 0.2, z + Math.sin(a) * q);
    m.rotation.set(Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35);
    G.fx.push({ m, r: 0.5 + r * 0.16 + R() * 0.3, l: 0.55, L: 0.55, pop: 1 });
  }
  for (let i = 0; i < 10; i++)
    Fx.dust(x + Fx.any(r), y, z + Fx.any(r), 2, 4, kind === 2 ? '#9a5fd0' : '#a88a7a', 1);
  snd('fall', x, z);
  if (r > 2 && Math.hypot(me.x - x, me.z - z) < 14) G.shake = Math.max(G.shake, 0.18);
}

/* something will hit this circle in t seconds. more: leap (the boss lands there), boss (hits like a boss), by (the monster), kind (see burst), pool (the cloud that it leaves) */
export function strike(x, z, r, t, a, more = {}) {
  if (map.ground(x, z) === null) return;
  const s = { id: (G.strikeN = (G.strikeN || 0) + 1), x, z, r, t, a, ...more };
  G.strikes.push(s);
  warn(x, z, r, t);
}

export function strikes(dt) {
  for (const s of G.strikes) {
    s.t -= dt;
    if (s.leap && G.boss && !G.boss.dead && s.t < 0.4) {
      const k = Math.min(1, dt / Math.max(dt, s.t + dt));
      G.boss.x += (s.x - G.boss.x) * k;
      G.boss.z += (s.z - G.boss.z) * k;
    }
    if (s.t > 0) continue;
    s.end = 1;
    burst(s.x, s.z, s.r, s.kind);
    if (s.pool) pool(s.x, s.z, s.pool.r, s.pool.time, GLOOM.a, 'boss cloud', 1);
    if (s.a && G.mode !== 'guest')
      for (const p of G.players)
        if (up(p) && Math.hypot(p.x - s.x, p.z - s.z) < s.r + 0.2)
          harm(p, s.a, s.boss, s.by || (s.leap ? 'boss leap' : 'boss strike'));
  }
  G.strikes = G.strikes.filter((s) => !s.end);
  const b = G.boss;
  if (!b || b.dead || G.mode === 'guest') return;
  const Q = b.d.bear || G.stage ? { ...BOSS, ...BEAR } : BOSS,
    rage = b.hp < b.max * 0.5,
    L = G.players.filter(up),
    ahead = (p, t) => [p.x + (p.gx || 0) * t, p.z + (p.gz || 0) * t];
  if (!L.length) return;
  if (rage && !G.rage) {
    G.rage = 1;
    say(`${b.d.name} is furious!`);
    snd('horn');
  }
  b.root = (b.root ?? 3) - dt;
  b.leap = (b.leap ?? 5) - dt * (rage ? 1.4 : 1);
  if (b.root <= 0) {
    b.root = (rage ? Q.fast : Q.every) * (G.hard ? 0.85 : 1);
    const more = b.d.gloom ? { boss: 1, kind: 2, pool: GLOOM } : { boss: 1 };
    for (const p of L) {
      strike(...ahead(p, Q.warn), Q.r, Q.warn, Q.a, more);
      if (b.d.gloom) {
        const a = R() * 6.28,
          d = GLOOM.near + R() * (GLOOM.far - GLOOM.near);
        strike(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, Q.r, Q.warn, Q.a, more);
      } else strike(...ahead(p, Q.warn * 0.35), Q.r, Q.warn, Q.a, more);
      if (rage) {
        const a = R() * 6.28,
          [x, z] = ahead(p, Q.warn * 0.7);
        strike(x + Math.cos(a) * 5, z + Math.sin(a) * 5, Q.r, Q.warn + 0.25, Q.a, more);
      }
    }
  }
  if (b.leap <= 0 && !G.strikes.some((s) => s.leap)) {
    const far = L.map((p) => [Math.hypot(p.x - b.x, p.z - b.z), p]).sort((p, q) => q[0] - p[0])[0];
    if (far[0] > Q.leapAt) {
      b.leap = Q.leapEvery;
      let [x, z] = ahead(far[1], Q.leapWarn * 0.8);
      const l = Math.hypot(x - b.x, z - b.z),
        k = l > 60 ? 1 : Math.min(1, Q.reach / l);
      x = b.x + (x - b.x) * k;
      z = b.z + (z - b.z) * k;
      strike(x, z, Q.leapR, Q.leapWarn, Q.leapA, {
        leap: 1,
        boss: 1,
        ...(b.d.gloom && { kind: 2, pool: { r: GLOOM.leapR, time: GLOOM.time } }),
      });
    }
  }
}
