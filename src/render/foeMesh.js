import * as THREE from 'three';
import { GLOW } from '../config/enemies.js';
import { touch } from '../core/dom.js';
import { PI, V, clamp } from '../core/math.js';
import { tone } from './colors.js';
import { ENV } from './materials.js';
import { dotted } from './seeThrough.js';
import { col } from '../world/palette.js';

export const foeMesh = [],
  MAXF = 150;

export const partGeo = {
  b: new THREE.BoxGeometry(1, 1, 1),
  s: new THREE.IcosahedronGeometry(1, 1),
  c: new THREE.ConeGeometry(1, 1, 7),
  y: new THREE.CylinderGeometry(1, 1, 1, 8),
  h: new THREE.CylinderGeometry(1, 1, 1, 10, 1, false, 0, PI),
};

// the same parts with far fewer triangles, for monsters that are small on the screen
export const partFar = {
    b: new THREE.BoxGeometry(1, 1, 1),
    s: new THREE.IcosahedronGeometry(1.06, 0),
    c: new THREE.ConeGeometry(1, 1, 4, 1, true),
    y: new THREE.CylinderGeometry(1, 1, 1, 5),
    h: new THREE.CylinderGeometry(1, 1, 1, 5, 1, false, 0, PI),
  },
  foeFar = [];

for (const l of [partGeo, partFar]) for (const k in l) if (l[k].index) l[k] = l[k].toNonIndexed();

export function foeGeo(m, parts = partGeo) {
  const p = [],
    c = [];
  const gl = [],
    lb = [];
  for (const [s, k, x, y, z, a, b, d, rx = 0, ry = 0, rz = 0, sw = 0, pv = 0] of m) {
    const g = parts[s]
        .clone()
        .applyMatrix4(
          new THREE.Matrix4().compose(
            V(x, y, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
            V(a, b, d),
          ),
        ),
      q = col(k),
      P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      p.push(P.getX(i), P.getY(i), P.getZ(i));
      gl.push(GLOW.has(k) ? 1 : 0);
      lb.push(sw, pv);
      const t = GLOW.has(k) ? 1 : clamp(0.62 + ((P.getY(i) - y + b) / (2 * b || 1)) * 0.34, 0.6, 0.96),
        l = tone(t);
      c.push(q.r * l, q.g * l, q.b * l);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('glow', new THREE.Float32BufferAttribute(gl, 1));
  g.setAttribute('limb', new THREE.Float32BufferAttribute(lb, 2));
  g.computeVertexNormals();
  return g;
}

/* monsters: glowing eyes, a soft light edge, swinging limbs and a white flash when hit. inst.x: step phase, inst.y: flash, inst.z: see-through */
export function foeMaterial() {
  const m = touch
    ? new THREE.MeshLambertMaterial({ vertexColors: true })
    : new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.75,
        metalness: 0,
        envMap: ENV,
        envMapIntensity: 0.16,
      });
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute float glow;attribute vec2 limb;attribute vec3 inst;varying vec3 vFoe;varying float vSee;\n' +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvSee=inst.z;if(limb.x!=0.){float a=sin(inst.x)*limb.x*.75,c=cos(a),n=sin(a),h=transformed.y-limb.y;transformed.y=limb.y+h*c-transformed.z*n;transformed.z=h*n+transformed.z*c;}',
        )
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvec3 foeN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vFoe=vec3(glow,inst.y,pow(1.-abs(dot(foeN,normalize(-mvPosition.xyz))),3.));',
        );
    s.fragmentShader =
      'varying vec3 vFoe;\n' +
      dotted(s.fragmentShader).replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFoe.x*.4+vec3(.55,.8,.85)*vFoe.z*.14+vec3(1.,.92,.8)*vFoe.y*.75;',
      );
  };
  return m;
}
