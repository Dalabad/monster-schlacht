import { snd } from '../audio/playback.js';
import { POOLS, POOL_MOST, SPIT } from '../config/skills.js';
import { num } from '../net/validate.js';
import { G } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { up } from '../entities/player.js';
import { mesh } from '../render/pool.js';
import { map } from '../world/activeMap.js';
import { harm } from './health.js';

/* Seeds that fly and clouds that stay on the ground. Host and guests draw them alike, only the host hurts. */
const mark = (shape, c, o, r, l, x, y, z) => {
  const m = mesh(shape, c, o),
    e = { m, r, l, L: l, still: 1 };
  m.position.set(x, y, z);
  G.fx.push(e);
  return e;
};

/* ---------- seeds ---------- */
function fly(id, x, z, vx, vz, more) {
  const y = (map.ground(x, z) ?? 0) + 1;
  (G.spits ||= []).push({
    id,
    x,
    y,
    z,
    vx,
    vz,
    l: SPIT.life,
    ...more,
    e: mark('s', '#d8f06a', 1, 0.24, 9, x, y, z),
  });
  snd('pop', x, z);
}

export const spit = (f, p) => spitAt(f, Math.atan2(p.x - f.x, p.z - f.z), f.d.a);

/* a seed in the direction a, d: its damage */
export function spitAt(f, a, d) {
  fly(
    (G.spitN = (G.spitN || 0) + 1),
    f.x + Math.sin(a) * 0.7,
    f.z + Math.cos(a) * 0.7,
    Math.sin(a) * SPIT.speed,
    Math.cos(a) * SPIT.speed,
    { a: d, by: f.d.id },
  );
}

function spitStep(s, dt) {
  s.l -= dt;
  s.x += s.vx * dt;
  s.z += s.vz * dt;
  const g = map.ground(s.x, s.z);
  let end = s.l <= 0 || g === null || g > s.y + 0.6;
  if (!end) s.y += (g + 0.9 - s.y) * Math.min(1, dt * 6);
  s.e.m.position.set(s.x, s.y, s.z);
  Fx.puff(s.x, s.y, s.z, { s: 0.34, e: 0.08, l: 0.25, c: '#c8ff7a', c2: '#5fae4a', a: 0.7, k: 1 });
  for (const p of G.players) {
    if (end || !up(p) || Math.hypot(p.x - s.x, p.z - s.z) > SPIT.r || Math.abs(p.y + 0.9 - s.y) > 1.3)
      continue;
    end = true;
    if (G.mode !== 'guest') harm(p, s.a, 0, s.by);
  }
  if (!end) return true;
  s.e.l = 0;
  Fx.sparks(s.x, s.y, s.z, 5, '#d8f06a', 3);
  return false;
}

/* ---------- clouds ---------- */
function lay(id, x, z, r, l, kind, more) {
  const y = map.ground(x, z);
  if (y === null) return;
  const q = { id, x, y, z, r, l, L: l, kind, ...more };
  q.marks = [mark('disc', POOLS[kind].c, 0.34, r, l, x, y + 0.11, z)];
  if (POOLS[kind].c2) q.marks.push(mark('ring', POOLS[kind].c2, 0.75, r, l, x, y + 0.13, z));
  (G.pools ||= []).push(q);
  if (G.pools.length > POOL_MOST) lift(G.pools.shift());
}

const lift = (q) => q.marks.forEach((e) => (e.l = 0));

/* a cloud that hurts every hero in it. by: what it came from, boss: hits like a boss */
export function pool(x, z, r, time, a, by, boss = 0, kind = 0) {
  if (G.mode !== 'guest') lay((G.poolN = (G.poolN || 0) + 1), x, z, r, time, kind, { a, by, boss });
}

const SWELL = 0.35; // s until a cloud has its full size, and until it is gone

function poolStep(q, dt) {
  q.l -= dt;
  const r = q.r * Math.max(0.05, Math.min(1, (q.L - q.l) / SWELL, q.l / SWELL));
  for (const e of q.marks) e.r = r;
  const fire = POOLS[q.kind].fire;
  Fx.many(dt * 5 * q.r, () => {
    const a = Math.random() * 6.28,
      d = Math.sqrt(Math.random()) * r;
    Fx.puff(q.x + Math.cos(a) * d, q.y + 0.25, q.z + Math.sin(a) * d, {
      v: [Fx.any(0.3), 0.5 + Math.random() * 0.6, Fx.any(0.3)],
      ...(fire
        ? { s: 0.6, e: 0.1, l: 0.6, c: '#ffc060', c2: '#ff4a1e', a: 0.9, k: 1, add: 1 }
        : { s: 0.7, e: 1.5, l: 1, c: POOLS[q.kind].c, a: 0.4 }),
    });
  });
  if (G.mode !== 'guest' && r > q.r * 0.9)
    for (const p of G.players)
      if (up(p) && Math.hypot(p.x - q.x, p.z - q.z) < r && Math.abs(p.y - q.y) < 1.6)
        harm(p, q.a, q.boss, q.by);
  if (q.l > 0) return true;
  lift(q);
  return false;
}

export function hazards(dt) {
  G.spits = (G.spits || []).filter((s) => spitStep(s, dt));
  G.pools = (G.pools || []).filter((q) => poolStep(q, dt));
}

/* when the boss falls or the valley changes */
export function clearHazards() {
  for (const s of G.spits || []) s.e.l = 0;
  for (const q of G.pools || []) lift(q);
  G.spits = [];
  G.pools = [];
}

/* ---------- online ---------- */
const near = (v) => +v.toFixed(1);

export const packHazards = () => [
  (G.spits || []).slice(-30).map((s) => [s.id, near(s.x), near(s.z), near(s.vx), near(s.vz)]),
  (G.pools || []).map((q) => [q.id, near(q.x), near(q.z), q.r, near(q.l), q.kind]),
];

export function readHazards(l) {
  if (!Array.isArray(l) || !Array.isArray(l[0]) || !Array.isArray(l[1])) return;
  const at = (v) => num(v, -200, 200);
  for (const s of l[0].slice(0, 30)) {
    const id = Array.isArray(s) ? num(s[0], 0, 1e7) : 0;
    if (id <= (G.spitSeen || 0)) continue;
    G.spitSeen = id;
    fly(id, at(s[1]), at(s[2]), num(s[3], -40, 40), num(s[4], -40, 40));
  }
  const there = new Set();
  for (const q of l[1].slice(0, POOL_MOST)) {
    if (!Array.isArray(q)) continue;
    const id = num(q[0], 0, 1e7);
    there.add(id);
    if (id <= (G.poolSeen || 0)) continue;
    G.poolSeen = id;
    lay(
      id,
      at(q[1]),
      at(q[2]),
      num(q[3], 0.5, 8),
      num(q[4], 0.1, 60),
      Math.floor(num(q[5], 0, POOLS.length - 1)),
    );
  }
  for (const q of G.pools || []) if (!there.has(q.id)) q.l = Math.min(q.l, SWELL);
}
