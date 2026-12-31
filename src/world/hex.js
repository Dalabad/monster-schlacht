import { PI } from '../core/math.js';

export const HX = 3,
  Q3 = Math.sqrt(3),
  STEP = 1.6,
  DIR = [
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
  ];

export const key = (q, r) => (q + 500) * 1000 + r + 500;

// edge i lies between corner i and corner i+1 and faces DIR neighbour EDGE[i] (flat-top hexes)
export const corner = (i) => [Math.cos((i * PI) / 3) * HX, Math.sin((i * PI) / 3) * HX];
