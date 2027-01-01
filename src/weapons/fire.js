import { snd } from '../audio/playback.js';
import { WEAPONS } from '../config/weapons.js';
import { PI, R, V } from '../core/math.js';
import { G, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { LOOKS } from '../effects/duoLooks.js';
import { duoArc, duoCloud, duoWear } from '../effects/duoTrail.js';
import { near } from '../entities/foes.js';
import { st, up } from '../entities/player.js';
import { free, mesh } from '../render/pool.js';
import { area, hurt, setArm } from '../systems/damage.js';
import { heal } from '../systems/health.js';
import { duoPower, heroDuo, loadDuo, shotDuo } from '../systems/duo.js';
import { healLine } from '../ui/healMarks.js';
import { volley } from './aiming.js';
import { MORE } from './weaponTypes.js';

export function fire(p, dt) {
  const rate = 1 + 0.01 * st(p, 'rate'),
    area0 = st(p, 'area'),
    multi0 = st(p, 'multi');
  for (const id in p.w) {
    setArm(id);
    const w = WEAPONS[id],
      u = p.u[id] || {},
      d = w.d * (1 + 0.01 * (u.dmg || 0)),
      ar = 1 + 0.01 * (area0 + (u.area || 0)),
      multi = multi0 + (u.multi || 0);
    let t = (p.cd[id] ?? 0.3) - dt * rate * (1 + 0.01 * (u.rate || 0));
    if (id === 'axe') {
      const n = 2 + multi,
        r = 3.1 * ar,
        D = heroDuo(p, 'axe'),
        power = duoPower(p);
      while (p.orb.length < n) {
        const m = Fx.prop('axe', 1.15);
        m.arc = Fx.arc();
        p.orb.push(m);
      }
      p.orb.forEach((m, i) => {
        const a = now * 3.3 + (i / n) * 2 * PI;
        m.position.set(p.x + Math.cos(a) * r, p.y + 0.95, p.z + Math.sin(a) * r);
        m.rotation.set(0.25, -a - now * 15, 0.12);
        m.arc.position.set(p.x, p.y + 0.95, p.z);
        m.arc.scale.setScalar(r);
        m.arc.rotation.y = -a;
        m.scale.setScalar(D ? 1.4 : 1.15);
        duoWear(
          m,
          D,
          power,
          dt,
          { n: 45, s: 1.2, w: 0.45, halo: 1.9 },
          -Math.sin(a) * r * 3.3,
          Math.cos(a) * r * 3.3,
        );
        if (D) duoArc(D, p, a, r, (dt * 110) / Math.sqrt(n));
      });
      if (t <= 0) {
        t = w.cd;
        setArm('axe', D);
        for (const m of p.orb) area(m.position.x, m.position.z, 0.75, d, p);
      }
    } else if (id === 'spore') {
      const r = w.r * ar,
        D = heroDuo(p, 'spore'),
        edge = D ? LOOKS[D.look].glow : '#a8e878';
      if (p.cloud && p.cloud.edge !== edge) {
        free(p.cloud);
        p.cloud = null;
      }
      p.cloud ||= Object.assign(mesh('wave', edge), { edge });
      if (D) duoCloud(D, p, r, dt);
      Fx.many(dt * (D ? 16 : 34), () => {
        const a = R() * 6.28,
          q = Math.sqrt(R()) * r;
        Fx.puff(p.x + Math.cos(a) * q, p.y + 0.2 + R() * 0.5, p.z + Math.sin(a) * q, {
          v: [-Math.sin(a) * 1.6, 0.35 + R() * 0.5, Math.cos(a) * 1.6],
          s: 0.8,
          e: 2.1,
          l: 1 + R() * 0.7,
          c: '#9fd66a',
          c2: '#5f9a58',
          a: 0.3,
          d: 0.5,
        });
      });
      Fx.many(dt * 22, () => {
        const a = R() * 6.28,
          q = Math.sqrt(R()) * r;
        Fx.puff(p.x + Math.cos(a) * q, p.y + 0.2, p.z + Math.sin(a) * q, {
          v: [Fx.any(0.5), 0.8 + R(), Fx.any(0.5)],
          s: 0.26,
          e: 0.1,
          l: 1.1,
          c: '#eaffa0',
          k: 1,
          add: 1,
        });
      });
      for (const q of G.players) if (q !== p && up(q)) healLine(p, q, w, dt);
      p.cloud.position.set(p.x, p.y + 0.12, p.z);
      p.cloud.scale.setScalar(r * (1 + Math.sin(now * 5) * 0.03));
      if (t <= 0) {
        t = w.cd;
        setArm('spore', D);
        area(p.x, p.z, r, d, p);
        if (G.mode !== 'guest')
          for (const q of G.players)
            if (up(q) && Math.hypot(q.x - p.x, q.z - p.z) < w.line)
              heal(q, w.heal * (q === p ? 0.6 : 1) * ar, 'spore');
      }
    } else if (MORE[id]) {
      if (t <= 0) t = MORE[id](p, w, d, ar, multi) ? w.cd : 0.1;
    } else if (t <= 0) {
      const f = near(p.x, p.z, 20);
      if (!f) t = 0.1;
      else {
        t = w.cd;
        const y = p.y + 1,
          a = Math.atan2(f.x - p.x, f.z - p.z);
        p.look = a;
        const mx = p.x + Math.sin(a) * 0.9,
          mz = p.z + Math.cos(a) * 0.9;
        if (id === 'storm') {
          const pts = [V(mx, y + 0.5, mz)];
          let e = f;
          const done = [];
          for (let i = 0; i < 4 + multi && e; i++) {
            pts.push(V(e.x, e.y + 0.6 * e.sc, e.z));
            done.push(e);
            hurt(e, d, p);
            e = near(e.x, e.z, 6 * ar, done);
          }
          Fx.puff(mx, y + 0.5, mz, { s: 1.5, e: 0.4, l: 0.16, c: '#d8ccff', k: 1, add: 1 });
          Fx.lightning(pts);
          snd('zap', p.x, p.z);
        } else if (id === 'cannon') {
          for (const { f, off } of volley(p, 20, 1 + multi)) {
            const m = Fx.prop('bomb', 1),
              b = Math.atan2(f.x - p.x, f.z - p.z) + off * 0.16,
              D = Math.hypot(f.x - p.x, f.z - p.z) || 1;
            m.position.set(p.x + Math.sin(b) * 0.9, y, p.z + Math.cos(b) * 0.9);
            G.shots.push({
              m,
              p,
              d,
              bomb: 1,
              r: w.r * ar,
              vx: Math.sin(b) * w.v,
              vz: Math.cos(b) * w.v,
              vy: (f.y + 0.5 * f.sc - y) / (D / w.v),
              l: 1.1,
            });
          }
          Fx.puff(mx, y + 0.1, mz, { s: 1.9, e: 0.7, l: 0.1, c: '#fff0c0', k: 1, add: 1 });
          Fx.many(5, () =>
            Fx.puff(mx, y + 0.1, mz, {
              v: [Math.sin(a) * 5 + Fx.any(1.2), 1 + R(), Math.cos(a) * 5 + Fx.any(1.2)],
              s: 0.45,
              e: 1.5,
              l: 0.5 + R() * 0.4,
              c: '#d8d0cc',
              c2: '#8a8488',
              a: 0.5,
              d: 3,
            }),
          );
          Fx.sparks(mx, y, mz, 5, '#ffe0a0', 5);
          Fx.flash(mx, y, mz, '#ffb060', 1.6, 0.1);
          snd('boomer', p.x, p.z);
        } else {
          const n = (w.multi || 1) + multi;
          for (const [i, { f, off }] of volley(p, 20, n).entries()) {
            const dist = Math.hypot(f.x - p.x, f.z - p.z) || 1,
              b = w.home ? a + (i - (n - 1) / 2) * 0.7 : Math.atan2(f.x - p.x, f.z - p.z) + off * 0.16,
              kind = w.toss ? 'rock' : w.roll ? 'log' : w.home ? 'bee' : w.slow ? 'harpoon' : 'arrow',
              duo = loadDuo(p, id) || (kind === 'arrow' ? null : shotDuo(p, id)),
              m = Fx.prop(
                kind,
                {
                  log: 0.95,
                  bee: duo ? 1.9 : 1.25,
                  harpoon: duo ? 1.3 : 1.1,
                  arrow: duo ? 1.6 : 1.15,
                  rock: duo ? 0.85 : 0.62,
                }[kind],
              );
            if (w.roll) m.scale.x = ar;
            if (w.slow) {
              m.bub = Fx.prop('bubble', w.s * ar * 1.7);
              m.bub.position.set(p.x, y, p.z);
            }
            m.position.set(p.x, y, p.z);
            m.rotation.set(0, b, 0);
            G.shots.push({
              m,
              p,
              w,
              id,
              duo,
              d,
              aim: f,
              kind,
              yaw: b,
              vx: Math.sin(b) * w.v,
              vz: Math.cos(b) * w.v,
              vy: (f.y + 0.5 * f.sc - y) / (dist / w.v) + ((w.toss || 0) * dist) / w.v / 2,
              l: w.home ? 2.6 : 1.5,
              n: w.pierce || 1,
              hit: [],
              rr: w.roll ? 1.1 * ar : w.s * (w.slow ? ar : 1) + 0.15,
            });
          }
          snd('shot' + id, p.x, p.z);
        }
      }
    }
    p.cd[id] = t;
  }
  setArm(null);
}
