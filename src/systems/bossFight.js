import { snd } from '../audio/playback.js';
import { CRACK, FIGHTS, OPEN, PAUSE, PHASES, ROAR, SPOT, THINGS } from '../config/bossFights.js';
import { R } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { up } from '../entities/player.js';
import { num } from '../net/validate.js';
import { say } from '../ui/message.js';
import { map } from '../world/activeMap.js';
import { behind, formOf, needOf, perForm } from './bossRules.js';
import { BOLT, strike } from './strikes.js';

/* The fight against a boss: its phases, the things that break its armour and the seconds in which it lies open. The host decides, all devices draw. See config/bossFights.js */
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  thingOf = (b) => THINGS[FIGHTS[b.d.id].thing];

let lastId = 0;

/* a free place around the heroes, away from the other things */
function spot(others) {
  const L = G.players.filter(up);
  for (const strict of [1, 0])
    for (let i = 0; i < 60; i++) {
      const p = L[i % L.length],
        a = R() * 6.28,
        d = SPOT.from + R() * (SPOT.to - SPOT.from),
        x = p.x + Math.sin(a) * d,
        z = p.z + Math.cos(a) * d,
        y = map.ground(x, z);
      if (y === null || map.blocked(x, z, 1.2)) continue;
      if (others.some((o) => Math.hypot(o.x - x, o.z - z) < (strict ? SPOT.apart : 4))) continue;
      if (strict && (map.tileAt(x, z)?.river || Math.abs(y - p.y) > 2.5)) continue;
      return { id: ++lastId, x, z, on: 0 };
    }
  return null;
}

/* the things for this phase. Those that everybody has left behind move after the heroes. */
function lay(b, dt) {
  const fight = FIGHTS[b.d.id];
  if (!fight.thing) return;
  const L = G.players.filter(up);
  if (!L.length) return;
  if (b.things?.length) {
    b.things = b.things.map((o) =>
      L.every((p) => far(p, o) > SPOT.lost)
        ? { ...(spot(b.things.filter((q) => q !== o)) || o), on: o.on === 1 ? 1 : 0 }
        : o,
    );
    return;
  }
  if ((b.pause = (b.pause ?? 1) - dt) > 0) return;
  b.things = [];
  for (let i = 0; i < perForm(b, fight.count); i++) {
    const o = spot(b.things);
    if (o) b.things.push(o);
  }
}

/* the weakness of the boss was hit. When that was often enough, it lies open. */
export function weaken(b, n = 1) {
  if (b.stun > 0) return;
  b.got = (b.got || 0) + n;
  if (b.got < needOf(b)) return;
  b.stun = OPEN.time;
  close(b);
  b.aim = b.rush = b.high = b.again = 0;
  b.phase = 0.5; // Stormcrow flies up again after this time
  for (const s of G.strikes) if (s.leap) s.leap = s.a = 0;
}

function close(b) {
  b.got = 0;
  b.things = [];
  b.pause = PAUSE;
}

/* a phase is over: the armour closes, and the boss does something new */
export function nextForm(b) {
  b.form = formOf(b) + 1;
  b.stun = 0;
  b.row = 0;
  close(b);
  strike(b.x, b.z, ROAR.r, ROAR.t, ROAR.a, { boss: 1, kind: 1 });
}

/* a hit from behind breaks the armour of the Frost Colossus, as long as more follow */
export function crack(b, p) {
  if (FIGHTS[b.d.id].time && p && behind(b, p)) b.behind = CRACK;
}

/* a hero at a beehive: Old Grimpaw smells the honey, leaps there sooner and from closer */
export const honey = (b, p) =>
  FIGHTS[b.d.id].thing === 'hive' && (b.things || []).some((o) => far(o, p) < 3.5);

/* the strike s has come down: a leap onto a beehive, a bolt into a lightning rod */
export function landed(s) {
  const b = G.boss;
  if (!b || b.dead || b.stun > 0 || G.mode === 'guest') return;
  const kind = FIGHTS[b.d.id].thing;
  if (!(kind === 'hive' && s.leap) && !(kind === 'rod' && s.kind === BOLT)) return;
  const o = (b.things || []).find((q) => q.on < 1 && far(q, s) < s.r + 0.3);
  if (!o) return;
  if (kind === 'rod') o.on = 1;
  else b.things = b.things.filter((q) => q !== o);
  weaken(b);
}

