import { snd } from '../audio/playback.js';
import { DUOS, DUO_DOES, DUO_RANGE, duoFrom, duosWith } from '../config/team.js';
import { V, clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { clingTo, duoBurst } from '../effects/duoBurst.js';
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

const { gap: DUO_GAP, blast, chain, chill, burn } = DUO_DOES,
  LOADED = ['bow']; // these take the duo along when they are fired. All others set it off when they hit

const ready = (p) => (p.duoT || 0) <= now,
  fitting = (p, id) => duosWith(id, nearTo(p, DUO_RANGE));

/* shown: the duo that the weapon shows right now. It is the one that goes off. */
function pickDuo(p, id, shown) {
  const now1 = ready(p);
  if (!now1 && !p.duoBack) return null;
  const D = duoFrom(fitting(p, id), shown);
  if (!D) return null;
  if (now1) p.duoT = now + DUO_GAP;
  else p.duoBack--;
  return D;
}

/* the duo that a shot takes along, or null */
export const loadDuo = (p, id) => (LOADED.includes(id) ? pickDuo(p, id) : null);

/* a shot that hit nothing: the next one may take the duo along without the wait */
export const missedDuo = (p) => (p.duoBack = (p.duoBack || 0) + 1);

/* the duo that something in flight or on the ground shows. It changes only when the friend for it leaves or another one comes. */
export const shotDuo = (p, id, shown) => duoFrom(fitting(p, id), shown);

/* the duo that a weapon shows which is always there, like the axes. When several fit, another one may come after each effect. */
export function heroDuo(p, id) {
  const h = ((p.duoOn ||= {})[id] ||= {});
  if (h.last !== p.duoT) {
    h.last = p.duoT;
    h.D = null;
  }
  return (h.D = shotDuo(p, id, h.D));
}

/* the duo of a strike that hits at once. null also when the last effect was a moment ago, because then it does not go off. */
export const strikeDuo = (p, id) => (ready(p) ? shotDuo(p, id) : null);

/* how strongly a weapon shows its duo: weaker right after an effect, until the next one can go off */
export const duoPower = (p) => 1 - 0.6 * clamp(((p.duoT || 0) - now) / DUO_GAP, 0, 1);

/* shown: the duo that the weapon shows, or for loaded weapons the one that the shot took along */
export function duoHit(f, d, p, id, shown) {
  const D = LOADED.includes(id) ? shown : pickDuo(p, id, shown);
  if (!D) return;
  setArm(null);
  const y = f.y + 0.6 * f.sc;
  if (D.do === 'chain') {
    const pts = [V(f.x, y, f.z)],
      done = [f];
    let e = f;
    for (let i = 0; i < chain.jumps; i++) {
      e = near(e.x, e.z, chain.far, done);
      if (!e) break;
      done.push(e);
      pts.push(V(e.x, e.y + 0.6 * e.sc, e.z));
    }
    if (pts.length > 1) Fx.lightning(pts);
    duoBurst(D, f, 1.5);
    for (const e of done.slice(1)) hurt(e, d * chain.d, p);
  } else if (D.do === 'blast') {
    duoBurst(D, f, blast.r);
    area(f.x, f.z, blast.r, d * blast.d, p);
  } else if (D.do === 'chill') {
    f.slow = chill.time;
    f.cold = { l: chill.time, D };
    duoBurst(D, f, 1.5);
    hurt(f, d * chill.d, p);
  } else {
    duoBurst(D, f, f.fire ? 0.8 : 1.4);
    f.fire = { l: burn.time, t: 0.4, d: d * burn.d, p, D };
  }
  setArm(id, shown);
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
    if (f.dead) continue;
    const b = f.fire,
      k = f.cold;
    if (k) {
      clingTo(f, k.D, dt * 14);
      if ((k.l -= dt) <= 0) f.cold = null;
    }
    if (!b) continue;
    b.l -= dt;
    b.t -= dt;
    clingTo(f, b.D, dt * 30);
    if (b.t <= 0) {
      b.t = burn.every;
      hurt(f, b.d, b.p);
    }
    if (b.l <= 0) f.fire = null;
  }
}
