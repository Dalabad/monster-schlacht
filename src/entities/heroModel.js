import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HEROES } from '../config/heroLooks.js';
import { M, PI, V } from '../core/math.js';
import { atlas } from './heroTexture.js';
import { CLEAR, idle, stopMove } from './idle.js';
import { leap, tumble } from './jumps.js';
import { Shape } from '../render/Shape.js';
import { furGeo, furMat, realMat, stone } from '../render/materials.js';

/* ---- rig: joints with one mesh each ---- */
const rigCache = {};

function heroParts(h, mix) {
  const L = 1,
    key = h.id + mix;
  if (rigCache[key]) return rigCache[key];
  const J = {},
    j = (n, parent, x, y, z) => (J[n] = { parent, at: [x, y, z], s: new Shape(L, mix) }).s,
    D = true,
    R = false;
  const { id, w, d, hw, hd } = h,
    owl = id === 'owl',
    bird = owl || id === 'penguin',
    hip = 0.6,
    face = hd * 0.9;
  const body = j('body', null, 0, hip, 0);
  body.loft(
    [
      [-0.08, w * 0.7, d * 0.7],
      [0.03, w, d],
      [0.2, w * 1.02, d * 1.04],
      [0.36, w * 0.92, d * 0.9],
      [0.48, w * 0.62, d * 0.64],
      [0.54, w * 0.4, d * 0.42],
    ],
    'torso',
  );
  const head = j('head', 'body', 0, 0.5, 0);
  head.loft(
    [
      [-0.03, hw * 0.55, hd * 0.55],
      [0.05, hw * 0.88, hd * 0.86],
      [0.19, hw * 1.02, hd],
      [0.33, hw * 0.96, hd * 0.96],
      [0.45, hw * 0.7, hd * 0.72],
      [0.52, hw * 0.25, hd * 0.28],
    ],
    'head',
  );
  if (!L) for (const k of [-1, 1]) head.ball(k * hw * 0.45, 0.26, hd * 0.88, 0.04, 0.06, 0.03, 'black');
  if (id === 'frog')
    for (const k of [-1, 1]) {
      head.ball(k * 0.2, 0.5, 0.06, 0.115, 0.115, 0.11, 'fur');
      if (mix) {
        head.ball(k * 0.205, 0.53, 0.115, 0.078, 0.078, 0.078, 'eye', [-0.05, k * 0.22, 0]);
        head.ball(k * 0.205, 0.575, 0.105, 0.1, 0.055, 0.095, 'paw', [0.25, k * 0.2, -k * 0.16]);
      }
    }
  else if (mix && id !== 'mole')
    for (const k of [-1, 1]) {
      const u = (owl ? 0.1 : id === 'bear' ? 0.085 : 0.1) * k * 2 * PI,
        e = owl ? 0.076 : 0.05,
        ex = Math.sin(u) * hw * 0.93,
        ez = Math.cos(u) * hd * 0.9;
      head.ball(ex, 0.245, ez, e, e, e, 'eye', [0, u * 0.55, 0]);
      head.ball(ex * 1.02, 0.245 + e * 0.62, ez - 0.004, e * 1.22, e * 0.72, e * 1.16, 'paw', [
        0.12,
        u * 0.6,
        k * (id === 'bear' ? -0.1 : -0.26),
      ]);
    }
  const mz = {
    fox: [
      [0, 0.15, 0.11],
      [0.12, 0.1, 0.075],
      [0.24, 0.045, 0.04],
    ],
    bear: [
      [0, 0.15, 0.12],
      [0.1, 0.13, 0.1],
      [0.16, 0.08, 0.06],
    ],
    otter: [
      [0, 0.17, 0.11],
      [0.07, 0.15, 0.1],
      [0.12, 0.08, 0.06],
    ],
    owl: [
      [0, 0.055, 0.07],
      [0.08, 0.045, 0.05, 0.015],
      [0.16, 0.008, 0.01, 0.06],
    ],
    hare: [
      [0, 0.11, 0.09],
      [0.07, 0.1, 0.08],
      [0.12, 0.05, 0.04],
    ],
    coon: [
      [0, 0.13, 0.1],
      [0.12, 0.08, 0.065],
      [0.19, 0.04, 0.035],
    ],
    frog: [
      [-0.04, 0.24, 0.085],
      [0.03, 0.2, 0.07],
      [0.06, 0.1, 0.035],
    ],
    badger: [
      [0, 0.135, 0.105],
      [0.13, 0.09, 0.075],
      [0.21, 0.055, 0.045],
    ],
    hog: [
      [0, 0.115, 0.095],
      [0.13, 0.065, 0.055],
      [0.22, 0.03, 0.028],
    ],
    squirrel: [
      [0, 0.1, 0.075],
      [0.06, 0.075, 0.058],
      [0.1, 0.045, 0.035],
    ],
    penguin: [
      [0, 0.085, 0.055],
      [0.11, 0.055, 0.038],
      [0.21, 0.01, 0.012],
    ],
    mole: [
      [0, 0.12, 0.09],
      [0.13, 0.075, 0.06],
      [0.24, 0.05, 0.045],
    ],
  }[id];
  head.loft(mz, 'muzzle', M(0, 0.13, face, PI / 2));
  const tip = mz[2][0];
  if (id === 'mole') head.ball(0, 0.145, face + tip + 0.01, 0.062, 0.052, 0.045, 'paw');
  else if (!bird && id !== 'frog') head.ball(0, 0.16, face + tip, 0.042, 0.034, 0.03, 'black');
  if ((id === 'hare' || id === 'squirrel') && D) head.box(0, 0.055, face + 0.08, 0.055, 0.07, 0.02, 'white');
  for (const k of [-1, 1]) {
    if (id === 'fox')
      head.loft(
        [
          [0, 0.11, 0.055],
          [0.14, 0.085, 0.04],
          [0.32, 0.008, 0.008],
        ],
        'ear',
        M(k * 0.17, 0.41, -0.01, -0.1, -k * 0.25, -k * 0.22),
      );
    if (id === 'bear') head.ball(k * 0.27, 0.45, -0.02, 0.11, 0.11, 0.055, 'ear');
    if (id === 'otter') head.ball(k * 0.27, 0.33, -0.05, 0.055, 0.06, 0.035, 'ear');
    if (id === 'badger') head.ball(k * 0.25, 0.42, -0.04, 0.08, 0.08, 0.04, 'ear');
    if (id === 'hog') head.ball(k * 0.235, 0.37, 0.04, 0.07, 0.075, 0.035, 'ear', [0, k * 0.5, 0]);
    if (id === 'squirrel') {
      head.ball(k * 0.235, 0.42, -0.01, 0.085, 0.1, 0.04, 'ear', [0, k * 0.35, -k * 0.3]);
      head.loft(
        [
          [0, 0.04, 0.025],
          [0.05, 0.028, 0.018],
          [0.11, 0.002, 0.002],
        ],
        'fur',
        M(k * 0.255, 0.49, -0.01, -0.15, 0, -k * 0.3),
        6,
      );
      head.ball(k * 0.15, 0.09, hd * 0.72, 0.115, 0.095, 0.1, 'fur');
    }
    if (id === 'owl')
      head.loft(
        [
          [0, 0.07, 0.05],
          [0.1, 0.05, 0.035],
          [0.2, 0.005, 0.005],
        ],
        'feather',
        M(k * 0.24, 0.4, 0.04, 0, 0, -k * 0.7),
      );
    if (id === 'hare')
      head.loft(
        [
          [0, 0.05, 0.035],
          [0.2, 0.085, 0.035, -0.02],
          [0.42, 0.075, 0.03, -0.07],
          [0.6, 0.01, 0.01, -0.13],
        ],
        'ear',
        M(k * 0.1, 0.45, -0.03, -0.05, -k * 0.2, -k * 0.16),
      );
    if (id === 'coon')
      head.loft(
        [
          [0, 0.1, 0.05],
          [0.1, 0.085, 0.045],
          [0.19, 0.03, 0.02],
        ],
        'ear',
        M(k * 0.22, 0.4, -0.01, 0, 0, -k * 0.35),
      );
    if (D && ['fox', 'coon'].includes(id))
      head.loft(
        [
          [0, 0.07, 0.06],
          [0.08, 0.05, 0.04],
          [0.17, 0.005, 0.005],
        ],
        id === 'fox' ? 'white' : 'fur',
        M(k * hw * 0.82, 0.1, 0.05, 0.2, 0, -k * 1.9),
        6,
      );
    if (R)
      for (let i = 0; i < 3; i++) {
        if (['fox', 'otter', 'coon', 'hare'].includes(id))
          head.box(k * (0.16 + i * 0.01), 0.12 - i * 0.02, face + 0.07, 0.2, 0.004, 0.004, 'black', [
            0,
            k * -0.3,
            k * (0.15 - i * 0.15),
          ]);
      }
  }
  /* arms and legs */
  for (const k of [-1, 1]) {
    const s = k < 0 ? 'L' : 'R',
      a = j('arm' + s, 'body', k * (w * 0.78), 0.41, 0),
      f = j('fore' + s, 'arm' + s, k * 0.03, -0.23, 0),
      t = id === 'bear' ? 1.35 : 1;
    if (id === 'penguin') {
      a.loft(
        [
          [-0.25, 0.06, 0.11],
          [-0.1, 0.075, 0.12],
          [0.05, 0.055, 0.08],
        ],
        'sleeve',
      );
      f.loft(
        [
          [-0.02, 0.078, 0.125],
          [0.04, 0.075, 0.12],
        ],
        'white',
      );
      f.loft(
        [
          [-0.3, 0.012, 0.035, 0.02],
          [-0.18, 0.035, 0.085, 0.02],
          [0.02, 0.05, 0.1],
        ],
        'fur',
      );
    } else if (owl) {
      a.loft(
        [
          [-0.27, 0.06, 0.15],
          [-0.1, 0.07, 0.15],
          [0.04, 0.06, 0.08],
        ],
        'feather',
      );
      f.loft(
        [
          [-0.34, 0.01, 0.03, -0.08],
          [-0.2, 0.035, 0.13, -0.03],
          [0.03, 0.055, 0.15],
        ],
        'feather',
      );
    } else {
      a.loft(
        [
          [-0.25, 0.062 * t, 0.062 * t],
          [-0.12, 0.072 * t, 0.07 * t],
          [0.0, 0.08 * t, 0.078 * t],
          [0.06, 0.045 * t, 0.045 * t],
        ],
        'sleeve',
      );
      f.loft(
        [
          [-0.19, 0.058 * t, 0.056 * t],
          [-0.08, 0.066 * t, 0.064 * t],
          [0.02, 0.06 * t, 0.06 * t],
        ],
        ['bear', 'coon', 'badger', 'mole'].includes(id) ? 'fur' : 'sleeve',
      );
      const pw = id === 'mole' ? 1.35 : t;
      f.ball(0, -0.25, 0.01, 0.078 * pw, 0.08 * pw, 0.08 * pw, 'paw');
      if (id === 'mole')
        for (let i = -1; i < 2; i++)
          f.loft(
            [
              [0, 0.02, 0.02],
              [0.09, 0.003, 0.003],
            ],
            'white',
            M(i * 0.05, -0.33, 0.05, 2.6),
            5,
          );
      if (D) {
        f.ball(-k * 0.06 * t, -0.24, 0.05, 0.032, 0.045, 0.032, 'paw');
        f.loft(
          [
            [-0.03, 0.074 * t, 0.072 * t],
            [0.03, 0.074 * t, 0.072 * t],
          ],
          ['bear', 'coon', 'badger', 'mole'].includes(id) ? 'sleeve' : 'leather',
          M(0, ['bear', 'coon', 'badger', 'mole'].includes(id) ? -0.02 : -0.16, 0),
        );
      }
      if (R)
        for (let i = 0; i < 3; i++)
          f.ball(k * 0.045 - k * i * 0.04, -0.315, 0.035, 0.024, 0.035, 0.028, 'paw');
    }
    const g = j('leg' + s, null, k * w * 0.52, hip - 0.02, 0),
      q = j('shin' + s, 'leg' + s, 0, -0.27, 0),
      lt = { bear: 1.4, badger: 1.25, penguin: 1.25 }[id] || 1;
    g.loft(
      [
        [-0.28, 0.075 * lt, 0.075 * lt],
        [-0.12, 0.092 * lt, 0.092 * lt],
        [0.04, 0.1 * lt, 0.1 * lt],
      ],
      owl ? 'feather' : 'pants',
    );
    q.loft(
      [
        [-0.16, 0.06 * lt, 0.06 * lt],
        [0.02, 0.075 * lt, 0.075 * lt],
      ],
      'pants',
    );
    if (owl)
      for (const o of [-0.4, 0, 0.4])
        q.loft(
          [
            [0, 0.03, 0.025],
            [0.17, 0.012, 0.012],
          ],
          'boot',
          M(0, -0.27, 0.0, PI / 2, 0, 0).multiply(M(0, 0, 0, 0, 0, -o)),
          5,
        );
    const fl = id === 'hare' ? 1.35 : 1;
    if (id === 'penguin') {
      q.loft(
        [
          [-0.29, 0.05, 0.05],
          [-0.12, 0.055, 0.055],
          [0.04, 0.09, 0.09],
        ],
        'muzzle',
      );
      q.ball(0, -0.285, 0.07, 0.1, 0.045, 0.16, 'muzzle');
      for (const o of [-1, 0, 1]) q.ball(o * 0.06, -0.295, 0.2, 0.035, 0.03, 0.05, 'muzzle');
    }
    if (!bird) {
      /* the boot and its sole are round below, because they are seen from there when a hero lies, swims or turns over */ q.loft(
        [
          [-0.324, 0.05 * lt, 0.072 * lt * fl, 0.045 * fl],
          [-0.316, 0.078 * lt, 0.104 * lt * fl, 0.045 * fl],
          [-0.295, 0.093 * lt, 0.121 * lt * fl, 0.045 * fl],
          [-0.24, 0.095 * lt, 0.12 * lt * fl, 0.045 * fl],
          [-0.17, 0.075 * lt, 0.078 * lt, 0.005],
          [-0.07, 0.082 * lt, 0.082 * lt],
        ],
        'boot',
      );
      if (D)
        q.loft(
          [
            [-0.329, 0.046 * lt, 0.066 * lt * fl, 0.045 * fl],
            [-0.323, 0.076 * lt, 0.102 * lt * fl, 0.045 * fl],
            [-0.31, 0.092 * lt, 0.12 * lt * fl, 0.045 * fl],
            [-0.299, 0.096 * lt, 0.124 * lt * fl, 0.045 * fl],
          ],
          'black',
        );
      if (D)
        q.loft(
          [
            [-0.025, 0.092 * lt, 0.092 * lt],
            [0.025, 0.092 * lt, 0.092 * lt],
          ],
          'leather',
          M(0, -0.08, 0),
        );
    }
  }
  /* tail */
  const tail = j('tail', 'body', 0, 0.02, -d * 0.85);
  const tl = {
    fox: [
      [0, 0.05, 0.05],
      [0.16, 0.12, 0.12, 0.02],
      [0.38, 0.17, 0.17, 0.1],
      [0.6, 0.13, 0.13, 0.24],
      [0.8, 0.01, 0.01, 0.4],
    ],
    coon: [
      [0, 0.06, 0.06],
      [0.2, 0.12, 0.12, 0.03],
      [0.45, 0.13, 0.13, 0.12],
      [0.65, 0.09, 0.09, 0.24],
      [0.75, 0.01, 0.01, 0.3],
    ],
    otter: [
      [0, 0.12, 0.09],
      [0.25, 0.1, 0.07, -0.02],
      [0.5, 0.065, 0.045, -0.02],
      [0.72, 0.01, 0.01, 0.02],
    ],
    badger: [
      [0, 0.08, 0.07],
      [0.16, 0.1, 0.08, 0.02],
      [0.32, 0.02, 0.02, 0.05],
    ],
  }[id];
  if (id === 'squirrel')
    tail.loft(
      [
        [-0.04, 0.05, 0.05, 0.02],
        [0.08, 0.11, 0.11, -0.15],
        [0.28, 0.16, 0.16, -0.24],
        [0.52, 0.19, 0.18, -0.28],
        [0.78, 0.2, 0.18, -0.31],
        [0.96, 0.18, 0.17, -0.39],
        [1.06, 0.13, 0.13, -0.5],
        [1.11, 0.03, 0.03, -0.58],
      ],
      'tail',
    );
  else if (id === 'mole')
    tail.loft(
      [
        [0, 0.035, 0.035],
        [0.16, 0.022, 0.022],
        [0.3, 0.006, 0.006],
      ],
      'paw',
      M(0, 0, 0, -PI / 2 - 0.3),
    );
  else if (id === 'penguin')
    tail.loft(
      [
        [0, 0.09, 0.04],
        [0.14, 0.06, 0.03],
        [0.24, 0.01, 0.01],
      ],
      'fur',
      M(0, -0.02, 0, -2.2),
    );
  else if (id === 'frog') {
    /* no tail */
  } else if (tl) tail.loft(tl, 'tail', M(0, 0, 0, -PI / 2 - (id === 'otter' ? 0.45 : -0.1)));
  else if (owl)
    for (const k of [-1, 0, 1])
      tail.loft(
        [
          [0, 0.05, 0.02],
          [0.16, 0.06, 0.02],
          [0.28, 0.01, 0.01],
        ],
        'feather',
        M(0, 0.02, 0, -2.5, 0, k * 0.35),
        6,
      );
  else tail.ball(0, 0.04, -0.04, 0.09, 0.09, 0.09, 'tail');
  if (!D) return (rigCache[key] = finish(J, h, mix));

  /* outfits and gear, from the Megabonk-like level up */
  const hand = J.foreR.s,
    off = J.foreL.s,
    belt = () => {
      for (const k of [-1, 1])
        body.box(k * w * 0.82, 0.03, d * 0.62, 0.1, 0.12, 0.07, 'leather', [0, k * 0.75, 0]);
    };
  const pole = (s, y0, y1, r, c = 'wood') =>
    s.loft(
      [
        [y0, r, r],
        [y1, r, r],
      ],
      c,
      M(0, -0.25, 0.06, PI / 2),
      6,
    );
  const skirt = (cell, flare, len) =>
    body.loft(
      [
        [-len, w * flare, d * flare * 1.1],
        [-0.05, w * 1.12, d * 1.14],
        [0.06, w * 1.04, d * 1.07],
      ],
      cell,
    );
  if (id === 'fox') {
    belt();
    body.loft(
      [
        [0.4, w * 0.98, d * 1.05],
        [0.46, w * 1.05, d * 1.18],
        [0.53, w * 0.8, d * 0.9],
      ],
      'cloth',
    );
    body.box(0.1, 0.3, d * 1.05, 0.08, 0.3, 0.025, 'cloth', [-0.12, 0, 0.12]);
    body.loft(
      [
        [-0.22, w * 1.35, 0.025, -0.1],
        [0.1, w * 1.2, 0.03, -0.03],
        [0.42, w * 0.85, 0.035, 0.04],
      ],
      'cloth2',
      M(0, 0.04, -d * 1.12),
    );
    const q = M(0.1, 0.24, -d * 1.55, 0.1, 0, -0.45);
    body.loft(
      [
        [-0.22, 0.055, 0.055],
        [0.18, 0.075, 0.075],
      ],
      'leather',
      q,
      7,
    );
    for (let i = 0; i < (R ? 5 : 3); i++) {
      const o = (i - 1) * 0.035;
      body.loft(
        [
          [0.1, 0.007, 0.007],
          [0.3, 0.007, 0.007],
        ],
        'wood',
        q.clone().multiply(M(o, 0, (i % 2) * 0.03)),
        4,
      );
      body.box(0, 0, 0, 0.001, 0.001, 0.001, 'white');
      body.loft(
        [
          [0.27, 0.004, 0.025],
          [0.36, 0.004, 0.03],
        ],
        'white',
        q.clone().multiply(M(o, 0, (i % 2) * 0.03)),
        4,
      );
    }
    for (let i = -4; i < 4; i++) {
      const a = i * 0.24 + 0.12;
      off.box(
        0,
        -0.25 + Math.sin(a) * 0.52,
        0.09 + Math.cos(a) * 0.52 - 0.42,
        0.035,
        0.135,
        0.045,
        i === 0 || i === -1 ? 'leather' : 'wood',
        [-a, 0, 0],
      );
    }
    off.box(0, -0.25, -0.0, 0.008, 0.86, 0.008, 'white');
  }
  if (id === 'bear') {
    head.loft(
      [
        [0.33, hw * 1.05, hd * 1.06],
        [0.43, hw * 1.04, hd * 1.05],
        [0.55, hw * 0.72, hd * 0.75],
        [0.62, hw * 0.2, hd * 0.2],
      ],
      'cloth',
    );
    head.loft(
      [
        [0.32, hw * 1.12, hd * 1.13],
        [0.4, hw * 1.1, hd * 1.11],
      ],
      'cloth2',
    );
    head.ball(0, 0.65, 0, 0.075, 0.07, 0.075, 'white');
    pole(hand, -0.55, 0.75, 0.03);
    const bl = [0.0, -0.25, 0.06];
    {
      hand.loft(
        [
          [0, 0.05, 0.1],
          [0.14, 0.035, 0.15],
          [0.27, 0.008, 0.24],
        ],
        'metal',
        M(0, bl[1] - 0.02, bl[2] + 0.62, 0, 0, 0).multiply(M(0, 0, 0, PI)),
        6,
      );
      hand.box(0, bl[1] + 0.06, bl[2] + 0.62, 0.09, 0.13, 0.17, 'metal');
    }
    belt();
    if (R) {
      body.box(0, 0.3, d * 1.02, 0.1, 0.1, 0.02, 'gold', [0, 0, 0.78]);
    }
  }
  if (id === 'otter') {
    skirt('cloth', 1.45, 0.26);
    body.loft(
      [
        [0.42, w * 0.85, d * 0.95],
        [0.5, w * 0.95, d * 1.08],
        [0.55, w * 0.7, d * 0.8],
      ],
      'cloth2',
    );
    head.loft(
      [
        [0.31, hw * 1.55, hd * 1.6, -0.05],
        [0.35, hw * 1.12, hd * 1.14, -0.02],
        [0.36, hw * 1.05, hd * 1.08],
        [0.5, hw * 0.85, hd * 0.88],
        [0.58, hw * 0.3, hd * 0.3],
      ],
      'cloth',
    );
    head.loft(
      [
        [0.36, hw * 1.1, hd * 1.12],
        [0.41, hw * 1.08, hd * 1.1],
      ],
      'cloth2',
    );
    belt();
    body.loft(
      [
        [-0.13, 0.07, 0.06],
        [-0.06, 0.12, 0.1],
        [0.04, 0.115, 0.095],
        [0.06, 0.125, 0.105],
      ],
      'leather',
      M(-w * 1.05, -0.02, 0.06),
      9,
    );
    if (R)
      for (let i = 0; i < 4; i++)
        body.loft(
          [
            [-0.015, 0.1, 0.1],
            [0.015, 0.1, 0.1],
          ],
          'wood',
          M(w * 1.05, -0.05 + i * 0.03, 0, 0, 0, 0.2),
          9,
        );
  }
  if (id === 'owl') {
    skirt('cloth2', 1.55, 0.32);
    body.loft(
      [
        [0.4, w * 0.95, d * 1.02],
        [0.5, w * 1.08, d * 1.18],
        [0.57, w * 0.7, d * 0.8],
      ],
      'cloth',
    );
    head.loft(
      [
        [0.4, hw * 1.65, hd * 1.7],
        [0.43, hw * 1.1, hd * 1.12],
        [0.44, hw * 0.92, hd * 0.95],
        [0.66, hw * 0.55, hd * 0.58, -0.05],
        [0.86, hw * 0.3, hd * 0.3, -0.16],
        [1.0, 0.01, 0.01, -0.32],
      ],
      'cloth2',
    );
    head.loft(
      [
        [0.44, hw * 0.97, hd * 1],
        [0.51, hw * 0.88, hd * 0.92],
      ],
      'gold',
    );
    head.box(0, 0.475, hd * 0.97, 0.1, 0.1, 0.03, 'glow');
    pole(hand, -0.55, 0.65, 0.025);
    hand.loft(
      [
        [-0.14, 0.01, 0.01],
        [0, 0.085, 0.085],
        [0.18, 0.01, 0.01],
      ],
      'glow',
      M(0, -0.25, 0.84, PI / 2),
      5,
    );
    for (const k of [-1, 1]) hand.box(k * 0.08, -0.25, 0.78, 0.03, 0.03, 0.2, 'gold', [0, k * 0.5, 0]);
  }
  if (id === 'hare') {
    body.loft(
      [
        [0.42, w * 0.98, d * 1.05],
        [0.48, w * 1.08, d * 1.2],
        [0.54, w * 0.8, d * 0.92],
      ],
      'cloth',
    );
    body.box(-w * 1.15, 0.0, 0.02, 0.12, 0.2, 0.22, 'leather');
    body.box(-w * 1.15 - 0.065, 0.0, 0.02, 0.01, 0.11, 0.035, 'white');
    body.box(-w * 1.15 - 0.065, 0.0, 0.02, 0.01, 0.035, 0.11, 'white');
    body.box(0, 0.22, d * 1.04, 0.035, 0.52, 0.02, 'leather', [0, 0, 0.75]);
    pole(hand, -0.5, 0.7, 0.022);
    hand.box(0, -0.25, 0.78, 0.028, 0.028, 0.1, 'gold');
    hand.loft(
      [
        [-0.1, 0.06, 0.06],
        [-0.05, 0.08, 0.08],
        [0.06, 0.08, 0.08],
        [0.12, 0.03, 0.03],
      ],
      'glow',
      M(0, -0.42, 0.74),
      6,
    );
    hand.loft(
      [
        [-0.02, 0.095, 0.095],
        [0.02, 0.095, 0.095],
      ],
      'gold',
      M(0, -0.33, 0.74),
      6,
    );
    hand.loft(
      [
        [-0.02, 0.085, 0.085],
        [0.02, 0.085, 0.085],
      ],
      'gold',
      M(0, -0.52, 0.74),
      6,
    );
    for (const k of [-1, 1])
      body.ball(k * 0.08, 0.54, d * 0.9, 0.045, 0.035, 0.035, k < 0 ? 'white' : 'gold');
  }
  if (id === 'coon') {
    belt();
    head.loft(
      [
        [0.36, hw * 1.03, hd * 1.05],
        [0.42, hw * 0.92, hd * 0.95],
      ],
      'leather',
    );
    for (const k of [-1, 1]) {
      head.loft(
        [
          [0, 0.085, 0.085],
          [0.06, 0.08, 0.08],
        ],
        'gold',
        M(k * 0.095, 0.39, hd * 0.86, PI / 2 - 0.35),
        8,
      );
      head.loft(
        [
          [0.055, 0.06, 0.06],
          [0.066, 0.055, 0.055],
        ],
        'glow',
        M(k * 0.095, 0.39, hd * 0.86, PI / 2 - 0.35),
        8,
      );
    }
    body.box(0, 0.24, -d * 1.55, 0.4, 0.42, 0.22, 'leather');
    body.box(0, 0.4, -d * 1.55, 0.43, 0.09, 0.25, 'cloth');
    body.loft(
      [
        [-0.2, 0.065, 0.065],
        [0.46, 0.065, 0.065],
        [0.5, 0.09, 0.09],
        [0.55, 0.09, 0.09],
      ],
      'metal',
      M(0.17, 0.42, -d * 1.6),
      7,
    );
    hand.loft(
      [
        [-0.22, 0.1, 0.1],
        [-0.12, 0.13, 0.13],
        [0.4, 0.105, 0.105],
        [0.44, 0.14, 0.14],
        [0.52, 0.14, 0.14],
      ],
      'metal',
      M(0, -0.25, 0.08, PI / 2),
    );
    hand.loft(
      [
        [0.0, 0.112, 0.112],
        [0.03, 0.112, 0.112],
      ],
      'black',
      M(0, -0.25, 0.58, PI / 2),
    );
    hand.box(0, -0.13, 0.02, 0.05, 0.1, 0.1, 'wood');
    for (const z of [0.02, 0.3])
      hand.loft(
        [
          [-0.02, 0.135, 0.135],
          [0.02, 0.135, 0.135],
        ],
        'gold',
        M(0, -0.25, z + 0.08, PI / 2),
      );
  }
  /* a cone that points away from the body */
  const spike = (s, x, y, z, dx, dy, dz, r, l) =>
    s.loft(
      [
        [0, r, r],
        [l, 0.003, 0.003],
      ],
      'tail',
      new THREE.Matrix4().compose(
        V(x, y, z),
        new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(dx, dy, dz).normalize()),
        V(1, 1, 1),
      ),
      5,
    );
  if (id === 'frog') {
    body.loft(
      [
        [0.39, w * 1.02, d * 1.08],
        [0.45, w * 1.16, d * 1.3],
        [0.52, w * 0.8, d * 0.95],
      ],
      'cloth',
    );
    body.ball(0, 0.4, d * 1.2, 0.05, 0.045, 0.04, 'cloth2');
    for (const k of [-1, 1])
      body.box(k * 0.05, 0.3, d * 1.17, 0.06, 0.17, 0.025, 'cloth', [-0.1, 0, k * 0.28]);
    belt();
    const cap = M(0.01, 0.5, -0.05, -0.12, 0, -0.1);
    head.loft(
      [
        [0, 0.1, 0.1],
        [0.05, 0.105, 0.105],
      ],
      'cloth2',
      cap,
    );
    head.loft(
      [
        [0.045, 0.15, 0.15],
        [0.1, 0.155, 0.155],
        [0.13, 0.1, 0.1],
      ],
      'white',
      cap,
    );
    head.ball(0.03, 0.64, -0.06, 0.03, 0.025, 0.03, 'cloth');
    for (let i = 0; i < 3; i++)
      body.loft(
        [
          [-0.018, 0.115 - i * 0.012, 0.115 - i * 0.012],
          [0.018, 0.115 - i * 0.012, 0.115 - i * 0.012],
        ],
        'wood',
        M(-w * 1.12, -0.06 + i * 0.036, 0.02, 0, 0, 0.12),
        9,
      );
    hand.loft(
      [
        [-0.14, 0.034, 0.034],
        [0.16, 0.03, 0.03],
      ],
      'leather',
      M(0, -0.25, 0.06, PI / 2),
      7,
    );
    for (const z of [-0.13, 0.15])
      hand.loft(
        [
          [-0.015, 0.042, 0.042],
          [0.015, 0.042, 0.042],
        ],
        'gold',
        M(0, -0.25, 0.06 + z, PI / 2),
        7,
      );
    {
      const at = (u) =>
          V(Math.sin(u * 5) * 0.1 * u, -0.25 + Math.sin(u * PI * 1.15) * 0.16 - u * u * 0.34, 0.2 + u * 0.62),
        up = V(0, 1, 0);
      for (let i = 0; i < 11; i++) {
        const a = at(i / 11),
          b = at((i + 1) / 11),
          D = b.clone().sub(a),
          l = D.length(),
          r = 0.024 - i * 0.0013;
        hand.loft(
          [
            [-0.006, r, r],
            [l + 0.006, r * 0.95, r * 0.95],
          ],
          'wood',
          new THREE.Matrix4().compose(
            a,
            new THREE.Quaternion().setFromUnitVectors(up, D.normalize()),
            V(1, 1, 1),
          ),
          5,
        );
      }
    }
  }
  if (id === 'badger') {
    body.box(0, 0.13, d * 1.06, w * 1.25, 0.5, 0.035, 'leather', [-0.03, 0, 0]);
    body.box(0, -0.02, d * 1.1, w * 0.7, 0.13, 0.025, 'leather', [-0.03, 0, 0]);
    for (const k of [-1, 1])
      body.box(k * w * 0.42, 0.42, d * 0.72, 0.05, 0.2, 0.03, 'leather', [-0.75, 0, k * 0.1]);
    skirt('cloth2', 1.1, 0.1);
    head.loft(
      [
        [0.33, hw * 1.03, hd * 1.05],
        [0.42, hw * 0.94, hd * 0.96],
      ],
      'cloth',
    );
    head.ball(0.02, 0.37, -hd * 1.04, 0.05, 0.045, 0.04, 'cloth');
    for (const k of [-1, 1])
      head.box(k * 0.06, 0.29, -hd * 1.1, 0.06, 0.16, 0.02, 'cloth', [0.25, 0, k * 0.4]);
    pole(hand, -0.45, 0.72, 0.032);
    hand.box(0, -0.25, 0.74, 0.19, 0.46, 0.19, 'metal');
    for (const k of [-1, 1]) {
      hand.box(0, -0.25 + k * 0.2, 0.74, 0.23, 0.09, 0.23, 'metal');
      hand.box(0, -0.25 + k * 0.125, 0.74, 0.21, 0.03, 0.21, 'gold');
    }
    hand.loft(
      [
        [-0.47, 0.045, 0.045],
        [-0.4, 0.045, 0.045],
      ],
      'gold',
      M(0, -0.25, 0.06, PI / 2),
      7,
    );
    body.box(-w * 0.95, 0.0, 0.05, 0.05, 0.22, 0.05, 'metal', [0, 0, 0.1]);
    body.box(-w * 0.95, -0.12, 0.05, 0.04, 0.12, 0.04, 'wood', [0, 0, 0.1]);
  }
  if (id === 'hog') {
    for (let j = 0; j < 5; j++) {
      const y = [0.1, 0.22, 0.34, 0.44, 0.5][j],
        q = [1, 1.02, 0.95, 0.72, 0.4][j],
        n = [7, 8, 8, 7, 4][j];
      for (let i = 0; i < n; i++) {
        const a = PI + ((i + (j % 2) * 0.5) / (n - 0.5) - 0.5) * (j > 2 ? 4.6 : 3.7),
          sx = Math.sin(a),
          cz = Math.cos(a);
        spike(
          head,
          sx * hw * q * 0.92,
          y,
          cz * hd * q * 0.92,
          sx,
          0.15 + j * 0.22,
          cz - 0.25,
          0.05,
          0.2 + (i % 2) * 0.04,
        );
      }
    }
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 5; i++) {
        const a = PI + ((i + (j % 2) * 0.5) / 4.5 - 0.5) * 2.3,
          sx = Math.sin(a),
          cz = Math.cos(a);
        spike(body, sx * w * 0.88, 0.06 + j * 0.11, cz * d * 0.88, sx, 0.35, cz - 0.2, 0.048, 0.2);
      }
    skirt('cloth2', 1.4, 0.24);
    belt();
    body.loft(
      [
        [0.42, w * 0.82, d * 0.9],
        [0.47, w * 1.08, d * 1.22],
        [0.53, w * 0.8, d * 0.92],
      ],
      'white',
    );
    body.box(0, 0.38, d * 1.12, 0.1, 0.13, 0.03, 'white', [-0.12, 0, 0]);
    hand.loft(
      [
        [-0.12, 0.024, 0.024],
        [0.06, 0.024, 0.024],
      ],
      'leather',
      M(0, -0.25, 0.06, PI / 2),
      6,
    );
    hand.ball(0, -0.25, -0.08, 0.035, 0.035, 0.035, 'gold');
    hand.loft(
      [
        [0, 0.1, 0.1],
        [0.03, 0.085, 0.085],
        [0.05, 0.03, 0.03],
      ],
      'gold',
      M(0, -0.25, 0.12, PI / 2),
      9,
    );
    hand.loft(
      [
        [0.1, 0.014, 0.014],
        [0.85, 0.004, 0.004],
      ],
      'metal',
      M(0, -0.25, 0.06, PI / 2),
      5,
    );
  }
  if (id === 'squirrel') {
    belt();
    body.loft(
      [
        [0.42, w * 0.95, d * 1.02],
        [0.48, w * 1.06, d * 1.2],
        [0.54, w * 0.8, d * 0.92],
      ],
      'gold',
    );
    skirt('cloth', 1.22, 0.1);
    head.loft(
      [
        [0.37, hw * 1.0, hd * 1.02],
        [0.43, hw * 1.02, hd * 1.04],
        [0.5, hw * 0.92, hd * 0.95],
        [0.56, hw * 0.5, hd * 0.52],
      ],
      'cloth',
    );
    head.loft(
      [
        [0.355, hw * 1.03, hd * 1.05],
        [0.4, hw * 1.03, hd * 1.05],
      ],
      'cloth2',
    );
    head.loft(
      [
        [-0.012, 0.19, 0.12],
        [0.012, 0.18, 0.11],
      ],
      'black',
      M(0, 0.37, hd * 0.98, 0.22),
      10,
    );
    head.box(0, 0.45, hd * 0.99, 0.09, 0.09, 0.03, 'gold', [-0.15, 0, PI / 4]);
    body.box(-w * 1.35, -0.03, 0.02, 0.13, 0.25, 0.3, 'leather');
    body.box(-w * 1.35 - 0.07, 0.05, 0.02, 0.02, 0.13, 0.31, 'leather');
    body.box(-w * 1.35 - 0.085, 0.0, 0.02, 0.015, 0.04, 0.05, 'gold');
    for (const [x, z, r] of [
      [-0.02, -0.06, 0.15],
      [0.02, 0.04, -0.1],
      [0, 0.1, 0.25],
    ])
      body.box(-w * 1.35 + x, 0.13, z, 0.012, 0.13, 0.12, 'white', [r, 0, 0]);
    body.box(0, 0.22, d * 1.06, 0.04, 0.56, 0.02, 'leather', [0, 0, -0.72]);
    body.box(0, 0.22, -d * 1.08, 0.04, 0.56, 0.02, 'leather', [0, 0, 0.72]);
    for (const k of [-1, 1]) {
      const m = M(0, -0.25, 0.1, PI / 2, 0, 0).multiply(M(0, 0, 0, 0, 0, k * 0.95));
      hand.loft(
        [
          [0, 0.075, 0.028],
          [0.28, 0.065, 0.024],
          [0.46, 0.045, 0.018],
          [0.5, 0.01, 0.01],
        ],
        'wood',
        m,
        8,
      );
      hand.loft(
        [
          [0.32, 0.07, 0.032],
          [0.38, 0.066, 0.03],
        ],
        'gold',
        m,
        8,
      );
    }
  }
  if (id === 'penguin') {
    skirt('cloth', 1.3, 0.2);
    body.loft(
      [
        [-0.23, w * 1.36, d * 1.44],
        [-0.17, w * 1.36, d * 1.46],
      ],
      'white',
    );
    belt();
    head.loft(
      [
        [-0.05, hw * 0.95, hd * 0.95, -0.11],
        [0.15, hw * 1.16, hd * 1.08, -0.13],
        [0.36, hw * 1.12, hd * 1.06, -0.13],
        [0.52, hw * 0.72, hd * 0.74, -0.12],
        [0.6, hw * 0.15, hd * 0.15, -0.13],
      ],
      'cloth',
    );
    for (let i = 0; i < 15; i++) {
      const a = -0.55 + (i / 14) * (PI + 1.1);
      head.ball(
        Math.cos(a) * hw * 1.03,
        0.25 + Math.sin(a) * 0.315,
        0.015 + 0.05 * Math.abs(Math.sin(a)),
        0.062,
        0.062,
        0.062,
        'white',
      );
    }
    body.box(0, 0.24, -d * 1.35, 0.34, 0.36, 0.2, 'leather');
    body.loft(
      [
        [-0.22, 0.07, 0.07],
        [0.22, 0.07, 0.07],
      ],
      'cloth2',
      M(0, 0.47, -d * 1.35, 0, 0, PI / 2),
      8,
    );
    {
      const m = M(0, -0.25, 0.1, PI / 2);
      hand.loft(
        [
          [-0.26, 0.022, 0.022, 0.1],
          [-0.12, 0.045, 0.045, 0.02],
          [0.1, 0.075, 0.075, 0],
          [0.34, 0.125, 0.125, -0.07],
          [0.46, 0.17, 0.17, -0.13],
        ],
        'white',
        m,
        9,
      );
      for (const [y, r, z] of [
        [-0.1, 0.054, 0.018],
        [0.12, 0.088, -0.002],
        [0.45, 0.176, -0.125],
      ])
        hand.loft(
          [
            [y - 0.02, r, r, z],
            [y + 0.02, r, r, z],
          ],
          'gold',
          m,
          9,
        );
      hand.loft(
        [
          [0.462, 0.14, 0.14, -0.13],
          [0.47, 0.13, 0.13, -0.13],
        ],
        'glow',
        m,
        9,
      );
    }
  }
  if (id === 'mole') {
    belt();
    head.loft(
      [
        [0.32, hw * 1.32, hd * 1.36],
        [0.345, hw * 1.1, hd * 1.12],
        [0.44, hw * 1.0, hd * 1.02],
        [0.53, hw * 0.7, hd * 0.72],
        [0.57, hw * 0.2, hd * 0.2],
      ],
      'cloth',
    );
    head.box(0, 0.48, 0, 0.06, 0.16, hd * 1.75, 'cloth2');
    {
      const m = M(0, 0.43, hd * 0.98, PI / 2 - 0.15);
      head.loft(
        [
          [0, 0.085, 0.085],
          [0.07, 0.095, 0.095],
        ],
        'metal',
        m,
        10,
      );
      head.loft(
        [
          [0.065, 0.075, 0.075],
          [0.08, 0.065, 0.065],
        ],
        'glow',
        m,
        10,
      );
    }
    for (const k of [-1, 1]) {
      const m = M(k * 0.115, 0.235, hd * 0.9, PI / 2 - 0.05, 0, -k * 0.32);
      head.loft(
        [
          [0, 0.092, 0.092],
          [0.035, 0.092, 0.092],
        ],
        'gold',
        m,
        10,
      );
      head.loft(
        [
          [0.03, 0.078, 0.078],
          [0.045, 0.07, 0.07],
        ],
        'black',
        m,
        10,
      );
    }
    head.box(0, 0.25, hd * 1.02, 0.07, 0.02, 0.02, 'gold');
    for (let i = 0; i < 3; i++) {
      const m = M(-w * 1.02, 0.02, 0.13 - i * 0.085, 0, 0, 0.12);
      body.loft(
        [
          [-0.13, 0.04, 0.04],
          [0.12, 0.04, 0.04],
        ],
        'cloth2',
        m,
        7,
      );
      body.loft(
        [
          [0.12, 0.008, 0.008],
          [0.19, 0.008, 0.008],
        ],
        'white',
        m,
        4,
      );
    }
    {
      const m = M(0.02, 0.22, -d * 1.2, 0, 0, 0.7);
      body.loft(
        [
          [-0.42, 0.026, 0.026],
          [0.4, 0.024, 0.024],
        ],
        'wood',
        m,
        6,
      );
      body.loft(
        [
          [-0.3, 0.008, 0.012],
          [-0.12, 0.035, 0.03],
          [0.12, 0.035, 0.03],
          [0.3, 0.008, 0.012],
        ],
        'metal',
        m.clone().multiply(M(0, 0.38, 0, 0, 0, PI / 2)),
        6,
      );
    }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094,
        m = M(Math.cos(a) * 0.045, -0.27 + Math.sin(a) * 0.045, 0.16, PI / 2);
      hand.loft(
        [
          [-0.16, 0.044, 0.044],
          [0.17, 0.044, 0.044],
        ],
        'cloth2',
        m,
        7,
      );
      hand.loft(
        [
          [0.17, 0.008, 0.008],
          [0.23, 0.008, 0.008],
        ],
        'white',
        m,
        4,
      );
    }
    for (const z of [0.07, 0.25])
      hand.loft(
        [
          [-0.02, 0.1, 0.1],
          [0.02, 0.1, 0.1],
        ],
        'gold',
        M(0, -0.27, z, PI / 2),
        9,
      );
    hand.ball(0, -0.25, 0.42, 0.035, 0.035, 0.04, 'glow');
  }
  if (R)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 2 * PI;
      if (!owl)
        head.loft(
          [
            [0, 0.035, 0.03],
            [0.05, 0.025, 0.02],
            [0.11, 0.003, 0.003],
          ],
          ['fox', 'coon'].includes(id) ? 'white' : 'fur',
          M(
            Math.sin(a) * hw * 0.7,
            0.03,
            Math.cos(a) * hd * 0.7,
            PI - 0.5 * Math.cos(a),
            0,
            0.5 * Math.sin(a),
          ),
          5,
        );
    }
  return (rigCache[key] = finish(J, h, mix));
}

