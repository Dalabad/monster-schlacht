import { snd } from '../audio/playback.js';
import { DUOS, DUO_RANGE, duosWith } from '../config/team.js';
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

const DUO_GAP = 0.25, // seconds between two duo effects of one hero
  LOADED = ['bow']; // these show the duo in flight, so it is decided when they are fired and not when they hit

function pickDuo(p, id) {
  const ready = (p.duoT || 0) <= now;
  if (!ready && !p.duoBack) return null;
  const l = duosWith(id, nearTo(p, DUO_RANGE));
  if (!l.length) return null;
  if (ready) p.duoT = now + DUO_GAP;
  else p.duoBack--;
  return l[Math.floor(R() * l.length)];
}

/* the duo that a shot takes along, or null */
export const loadDuo = (p, id) => (LOADED.includes(id) ? pickDuo(p, id) : null);

/* a shot that hit nothing: the next one may take the duo along without the wait */
export const missedDuo = (p) => (p.duoBack = (p.duoBack || 0) + 1);

/* loaded: the duo that the shot took along */
export function duoHit(f, d, p, id, loaded) {
  const D = LOADED.includes(id) ? loaded : pickDuo(p, id);
  if (!D) return;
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
