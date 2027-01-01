import { around } from './modelParts.js';

/* How each boss is beaten. A boss has three phases, and armour that blocks most of the damage. Armour alone never ends a phase: the heroes have to use its weakness, and then it lies open for a few seconds. So running away wins nothing. m: metres, s: seconds */
export const PHASES = 3,
  OPEN = { time: 7, hit: 2.5 }, // s that a boss lies open, and times the damage it takes meanwhile
  GUARD = { part: 0.15, back: 0.5 }, // the part of the damage that passes the armour, and from behind on a boss that is only armoured in front
  CRACK = 1, // s that a hit from behind counts
  PAUSE = 2.5, // s until the next things appear after a boss lay open
  ROAR = { r: 7, t: 1.4, a: 9 }, // at the start of a phase: leave the circle around the boss
  SPOT = { from: 9, to: 20, apart: 8, lost: 48 }; // m: how far from the heroes the things appear, and when they move after them

/* thing: what appears around the heroes, see THINGS. count: how many, need: how many of them it takes, or for the Frost Colossus how many s of hits from behind. Each list has one number per phase.
   tip: when the boss comes, hint: under its health, done: what happened when it lies open */
export const FIGHTS = {
  fir: {
    thing: 'root',
    count: [2, 3, 4],
    need: [2, 3, 4],
    tip: 'Its roots protect it. Stand next to each glowing root until it is torn out.',
    hint: 'Tear out its roots',
    done: 'The Hollow Fir has lost its roots!',
  },
  gloom: {
    thing: 'cap',
    count: [3, 3, 4],
    need: [1, 1, 2],
    tip: 'It fears light. Lure it to a light cap and touch the cap when it is close.',
    hint: 'Lure it to a light cap',
    done: 'The light blinds Gloomcap!',
  },
  grim: {
    thing: 'hive',
    count: [3, 3, 4],
    need: [1, 1, 2],
    tip: 'Stand next to a beehive, so that its leap smashes the hive.',
    hint: 'Lure its leap onto a beehive',
    done: 'The bees are all over Old Grimpaw!',
  },
  tusk: {
    need: [1, 1, 2],
    tip: 'Lure its charge into a rock or a tree.',
    hint: 'Lure its charge into a rock or a tree',
    done: 'Kingtusk has hit its head!',
  },
  colos: {
    time: 1,
    need: [2.5, 3.5, 4.5],
    tip: 'Run around it and hit the red heart on its back until the armour breaks.',
    hint: 'Hit the heart on its back',
    done: 'The armour of the Frost Colossus breaks!',
  },
  crow: {
    thing: 'rod',
    count: [3, 3, 4],
    need: [1, 2, 3],
    tip: 'Stand at a lightning rod until a circle appears, then leave. The bolt strikes back.',
    hint: 'Lure its lightning into the rods',
    done: 'The lightning brings Stormcrow down!',
  },
};

/* the things: r: radius of the circle, sign: the text above, c: colour, time: s a hero has to stand there, boss: how close the boss has to be, m and glow: the model and its parts that shine */
export const THINGS = {
  root: {
    r: 2.6,
    time: 1.4,
    sign: 'Root: stand here',
    c: '#ffb52e',
    m: [
      ['s', '#3a2536', 0, 0.1, 0, 0.9, 0.3, 0.9],
      ...around(5, (a, i) => [
        [
          'c',
          i % 2 ? '#4a3148' : '#6b4430',
          Math.sin(a) * 0.55,
          0.75,
          Math.cos(a) * 0.55,
          0.24,
          1.7 + (i % 3) * 0.3,
          0.24,
          Math.cos(a) * 0.45,
          0,
          -Math.sin(a) * 0.45,
        ],
      ]),
    ],
    glow: [
      ['s', '#ffb52e', 0, 0.95, 0, 0.34, 0.5, 0.34],
      ...around(3, (a) => [['s', '#ffe58a', Math.sin(a) * 0.5, 0.4, Math.cos(a) * 0.5, 0.13, 0.2, 0.13]]),
    ],
  },
  cap: {
    r: 2.4,
    boss: 6,
    sign: 'Light cap: lure it here',
    c: '#7dffe0',
    m: [
      ['y', '#e9dcf5', 0, 0.6, 0, 0.2, 1.2, 0.2],
      ['y', '#cdb8e4', 0.6, 0.3, 0.2, 0.1, 0.6, 0.1],
      ['y', '#cdb8e4', -0.5, 0.24, 0.35, 0.09, 0.48, 0.09],
      ['s', '#3f7a52', 0, 0.04, 0, 0.9, 0.12, 0.8],
    ],
    glow: [
      ['s', '#7dfff0', 0, 1.3, 0, 0.75, 0.42, 0.75],
      ['s', '#7dfff0', 0.6, 0.66, 0.2, 0.32, 0.2, 0.32],
      ['s', '#7dfff0', -0.5, 0.52, 0.35, 0.26, 0.17, 0.26],
    ],
  },
  hive: {
    r: 2.6,
    sign: 'Beehive: lure its leap here',
    c: '#ffd24a',
    m: [
      ['y', '#5b3320', 0, 0.3, 0, 0.16, 0.6, 0.16],
      ['y', '#7c452c', 0, 0.62, 0, 0.75, 0.1, 0.75],
      ...[0.62, 0.72, 0.66, 0.5, 0.3].map((r, i) => [
        'y',
        i % 2 ? '#c98a24' : '#e8ab34',
        0,
        0.8 + i * 0.27,
        0,
        r,
        0.26,
        r,
      ]),
      ['s', '#2a1836', 0, 1.05, 0.66, 0.16, 0.16, 0.1],
    ],
    glow: [
      ['s', '#ffe58a', 0.42, 0.72, 0.5, 0.1, 0.24, 0.1],
      ['s', '#ffe58a', -0.5, 0.66, 0.38, 0.08, 0.3, 0.08],
    ],
  },
  rod: {
    r: 2.4,
    sign: 'Lightning rod: lure a bolt here',
    c: '#ffe58a',
    m: [
      ['y', '#59637f', 0, 0.15, 0, 0.8, 0.3, 0.8],
      ['y', '#b5642f', 0, 1.7, 0, 0.09, 3.1, 0.09],
      ...[0.7, 1.2, 1.7].map((y) => ['y', '#d29a35', 0, y, 0, 0.26, 0.1, 0.26]),
      ['c', '#d29a35', 0, 3.5, 0, 0.14, 0.7, 0.14],
    ],
    glow: [['s', '#ffe58a', 0, 3.05, 0, 0.28, 0.28, 0.28]],
  },
};

/* what gets harder with each phase */
export const HARDER = {
  seeds: [0, 8, 12], // Gloomcap spits that many seeds in all directions
  seedA: 9,
  row: 6, // from the second phase on the Hollow Fir also sends a row of so many circles at each hero
  leaps: [1, 2, 3], // leaps of Old Grimpaw in a row
  charges: [1, 2, 3], // charges of Kingtusk in a row
  turn: [1, 1.2, 1.4], // times the speed at which the Frost Colossus turns
  rings: [1, 2, 3], // rings of frost in a row
};