function finish(J, h, mix) {
  let tris = 0;
  const count = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3,
    map = atlas(h, 1, mix),
    names = Object.keys(J),
    layers = { mat: [], real: [], fur: [] },
    add = (layer, g, k) => {
      tris += count(g);
      layers[layer].push(onBone(g, names.indexOf(k)));
    };
  for (const k of names) {
    const s = J[k].s,
      g = s.done();
    if (g.attributes.position.count) add('mat', g, k);
    if (s.real && s.real.i.length) add('real', s.real.done(), k);
    if (s.f.length) add('fur', furGeo(g, s.f), k);
    delete J[k].s;
  }
  const mats = { mat: new THREE.MeshLambertMaterial({ map }) };
  if (mix) {
    const m = realMat(h);
    m.metalness = 1;
    m.metalnessMap = m.roughnessMap;
    mats.real = m;
  }
  if (mix === 2) mats.fur = furMat(map);
  const skins = Object.entries(layers)
    .filter(([, l]) => l.length)
    .map(([k, l]) => ({ g: mergeGeometries(l), m: mats[k], solid: k !== 'fur' }));
  return { J, tris, skins };
}

/* every corner of a part follows one joint completely */
function onBone(g, i) {
  const n = g.attributes.position.count,
    bone = new Uint16Array(n * 4),
    weight = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) {
    bone[k * 4] = i;
    weight[k * 4] = 1;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  return g;
}

