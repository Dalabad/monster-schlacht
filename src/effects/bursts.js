import { snd } from '../audio/playback.js';
import { DROPS } from '../config/drops.js';
import { R, V } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from './Fx.js';
import { up } from '../entities/player.js';
import { mesh } from '../render/pool.js';
import { area } from '../systems/damage.js';
import { harm } from '../systems/health.js';
import { coinNear } from '../systems/kills.js';
import { map } from '../world/activeMap.js';

export function pop(f) {
  if (!f.kid && coinNear(me, f.x, f.z)) {
    (G.coinSrc ||= []).push([f.x, f.y + 0.8 * f.sc, f.z]);
    if (G.coinSrc.length > 8) G.coinSrc.shift();
  }
  const c = f.d.c;
  for (let i = 0; i < (f.d.elite || f.d.boss ? 16 : 5) && G.bits.length < 110; i++) {
    const m = mesh('b', c, 1, 1);
    m.castShadow = false;
    m.position.set(f.x, f.y + 0.6 * f.sc, f.z);
    m.scale.setScalar(0.12 + R() * 0.14);
    G.bits.push({ m, v: V((R() - 0.5) * 8, 3 + R() * 5, (R() - 0.5) * 8), l: 0.6 });
  }
  snd('pop', f.x, f.z);
}

export function ring(x, z, r, c, l = 0.45, y) {
  const m = mesh('wave', c);
  m.position.set(x, (y ?? map.ground(x, z) ?? 0) + 0.15, z);
  G.fx.push({ m, r, l, L: l });
}

export function blow(f) {
  ring(f.x, f.z, 2.8, '#ff8a3c');
  Fx.explode(f.x, f.y, f.z, 2.4);
  area(f.x, f.z, 2.8, 30, null);
  for (const p of G.players)
    if (up(p) && Math.hypot(p.x - f.x, p.z - f.z) < 2.8 && Math.abs(p.y - f.y) < 2.5)
      harm(p, f.d.a, 0, f.d.id);
}

/* ---------- co-op ---------- */
export function blasts() {
  if (G.boomN === G.boomSeen) return;
  G.boomSeen = G.boomN;
  const b = G.booms[G.booms.length - 1];
  if (!b) return;
  const [x, z] = b,
    y = map.ground(x, z) ?? 0,
    d = DROPS[1];
  ring(x, z, d.r, '#ff8a3c', 0.6);
  ring(x, z, d.r * 0.7, '#ffe08a', 0.5);
  Fx.explode(x, y, z, 7);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.28,
      u = x + Math.cos(a) * d.r * 0.62,
      w = z + Math.sin(a) * d.r * 0.62;
    Fx.explode(u, map.ground(u, w) ?? y, w, 3.2);
  }
  snd('blast', x, z);
  G.shake = 0.5;
}
