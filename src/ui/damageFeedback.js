import { yaw } from '../core/controls.js';
import { calm } from '../core/dom.js';
import { PI, R, clamp } from '../core/math.js';
import { G, me } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { maxHp } from '../entities/player.js';
import { tone } from '../render/colors.js';
import { fxc, vh, vw } from '../render/viewport.js';
import { hitT, setHitT } from './hud.js';

/* A hero is hurt, on every screen: the number, a red flash of the body, a jolt and red splinters. For the own hero also a shake, a red screen edge and an arc that points to the attacker. */
export let painDirs = [];

export function painHit(p, d) {
  const k = clamp((d / maxHp(p)) * 4, 0.3, 1),
    own = p === me;
  p.painT = 0.32;
  if (Math.hypot(p.x - me.x, p.z - me.z) > 45) return;
  G.nums.push({
    hit: 3,
    own,
    x: p.x,
    y: p.y + 2.2,
    z: p.z,
    t: '-' + Math.max(1, Math.round(d)),
    l: own ? 1 : 0.8,
    L: own ? 1 : 0.8,
    side: R() * 2 - 1,
  });
  Fx.puff(p.x, p.y + 1, p.z, { s: 2.6, e: 0.8, l: 0.14, c: '#ff5a5a', k: 1, add: 1 });
  Fx.many(8 + 14 * k, () => {
    const a = R() * 6.28,
      v = 3 + R() * 6;
    Fx.puff(p.x, p.y + 0.9, p.z, {
      v: [Math.cos(a) * v, 2 + R() * 4, Math.sin(a) * v],
      s: 0.36,
      e: 0.1,
      l: 0.4 + R() * 0.25,
      c: '#ff3b4a',
      c2: '#8a0a1c',
      k: 1,
      g: 14,
      d: 1,
    });
  });
  ring(p.x, p.z, 1.6 + k, '#ff3b4a', 0.3, p.y);
  if (!own) return;
  setHitT(Math.max(hitT, 0.35 + 0.65 * k));
  if (!calm) G.shake = Math.max(G.shake, 0.28 + 0.3 * k);
  let f = null,
    l = 16;
  for (const q of G.foes) {
    if (q.dead || q.d.core) continue;
    const e = Math.hypot(q.x - p.x, q.z - p.z) - q.d.r;
    if (e < l) {
      l = e;
      f = q;
    }
  }
  if (f) painDirs.push({ a: Math.atan2(f.x - p.x, f.z - p.z), l: 1, k });
}

/* the red flash and the jolt. The materials belong to this hero alone, because each hero is there once. */
export function painLook(p, dt) {
  if (!(p.painT > 0) && !p.red) return;
  p.painT = Math.max(0, (p.painT || 0) - dt);
  const u = p.painT / 0.32,
    on = u > 0;
  p.red ||= [
    ...new Set(
      (() => {
        const l = [];
        p.r.root.traverse((o) => {
          if (o.material?.color) l.push(o.material);
        });
        return l;
      })(),
    ),
  ].map((m) => [m, m.color.clone()]);
  for (const [m, c] of p.red) {
    m.color.copy(c);
    if (on) {
      m.color.r = c.r * tone(1 + 1.2 * u);
      m.color.g = c.g * tone(1 - 0.85 * u);
      m.color.b = c.b * tone(1 - 0.8 * u);
    }
  }
  const s = calm ? 0 : Math.sin(u * PI) * 0.2;
  p.r.root.scale.set(1.1 * (1 + s), 1.1 * (1 - s), 1.1 * (1 + s));
  if (!on) p.red = null;
}

export function painArcs(dt) {
  painDirs = painDirs.filter((q) => (q.l -= dt * 1.1) > 0).slice(-4);
  const r = Math.min(vw, vh) * 0.3;
  for (const q of painDirs) {
    const a = yaw + PI - q.a - PI / 2,
      w = 0.3 + 0.16 * q.k;
    fxc.save();
    fxc.translate(vw / 2, vh / 2);
    fxc.globalAlpha = clamp(q.l * 1.6, 0, 0.95);
    fxc.beginPath();
    fxc.arc(0, 0, r, a - w, a + w);
    fxc.lineTo(Math.cos(a) * (r + 40), Math.sin(a) * (r + 40));
    fxc.closePath();
    fxc.lineJoin = 'round';
    fxc.lineWidth = 5;
    fxc.strokeStyle = '#3a0510';
    fxc.stroke();
    fxc.fillStyle = '#ff2d45';
    fxc.fill();
    fxc.restore();
  }
}

export function setPainDirs(value) {
  return (painDirs = value);
}