/* A hero is drawn in one go per material: the joints are bones, and the parts are one mesh that follows them. */
export function makeHero(id, mix) {
  const h = HEROES.find((x) => x.id === id),
    { J, tris, skins } = heroParts(h, mix),
    root = new THREE.Group(),
    j = {};
  for (const k in J) {
    j[k] = new THREE.Bone();
    j[k].position.set(...J[k].at);
  }
  for (const k in J) (J[k].parent ? j[J[k].parent] : root).add(j[k]);
  const bones = Object.values(j),
    /* the parts are modelled around their joint, so nothing has to be taken back before a bone moves them */
    skeleton = new THREE.Skeleton(
      bones,
      bones.map(() => new THREE.Matrix4()),
    );
  for (const { g, m, solid } of skins) {
    const q = new THREE.SkinnedMesh(g, m);
    q.castShadow = q.receiveShadow = solid;
    q.frustumCulled = false;
    q.bind(skeleton, new THREE.Matrix4());
    root.add(q);
  }
  if (id === 'otter' && j.foreR) {
    const put = (at, size, x, y, z, a) => {
      const m = stone(size);
      m.position.set(x, y, z);
      m.rotation.set(a, a * 2, a);
      at.add(m);
    };
    put(j.foreR, 0.27, 0, -0.29, 0.1, 0.5);
    put(j.body, 0.13, -h.w * 1.05, 0.08, 0.1, 1);
    put(j.body, 0.12, -h.w * 1.05 - 0.05, 0.07, 0.01, 2);
  } // a rock in the paw and two in the pouch
  return { h, root, j, tris, skeleton, t: Math.random() * 9 };
}

