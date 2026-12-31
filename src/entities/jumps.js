import * as THREE from 'three';
import { PI, V } from '../core/math.js';
import { SIN, both, during, glide, wave } from './idle.js';

/* ---------- jumps: every hero has an own special one, and normal ones in between ----------
   q.t seconds in the air, q.up 1 while rising fast to -1 while falling fast, q.fall 0 to 1 how much of the way down has begun.
   P holds the joint angles as above. q.flip: a turn of the whole body [axis, number of turns, seconds]; it is done once per jump. */
const JUMPS = {
  /* a somersault forwards */
  fox: (q, P) => {
    q.flip = ['x', 1, 0.6];
    const u = during(q.t, 0.08, 0.6, 0.14);
    P.body = [0.1 + 0.5 * u, 0, 0];
    P.head = [0.35 * u, 0, 0];
    both(P, 'leg', -0.5 - 1.3 * u);
    both(P, 'shin', 0.6 + 1.4 * u);
    both(P, 'arm', -0.6 - 0.5 * u, 0, 0.5 - 0.3 * u);
    both(P, 'fore', -0.5 - 0.9 * u);
    P.tail = [-0.7 + 0.9 * u, 0, 0];
  },
  /* up with a heave, down with a stomp */
  bear: (q, P) => {
    const f = q.fall;
    both(P, 'arm', -2.7 + 0.9 * f, 0, 0.35 + 0.55 * f);
    both(P, 'fore', -0.3);
    both(P, 'leg', -1.25 * (1 - f) - 0.15, 0, 0.1 + 0.35 * f);
    both(P, 'shin', 1.5 * (1 - f) + 0.1);
    P.body = [-0.18 + 0.34 * f, 0, 0];
    P.head = [-0.2 + 0.4 * f, 0, 0];
  },
  /* a dive with swimming strokes */
  otter: (q, P, S) => {
    const u = during(q.t, 0.04, 0.74, 0.16),
      s = wave(q.t, 2.6);
    S.lean = 0.95 * u;
    P.body = [0.1, 0, s * 0.12];
    P.head = [-0.7 * u, 0, 0];
    both(P, 'arm', -2.7, 0, 0.15 + 0.75 * (0.5 + 0.5 * s));
    both(P, 'fore', -0.2);
    P.legL = [0.25 + s * 0.4, 0, -0.05];
    P.legR = [0.25 - s * 0.4, 0, 0.05];
    both(P, 'shin', 0.2);
    P.tail = [0.35 + s * 0.35, 0, 0];
  },
  /* two strong wing beats, then a glide with the wings spread out */
  owl: (q, P, S) => {
    const beat = Math.max(0, 1 - q.fall * 1.6),
      w = SIN(q.t * 21),
      z = 1.5 + w * 0.85 * beat + (1 - beat) * (0.12 + wave(q.t, 1.6, 0.1));
    both(P, 'arm', -0.05, 0, z);
    both(P, 'fore', 0, 0, 0.12 - w * 0.4 * beat);
    S.wings = 1;
    S.hop = w * -0.05 * beat;
    S.bank = (1 - beat) * wave(q.t, 0.7, 0.12);
    P.body = [0.1 + 0.28 * (1 - beat), 0, 0];
    P.head = [-0.12 - 0.25 * (1 - beat), 0, 0];
    both(P, 'leg', 0.35 - 0.75 * (1 - beat), 0, 0.08);
    both(P, 'shin', 0.5);
    P.tail = [-0.45, 0, 0];
    if (w > 0.9 && !q.beat) S.gust = 1;
    q.beat = w > 0.9;
  },
  /* a long stretch upwards, then the feet kick out to the front */
  hare: (q, P) => {
    const f = q.fall;
    both(P, 'arm', -2.9 + 1.7 * f, 0, 0.25 + 0.5 * f);
    both(P, 'fore', -0.1 - 0.5 * f);
    both(P, 'leg', 0.55 - 1.75 * f, 0, 0.06);
    both(P, 'shin', 0.15 + 0.25 * f);
    P.body = [-0.12 + 0.3 * f, wave(q.t, 1.3, 0.35), 0];
    P.head = [-0.3 + 0.35 * f, wave(q.t, 1.3, -0.3), 0];
    P.tail = [-0.6, 0, 0];
  },
  /* rolled up tight, a somersault backwards */
  coon: (q, P) => {
    q.flip = ['x', -1, 0.64];
    const u = during(q.t, 0.06, 0.62, 0.12);
    P.body = [0.55 * u, 0, 0];
    P.head = [0.4 * u, 0, 0];
    both(P, 'leg', -0.3 - 1.65 * u, 0, 0.1);
    both(P, 'shin', 0.5 + 1.5 * u);
    both(P, 'arm', -0.4 - 0.55 * u, 0, 0.45 - 0.25 * u);
    both(P, 'fore', -0.4 - 0.8 * u);
    P.tail = [0.7 * u - 0.3, 0, 0];
  },
  /* the legs push out long, then all four spread out like a tree frog */
  frog: (q, P, S) => {
    const f = q.fall;
    both(P, 'arm', 0.5 - 1.9 * f, 0, 0.2 + 1.05 * f);
    both(P, 'fore', -0.1 - 0.5 * f);
    both(P, 'leg', 0.5 - 1.35 * f, 0, 0.1 + 0.75 * f);
    both(P, 'shin', 0.05 + 1.15 * f);
    S.lean = 0.4 * (1 - f);
    P.body = [0.05 + 0.12 * f, 0, 0];
    P.head = [-0.45 + 0.3 * f, 0, 0];
  },
  /* a full turn with the hammer swung out */
  badger: (q, P) => {
    q.flip = ['y', 1, 0.6];
    const u = during(q.t, 0.05, 0.66, 0.12);
    P.armR = [-1.5 * u - 0.2, 0, 0.25 + 0.9 * u];
    P.foreR = [-0.15, 0, 0];
    P.armL = [-1.1 * u - 0.2, 0, -0.8 * u - 0.2];
    P.foreL = [-0.6, 0, 0];
    P.legL = [-0.8, 0, -0.1];
    P.shinL = [1.3, 0, 0];
    P.legR = [0.25, 0, 0.1];
    P.shinR = [0.7, 0, 0];
    P.body = [0.12, 0, -0.15 * u];
  },
  /* a ball of quills that rolls twice */
  hog: (q, P) => {
    q.flip = ['x', 2, 0.7];
    const u = during(q.t, 0.04, 0.7, 0.1);
    P.body = [0.85 * u, 0, 0];
    P.head = [0.65 * u, 0, 0];
    both(P, 'leg', -0.2 - 1.85 * u);
    both(P, 'shin', 0.4 + 1.8 * u);
    both(P, 'arm', -0.3 - 0.9 * u, 0, 0.3 - 0.2 * u);
    both(P, 'fore', -0.4 - 1.2 * u);
  },
  /* arms and legs wide, the tail is the parachute */
  squirrel: (q, P, S) => {
    const f = q.fall,
      s = wave(q.t, 3, 0.08) * f;
    both(P, 'arm', -0.9 - 0.4 * f, 0, 0.5 + 0.95 * f + s);
    both(P, 'fore', -0.2);
    both(P, 'leg', -0.6 + 0.75 * f, 0, 0.1 + 0.7 * f + s);
    both(P, 'shin', 1 - 0.8 * f);
    S.lean = 0.6 * f;
    S.bank = wave(q.t, 0.9, 0.14) * f;
    P.head = [-0.55 * f, 0, 0];
    P.body = [0.05, 0, 0];
    P.tail = [-0.35 - 0.55 * f, wave(q.t, 1.5, 0.2), 0];
  },
  /* tries very hard to fly */
  penguin: (q, P, S) => {
    const w = SIN(q.t * 34),
      s = wave(q.t, 4.5);
    both(P, 'arm', -0.1, 0, 1.15 + w * 0.75);
    both(P, 'fore', 0, 0, w * -0.25);
    S.wings = 0.5;
    P.legL = [-0.3 + s * 0.55, 0, -0.12];
    P.legR = [-0.3 - s * 0.55, 0, 0.12];
    both(P, 'shin', 0.35);
    P.body = [-0.08 + 0.2 * q.fall, 0, wave(q.t, 2.2, 0.1)];
    P.head = [-0.35 + 0.5 * q.fall, 0, 0];
    if (w > 0.9 && !q.beat) S.gust = q.t % 0.3 < 0.1;
    q.beat = w > 0.9;
  },
  /* a drill: claws up, two quick turns */
  mole: (q, P) => {
    q.flip = ['y', 2, 0.7];
    const u = during(q.t, 0.04, 0.7, 0.12);
    both(P, 'arm', -0.4 - 2.4 * u, 0, 0.35 - 0.25 * u);
    both(P, 'fore', -0.3 + 0.1 * u);
    both(P, 'leg', -0.5 * (1 - u) + 0.1 * u, 0, 0.03);
    both(P, 'shin', 0.7 * (1 - u) + 0.1);
    P.body = [0, 0, 0];
    P.head = [-0.35 * u, 0, 0];
  },
};

