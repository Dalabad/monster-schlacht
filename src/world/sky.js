import * as THREE from 'three';
import { PI } from '../core/math.js';
import { hash } from '../core/noise.js';
import { picture } from '../render/colors.js';
import { SKY, dye } from './palette.js';

export function skyDome() {
  const cv = document.createElement('canvas'),
    w = (cv.width = 2048),
    h = (cv.height = 1024),
    x = cv.getContext('2d'),
    hz = h * 0.5;
  let g = x.createLinearGradient(0, h * 0.12, 0, hz);
  ['#2fae98', '#7fcbb2', '#f3b09c', '#ffd0b6'].forEach((c, i) =>
    g.addColorStop([0, 0.45, 0.8, 1][i], dye(c)),
  );
  x.fillStyle = g;
  x.fillRect(0, 0, w, hz);
  const wrap = (f) => {
      f(0);
      f(w);
      f(-w);
    },
    sx = w * 0.62,
    sy = h * 0.3;
  g = x.createRadialGradient(sx, sy, 20, sx, sy, 330);
  g.addColorStop(0, 'rgba(255,236,205,.75)');
  g.addColorStop(1, 'rgba(255,200,170,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, hz);
  x.fillStyle = dye('#fff6e2');
  x.beginPath();
  x.arc(sx, sy, 38, 0, 7);
  x.fill();
  x.fillStyle = dye('#ffd3cd');
  for (let c = 0; c < 6; c++)
    wrap((o) => {
      const cx = (c * w) / 6 + hash(c, 1) * 160 + o,
        cy = h * (0.43 + hash(c, 2) * 0.03);
      for (let i = 0; i < 9; i++) {
        x.beginPath();
        x.arc(cx + i * 26, cy - Math.sin((i / 8) * PI) * 38, 24 + hash(i, c) * 22, 0, 7);
        x.fill();
      }
    });
  x.strokeStyle = 'rgba(255,240,232,.8)';
  x.lineCap = 'round';
  for (let i = 0; i < 26; i++)
    wrap((o) => {
      const a = hash(i, 5) * w + o,
        b = h * (0.16 + hash(i, 6) * 0.24),
        l = 70 + hash(i, 7) * 190;
      x.lineWidth = 1.5 + hash(i, 8) * 4;
      x.beginPath();
      x.moveTo(a, b);
      x.quadraticCurveTo(a + l * 0.5, b - l * 0.06, a + l, b - l * 0.16);
      x.stroke();
    });
  [
    ['#a9d9d6', 105, 7],
    ['#7cc4c9', 70, 11],
    ['#64b4c2', 42, 17],
  ].forEach(([c, a, n], j) => {
    x.fillStyle = dye(c);
    for (let i = 0; i < n; i++)
      wrap((o) => {
        const cx = ((i + hash(i, j)) * w) / n + o,
          ph = a * (0.6 + hash(i, j + 3) * 0.6),
          b = (w / n) * 0.8;
        x.beginPath();
        x.moveTo(cx - b, hz + 6);
        x.lineTo(cx - b * 0.4, hz - ph * 0.55);
        x.lineTo(cx - 6, hz - ph);
        x.lineTo(cx + 10, hz - ph * 0.94);
        x.lineTo(cx + b * 0.5, hz - ph * 0.4);
        x.lineTo(cx + b, hz + 6);
        x.fill();
      });
  });
  g = x.createLinearGradient(0, hz, 0, h * 0.8);
  g.addColorStop(0, SKY.haze);
  g.addColorStop(0.35, SKY.abyss);
  g.addColorStop(1, SKY.low);
  x.fillStyle = g;
  x.fillRect(0, hz, w, h);
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(500, 40, 24),
    new THREE.MeshBasicMaterial({
      map: picture(cv),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  m.renderOrder = -1;
  m.frustumCulled = false;
  return m;
}
