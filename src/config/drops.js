// Weapon slots: every player starts with SLOTS and unlocks the rest for good with golden acorns, up to MAX_WEAPONS
export const PICKUP = 2; /* as far as a hero is tall, the same for all: metres around a hero from which crystals and drops fly to them */

// Rare drops. p: chance per beaten monster. Hearts are twice as likely while somebody is below 35% health.
export const DROPS = [
  { id: 'heart', name: 'Heart', p: 0.011, c: '#ff4f70', heal: 0.3 },
  { id: 'bomb', name: 'Blast', p: 0.0035, c: '#ff8a3c', r: 15, d: 130 },
  { id: 'fury', name: 'Fury', p: 0.004, c: '#ff5a2e', time: 10, dmg: 1.6 },
  { id: 'swift', name: 'Swift', p: 0.004, c: '#ffe04a', time: 10, sp: 1.4 },
];

export const DROP_TEXT = {
  heart: 'Heart: health restored',
  bomb: 'Blast: everything near you explodes',
  fury: 'Fury: 60% more damage for 10 seconds',
  swift: 'Swift: 40% faster for 10 seconds',
};

// What the crystal of a monster is worth (by the monster's xp), and the chance that a small one drops a better crystal
export const WORTH = { 1: 1, 2: 3, 3: 5, 4: 8, 15: 25 },
  LUCKY = [
    [0.015, 8],
    [0.07, 3],
  ];
