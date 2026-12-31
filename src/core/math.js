import * as THREE from 'three';

// Animal heroes, generated in code. Every hero has a PS1-style body (few triangles, pixel texture).
// The mix decides what turns realistic: 0 nothing, 1 gear and eyes, 2 gear, eyes and fur.
export const PI = Math.PI,
  V = (x, y, z) => new THREE.Vector3(x, y, z);

export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    V(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    V(1, 1, 1),
  );

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const R = Math.random;
