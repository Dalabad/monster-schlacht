import * as THREE from 'three';
import { snd } from '../audio/playback.js';
import { PI, R, clamp } from '../core/math.js';
import { hash } from '../core/noise.js';
import { G, me, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { up } from '../entities/player.js';
import { picture } from '../render/colors.js';
import { world } from '../render/scene.js';
import { plateOf } from '../systems/revive.js';
import { map } from './activeMap.js';

/* golden chests: runes on the ground, light that spirals up, and a chest that lifts off while the plates are held */
let runes = null;
export let openSeen = 0;

export const CHEST_TIME = () => (G.mode === 'solo' ? 3 : 2.5);

function runePic() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.translate(256, 256);
  x.strokeStyle = x.fillStyle = '#fff';
  x.shadowColor = '#fff';
  x.shadowBlur = 12;
  const arc = (r, w) => {
    x.lineWidth = w;
    x.beginPath();
    x.arc(0, 0, r, 0, 7);
    x.stroke();
  };
  arc(238, 7);
  arc(196, 3);
  arc(92, 4);
  x.lineWidth = 4;
  for (const o of [0, PI / 3]) {
    x.beginPath();
    for (let i = 0; i < 3; i++)
      x.lineTo(Math.cos(o + (i * 2 * PI) / 3) * 194, Math.sin(o + (i * 2 * PI) / 3) * 194);
    x.closePath();
    x.stroke();
  }
  for (let i = 0; i < 16; i++) {
    x.save();
    x.rotate((i * PI) / 8);
    x.translate(0, -217);
    x.lineWidth = 4;
    x.beginPath();
    for (let k = 0; k < 4; k++) x.lineTo((hash(i, k * 7 + 3) - 0.5) * 26, (k / 3 - 0.5) * 28);
    if (i % 2) {
      x.moveTo(-9, 0);
      x.lineTo(9, 0);
    }
    x.stroke();
    x.restore();
  }
  return picture(c);
}

export function chestMagic(dt) {
  if (!runes) {
    const t = runePic(),
      g = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2),
      m = (c) => {
        const q = new THREE.Mesh(
          g,
          new THREE.MeshBasicMaterial({
            map: t,
            color: c,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
            fog: false,
            side: THREE.DoubleSide,
          }),
        );
        q.visible = false;
        world.add(q);
        return q;
      };
    runes = [m('#ffd24a'), m('#c58bff'), m('#fff0b0')];
  }
  const need = CHEST_TIME();
  let live = null;
  map.peaks.forEach((c, i) => {
    const open = !!(G.open & (1 << i)),
      u = open ? 0 : clamp((c.hold || 0) / need, 0, 1),
      y0 = c.t.y,
      near = Math.hypot(c.t.x - me.x, c.t.z - me.z) < 60;
    c.lift = (c.lift || 0) + ((open ? 0 : u * 1.15) - (c.lift || 0)) * Math.min(1, dt * (open ? 14 : 7));
    c.box.root.position.y = y0 + c.lift + (u > 0.05 ? Math.sin(now * 23) * 0.03 * u : 0);
    c.box.root.rotation.z = u > 0.3 ? Math.sin(now * 31) * 0.045 * u : 0;
    if (open && !(openSeen & (1 << i))) {
      openSeen |= 1 << i;
      if (near) {
        G.shake = Math.max(G.shake, 0.3);
        snd('royal');
        ring(c.t.x, c.t.z, 10, '#ffd24a', 0.8);
        ring(c.t.x, c.t.z, 6, '#c58bff', 0.6);
        Fx.flash(c.t.x, y0 + 2, c.t.z, '#ffd86a', 4, 0.5);
        Fx.many(110, () => {
          const a = R() * 6.28,
            r = R() * 1.2,
            v = 2 + R() * 5;
          Fx.puff(c.t.x + Math.cos(a) * r, y0 + 1 + R(), c.t.z + Math.sin(a) * r, {
            v: [Math.cos(a) * v, 5 + R() * 9, Math.sin(a) * v],
            s: 0.5,
            e: 0.1,
            l: 1 + R() * 0.7,
            c: R() < 0.7 ? '#ffd86a' : '#d8a8ff',
            k: 1,
            add: 1,
            g: 9,
          });
        });
      }
    }
    if (!open && near && (u > 0 || c.on)) live = { c, u, y0 };
  });
  runes.forEach((r, i) => {
    if (!live) {
      r.visible = false;
      return;
    }
    const { c, u, y0 } = live;
    r.visible = true;
    r.position.set(c.t.x, y0 + [0.22, 0.3 + u * 1.2, 0.26 + u * 2.6][i], c.t.z);
    r.rotation.y = now * [0.5, -1.3, 2][i] * (1 + u);
    r.scale.setScalar([4.6, 2.5, 1.5][i] * (i ? 0.6 + u * 0.5 : 1));
    r.material.opacity = [0.3 + u * 0.65, u * 0.9, u * 0.8][i];
  });
  if (!live) return;
  const { c, u, y0 } = live,
    { x, z } = c.t;
  if (u > 0.02 && !(now - (c.hum || 0) < 0.17)) {
    c.hum = now;
    snd('charge', null, null, u);
  }
  Fx.many(dt * (24 + 150 * u), () => {
    const k = Math.floor(R() * 3),
      h = R(),
      a = now * (2.5 + u * 4) + k * 2.094 + h * 5,
      r = 3.1 * (1 - h * 0.75);
    Fx.puff(x + Math.cos(a) * r, y0 + 0.3 + h * (1.2 + u * 3.4), z + Math.sin(a) * r, {
      v: [-Math.sin(a) * 1.6, 0.9, Math.cos(a) * 1.6],
      s: 0.34,
      e: 0.07,
      l: 0.5,
      c: k ? '#ffd86a' : '#cf9bff',
      k: 1,
      add: 1,
    });
  });
  for (const p of G.players) {
    if (!up(p) || !plateOf(c, p)) continue;
    const px = x + 3.4 * plateOf(c, p);
    Fx.many(dt * 46, () => {
      const h = R();
      Fx.puff(px + (x - px) * h, y0 + 0.3 + Math.sin(h * PI) * 0.9 + h * (0.7 + c.lift), z + Fx.any(0.18), {
        v: [(x - px) * 0.8, 0.3, 0],
        s: 0.4,
        e: 0.12,
        l: 0.3,
        c: '#fff0b0',
        k: 1,
        add: 1,
        a: 0.8,
      });
    });
  }
}

export function setOpenSeen(value) {
  return (openSeen = value);
}
