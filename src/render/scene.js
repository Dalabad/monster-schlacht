import * as THREE from 'three';
import { picture } from './colors.js';
import { setENV } from './materials.js';

export let lamps = [],
  ren,
  world;

export let sun;

/* ---------- scene ---------- */
export const cam = new THREE.PerspectiveCamera(58, 1, 0.1, 1100);

export function envLight() {
  const sc = new THREE.Scene(),
    c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const x = c.getContext('2d'),
    g = x.createLinearGradient(0, 0, 0, 256);
  [
    [0, '#cfdcdf'],
    [0.38, '#f4e4d6'],
    [0.49, '#fff1e2'],
    [0.52, '#5b6a70'],
    [1, '#26242e'],
  ].forEach((a) => g.addColorStop(...a));
  x.fillStyle = g;
  x.fillRect(0, 0, 16, 256);
  sc.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(500, 24, 24),
      new THREE.MeshBasicMaterial({ map: picture(c), side: THREE.BackSide }),
    ),
  );
  const s = new THREE.Mesh(
    new THREE.SphereGeometry(9, 12, 8),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  );
  s.position.set(45, 80, 55);
  sc.add(s);
  const p = new THREE.PMREMGenerator(ren);
  setENV(p.fromScene(sc, 0.01, 1, 900).texture);
  p.dispose();
}

export function setRen(value) {
  return (ren = value);
}

export function setWorld(value) {
  return (world = value);
}

export function setSun(value) {
  return (sun = value);
}
