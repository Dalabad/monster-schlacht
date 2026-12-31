import * as THREE from 'three';
import { WEAPONS } from '../config/weapons.js';
import { PI } from '../core/math.js';
import { hash } from '../core/noise.js';
import { picture } from '../render/colors.js';
import { pool } from '../render/pool.js';
import { world } from '../render/scene.js';

/* the breath of the frost horn on the ground: a white and blue fan with a jagged front, drawn once */
let fanGeo = null,
  fanMat = null;

const FAN = 'frostfan';

export function frostFan() {
  if (!fanGeo) {
    const W = WEAPONS.frost.wide,
      c = document.createElement('canvas'),
      x = c.getContext('2d');
    c.width = c.height = 512;
    x.translate(256, 256);
    x.rotate(PI / 2);
    const N = 18,
      tip = (i) => 250 - (i % 2 ? 34 : 0) - hash(i, 5) * 14,
      at = (i) => -W + (i / N) * 2 * W,
      edge = (k) => {
        for (let i = 0; i <= N; i++) x.lineTo(Math.cos(at(i)) * tip(i) * k, Math.sin(at(i)) * tip(i) * k);
      };
    const g = x.createRadialGradient(0, 0, 20, 0, 0, 250);
    g.addColorStop(0, 'rgba(120,215,255,0)');
    g.addColorStop(0.35, 'rgba(120,215,255,.45)');
    g.addColorStop(0.8, 'rgba(190,240,255,.75)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 0);
    edge(1);
    x.closePath();
    x.fill();
    x.lineCap = x.lineJoin = 'round';
    x.strokeStyle = '#fff';
    x.lineWidth = 9;
    x.beginPath();
    edge(0.97);
    x.stroke();
    for (let i = 0; i < 16; i++) {
      const a = -W * 0.92 + (i / 15) * W * 1.84,
        r0 = 60 + hash(i, 8) * 90,
        r1 = r0 + 40 + hash(i, 9) * 70;
      x.globalAlpha = 0.55 + hash(i, 7) * 0.4;
      x.lineWidth = 3 + hash(i, 6) * 5;
      x.beginPath();
      x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      x.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      x.stroke();
    }
    fanGeo = new THREE.CircleGeometry(1, 20, -PI / 2 - W, 2 * W).rotateX(-PI / 2);
    fanMat = new THREE.MeshBasicMaterial({
      map: picture(c),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }
  const m = (pool[FAN] ||= []).pop() || new THREE.Mesh(fanGeo, fanMat.clone());
  m.k = FAN;
  m.visible = true;
  world.add(m);
  return m;
}
