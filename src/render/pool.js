import * as THREE from 'three';
import { PI } from '../core/math.js';
import { Fx } from '../effects/Fx.js';
import { undress } from '../effects/duoSkin.js';
import { partGeo } from './foeMesh.js';
import { world } from './scene.js';

const mats = {};
export const mat = (c, o = 1, lit) =>
  (mats[c + o + (lit || '')] ||= lit
    ? new THREE.MeshLambertMaterial({ color: c })
    : new THREE.MeshBasicMaterial({
        color: c,
        toneMapped: false,
        transparent: o < 1,
        opacity: o,
        depthWrite: o === 1,
        side: THREE.DoubleSide,
      }));

export const geo = {
  s: new THREE.IcosahedronGeometry(1, 1),
  b: partGeo.b,
  ring: new THREE.RingGeometry(0.88, 1, 44).rotateX(-PI / 2),
  disc: new THREE.CircleGeometry(1, 36).rotateX(-PI / 2),
  col: new THREE.CylinderGeometry(3.4, 3.4, 1, 36, 1, true).translate(0, 0.5, 0),
  y: new THREE.CylinderGeometry(1, 1, 1, 10),
  spike: new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0),
  axe: (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.09, -0.12);
    s.lineTo(0.12, -0.12);
    s.quadraticCurveTo(0.34, -0.2, 0.5, -0.42);
    s.quadraticCurveTo(0.66, 0, 0.5, 0.42);
    s.quadraticCurveTo(0.34, 0.2, 0.12, 0.12);
    s.lineTo(-0.09, 0.12);
    return new THREE.ExtrudeGeometry(s, {
      depth: 0.07,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.03,
      bevelSegments: 1,
    }).rotateX(PI / 2);
  })(),
};

export const pool = {};
const waves = {},
  waveMat = (c) =>
    (waves[c] ||= new THREE.MeshBasicMaterial({
      color: c,
      map: Fx.waveMap,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));

export function mesh(g, c, o, lit) {
  const k = g + c + (o || 1) + (lit || ''),
    m = (pool[k] ||= []).pop() || new THREE.Mesh(geo[g], g === 'wave' ? waveMat(c) : mat(c, o, lit));
  m.k = k;
  m.rotation.set(0, 0, 0);
  m.scale.set(1, 1, 1);
  m.visible = true;
  m.castShadow = !!lit;
  world.add(m);
  return m;
}

export function free(m) {
  if (!m || !m.parent) return;
  if (m.fxk) {
    if (m.arc) {
      Fx.dropArc(m.arc);
      m.arc = null;
    }
    undress(m);
    if (m.bub) {
      undress(m.bub);
      Fx.drop(m.bub);
      m.bub = null;
    }
    Fx.drop(m);
    return;
  }
  world.remove(m);
  pool[m.k].push(m);
}