/* the normal jumps, the same four for everybody. m is 1 or -1: which leg goes first. g is the style of the hero:
   arm how far the arms go out, knee how high the knees come, lean how far the body bends forwards, sway how much it rolls, tail how high the tail goes */
const PLAIN = {
  /* a long step through the air */
  stride: (q, P, g, m) => {
    const f = q.fall,
      a = m > 0 ? 'L' : 'R',
      b = m > 0 ? 'R' : 'L';
    P['leg' + a] = [-1.25 * g.knee * (1 - f) - 0.4 * f, 0, 0];
    P['shin' + a] = [1.15 * (1 - f) + 0.25 * f, 0, 0];
    P['leg' + b] = [0.6 * (1 - f) - 0.05 * f, 0, 0];
    P['shin' + b] = [0.75 - 0.4 * f, 0, 0];
    P['arm' + a][0] = 0.55 - 0.7 * f;
    P['arm' + b][0] = -1.05 + 0.6 * f;
    P.body[1] = m * 0.22 * (1 - f);
    P.head[1] = -m * 0.16 * (1 - f);
  },
  /* both knees up */
  tuck: (q, P, g) => {
    const f = q.fall,
      u = 1 - f;
    both(P, 'leg', -1.35 * g.knee * u - 0.2, 0, 0.06 + 0.1 * u);
    both(P, 'shin', 1.6 * u + 0.25);
    P.armL[0] = P.armR[0] = -0.95 * u - 0.1;
    P.body[0] += 0.14 * u;
  },
  /* the heels swing up behind, the chest is out */
  heels: (q, P, g, m) => {
    const f = q.fall,
      u = 1 - f;
    both(P, 'leg', 0.28 * u - 0.35 * f, 0, 0.05);
    both(P, 'shin', 1.55 * u + 0.35 * f);
    P['shin' + (m > 0 ? 'L' : 'R')][0] *= 0.72;
    P.armL[0] = P.armR[0] = 0.45 * u - 0.35 * f;
    P.body[0] -= 0.2 * u;
    P.head[0] -= 0.12 * u;
  },
  /* the legs run on in the air */
  pedal: (q, P, g, m) => {
    const s = SIN(q.t * 9.5 + 0.6) * m,
      k = 1 - 0.5 * q.fall;
    for (const [n, d] of [
      ['L', 1],
      ['R', -1],
    ]) {
      P['leg' + n] = [(-0.35 - s * d * 0.75 * g.knee) * k, 0, 0];
      P['shin' + n] = [0.35 + Math.max(0, s * d) * 0.95 * k, 0, 0];
      P['arm' + n][0] = s * d * 0.65 * k - 0.2;
    }
    P.body[1] = s * 0.12;
  },
};

