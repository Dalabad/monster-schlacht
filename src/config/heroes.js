export const HERO_STATS = {
  fox: { w: 'bow', hp: 85, sp: 1.14, jump: 11 },
  bear: { w: 'axe', hp: 150, sp: 0.9, jump: 11 },
  otter: { w: 'rock', hp: 105, sp: 1.02, jump: 11, swims: 1 },
  owl: { w: 'storm', hp: 85, sp: 1, jump: 12 },
  hare: { w: 'spore', hp: 110, sp: 1.08, jump: 13.5 },
  coon: { w: 'cannon', hp: 110, sp: 0.98, jump: 11 },
  frog: { w: 'whip', hp: 95, sp: 1.05, jump: 13, swims: 1 },
  badger: { w: 'hammer', hp: 140, sp: 0.93, jump: 11 },
  hog: { w: 'quill', hp: 100, sp: 1.04, jump: 11 },
  squirrel: { w: 'twig', hp: 90, sp: 1.02, jump: 12.5 },
  penguin: { w: 'frost', hp: 125, sp: 0.95, jump: 11, swims: 1 },
  mole: { w: 'mine', hp: 120, sp: 0.96, jump: 11 },
}; // swims: not slowed by water

// Heroes who can fly a little: the fastest they fall, in metres per second. Everybody else falls freely.
export const GLIDE = { owl: 3.4, squirrel: 5.5, penguin: 7 };

// What each hero can do from the start, in the units of the stat cards. It counts on top of the cards. off: percent off every purchase, chill: how much slower monsters are within CHILL_RANGE metres
export const CHILL_RANGE = 7;

export const HERO_BASE = {
  fox: { rate: 15 },
  bear: { armor: 12 },
  otter: { luck: 20 },
  owl: { xp: 20 },
  hare: { regen: 5 },
  coon: { off: 20 },
  frog: { magnet: 60 },
  badger: { dmg: 12 },
  hog: { crit: 8 },
  squirrel: { speed: 10 },
  penguin: { chill: 20 },
  mole: { area: 15 },
};

export const HERO_PERK = {
  fox: ['rate', 'Attacks 15% faster'],
  bear: ['armor', '12% armour'],
  otter: ['luck', '20% more luck'],
  owl: ['xp', '20% more XP, shared out in co-op'],
  hare: ['regen', 'Heals 0.5 health per second'],
  coon: ['off', '20% off every purchase'],
  frog: ['magnet', 'Collects from 60% further away'],
  badger: ['dmg', 'Hits 12% harder'],
  hog: ['crit', '8% more critical hits'],
  squirrel: ['speed', 'Runs 10% faster'],
  penguin: ['chill', 'Monsters nearby are 20% slower'],
  mole: ['area', '15% bigger blasts and circles'],
};

export const HERO_TEXT = {
  fox: 'Fastest runner',
  bear: 'Slow and very tough',
  otter: 'Not slowed by water',
  owl: 'Lightning against crowds',
  hare: 'Jumps highest, heals the partner',
  coon: 'Explosions and bargains',
  frog: 'High jumps and a long reach',
  badger: 'Tough, and strong up close',
  hog: 'Quills in every direction',
  squirrel: 'Quick feet and good jumps',
  penguin: 'Keeps monsters at bay',
  mole: 'Leaves surprises behind',
};
