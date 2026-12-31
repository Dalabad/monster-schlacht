import { snd } from '../audio/playback.js';
import { PI, R, V } from '../core/math.js';
import { G } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { near } from '../entities/foes.js';
import { mesh } from '../render/pool.js';
import { area, hurt, setArm } from '../systems/damage.js';
import { ahead, graze, sideOf, skim, volley } from './aiming.js';
import { frostFan } from './frostFan.js';
import { map } from '../world/activeMap.js';

export const MORE = {
  whip(p, w, d, ar, multi) {
    const L = w.reach * ar,
      f = near(p.x, p.z, L - 0.5);
    if (!f) return false;
    const a0 = ahead(p, f),
      done = [];
    for (let i = 0; i <= multi; i++) {
      const a = sideOf(p, i, a0, L - 0.5, done),
        s = Math.sin(a),
        c = Math.cos(a),
        pts = [],
        y1 = i ? p.y + 0.8 : f.y + 0.5 * f.sc,
        bend = (R() < 0.5 ? -1 : 1) * 0.7;
      for (let k = 0; k <= 12; k++) {
        const u = k / 12,
          o = Math.sin(u * PI * 1.6) * bend * (1 - u * 0.5);
        pts.push(
          V(
            p.x + s * (0.5 + u * (L - 0.5)) + c * o,
            p.y + 1.15 + (y1 - p.y - 1.15) * u + Math.sin(u * PI) * 0.55,
            p.z + c * (0.5 + u * (L - 0.5)) - s * o,
          ),
        );
      }
      Fx.lash(pts, '#ffd9a0');
      const e = pts[12];
      Fx.puff(e.x, e.y, e.z, { s: 1.3, e: 0.3, l: 0.14, c: '#fff0c8', k: 1, add: 1 });
      Fx.sparks(e.x, e.y, e.z, 4, '#ffe6b0', 5);
      for (const f of G.foes.slice()) {
        const x = f.x - p.x,
          z = f.z - p.z,
          u = x * s + z * c;
        if (!f.dead && u > -0.4 && u < L + f.d.r && Math.abs(x * c - z * s) < 0.75 + f.d.r) {
          done.push(f);
          hurt(f, d, p);
        }
      }
    }
    snd('shotwhip', p.x, p.z);
    return true;
  },
  hammer(p, w, d, ar, multi) {
    const f = near(p.x, p.z, 3.4 * ar + 1.2);
    if (!f) return false;
    const a = ahead(p, f),
      T = 0.24,
      m = Fx.prop('hammer', 1.15);
    G.shots.push({
      m,
      l: T,
      step(s, dt, q) {
        s.l -= dt;
        const u = 1 - s.l / T,
          sx = Math.sin(a),
          cz = Math.cos(a);
        q.set(p.x + sx * 0.7, p.y + 1 + Math.sin(u * PI) * 0.25, p.z + cz * 0.7);
        m.rotation.set(-1.1 + u * u * 2.75, a, 0);
        Fx.many(dt * 60, () =>
          Fx.puff(q.x + sx * u, q.y + 1.1 * (1 - u), q.z + cz * u, {
            s: 0.5,
            e: 0.1,
            l: 0.12,
            c: '#ffd9a0',
            k: 1,
            add: 1,
            a: 0.35,
          }),
        );
        if (s.l > 0) return;
        s.end = 1;
        const done = [];
        for (let i = 0; i <= multi; i++) {
          const o = 1.8 + i * 2.5,
            e = i && near(p.x, p.z, 9 * ar, done),
            x = e ? e.x : p.x + sx * o,
            z = e ? e.z : p.z + cz * o,
            y = map.ground(x, z);
          if (y === null) continue;
          for (const q of G.foes)
            if (!q.dead && Math.hypot(q.x - x, q.z - z) < w.r * ar + q.d.r) done.push(q);
          setArm('hammer');
          area(x, z, w.r * ar, d, p);
          setArm(null);
          ring(x, z, w.r * ar, '#ffc890', 0.32);
          Fx.dust(x, y, z, 9, 4.5, '#c2a48c', 0.8);
          Fx.sparks(x, y + 0.2, z, 6, '#ffd890', 6);
        }
        snd('shothammer', p.x, p.z);
      },
    });
    return true;
  },
  quill(p, w, d, ar, multi) {
    const f = near(p.x, p.z, w.r);
    if (!f) return false;
    const a = ahead(p, f),
      n = w.multi + multi * 2;
    for (let i = 0; i < n; i++) {
      const b = a + (i / n) * 2 * PI,
        m = Fx.prop('quill', 1.25),
        vx = Math.sin(b) * w.v,
        vz = Math.cos(b) * w.v;
      m.position.set(p.x + vx * 0.025, p.y + 0.95, p.z + vz * 0.025);
      m.rotation.set(0, b, 0);
      G.shots.push({
        m,
        p,
        d,
        id: 'quill',
        l: (w.r * ar) / w.v,
        n: w.pierce,
        hit: [],
        step(s, dt, q) {
          s.l -= dt;
          if (s.l <= 0 || !skim(q, vx, vz, dt) || graze(s, q, 0.32)) s.end = 1;
          Fx.many(dt * 24, () =>
            Fx.puff(q.x, q.y, q.z, { s: 0.26, e: 0.06, l: 0.14, c: '#fff0d8', k: 1, add: 1, a: 0.4 }),
          );
        },
      });
    }
    snd('shotquill', p.x, p.z);
    return true;
  },
  twig(p, w, d, ar, multi) {
    const T = volley(p, 12, 1 + multi);
    if (!T.length) return false;
    ahead(p, T[0].f);
    for (const { f, off } of T) {
      const b = Math.atan2(f.x - p.x, f.z - p.z) + off * 0.42,
        m = Fx.prop('twig', 1.2 * Math.sqrt(ar));
      m.position.set(p.x, p.y + 1, p.z);
      G.shots.push({
        m,
        p,
        d,
        id: 'twig',
        l: 3,
        n: 1e9,
        hit: [],
        t: 0,
        step(s, dt, q) {
          s.l -= dt;
          s.t += dt;
          m.rotation.set(0.15, s.t * 24, 0);
          const T = 0.62;
          let vx, vz;
          if (s.t < T) {
            const v = w.v * (1 - (s.t / T) ** 2 * 0.85);
            vx = Math.sin(b) * v;
            vz = Math.cos(b) * v;
            if (!skim(q, vx, vz, dt)) s.t = T;
          } else {
            if (!s.back) {
              s.back = 1;
              s.hit = [];
            }
            const x = p.x - q.x,
              z = p.z - q.z,
              l = Math.hypot(x, z) || 1,
              v = Math.min(w.v * 1.25, w.v * 0.15 + (s.t - T) * 40);
            if (l < 0.9 || p.down) {
              s.end = 1;
              return;
            }
            q.x += (x / l) * v * dt;
            q.z += (z / l) * v * dt;
            q.y += (p.y + 1 - q.y) * Math.min(1, dt * 6);
          }
          graze(s, q, w.s * ar + 0.2);
          if (s.l <= 0) s.end = 1;
          Fx.many(dt * 45, () =>
            Fx.puff(q.x + Fx.any(0.3), q.y, q.z + Fx.any(0.3), {
              s: 0.42,
              e: 0.08,
              l: 0.2,
              c: '#ffdca0',
              k: 1,
              add: 1,
              a: 0.4,
            }),
          );
        },
      });
    }
    snd('shottwig', p.x, p.z);
    return true;
  },
  frost(p, w, d, ar, multi) {
    const r = w.r * ar,
      f = near(p.x, p.z, r - 0.3);
    if (!f) return false;
    const a0 = ahead(p, f),
      done = [];
    for (let i = 0; i <= multi; i++) {
      const a = sideOf(p, i, a0, r - 0.3, done),
        sa = Math.sin(a),
        ca = Math.cos(a),
        fan = frostFan(),
        horn = Fx.prop('frost', 1.15);
      /* the fan shoots out to the full reach and fades, the horn is held out for a moment, ice stands where the breath went */
      G.shots.push({
        m: fan,
        l: 0.55,
        step(s, dt, q) {
          s.l -= dt;
          const u = 1 - s.l / 0.55,
            k = 1 - (1 - Math.min(1, u * 3.2)) ** 2;
          q.set(p.x, p.y + 0.22, p.z);
          if (s.at) q.copy(s.at);
          else if (u > 0.3) s.at = q.clone();
          fan.rotation.set(0, a, 0);
          fan.scale.set(r * k + 0.01, 1, r * k + 0.01);
          fan.material.opacity = Math.min(1, (1 - u) * 1.7);
          if (s.l <= 0) s.end = 1;
        },
      });
      G.shots.push({
        m: horn,
        l: 0.34,
        step(s, dt, q) {
          s.l -= dt;
          const u = s.l / 0.34;
          q.set(p.x + sa * 0.95, p.y + 1.15, p.z + ca * 0.95);
          horn.rotation.set(-0.15, a, 0);
          horn.scale.setScalar(1.15 * (1 + Math.sin(u * PI) * 0.25));
          if (s.l <= 0) s.end = 1;
        },
      });
      for (let k = 0, n = i > 1 ? 5 : 9; k < n; k++) {
        const b = a + (((k + 0.5) / n) * 2 - 1) * w.wide * 0.92,
          o = r * (k % 2 ? 0.92 : 0.6),
          x = p.x + Math.sin(b) * o,
          z = p.z + Math.cos(b) * o,
          y = map.ground(x, z);
        if (y === null || Math.abs(y - p.y) > 3) continue;
        const m = mesh('spike', k % 2 ? '#e4faff' : '#8fdcff', 1, 1);
        m.position.set(x, y - 0.1, z);
        m.rotation.set(Math.cos(b) * 0.45, 0, -Math.sin(b) * 0.45);
        G.fx.push({ m, r: 0.55 + R() * 0.35, l: 0.6, L: 0.6, pop: 1 });
      }
      for (const f of G.foes.slice()) {
        const x = f.x - p.x,
          z = f.z - p.z,
          l = Math.hypot(x, z),
          o = Math.atan2(x, z) - a;
        if (
          !f.dead &&
          l < r + f.d.r &&
          (l < f.d.r + 0.8 || Math.abs(Math.atan2(Math.sin(o), Math.cos(o))) < w.wide + f.d.r / l)
        ) {
          done.push(f);
          Fx.many(4, () =>
            Fx.puff(f.x, f.y + 0.6 * f.sc, f.z, {
              v: [Fx.any(3), 1.5 + R() * 2, Fx.any(3)],
              s: 0.3,
              e: 0.08,
              l: 0.45,
              c: '#ffffff',
              c2: '#7fdcff',
              k: 1,
              add: 1,
              g: 6,
            }),
          );
          hurt(f, d, p, 1);
        }
      }
      Fx.many(26, () => {
        const b = a + (R() - 0.5) * 2 * w.wide,
          v = r * (1.6 + R() * 1.6);
        Fx.puff(p.x + Math.sin(b) * 0.7, p.y + 1, p.z + Math.cos(b) * 0.7, {
          v: [Math.sin(b) * v, Fx.any(0.7), Math.cos(b) * v],
          s: 0.6,
          e: 2.2,
          l: 0.4 + R() * 0.2,
          c: '#d8f6ff',
          c2: '#5cc4f4',
          a: 0.5,
          d: 2.2,
        });
      });
      Fx.many(20, () => {
        const b = a + (R() - 0.5) * 2 * w.wide,
          v = r * (1.8 + R() * 1.8);
        Fx.puff(p.x + Math.sin(b) * 0.7, p.y + 1, p.z + Math.cos(b) * 0.7, {
          v: [Math.sin(b) * v, 0.5 + R(), Math.cos(b) * v],
          s: 0.24,
          e: 0.08,
          l: 0.5 + R() * 0.3,
          c: '#ffffff',
          c2: '#7fdcff',
          k: 1,
          add: 1,
          d: 1.8,
          g: 3,
        });
      });
    }
    snd('shotfrost', p.x, p.z);
    return true;
  },
  mine(p, w, d, ar, multi) {
    if (!near(p.x, p.z, 16)) return false;
    const mine = G.shots.filter((s) => s.mine === p.i && !s.end),
      over = mine.length + 1 + multi - (w.max + multi * 3);
    for (let i = 0; i < over; i++) if (mine[i]) mine[i].l = 0; /* too many: the oldest go off */
    for (let i = 0; i <= multi; i++) {
      const a = p.dir + PI + (multi ? (i / multi - 0.5) * 2.4 : 0),
        o = 1 + (i ? 0.9 : 0),
        x = p.x + Math.sin(a) * o,
        z = p.z + Math.cos(a) * o,
        y = map.ground(x, z);
      if (y === null) continue;
      const m = Fx.prop('mine', 1),
        r = w.r * ar;
      m.position.set(x, y + 0.7, z);
      G.shots.push({
        m,
        mine: p.i,
        l: 9,
        t: 0,
        step(s, dt, q) {
          s.l -= dt;
          s.t += dt;
          q.y = y + Math.max(0, 0.7 - s.t * s.t * 14);
          m.scale.setScalar(1 + Math.max(0, Math.sin(s.t * 9)) * 0.07);
          Fx.many(dt * 16, () =>
            Fx.puff(x, q.y + 0.45, z + 0.05, {
              v: [Fx.any(1), 1.4 + R(), Fx.any(1)],
              s: 0.16,
              e: 0.05,
              l: 0.22,
              c: '#ffd070',
              c2: '#ff7a2a',
              k: 1,
              add: 1,
            }),
          );
          if (s.l > 0 && (s.t < 0.3 || !near(x, z, 1.35))) return;
          s.end = 1;
          ring(x, z, r, '#ffb070', 0.35, y);
          Fx.explode(x, y, z, r * 0.8);
          setArm('mine');
          area(x, z, r, d, p);
          setArm(null);
          snd('bang', x, z);
        },
      });
    }
    snd('shotmine', p.x, p.z);
    return true;
  },
};