const STYLE = {
  fox: { arm: 0.45, knee: 1, lean: 0.16, sway: 0.05, tail: 0.35 },
  bear: { arm: 0.75, knee: 0.7, lean: 0.04, sway: 0.1, tail: 0 },
  otter: { arm: 0.6, knee: 0.85, lean: 0.2, sway: 0.16, tail: 0.3 },
  owl: { arm: 1.3, knee: 0.6, lean: 0.1, sway: 0.06, tail: -0.3 },
  hare: { arm: 0.4, knee: 1.1, lean: 0.02, sway: 0.04, tail: -0.4 },
  coon: { arm: 0.55, knee: 0.95, lean: 0.22, sway: 0.08, tail: 0.45 },
  frog: { arm: 0.85, knee: 1.15, lean: 0.12, sway: 0.06, tail: 0 },
  badger: { arm: 0.55, knee: 0.75, lean: 0.18, sway: 0.07, tail: 0 },
  hog: { arm: 0.5, knee: 0.8, lean: -0.04, sway: 0.03, tail: 0 },
  squirrel: { arm: 0.7, knee: 1, lean: 0.12, sway: 0.08, tail: -0.5 },
  penguin: { arm: 0.95, knee: 0.6, lean: 0, sway: 0.2, tail: 0 },
  mole: { arm: 0.65, knee: 0.7, lean: 0.14, sway: 0.12, tail: 0 },
};

