import { snd } from '../audio/playback.js';
import { MAGNET, SHRINE_TIME } from '../config/places.js';
import { R, clamp } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { addFoe } from '../entities/foes.js';
import { up } from '../entities/player.js';
import { roll, take } from './cards.js';
import { pay, price, purse } from './economy.js';
import { setShopNear, setUseAt, useTarget } from './interact.js';
import { grant } from './leveling.js';
import { shrineTeam } from './shrine.js';
import { few, pickFoe } from './spawner.js';
import { say } from '../ui/message.js';
import { map } from '../world/activeMap.js';

export function startMagnet(i) {
  if (G.mags & (1 << i) || !map.places.magnet[i]) return;
  G.mags |= 1 << i;
  G.pulls[i] = MAGNET.time;
}

export function placeStep(dt) {
  const host = G.mode !== 'guest',
    P = map.places,
    min = G.t / 60;
  if (!me.down) {
    P.chest.forEach((c, i) => {
      if (G.chests & (1 << i)) return;
      const l = Math.hypot(c.x - me.x, c.z - me.z);
      if (l < 26 && R() < dt * 2.2)
        Fx.puff(c.x + (R() - 0.5) * 1.7, c.t.y + 0.5 + R() * 0.9, c.z + (R() - 0.5) * 1.7, {
          v: [0, 0.35, 0],
          s: 0.1,
          e: 0.42,
          l: 0.55,
          c: '#fff3b8',
          c2: '#ffc93d',
          k: 1,
          add: 1,
        });
    });
    setShopNear(P.shop.find((c) => Math.hypot(c.x - me.x, c.z - me.z) < 4.2) || null);
  } else setShopNear(null);
  setUseAt(useTarget());
  if (host) {
    for (const bot of G.players)
      if (
        bot.kind === 'bot' &&
        up(bot) &&
        P.shop.some((c) => Math.hypot(c.x - bot.x, c.z - bot.z) < 12) &&
        purse(bot) >= price(bot)
      ) {
        const c = roll(bot).find((c) => purse(bot) >= price(bot, c));
        if (c) {
          pay(bot, c);
          take(bot, c);
        }
      }
    P.shrine.forEach((c, i) => {
      if (G.shrines & (1 << i)) return;
      const n = shrineTeam(c).length,
        was = G.charge[i];
      if (n && !G.woken[i]) {
        G.woken[i] = 1;
        for (let k = 0; k < few(7 + min * 2); k++) {
          const a = R() * 6.28;
          addFoe(pickFoe(min), c.x + Math.cos(a) * 15, c.z + Math.sin(a) * 15);
        }
      }
      G.charge[i] = clamp(was + (n ? dt * n : -dt * 0.4), 0, SHRINE_TIME);
      if (G.charge[i] >= SHRINE_TIME) {
        G.shrines |= 1 << i;
        G.bonus++;
        for (const p of G.players) p.pts += 100;
        say('Shrine complete. Everyone gets an upgrade.');
        ring(c.x, c.z, 9, '#7dffe0', 0.8);
        grant(1);
      }
    });
  }
  if (G.cleared !== G.clearSeen) {
    const d = G.cleared & ~G.clearSeen;
    G.clearSeen = G.cleared;
    P.nest.forEach((c, i) => {
      if (!(d & (1 << i))) return;
      if (Math.hypot(c.x - me.x, c.z - me.z) < 90)
        say('Nest destroyed, bonus coins earned. The arrow leads to the next one.');
      ring(c.x, c.z, 9, '#ffd24a', 0.8);
      snd('clear');
    });
  }
  if (G.mags !== G.magSeen) {
    const d = G.mags & ~G.magSeen;
    G.magSeen = G.mags;
    P.magnet.forEach((c, i) => {
      if (!(d & (1 << i))) return;
      say(
        Math.hypot(c.x - me.x, c.z - me.z) < 30
          ? `All XP flies here for ${MAGNET.time} seconds. Stay close.`
          : 'A partner started a suction machine.',
      );
      ring(c.x, c.z, 9, '#c58bff', 0.8);
      snd('magnet');
    });
  }
  if (G.shrines !== G.shrineSeen) {
    const d = G.shrines & ~G.shrineSeen;
    G.shrineSeen = G.shrines;
    P.shrine.forEach((c, i) => {
      if (d & (1 << i)) {
        ring(c.x, c.z, 8, '#7dffe0', 0.8);
        Fx.flash(c.x, c.t.y + 2, c.z, '#7dffe0', 2.5, 0.5);
      }
    });
  }
}
