import { snd } from '../audio/playback.js';
import { DUOS, DUO_RANGE } from '../config/team.js';
import { R, V } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { near } from '../entities/foes.js';
import { area, hurt, setArm } from './damage.js';
import { mates, nearTo } from './team.js';
import { say } from '../ui/message.js';

/* the duo weapons that I have with somebody. on: one of these partners is close enough */
export const duoList = () =>
  DUOS.map((D) => {
    const l = mates().filter((q) => (me.w[D.a] && q.w[D.b]) || (q.w[D.a] && me.w[D.b]));
    return l.length && { D, on: nearTo(me, DUO_RANGE).some((q) => l.includes(q)) };
  }).filter(Boolean);

/* the friends who make a duo with my weapon k. on: close enough */
export const duoMates = (k) => {
  const close = nearTo(me, DUO_RANGE);
  return mates()
    .filter((q) => DUOS.some((D) => (D.a === k && q.w[D.b]) || (D.b === k && q.w[D.a])))
    .map((q) => ({ q, on: close.includes(q) }));
};

export function duoHit(f, d, p, id) {
  if ((p.duoT || 0) > now) return;
  const Q = nearTo(p, DUO_RANGE);
  if (!Q.length) return;
  const l = DUOS.filter((D) => D.a === id && Q.some((q) => q.w[D.b]));
  if (!l.length) return;
  const D = l[Math.floor(R() * l.length)];
  p.duoT = now + 0.25;
  setArm(null);
  const y = f.y + 0.6 * f.sc;
  if (D.do === 'chain') {
    const pts = [V(f.x, y, f.z)],
      done = [f];
    let e = f;
    for (let i = 0; i < 3; i++) {
      e = near(e.x, e.z, 7, done);
      if (!e) break;
      done.push(e);
      pts.push(V(e.x, e.y + 0.6 * e.sc, e.z));
    }
    if (pts.length > 1) Fx.lightning(pts);
    for (const e of done.slice(1)) hurt(e, d * 0.8, p);
  } else if (D.do === 'blast') {
    ring(f.x, f.z, 2.6, D.c, 0.3);
    Fx.explode(f.x, y - 0.4, f.z, 1.8);
    area(f.x, f.z, 2.6, d * 0.75, p);
  } else if (D.do === 'chill') {
    f.slow = 2.5;
    Fx.many(7, () =>
      Fx.puff(f.x, y, f.z, {
        v: [Fx.any(3), 1 + R() * 3, Fx.any(3)],
        s: 0.34,
        e: 0.1,
        l: 0.5,
        c: D.c,
        k: 1,
        add: 1,
        g: 7,
      }),
    );
    hurt(f, d * 0.7, p);
  } else f.fire = { l: 3, t: 0.4, d: d * 0.55, p, c: D.c };
  setArm(id);
}

let duoTold = new Set();

export function duoStep(dt) {
  if (G.t < 1) duoTold = new Set();
  for (const { D, on } of duoList())
    if (on && !duoTold.has(D.name)) {
      duoTold.add(D.name);
      say(`Duo weapon: ${D.name}. ${D.text} while you stay close.`);
      snd('rare');
      break;
    }
  for (const f of G.foes) {
    const b = f.fire;
    if (!b || f.dead) continue;
    b.l -= dt;
    b.t -= dt;
    Fx.many(dt * 12, () =>
      Fx.puff(f.x + Fx.any(f.d.r * 0.6), f.y + R() * f.sc, f.z + Fx.any(f.d.r * 0.6), {
        v: [0, 1.6 + R(), 0],
        s: 0.42,
        e: 0.08,
        l: 0.4,
        c: b.c,
        k: 1,
        add: 1,
        a: 0.8,
      }),
    );
    if (b.t <= 0) {
      b.t = 0.5;
      hurt(f, b.d, b.p);
    }
    if (b.l <= 0) f.fire = null;
  }
}