/* the clouds of Gloomcap fade around a light cap */
function light(o) {
  for (const q of G.pools || []) if (far(q, o) < 9) q.l = Math.min(q.l, 0.3);
}

export function bossStep(dt) {
  const b = G.boss;
  if (!b || b.dead || G.mode === 'guest' || b.stun > 0) return;
  if (b.behind > 0) {
    b.behind -= dt;
    weaken(b, dt);
    if (b.stun > 0) return;
  }
  lay(b, dt);
  const k = thingOf(b);
  if (!k || (!k.time && !k.boss)) return;
  for (const o of b.things || []) {
    const here = G.players.some((p) => up(p) && far(p, o) < k.r);
    if (k.time) o.on = Math.max(0, Math.min(1, o.on + (here ? dt / k.time : -dt / 3)));
    else o.on = here && far(b, o) < k.boss ? 1 : 0;
    if (o.on < 1) continue;
    b.things = b.things.filter((q) => q !== o);
    if (k.boss) light(o);
    weaken(b);
    return;
  }
}

/* ---------- what everybody sees and reads ---------- */
function burst(x, z, c) {
  const y = map.ground(x, z) ?? 0;
  ring(x, z, 7, c, 0.6);
  Fx.sparks(x, y + 1, z, 30, c, 8);
  Fx.flash(x, y + 1.5, z, c, 4, 0.4);
  snd('chop', x, z);
  if (Math.hypot(me.x - x, me.z - z) < 20) G.shake = Math.max(G.shake, 0.2);
}

export function bossLooks(f, dt) {
  const fight = FIGHTS[f.d.id],
    k = thingOf(f);
  if ((f.formSeen ??= formOf(f)) !== formOf(f)) {
    f.formSeen = formOf(f);
    say(`Phase ${f.formSeen} of ${PHASES}: ${f.d.name} is furious!`);
    snd('horn');
    G.shake = Math.max(G.shake, 0.4);
  }
  /* a thing that was used up, or a rod that is charged now */
  const left = new Map((f.things || []).map((o) => [o.id, o.on])),
    hit = (f.stun > 0 && !f.dazed) || (f.got || 0) > (f.gotSeen || 0);
  for (const o of f.thingsSeen || [])
    if (left.has(o.id) ? o.on < 1 && left.get(o.id) === 1 : hit) burst(o.x, o.z, k.c);
  f.thingsSeen = (f.things || []).map((o) => ({ ...o }));
  f.gotSeen = f.got;
  if (f.stun > 0) {
    if (!f.dazed) {
      f.dazed = 1;
      say(`${fight.done} Attack now!`);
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

/* the line under the health of the boss */
export function fightText(b) {
  if (b.stun > 0) return 'Its armour is open: attack now!';
  const { hint, time } = FIGHTS[b.d.id],
    need = needOf(b),
    got = b.got || 0;
  if (time) return `${hint}: ${Math.floor((got / need) * 100)}%`;
  return need > 1 ? `${hint}: ${got} of ${need}` : hint;
}

/* ---------- online ---------- */
export const packFight = (b) =>
  b
    ? [
        formOf(b),
        +(b.got || 0).toFixed(1),
        (b.things || []).map((o) => [o.id, +o.x.toFixed(1), +o.z.toFixed(1), +o.on.toFixed(2)]),
        +(b.stun > 0), // the list of monsters only comes when one has moved, and a boss that lies open stands still
      ]
    : null;

export function readFight(b, l) {
  if (!Array.isArray(l)) return;
  b.form = Math.floor(num(l[0], 1, PHASES, 1));
  b.got = num(l[1], 0, 99);
  b.stun = l[3] === 1 ? 1 : 0;
  b.things = (Array.isArray(l[2]) ? l[2] : [])
    .slice(0, 8)
    .filter(Array.isArray)
    .map((o) => ({
      id: num(o[0], 0, 1e7),
      x: num(o[1], -200, 200),
      z: num(o[2], -200, 200),
      on: num(o[3], 0, 1),
    }));
}
