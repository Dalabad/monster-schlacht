/* What monsters can do besides running at a hero. A monster has a skill when its entry in the list of monsters names it. m: metres, s: seconds */
export const SPIT = { stop: 10, near: 5.5, every: 2.7, speed: 11, life: 1.5, r: 0.75 }, // stops this far away and spits a seed
  DIG = { up: 2.6, down: 6, fast: 1.5, rise: 2, calm: 0.4 }, // s above and below ground, comes up this close to a hero, harmless for a moment
  CLOUD = { r: 2.2, time: 3 }, // what it leaves behind when it falls
  HOP = { rest: 1.3, time: 0.8, far: 8, from: 15, r: 1.7, high: 2.6 },
  WARD = { r: 8, part: 0.5 }, // others this close take only a part of the damage
  ROOTS = { every: 3.4, from: 17, near: 9, r: 2.2, warn: 1.1 },
  GLOOM = { r: 3.3, time: 24, leapR: 4.3, a: 7, near: 5, far: 9 }; // the clouds of the boss Gloomcap stay long, so the clean ground gets smaller. Each time one more falls near to far metres beside the hero

export const TRAIL = { r: 1, time: 4, gap: 1.5, see: 40, most: 34 }, // fire behind a monster, a new spot every gap metres while a hero is near enough to see it
  STEAL = { most: 5, time: 10, back: 2, pace: 1.12 }, // coins, s until it is gone, how many times the coins come back, and how much faster it flees
  DROP = { every: 1.7, from: 15, r: 1.6, time: 0.9, high: 2.5 }, // the thief also drops stones on heroes
  CHARGE = {
    first: 4,
    every: 5.5,
    fast: 3.4, // s between two charges, and when furious
    aim: 1.15, // s it stands and shows its path
    speed: 24,
    far: 34,
    r: 1.7, // half the width of the path
    hard: 0.42, // rocks and trees at least this thick stop it
    stun: 4,
    weak: 2, // times the damage it takes while stunned
  };

/* a ring of frost: after wait it spreads to its full size in time. Who jumps over it stays warm, all others run slowly */
export const FROST = { wait: 0.6, time: 0.95, slow: 2, pace: 0.5 },
  CHIME = { every: 5, from: 13, stop: 5, r: 9 },
  ROLL = { turn: 1.3, full: 26, pace: 0.9, size: 0.75, hit: 2, past: 1.2 }, // how fast it turns, metres until it is fully grown, and what it gains until then: speed, size, damage. past: s it rolls on straight after a hit
  TURN = { rate: 0.6, every: 6.5, r: 14 }, // the boss Frost Colossus turns slowly and sends rings of frost
  STORM = {
    up: 15,
    down: 6, // s in the air and on the ground
    high: 5,
    round: 8, // m: it circles this far around a hero
    part: 0.5, // of the damage while it flies
    every: 2.3,
    fast: 1.5,
    warn: 1.05,
    r: 2.3,
    a: 11,
    landR: 5,
    landWarn: 1.3,
    landA: 16,
  }; // the boss Stormcrow

// clouds on the ground. The number of a kind goes over the net
export const POOLS = [
  { c: '#9a5fd0', c2: '#c8ff7a' }, // spores
  { c: '#ff6a2a', fire: 1 }, // embers
];
export const POOL_MOST = 64;
