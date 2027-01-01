import * as THREE from 'three';
import { DROPS } from '../config/drops.js';
import { ENEMIES } from '../config/enemies.js';
import { foeGeo } from './foeMesh.js';
import { dropMesh } from './gemMesh.js';
import { icon, studio } from './icons.js';
import { goldMat, placeGeo, placeMat } from '../world/places.js';

/* Pictures of the places and monsters for the guide, taken when they are first needed. The models are the ones of the valley. */
const SIZE = 256;

/* name: [model, parts that shine, rotation around x and y, further parts as [model, x, y, z, rotation around x, gold]] */
const VIEWS = {
  nest: ['nest0', 'nestGlow0', 0.45, 0.3],
  chest: ['chest', '', 0.35, -0.5, [['chestLid', 0, 0.74, -0.43, 0]]],
  royal: [
    'chest',
    '',
    0.35,
    0.5,
    [
      ['chestLid', 0, 0.74, -0.43, -1.5],
      ['chestGold', 0, 0, 0, 0, 1],
    ],
  ],
  shrine: ['shrine', 'shrineGlow', 0.2, 0.3],
  magnet: ['magnet', 'magnetGlow', 0.2, -0.5, [['magnetBag', -1.02, 0.25, 0.1, 0]]],
  shop: ['shop', '', 0.15, 0.35],
  bell: ['bell', '', 0.15, 0.5, [['bellGold', 0, 3.05, 0, 0, 1]]],
  nut: ['nut', '', 0.15, 0.3],
};

export function placePics() {
  if (icon['place-nest']) return;
  const { shot, done } = studio(SIZE),
    shine = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  for (const [name, [main, glow, rx, ry, more = []]] of Object.entries(VIEWS)) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(placeGeo[main], placeMat));
    if (glow) g.add(new THREE.Mesh(placeGeo[glow], shine));
    for (const [part, x, y, z, turn, gold] of more) {
      const m = new THREE.Mesh(placeGeo[part], gold ? goldMat : placeMat);
      m.position.set(x, y, z);
      m.rotation.x = turn;
      g.add(m);
    }
    shot('place-' + name, g, null, rx, ry, 0);
  }
  shine.dispose();
  done();
}

/* the drops are on the maps too, so their pictures are taken at the start: a picture during a run would stutter */
export const dropPic = [];

export function dropPics() {
  const { shot, done } = studio(SIZE);
  DROPS.forEach((d, i) => {
    dropPic[i] = shot('drop-' + d.id, dropMesh[i].geometry, placeMat, 0.1, 0.35, 0);
  });
  done();
}

export function monsterPics() {
  if (icon['guide-stump']) return;
  const { shot, done } = studio(SIZE);
  for (const e of ENEMIES) {
    if (e.core) continue;
    const g = foeGeo(e.m);
    shot('guide-' + e.id, g, placeMat, 0.12, 0.4, 0);
    g.dispose();
  }
  done();
}
