import * as THREE from 'three';
import { HEROES } from '../config/heroLooks.js';
import { M, PI, V } from '../core/math.js';
import { hash } from '../core/noise.js';
import { Shape } from '../render/Shape.js';
import { picture, raw, tone } from '../render/colors.js';
import { realMat, stone } from '../render/materials.js';

// Attack visuals: weapon models in the heroes' real materials, soft particles, lightning, explosions.
export const Fx = (() => {
  const MAX = 700,
    R = Math.random;
  let world,
    sets = [],
    lights = [],
    decals = [],
    strikes = [],
    rich = 1,
    wmat,
    wgeo = {},
    wave,
    H = { value: 600 };
  /* four soft pictures in one texture: smoke, glow, spark, flame */
  function atlasTex() {
    const c = document.createElement('canvas'),
      N = 128;
    c.width = c.height = N * 2;
    const x = c.getContext('2d');
    const blob = (cx, cy, r, a, col = '255,255,255') => {
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(${col},${a})`);
      g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g;
      x.fillRect(cx - r, cy - r, r * 2, r * 2);
    };
    for (let i = 0; i < 34; i++) {
      const a = hash(i, 1) * 6.28,
        d = Math.sqrt(hash(i, 2)) * 34,
        s = 150 + Math.floor(hash(i, 3) * 105);
      blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 12 + hash(i, 4) * 16, 0.3, `${s},${s},${s}`);
    }
    blob(192, 64, 62, 1);
    blob(192, 64, 24, 1);
    x.save();
    x.translate(64, 192);
    x.scale(1, 0.13);
    blob(0, 0, 60, 1);
    blob(0, 0, 40, 1);
    x.restore();
    for (let i = 0; i < 26; i++) {
      const a = hash(i, 11) * 6.28,
        d = hash(i, 12) * 34;
      blob(192 + Math.cos(a) * d, 192 + Math.sin(a) * d, 9 + hash(i, 13) * 17, 0.42);
    }
    blob(192, 192, 30, 0.8);
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    return t;
  }
  function system(map, add) {
    const g = new THREE.BufferGeometry(),
      pos = new Float32Array(MAX * 3),
      col4 = new Float32Array(MAX * 4),
      dat = new Float32Array(MAX * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('col4', new THREE.BufferAttribute(col4, 4));
    g.setAttribute('dat', new THREE.BufferAttribute(dat, 3));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: map }, H },
      vertexShader:
        'attribute vec4 col4;attribute vec3 dat;varying vec4 vC;varying vec2 vD;uniform float H;void main(){vC=col4;vD=dat.yz;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(dat.x*H/max(.3,-p.z),420.);}',
      fragmentShader:
        'varying vec4 vC;varying vec2 vD;uniform sampler2D map;void main(){vec2 p=gl_PointCoord-.5;float c=cos(vD.x),s=sin(vD.x);p=mat2(c,s,-s,c)*p+.5;if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)discard;vec2 k=vec2(mod(vD.y,2.),floor(vD.y/2.));vec4 t=texture2D(map,(p+k)*.5);gl_FragColor=vec4(vC.rgb*t.rgb,t.a*vC.a);}',
    });
    const o = new THREE.Points(g, m);
    o.frustumCulled = false;
    o.renderOrder = add ? 4 : 3;
    world.add(o);
    return { o, g, pos, col4, dat, l: [] };
  }
  const cc = {},
    rgb = (c) => (cc[c] ||= raw(c));
  // o: velocity v, start/end size s/e, life l, colour c to c2, alpha a, gravity g, drag d, picture k (0 smoke, 1 glow, 2 spark, 3 flame), add
  function puff(x, y, z, o) {
    const S = sets[o.add ? 1 : 0];
    if (S.l.length >= MAX) S.l.shift();
    const v = o.v || [0, 0, 0];
    S.l.push({
      x,
      y,
      z,
      vx: v[0],
      vy: v[1],
      vz: v[2],
      s: o.s,
      e: o.e ?? o.s,
      l: o.l,
      L: o.l,
      c: rgb(o.c),
      c2: rgb(o.c2 || o.c),
      a: o.a ?? 1,
      g: o.g || 0,
      d: o.d || 0,
      k: o.k || 0,
      r: o.r ?? R() * 6.28,
      w: o.w ?? (R() - 0.5) * 2,
    });
  }
  const many = (n, f) => {
      n *= rich;
      for (let i = 0; i < n; i++) if (n - i >= 1 || R() < n - i) f(i);
    },
    any = (v) => (R() - 0.5) * 2 * v;
  function flash(x, y, z, c, power, l = 0.16) {
    const q = lights.reduce((a, b) => (a.t < b.t ? a : b), lights[0]);
    if (!q) return;
    q.o.position.set(x, y, z);
    q.o.color.copy(rgb(c));
    q.p = power;
    q.t = q.T = l;
  }
  function sparks(x, y, z, n, c = '#ffd68a', v = 7) {
    many(n, () =>
      puff(x, y, z, {
        v: [any(v), 1 + R() * v, any(v)],
        s: 0.34 + R() * 0.3,
        e: 0.08,
        l: 0.25 + R() * 0.3,
        c,
        c2: '#ff6a1e',
        g: 16,
        d: 1,
        k: 2,
        add: 1,
      }),
    );
  }
  function dust(x, y, z, n, v = 2, c = '#b79a86', s = 0.7) {
    many(n, () =>
      puff(x + any(0.4), y + 0.15, z + any(0.4), {
        v: [any(v), 0.5 + R() * 1.2, any(v)],
        s,
        e: s * 2.4,
        l: 0.5 + R() * 0.5,
        c,
        a: 0.5,
        d: 2.2,
      }),
    );
  }
  function explode(x, y, z, r) {
    puff(x, y + 0.6, z, { s: r * 2.6, e: r * 3.4, l: 0.13, c: '#fff3cf', k: 1, add: 1, a: 0.95 });
    flash(x, y + 1.6, z, '#ffa04a', 3.2, 0.28);
    many(12, () => {
      const a = R() * 6.28,
        q = R() * r * 0.55;
      puff(x + Math.cos(a) * q, y + 0.3 + R() * r * 0.35, z + Math.sin(a) * q, {
        v: [Math.cos(a) * r * 1.5, 1 + R() * r * 0.9, Math.sin(a) * r * 1.5],
        s: r * 0.5,
        e: r * 1.05,
        l: 0.26 + R() * 0.24,
        c: '#ffd070',
        c2: '#e03a08',
        a: 0.85,
        d: 3.5,
        k: 3,
        add: 1,
      });
    });
    many(11, () => {
      const a = R() * 6.28;
      puff(x + Math.cos(a) * r * 0.4, y + 0.5, z + Math.sin(a) * r * 0.4, {
        v: [Math.cos(a) * r * 0.9, 1.4 + R() * 2.2, Math.sin(a) * r * 0.9],
        s: r * 0.5,
        e: r * 1.35,
        l: 0.7 + R() * 0.7,
        c: '#5b4b50',
        c2: '#9a9096',
        a: 0.55,
        d: 2,
      });
    });
    sparks(x, y + 0.5, z, 14, '#ffe6a0', 4 + r * 2);
    scorch(x, y, z, r * 0.75);
  }
  function scorch(x, y, z, r) {
    const d = decals.reduce((a, b) => (a.t < b.t ? a : b));
    d.m.position.set(x, y + 0.07, z);
    d.m.rotation.y = R() * 6.28;
    d.m.scale.setScalar(r);
    d.t = 3.5;
    d.m.visible = true;
  }
  /* jagged lightning through a list of points, with side branches */
  function lightning(pts) {
    const p = [],
      c = [],
      up = V(0, 1, 0),
      D = V(0, 0, 0),
      S = V(0, 0, 0),
      quad = (a, b, w, k, k2) => {
        D.copy(b).sub(a).normalize();
        for (const u of [up, V(1, 0, 0)]) {
          S.crossVectors(D, u).normalize().multiplyScalar(w);
          const q = [
            [a, 1],
            [b, 1],
            [b, -1],
            [a, 1],
            [b, -1],
            [a, -1],
          ];
          for (const [v, s] of q) p.push(v.x + S.x * s, v.y + S.y * s, v.z + S.z * s);
          for (const e of [0, 1, 1, 0, 1, 0]) c.push(...(e ? k2 : k).map(tone));
        }
      };
    const arc = (a, b, n, j, w) => {
      let q = a.clone();
      for (let i = 1; i <= n; i++) {
        const t = b
          .clone()
          .sub(a)
          .multiplyScalar(i / n)
          .add(a);
        if (i < n) t.add(V(any(j), any(j), any(j)));
        quad(q, t, w * 4.5, [0.13, 0.11, 0.34], [0.13, 0.11, 0.34]);
        quad(q, t, w, [0.95, 0.92, 1], [0.95, 0.92, 1]);
        if (n > 4 && R() < 0.3 * rich) {
          const e = t.clone().add(V(any(1.6), any(1.2), any(1.6)));
          quad(t, e, w * 0.5, [0.6, 0.55, 1], [0, 0, 0]);
        }
        q = t;
      }
    };
    for (let i = 1; i < pts.length; i++) {
      arc(
        pts[i - 1],
        pts[i],
        Math.max(5, Math.min(12, Math.round(pts[i].distanceTo(pts[i - 1]) * 1.1))),
        0.42,
        0.045,
      );
      const e = pts[i];
      puff(e.x, e.y, e.z, { s: 2.2, e: 0.6, l: 0.2, c: '#cbbcff', k: 1, add: 1, a: 0.9 });
      sparks(e.x, e.y, e.z, 4, '#e6deff', 5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, lightMat);
    m.frustumCulled = false;
    m.renderOrder = 5;
    world.add(m);
    strikes.push({ m, t: 0.2 });
    const f = pts[1] || pts[0];
    flash(f.x, f.y + 1, f.z, '#b9a8ff', 2.4, 0.2);
  }
  /* a lash: a bright ribbon through a list of points, thick at the hand and thin at the tip */
  function lash(pts, color, w = 0.16) {
    const p = [],
      c = [],
      k = rgb(color),
      D = V(0, 0, 0),
      S = V(0, 0, 0),
      n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i],
        b = pts[i + 1];
      D.copy(b).sub(a).normalize();
      for (const u of [V(0, 1, 0), V(1, 0.2, 0)]) {
        S.crossVectors(D, u).normalize();
        for (const [m, g] of [
          [1, 0.95],
          [3.2, 0.22],
        ])
          for (const [v, e, s] of [
            [a, i, 1],
            [b, i + 1, 1],
            [b, i + 1, -1],
            [a, i, 1],
            [b, i + 1, -1],
            [a, i, -1],
          ]) {
            const q = w * m * (1 - (e / n) * 0.8),
              l = g * (0.35 + (0.65 * e) / n);
            p.push(v.x + S.x * s * q, v.y + S.y * s * q, v.z + S.z * s * q);
            c.push(tone(k.r * l), tone(k.g * l), tone(k.b * l));
          }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, lightMat);
    m.frustumCulled = false;
    m.renderOrder = 5;
    world.add(m);
    strikes.push({ m, t: 0.17, calm: 1 });
  }
  /* a smooth ribbon through a list of points that always faces the eye and covers what is behind it, so that it is clear on bright ground too. layers: [colour, width, opacity]. Soft edges, thin at the tip */
  function ribbon(pts, eye, layers, t = 0.26) {
    const p = [],
      c = [],
      index = [],
      n = pts.length - 1,
      D = V(0, 0, 0),
      S = V(0, 0, 0);
    for (const [color, w, a] of layers) {
      const k = rgb(color),
        rgba = [tone(k.r), tone(k.g), tone(k.b)],
        o = p.length / 3;
      pts.forEach((v, i) => {
        D.copy(pts[Math.min(n, i + 1)]).sub(pts[Math.max(0, i - 1)]);
        S.copy(eye)
          .sub(v)
          .cross(D)
          .normalize()
          .multiplyScalar(w * (1 - (i / n) * 0.7));
        for (const s of [-1, -0.45, 0.45, 1]) {
          p.push(v.x + S.x * s, v.y + S.y * s, v.z + S.z * s);
          c.push(...rgba, Math.abs(s) < 1 ? a : 0);
        }
        if (i < n)
          for (let j = o + i * 4; j < o + i * 4 + 3; j++) index.push(j, j + 1, j + 4, j + 1, j + 5, j + 4);
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
    g.setIndex(index);
    const m = new THREE.Mesh(g, solidMat);
    m.frustumCulled = false;
    m.renderOrder = 3;
    world.add(m);
    strikes.push({ m, t, calm: 1 });
  }
  let lightMat, solidMat;
  /* models: +z is forward */
  function models() {
    const S = () => new Shape(2),
      Z = PI / 2,
      out = {};
    {
      const s = S();
      s.loft(
        [
          [-0.55, 0.022, 0.022],
          [0.42, 0.022, 0.022],
        ],
        'wood',
        M(0, 0, 0, Z),
      );
      s.loft(
        [
          [0.36, 0.1, 0.1],
          [0.42, 0.125, 0.125],
          [0.5, 0.085, 0.085],
          [0.53, 0.02, 0.02],
        ],
        'leather',
        M(0, 0, 0.0, Z),
      );
      s.loft(
        [
          [0.44, 0.085, 0.085],
          [0.58, 0.095, 0.095],
          [0.7, 0.055, 0.055],
          [0.8, 0.006, 0.006],
        ],
        'wood',
        M(0, 0, 0, Z),
      );
      for (let i = 0; i < 3; i++) s.box(0, 0.075, -0.44, 0.012, 0.13, 0.24, 'white', [0.25, 0, 0]);
      s.box(0.07, -0.03, -0.44, 0.13, 0.012, 0.24, 'white');
      s.box(-0.07, -0.03, -0.44, 0.13, 0.012, 0.24, 'white');
      out.arrow = s.done();
    }
    {
      const s = S();
      s.loft(
        [
          [-0.85, 0.055, 0.045],
          [-0.4, 0.042, 0.036],
          [0.3, 0.045, 0.038],
          [0.62, 0.05, 0.042],
        ],
        'wood',
        M(0, 0, 0, 0, 0, -Z),
      );
      s.loft(
        [
          [-0.86, 0.062, 0.055],
          [-0.62, 0.06, 0.05],
        ],
        'leather',
        M(0, 0, 0, 0, 0, -Z),
      );
      for (const k of [1, -1])
        s.loft(
          [
            [0, 0.09, 0.055],
            [0.16, 0.12, 0.035],
            [0.36, 0.24, 0.012],
            [0.42, 0.27, 0.002],
          ],
          'metal',
          M(0.46, 0, 0, k * Z),
        );
      s.box(0.46, 0, 0, 0.19, 0.14, 0.16, 'metal');
      s.box(0.46, 0.075, 0, 0.1, 0.02, 0.1, 'gold');
      out.axe = s.done();
    }
    {
      const s = S();
      s.ball(0, 0, 0, 0.36, 0.36, 0.36, 'black');
      for (const a of [0, Z])
        s.loft(
          [
            [-0.03, 0.364, 0.364],
            [0.03, 0.364, 0.364],
          ],
          'metal',
          M(0, 0, 0, a),
        );
      out.bomb = s.done();
    }
    {
      const s = S();
      s.loft(
        [
          [-0.8, 0.028, 0.028],
          [0.35, 0.028, 0.028],
        ],
        'wood',
        M(0, 0, 0, Z),
      );
      s.loft(
        [
          [0.3, 0.05, 0.05],
          [0.36, 0.05, 0.05],
        ],
        'gold',
        M(0, 0, 0, Z),
      );
      s.loft(
        [
          [0.34, 0.035, 0.035],
          [0.5, 0.11, 0.03],
          [0.78, 0.004, 0.004],
        ],
        'metal',
        M(0, 0, 0, Z),
      );
      for (const k of [-1, 1])
        s.loft(
          [
            [0, 0.03, 0.02],
            [0.2, 0.004, 0.004],
          ],
          'metal',
          M(k * 0.06, 0, 0.5, -Z * 0.6, 0, k * 0.5),
        );
      out.harpoon = s.done();
    }
    {
      const s = S(),
        a = M(0, 0, 0, 0, 0, Z);
      s.loft(
        [
          [-1.05, 0.46, 0.46],
          [-0.6, 0.5, 0.48],
          [0, 0.47, 0.5],
          [0.55, 0.51, 0.49],
          [1.05, 0.46, 0.47],
        ],
        'wood',
        a,
      );
      for (const k of [-1, 1]) {
        s.loft(
          [
            [-0.02, 0.42, 0.42],
            [0.02, 0.42, 0.42],
          ],
          'white',
          M(k * 1.06, 0, 0, 0, 0, Z),
        );
        s.loft(
          [
            [-0.02, 0.29, 0.29],
            [0.02, 0.29, 0.29],
          ],
          'leather',
          M(k * 1.07, 0, 0, 0, 0, Z),
        );
        s.loft(
          [
            [-0.02, 0.24, 0.24],
            [0.02, 0.24, 0.24],
          ],
          'white',
          M(k * 1.08, 0, 0, 0, 0, Z),
        );
      }
      for (const [x, r] of [
        [-0.5, 0.4],
        [0.35, 2.4],
        [0.7, 4.3],
      ])
        s.loft(
          [
            [0.4, 0.09, 0.09],
            [0.68, 0.065, 0.065],
          ],
          'wood',
          M(x, 0, 0, r),
        );
      out.log = s.done();
    }
    {
      const s = S();
      s.ball(0, 0, 0.02, 0.13, 0.12, 0.13, 'leather');
      for (const [z, r, c] of [
        [-0.12, 0.135, 'gold'],
        [-0.2, 0.13, 'black'],
        [-0.28, 0.11, 'gold'],
        [-0.35, 0.075, 'black'],
      ])
        s.ball(0, -0.01, z, r, r * 0.95, 0.07, c);
      s.ball(0, 0.01, 0.17, 0.095, 0.09, 0.08, 'black');
      for (const k of [-1, 1]) {
        s.ball(k * 0.065, 0.03, 0.2, 0.035, 0.05, 0.04, 'glow');
        s.ball(k * 0.2, 0.12, -0.03, 0.17, 0.008, 0.075, 'white', [0, k * 0.35, k * 0.25]);
        s.loft(
          [
            [0, 0.008, 0.008],
            [0.12, 0.006, 0.006],
          ],
          'black',
          M(k * 0.04, 0.07, 0.2, 0.7, 0, -k * 0.3),
        );
      }
      s.loft(
        [
          [0, 0.018, 0.018],
          [0.1, 0.002, 0.002],
        ],
        'black',
        M(0, -0.01, -0.4, -Z),
      );
      out.bee = s.done();
    }
    {
      const s = S();
      s.loft(
        [
          [-0.5, 0.05, 0.05],
          [-0.05, 0.04, 0.04],
        ],
        'leather',
      );
      for (const y of [-0.48, -0.06])
        s.loft(
          [
            [y - 0.025, 0.062, 0.062],
            [y + 0.025, 0.062, 0.062],
          ],
          'gold',
        );
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 12.4,
          r = 0.3 + i * 0.006,
          x = Math.cos(a - Z) * r,
          y = 0.3 + Math.sin(a - Z) * r;
        s.loft(
          [
            [-0.05, 0.034, 0.034],
            [0.05, 0.034, 0.034],
          ],
          'wood',
          M(x, y, (i % 13) * 0.004 + i * 0.004, 0, 0, a),
        );
      }
      out.whip = s.done();
    }
    {
      const s = S();
      s.loft(
        [
          [-0.1, 0.045, 0.045],
          [1.1, 0.04, 0.04],
        ],
        'wood',
      );
      s.loft(
        [
          [-0.12, 0.055, 0.055],
          [0.2, 0.052, 0.052],
        ],
        'leather',
      );
      s.box(0, 1.12, 0, 0.3, 0.34, 0.78, 'metal');
      for (const k of [-1, 1]) {
        s.box(0, 1.12, k * 0.34, 0.36, 0.4, 0.12, 'metal');
        s.box(0, 1.12, k * 0.22, 0.33, 0.37, 0.05, 'gold');
      }
      out.hammer = s.done();
    }
    {
      const s = S();
      s.loft(
        [
          [-0.34, 0.02, 0.02],
          [-0.2, 0.045, 0.045],
          [0.05, 0.042, 0.042],
        ],
        'leather',
        M(0, 0, 0, Z),
      );
      s.loft(
        [
          [0.04, 0.042, 0.042],
          [0.3, 0.024, 0.024],
          [0.48, 0.002, 0.002],
        ],
        'white',
        M(0, 0, 0, Z),
      );
      out.quill = s.done();
    }
    {
      const s = S();
      for (const k of [-1, 1]) {
        s.loft(
          [
            [0, 0.1, 0.035],
            [0.35, 0.085, 0.03],
            [0.62, 0.06, 0.02],
            [0.68, 0.01, 0.01],
          ],
          'wood',
          M(0, 0, -0.16, Z, 0, k * 0.95),
        );
        s.loft(
          [
            [0.42, 0.092, 0.04],
            [0.5, 0.085, 0.036],
          ],
          'gold',
          M(0, 0, -0.16, Z, 0, k * 0.95),
        );
      }
      s.ball(0, 0, -0.16, 0.11, 0.045, 0.11, 'leather');
      out.twig = s.done();
    }
    {
      const s = S();
      s.loft(
        [
          [-0.55, 0.025, 0.025, 0.2],
          [-0.35, 0.05, 0.05, 0.06],
          [-0.05, 0.095, 0.095, 0],
          [0.25, 0.16, 0.16, -0.05],
          [0.45, 0.24, 0.24, -0.13],
        ],
        'white',
        M(0, 0, 0, Z),
      );
      for (const [y, r, z] of [
        [-0.34, 0.062, 0.055],
        [0.0, 0.118, 0],
        [0.43, 0.245, -0.125],
      ])
        s.loft(
          [
            [y - 0.025, r, r, z],
            [y + 0.025, r, r, z],
          ],
          'gold',
          M(0, 0, 0, Z),
        );
      s.loft(
        [
          [0.445, 0.2, 0.2, -0.13],
          [0.46, 0.2, 0.2, -0.13],
        ],
        'black',
        M(0, 0, 0, Z),
      );
      out.frost = s.done();
    }
    {
      const s = S();
      s.loft(
        [
          [0, 0.34, 0.34],
          [0.1, 0.36, 0.36],
          [0.2, 0.24, 0.24],
          [0.26, 0.02, 0.02],
        ],
        'black',
      );
      s.loft(
        [
          [0.02, 0.375, 0.375],
          [0.08, 0.375, 0.375],
        ],
        'gold',
      );
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047;
        s.ball(Math.sin(a) * 0.28, 0.17, Math.cos(a) * 0.28, 0.045, 0.045, 0.045, 'metal');
      }
      s.loft(
        [
          [0.22, 0.02, 0.02],
          [0.4, 0.016, 0.016, 0.05],
        ],
        'white',
      );
      s.ball(0, 0.42, 0.055, 0.055, 0.06, 0.055, 'glow');
      out.mine = s.done();
    }
    return out;
  }
  const wpool = {};
  function prop(k, s = 1) {
    const m =
      (wpool[k] ||= []).pop() ||
      (k === 'rock' ? stone(1) : 0) ||
      new THREE.Mesh(k === 'bubble' ? wgeo.bubble : wgeo[k], k === 'bubble' ? bubMat : wmat);
    m.fxk = k;
    m.rotation.set(0, 0, 0, 'YXZ');
    m.scale.setScalar(s);
    m.castShadow = k !== 'bubble';
    m.renderOrder = k === 'bubble' ? 2 : 0;
    world.add(m);
    return m;
  }
  const drop = (m) => {
    if (m?.parent) {
      m.parent.remove(m);
      wpool[m.fxk].push(m);
    }
  };
  let bubMat, arcGeo, arcMat;
  const arcs = [];
  function arc() {
    const m = arcs.pop() || new THREE.Mesh(arcGeo, arcMat);
    m.renderOrder = 4;
    world.add(m);
    return m;
  }
  const dropArc = (m) => {
    if (m?.parent) {
      world.remove(m);
      arcs.push(m);
    }
  };
  return {
    puff,
    many,
    any,
    sparks,
    dust,
    explode,
    lightning,
    lash,
    ribbon,
    flash,
    prop,
    drop,
    arc,
    dropArc,
    get waveMap() {
      return wave;
    },
    get sets() {
      return sets;
    },
    get lamps() {
      return lights.map((q) => q.o);
    },
    setRich(share) {
      rich = share;
    },
    init(w, low) {
      world = w;
      rich = low ? 0.5 : 1;
      const t = atlasTex();
      sets = [system(t, false), system(t, true)];
      for (let i = 0; i < (low ? 1 : 2); i++) {
        const o = new THREE.PointLight('#ffffff', 0, 14, 0.4);
        world.add(o);
        lights.push({ o, t: 0, T: 1, p: 0 });
      }
      wmat = realMat(HEROES[0]);
      wmat.metalness = 1;
      wmat.metalnessMap = wmat.roughnessMap;
      wgeo = models();
      wgeo.bubble = new THREE.SphereGeometry(1, 22, 14);
      wpool.rock = [stone(1)];
      bubMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { t: { value: 0 } },
        vertexShader:
          'varying vec3 N,P;void main(){N=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(position,1.);P=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
        fragmentShader:
          'uniform float t;varying vec3 N,P;void main(){vec3 n=normalize(N),v=normalize(cameraPosition-P);float f=pow(1.-abs(dot(n,v)),2.2);vec3 film=.5+.5*cos(6.28*(f*1.3+n.y*.35+t*.15+vec3(0.,.33,.67)));vec3 c=mix(vec3(.55,.9,1.),film,.45);float s=pow(max(dot(n,normalize(normalize(vec3(45.,75.,30.))+v)),0.),90.)+.5*pow(max(dot(n,normalize(vec3(-.5,.4,-.3)+v)),0.),50.);gl_FragColor=vec4(c+s,clamp(.1+f*.85+s,0.,1.));}',
      });
      arcGeo = new THREE.RingGeometry(0.84, 1.17, 14, 1, -1.05, 1.05).rotateX(PI / 2);
      const a = arcGeo.attributes.position,
        c = [];
      for (let i = 0; i < a.count; i++) {
        const k = Math.pow(1 - Math.abs(Math.atan2(a.getZ(i), a.getX(i))) / 1.05, 1.6) * 0.5;
        c.push(tone(k * 0.85), tone(k * 0.95), tone(k));
      }
      arcGeo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      lightMat = arcMat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      solidMat = lightMat.clone();
      solidMat.blending = THREE.NormalBlending;
      const dc = document.createElement('canvas');
      dc.width = dc.height = 128;
      let x = dc.getContext('2d');
      for (let i = 0; i < 60; i++) {
        const q = hash(i, 41) * 6.28,
          d = hash(i, 42) * 40,
          r = 8 + hash(i, 43) * 20,
          g = x.createRadialGradient(
            64 + Math.cos(q) * d,
            64 + Math.sin(q) * d,
            0,
            64 + Math.cos(q) * d,
            64 + Math.sin(q) * d,
            r,
          );
        g.addColorStop(0, 'rgba(26,16,20,.11)');
        g.addColorStop(1, 'rgba(26,16,20,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, 128, 128);
      }
      const dt = picture(dc),
        pg = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
      for (let i = 0; i < 10; i++) {
        const m = new THREE.Mesh(
          pg,
          new THREE.MeshBasicMaterial({ map: dt, transparent: true, depthWrite: false }),
        );
        m.visible = false;
        world.add(m);
        decals.push({ m, t: 0 });
      }
      const wc = document.createElement('canvas');
      wc.width = wc.height = 256;
      x = wc.getContext('2d');
      const g = x.createRadialGradient(128, 128, 0, 128, 128, 127);
      [
        [0, 0],
        [0.55, 0.02],
        [0.82, 0.28],
        [0.93, 0.95],
        [0.965, 1],
        [1, 0],
      ].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`));
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
      wave = picture(wc);
    },
    size(h, ratio) {
      H.value = h * ratio * 0.9;
    },
    step(dt, now) {
      bubMat.uniforms.t.value = now;
      for (const q of lights) {
        q.t = Math.max(0, q.t - dt);
        /* pi times the power, because three.js counts light per direction; the rest fits the way the light fades */
        q.o.intensity = (3.27 * q.p * q.t) / q.T;
      }
      for (const d of decals)
        if (d.t > 0) {
          d.t -= dt;
          d.m.material.opacity = Math.min(1, d.t);
          d.m.visible = d.t > 0;
        }
      strikes = strikes.filter((s) => {
        s.t -= dt;
        s.m.visible = s.calm || s.t > 0.13 || s.t < 0.1;
        if (s.t <= 0) {
          world.remove(s.m);
          s.m.geometry.dispose();
          return false;
        }
        return true;
      });
      for (const S of sets) {
        let n = 0;
        S.l = S.l.filter((p) => {
          p.l -= dt;
          if (p.l <= 0) return false;
          const k = 1 - Math.min(1, dt * p.d),
            u = 1 - p.l / p.L;
          p.vx *= k;
          p.vz *= k;
          p.vy = p.vy * k - p.g * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.r += p.w * dt;
          S.pos[n * 3] = p.x;
          S.pos[n * 3 + 1] = p.y;
          S.pos[n * 3 + 2] = p.z;
          S.col4[n * 4] = p.c.r + (p.c2.r - p.c.r) * u;
          S.col4[n * 4 + 1] = p.c.g + (p.c2.g - p.c.g) * u;
          S.col4[n * 4 + 2] = p.c.b + (p.c2.b - p.c.b) * u;
          S.col4[n * 4 + 3] = p.a * Math.min(1, (1 - u) * 1.8) * Math.min(1, u * 12 + 0.3);
          S.dat[n * 3] = p.s + (p.e - p.s) * Math.sqrt(u);
          S.dat[n * 3 + 1] = p.r;
          S.dat[n * 3 + 2] = p.k;
          n++;
          return true;
        });
        S.g.setDrawRange(0, n);
        for (const a of ['position', 'col4', 'dat']) S.g.attributes[a].needsUpdate = true;
      }
    },
    clear() {
      for (const S of sets) {
        S.l = [];
        S.g.setDrawRange(0, 0);
      }
      for (const d of decals) {
        d.t = 0;
        d.m.visible = false;
      }
      for (const s of strikes) {
        world.remove(s.m);
        s.m.geometry.dispose();
      }
      strikes = [];
      for (const q of lights) {
        q.t = 0;
        q.o.intensity = 0;
      }
    },
  };
})();
