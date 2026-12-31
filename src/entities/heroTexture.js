import * as THREE from 'three';
import { picture } from '../render/colors.js';

export let seed = 1;

export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export const LEVELS = [
  { sides: 6, sub: 0, cell: 4 },
  { sides: 9, sub: 0, cell: 64 },
  { sides: 24, sub: 4, cell: 256 },
]; // tessellation: body uses 1, real parts use 2

export const CELLS = [
  'fur',
  'head',
  'muzzle',
  'torso',
  'sleeve',
  'paw',
  'pants',
  'boot',
  'ear',
  'tail',
  'cloth',
  'wood',
  'metal',
  'black',
  'gold',
  'white',
  'glow',
  'leather',
  'cloth2',
  'feather',
];

export const COLS = 5,
  ROWS = 4;

export const REAL = ['wood', 'metal', 'gold', 'leather', 'glow', 'black', 'eye', 'white'],
  RC = 4,
  RR = 2; // cells with real materials

export const FUR = { fur: 0.034, head: 0.03, tail: 0.06, paw: 0.016, ear: 0.011, muzzle: 0.007 }; // hair length in metres

/* ---- painted texture: every cell is drawn on a 0..1 square, u .5 is the front, y 0 is the top ---- */
export function atlas(h, L, mix) {
  const n = LEVELS[L].cell,
    cv = document.createElement('canvas');
  cv.width = COLS * n;
  cv.height = ROWS * n;
  const x = cv.getContext('2d');
  seed = 77;
  const fill = (c) => {
    x.fillStyle = c;
    x.fillRect(0, 0, 1, 1);
  };
  const rect = (c, a, b, w, d, o = 1) => {
    x.globalAlpha = o;
    x.fillStyle = c;
    x.fillRect(a, b, w, d);
    x.globalAlpha = 1;
  };
  const oval = (c, a, b, rx, ry, o = 1) => {
    x.globalAlpha = o;
    x.fillStyle = c;
    x.beginPath();
    x.ellipse(a, b, rx, ry, 0, 0, 7);
    x.fill();
    x.globalAlpha = 1;
  };
  const px = 1 / Math.min(n, 64);
  const strokes = (c, k, len, o) => {
    for (let i = 0; i < k * (L > 1 ? 5 : 1); i++)
      rect(c, rnd(), rnd(), L > 1 ? 0.006 : px, len * (0.5 + rnd()), o);
  };
  const shade = (o = 0.35) => {
    const g = x.createLinearGradient(0, 0, 0, 1);
    g.addColorStop(0, 'rgba(255,240,220,.14)');
    g.addColorStop(0.45, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(30,10,50,${o})`);
    x.fillStyle = g;
    x.fillRect(0, 0, 1, 1);
  };
  const fur = (a, b) => {
    fill(a);
    if (L) {
      strokes(b, 90, 0.07, 0.55);
      strokes('#ffffff', 40, 0.05, 0.16);
      shade();
    }
  };
  const cloth = (a, b) => {
    fill(a);
    if (L) {
      strokes(b, 60, 0.03, 0.4);
      for (let i = 0; i < 5; i++) rect(b, 0.06 + i * 0.2 + rnd() * 0.06, 0.25, px * 1.5, 0.7, 0.4);
      rect(b, 0, 0.93, 1, 0.07);
      shade(0.28);
    }
  };
  const eyes = (y, gap, s, iris) => {
    if (mix) {
      for (const k of [-1, 1]) oval('#1d1420', 0.5 + k * gap, y, s * 1.3, s * 2.2, 0.85);
      return;
    }
    for (const k of [-1, 1]) {
      const u = 0.5 + k * gap;
      oval('#1d1420', u, y, s * 1.25, s * 2.1);
      oval('#ffffff', u, y + 0.004, s, s * 1.8);
      oval(iris, u - k * s * 0.25, y + 0.01, s * 0.72, s * 1.35);
      oval('#140d18', u - k * s * 0.25, y + 0.015, s * 0.42, s * 0.9);
      rect('#ffffff', u - s * 0.3, y - s * 1.0, s * 0.42, s * 0.6);
    }
  };
  const brow = (y, gap, c) => {
    if (L)
      for (const k of [-1, 1]) {
        x.save();
        x.translate(0.5 + k * gap, y);
        x.rotate(k * 0.38);
        rect(c, -0.055, -0.018, 0.11, 0.036);
        x.restore();
      }
  };
  const P = {
    fur: () => fur(h.fur, h.dark),
    paw: () => {
      h.id === 'mole'
        ? fur(h.pale, '#d9857c')
        : fur(['fox', 'coon', 'badger', 'squirrel'].includes(h.id) ? h.dark : h.fur, h.dark);
    },
    head() {
      fur(h.fur, h.dark);
      if (h.id === 'fox') {
        oval(h.pale, 0.33, 0.78, 0.13, 0.2);
        oval(h.pale, 0.67, 0.78, 0.13, 0.2);
        oval(h.pale, 0.5, 0.88, 0.2, 0.16);
        rect(h.dark, 0.485, 0.02, 0.03, 0.3, 0.6);
      }
      if (h.id === 'bear') {
        oval(h.pale, 0.5, 0.78, 0.13, 0.17);
        oval(h.dark, 0.5, 0.05, 0.5, 0.1, 0.5);
      }
      if (h.id === 'otter') {
        oval(h.pale, 0.5, 0.86, 0.25, 0.25);
      }
      if (h.id === 'owl') {
        for (const u of [0.4, 0.6]) {
          oval(h.dark, u, 0.5, 0.125, 0.31);
          oval(h.pale, u, 0.5, 0.108, 0.27);
          if (L)
            for (let i = 0; i < 14; i++) {
              const a = (i / 14) * 6.28;
              rect(h.fur, u + Math.cos(a) * 0.088, 0.5 + Math.sin(a) * 0.22, 0.009, 0.03, 0.7);
            }
        }
      }
      if (h.id === 'hare') {
        oval(h.pale, 0.5, 0.84, 0.17, 0.21);
        oval('#ff9a9a', 0.36, 0.7, 0.035, 0.05, 0.5);
        oval('#ff9a9a', 0.64, 0.7, 0.035, 0.05, 0.5);
      }
      if (h.id === 'coon') {
        rect(h.pale, 0.24, 0.24, 0.52, 0.13);
        oval(h.dark, 0.38, 0.5, 0.12, 0.16);
        oval(h.dark, 0.62, 0.5, 0.12, 0.16);
        oval(h.pale, 0.5, 0.86, 0.19, 0.19);
        rect(h.dark, 0.48, 0.02, 0.04, 0.42);
      }
      if (h.id === 'frog') {
        oval(h.pale, 0.5, 0.95, 0.42, 0.2);
        if (L) {
          for (let i = 0; i < 9; i++)
            oval(h.dark, rnd() * 0.3 + (i % 2 ? 0.02 : 0.68), 0.15 + rnd() * 0.5, 0.022, 0.05, 0.55);
          rect(h.dark, 0.3, 0.735, 0.4, 0.025, 0.9);
          for (const u of [0.47, 0.53]) oval(h.dark, u, 0.6, 0.009, 0.02);
          oval('#ff9a8a', 0.31, 0.66, 0.035, 0.05, 0.55);
          oval('#ff9a8a', 0.69, 0.66, 0.035, 0.05, 0.55);
        }
        return;
      }
      if (h.id === 'badger') {
        oval(h.pale, 0.5, 0.5, 0.27, 0.62);
        for (const k of [-1, 1]) {
          x.fillStyle = h.dark;
          x.beginPath();
          x.moveTo(0.5 + k * 0.075, 0);
          x.lineTo(0.5 + k * 0.155, 0);
          x.lineTo(0.5 + k * 0.145, 0.62);
          x.lineTo(0.5 + k * 0.095, 0.72);
          x.lineTo(0.5 + k * 0.062, 0.5);
          x.fill();
        }
      }
      if (h.id === 'hog') {
        oval(h.pale, 0.5, 0.72, 0.24, 0.34);
        rect(h.dark, 0, 0, 0.2, 1);
        rect(h.dark, 0.8, 0, 0.2, 1);
        rect(h.dark, 0, 0, 1, 0.2);
        if (L)
          for (let i = 0; i < 16; i++) rect(h.dark, 0.2 + i * 0.038, 0.16, 0.024, 0.06 + (i % 3) * 0.035);
        oval('#f08a7a', 0.37, 0.72, 0.035, 0.05, 0.5);
        oval('#f08a7a', 0.63, 0.72, 0.035, 0.05, 0.5);
      }
      if (h.id === 'squirrel') {
        oval(h.pale, 0.5, 0.9, 0.13, 0.16);
        for (const u of [0.4, 0.6]) oval('#a98468', u, 0.5, 0.062, 0.14);
        for (const k of [-1, 1]) {
          rect(h.dark, 0.5 + k * 0.03 - 0.012, 0, 0.024, 0.3);
          oval('#f0917c', 0.5 + k * 0.15, 0.74, 0.03, 0.05, 0.5);
        }
      }
      if (h.id === 'penguin') {
        oval(h.pale, 0.41, 0.55, 0.105, 0.26);
        oval(h.pale, 0.59, 0.55, 0.105, 0.26);
        oval(h.pale, 0.5, 0.8, 0.17, 0.26);
        oval('#ffb35a', 0.33, 0.8, 0.035, 0.07, 0.8);
        oval('#ffb35a', 0.67, 0.8, 0.035, 0.07, 0.8);
      }
      if (h.id === 'mole') {
        oval(h.pale, 0.5, 0.85, 0.13, 0.16, 0.65);
        oval(h.dark, 0.5, 0.1, 0.4, 0.14, 0.5);
      }
      eyes(
        h.id === 'owl' ? 0.5 : 0.5,
        h.id === 'owl' ? 0.1 : h.id === 'bear' ? 0.085 : 0.1,
        h.id === 'owl' ? 0.05 : 0.036,
        {
          fox: '#3f9a4a',
          bear: '#5b3420',
          otter: '#2f6fb0',
          owl: '#ffb52e',
          hare: '#8a4a2a',
          coon: '#e0a02c',
          badger: '#7a4a2a',
          hog: '#3c6fae',
          squirrel: '#5f8a3c',
          penguin: '#3aa0c8',
          mole: '#3a2a30',
        }[h.id],
      );
      if (h.id !== 'owl' && h.id !== 'penguin' && h.id !== 'mole')
        brow(0.33, h.id === 'bear' ? 0.09 : 0.105, h.id === 'coon' ? h.pale : h.dark);
    },
    muzzle() {
      if (h.id === 'penguin') {
        fur('#f7a531', '#c9701a');
        if (L) rect('#a8520f', 0, 0.47, 1, 0.05, 0.8);
        return;
      }
      if (h.id === 'frog') {
        fur(h.pale, '#c5d98a');
        if (L) rect(h.dark, 0.12, 0.62, 0.76, 0.07, 0.9);
        return;
      }
      fur(
        h.id === 'fox' ? h.fur : h.id === 'owl' ? '#f0a733' : h.pale,
        h.id === 'owl' ? '#c47a18' : '#d9b896',
      );
      if (h.id === 'fox') oval(h.pale, 0.5, 0.5, 0.27, 0.7);
      if (L && h.id !== 'owl') {
        rect('#4a2530', 0.47, 0.55, 0.06, 0.3, 0.8);
        for (const u of [0.3, 0.35, 0.65, 0.7]) rect('#4a2530', u, 0.45, px, px * 2);
      }
    },
    torso() {
      cloth(h.shirt, h.shirt2);
      if (!L) return;
      if (h.id === 'bear') {
        for (let i = 0; i < 8; i++) {
          rect(h.shirt2, i / 8, 0, 0.055, 1, 0.62);
          rect(h.shirt2, 0, i / 6, 1, 0.06, 0.62);
          rect('#ffd9a0', i / 8 + 0.085, 0, px, 1, 0.45);
          rect('#ffd9a0', 0, i / 6 + 0.1, 1, px, 0.45);
        }
        for (const u of [0.4, 0.6, 0.05, 0.95]) rect('#33466e', u - 0.022, 0, 0.044, 1);
      }
      if (h.id === 'fox') {
        rect('#e8c27a', 0.482, 0.08, 0.036, 0.62);
        for (let i = 0; i < 5; i++) rect('#5b3a22', 0.47, 0.14 + i * 0.11, 0.06, 0.022);
        rect(h.pale, 0.42, 0, 0.16, 0.08);
      }
      if (h.id === 'otter') {
        rect(h.shirt2, 0.488, 0, 0.024, 1);
        for (let i = 0; i < 4; i++) {
          rect('#3a5a74', 0.515, 0.14 + i * 0.2, 0.055, 0.035);
          oval('#ffffff', 0.52, 0.157 + i * 0.2, 0.012, 0.02);
        }
        rect(h.shirt2, 0.28, 0.58, 0.12, 0.2, 0.7);
        rect(h.shirt2, 0.6, 0.58, 0.12, 0.2, 0.7);
      }
      if (h.id === 'owl') {
        oval(h.pale, 0.5, 0.3, 0.13, 0.42);
        for (let j = 0; j < 5; j++)
          for (let i = 0; i < 4; i++)
            oval(h.fur, 0.43 + i * 0.046 + (j % 2) * 0.02, 0.06 + j * 0.12, 0.014, 0.03, 0.75);
        for (const u of [0.36, 0.64]) rect('#ffcf55', u - 0.012, 0, 0.024, 1);
      }
      if (h.id === 'hare') {
        rect(h.pale, 0.39, 0.18, 0.22, 0.8);
        rect('#d9483f', 0.478, 0.3, 0.044, 0.26);
        rect('#d9483f', 0.43, 0.39, 0.14, 0.08);
        rect(h.shirt2, 0.39, 0.18, px, 0.8);
        rect(h.shirt2, 0.61, 0.18, px, 0.8);
      }
      if (h.id === 'coon') {
        rect(h.shirt2, 0.4, 0.0, 0.2, 0.42);
        rect(h.pale, 0.43, 0, 0.14, 0.34);
        rect('#6a4a2a', 0.3, 0, 0.045, 1);
        rect('#6a4a2a', 0.655, 0, 0.045, 1);
        rect('#4a3020', 0.55, 0.5, 0.14, 0.2);
        rect('#dfe6ee', 0.58, 0.42, 0.02, 0.14);
        rect('#dfe6ee', 0.63, 0.44, 0.02, 0.12);
      }
      if (h.id === 'frog') for (let i = 0; i < 6; i++) rect(h.shirt2, 0, 0.06 + i * 0.15, 1, 0.065);
      if (h.id === 'badger') {
        rect('#ffffff', 0.44, 0, 0.12, 0.1, 0.7);
        for (const k of [-1, 1]) rect('#6a4028', 0.5 + k * 0.1 - 0.02, 0, 0.04, 0.5);
      }
      if (h.id === 'hog') {
        rect(h.shirt2, 0.44, 0.1, 0.12, 0.8);
        for (let i = 0; i < 4; i++)
          for (const u of [0.455, 0.545]) oval('#ffd060', u, 0.2 + i * 0.15, 0.013, 0.024);
        for (const k of [-1, 1]) rect('#ffd060', 0.5 + k * 0.075 - 0.005, 0.1, 0.01, 0.74);
        rect('#ffffff', 0.4, 0, 0.2, 0.1);
      }
      if (h.id === 'squirrel') {
        rect(h.shirt2, 0.488, 0, 0.024, 1);
        for (let i = 0; i < 4; i++) oval('#ffd060', 0.515, 0.16 + i * 0.17, 0.014, 0.026);
        rect('#ffd060', 0.33, 0.24, 0.07, 0.035);
        rect(h.shirt2, 0.6, 0.28, 0.09, 0.14);
        rect('#ffd060', 0.6, 0.28, 0.09, 0.02);
      }
      if (h.id === 'penguin') {
        rect('#ffffff', 0.485, 0, 0.03, 1, 0.75);
        for (let i = 0; i < 9; i++) rect(h.shirt2, 0.49, 0.05 + i * 0.1, 0.02, 0.035);
        for (const u of [0.27, 0.6]) {
          rect(h.shirt2, u, 0.5, 0.13, 0.22, 0.8);
          rect('#ffffff', u, 0.5, 0.13, 0.03, 0.8);
        }
      }
      if (h.id === 'mole') {
        for (let i = 0; i < 10; i++) rect(h.shirt2, i / 10, 0, 0.045, 1, 0.55);
        for (let i = 0; i < 5; i++) rect(h.shirt2, 0, i / 5, 1, 0.08, 0.55);
        rect(h.pants, 0.36, 0.26, 0.28, 0.74);
        rect(h.pants, 0, 0.6, 1, 0.4);
        for (const k of [-1, 1]) {
          rect(h.pants, 0.5 + k * 0.115 - 0.02, 0, 0.04, 0.4);
          oval('#ffd060', 0.5 + k * 0.115, 0.31, 0.016, 0.03);
        }
        rect('#2c4a7c', 0.43, 0.4, 0.14, 0.17);
      }
      rect('#4a2c1c', 0, 0.84, 1, 0.1);
      rect('#ffd060', 0.455, 0.825, 0.09, 0.13);
      rect('#4a2c1c', 0.475, 0.86, 0.05, 0.06);
    },
    sleeve() {
      cloth(h.shirt, h.shirt2);
      if (L && h.id === 'frog') for (let i = 0; i < 4; i++) rect(h.shirt2, 0, 0.08 + i * 0.25, 1, 0.11);
      if (L && h.id === 'bear')
        for (let i = 0; i < 6; i++) {
          rect(h.shirt2, i / 6, 0, 0.08, 1, 0.6);
          rect(h.shirt2, 0, i / 4, 1, 0.1, 0.6);
        }
    },
    pants() {
      cloth(h.pants, '#241a26');
      if (L) {
        rect('#000000', 0.5, 0, px, 1, 0.3);
        rect('#ffffff', 0.3, 0.3, 0.22, 0.2, 0.14);
      }
    },
    boot() {
      fill(h.boot);
      if (L) {
        strokes('#ffffff', 25, 0.04, 0.12);
        rect('#1c1214', 0, 0.84, 1, 0.16);
        for (let i = 0; i < 4; i++) rect('#e8d5b0', 0.43, 0.1 + i * 0.15, 0.14, 0.03);
        shade(0.3);
      }
    },
    ear() {
      fur(h.fur, h.dark);
      oval(h.id === 'coon' ? h.pale : '#f3a9a0', 0.5, 0.66, 0.14, 0.34);
      if (h.id === 'fox') rect('#3a2226', 0, 0, 1, 0.34);
      if (h.id === 'coon') rect(h.dark, 0, 0, 1, 0.2);
    },
    tail() {
      fur(h.fur, h.dark);
      if (h.id === 'fox') {
        rect(h.pale, 0, 0, 1, 0.3);
        if (L) for (let i = 0; i < 16; i++) rect(h.pale, i / 16, 0.28, 0.035, 0.04 + rnd() * 0.1);
      }
      if (h.id === 'coon') for (let i = 0; i < 5; i++) rect(h.dark, 0, i * 0.2, 1, 0.1);
      if (h.id === 'bear' || h.id === 'hare') fur(h.pale, h.fur);
      if (h.id === 'hog') {
        fill(h.dark);
        rect('#8a6248', 0, 0.3, 1, 0.2);
        rect('#f2dcb4', 0, 0, 1, 0.3);
      }
      if (h.id === 'badger') rect(h.pale, 0, 0, 1, 0.25);
      if (h.id === 'squirrel')
        for (let i = 0; i < 14; i++) rect('#c9a07a', i / 14, 0.05 + rnd() * 0.2, 0.035, 0.6, 0.6);
    },
    cloth: () =>
      cloth(
        {
          fox: '#d9483f',
          bear: '#2f6f7a',
          otter: h.shirt,
          owl: h.shirt,
          hare: '#e58a4a',
          coon: '#4a6a7a',
          frog: '#d9402f',
          badger: '#d0473a',
          hog: '#f6f1e6',
          squirrel: '#3a62b0',
          penguin: '#ef7a2e',
          mole: '#f7c62f',
        }[h.id],
        {
          fox: '#8f2530',
          bear: '#1d4954',
          otter: h.shirt2,
          owl: h.shirt2,
          hare: '#b05a2a',
          coon: '#2c4454',
          frog: '#8f2018',
          badger: '#8a2620',
          hog: '#93283c',
          squirrel: '#223f7c',
          penguin: '#b54d17',
          mole: '#b98412',
        }[h.id],
      ),
    cloth2: () => {
      cloth(h.shirt2, '#120c1c');
      if (L && h.id === 'owl')
        for (let i = 0; i < 10; i++) oval('#ffd978', rnd(), rnd() * 0.8, 0.018, 0.03, 0.9);
    },
    wood() {
      fill('#94603a');
      if (L) {
        for (let i = 0; i < 9; i++) rect('#5e3820', rnd(), 0, px * 1.4, 1, 0.55);
        shade(0.2);
      }
    },
    metal() {
      fill('#c4d0dd');
      if (L) {
        rect('#ffffff', 0.1, 0, 0.16, 1, 0.6);
        rect('#7d8aa0', 0.6, 0, 0.25, 1, 0.6);
        strokes('#5b667a', 24, 0.05, 0.5);
      }
    },
    black: () => {
      fill('#231a28');
      if (L) oval('#ffffff', 0.5, 0.25, 0.1, 0.08, 0.6);
    },
    gold: () => {
      fill('#ffc94a');
      if (L) {
        rect('#fff2b8', 0.1, 0, 0.2, 1, 0.6);
        rect('#c07f1c', 0.7, 0, 0.2, 1, 0.5);
      }
    },
    white: () => fill('#ffffff'),
    glow: () => {
      fill({ owl: '#c9b6ff', hare: '#c6ff8f', coon: '#7fe0ff', penguin: '#9fe8ff' }[h.id] || '#ffe28a');
      if (L) oval('#ffffff', 0.5, 0.5, 0.25, 0.3, 0.8);
    },
    leather() {
      fill('#7a4a2c');
      if (L) {
        strokes('#4a2a18', 40, 0.05, 0.5);
        rect('#d9a868', 0, 0.1, 1, 0.03, 0.7);
        rect('#d9a868', 0, 0.88, 1, 0.03, 0.7);
        shade(0.3);
      }
    },
    feather() {
      fill(h.fur);
      if (L) {
        for (let j = 0; j < 6; j++)
          for (let i = 0; i < 9; i++) {
            oval(h.dark, (i + (j % 2) * 0.5) / 8, 0.1 + j * 0.17, 0.055, 0.1);
            oval(j > 3 ? h.pale : h.fur, (i + (j % 2) * 0.5) / 8, 0.075 + j * 0.17, 0.048, 0.085);
          }
        shade();
      }
    },
  };
  CELLS.forEach((c, i) => {
    x.save();
    x.beginPath();
    x.rect((i % COLS) * n, Math.floor(i / COLS) * n, n, n);
    x.clip();
    x.translate((i % COLS) * n, Math.floor(i / COLS) * n);
    x.scale(n, n);
    P[c]();
    x.restore();
  });
  const t = picture(cv);
  t.magFilter = L > 1 ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.anisotropy = 4;
  return t;
}

export function setSeed(value) {
  return (seed = value);
}
