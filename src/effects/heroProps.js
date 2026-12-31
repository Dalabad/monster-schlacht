import * as THREE from 'three';
import { picture } from '../render/colors.js';

/* small things that appear only during a move */
let zMat, puffGeo, puffMat, wingGeo, wingMat;

export function sleepZ() {
  if (!zMat) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.font = '900 60px "Londrina Solid",Impact,sans-serif';
    x.textAlign = 'center';
    x.lineWidth = 8;
    x.strokeStyle = '#0b2530';
    x.strokeText('Z', 32, 54);
    x.fillStyle = '#fff';
    x.fillText('Z', 32, 54);
    zMat = new THREE.SpriteMaterial({
      map: picture(c),
      depthWrite: false,
      toneMapped: false,
    });
  }
  return new THREE.Sprite(zMat);
}

export function puff() {
  puffGeo ||= new THREE.IcosahedronGeometry(1, 0);
  puffMat ||= new THREE.MeshLambertMaterial({ color: '#8d8a99', transparent: true, opacity: 0.85 });
  return new THREE.Mesh(puffGeo, puffMat);
}

let clodMat;

export function clod() {
  puffGeo ||= new THREE.IcosahedronGeometry(1, 0);
  clodMat ||= new THREE.MeshLambertMaterial({ color: '#7a4a35' });
  return new THREE.Mesh(puffGeo, clodMat);
}

export function butterfly() {
  if (!wingGeo) {
    wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, 0.03, 0.1, 0, 0.08, 0.085, 0, -0.01, 0, 0, 0, 0.085, 0, -0.01, 0.06, 0, -0.075],
        3,
      ),
    );
    wingMat = new THREE.MeshBasicMaterial({ color: '#ffd24a', side: THREE.DoubleSide, toneMapped: false });
  }
  const g = new THREE.Group();
  for (const k of [1, -1]) {
    const m = new THREE.Mesh(wingGeo, wingMat);
    m.scale.x = k;
    g.add(m);
  }
  return g;
}

export function props(r, name, n, make, put) {
  const l = ((r.props ||= {})[name] ||= Array.from({ length: n }, () => {
    const m = make();
    r.root.add(m);
    return m;
  }));
  l.forEach((m, i) => {
    m.visible = true;
    put(m, i);
  });
}
