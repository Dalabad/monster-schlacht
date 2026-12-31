import * as THREE from 'three';
import { snd } from '../audio/playback.js';
import { ENEMIES, FIR, GRIM } from '../config/enemies.js';
import { BELL_TIME } from '../config/places.js';
import { clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { up } from '../entities/player.js';
import { mesh } from '../render/pool.js';
import { world } from '../render/scene.js';
import { fxc, vh } from '../render/viewport.js';
import { logged } from '../systems/gameLog.js';
import { say } from '../ui/message.js';
import { map } from './activeMap.js';
import { goldMat, placeGeo, placeMat } from './places.js';

/* ---------- the boss bell ----------
   Near the start of every valley. When all players stand in its circle for a few seconds, the boss comes at once instead of when the time is up. */
export let bell = null;

const BELL_R = 3.4;

function bellSpot() {
  const all = [...Object.values(map.places).flat(), ...map.peaks.map((p) => ({ x: p.t.x, z: p.t.z }))];
  for (const strict of [1, 0])
    for (let r = 10; r < 30; r += 2)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * 6.283 + 0.4,
          x = Math.sin(a) * r,
          z = Math.cos(a) * r,
          t = map.tileAt(x, z),
          y = map.ground(x, z);
        if (!t || y === null || t.river || map.blocked(x, z, 1.6)) continue;
        if (
          strict &&
          (t.path ||
            all.some((o) => Math.hypot(o.x - x, o.z - z) < 9) ||
            [0, 1, 2, 3, 4, 5].some(
              (k) =>
                Math.abs((map.ground(x + Math.sin(k * 1.05) * 2.6, z + Math.cos(k * 1.05) * 2.6) ?? 99) - y) >
                0.3,
            ))
        )
          continue;
        return { x, z, y };
      }
  return null;
}

export function buildBell() {
  const o = (bell = bellSpot());
  if (!o) return;
  o.root = new THREE.Group();
  o.root.position.set(o.x, o.y, o.z);
  o.root.rotation.y = Math.atan2(-o.x, -o.z);
  o.gold = new THREE.Mesh(placeGeo.bellGold, goldMat);
  o.gold.position.y = 3.05;
  const f = new THREE.Mesh(placeGeo.bell, placeMat);
  for (const m of [f, o.gold]) {
    m.castShadow = m.receiveShadow = true;
    o.root.add(m);
  }
  world.add(o.root);
  o.ring = mesh('ring', '#ff6a4a', 0.85);
  o.fill = mesh('disc', '#ff6a4a', 0.32);
  for (const [q, s] of [
    [o.ring, BELL_R],
    [o.fill, 0.01],
  ]) {
    q.position.set(o.x, o.y + 0.1, o.z);
    q.scale.setScalar(s);
  }
  o.swing = 0;
}

export const bellOpen = () => bell && G && !G.boss && !G.ask && G.t < G.bossAt - 1;
const atBell = (p) => up(p) && Math.hypot(p.x - bell.x, p.z - bell.z) < BELL_R,
  bellCrew = () => G.players.filter((p) => p.kind !== 'bot');

export function bellStep(dt) {
  if (G.bossSeen === undefined || G.bossAt > G.bossSeen) G.bossSeen = G.bossAt;
  else if (G.bossAt < G.bossSeen - 0.5) {
    G.bossSeen = G.bossAt;
    if (bell) bell.swing = 1;
    snd('royal');
    snd('horn');
    say('The bell calls. The boss is coming!');
  }
  if (!bell || G.mode === 'guest') return;
  const c = bellCrew(),
    all = bellOpen() && c.every(atBell);
  G.bell = clamp((G.bell || 0) + (all ? dt : -dt * 1.5), 0, BELL_TIME);
  if (G.bell >= BELL_TIME) {
    G.bell = 0;
    G.bossAt = G.t;
    G.rung = 1;
    logged('bell', Math.round(G.t));
  }
}

export function drawBell(dt) {
  if (!bell) return;
  const o = bell,
    on = bellOpen(),
    u = clamp((G.bell || 0) / BELL_TIME, 0, 1);
  o.swing = Math.max(on ? u * 0.5 : 0, o.swing - dt * 0.25);
  o.gold.rotation.x = Math.sin(now * 7) * 0.75 * o.swing;
  o.ring.visible = on;
  o.fill.visible = on && u > 0.01;
  o.fill.scale.setScalar(Math.max(0.01, BELL_R * u));
  o.root.visible = Math.hypot(o.x - me.x, o.z - me.z) < 170;
}

export function bellSign(at) {
  if (!bell || !bellOpen() || Math.hypot(bell.x - me.x, bell.z - me.z) > 20) return;
  const q = at(bell.x, bell.y + 4.5, bell.z);
  if (!q) return;
  const c = bellCrew(),
    n = c.filter(atBell).length,
    boss = ENEMIES[G.stage % 2 ? GRIM : FIR].name;
  const l =
    n && n === c.length
      ? [`${boss} comes in ${Math.ceil(BELL_TIME - (G.bell || 0))} s`, 'Leave the circle to stop']
      : n
        ? ['Everybody must stand here', `${n} of ${c.length}`]
        : [`Boss bell: ${boss}`, 'Ready early? Stand in the circle'];
  l.forEach((t, i) => {
    const y = q[1] + i * (vh < 480 ? 16 : 22);
    fxc.strokeText(t, q[0], y);
    fxc.fillStyle = i ? '#fff6d8' : '#ffb59c';
    fxc.fillText(t, q[0], y);
  });
}

export function setBell(value) {
  return (bell = value);
}
