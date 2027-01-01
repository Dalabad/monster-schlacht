import * as THREE from 'three';
import { FIGHTS, THINGS } from '../config/bossFights.js';
import { clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { foeGeo } from '../render/foeMesh.js';
import { free, mesh } from '../render/pool.js';
import { world } from '../render/scene.js';
import { fxc } from '../render/viewport.js';
import { map } from './activeMap.js';
import { goldMat, placeMat } from './places.js';

/* ---------- the things that break the armour of a boss ----------
   Roots, light caps, beehives and lightning rods, see config/bossFights.js. They belong to the boss (boss.things); here they only get their picture. */
const geos = {},
  shown = new Map(); // id: picture

const kindOf = () => (G?.boss && !G.boss.dead && FIGHTS[G.boss.d.id].thing) || '';

function make(o, kind) {
  const k = THINGS[kind],
    g = (geos[kind] ||= [foeGeo(k.m), foeGeo(k.glow)]),
    y = map.ground(o.x, o.z) ?? 0,
    root = new THREE.Group();
  root.add(new THREE.Mesh(g[0], placeMat), new THREE.Mesh(g[1], goldMat));
  root.children[0].castShadow = true;
  root.position.set(o.x, y, o.z);
  root.rotation.y = o.id * 1.7;
  world.add(root);
  const flat = [mesh('ring', k.c, 0.85), mesh('disc', k.c, 0.32), mesh('col', k.c, 0.16)];
  flat.forEach((m) => m.position.set(o.x, y + 0.1, o.z));
  flat[0].scale.setScalar(k.r);
  flat[2].scale.set(k.r / 3.4, 5, k.r / 3.4);
  return { root, flat, born: now, x: o.x };
}

export function drawThings() {
  const kind = kindOf(),
    list = (kind && G.boss.things) || [];
  for (const [id, v] of shown)
    if (!list.some((o) => o.id === id)) {
      world.remove(v.root);
      v.flat.forEach(free);
      shown.delete(id);
    }
  for (const o of list) {
    if (!shown.has(o.id)) shown.set(o.id, make(o, kind));
    const v = shown.get(o.id),
      k = THINGS[kind],
      grow = clamp((now - v.born) * 2.5, 0.01, 1);
    /* a root shakes and comes up while somebody tears at it */
    v.root.scale.setScalar(1.25 * grow * (k.time ? 1 + 0.35 * o.on : 1));
    v.root.rotation.z = k.time && o.on ? Math.sin(now * 38) * 0.07 : 0;
    v.root.children[1].scale.setScalar(1 + Math.sin(now * 5 + o.id) * 0.05);
    v.flat[1].scale.setScalar(Math.max(0.01, k.r * o.on));
    v.flat[2].visible = o.on < 1;
  }
}

/* name and use of each thing, like the signs at shrines and chests */
export function thingSigns(at) {
  const kind = kindOf();
  if (!kind) return;
  for (const o of G.boss.things || []) {
    if (Math.hypot(o.x - me.x, o.z - me.z) > 26) continue;
    const q = at(o.x, (map.ground(o.x, o.z) ?? 0) + (kind === 'rod' ? 5.2 : 3.4), o.z);
    if (!q) continue;
    const k = THINGS[kind],
      t = k.time && o.on > 0.02 ? `Root ${Math.floor(o.on * 100)}%` : o.on === 1 ? 'Charged' : k.sign;
    fxc.strokeText(t, ...q);
    fxc.fillStyle = o.on === 1 ? '#a9b4c0' : k.c;
    fxc.fillText(t, ...q);
  }
}
