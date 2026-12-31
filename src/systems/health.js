import { snd } from '../audio/playback.js';
import { EASY, GROW, HARD, bossHit, grown } from '../config/difficulty.js';
import { heroOf } from '../config/heroLooks.js';
import { touch } from '../core/dom.js';
import { finish } from '../core/run.js';
import { G, me } from '../core/state.js';
import { ring } from '../effects/bursts.js';
import { maxHp, st } from '../entities/player.js';
import { logDown } from './gameLog.js';
import { say } from '../ui/message.js';

/* health for a hero. why: what it came from, for the game log. Counts only what was really missing. */
export function heal(p, n, why) {
  const d = Math.min(n, maxHp(p) - p.hp);
  if (d <= 0) return;
  p.hp += d;
  (p.healBy ||= {})[why] = (p.healBy[why] || 0) + d;
}

export function harm(p, a, boss, by = 'other') {
  if (G.mode === 'guest' || p.inv > 0 || p.down || p.safe) return;
  const cut = Math.max(
    1,
    a *
      (G.players.length > 1 ? 1 : GROW.soloDmg) *
      (G.hard ? HARD.dmg : G.easy ? EASY.dmg : 1) *
      (boss
        ? bossHit(G.stage)
        : grown(G.t / 60, GROW.dmg, GROW.dmg2, G.hard) +
          (G.players.length > 1 ? (G.t / 60) * GROW.coDmg : 0)) *
      (1 - st(p, 'armor') / 100) *
      (p.kind === 'bot' ? 0.55 : 1),
  );
  p.hp -= cut;
  p.taken = (p.taken || 0) + cut;
  {
    const h = ((p.hurtBy ||= {})[by] ||= [0, 0]);
    h[0]++;
    h[1] += cut;
    (p.hits ||= []).push([G.t, by, cut]);
    if (p.hits.length > 5) p.hits.shift();
  }
  /* the computer dodges badly, so it takes less */ p.inv = 0.7;
  if (p === me) {
    snd('ouch');
    G.shake = 0.3;
  }
  if (p.hp <= 0) {
    p.hp = 0;
    p.down = true;
    p.rev = 0;
    logDown(p);
    ring(p.x, p.z, 4, '#ff5a7a', 0.8);
    if (G.players.every((q) => q.down)) finish(false);
    else
      say(
        p === me
          ? 'You are down. A partner has to reach you.'
          : `${heroOf(p.id).name} is down! ` +
              (touch ? 'Tap the button' : 'Press E') +
              ' next to them to revive them.',
      );
  }
}
