import * as THREE from 'three';
import { M, PI, V } from '../core/math.js';
import { Fx } from '../effects/Fx.js';
import { Shape } from './Shape.js';
import { raw } from './colors.js';
import { ENV } from './materials.js';

// Pictures of the upgrades, modelled with the same materials as the weapons: polished metal, leather, wood and glossy paint.
export function upgradeModels() {
  const wm = Fx.prop('bomb'),
    tex = wm.material;
  Fx.drop(wm);
  const mats = {},
    paint = (c, o = {}) =>
      (mats[c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.32,
        metalness: 0.08,
        envMap: ENV,
        envMapIntensity: o.metalness === 1 ? 1 : 0.45,
        ...o,
        ...(o.emissive && { emissive: raw(o.emissive) }),
      }));
  const GOLD = paint('#ffc23a', { metalness: 1, roughness: 0.24 }),
    STEEL = paint('#d3dde6', { metalness: 1, roughness: 0.26 }),
    WHITE = paint('#fff6e6'),
    DARK = paint('#2a2030');
  const Z = PI / 2;
  const kit = () => {
    const g = new THREE.Group(),
      put = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
        const o = new THREE.Mesh(geo, m);
        o.position.set(x, y, z);
        o.rotation.set(rx, ry, rz);
        g.add(o);
        return o;
      };
    return {
      g,
      put,
      real: (f) => {
        const s = new Shape(2);
        f(s);
        return put(s.done(), tex);
      } /* wood, leather and metal with their texture */,
      ball: (m, x, y, z, a, b = a, c = a, rz = 0, ry = 0) => {
        const o = put(new THREE.SphereGeometry(1, 28, 20), m, x, y, z, 0, ry, rz);
        o.scale.set(a, b, c);
        return o;
      },
      disc: (m, r, h, z = 0, x = 0, y = 0) => put(new THREE.CylinderGeometry(r, r, h, 48), m, x, y, z, Z),
      ring: (m, r, t, z = 0, x = 0, y = 0, arc = 2 * PI) =>
        put(new THREE.TorusGeometry(r, t, 16, 56, arc), m, x, y, z),
      rod: (m, r, h, x, y, z, rx = 0, ry = 0, rz = 0, r2 = r) =>
        put(new THREE.CylinderGeometry(r2, r, h, 24), m, x, y, z, rx, ry, rz),
      /* a flat outline with thick, rounded edges */
      cut: (m, draw, d = 0.2, bevel = 0.08, x = 0, y = 0, z = 0, rz = 0) => {
        const s = new THREE.Shape();
        draw(s);
        const q = new THREE.ExtrudeGeometry(s, {
          depth: d,
          bevelEnabled: true,
          bevelSize: bevel,
          bevelThickness: bevel,
          bevelSegments: 5,
          curveSegments: 20,
        });
        q.translate(0, 0, -d / 2);
        return put(q, m, x, y, z, 0, 0, rz);
      },
    };
  };
  const heart = (s, k = 1) => {
    s.moveTo(0, -0.8 * k);
    s.bezierCurveTo(-0.35 * k, -0.45 * k, -0.92 * k, -0.1 * k, -0.86 * k, 0.34 * k);
    s.bezierCurveTo(-0.8 * k, 0.8 * k, -0.2 * k, 0.84 * k, 0, 0.42 * k);
    s.bezierCurveTo(0.2 * k, 0.84 * k, 0.8 * k, 0.8 * k, 0.86 * k, 0.34 * k);
    s.bezierCurveTo(0.92 * k, -0.1 * k, 0.35 * k, -0.45 * k, 0, -0.8 * k);
  };
  const plus = (s, a, b) => {
    const p = [
      [-b, a],
      [b, a],
      [b, b],
      [a, b],
      [a, -b],
      [b, -b],
      [b, -a],
      [-b, -a],
      [-b, -b],
      [-a, -b],
      [-a, b],
      [-b, b],
    ];
    p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
  };
  const shield = (s, k) => {
    s.moveTo(0, 0.95 * k);
    s.bezierCurveTo(0.3 * k, 0.82 * k, 0.55 * k, 0.76 * k, 0.8 * k, 0.76 * k);
    s.bezierCurveTo(0.86 * k, 0, 0.6 * k, -0.6 * k, 0, -1 * k);
    s.bezierCurveTo(-0.6 * k, -0.6 * k, -0.86 * k, 0, -0.8 * k, 0.76 * k);
    s.bezierCurveTo(-0.55 * k, 0.76 * k, -0.3 * k, 0.82 * k, 0, 0.95 * k);
  };
  const make = {
    /* a trophy, for wins */
    cup(k) {
      const pts = [
        [0, -0.3],
        [0.14, -0.28],
        [0.42, -0.08],
        [0.6, 0.28],
        [0.66, 0.9],
        [0.58, 0.9],
        [0.5, 0.3],
        [0, 0.1],
      ].map((p) => new THREE.Vector2(...p));
      k.put(
        new THREE.LatheGeometry(pts, 48),
        paint('#ffc23a', { metalness: 0.45, roughness: 0.3, side: THREE.DoubleSide }),
      );
      k.ring(GOLD, 0.63, 0.06, 0, 0, 0.9).rotation.x = Z;
      for (const x of [-1, 1]) k.ring(GOLD, 0.3, 0.07, 0, x * 0.68, 0.45);
      k.rod(GOLD, 0.2, 0.42, 0, -0.45, 0, 0, 0, 0, 0.1);
      k.ball(GOLD, 0, -0.32, 0, 0.17, 0.1);
      k.rod(paint('#7a3b22'), 0.5, 0.3, 0, -0.8, 0, 0, 0, 0, 0.42);
      k.cut(
        WHITE,
        (s) => {
          for (let i = 0; i < 10; i++) {
            const r = i % 2 ? 0.11 : 0.25,
              q = (i * PI) / 5;
            s[i ? 'lineTo' : 'moveTo'](Math.sin(q) * r, Math.cos(q) * r);
          }
          s.closePath();
        },
        0.06,
        0.02,
        0,
        0.42,
        0.64,
      );
    },
    /* an hourglass, for the time played */
    glass(k) {
      const half = (m, r, top) =>
        k.put(
          new THREE.LatheGeometry(
            [
              [0, 0],
              [0.07, 0.02],
              [r * 0.7, 0.25],
              [r, 0.5],
              [r, top],
              [0, top],
            ].map((p) => new THREE.Vector2(...p)),
            40,
          ),
          m,
        );
      const clear = paint('#bfeaf5', {
          roughness: 0.08,
          transparent: true,
          opacity: 0.38,
          side: THREE.DoubleSide,
        }),
        sand = paint('#ffb52e', { emissive: '#8a4a00', emissiveIntensity: 0.4, side: THREE.DoubleSide });
      half(sand, 0.42, 0.52);
      const low = k.put(new THREE.ConeGeometry(0.44, 0.5, 40), sand, 0, -0.55, 0);
      low.scale.y = 1.05;
      half(clear, 0.52, 0.8);
      half(clear, 0.52, 0.8).rotation.x = PI;
      for (const y of [-0.9, 0.9]) {
        k.rod(paint('#8a4a28'), 0.72, 0.18, 0, y, 0);
        k.ring(GOLD, 0.72, 0.05, 0, 0, y).rotation.x = Z;
      }
      for (const [x, z] of [
        [-0.6, 0.1],
        [0.6, 0.1],
        [0, -0.6],
      ])
        k.rod(GOLD, 0.06, 1.7, x, 0, z);
    },
    /* a skull, for kills */
    skull(k) {
      const bone = paint('#f3ead8', { roughness: 0.4 });
      k.ball(bone, 0, 0.25, 0, 0.82, 0.7, 0.72);
      k.ball(bone, 0, -0.1, 0.2, 0.66, 0.42, 0.52);
      k.put(new THREE.BoxGeometry(0.76, 0.42, 0.5), bone, 0, -0.52, 0.2);
      for (const x of [-1, 1]) {
        k.ball(DARK, x * 0.31, 0.12, 0.6, 0.23, 0.25, 0.16, x * -0.25);
        k.ball(paint('#ff5a3c', { emissive: '#ff3010', emissiveIntensity: 0.8 }), x * 0.29, 0.1, 0.75, 0.075);
      }
      k.put(new THREE.ConeGeometry(0.1, 0.2, 3), DARK, 0, -0.18, 0.72);
      for (const x of [-0.19, 0, 0.19]) k.put(new THREE.BoxGeometry(0.045, 0.3, 0.05), DARK, x, -0.6, 0.45);
    },
    /* a boxing glove */
    dmg(k) {
      const red = paint('#e8382f', { roughness: 0.22 });
      k.ball(red, 0.05, 0.3, 0, 0.68, 0.6, 0.56);
      k.ball(red, 0.02, -0.08, 0, 0.54, 0.5, 0.48);
      k.ball(red, -0.5, 0.02, 0.3, 0.22, 0.4, 0.24, -0.35);
      k.ball(red, 0.1, 0.42, 0.22, 0.56, 0.42, 0.42);
      k.put(new THREE.CylinderGeometry(0.47, 0.52, 0.46, 40), WHITE, 0, -0.66, 0);
      for (const y of [-0.47, -0.88]) {
        const r = k.ring(GOLD, y > -0.6 ? 0.475 : 0.52, 0.05);
        r.position.y = y;
        r.rotation.x = Z;
      }
      for (let i = 0; i < 3; i++)
        k.rod(red, 0.028, 0.34, 0, -0.57 - i * 0.1, 0.5, 0, 0, Z + (i % 2 ? 0.3 : -0.3));
    },
    /* a stopwatch */
    rate(k) {
      k.disc(GOLD, 0.86, 0.3);
      k.ring(GOLD, 0.84, 0.11, 0.1);
      k.disc(WHITE, 0.74, 0.06, 0.15);
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6,
          b = i % 3 ? 0.07 : 0.15;
        k.put(
          new THREE.BoxGeometry(0.05, b, 0.04),
          DARK,
          Math.sin(a) * (0.68 - b / 2),
          Math.cos(a) * (0.68 - b / 2),
          0.19,
          0,
          0,
          -a,
        );
      }
      k.put(new THREE.BoxGeometry(0.07, 0.52, 0.05), DARK, 0, 0.2, 0.22);
      k.put(new THREE.BoxGeometry(0.06, 0.44, 0.05), paint('#ff3d2e'), 0.16, -0.09, 0.25, 0, 0, -2.1);
      k.ball(GOLD, 0, 0, 0.25, 0.085);
      k.rod(STEEL, 0.1, 0.22, 0, 1.0, 0);
      k.rod(GOLD, 0.17, 0.16, 0, 1.15, 0);
      k.rod(STEEL, 0.08, 0.2, 0.68, 0.72, 0, 0, 0, -0.76);
      k.rod(paint('#ff3d2e'), 0.12, 0.1, 0.76, 0.8, 0, 0, 0, -0.76);
    },
    /* a blast that grows outwards */
    area(k) {
      k.ball(
        paint('#58c8ff', { roughness: 0.08, emissive: '#1560c8', emissiveIntensity: 0.5 }),
        0,
        0,
        0,
        0.34,
      );
      k.ring(STEEL, 0.5, 0.05);
      k.ring(paint('#3c8cff', { roughness: 0.2 }), 0.74, 0.085);
      for (let i = 0; i < 4; i++) {
        const a = i * Z + Z / 2;
        k.put(
          new THREE.ConeGeometry(0.2, 0.36, 24),
          GOLD,
          Math.sin(a) * 1.02,
          Math.cos(a) * 1.02,
          0,
          0,
          0,
          -a,
        );
        k.rod(GOLD, 0.06, 0.34, Math.sin(a) * 0.74, Math.cos(a) * 0.74, 0, 0, 0, -a);
      }
    },
    /* three arrows at once */
    multi(k) {
      for (const i of [-1, 0, 1]) {
        const m = Fx.prop('arrow'),
          o = new THREE.Mesh(m.geometry, m.material),
          h = new THREE.Group();
        Fx.drop(m);
        o.rotation.x = -Z;
        o.scale.setScalar(1.35);
        o.position.y = 0.75;
        h.add(o);
        h.position.set(i * 0.06, -0.75, i * 0.1);
        h.rotation.z = -i * 0.5;
        k.g.add(h);
        o.userData.keep = 1;
      }
      k.cut(
        paint('#5fe06a', { emissive: '#1c7a2a', emissiveIntensity: 0.4 }),
        (s) => plus(s, 0.24, 0.07),
        0.1,
        0.04,
        0.78,
        -0.52,
        0.35,
      );
    },
    /* a target with an arrow in the middle */
    crit(k) {
      const red = paint('#e2303a');
      k.real((s) =>
        s.loft(
          [
            [-0.12, 0.95, 0.95],
            [0.08, 0.98, 0.98],
          ],
          'wood',
          M(0, 0, 0, Z),
        ),
      );
      [
        [red, 0.87],
        [WHITE, 0.66],
        [red, 0.45],
        [GOLD, 0.22],
      ].forEach(([m, r], i) => k.disc(m, r, 0.06, 0.1 + i * 0.03));
      k.ring(GOLD, 0.92, 0.05, 0.08);
      const m = Fx.prop('arrow'),
        o = new THREE.Mesh(m.geometry, m.material);
      Fx.drop(m);
      o.userData.keep = 1;
      o.scale.setScalar(1.25);
      o.rotation.set(0.45, PI + 0.75, 0, 'YXZ');
      o.position.set(0.36, 0.28, 0.62);
      k.g.add(o);
    },
    hp(k) {
      k.cut(
        paint('#ff2f55', { roughness: 0.16, emissive: '#7a0020', emissiveIntensity: 0.35 }),
        (s) => heart(s),
        0.16,
        0.2,
      );
      k.ball(paint('#ffd3dc', { roughness: 0.1 }), -0.5, 0.5, 0.27, 0.17, 0.1, 0.04, 0.7);
    },
    armor(k) {
      k.cut(STEEL, (s) => shield(s, 1), 0.12, 0.09);
      k.cut(
        paint('#2f7fe0', { roughness: 0.22, metalness: 0.35 }),
        (s) => shield(s, 0.8),
        0.1,
        0.04,
        0,
        0,
        0.13,
      );
      k.cut(
        GOLD,
        (s) => {
          s.moveTo(-0.09, 0.58);
          s.lineTo(0.09, 0.58);
          s.lineTo(0.09, 0.22);
          s.lineTo(0.46, 0.22);
          s.lineTo(0.46, 0.04);
          s.lineTo(0.09, 0.04);
          s.lineTo(0.09, -0.56);
          s.lineTo(-0.09, -0.56);
          s.lineTo(-0.09, 0.04);
          s.lineTo(-0.46, 0.04);
          s.lineTo(-0.46, 0.22);
          s.lineTo(-0.09, 0.22);
        },
        0.06,
        0.03,
        0,
        0,
        0.24,
      );
      for (const [x, y] of [
        [-0.74, 0.7],
        [0.74, 0.7],
        [0, -0.95],
        [-0.66, -0.2],
        [0.66, -0.2],
      ])
        k.ball(GOLD, x, y, 0.15, 0.07);
    },
    /* a healing potion */
    regen(k) {
      const pts = [
        [0, -0.86],
        [0.42, -0.86],
        [0.62, -0.74],
        [0.72, -0.45],
        [0.68, -0.12],
        [0.48, 0.18],
        [0.26, 0.36],
        [0.22, 0.62],
        [0.3, 0.68],
        [0.3, 0.76],
        [0, 0.76],
      ].map((p) => new THREE.Vector2(...p));
      k.put(
        new THREE.LatheGeometry(
          new THREE.SplineCurve(pts).getPoints(60).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)),
          48,
        ),
        paint('#14b850', {
          roughness: 0.1,
          emissive: '#04602a',
          emissiveIntensity: 0.4,
          side: THREE.DoubleSide,
        }),
      );
      const r = k.ring(GOLD, 0.27, 0.06);
      r.rotation.x = Z;
      r.position.y = 0.42;
      k.real((s) =>
        s.loft(
          [
            [0.7, 0.2, 0.2],
            [1.02, 0.25, 0.25],
          ],
          'wood',
        ),
      );
      k.cut(WHITE, (s) => plus(s, 0.3, 0.1), 0.08, 0.04, 0, -0.36, 0.7);
      for (const [x, y, s] of [
        [-0.42, 0.02, 0.08],
        [-0.5, -0.16, 0.05],
      ])
        k.ball(paint('#d8ffe6', { roughness: 0.1 }), x, y, 0.42, s);
    },
    /* a drop of blood with a small heart */
    leech(k) {
      const pts = [
        [0, -0.9],
        [0.4, -0.82],
        [0.66, -0.55],
        [0.72, -0.2],
        [0.56, 0.18],
        [0.3, 0.55],
        [0.1, 0.92],
        [0, 1.12],
      ].map((p) => new THREE.Vector2(...p));
      k.put(
        new THREE.LatheGeometry(
          new THREE.SplineCurve(pts).getPoints(60).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)),
          48,
        ),
        paint('#d3122e', {
          roughness: 0.1,
          emissive: '#5c0012',
          emissiveIntensity: 0.5,
          side: THREE.DoubleSide,
        }),
      );
      k.cut(WHITE, (s) => heart(s, 0.36), 0.08, 0.05, 0, -0.26, 0.72);
      k.ball(paint('#ffc2cb', { roughness: 0.1 }), -0.3, 0.22, 0.42, 0.07, 0.16, 0.04, -0.4);
      const r = k.ring(GOLD, 0.98, 0.07, 0, 0, -0.1, 4.4);
      r.rotation.z = 2.5;
      k.put(new THREE.ConeGeometry(0.2, 0.36, 24), GOLD, 0.8, 0.48, 0, 0, 0, 0.7);
    },
    /* a boot with a wing */
    speed(k) {
      k.real((s) => {
        s.loft(
          [
            [-0.2, 0.3, 0.34],
            [0.1, 0.3, 0.32],
            [0.55, 0.34, 0.36],
            [0.8, 0.36, 0.38],
          ],
          'leather',
          M(0, 0, 0, 0, Z),
        );
        s.loft(
          [
            [-0.36, 0.26, 0.25],
            [0, 0.31, 0.3],
            [0.45, 0.32, 0.3],
            [0.8, 0.3, 0.24],
            [0.98, 0.1, 0.08],
          ],
          'leather',
          M(-0.02, -0.36, 0, 0, 0, -Z),
        );
        s.box(0.28, -0.68, 0, 1.4, 0.12, 0.62, 'black');
        s.box(-0.24, -0.78, 0, 0.36, 0.14, 0.58, 'black');
      });
      const r = k.ring(GOLD, 0.37, 0.07);
      r.rotation.x = Z;
      r.position.y = 0.8;
      const b = k.ring(GOLD, 0.32, 0.045);
      b.rotation.x = Z;
      b.position.y = -0.02;
      for (let i = 0; i < 4; i++)
        k.ball(WHITE, -0.52 - i * 0.03, 0.52 - i * 0.2, 0.34, 0.56 - i * 0.09, 0.1, 0.06, -0.5 + i * 0.13);
      k.ball(GOLD, -0.08, 0.3, 0.37, 0.11);
    },
    magnet(k) {
      const red = paint('#ec2f3c', { roughness: 0.2 });
      k.put(new THREE.TorusGeometry(0.55, 0.24, 24, 48, PI), red, 0, -0.2, 0, 0, 0, PI);
      for (const x of [-0.55, 0.55]) {
        k.rod(red, 0.24, 0.62, x, 0.1, 0);
        k.rod(STEEL, 0.245, 0.36, x, 0.58, 0);
        k.ring(GOLD, 0.245, 0.035).rotation.x = Z;
        k.g.children[k.g.children.length - 1].position.set(x, 0.4, 0);
      }
      const bolt = (s) => {
        s.moveTo(0.08, 0.3);
        s.lineTo(-0.14, -0.04);
        s.lineTo(0, -0.04);
        s.lineTo(-0.08, -0.3);
        s.lineTo(0.14, 0.06);
        s.lineTo(0, 0.06);
        s.closePath();
      };
      k.cut(paint('#ffe45a', { emissive: '#b07a00', emissiveIntensity: 0.5 }), bolt, 0.06, 0.03, 0, 0.72, 0);
    },
    /* a clover with four leaves */
    luck(k) {
      const a = paint('#35c257', { roughness: 0.24 }),
        b = paint('#a6f0a8');
      for (let i = 0; i < 4; i++) {
        const r = i * Z + Z / 2,
          h = new THREE.Group(),
          n = k.g.children.length;
        k.cut(a, (s) => heart(s, 0.52), 0.06, 0.07, 0, 0.5, 0);
        k.rod(b, 0.02, 0.5, 0, 0.38, 0.11);
        for (const o of k.g.children.slice(n)) h.add(o);
        h.rotation.z = -r;
        h.position.y = 0.2;
        k.g.add(h);
      }
      k.put(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([V(0, 0.2, -0.05), V(0.05, -0.4, -0.05), V(0.3, -1, 0)]),
          24,
          0.065,
          12,
        ),
        paint('#1f8a40'),
      );
      k.ball(GOLD, 0, 0.2, 0.12, 0.13, 0.13, 0.09);
    },
    xp(k) {
      const gem = (c, e, x, y, z, s, rz) => {
        const m = paint(c, {
            roughness: 0.08,
            metalness: 0.25,
            flatShading: true,
            emissive: e,
            emissiveIntensity: 0.45,
          }),
          h = new THREE.Group();
        h.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.7, 6), m));
        for (const [y0, r, l, f] of [
          [0.62, 0.42, 0.54, 0],
          [-0.55, 0.5, 0.4, PI],
        ]) {
          const o = new THREE.Mesh(new THREE.ConeGeometry(r, l, 6), m);
          o.position.y = y0;
          o.rotation.x = f;
          h.add(o);
        }
        h.position.set(x, y, z);
        h.scale.setScalar(s);
        h.rotation.set(0, 0.3, rz);
        k.g.add(h);
      };
      gem('#12cdb0', '#046a5e', 0, 0.1, 0, 1, 0);
      gem('#2f8cf0', '#0c3f90', -0.62, -0.32, 0.2, 0.56, 0.42);
      gem('#a24df0', '#481488', 0.62, -0.36, 0.2, 0.5, -0.45);
    },
    /* a price tag */
    off(k) {
      const h = new THREE.Group();
      k.cut(
        paint('#ff6d10', { roughness: 0.24 }),
        (s) => {
          s.moveTo(-0.56, -0.95);
          s.lineTo(0.56, -0.95);
          s.lineTo(0.56, 0.42);
          s.lineTo(0.24, 0.86);
          s.lineTo(-0.24, 0.86);
          s.lineTo(-0.56, 0.42);
          s.closePath();
          const o = new THREE.Path();
          o.absarc(0, 0.56, 0.14, 0, 2 * PI, true);
          s.holes.push(o);
        },
        0.1,
        0.07,
      );
      k.ring(GOLD, 0.16, 0.05, 0.1, 0, 0.56);
      k.ring(WHITE, 0.15, 0.06, 0.14, -0.25, 0.02);
      k.ring(WHITE, 0.15, 0.06, 0.14, 0.25, -0.58);
      k.rod(WHITE, 0.06, 0.92, 0, -0.28, 0.15, 0, 0, -0.62);
      k.put(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            V(0, 0.56, 0.16),
            V(0.16, 0.86, 0.22),
            V(0.42, 1.12, 0.05),
            V(0.2, 1.3, -0.1),
            V(-0.06, 0.98, -0.16),
            V(0, 0.56, -0.12),
          ]),
          40,
          0.035,
          10,
        ),
        paint('#fff0cf', { roughness: 0.8 }),
      );
      for (const o of [...k.g.children]) h.add(o);
      h.rotation.z = -0.3;
      k.g.add(h);
    },
  };
  const out = {};
  for (const id in make) {
    const k = kit();
    make[id](k);
    out[id] = k.g;
  }
  return out;
}
