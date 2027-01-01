import { snd } from '../audio/playback.js';
import { HARD } from '../config/difficulty.js';
import { DROPS, LUCKY, WORTH } from '../config/drops.js';
import { COIN_NEAR, coinsFor, points } from '../config/economy.js';
import { CLOUD } from '../config/skills.js';
import { R } from '../core/math.js';
import { store } from '../core/settings.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { blow, pop, ring } from '../effects/bursts.js';
import { addFoe } from '../entities/foes.js';
import { maxHp } from '../entities/player.js';
import { drop } from './drops.js';
import { pool } from './hazards.js';
import { addToBook, unlocks } from './monsterBook.js';
import { gain } from './spawner.js';
import { tally } from './tally.js';
import { charge } from './teamAttack.js';
import { payBack } from './thief.js';
import { bossDown } from './valley.js';
import { map } from '../world/activeMap.js';

/* coins for all heroes close to this spot */
export const coinNear = (p, x, z) => Math.hypot(p.x - x, p.z - z) <= COIN_NEAR,
  payOut = (x, z, n) => {
    for (const p of G.players) if (coinNear(p, x, z)) p.earn += n;
  };

/* the guide of the hero who did it, and of all close to it, gets this monster. The host tells the guests, see net/sync.js */
function teach(f, by) {
  const id = unlocks(f);
  if (!id || G.demo) return;
  for (const p of G.players)
    if ((p === by || coinNear(p, f.x, f.z)) && !p.book?.includes(id)) (p.book ||= []).push(id);
  if (addToBook(me?.book)) store();
}

export function kill(f, by) {
  if (f.dead) return;
  f.dead = 1;
  if (G.mode !== 'guest') teach(f, by);
  if (f.loot) payBack(f);
  if (f.d.core) {
    if (G.mode === 'guest') return;
    blowNest(f);
    for (let i = 0; i < 4; i++) drop(f.x + R() * 3 - 1.5, f.z + R() * 3 - 1.5, 3);
    return;
  }
  G.kills++;
  if (G.mode !== 'guest' && !f.kid && !f.poor) {
    payOut(f.x, f.z, gain(coinsFor(f.d)));
    if (by) by.pts += points(f.d);
  }
  if (by) {
    by.kills++;
    tally(by, f.last || 'other', 1, 0);
    const s = (by.slain ||= {});
    s[f.d.id] = (s[f.d.id] || 0) + 1;
  }
  pop(f);
  if (G.mode === 'guest') return;
  charge(f);
  if (f.d.split && !f.kid) for (const o of [-0.6, 0.6]) addFoe(f.k, f.x + o, f.z, { k: 0.6, nest: f.nest });
  if (f.d.boom) blow(f);
  if (f.d.cloud) pool(f.x, f.z, CLOUD.r, CLOUD.time, f.d.a, f.d.id);
  const n = f.d.xp;
  if (n && !f.kid && !f.poor) {
    let v = WORTH[n] || n;
    if (n === 1) {
      let q = R();
      for (const [c, w] of LUCKY) {
        if (q < c) {
          v = w;
          break;
        }
        q -= c;
      }
    }
    drop(f.x, f.z, gain(v));
  }
  if (!f.d.boss && !f.kid && !f.poor) loot(f);
  if (f.d.boss) bossDown();
}

export function blowNest(f) {
  Fx.explode(f.x, f.y + 0.6, f.z, 3.4);
  ring(f.x, f.z, 6, '#ff6a3c', 0.6);
  G.shake = 0.25;
  snd('fall', f.x, f.z);
}

function loot(f) {
  const put = (k) => {
    if (G.gems.filter((g) => g.k).length < 20) {
      const a = R() * 6.28,
        x = f.x + Math.cos(a),
        z = f.z + Math.sin(a),
        ok = map.ground(x, z) !== null;
      G.gems.push({ x: ok ? x : f.x, z: ok ? z : f.z, v: 0, k });
    }
  };
  if (f.d.elite) {
    put(1);
    put(2 + Math.floor(R() * 3));
    return;
  }
  const hurtTeam = G.players.some((p) => p.hp < maxHp(p) * 0.35);
  let q = R();
  for (let i = 0; i < DROPS.length; i++) {
    const c = DROPS[i].p * (i === 0 ? (hurtTeam ? 2 : 1) * (G.hard ? HARD.hearts : 1) : 1);
    if (q < c) {
      put(i + 1);
      return;
    }
    q -= c;
  }
}