/* takes a hero out of the scene and frees what belongs to this one alone */
export function dropHero(r) {
  r.root.removeFromParent();
  r.skeleton.dispose();
}

/* state: idle, run, jump, attack */
export function pose(r, state, dt) {
  const j = r.j,
    heavy = r.h.id === 'bear';
  r.t += dt;
  const k = Math.min(1, dt * 14),
    t = r.t * (heavy ? 9.5 : 12),
    s = Math.sin(t),
    S = { hop: 0, sink: 0, spin: 0, tip: 0, roll: 0, sit: 0, step: 0 };
  const ease = (n, x = 0, y = 0, z = 0) => {
    const q = j[n].rotation;
    q.x += (x - q.x) * k;
    q.y += (y - q.y) * k;
    q.z += (z - q.z) * k;
  };
  const b = Math.sin(r.t * 2.4);
  if (state === 'run') {
    ease('body', 0.22, s * 0.12);
    ease('head', -0.16, -s * 0.1);
    ease('legL', -s * 0.95);
    ease('legR', s * 0.95);
    ease('shinL', 0.35 + Math.max(0, Math.cos(t)) * 1.1);
    ease('shinR', 0.35 + Math.max(0, -Math.cos(t)) * 1.1);
    ease('armL', s * 0.75, 0, -0.2);
    ease('armR', -s * 0.45, 0, 0.2);
    ease('foreL', -0.8);
    ease('foreR', -0.75);
    ease('tail', 0.15 + Math.sin(t * 2) * 0.12, s * 0.3);
  } else if (state === 'climb') {
    ease('body', 0.12);
    ease('head', -0.1);
    ease('legL', -0.9);
    ease('legR', 0.25);
    ease('shinL', 1.2);
    ease('shinR', 0.9);
    ease('armL', -0.4, 0, -1.1);
    ease('armR', -0.4, 0, 1.0);
    ease('foreL', -0.4);
    ease('foreR', -0.5);
    ease('tail', -0.5);
  } else if (state === 'jump') leap(r, dt);
  else if (state === 'cpr') {
    /* kneeling, straight arms, the whole upper body pushes */ const u = r.pump || 0;
    S.sink = 0.4 + u * 0.05;
    ease('body', 0.62 + u * 0.2);
    ease('head', 0.1);
    for (const q of ['L', 'R']) {
      const f = q === 'L' ? 1 : -1;
      ease('leg' + q, -0.45, 0, -f * 0.16);
      ease('shin' + q, 2.05);
      ease('arm' + q, -1.5 - u * 0.12, 0, f * 0.3);
      ease('fore' + q, -0.08 - (1 - u) * 0.16);
    }
    ease('tail', 0.25, Math.sin(r.t * 2) * 0.15);
  } else if (state === 'attack') {
    const p = (r.t * 1.5) % 1,
      a = p < 0.45 ? p / 0.45 : 1 - (p - 0.45) / 0.55,
      sw = p > 0.45 && p < 0.7 ? 1 : 0;
    ease('body', sw * 0.25, -0.5 + a * 0.9);
    ease('head', 0, 0.3 - a * 0.6);
    ease('legL', -0.35);
    ease('legR', 0.3);
    ease('shinL', 0.35);
    ease('shinR', 0.3);
    ease('armR', sw ? -1.1 : -2.3 * a, 0, 0.15);
    ease('foreR', -0.5 - a * 0.4);
    ease('armL', -1.1, 0, -0.1);
    ease('foreL', -0.5);
    ease('tail', 0, Math.sin(r.t * 6) * 0.3);
  } else {
    const P = {
      body: [0, 0, 0],
      head: [b * 0.03, Math.sin(r.t * 0.7) * 0.25, 0],
      legL: [-0.04, 0, -0.05],
      legR: [0.04, 0, 0.05],
      shinL: [0.05, 0, 0],
      shinR: [0.05, 0, 0],
      armL: [b * 0.05, 0, -0.18],
      armR: [-0.35 + b * 0.05, 0, 0.2],
      foreL: [-0.35, 0, 0],
      foreR: [-0.75, 0, 0],
      tail: [b * 0.06, Math.sin(r.t * 1.8) * 0.35, 0],
    };
    idle(r, dt, P, S);
    const fix = r.move && CLEAR[r.h.id]?.[r.move];
    if (fix)
      for (const q of ['L', 'R'])
        if (fix[q]) {
          const [x, z, f] = fix[q];
          P['arm' + q][0] += x;
          P['arm' + q][2] += q === 'L' ? -z : z;
          P['fore' + q][0] += f;
        }
    const bend = Math.acos(
      1 - Math.min(0.5, S.sink / 0.57),
    ); /* knees bend so that the feet stay on the ground */
    for (const k of ['L', 'R']) {
      const f = k === 'L' ? 1 : -1,
        up = Math.max(0, S.step * f);
      P['leg' + k][0] -= bend + up * 0.7;
      P['shin' + k][0] += bend * 2 + up * 0.9;
      if (S.sit) {
        P['leg' + k][0] += (-1.45 - P['leg' + k][0]) * S.sit;
        P['leg' + k][2] -= f * 0.25 * S.sit;
        P['shin' + k][0] *= 1 - S.sit;
      }
    }
    for (const n in P) ease(n, ...P[n]);
  }
  tumble(r, state, dt);
  if (state !== 'idle' && r.move) stopMove(r);
  const breath = state === 'idle' ? b : 0;
  j.body.scale.set(1 + breath * 0.012, 1 + breath * 0.018, 1 + breath * 0.012);
  const G0 = (r.sway ||= { hop: 0, sink: 0, tip: 0, roll: 0 });
  for (const n in G0) G0[n] += ((n === 'sink' ? S.sink + S.sit * 0.5 : S[n]) - G0[n]) * k;
  if (S.spin) r.root.rotation.y += S.spin;
  if (G0.hop > 0.001 || G0.tip > 0.001) r.root.position.y += G0.hop + G0.tip * 0.22;
  if (G0.tip > 0.001) {
    r.root.rotation.order = 'YXZ';
    r.root.rotation.x -= (G0.tip * PI) / 2;
    r.root.rotation.z = G0.roll;
  }
}
