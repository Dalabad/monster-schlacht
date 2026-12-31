import * as THREE from 'three';
import { MAGNET, PLACE_LOOK } from '../config/places.js';
import { touch } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { hash } from '../core/noise.js';
import { foeGeo } from '../render/foeMesh.js';
import { ENV } from '../render/materials.js';
import { mesh } from '../render/pool.js';
import { world } from '../render/scene.js';
import { map } from './activeMap.js';
import { groundRing } from './placeView.js';

export let marks = [];

let chestMat;
export let goldMat;

/* a chest: body, lid on a hinge, and gold that shines for a moment when it opens */
function chestAt(o, rot, size, g) {
  chestMat ||= touch
    ? new THREE.MeshLambertMaterial({ vertexColors: true })
    : new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.5,
        metalness: 0.2,
        envMap: ENV,
        envMapIntensity: 0.5,
      });
  goldMat ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group(),
    part = (k, m) => {
      const q = new THREE.Mesh(g[k], m);
      q.castShadow = q.receiveShadow = m === chestMat;
      root.add(q);
      return q;
    };
  part('chest', chestMat);
  const lid = part('chestLid', chestMat),
    gold = part('chestGold', goldMat);
  lid.position.set(0, 0.74, -0.43);
  gold.visible = false;
  root.position.set(o.x, o.t.y, o.z);
  root.rotation.y = rot;
  root.scale.setScalar(size);
  world.add(root);
  const rest = new THREE.Mesh(g.chestRest, chestMat);
  rest.position.copy(root.position);
  rest.rotation.y = rot;
  rest.visible = false;
  rest.castShadow = rest.receiveShadow = true;
  world.add(rest);
  return { rest, root, lid, gold, size, k: 0 };
}

export function drawChest(b, open, far, dt, o) {
  b.k = open ? b.k + dt : 0;
  const gone = clamp((2.6 - b.k) / 0.45, 0, 1);
  /* an opened chest shows its gold, then only broken boards stay */ o.solid.off = open && !gone;
  o.plates?.forEach((p) => (p.visible = !!gone));
  b.rest.visible = open && !far && gone < 1;
  b.rest.scale.setScalar(b.size * Math.max(0.01, 1 - gone));
  b.root.visible = !far && gone > 0;
  b.root.scale.x = b.root.scale.z = b.size * Math.max(0.01, gone);
  const u = Math.min(1, b.k / 0.55),
    e = u ? 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2 : 0;
  b.lid.rotation.x = -1.95 * e;
  const s = open ? clamp((2.4 - b.k) / 0.8, 0, 1) : 0;
  b.gold.visible = s > 0;
  b.gold.scale.set(1, 0.5 + s * 0.5, 1);
  b.gold.position.y = (s - 1) * 0.5;
  b.root.scale.y =
    b.size * Math.max(0.01, gone) * (1 + (open && b.k < 0.5 ? Math.sin(b.k * 19) * 0.09 * (1 - b.k * 2) : 0));
}

export let placeGeo;
let royalGeo, glowMat;
export let placeMat;

export function buildPlaces() {
  if (!placeGeo) {
    placeGeo = {};
    for (const k in PLACE_LOOK) placeGeo[k] = foeGeo(PLACE_LOOK[k]);
    royalGeo = { ...placeGeo };
    const royal = {
      '#7c452c': '#5a2350',
      '#935637': '#6f2c60',
      '#84492f': '#632757',
      '#a5653f': '#7d3570',
      '#4e2c26': '#33182f',
    };
    for (const k of ['chest', 'chestLid', 'chestRest'])
      royalGeo[k] = foeGeo(PLACE_LOOK[k].map((p) => [p[0], royal[p[1]] || p[1], ...p.slice(2)]));
    glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  }
  const g = placeGeo,
    glow = glowMat,
    fm = placeMat;
  const put = (o, k, m, rot) => {
    const q = new THREE.Mesh(g[k], m);
    q.position.set(o.x, o.t.y, o.z);
    q.rotation.y = rot;
    q.castShadow = m === fm;
    q.receiveShadow = m === fm;
    world.add(q);
    return q;
  };
  for (const k in map.places)
    map.places[k].forEach((o, i) => {
      const rot = k === 'shop' ? Math.atan2(-o.x, -o.z) : hash(i, 91) * 6.28;
      if (k === 'chest') {
        o.box = chestAt(o, rot, 1.15, g);
        marks.push([k, o, i]);
        return;
      }
      const kn = k === 'nest' ? o.breed : '';
      o.m = put(o, k + kn, fm, rot);
      if (k !== 'shop') o.m2 = put(o, k + 'Glow' + kn, glow, rot);
      if (k === 'shrine' || k === 'magnet') {
        const c = k === 'shrine' ? '#7dffe0' : '#c58bff';
        if (k === 'magnet') {
          o.wheel = new THREE.Mesh(g.magnetWheel, fm);
          o.wheel.position.set(0.78, 1.12, -0.3);
          o.bag = new THREE.Mesh(g.magnetBag, fm);
          o.bag.position.set(-1.02, 0.25, 0.1);
          o.wheel.castShadow = o.bag.castShadow = true;
          o.m.add(o.wheel, o.bag);
        }
        o.ring = mesh('ring', c, 0.8);
        o.fill = mesh('disc', c, 0.3);
        o.col = mesh('col', c, 0.26);
        o.col.position.set(o.x, o.t.y + 0.1, o.z);
        o.col.visible = false;
        for (const [q, s] of [
          [o.ring, k === 'shrine' ? 3.4 : MAGNET.reach],
          [o.fill, 0.01],
        ]) {
          q.position.set(o.x, o.t.y + 0.09, o.z);
          q.scale.setScalar(s);
        }
        if (k === 'magnet') {
          o.ring.geometry = groundRing(o);
          o.ring.scale.setScalar(1);
        }
      }
      marks.push([k, o, i]);
    });
  map.peaks.forEach((p) => (p.box = chestAt({ x: p.t.x, z: p.t.z, t: p.t }, 0.5, 1.7, royalGeo)));
}

export function setMarks(value) {
  return (marks = value);
}

export function setPlaceMat(value) {
  return (placeMat = value);
}
