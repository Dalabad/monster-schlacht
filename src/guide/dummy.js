import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PI } from '../core/math.js';
import { picture } from '../render/colors.js';
import { foeMaterial, foeMesh } from '../render/foeMesh.js';

/* The practice dummy of the guide: a sack of straw on an oak post, with a painted target on its chest and an old iron helmet on its head.
   It looks along +z and is about as large as a small monster. */

/* ---------- painting: one picture with a field for each material, and the same again as relief and as shine ---------- */
const N = 512,
  FIELDS = ['sack', 'wood', 'target', 'plain', 'iron'],
  COLS = 3,
  ROWS = 2,
  SHINE = { iron: [0.38, 0.9] }; // roughness and metal, all others are dull

/* the same dummy every time */
function dice(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const line = (x, c, w, a, points) => {
  x.globalAlpha = a;
  x.strokeStyle = c;
  x.lineWidth = w;
  x.beginPath();
  for (const [u, v] of points) x.lineTo(u, v);
  x.stroke();
  x.globalAlpha = 1;
};

const PAINT = {
  /* coarse cloth: threads over and under each other, with stains */
  sack(c, b, rnd) {
    c.fillStyle = '#bd8f55';
    c.fillRect(0, 0, N, N);
    b.fillStyle = '#707070';
    b.fillRect(0, 0, N, N);
    const step = 11;
    for (let i = 0; i * step < N; i++)
      for (let k = 0; k * step < N; k++) {
        const over = (i + k) % 2,
          u = i * step,
          v = k * step,
          [w, h] = over ? [step + 2, step - 4] : [step - 4, step + 2];
        c.globalAlpha = 0.35 + rnd() * 0.4;
        c.fillStyle = rnd() > 0.5 ? '#dcb67c' : '#8f6434';
        c.fillRect(u, v, w, h);
        b.fillStyle = over ? '#c8c8c8' : '#a4a4a4';
        b.fillRect(u, v, w, h);
      }
    for (let i = 0; i < 26; i++) {
      const u = rnd() * N,
        v = rnd() * N,
        r = 20 + rnd() * 60,
        g = c.createRadialGradient(u, v, 0, u, v, r);
      g.addColorStop(0, rnd() > 0.4 ? '#8a5e3060' : '#fff0c850');
      g.addColorStop(1, '#8a5e3000');
      c.globalAlpha = 1;
      c.fillStyle = g;
      c.fillRect(u - r, v - r, 2 * r, 2 * r);
    }
  },
  wood(c, b, rnd) {
    c.fillStyle = '#9a6238';
    c.fillRect(0, 0, N, N);
    b.fillStyle = '#909090';
    b.fillRect(0, 0, N, N);
    for (let i = 0; i < 110; i++) {
      const u = rnd() * N,
        bend = 4 + rnd() * 8,
        p = Array.from({ length: 17 }, (_, k) => [u + Math.sin(k * 0.6 + i) * bend, k * 32]),
        w = 1 + rnd() * 5;
      line(c, rnd() > 0.45 ? '#5e361c' : '#cf9a62', w, 0.2 + rnd() * 0.35, p);
      if (i % 2) line(b, '#404040', w, 0.5, p);
    }
  },
  /* rings in red and white, worn by many hits */
  target(c, b, rnd) {
    c.fillStyle = '#f6ecd8';
    c.fillRect(0, 0, N, N);
    b.fillStyle = '#909090';
    b.fillRect(0, 0, N, N);
    const disc = (r, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(N / 2, N / 2, r * N, 0, 7);
      c.fill();
    };
    [
      [0.5, '#d42a2a'],
      [0.385, '#f6ecd8'],
      [0.275, '#d42a2a'],
      [0.165, '#f6ecd8'],
      [0.075, '#ffc23c'],
    ].forEach(([r, color]) => disc(r, color));
    for (let k = 1; k < 4; k++) {
      const v = (k * N) / 4;
      for (const q of [c, b])
        line(q, '#3a2012', 5, 0.55, [
          [0, v],
          [N, v],
        ]); // the gaps between the boards
    }
    for (let i = 0; i < 170; i++) {
      const u = rnd() * N,
        v = rnd() * N,
        l = 10 + rnd() * 55;
      line(c, rnd() > 0.5 ? '#8a5a36' : '#fff8ea', 1 + rnd() * 2, 0.35, [
        [u, v],
        [u + l, v + rnd() * 4 - 2],
      ]);
    }
    for (let i = 0; i < 16; i++) {
      const a = rnd() * 6.28,
        r = rnd() * 0.4 * N,
        u = N / 2 + Math.cos(a) * r,
        v = N / 2 + Math.sin(a) * r,
        cut = [
          [u - 14, v - 9 + rnd() * 18],
          [u + 14, v + 9 - rnd() * 18],
        ];
      line(c, '#4a2a18', 6, 0.9, cut);
      line(b, '#101010', 7, 1, cut);
    }
  },
  /* hammered iron with scratches and a little rust */
  iron(c, b, rnd) {
    c.fillStyle = '#b4bcc6';
    c.fillRect(0, 0, N, N);
    b.fillStyle = '#909090';
    b.fillRect(0, 0, N, N);
    for (let i = 0; i < 260; i++) {
      const u = rnd() * N,
        v = rnd() * N,
        r = 12 + rnd() * 22,
        g = b.createRadialGradient(u, v, 0, u, v, r);
      g.addColorStop(0, '#50505060');
      g.addColorStop(1, '#50505000');
      b.fillStyle = g;
      b.fillRect(u - r, v - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 90; i++) {
      const u = rnd() * N,
        v = rnd() * N;
      line(c, rnd() > 0.5 ? '#ffffff' : '#5a6470', 1.5, 0.5, [
        [u, v],
        [u + 20 + rnd() * 50, v + rnd() * 20 - 10],
      ]);
      if (i % 4) continue;
      c.globalAlpha = 0.35;
      c.fillStyle = '#8a4a26';
      c.beginPath();
      c.arc(u, v, 4 + rnd() * 14, 0, 7);
      c.fill();
      c.globalAlpha = 1;
    }
  },
  /* straw and rope: fine streaks that each part colours itself */
  plain(c, b, rnd) {
    c.fillStyle = '#e6e6e6';
    c.fillRect(0, 0, N, N);
    b.fillStyle = '#909090';
    b.fillRect(0, 0, N, N);
    for (let i = 0; i < 420; i++) {
      const u = rnd() * N,
        v = rnd() * N,
        p = [
          [u, v],
          [u + 30, v + 40 + rnd() * 40],
        ];
      line(c, rnd() > 0.5 ? '#ffffff' : '#9a9a9a', 3, 0.4, p);
      line(b, rnd() > 0.5 ? '#d0d0d0' : '#505050', 3, 0.5, p);
    }
  },
};

function paint() {
  const [c, b, s] = [0, 1, 2].map(() => {
    const cv = document.createElement('canvas');
    cv.width = COLS * N;
    cv.height = ROWS * N;
    return cv.getContext('2d');
  });
  FIELDS.forEach((name, i) => {
    const [rough, metal] = SHINE[name] || [0.92, 0];
    for (const x of [c, b, s]) {
      x.save();
      x.translate((i % COLS) * N, Math.floor(i / COLS) * N);
      x.beginPath();
      x.rect(0, 0, N, N);
      x.clip();
    }
    PAINT[name](c, b, dice(7 + i));
    s.fillStyle = `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
    s.fillRect(0, 0, N, N);
    for (const x of [c, b, s]) x.restore();
  });
  const map = picture(c.canvas),
    bumpMap = new THREE.CanvasTexture(b.canvas),
    shine = new THREE.CanvasTexture(s.canvas);
  map.anisotropy = bumpMap.anisotropy = 8;
  return { map, bumpMap, roughnessMap: shine, metalnessMap: shine, roughness: 1, metalness: 1 };
}

/* ---------- model ---------- */
const WHITE = '#ffffff',
  STRAW = '#f2cd62',
  ROPE = '#c79a5c',
  IRON = '#8d96a2',
  THREAD = '#3a2418';

function model() {
  const parts = [],
    rnd = dice(11),
    at = new THREE.Object3D();
  /* p: place, r: turn, s: size */
  const add = (g, field, color, p, r = [0, 0, 0], s = [1, 1, 1]) => {
    const q = g.index ? g.toNonIndexed() : g,
      i = FIELDS.indexOf(field),
      uv = q.attributes.uv,
      k = new THREE.Color(color),
      n = uv.count;
    /* a little inside the field, so that the neighbour does not shine through */
    for (let j = 0; j < n; j++)
      uv.setXY(
        j,
        ((i % COLS) + 0.01 + 0.98 * Math.min(1, Math.max(0, uv.getX(j)))) / COLS,
        1 - (Math.floor(i / COLS) + 0.01 + 0.98 * (1 - Math.min(1, Math.max(0, uv.getY(j))))) / ROWS,
      );
    q.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [k.r, k.g, k.b]).flat(), 3),
    );
    at.position.set(...p);
    at.rotation.set(...r);
    at.scale.set(...s);
    at.updateMatrix();
    parts.push(q.applyMatrix4(at.matrix));
  };
  const pole = (r, l) => new THREE.CylinderGeometry(r * 0.94, r, l, 14),
    beam = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, 0.02),
    turned = (points, n = 28) =>
      new THREE.LatheGeometry(
        new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(22),
        n,
      ),
    rope = (r, w = 0.022) => new THREE.TorusGeometry(r, w, 8, 28);
  const tuft = (n, p, aim, wide, l) => {
    for (let i = 0; i < n; i++)
      add(
        new THREE.ConeGeometry(0.013, l * (0.7 + rnd() * 0.6), 4).translate(0, l / 2, 0),
        'plain',
        rnd() > 0.35 ? STRAW : '#c99a3c',
        p.map((v) => v + (rnd() - 0.5) * 0.07),
        [aim[0] + (rnd() - 0.5) * wide, rnd() * 6.28, aim[1] + (rnd() - 0.5) * wide],
      );
  };

  /* the foot: two crossed beams, four struts and an iron ring around the post */
  add(beam(0.98, 0.1, 0.15), 'wood', WHITE, [0, 0.06, 0]);
  add(beam(0.15, 0.1, 0.98), 'wood', '#f0dcc8', [0, 0.075, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    add(
      beam(0.055, 0.36, 0.055),
      'wood',
      '#e2c8b0',
      [Math.sin(a) * 0.17, 0.22, Math.cos(a) * 0.17],
      [-0.75 * Math.cos(a), 0, 0.75 * Math.sin(a)],
    );
  }
  add(pole(0.07, 1.3), 'wood', WHITE, [0, 0.72, 0]);
  add(new THREE.CylinderGeometry(0.086, 0.086, 0.05, 18), 'iron', IRON, [0, 0.37, 0]);

  /* the body bulges between its two ropes, with straw that comes out below */
  const body = turned([
    [0.08, 0.42],
    [0.2, 0.45],
    [0.235, 0.52],
    [0.285, 0.64],
    [0.3, 0.78],
    [0.285, 0.92],
    [0.22, 1.02],
    [0.12, 1.07],
    [0.07, 1.1],
  ]);
  add(body, 'sack', WHITE, [0, 0, 0], [0, 0, 0], [1, 1, 0.82]);
  add(rope(0.228), 'plain', ROPE, [0, 0.505, 0], [PI / 2, 0, 0], [1, 0.82, 1]);
  add(rope(0.1), 'plain', ROPE, [0, 1.085, 0], [PI / 2, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.28;
    tuft(
      3,
      [Math.sin(a) * 0.14, 0.46, Math.cos(a) * 0.12],
      [PI + 0.35 * -Math.cos(a), 0.35 * Math.sin(a)],
      0.5,
      0.17,
    );
  }
  tuft(12, [0, 1.08, 0], [0, 0], 2.4, 0.13);

  /* the arms: one pole through stuffed sleeves */
  add(pole(0.04, 1.28), 'wood', WHITE, [0, 0.93, 0], [0, 0, PI / 2]);
  for (const k of [-1, 1]) {
    const sleeve = turned(
      [
        [0.1, 0],
        [0.115, 0.08],
        [0.1, 0.18],
        [0.085, 0.27],
        [0.055, 0.31],
      ],
      18,
    );
    add(sleeve, 'sack', '#f4e6cc', [k * 0.22, 0.93, 0], [0, 0, (-k * PI) / 2]);
    add(rope(0.068, 0.018), 'plain', ROPE, [k * 0.51, 0.93, 0], [0, PI / 2, 0]);
    tuft(11, [k * 0.52, 0.93, 0], [0, (-k * PI) / 2], 1.1, 0.14);
  }

  /* the target: a round board on two ropes */
  add(new THREE.CylinderGeometry(0.265, 0.265, 0.05, 36), 'wood', WHITE, [0, 0.76, 0.27], [PI / 2, 0, 0]);
  add(new THREE.CircleGeometry(0.255, 40), 'target', WHITE, [0, 0.76, 0.297]);
  add(new THREE.TorusGeometry(0.262, 0.022, 8, 40), 'plain', ROPE, [0, 0.76, 0.29]);
  for (const k of [-1, 1]) add(pole(0.013, 0.34), 'plain', ROPE, [k * 0.1, 1.0, 0.17], [-0.75, 0, k * -0.25]);

  /* the head: a stuffed bag with sewn eyes and mouth */
  add(new THREE.SphereGeometry(0.205, 26, 20), 'sack', WHITE, [0, 1.28, 0], [0, PI, 0], [1, 1.02, 0.95]);
  const stitch = (x, y, l, turn) =>
    add(
      new THREE.CapsuleGeometry(0.012, l, 3, 8),
      'plain',
      THREAD,
      [x, y, Math.sqrt(Math.max(0, 0.2 ** 2 - x * x - (y - 1.28) ** 2)) * 0.97],
      [0, x * 4, turn],
    );
  for (const k of [-1, 1]) for (const t of [-1, 1]) stitch(k * 0.078, 1.29, 0.075, (t * PI) / 4);
  stitch(0, 1.19, 0.14, PI / 2);
  for (const x of [-0.055, -0.018, 0.018, 0.055]) stitch(x, 1.19, 0.03, 0);

  /* the helmet: dented, with a brim and a ring on top */
  const pot = turned([
    [0.31, -0.03],
    [0.255, 0.005],
    [0.222, 0.04],
    [0.216, 0.08],
    [0.2, 0.13],
    [0.14, 0.19],
    [0.05, 0.215],
    [0.002, 0.217],
  ]);
  const P = pot.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const d = Math.hypot(P.getX(i) - 0.15, P.getY(i) - 0.13, P.getZ(i) - 0.11);
    if (d < 0.1) P.setXYZ(i, P.getX(i) * (0.84 + d * 1.6), P.getY(i), P.getZ(i) * (0.84 + d * 1.6));
  }
  pot.computeVertexNormals();
  add(pot, 'iron', WHITE, [0, 1.36, -0.01], [-0.12, 0, 0.1]);
  add(rope(0.31, 0.012), 'iron', IRON, [0.003, 1.33, -0.006], [PI / 2 - 0.12, 0.1, 0]);
  add(new THREE.TorusGeometry(0.05, 0.012, 6, 14, PI), 'iron', IRON, [-0.02, 1.57, -0.035], [0, 0.5, 0.1]);

  return mergeGeometries(
    parts.map((g) => {
      for (const k of Object.keys(g.attributes))
        if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      return g;
    }),
  );
}

/* all monsters of kind k look like a dummy from now on */
export function dressAsDummy(k) {
  const m = foeMesh[k],
    g = model(),
    mat = foeMaterial();
  g.setAttribute('inst', m.geometry.attributes.inst);
  Object.assign(mat, paint(), { bumpScale: 1.5, envMapIntensity: 0.6 });
  m.geometry.dispose();
  m.geometry = g;
  m.material = mat;
}
