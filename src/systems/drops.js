import { snd } from '../audio/playback.js';
import { DROPS, DROP_TEXT } from '../config/drops.js';
import { G, me } from '../core/state.js';
import { maxHp } from '../entities/player.js';
import { area } from './damage.js';
import { heal } from './health.js';
import { say } from '../ui/message.js';

export function useDrop(p, k) {
  const d = DROPS[k - 1];
  p.drops = (p.drops || 0) + 1;
  if (d.heal) heal(p, maxHp(p) * d.heal, 'heart');
  if (d.time) p[d.id] = d.time;
  if (d.r) {
    G.booms.push([p.x, p.z]);
    G.boomN++;
    area(p.x, p.z, d.r, d.d * (1 + (G.t / 60) * 0.3), null, p);
  }
  if (p === me) gotDrop(k);
  else if (p.kind === 'net') {
    p.got2 = (p.got2 || 0) + 1;
    p.last2 = k;
  }
}

export function gotDrop(k) {
  say(DROP_TEXT[DROPS[k - 1].id]);
  snd('drop');
}

export function drop(x, z, v) {
  if (G.gems.length >= 120) {
    /* ground is full: the crystal farthest from everybody moves here and adds its value, so no XP is ever left behind out of reach */
    let g = null,
      b = 20;
    for (const q of G.gems)
      if (q.v && !q.on) {
        const l = Math.min(...G.players.map((p) => Math.hypot(p.x - q.x, p.z - q.z)));
        if (l > b) {
          b = l;
          g = q;
        }
      }
    if (g) {
      G.gems.splice(G.gems.indexOf(g), 1);
      v += g.v;
    } else {
      b = 1e9;
      for (const q of G.gems)
        if (q.v) {
          const l = Math.hypot(q.x - x, q.z - z) + q.v * 3;
          if (l < b) {
            b = l;
            g = q;
          }
        }
      if (g) {
        g.v += v;
        return;
      }
    }
  }
  G.gems.push({ x, z, v });
}
