/* What monsters can do besides running at a hero. A monster has a skill when its entry in the list of monsters names it. m: metres, s: seconds */
export const SPIT = { stop: 10, near: 5.5, every: 2.7, speed: 11, life: 1.5, r: 0.75 }, // stops this far away and spits a seed
  DIG = { up: 2.6, down: 6, fast: 1.5, rise: 2, calm: 0.4 }, // s above and below ground, comes up this close to a hero, harmless for a moment
  CLOUD = { r: 2.2, time: 3 }, // what it leaves behind when it falls
  HOP = { rest: 1.3, time: 0.8, far: 8, from: 15, r: 1.7, high: 2.6 },
  WARD = { r: 8, part: 0.5 }, // others this close take only a part of the damage
  ROOTS = { every: 3.4, from: 17, near: 9, r: 2.2, warn: 1.1 },
  GLOOM = { r: 3.3, time: 24, leapR: 4.3, a: 7, near: 5, far: 9 }; // the clouds of the boss Gloomcap stay long, so the clean ground gets smaller. Each time one more falls near to far metres beside the hero

// clouds on the ground. The number of a kind goes over the net
export const POOLS = [
  { c: '#9a5fd0', c2: '#c8ff7a' }, // spores
];
export const POOL_MOST = 30;
