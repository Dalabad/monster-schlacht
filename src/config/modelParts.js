/* what the models of the monsters are built from */
export const INK = '#241c2e';
const PI2 = Math.PI * 2;
export const two = (f) => [-1, 1].flatMap(f),
  around = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * PI2, i)).flat();

// A model part: shape (s ball, b box, c cone, y cylinder, h half cylinder), colour, position, size, rotation, then for legs and arms: swing direction and pivot height.
// Colours in GLOW shine in the dark.
export const GLOW = new Set(['#ffc02e', '#ff5a2e', '#7dfff0', '#b9fff6', '#ff3f5e', '#ffe58a', '#c8ff7a']);

export const eyes = (y, z, g, s, c = '#ffc02e') =>
  two((k) => [
    ['s', INK, k * g, y, z - s * 0.35, s * 1.35, s * 1.5, s],
    ['s', c, k * g, y - s * 0.1, z + s * 0.25, s * 0.85, s, s * 0.7],
    ['b', INK, k * g, y + s * 1.25, z + s * 0.3, s * 2.7, s * 0.75, s * 1.1, 0, 0, k * 0.42],
  ]);

export const feet = (c, g, w, l) =>
  two((k) => [
    ['b', c, k * g, 0.16, 0, w, 0.3, w, 0, 0, 0, k, 0.34],
    ['s', c, k * g, 0.07, l * 0.35, w * 0.75, 0.09, l, 0, 0, 0, k, 0.34],
  ]);

export const teeth = (y, z, n, w, h, c = '#fff1dc') =>
  Array.from({ length: n }, (_, i) => ['c', c, (i - (n - 1) / 2) * w, y, z, w * 0.42, h, w * 0.42, Math.PI]);
