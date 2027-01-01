import { snd } from '../audio/playback.js';
import { DROPS } from '../config/drops.js';
import { WARD } from '../config/skills.js';
import { LEECH } from '../config/upgrades.js';
import { R } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { maxHp, st, up } from '../entities/player.js';
import { crack, nextForm } from './bossFight.js';
import { bossTakes, gateOf, guardOf } from './bossRules.js';
import { duoHit } from './duo.js';
import { heal } from './health.js';
import { kill } from './kills.js';
import { src, tally } from './tally.js';

/* ---------- duo weapons, team attack, giant acorn ---------- */
export let arm = null; /* the weapon that is hitting right now */
let armDuo = null; /* the duo that its shot took along */

// all damage goes through here; on the guest's screen it only draws the number
export function hurt(f, d, p, slow, by = p) {
  if (f.dead || f.under) return;
  const with1 = arm,
    duo = armDuo,
    base = d;
  const team = src === 'team',
    guard = f.d.boss ? guardOf(f, p, team) : 1;
  let crit = false;
  if (f.warded) d *= WARD.part;
  d *= guard;
  if (p) {
    d *= (1 + 0.01 * st(p, 'dmg')) * (p.fury > 0 ? DROPS[2].dmg : 1);
    crit = R() < 0.05 + 0.01 * st(p, 'crit');
    if (crit) d *= 2;
    if (f.d.shell && !f.d.boss) {
      const a = Math.atan2(p.x - f.x, p.z - f.z) - f.dir;
      if (Math.cos(a) > 0.5) d *= 0.3;
    }
  }
  if (f.hit <= 0.06 || crit) {
    f.hit = 0.14;
    if (p) snd(f.d.core ? 'bark' : crit ? 'crit' : 'hit', f.x, f.z);
    if (p)
      Fx.sparks(
        f.x + (p.x - f.x) * 0.15,
        f.y + 0.6 * f.sc,
        f.z + (p.z - f.z) * 0.15,
        crit ? 5 : 1.4,
        f.warded ? '#b6f06a' : guard < 0.4 ? '#9fb0bd' : crit ? '#fff0b0' : '#ffd9a0',
        crit ? 7 : 4,
      );
    if ((p === me || (G.demo && p)) && G.nums.length < (crit ? 48 : 30))
      G.nums.push({
        hit: crit ? 2 : 1,
        x: f.x + R() - 0.5,
        y: f.y + 1.5 * f.sc,
        z: f.z,
        t: Math.max(1, Math.round(d)),
        l: 0.55,
        L: 0.55,
        side: R() * 2 - 1,
        c: guard < 0.4 ? '#9fb0bd' : '', // the armour blocks most of it
      });
  }
  if (with1 && p) duoHit(f, base, p, with1, duo);
  if (f.dead || G.mode === 'guest') return;
  if (f.d.boss) {
    crack(f, p);
    d = bossTakes(f, d, team);
  }
  if (by) {
    const real = Math.min(d, Math.max(0, f.hp));
    by.dealt = (by.dealt || 0) + real;
    f.last = with1 || (p ? 'duo' : src || 'other');
    tally(by, f.last, 0, real);
  }
  if (p && up(p) && p.hp < maxHp(p) && (p.sip ?? LEECH) >= 1 && R() < 0.01 * st(p, 'leech')) {
    p.sip = (p.sip ?? LEECH) - 1;
    heal(p, 1, 'lifesteal');
  }
  /* lifesteal */ f.hp -= d;
  f.mad = 7;
  if (f.d.core) for (const o of G.foes) if (o.nest === f.nest) o.mad = 7;
  if (slow) f.slow = 2;
  if (f.hp <= 0) kill(f, by);
  else if (f.d.boss && f.hp <= gateOf(f) + 0.01) nextForm(f);
}

export function area(x, z, r, d, p, by = p) {
  for (const f of G.foes.slice())
    if (!f.dead && Math.hypot(f.x - x, f.z - z) < r + f.d.r) hurt(f, d, p, 0, by);
}

export function setArm(value, duo = null) {
  armDuo = duo;
  return (arm = value);
}
