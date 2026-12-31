import { WEAPONS } from './weapons.js';

export const STATS = {
  dmg: ['Damage'],
  rate: ['Attack speed'],
  area: ['Area'],
  multi: ['Extra projectile'],
  crit: ['Critical hits'],
  hp: ['Max health'],
  armor: ['Armour'],
  regen: ['Healing'],
  leech: ['Lifesteal'],
  speed: ['Move speed'],
  magnet: ['Pickup range'],
  luck: ['Luck'],
  xp: ['XP gain'],
  off: ['Discount'],
};

export const CAP = {
    multi: 4,
    speed: 50,
    crit: 75,
    armor: 60,
    luck: 200,
    rate: 200,
    area: 100,
    off: 50,
    leech: 40,
  },
  MAX_WEAPONS = 4;

export const LEECH = 4; // lifesteal: each hit has this stat as its chance to give 1 health back, at most this much health per second

export const WHY = ['Level up', 'Shrine blessing', 'Golden chest', 'Giant acorn'];

// Card rarity. p: base chance, cost: price factor at the trader. Luck raises every chance above common.
export const RARE = [
  { name: 'Common', cost: 1 },
  { name: 'Rare', p: 0.21, cost: 1.8 },
  { name: 'Epic', p: 0.07, cost: 3 },
  { name: 'Legendary', p: 0.02, cost: 5 },
];

// Lowest and highest gain per rarity, in percent. Health is in points, healing in tenths per second.
const PCT = [
  [3, 6],
  [8, 13],
  [15, 23],
  [30, 42],
];
export const STAT_GAIN = {
  dmg: PCT,
  rate: PCT,
  area: PCT,
  magnet: [
    [12, 18],
    [25, 38],
    [45, 65],
    [85, 120],
  ],
  xp: PCT,
  luck: PCT,
  crit: [
    [1, 3],
    [4, 6],
    [7, 11],
    [15, 20],
  ],
  hp: [
    [6, 11],
    [12, 19],
    [20, 32],
    [40, 58],
  ],
  armor: [
    [2, 3],
    [4, 6],
    [7, 10],
    [13, 18],
  ],
  speed: [
    [1, 2],
    [3, 4],
    [5, 7],
    [9, 12],
  ],
  regen: [
    [1, 2],
    [3, 4],
    [5, 7],
    [9, 12],
  ],
  leech: [
    [1, 2],
    [3, 4],
    [5, 7],
    [9, 12],
  ],
  multi: [null, null, [1, 1], [2, 2]],
  off: [
    [1, 2],
    [3, 4],
    [5, 7],
    [9, 12],
  ],
};

// Weapons have no levels or rarity: a weapon card adds a new weapon, everything after that is stats.
export function rollRarity(luck) {
  let q = Math.random();
  for (let i = 3; i > 0; i--) {
    const c = RARE[i].p * (1 + luck / 100);
    if (q < c) return i;
    q -= c;
  }
  return 0;
}

const STAT_SHOW = {
  dmg: ['%', '+'],
  rate: ['%', '+'],
  area: ['%', '+'],
  multi: ['', '+'],
  crit: ['%', ''],
  hp: ['', ''],
  armor: ['%', ''],
  regen: [' / s', ''],
  leech: ['%', ''],
  speed: ['%', '+'],
  magnet: ['%', '+'],
  luck: ['%', '+'],
  xp: ['%', '+'],
  off: ['%', ''],
};

export const statValue = (k, n, sign = STAT_SHOW[k][1]) =>
  sign + (k === 'regen' ? +(n / 10).toFixed(1) : n) + STAT_SHOW[k][0];

// What the area stat does to each weapon. A weapon that is not here does not change with it.
export const AREA_HELP = {
  axe: 'wider circle',
  cannon: 'bigger explosion',
  spore: 'bigger cloud, more healing',
  bubble: 'bigger bubble',
  storm: 'jumps further',
  log: 'wider log',
  whip: 'longer lash',
  hammer: 'bigger impact',
  quill: 'quills fly further',
  twig: 'wider cut',
  frost: 'longer breath',
  mine: 'bigger explosion',
};

// A weapon upgrade raises one stat of that weapon alone, epic and legendary ones sometimes two: up is [[stat, gain], ...]. The gains per rarity are for one stat; with two stats each gets UP_TWO of it.
// A single weapon gains more than the stat cards give, because those count for all weapons. Percent, only multi is a number of extra projectiles (epic and legendary only).
const UP_PCT = [
    [6, 12],
    [16, 26],
    [30, 46],
    [60, 84],
  ],
  UP_GAIN = {
    dmg: UP_PCT,
    rate: UP_PCT,
    area: UP_PCT.map((g) => g.map((n) => Math.round(n * 0.7))),
    multi: [null, null, [1, 1], [2, 2]],
  };

export const UP_CAP = { dmg: 200, rate: 200, area: 100, multi: 3 };
const UP_TWO = 0.6,
  UP_TWICE = [0, 0, 0.4, 0.7]; // UP_TWICE: chance for two stats per rarity

export const UP_NAME = { dmg: 'damage', rate: 'attack speed', area: 'size' };

export const upFits = (k, s) =>
  s === 'area' ? !!AREA_HELP[k] : s === 'multi' ? !!WEAPONS[k].more : Object.hasOwn(UP_CAP, s);

export const upMax = (s, r, two) => {
  const g = UP_GAIN[s]?.[r];
  return !g ? 0 : !two ? g[1] : s === 'multi' ? 1 : Math.round(g[1] * UP_TWO);
};

/* have: what the weapon already has, so nothing is offered that is at its maximum */
export function makeUp(k, r, have = {}) {
  const l = Object.keys(UP_CAP)
      .filter((s) => upFits(k, s) && UP_GAIN[s][r] && (have[s] || 0) < UP_CAP[s])
      .map((s) => [Math.random(), s])
      .sort((a, b) => a[0] - b[0])
      .map((q) => q[1]),
    two = l.length > 1 && Math.random() < UP_TWICE[r];
  return l.slice(0, two ? 2 : 1).map((s) => {
    const [a, b] = UP_GAIN[s][r],
      n = a + Math.floor(Math.random() * (b - a + 1));
    return [s, Math.min(UP_CAP[s] - (have[s] || 0), !two ? n : s === 'multi' ? 1 : Math.round(n * UP_TWO))];
  });
}

export const upText = (k, s, n) =>
    s === 'multi' ? WEAPONS[k].more.replace(/\d+/, n) : `+${n}% ${UP_NAME[s]}`,
  upList = (k, u) =>
    Object.keys(UP_CAP)
      .filter((s) => u?.[s])
      .map((s) => upText(k, s, u[s]))
      .join(', ');

export const STAT_HELP = {
  dmg: 'All weapons hit harder',
  rate: 'Weapons fire faster',
  area: 'Bigger blasts and circles',
  multi: 'More shots at once',
  crit: 'Chance for double damage',
  hp: 'Take more hits',
  armor: 'Take less damage',
  regen: 'Heal over time',
  leech: 'Chance to get 1 health back with each hit',
  speed: 'Run faster',
  magnet: 'Collect from further away',
  luck: 'Rarer cards more often, and a little help with dice rolls',
  xp: 'Every crystal gives more XP, in co-op for everybody',
  off: 'Lower prices at the trader, for chests and suction machines',
};
