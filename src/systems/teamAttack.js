import { snd } from '../audio/playback.js';
import { heroOf } from '../config/heroLooks.js';
import { POWER } from '../config/team.js';
import { MAX_TEAM } from '../core/constants.js';
import { V } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { up } from '../entities/player.js';
import { num } from '../net/validate.js';
import { hurt } from './damage.js';
import { logged } from './gameLog.js';
import { lift } from './giantAcorn.js';
import { gain } from './spawner.js';
import { setSrc } from './tally.js';
import { anyPair, mates, nearTo } from './team.js';
import { say } from '../ui/message.js';
import { map } from '../world/activeMap.js';

export function charge(f) {
  if (!G.players[1] || G.pow >= 1 || !anyPair(POWER.near)) return;
  G.pow = Math.min(
    1,
    G.pow +
      (2 / G.players.length) /* a larger team beats more monsters */ *
        gain(f.d.elite ? POWER.elite : f.poor ? POWER.kill * 0.5 : POWER.kill),
  );
}

export function readPower(o, m) {
  if (G.mode === 'host') {
    const n = num(o.pr, 0, 1e6);
    if (n > (m.pressSeen || 0)) {
      m.pressSeen = n;
      if (G.pow >= 1) {
        m.powT = POWER.time;
        botsPress();
      }
    }
    if (Array.isArray(o.nq) && num(o.nq[0], 0, 1e6) > (m.nutAskSeen || 0)) {
      m.nutAskSeen = num(o.nq[0], 0, 1e6);
      lift(m, !!o.nq[1]);
    }
    return;
  }
  const w = o.pw,
    q = o.nu;
  if (Array.isArray(w)) {
    G.pow = num(w[0], 0, 1);
    G.powAt = [num(w[2], -200, 200), num(w[3], -200, 200)];
    G.powN = num(w[1], 0, 1e5);
  }
  if (Array.isArray(q)) {
    G.nutN = num(q[0], 0, 1e4);
    G.nutAt2 = [num(q[1], -200, 200), num(q[2], -200, 200)];
    if (q.length > 7) {
      const id = num(q[3], 0, 1e4),
        x = num(q[4], -200, 200),
        z = num(q[5], -200, 200);
      if (G.nut?.id !== id) G.nut = { id, x, z, tell: 1 };
      Object.assign(G.nut, {
        tx: x,
        tz: z,
        by: Math.floor(num(q[6], -1, MAX_TEAM - 1, -1)),
        to: Math.floor(num(q[7], 0, map.places.shrine.length - 1)),
      });
    } else G.nut = null;
  }
}

/* the partner who pressed E for the team attack and waits for this player, or null. Two heroes are enough for it, whatever the size of the team. */
export const called = () =>
  (G.pow >= 1 && !(me.powT > 0) && up(me) && mates().find((m) => m.kind === 'net' && m.powT > 0 && up(m))) ||
  null;

const botsPress = () => {
  for (const p of G.players) if (p.kind === 'bot') p.powT = POWER.time;
};

export function pressPower() {
  const L = mates().filter((m) => m.kind === 'net' && up(m));
  if (L.length && !called())
    say(
      L.length > 1
        ? 'The others get your call. Two of you have to stand close together.'
        : `${heroOf(L[0].id).name} gets your call. Stand close together.`,
    );
  me.powT = POWER.time;
  snd('tick');
  if (G.mode === 'guest') G.pressed = (G.pressed || 0) + 1;
  else botsPress();
}

export function powerStep(dt) {
  if (!G.players[1]) return;
  for (const p of G.players) if (p.powT > 0 && !(G.mode === 'guest' && p !== me)) p.powT -= dt;
  if (G.pow >= 1 && !G.powTold) {
    G.powTold = 1;
    say('Team attack ready. Stand close and press E together.');
    snd('horn');
  }
  const a =
    G.mode !== 'guest' &&
    G.pow >= 1 &&
    G.players.find((p) => p.powT > 0 && nearTo(p, POWER.near + 3).some((q) => q.powT > 0));
  if (a) {
    const b = nearTo(a, POWER.near + 3).find((q) => q.powT > 0);
    G.pow = 0;
    for (const p of G.players) p.powT = 0;
    const x = (a.x + b.x) / 2,
      z = (a.z + b.z) / 2;
    G.powAt = [x, z];
    G.powN++;
    logged('team');
    setSrc('team');
    for (const f of G.foes.slice())
      if (!f.dead && Math.hypot(f.x - x, f.z - z) < POWER.r + f.d.r)
        hurt(
          f,
          f.d.boss ? f.max * 0.05 : f.d.core ? f.max * 0.35 : f.d.elite ? f.max * 0.6 : f.max * 1.2,
          null,
          0,
          Math.hypot(a.x - f.x, a.z - f.z) < Math.hypot(b.x - f.x, b.z - f.z) ? a : b,
        );
    setSrc('');
  }
  if (G.powN !== G.powSeen) {
    G.powSeen = G.powN;
    const [x, z] = G.powAt || [me.x, me.z],
      y = map.ground(x, z) ?? me.y;
    for (const p of G.players) p.powT = 0;
    ring(x, z, POWER.r, '#7dffe0', 0.9);
    ring(x, z, POWER.r * 0.7, '#ffd24a', 0.7);
    ring(x, z, POWER.r * 0.4, '#fff', 0.5);
    Fx.explode(x, y, z, 6);
    Fx.flash(x, y + 3, z, '#d8fff4', 6, 0.6);
    for (let i = 0; i < 10; i++) {
      const t = (i / 10) * 6.28,
        u = x + Math.cos(t) * POWER.r * 0.6,
        w = z + Math.sin(t) * POWER.r * 0.6,
        v = map.ground(u, w) ?? y;
      Fx.explode(u, v, w, 2.8);
      Fx.lightning([V(x, y + 4, z), V(u, v + 0.5, w)]);
    }
    snd('blast', x, z);
    snd('rev');
    G.shake = 0.7;
  }
}
