import * as THREE from 'three';
import { map } from '../world/activeMap.js';
import { picture } from './colors.js';
import { allLamps, look } from './quality.js';
import { world } from './scene.js';

/* Lower graphics levels have no lamps, because every lamp is calculated for every point of the picture. A painted light on the ground stands in for each of them. */
const SIZE = 7;
let discs;

function paint() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, '#8a8a8a');
  g.addColorStop(0.7, '#2c2c2c');
  g.addColorStop(1, '#000000');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    pic = picture(c);
  return allLamps().map(() => {
    const m = new THREE.Mesh(
      flat,
      new THREE.MeshBasicMaterial({
        map: pic,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
    );
    m.scale.setScalar(SIZE);
    m.renderOrder = 1;
    m.visible = false;
    world.add(m);
    return m;
  });
}

export function drawGlow() {
  discs ||= paint();
  allLamps().forEach((lamp, i) => {
    const m = discs[i];
    m.visible = !look.lamps && lamp.intensity > 0.05;
    if (!m.visible) return;
    const { x, y, z } = lamp.position;
    m.position.set(x, (map.ground(x, z) ?? y) + 0.14, z);
    m.material.color.copy(lamp.color).multiplyScalar(Math.min(0.5, lamp.intensity * 0.05));
  });
}
