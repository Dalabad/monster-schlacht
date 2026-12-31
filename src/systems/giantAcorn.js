import * as THREE from 'three';
import { snd } from '../audio/playback.js';
import { heroOf } from '../config/heroLooks.js';
import { CARRY } from '../config/team.js';
import { calm } from '../core/dom.js';
import { R, clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { ring } from '../effects/bursts.js';
import { addFoe } from '../entities/foes.js';
import { up } from '../entities/player.js';
import { pv } from '../render/drawFoes.js';
import { foeGeo } from '../render/foeMesh.js';
import { cam, world } from '../render/scene.js';
import { fxc, vh, vw } from '../render/viewport.js';
import { logged } from './gameLog.js';
import { useAt } from './interact.js';
import { grant } from './leveling.js';
import { few, pickFoe, ringSpot } from './spawner.js';
import { picOf } from '../ui/chosenCards.js';
import { say, setMsgT } from '../ui/message.js';
import { map } from '../world/activeMap.js';
import { placeMat } from '../world/places.js';

export const carries = (p) => !!G?.nut && G.nut.by === p.i;

export function lift(p, on) {
  const q = G.nut;
  if (!q || !up(p)) return;
  if (!on) {
    if (q.by === p.i) q.by = -1;
  } else if (q.by < 0 && Math.hypot(q.x - p.x, q.z - p.z) < 4.2) q.by = p.i;
}

let nutMesh = null,
  nutBeam = null;

export function nutStep(dt) {
  const S = map.places.shrine,
    two = !!G.players[1];
  if (G.mode !== 'guest' && two) {
    if (G.boss) G.nut = null;
    else if (!G.nut && G.t > (G.nutNext ??= CARRY.first) && G.t < G.bossAt - 45) {
      const l = G.players.filter(up);
      for (let i = 0; i < 30 && l.length && !G.nut; i++) {
        const to = Math.floor(R() * S.length),
          a = R() * 6.28,
          d = CARRY.min + R() * (CARRY.max - CARRY.min),
          x = S[to].x + Math.cos(a) * d,
          z = S[to].z + Math.sin(a) * d,
          far = Math.min(...l.map((p) => Math.hypot(p.x - x, p.z - z)));
        if (map.ground(x, z) !== null && !map.blocked(x, z, 1) && far > 14 && far < 85)
          G.nut = { id: (G.nutId = (G.nutId || 0) + 1), x, z, by: -1, to, w: 2, tell: 1 };
      }
      if (!G.nut) G.nutNext = G.t + 3;
    }
    const q = G.nut,
      p = q && G.players[q.by];
    if (p) {
      if (p.down) q.by = -1;
      q.x = p.x;
      q.z = p.z;
      q.w -= dt;
      if (q.w <= 0) {
        q.w = CARRY.pack;
        const s = ringSpot(20, 27),
          min = G.t / 60;
        if (s)
          for (let i = 0; i < few(4 + min); i++) {
            const f = addFoe(pickFoe(min), s[0] + R() * 6 - 3, s[1] + R() * 6 - 3, { poor: i % 2 === 1 });
            if (f) f.roam = 1;
          }
      }
      const o = S[q.to];
      if (Math.hypot(o.x - p.x, o.z - p.z) < CARRY.reach) {
        G.nut = null;
        G.nutNext = G.t + CARRY.again;
        G.nutAt2 = [o.x, o.z];
        G.nutN++;
        for (const r of G.players) r.pts += 150;
        grant(3);
        logged('acorn');
      }
    }
  }
  if (G.nutN !== G.nutSeen) {
    G.nutSeen = G.nutN;
    const [x, z] = G.nutAt2 || [me.x, me.z],
      y = map.ground(x, z) ?? me.y;
    say('The giant acorn is home. Rare cards or better for everybody!');
    ring(x, z, 9, '#ffd24a', 0.8);
    Fx.flash(x, y + 2, z, '#ffd86a', 4, 0.5);
    Fx.many(70, () =>
      Fx.puff(x, y + 1, z, {
        v: [Fx.any(5), 5 + R() * 8, Fx.any(5)],
        s: 0.5,
        e: 0.1,
        l: 1 + R() * 0.6,
        c: '#ffd86a',
        k: 1,
        add: 1,
        g: 9,
      }),
    );
    snd('royal');
  }
  const q = G.nut;
  if (!nutMesh) {
    nutMesh = new THREE.Mesh(
      foeGeo([
        ['s', '#f0b429', 0, 0.62, 0, 0.6, 0.72, 0.6],
        ['c', '#ffd24a', 0, 0.05, 0, 0.22, 0.34, 0.22, Math.PI],
        ['s', '#8a5a2c', 0, 1.08, 0, 0.68, 0.3, 0.68],
        ['s', '#6e4522', 0, 1.24, 0, 0.48, 0.2, 0.48],
        ['y', '#5c3820', 0.04, 1.5, 0, 0.07, 0.3, 0.07, 0, 0, -0.2],
        ['s', '#fff0b8', -0.26, 0.82, 0.42, 0.12, 0.2, 0.08],
      ]),
      placeMat,
    );
    nutMesh.castShadow = true;
    world.add(nutMesh);
    nutBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.8, 40, 10, 1, true).translate(0, 20, 0),
      new THREE.MeshBasicMaterial({
        color: '#ffd24a',
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
    );
    world.add(nutBeam);
  }
  nutMesh.visible = nutBeam.visible = !!q;
  if (!q) return;
  if (q.tell) {
    q.tell = 0;
    say(
      'A giant acorn has fallen. Whoever carries it to the shrine cannot attack, so ' +
        (G.players.length > 2 ? 'the others protect them.' : 'the other one protects them.'),
    );
    setMsgT(6);
    snd('nut');
  }
  const p = G.players[q.by],
    o = S[q.to];
  if (p) {
    q.x = p.x;
    q.z = p.z;
  } else if (q.tx !== undefined) {
    q.x = q.tx;
    q.z = q.tz;
  }
  const gy = map.ground(q.x, q.z) ?? 0;
  nutMesh.position.set(
    q.x,
    p
      ? p.y + 2.15 + (p.mv ? Math.abs(Math.sin(now * 9)) * 0.12 : 0)
      : gy + 0.1 + (calm ? 0 : Math.abs(Math.sin(now * 2.5)) * 0.25),
    q.z,
  );
  nutMesh.rotation.y = p ? p.dir : now * 0.8;
  nutMesh.scale.setScalar(p ? 1 : 1.5);
  if (p) nutBeam.position.set(o.x, o.t.y, o.z);
  else nutBeam.position.set(q.x, gy, q.z);
  Fx.many(dt * 10, () =>
    Fx.puff(q.x + Fx.any(0.8), nutMesh.position.y + R() * 1.4, q.z + Fx.any(0.8), {
      v: [0, 0.5, 0],
      s: 0.1,
      e: 0.4,
      l: 0.6,
      c: '#fff3b8',
      c2: '#ffc93d',
      k: 1,
      add: 1,
    }),
  );
}

/* names over the acorn and its shrine; at the edge of the screen when they are out of view */
/* a round "no weapons" sign with the axe, for whoever carries the acorn. null while the picture still loads */
let banned = null;

export function banSign() {
  if (banned) return banned;
  const im = picOf('axe');
  if (!im.complete || !im.naturalWidth) return null;
  const c = document.createElement('canvas'),
    x = c.getContext('2d');
  c.width = c.height = 128;
  x.fillStyle = '#fff';
  x.beginPath();
  x.arc(64, 64, 62, 0, 7);
  x.fill();
  x.drawImage(im, 17, 17, 94, 94);
  const d = 50 * Math.SQRT1_2,
    bar = (w, s) => {
      x.lineWidth = w;
      x.strokeStyle = s;
      x.beginPath();
      x.moveTo(64 - d, 64 - d);
      x.lineTo(64 + d, 64 + d);
      x.stroke();
    };
  bar(19, '#fff');
  bar(13, '#e3262e');
  x.lineWidth = 14;
  x.beginPath();
  x.arc(64, 64, 55, 0, 7);
  x.stroke();
  c.url = c.toDataURL();
  return (banned = c);
}

export function nutSigns() {
  const q = G.nut;
  if (!q) return;
  const p = G.players[q.by],
    o = map.places.shrine[q.to],
    put = (x, y, z, t, warn) => {
      pv.set(x, y, z).project(cam);
      const s = pv.z >= 1 ? -1 : 1,
        w = fxc.measureText(t).width / 2 + 10;
      let X = pv.x * s,
        Y = -pv.y * s;
      const k = Math.max(1, Math.abs(X) / 0.97, Math.abs(Y) / 0.62);
      if (s < 0 && k === 1) Y = 0.62;
      X /= k;
      Y /= k;
      const a = clamp(((X + 1) / 2) * vw, w, vw - w),
        b = clamp(((Y + 1) / 2) * vh, 60, vh - 90);
      fxc.strokeText(t, a, b);
      fxc.fillStyle = '#ffd24a';
      fxc.fillText(t, a, b);
      if (warn) {
        const c = banSign(),
          H = vh < 480 ? 40 : 62;
        if (c) fxc.drawImage(c, a - H / 2, b - H - (vh < 480 ? 13 : 20), H, H);
      }
    },
    far = (x, z) => Math.round(Math.hypot(x - me.x, z - me.z));
  if (!p)
    put(
      q.x,
      nutMesh.position.y + 2.9,
      q.z,
      `Giant acorn, ${far(q.x, q.z)} m`,
      far(q.x, q.z) < 25 && !(useAt?.k === 'nut'),
    );
  else
    put(
      o.x,
      o.t.y + 4.6,
      o.z,
      `${p === me ? 'Carry it here' : 'Protect ' + heroOf(p.id).name + ' to here'}, ${far(o.x, o.z)} m`,
    );
  if (p) {
    const c = banSign(),
      H = vh < 480 ? 30 : 42;
    pv.set(p.x, p.y + 3.1, p.z).project(cam);
    if (c && pv.z < 1) fxc.drawImage(c, ((pv.x + 1) / 2) * vw - H / 2, ((1 - pv.y) / 2) * vh - H, H, H);
  }
}
