import * as THREE from 'three';

// Hex terrace map. Terraces are 1.6 m, one jump clears one terrace. Paths become ramps to the peaks.
export const SUN = [55, 48, 36]; // where the sunlight comes from

export const SKY = { haze: '#83cdd0', abyss: '#3a6fb0', low: '#27478c' };

// The looks of the valleys. The first is the one painted in this file: a blue forest in the morning. The others swap its colours: autumn at dusk, then snow. After that they take turns.
export const LOOKS = [
  {
    haze: '#83cdd0',
    abyss: '#3a6fb0',
    low: '#27478c',
    sun: '#ffd2a0',
    air: '#a9d4ff',
    soil: '#7a6a72',
    chart: [20, 110, 110, 215, 135, 100],
  },
  {
    haze: '#dba28f',
    abyss: '#6a4a78',
    low: '#3a2a58',
    sun: '#ffb277',
    air: '#cbb4e6',
    soil: '#80604f',
    chart: [118, 84, 44, 122, 118, 96],
    swap: {
      '#1f9f90': '#a8863a',
      '#26ab93': '#b8933e',
      '#17917f': '#987830',
      '#8fd6a0': '#e2c468',
      '#9a665c': '#75564c',
      '#a8736a': '#836257',
      '#127378': '#86652a',
      '#7a4a44': '#5d3a34',
      '#4a3f63': '#5a434a',
      '#352d50': '#3e2d37',
      '#4b3550': '#43302c',
      '#2454a0': '#9c3a24',
      '#2a5dac': '#b84a26',
      '#3269ba': '#cf6229',
      '#3b78c8': '#e08a36',
      '#2b63b0': '#c4552a',
      '#3cc4a4': '#dcab44',
      '#ffb79c': '#f1e6ff',
      '#3f8f78': '#9a7a3a',
      '#6a6b86': '#75666e',
      '#5a5b78': '#63545e',
      '#7b7c98': '#87767c',
      '#64657f': '#6d5e68',
      '#2fae98': '#4a4a8c',
      '#7fcbb2': '#9a6aa0',
      '#f3b09c': '#f0936a',
      '#ffd0b6': '#ffc27a',
      '#fff6e2': '#ffe9b8',
      '#ffd3cd': '#ffb9a0',
      '#a9d9d6': '#c98f9c',
      '#7cc4c9': '#a26f8c',
      '#64b4c2': '#7d5579',
    },
  },
  // snow on a clear morning
  {
    haze: '#b3cfe0',
    abyss: '#4a6a98',
    low: '#2a3f6a',
    sun: '#ffe6cc',
    air: '#bcd4f4',
    soil: '#6d7690',
    chart: [128, 156, 180, 116, 94, 74],
    swap: {
      '#1f9f90': '#9db8c8',
      '#26ab93': '#a9c3d1',
      '#17917f': '#90acbe',
      '#8fd6a0': '#d3e4ec',
      '#9a665c': '#716f84',
      '#a8736a': '#7d7b90',
      '#127378': '#7899ae',
      '#7a4a44': '#50526c',
      '#4a3f63': '#4b5676',
      '#352d50': '#363e5a',
      '#4b3550': '#453a48',
      '#2454a0': '#2c6078',
      '#2a5dac': '#4f889e',
      '#3269ba': '#93bccb',
      '#3b78c8': '#dcedf4',
      '#2b63b0': '#6fa2b6',
      '#3cc4a4': '#cfe2ea',
      '#ffb79c': '#9fd8ff',
      '#3f8f78': '#dcebf2',
      '#6a6b86': '#66708e',
      '#5a5b78': '#566080',
      '#7b7c98': '#7a86a4',
      '#64657f': '#606a88',
      '#2fae98': '#27508c',
      '#7fcbb2': '#5f93c4',
      '#f3b09c': '#b4d2e8',
      '#ffd0b6': '#ecf4f8',
      '#ffd3cd': '#f4f9fc',
      '#a9d9d6': '#cfe0ea',
      '#7cc4c9': '#a4c0d4',
      '#64b4c2': '#83a2be',
    },
  },
];

export let look = 0,
  swap = null;

export const setLook = (n) => {
    look = n;
    Object.assign(SKY, LOOKS[n]);
  },
  dye = (c) => LOOKS[look].swap?.[c] || c;

export const col = (c) => new THREE.Color(swap?.[c] || c);

export function setSwap(value) {
  return (swap = value);
}
