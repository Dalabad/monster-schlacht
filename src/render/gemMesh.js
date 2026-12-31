import * as THREE from 'three';
import { DROPS } from '../config/drops.js';
import { ICONS } from '../config/icons.js';
import { PI } from '../core/math.js';
import { picture, tone } from './colors.js';
import { foeGeo } from './foeMesh.js';
import { col } from '../world/palette.js';

/* XP crystals: all the same size, the colour tells how much they hold. [from this much XP, colour, value a guest sees] */
export const GEMS = [
    [0, '#2f8bff', 1],
    [3, '#b84dff', 3],
    [8, '#ff8a1c', 8],
    [20, '#ff2f6e', 25],
  ],
  gemTier = (v) => {
    let i = GEMS.length - 1;
    while (i && v < GEMS[i][0]) i--;
    return i;
  };

export function gemMeshes() {
  const g = new THREE.OctahedronGeometry(1),
    c = [],
    P = g.attributes.position;
  for (let i = 0; i < P.count; i += 3) {
    const top = P.getY(i) + P.getY(i + 1) + P.getY(i + 2) > 0,
      k = tone((top ? 1.15 : 0.7) + ((i / 3) % 2 ? 0.45 : 0));
    for (let j = 0; j < 3; j++) c.push(k, k, k);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const inst = (geo, m) => {
    const q = new THREE.InstancedMesh(geo, m, 160);
    for (let i = 0; i < 160; i++) q.setColorAt(i, col('#ffffff'));
    return q;
  };
  gemMesh = inst(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }));
  gemEdge = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.BackSide, toneMapped: false }),
    160,
  );
  const pic = document.createElement('canvas');
  pic.width = pic.height = 64;
  const x = pic.getContext('2d'),
    r = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, '#fff');
  r.addColorStop(0.45, '#ffffff90');
  r.addColorStop(1, '#ffffff00');
  x.fillStyle = r;
  x.fillRect(0, 0, 64, 64);
  gemGlow = inst(
    new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({
      map: picture(pic),
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      toneMapped: false,
    }),
  );
}

export let gemEdge, gemGlow;

export const gemCol = GEMS.map((q) => new THREE.Color(q[1]));

export let gemMesh,
  dropMesh = [],
  glowMesh = [],
  beams = [];

export function dropGeos() {
  const flatShape = (pts, c) => {
    const sh = new THREE.Shape();
    pts(sh);
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: 0.2,
      bevelEnabled: true,
      bevelSize: 0.06,
      bevelThickness: 0.08,
      bevelSegments: 1,
      curveSegments: 5,
    });
    g.center();
    g.computeVertexNormals();
    const k = col(c),
      a = [];
    for (let i = 0; i < g.attributes.position.count; i++) a.push(k.r, k.g, k.b);
    g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
    return g;
  };
  return [
    flatShape((q) => {
      q.moveTo(0, -0.5);
      q.bezierCurveTo(-0.75, 0.02, -0.55, 0.55, -0.24, 0.5);
      q.quadraticCurveTo(-0.05, 0.46, 0, 0.24);
      q.quadraticCurveTo(0.05, 0.46, 0.24, 0.5);
      q.bezierCurveTo(0.55, 0.55, 0.75, 0.02, 0, -0.5);
    }, DROPS[0].c),
    foeGeo([
      ['s', '#2b2333', 0, 0, 0, 0.42, 0.42, 0.42],
      ['y', '#8a7a90', 0, 0.42, 0, 0.13, 0.12, 0.13],
      ['y', '#d9b98a', 0.06, 0.55, 0, 0.035, 0.22, 0.035, 0, 0, -0.4],
      ['s', '#ff8a3c', 0.13, 0.7, 0, 0.14, 0.16, 0.14],
      ['s', '#ffe08a', 0.13, 0.7, 0, 0.08, 0.19, 0.08],
    ]),
    foeGeo(ICONS.dmg).scale(0.62, 0.62, 0.62),
    flatShape((q) => {
      q.moveTo(0.16, 0.62);
      q.lineTo(-0.34, -0.06);
      q.lineTo(-0.05, -0.06);
      q.lineTo(-0.16, -0.62);
      q.lineTo(0.34, 0.12);
      q.lineTo(0.05, 0.12);
      q.closePath();
    }, DROPS[3].c),
  ];
}

export function setBeams(value) {
  return (beams = value);
}
