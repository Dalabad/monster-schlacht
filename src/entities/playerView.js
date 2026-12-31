import * as THREE from 'three';
import { snd } from '../audio/playback.js';
import { CHILL_RANGE, HERO_BASE } from '../config/heroes.js';
import { calm } from '../core/dom.js';
import { PI, R, clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { near } from './foes.js';
import { pose } from './heroModel.js';
import { perform } from './idle.js';
import { bed, sink } from './movement.js';
import { up } from './player.js';
import { picture } from '../render/colors.js';
import { world } from '../render/scene.js';
import { map } from '../world/activeMap.js';

/* a column of light over a hero who is down, high enough to be seen from everywhere in the valley */
let beaconGeo, beaconPic;

function beacon(p) {
  if (!p.down || G.over) {
    if (p.bea) p.bea.visible = false;
    return;
  }
  if (!p.bea) {
    if (!beaconGeo) {
      beaconGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 256;
      const x = c.getContext('2d'),
        l = x.createLinearGradient(0, 0, 0, 256);
      l.addColorStop(0, '#ffffff00');
      l.addColorStop(0.5, '#ffffff70');
      l.addColorStop(1, '#ffffff');
      x.fillStyle = l;
      x.fillRect(0, 0, 4, 256);
      beaconPic = picture(c);
    }
    p.bea = new THREE.Group();
    for (const [c, r, o] of [
      ['#ff4a5e', 1.25, 0.5],
      ['#fff2ee', 0.42, 0.85],
    ]) {
      const m = new THREE.Mesh(
        beaconGeo,
        new THREE.MeshBasicMaterial({
          map: beaconPic,
          color: c,
          transparent: true,
          opacity: o,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
          fog: false,
        }),
      );
      m.scale.set(r, 80, r);
      m.frustumCulled = false;
      p.bea.add(m);
    }
    world.add(p.bea);
  }
  const u = p.rev / 3;
  p.bea.visible = true;
  {
    const l = bed(p);
    p.bea.position.set(l.x - Math.sin(l.dir) * 0.9, p.y - 0.2, l.z - Math.cos(l.dir) * 0.9);
  }
  const k = 1 + (calm ? 0 : Math.sin(now * 5) * 0.14);
  p.bea.scale.set(k, 1, k);
  p.bea.children[0].material.color.set(u > 0.02 ? '#5dffd8' : '#ff4a5e');
  Fx.many(dt60 * 14, () => {
    const a = R() * 6.28;
    Fx.puff(p.bea.position.x + Math.cos(a), p.y + R() * 3, p.bea.position.z + Math.sin(a), {
      v: [0, 4 + R() * 3, 0],
      s: 0.4,
      e: 0.1,
      l: 1,
      c: u > 0.02 ? '#8dffe6' : '#ff9aa6',
      k: 1,
      add: 1,
    });
  });
}

const dt60 = 1 / 60;

export const reviving = (p) => p.kind === 'bot' || p.act === 'r';

export function show(p, dt) {
  if (p.down) sink(p, dt);
  beacon(p);
  if (HERO_BASE[p.id].chill && !p.down)
    Fx.many(dt * 7, () => {
      const a = R() * 6.28,
        l = 1 + R() * (CHILL_RANGE - 2);
      Fx.puff(p.x + Math.cos(a) * l, p.y + 1.5 + R(), p.z + Math.sin(a) * l, {
        v: [Fx.any(0.6), -0.8, Fx.any(0.6)],
        s: 0.17,
        e: 0.12,
        l: 1.3,
        c: '#e8fbff',
        k: 1,
        add: 1,
        a: 0.7,
      });
    });
  if (p.down && !p.fell) snd('down');
  p.fell = p.down;
  const pat = G.players.find((q) => q !== p && q.down && Math.hypot(p.x - q.x, p.z - q.z) < 2.6),
    cpr = !!pat && reviving(p) && up(p) && !p.mv && p.air < 0.1 && !G.over;
  p.cpr = clamp((p.cpr || 0) + (cpr ? dt * 5 : -dt * 7), 0, 1);
  const push = Math.max(0, Math.sin(now * 11.5));
  p.r.pump = push;
  p.r.root.position.set(
    p.x,
    p.y + (p.down ? 0.3 : G.won && !calm ? Math.abs(Math.sin(now * 5 + p.i)) * 0.4 : 0),
    p.z,
  );
  p.r.root.rotation.set(0, p.dir, 0, 'YXZ');
  if (p.down) {
    const l = bed(p);
    p.r.root.position.set(l.x, l.y + Math.max(0, p.y - (map.ground(p.x, p.z) ?? p.y)) + 0.3, l.z);
    p.r.root.rotation.set(-PI / 2 + l.tilt, l.dir, 0, 'YXZ');
  }
  p.r.root.visible = !(p.inv > 0 && !p.down && Math.floor(now * 18) % 3 === 0);
  p.r.calm = calm;
  p.r.busy = p.down || (!G.won && (!!near(p.x, p.z, 14) || G.over));
  /* no games while monsters are close */ if (G.won && !calm && !p.r.move && !p.down) perform(p.r, 'dance');
  pose(
    p.r,
    p.down ? 'idle' : p.cpr ? 'cpr' : p.climb ? 'climb' : p.air > 0.1 ? 'jump' : p.mv ? 'run' : 'idle',
    dt,
  );
  if (p.r.gust) {
    p.r.gust = 0;
    Fx.many(p.id === 'owl' ? 5 : 3, () =>
      Fx.puff(p.x + Fx.any(0.7), p.y + 0.7, p.z + Fx.any(0.7), {
        v: [Fx.any(0.8), -2.2 - R(), Fx.any(0.8)],
        s: 0.2,
        e: 0.5,
        l: 0.4,
        c: '#f2fbff',
        a: 0.4,
        d: 2,
      }),
    );
  }
  if (p.r.thump) {
    p.r.thump = 0;
    Fx.dust(p.x, p.y, p.z, 2.4, 10, '#c8b8a8', 0.8);
  }
  p.ring.visible = p !== me;
  p.ring.position.set(p.x, (map.ground(p.x, p.z) ?? p.y) + 0.07, p.z);
  if (p.cpr && pat) kneel(p, pat, push);
}

/* the helper kneels beside the chest of the partner, who lies on the back */
function kneel(p, q, push) {
  const l = bed(q),
    s = Math.sin(l.dir),
    c = Math.cos(l.dir),
    cx = l.x - s * 1.0,
    cz = l.z - c * 1.0,
    side = (p.x - cx) * c - (p.z - cz) * s < 0 ? -1 : 1,
    x = cx + c * side * 0.78,
    z = cz - s * side * 0.78,
    k = p.cpr;
  p.r.root.position.x += (x - p.x) * k;
  p.r.root.position.z += (z - p.z) * k;
  const g = map.ground(x, z);
  if (g !== null) p.r.root.position.y += (g - p.y) * k;
  const a = Math.atan2(cx - x, cz - z);
  p.r.root.rotation.y = p.dir + Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir)) * k;
  if (k === 1) {
    q.r.root.position.y -= push * 0.07;
    if (push > 0.97 && !(now - (p.pumpT || 0) < 0.3)) {
      p.pumpT = now;
      snd('pump', cx, cz);
      Fx.many(5, () =>
        Fx.puff(cx, q.y + 0.7, cz, {
          v: [Fx.any(1.2), 1.6 + R(), Fx.any(1.2)],
          s: 0.3,
          e: 0.06,
          l: 0.6,
          c: '#ff9ab0',
          k: 1,
          add: 1,
        }),
      );
    }
  }
}
