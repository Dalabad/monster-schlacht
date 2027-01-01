import * as THREE from 'three';
import { snd } from '../audio/playback.js';
import { BEAR, BOSS } from '../config/enemies.js';
import { DROP, FROST, GLOOM } from '../config/skills.js';
import { R, clamp } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { up } from '../entities/player.js';
import { mesh } from '../render/pool.js';
import { HARDER } from '../config/bossFights.js';
import { honey, landed } from './bossFight.js';
import { formOf, perForm } from './bossRules.js';
import { pool, spitAt } from './hazards.js';
import { harm } from './health.js';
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

const UP = new THREE.Vector3(0, 1, 0);

export const PATH = 3,
  FALL = 4,
  WAVE = 5,
  ICE = 6,
  BOLT = 7;

/* kind 0: roots, 1: something lands, 2: a cloud of spores, 3: only shows where the boss will run, 4: a stone that falls from the sky, 5: a ring of frost, 6: spikes of ice, 7: lightning */
function burst(x, z, r, kind) {
  if (kind === PATH || kind === WAVE) return;
  const y = map.ground(x, z) ?? 0;
  for (let i = 0; i < (kind && kind !== ICE ? 0 : 6); i++) {
    const a = (i / 6) * 6.28 + R(),
      q = r * (0.25 + R() * 0.55),
      m = mesh('spike', kind === ICE ? '#b9ecff' : '#6b4430', 1, 1);
    m.position.set(x + Math.cos(a) * q, y - 0.2, z + Math.sin(a) * q);
    m.rotation.set(Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35);
    G.fx.push({ m, r: 0.5 + r * 0.16 + R() * 0.3, l: 0.55, L: 0.55, pop: 1 });
  }
  if (kind === BOLT) return lightning(x, y, z);
  for (let i = 0; i < 10; i++)
    Fx.dust(x + Fx.any(r), y, z + Fx.any(r), 2, 4, { 2: '#9a5fd0', 6: '#e4f6ff' }[kind] || '#a88a7a', 1);
  snd('fall', x, z);
  if (r > 2 && Math.hypot(me.x - x, me.z - z) < 14) G.shake = Math.max(G.shake, 0.18);
}

/* three pieces of a bright zigzag from the sky */
function lightning(x, y, z) {
  let a = [x + Fx.any(3), y + 15, z + Fx.any(3)];
  for (const h of [9.5, 4.5, 0]) {
    const b = h ? [x + Fx.any(1.6), y + h, z + Fx.any(1.6)] : [x, y, z],
      m = mesh('y', '#fff3b0'),
      d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    m.scale.y = d.length();
    m.quaternion.setFromUnitVectors(UP, d.normalize());
    G.fx.push({ m, l: 0.28, L: 0.28, bolt: 1 });
    a = b;
  }
  Fx.sparks(x, y + 0.3, z, 14, '#ffe58a', 7);
  ring(x, z, 3, '#ffe58a', 0.35);
  snd('zap', x, z);
}

/* something will hit this circle in t seconds. more: leap (the boss lands there), boss (hits like a boss), by (the monster), kind (see burst), over (a jump avoids it), pool (the cloud that it leaves) */
export function strike(x, z, r, t, a, more = {}) {
  if (map.ground(x, z) === null) return;
  const s = { id: (G.strikeN = (G.strikeN || 0) + 1), x, z, r, t, a, ...more };
  G.strikes.push(s);
  if (s.kind !== WAVE) warn(x, z, r, t);
}

/* a ring of frost around a monster */
export const frost = (x, z, r, a, more) =>
  strike(x, z, r, FROST.wait + FROST.time, a, { ...more, kind: WAVE });

/* it spreads over the ground. The host hurts; every device slows the heroes that the ring passes, so nothing waits for the net */
function spread(s, dt) {
  const at = (t) => s.r * clamp(1 - t / FROST.time, 0, 1),
    r = at(s.t),
    was = at(s.t + dt),
    y = map.ground(s.x, s.z) ?? 0;
  if (!s.edge) {
    s.edge = ['ring', 'wave'].map((g) => {
      const e = { m: mesh(g, '#b9ecff'), r: 0.01, l: s.t, L: s.t, still: 1 };
      e.m.position.set(s.x, y + 0.2, s.z);
      G.fx.push(e);
      return e;
    });
    snd('tick', s.x, s.z);
  }
  /* before it starts, a small ring trembles around the monster */
  for (const e of s.edge) e.r = r || 1.2 + Math.sin(s.t * 40) * 0.15;
  if (!r) return;
  if (!was) snd('shotfrost', s.x, s.z);
  Fx.many(dt * 60, () => {
    const a = R() * 6.28;
    Fx.puff(s.x + Math.sin(a) * r, y + 0.3, s.z + Math.cos(a) * r, {
      v: [0, 1, 0],
      s: 0.5,
      e: 0.1,
      l: 0.4,
      c: '#e4f6ff',
      k: 1,
    });
  });
  for (const p of G.players) {
    const l = Math.hypot(p.x - s.x, p.z - s.z);
    if (!up(p) || l > r || l <= was || p.air > 0.08 || Math.abs(p.y - y) > 2.5) continue;
    p.frost = FROST.slow;
    if (G.mode !== 'guest') harm(p, s.a, s.boss, s.by || 'boss wave');
  }
}

/* heroes who run slowly because of the cold */
function thaw(dt) {
  for (const p of G.players) {
    if (!(p.frost > 0)) continue;
    p.frost -= dt;
    Fx.many(dt * 14, () =>
      Fx.puff(p.x + Fx.any(0.5), p.y + 0.4 + R(), p.z + Fx.any(0.5), {
        v: [0, 0.4, 0],
        s: 0.3,
        e: 0.05,
        l: 0.5,
        c: '#b9ecff',
        k: 1,
        add: 1,
      }),
    );
  }
}