/* the wings and the big tail also work in a normal jump */
const GLIDES = {
  stride: [0.1, 0.24, 0],
  tuck: [0.12, -0.1, -1],
  heels: [0.6, 0.08, 0.35],
  pedal: [0.25, -0.22, -0.35],
}; /* lean, roll to the side, legs: a different way down after each jump */

const WINGS = {
  owl: (q, P, S) => {
    const u = Math.max(0, 1 - q.fall * 1.8),
      w = SIN(q.t * 17);
    both(P, 'arm', -0.05, 0, 1.3 + w * 0.6 * u);
    both(P, 'fore', 0, 0, 0.1 - w * 0.3 * u);
    S.wings = 0.8;
    const [a, b, c] = GLIDES[q.kind];
    S.lean = a * q.fall;
    S.bank = b * q.side * q.fall;
    P.head[0] -= a * 0.7 * q.fall;
    both(P, 'leg', P.legL[0] * (1 - q.fall) + c * q.fall, 0, 0.07);
    if (w > 0.9 && !q.beat) S.gust = 1;
    q.beat = w > 0.9;
  },
  squirrel: (q, P, S) => {
    const f = q.fall;
    for (const [n, d] of [
      ['L', -1],
      ['R', 1],
    ]) {
      P['arm' + n][2] += d * 0.55 * f;
      P['leg' + n][2] += d * 0.28 * f;
    }
    const [a, b, c] = GLIDES[q.kind];
    S.lean = (a + 0.1) * f;
    S.bank = b * 0.8 * q.side * f;
    P.head[0] -= (a + 0.1) * 0.8 * f;
    P.legL[0] += c * 0.8 * f;
    P.legR[0] += c * 0.8 * f;
  },
  penguin: (q, P, S) => {
    const w = SIN(q.t * 24);
    both(P, 'arm', -0.1, 0, 0.95 + w * 0.45);
    both(P, 'fore', 0, 0, w * -0.18);
    S.wings = 0.35;
    if (w > 0.9 && !q.beat) S.gust = q.t % 0.4 < 0.1;
    q.beat = w > 0.9;
  },
};

function plain(q, P, S, id) {
  const g = STYLE[id];
  P.body = [g.lean, 0, wave(q.t, 1.4, g.sway) * q.side];
  P.head = [-g.lean * 0.8, 0, 0];
  both(P, 'arm', -0.3, 0, g.arm);
  P.foreL = [-0.45, 0, 0];
  P.foreR = [-0.6, 0, 0];
  P.tail = [g.tail - 0.5 * q.fall * Math.sign(g.tail), wave(q.t, 1.2, 0.2), 0];
  PLAIN[q.kind](q, P, g, q.side);
  WINGS[id]?.(q, P, S);
}

/* about every fourth jump is the special one, never two in a row and never more than six without it. No normal jump comes twice in a row. A step off an edge is never special. */
function pickJump(r, real) {
  const n = r.plainJumps ?? 1;
  if (real && n > 0 && (n >= 6 || Math.random() < 0.3)) {
    r.plainJumps = 0;
    return 'own';
  }
  const l = Object.keys(PLAIN).filter((k) => k !== r.lastJump);
  if (real) r.plainJumps = n + 1;
  return (r.lastJump = l[Math.floor(Math.random() * l.length)]);
}

