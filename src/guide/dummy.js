import { INK, around, two } from '../config/enemies.js';

const SACK = '#d9b27a',
  SEAM = '#8a5a34',
  STRAW = '#f0cf6a',
  WOOD = '#7a4632';

/* a practice dummy: a sack of straw on a post, with a target on its chest. The parts are written like those of the monsters, see config/enemies.js */
export const DUMMY = [
  ['b', WOOD, 0, 0.05, 0, 0.9, 0.1, 0.16],
  ['b', WOOD, 0, 0.05, 0, 0.16, 0.1, 0.9],
  ['y', '#94603f', 0, 0.3, 0, 0.07, 0.5, 0.07],
  ['y', SACK, 0, 0.72, 0, 0.27, 0.5, 0.23],
  ['s', SACK, 0, 0.94, 0, 0.29, 0.14, 0.24],
  ['y', SEAM, 0, 0.5, 0, 0.285, 0.05, 0.245],
  /* straw that looks out at the bottom and at the hands */
  ...around(7, (a) => [
    ['c', STRAW, Math.sin(a) * 0.17, 0.42, Math.cos(a) * 0.15, 0.07, 0.2, 0.07, Math.PI, 0, 0],
  ]),
  ['y', '#94603f', 0, 0.86, 0, 0.05, 1.15, 0.05, 0, 0, Math.PI / 2],
  ...two((k) => [
    ['y', SACK, k * 0.36, 0.86, 0, 0.09, 0.26, 0.09, 0, 0, Math.PI / 2],
    ['y', SEAM, k * 0.49, 0.86, 0, 0.1, 0.04, 0.1, 0, 0, Math.PI / 2],
    ['c', STRAW, k * 0.56, 0.86, 0, 0.1, 0.14, 0.1, 0, 0, (k * Math.PI) / 2],
  ]),
  /* the target */
  ...[
    ['#fff6e4', 0.2, 0.23],
    ['#e3262e', 0.15, 0.245],
    ['#fff6e4', 0.1, 0.26],
    ['#e3262e', 0.05, 0.275],
  ].map(([c, r, z]) => ['y', c, 0, 0.74, z, r, 0.03, r, Math.PI / 2]),
  /* the head, with two sewn crosses as eyes */
  ['s', SACK, 0, 1.27, 0, 0.22, 0.22, 0.21],
  ['y', SEAM, 0, 1.07, 0, 0.13, 0.05, 0.13],
  ['c', STRAW, 0, 1.52, 0, 0.08, 0.16, 0.08],
  ...two((k) =>
    two((t) => [['b', INK, k * 0.085, 1.3, 0.195, 0.025, 0.1, 0.03, 0, k * 0.35, (t * Math.PI) / 4]]),
  ),
  ['b', INK, 0, 1.19, 0.195, 0.13, 0.02, 0.03],
];