/* the stone flies in an arc from the thief that threw it, on guests from the nearest one */
function fall(s) {
  if (!s.stone) {
    const far = (f) => Math.hypot(f.x - s.x, f.z - s.z),
      by = G.foes.filter((f) => f.d.steal && !f.dead).sort((p, q) => far(p) - far(q))[0] || s;
    s.stone = { m: mesh('s', '#8583ad', 1, 1), r: 0.42, l: s.t + 0.05, L: s.t + 0.05, still: 1 };
    s.from = [by.x, (by.y ?? map.ground(s.x, s.z) ?? 0) + 2.2, by.z];
    G.fx.push(s.stone);
  }
  const k = clamp(1 - s.t / DROP.time, 0, 1),
    y = map.ground(s.x, s.z) ?? 0,
    [fx, fy, fz] = s.from;
  s.stone.m.position.set(
    fx + (s.x - fx) * k,
    fy + (y - fy) * k + Math.sin(k * Math.PI) * DROP.high,
    fz + (s.z - fz) * k,
  );
  s.stone.m.rotation.set(s.t * 7, s.t * 5, 0);
}

export function strikes(dt) {
  thaw(dt);
  for (const s of G.strikes) {
    s.t -= dt;
    if (s.kind === FALL) fall(s);
    if (s.kind === WAVE) spread(s, dt);
    if (s.leap && G.boss && !G.boss.dead && s.t < 0.4) {
      const k = Math.min(1, dt / Math.max(dt, s.t + dt));
      G.boss.x += (s.x - G.boss.x) * k;
      G.boss.z += (s.z - G.boss.z) * k;
    }
    if (s.t > 0) continue;
    s.end = 1;
    burst(s.x, s.z, s.r, s.kind);
    landed(s);
    if (s.pool) pool(s.x, s.z, s.pool.r, s.pool.time, GLOOM.a, 'boss cloud', 1);
    if (s.a && s.kind !== WAVE && G.mode !== 'guest')
      for (const p of G.players)
        if (up(p) && !(s.over && p.air > 0.08) && Math.hypot(p.x - s.x, p.z - s.z) < s.r + 0.2)
          harm(p, s.a, s.boss, s.by || (s.leap ? 'boss leap' : 'boss strike'));
  }
  G.strikes = G.strikes.filter((s) => !s.end);
  const b = G.boss;
  if (!b || b.dead || G.mode === 'guest') return;
  const Q = b.d.bear || G.stage ? { ...BOSS, ...BEAR } : BOSS,
    form = formOf(b),
    rage = form > 2,
    L = G.players.filter(up),
    ahead = (p, t) => [p.x + (p.gx || 0) * t, p.z + (p.gz || 0) * t];
  if (!L.length) return;
  if (b.stun > 0 || b.rush > 0) return;
  if (b.d.storm) return;
  b.root = (b.root ?? 3) - dt;
  const sweet = L.filter((p) => honey(b, p));
  b.leap = (b.leap ?? 5) - dt * (rage ? 1.4 : 1) * (sweet.length ? 2 : 1);
  if (b.root <= 0) {
    b.root = (rage ? Q.fast : Q.every) * (G.hard ? 0.85 : 1);
    const more = b.d.gloom
      ? { boss: 1, kind: 2, pool: GLOOM }
      : { boss: 1, kind: b.d.charge ? 1 : b.d.turn ? ICE : 0 };
    for (const p of L) {
      strike(...ahead(p, Q.warn), Q.r, Q.warn, Q.a, more);
      if (b.d.gloom) {
        const a = R() * 6.28,
          d = GLOOM.near + R() * (GLOOM.far - GLOOM.near);
        strike(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, Q.r, Q.warn, Q.a, more);
      } else strike(...ahead(p, Q.warn * 0.35), Q.r, Q.warn, Q.a, more);
      /* the Hollow Fir: its roots run towards the hero, one circle after the other */
      if (b.d.id === 'fir' && form > 1) {
        const a = Math.atan2(p.x - b.x, p.z - b.z);
        for (let i = 1; i <= HARDER.row; i++)
          strike(b.x + Math.sin(a) * i * 3.4, b.z + Math.cos(a) * i * 3.4, 1.9, 0.9 + i * 0.13, Q.a, more);
      }
      if (rage) {
        const a = R() * 6.28,
          [x, z] = ahead(p, Q.warn * 0.7);
        strike(x + Math.cos(a) * 5, z + Math.sin(a) * 5, Q.r, Q.warn + 0.25, Q.a, more);
      }
    }
    if (b.d.gloom) {
      const n = perForm(b, HARDER.seeds),
        a = R() * 6.28;
      for (let i = 0; i < n; i++) spitAt(b, a + (i / n) * 6.28, HARDER.seedA);
    }
  }
  if (b.leap <= 0 && !b.d.charge && !b.d.turn && !G.strikes.some((s) => s.leap)) {
    const far = (sweet.length ? sweet : L)
      .map((p) => [Math.hypot(p.x - b.x, p.z - b.z), p])
      .sort((p, q) => q[0] - p[0])[0];
    if (far[0] > (b.row > 0 || sweet.length ? 4 : Q.leapAt)) {
      /* Old Grimpaw leaps several times in a row */
      b.row = b.row > 0 ? b.row - 1 : b.d.bear ? perForm(b, HARDER.leaps) - 1 : 0;
      b.leap = b.row > 0 ? Q.leapWarn + 0.5 : Q.leapEvery;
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
