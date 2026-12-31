import * as THREE from 'three';
import { snd } from '../audio/playback.js';
import { NEST_KINDS } from '../config/nests.js';
import { MAGNET, SHRINE_TIME } from '../config/places.js';
import { PI, R } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { near } from '../entities/foes.js';
import { geo, mat, mesh } from '../render/pool.js';
import { raw } from '../render/colors.js';
import { lamps } from '../render/scene.js';
import { shrineTeam } from '../systems/shrine.js';
import { map } from './activeMap.js';
import { drawChest, marks } from './places.js';

export let arrow;

let placeT = 0;

export function buildArrow() {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.62);
  sh.lineTo(0.5, -0.1);
  sh.lineTo(0.2, -0.1);
  sh.lineTo(0.2, -0.5);
  sh.lineTo(-0.2, -0.5);
  sh.lineTo(-0.2, -0.1);
  sh.lineTo(-0.5, -0.1);
  geo.arrow = new THREE.ShapeGeometry(sh).rotateX(PI / 2);
  arrow = mesh('arrow', '#ff6a4a', 0.95);
  arrow.visible = false;
}

/* a large circle line that follows the steps of the ground */
export function groundRing(o) {
  const P = [],
    I = [],
    N = 96;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * 6.2832;
    for (const r of [MAGNET.reach - 0.22, MAGNET.reach + 0.05]) {
      const x = Math.sin(a) * r,
        z = Math.cos(a) * r;
      P.push(x, (map.ground(o.x + x, o.z + z) ?? o.t.y) - o.t.y, z);
    }
    if (i < N) {
      const j = i * 2;
      I.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  return g;
}

function drawMagnet(o, i, far, dt) {
  const left = G.pulls[i],
    on = left > 0,
    used = !!(G.mags & (1 << i));
  o.m.visible = !far;
  o.m2.visible = !far && (on || !used);
  o.ring.visible = o.m2.visible;
  o.m.rotation.z += ((used && !on ? 0.07 : 0) - o.m.rotation.z) * 0.08;
  const u = on ? left / MAGNET.time : 0;
  o.fill.visible = !far && u > 0.02;
  o.fill.scale.setScalar(Math.max(0.01, 2.7 * u));
  o.col.visible = false;
  o.m2.scale.set(1, 1, 1);
  /* running: the wheel turns, the bellows pump and the whole machine rattles */
  o.run = (o.run || 0) + ((on ? 1 : used ? 0 : 0.06) - (o.run || 0)) * Math.min(1, dt * 3);
  o.wheel.rotation.x += dt * 13 * o.run;
  o.beat = (o.beat || 0) + dt * 11 * o.run;
  o.bag.scale.y = used && !on ? 0.45 : 0.78 + Math.sin(o.beat) * 0.24;
  const rattle = on ? 0.035 : 0;
  o.m.position.set(
    o.x + Math.sin(now * 61) * rattle,
    o.t.y + Math.abs(Math.sin(now * 47)) * rattle,
    o.z + Math.sin(now * 53) * rattle,
  );
  o.m2.position.copy(o.m.position);
  if (!on || far) return;
  if ((o.puls = (o.puls || 0) - dt) <= 0) {
    o.puls = 0.55;
    ring(o.x, o.z, MAGNET.reach + 1.5, '#c58bff', 0.5);
    snd('pull', o.x, o.z);
  }
  /* air streams in from all around and ends in the horn, steam leaves through the pipe */
  const f = o.m.rotation.y,
    at = (x, y, z) => [
      o.x + x * Math.cos(f) + z * Math.sin(f),
      o.t.y + y,
      o.z - x * Math.sin(f) + z * Math.cos(f),
    ],
    [hx, hy, hz] = at(0, 3.2, 0.52),
    [px, py, pz] = at(-0.3, 2.4, -0.5);
  Fx.many(dt * 80, () => {
    const a = R() * 6.28,
      l = 3 + R() * 6,
      x = Math.cos(a) * l,
      y = R() * 4 - 1.6,
      z = Math.sin(a) * l;
    Fx.puff(hx + x, hy + y, hz + z, {
      v: [-x * 1.9, -y * 1.9, -z * 1.9],
      s: 0.3,
      e: 0.06,
      l: 0.52,
      c: '#e8dcff',
      c2: '#b06bff',
      k: 1,
      add: 1,
      a: 0.75,
    });
  });
  Fx.many(dt * 14, () =>
    Fx.puff(px, py, pz, {
      v: [Fx.any(0.4), 2 + R(), Fx.any(0.4)],
      s: 0.22,
      e: 0.9,
      l: 1.1,
      c: '#f2f2f2',
      a: 0.55,
      d: 0.8,
    }),
  );
}

export function drawPlaces() {
  const dt = Math.min(0.1, now - placeT);
  placeT = now;
  map.peaks.forEach((p, i) =>
    drawChest(p.box, !!(G.open & (1 << i)), Math.hypot(p.t.x - me.x, p.t.z - me.z) > 170, dt, p),
  );
  for (const [k, o, i] of marks) {
    const far = Math.hypot(o.x - me.x, o.z - me.z) > 170;
    if (k === 'nest') {
      const off = !!(G.cleared & (1 << i));
      o.m.scale.y += ((off ? 0.35 : 1) - o.m.scale.y) * 0.1;
      o.m2.visible = !off && !far;
      o.m2.scale.setScalar(1 + Math.sin(now * 4 + i) * 0.05);
      o.m.visible = !far;
    } else if (k === 'chest') drawChest(o.box, !!(G.chests & (1 << i)), far, dt, o);
    else if (k === 'shrine') {
      const done = !!(G.shrines & (1 << i));
      o.m2.visible = !done && !far;
      o.ring.visible = !done && !far;
      o.fill.visible = !done && G.charge[i] > 0.05;
      const u = G.charge[i] / SHRINE_TIME,
        held = !!shrineTeam(o).length,
        c = held ? '#7dffe0' : '#ff6a5a';
      o.fill.scale.setScalar(Math.max(0.01, 3.4 * u));
      o.col.visible = !done && !far && u > 0.01;
      o.col.scale.y = Math.max(0.01, u * 4.2);
      o.col.material = mat(c, 0.26);
      o.fill.material = mat(c, 0.3);
      o.ring.material = mat(u > 0.01 ? c : '#7dffe0', 0.8);
      o.m.visible = !far;
    } else if (k === 'magnet') drawMagnet(o, i, far, dt);
    else o.m.visible = !far;
  }
  if (lamps.length) {
    const l = marks
      .filter(
        ([k, o, i]) =>
          k !== 'chest' &&
          !(
            (k === 'nest'
              ? G.cleared
              : k === 'shrine'
                ? G.shrines
                : k === 'magnet' && !(G.pulls[i] > 0)
                  ? G.mags
                  : 0) &
            (1 << i)
          ),
      )
      .map(([k, o]) => [Math.hypot(o.x - me.x, o.z - me.z), k, o])
      .sort((a, b) => a[0] - b[0]);
    lamps.forEach((p, i) => {
      const [d, k, o] = l[i] || [99];
      p.intensity =
        d > 50
          ? 0
          : { nest: 9.9, shrine: 6.8, shop: 7.4, magnet: 6.8 }[k] *
            (k === 'shrine' ? 1 : 0.88 + Math.sin(now * 9 + i) * 0.07 + Math.sin(now * 23) * 0.05);
      if (o) {
        p.color.copy(
          raw({ nest: NEST_KINDS[o.breed]?.c, shrine: '#4dffe0', shop: '#ffc070', magnet: '#c58bff' }[k]),
        );
        p.position.set(o.x, o.t.y + 2, o.z);
      }
    });
  }
  arrow.visible = false;
  if (G.over || G.boss || me.down || near(me.x, me.z, 10)) return;
  const n = nextNest();
  if (!n) return;
  const a = Math.atan2(n.x - me.x, n.z - me.z),
    d = 2.3 + Math.sin(now * 5) * 0.2;
  arrow.visible = true;
  arrow.position.set(me.x + Math.sin(a) * d, me.y + 0.4, me.z + Math.cos(a) * d);
  arrow.rotation.y = a;
  arrow.scale.setScalar(1.2);
}

export const nextNest = () => {
  let b = null,
    q = 1e9;
  map.places.nest.forEach((o, i) => {
    if (G.cleared & (1 << i)) return;
    const l = Math.hypot(o.x - me.x, o.z - me.z);
    if (l < q) {
      q = l;
      b = o;
    }
  });
  return b;
};
