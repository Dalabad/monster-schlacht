import { snd } from '../audio/playback.js';
import { PI, R, V } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { maxHp, up } from '../entities/player.js';
import { mesh } from '../render/pool.js';
import { painHit, painLook } from './damageFeedback.js';
import { span } from '../weapons/aiming.js';

/* the healing line from the owner of the spore cloud to the partner: light that flows in an arc, brighter while it heals */
export function healLine(p, q, w, dt) {
  const l = Math.hypot(q.x - p.x, q.z - p.z);
  if (l > w.line || l < 1) return;
  const need = q.hp < maxHp(q) - 0.5,
    h = 1 + Math.min(2.4, l * 0.11),
    at = (u) => [
      p.x + (q.x - p.x) * u + Math.sin(u * 9 - now * 5) * 0.16 * Math.sin(u * PI),
      p.y + 1.1 + (q.y - p.y) * u + Math.sin(u * PI) * h,
      p.z + (q.z - p.z) * u + Math.cos(u * 9 - now * 5) * 0.16 * Math.sin(u * PI),
    ];
  const N = 14,
    o = ((p.line ||= [])[q.i] ||= {
      t: 0,
      l: Array.from({ length: N * 2 }, (_, i) =>
        mesh('y', i < N ? '#f2ffe0' : '#6dff7a', i < N ? 0.95 : 0.3),
      ),
    }),
    L = o.l;
  o.t = now;
  let a = V(...at(0));
  for (let i = 0; i < N; i++) {
    const b = V(...at((i + 1) / N)),
      w = need ? 1 + Math.sin(now * 12 - i) * 0.18 : 0.45;
    span(L[i], a, b, 0.035 * w);
    span(L[i + N], a, b, 0.11 * w);
    L[i].visible = L[i + N].visible = true;
    a = b;
  }
  const n = Math.max(3, Math.round(l / 3)),
    run = (now * (need ? 1.6 : 0.5)) % 1;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at((i + run) / n);
    Fx.puff(x, y, z, {
      s: need ? 0.8 : 0.4,
      e: 0.3,
      l: 0.08,
      c: '#a8ff9c',
      k: 1,
      add: 1,
      a: need ? 0.9 : 0.4,
    });
  }
  if (need)
    Fx.many(dt * 26, () => {
      const [x, y, z] = at(R());
      Fx.puff(x, y, z, {
        v: [Fx.any(0.5), 0.5, Fx.any(0.5)],
        s: 0.3,
        e: 0.05,
        l: 0.5,
        c: '#e6ffb0',
        k: 1,
        add: 1,
      });
    });
}

/* green numbers and sparks whenever a hero gets health back, whatever it comes from */
export function healMarks(dt) {
  for (const p of G.players) {
    for (const o of p.line || []) if (o && now - o.t > 0.06) for (const m of o.l) m.visible = false;
    const d = p.hp - (p.hpSeen ?? p.hp);
    p.hpSeen = p.hp;
    if (d < -0.5) painHit(p, -d);
    painLook(p, dt);
    p.healT = Math.max(0, (p.healT || 0) - dt);
    p.glow = Math.max(0, (p.glow || 0) - dt);
    if (!up(p)) {
      p.heal = 0;
      continue;
    }
    if (d > 0) p.heal = (p.heal || 0) + d;
    if (p.heal >= 1 && !p.healT) {
      const n = Math.floor(p.heal);
      p.heal -= n;
      p.healT = 0.7;
      p.glow = 0.8;
      if (Math.hypot(p.x - me.x, p.z - me.z) < 45) {
        G.nums.push({ x: p.x + Fx.any(0.4), y: p.y + 2.3, z: p.z, t: '+' + n, c: '#8dff8a', l: 1 });
        Fx.many(Math.min(22, 7 + n), () => {
          const a = R() * 6.28;
          Fx.puff(p.x + Math.cos(a) * 0.6, p.y + 0.2 + R() * 0.7, p.z + Math.sin(a) * 0.6, {
            v: [Math.cos(a) * 0.3, 1.4 + R() * 1.4, Math.sin(a) * 0.3],
            s: 0.3,
            e: 0.08,
            l: 0.8,
            c: '#a8ff9c',
            k: 1,
            add: 1,
          });
        });
      }
      if (p === me) snd('heal');
    }
  }
}