export function leap(r, dt) {
  const y = r.root.position.y,
    q = (r.air ||= { t: 0, y, up: 1, fall: 0 });
  q.t += dt;
  const v = clampTo((y - q.y) / Math.max(dt, 0.001), -14, 14);
  if (q.t > dt * 1.5) {
    q.v = q.v === undefined ? v : q.v + (v - q.v) * Math.min(1, dt * 20);
    q.up = clampTo(q.v / 8, -1, 1);
    q.fall += (glide(-q.v, -2.5, 3) - q.fall) * Math.min(1, dt * 12);
  }
  q.y = y;
  const P = {
      body: [0.12, 0, 0],
      head: [-0.1, 0, 0],
      legL: [-0.9, 0, 0],
      legR: [0.25, 0, 0],
      shinL: [1.2, 0, 0],
      shinR: [0.9, 0, 0],
      armL: [-0.4, 0, -1.1],
      armR: [-0.4, 0, 1],
      foreL: [-0.4, 0, 0],
      foreR: [-0.5, 0, 0],
      tail: [-0.5, 0, 0],
    },
    S = {};
  if (!q.kind && q.v !== undefined) {
    q.kind = pickJump(r, q.v > 3);
    q.side = Math.random() < 0.5 ? 1 : -1;
  }
  if (q.kind === 'own') JUMPS[r.h.id]?.(q, P, S);
  else if (q.kind) plain(q, P, S, r.h.id);
  const k = Math.min(1, dt * 26);
  for (const n in P) {
    const a = r.j[n]?.rotation;
    if (a) {
      a.x += (P[n][0] - a.x) * k;
      a.y += (P[n][1] - a.y) * k;
      a.z += (P[n][2] - a.z) * k;
    }
  }
  q.S = S;
  if (S.hop) r.root.position.y += S.hop;
  if (S.gust) r.gust = 1;
  /* only a real jump turns over, not a step off an edge */
  if (q.flip && !q.done && q.v !== undefined) {
    q.done = 1;
    if (q.v > 3 && !r.calm) r.turn = { axis: q.flip[0], to: q.flip[1] * 2 * PI, time: q.flip[2], t: 0 };
  }
}

const clampTo = (v, a, b) => Math.min(b, Math.max(a, v));

/* turns and leans of the whole body around its middle. They go on for a moment after the landing, so nothing jumps back. */
export function tumble(r, state, dt) {
  const air = state === 'jump',
    o = (r.lean ||= { x: 0, z: 0, w: 0 }),
    S = (air && r.air?.S) || {},
    k = Math.min(1, dt * (air ? 10 : 18));
  if (!air && r.air) {
    if (r.h.id === 'bear' && r.air.kind === 'own' && r.air.t > 0.35 && state !== 'climb') r.thump = 1;
    r.air = null;
  }
  o.x += ((r.calm ? 0 : S.lean || 0) - o.x) * k;
  o.z += ((r.calm ? 0 : S.bank || 0) - o.z) * k;
  o.w += ((S.wings || 0) - o.w) * k;
  if (o.w > 0.01 || r.wide) {
    r.wide = o.w > 0.01;
    for (const n of ['armL', 'armR']) r.j[n]?.scale.set(1, 1 + 0.45 * o.w, 1 + 0.3 * o.w);
  }
  let x = o.x,
    y = 0;
  const q = r.turn;
  if (q) {
    q.t += dt * (air ? 1 : 3);
    const a = q.to * glide(q.t / q.time, 0, 1);
    if (q.t >= q.time || state === 'climb') r.turn = null;
    else if (q.axis === 'x') x += a;
    else y = a;
  }
  if (Math.abs(x) + Math.abs(o.z) + Math.abs(y) < 0.002) return;
  const m = 0.8 * r.root.scale.y,
    w = r.root.rotation.y,
    c = V(0, m, 0),
    e = new THREE.Euler(x, w, o.z, 'YXZ');
  c.applyEuler(e);
  r.root.position.x -= c.x;
  r.root.position.y += m - c.y;
  r.root.position.z -= c.z;
  r.root.rotation.set(x, w + y, o.z, 'YXZ');
}
