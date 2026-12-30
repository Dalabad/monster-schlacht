// Numbers and content. Balance lives here.
const RUN_TIME = 480, SPEED = 9; // seconds until the boss, metres per second
const HERO_STATS = { fox: { w: 'bow', hp: 85, sp: 1.14, jump: 11 }, bear: { w: 'axe', hp: 150, sp: .9, jump: 11 }, otter: { w: 'bubble', hp: 105, sp: 1.02, jump: 11 }, owl: { w: 'storm', hp: 75, sp: 1, jump: 12 }, hare: { w: 'spore', hp: 95, sp: 1.08, jump: 13.5 }, coon: { w: 'cannon', hp: 110, sp: .98, jump: 11 } };
const HERO_TEXT = { fox: 'Fast and fragile', bear: 'Slow and very tough', otter: 'Not slowed by water', owl: 'Fragile, strong against crowds', hare: 'Jumps highest, heals friends', coon: 'Big explosions' };
const WEAPONS = {
  bow: { name: 'Acorn bow', text: 'Fast single shots', cd: .55, d: 10, v: 24, s: .16, c: '#ffd27a' },
  axe: { name: 'Splitter axes', text: 'Circle around you', cd: .3, d: 9 },
  cannon: { name: 'Chimney cannon', text: 'Lobbed, big blast', cd: 1.5, d: 26, r: 3 },
  spore: { name: 'Spore cloud', text: 'Hurts enemies, heals friends', cd: .5, d: 5, r: 3.2 },
  bubble: { name: 'Bubble harpoon', text: 'Pierces and slows', cd: 1, d: 10, v: 15, s: .34, pierce: 6, slow: 1, c: '#8feaff' },
  storm: { name: 'Storm feather', text: 'Jumps between enemies', cd: 1.1, d: 14 },
  log: { name: 'Rolling log', text: 'Flattens a lane', cd: 2.2, d: 24, v: 11, s: .6, pierce: 40, roll: 1, c: '#8a5238' },
  bees: { name: 'Angry bees', text: 'Find their own targets', cd: .95, d: 5, v: 13, s: .1, home: 1, multi: 3, c: '#ffc928' }
};
const STATS = { dmg: ['Damage', '+15%'], rate: ['Attack speed', '+12%'], area: ['Area', '+12%'], multi: ['Extra projectile', '+1'], crit: ['Critical hits', '+8% chance'], hp: ['Max health', '+20'], armor: ['Armour', '-1 damage taken'], regen: ['Healing', '+0.5 per second'], speed: ['Move speed', '+8%'], magnet: ['Pickup range', '+25%'], luck: ['Luck', 'More double cards'], xp: ['XP gain', '+10%'] };
const CAP = { multi: 4, speed: 6, crit: 9 }, MAX_WEAPONS = 4, MAX_LEVEL = 6;
const RED = '#ff4a2e', INK = '#241c2e', eyePair = (y, z, g, s) => [['s', RED, -g, y, z, s, s * 1.3, s], ['s', RED, g, y, z, s, s * 1.3, s]], foot = (c, g, s) => [['s', c, -g, .09, .06, s, .1, s * 1.4], ['s', c, g, .09, .06, s, .1, s * 1.4]];
// a: damage, r: body radius, from: minute it first appears, n: how common
const ENEMIES = [
  { id: 'stump', name: 'Stumpling', hp: 14, sp: 4.1, a: 7, r: .5, sc: 1.15, n: 10, from: 0, xp: 1, m: [...foot('#5a3a30', .2, .12), ['y', '#8a5238', 0, .45, 0, .36, .6, .36], ['y', '#f0c592', 0, .77, 0, .36, .05, .36], ['y', '#b87a50', 0, .8, 0, .2, .02, .2], ['c', '#8a5238', -.46, .55, 0, .08, .4, .08, 0, 0, 1.1], ['c', '#8a5238', .46, .55, 0, .08, .4, .08, 0, 0, -1.1], ...eyePair(.52, .34, .14, .075)] },
  { id: 'mud', name: 'Mudling', hp: 26, sp: 3.2, a: 8, r: .6, sc: 1.3, n: 5, from: .7, xp: 1, split: 1, m: [['s', '#7b4a42', 0, .28, 0, .55, .36, .5], ['s', '#94604f', 0, .55, 0, .36, .3, .34], ['s', '#7b4a42', .42, .16, .25, .18, .16, .18], ...eyePair(.6, .3, .14, .08)] },
  { id: 'fuse', name: 'Fusecap', hp: 10, sp: 6.2, a: 18, r: .45, sc: 1.1, n: 3, from: 1.3, xp: 1, boom: 1, m: [...foot(INK, .2, .12), ['s', '#ffe3c0', 0, .42, 0, .24, .34, .24], ['s', '#c9302c', 0, .74, 0, .46, .32, .46], ['s', '#ffd24a', .2, .96, .18, .09, .07, .09], ['s', '#ffd24a', -.24, .92, .1, .08, .07, .08], ['y', INK, 0, 1.14, 0, .03, .26, .03], ['s', '#ffb02e', 0, 1.3, 0, .1, .12, .1], ...eyePair(.44, .22, .1, .06)] },
  { id: 'gust', name: 'Gustling', hp: 22, sp: 4, a: 5, r: .6, sc: 1.3, n: 3, from: 2, xp: 2, fly: .9, push: 1, m: [['s', '#f4c9cf', 0, .4, 0, .46, .34, .36], ['s', '#ffdfe0', -.36, .34, 0, .28, .24, .26], ['s', '#ffdfe0', .38, .36, -.04, .3, .24, .26], ['s', '#ffdfe0', .08, .64, -.06, .3, .26, .26], ['s', '#e5a4b2', 0, .2, 0, .4, .14, .28], ...eyePair(.44, .33, .15, .08), ['s', INK, 0, .27, .33, .08, .06, .05]] },
  { id: 'shard', name: 'Shardback', hp: 80, sp: 2.6, a: 14, r: .8, sc: 1.6, n: 2, from: 3, xp: 4, shell: 1, m: [['b', '#56557a', 0, .42, -.05, .8, .5, .9, .1, .2], ['b', '#6d6c94', -.15, .72, -.15, .5, .45, .6, .3, .5, .2], ['c', '#8886b0', .2, .98, -.2, .2, .6, .2, -.3, 0, -.3], ['c', '#8886b0', -.25, 1.02, -.25, .18, .5, .18, -.3, 0, .3], ['b', '#3c3a58', -.42, .14, .35, .2, .28, .24], ['b', '#3c3a58', .42, .14, .35, .2, .28, .24], ...eyePair(.42, .46, .18, .08)] },
  { id: 'drown', name: 'Drowner', hp: 260, sp: 3.4, a: 16, r: 1, sc: 2.1, n: 0, from: 2.4, xp: 15, elite: 1, slow: 1, m: [['c', '#2a6fb8', 0, .75, 0, .5, 1.5, .45], ['s', '#3f9ad8', 0, 1.05, .02, .36, .4, .34], ['y', '#8fe6f2', 0, .08, 0, .72, .06, .72], ['s', '#2a6fb8', -.5, .8, .25, .12, .42, .14, -.6, 0, -.5], ['s', '#2a6fb8', .5, .8, .25, .12, .42, .14, -.6, 0, .5], ['s', '#1c3c70', 0, .88, .32, .14, .12, .08], ...eyePair(1.14, .32, .15, .085)] },
  { id: 'antler', name: 'Antlerhorn', hp: 380, sp: 4, a: 22, r: 1.1, sc: 2.1, n: 0, from: 3.6, xp: 20, elite: 1, dash: 1, m: [['s', '#4c3a5e', 0, .85, -.1, .36, .36, .62], ['s', '#3c2d4c', 0, 1.05, .3, .3, .4, .3], ['s', '#4c3a5e', 0, 1.35, .55, .2, .2, .34], ['b', '#2c2138', -.2, .3, .25, .11, .6, .11], ['b', '#2c2138', .2, .3, .25, .11, .6, .11], ['b', '#2c2138', -.2, .3, -.45, .11, .6, .11], ['b', '#2c2138', .2, .3, -.45, .11, .6, .11], ['c', '#f3d9a8', -.4, 1.8, .45, .07, .8, .07, 0, 0, .7], ['c', '#f3d9a8', .4, 1.8, .45, .07, .8, .07, 0, 0, -.7], ['c', '#f3d9a8', -.5, 1.98, .45, .06, .5, .06, 0, 0, -.1], ['c', '#f3d9a8', .5, 1.98, .45, .06, .5, .06, 0, 0, .1], ...eyePair(1.42, .8, .13, .07)] },
  { id: 'fir', name: 'The Hollow Fir', hp: 5200, sp: 2.5, a: 30, r: 2.2, sc: 4.2, n: 0, from: 99, xp: 0, boss: 1, m: [['y', '#4a3148', 0, .6, 0, .36, 1.2, .36], ['c', '#5b3c52', -.5, .14, .2, .16, .8, .16, 1.2, 0, .9], ['c', '#5b3c52', .5, .14, .2, .16, .8, .16, 1.2, 0, -.9], ['c', '#1f4488', 0, 1.45, 0, 1, 1, 1], ['c', '#27549f', 0, 2, 0, .78, .95, .78], ['c', '#3167b4', 0, 2.5, 0, .54, .9, .54], ['s', RED, -.2, .86, .34, .1, .13, .06], ['s', RED, .2, .86, .34, .1, .13, .06], ['b', '#ff8a3c', 0, .5, .35, .34, .12, .06], ['c', INK, -.95, 1.5, .2, .07, .9, .07, 0, 0, 1.2], ['c', INK, .95, 1.5, .2, .07, .9, .07, 0, 0, -1.2]] }];

// Rare drops. p: chance per beaten monster. Hearts are twice as likely while somebody is below 35% health.
const DROPS = [
  { id: 'heart', name: 'Heart', p: .011, c: '#ff4f70', heal: .3 },
  { id: 'bomb', name: 'Blast', p: .0035, c: '#ff8a3c', r: 15, d: 130 },
  { id: 'fury', name: 'Fury', p: .004, c: '#ff5a2e', time: 10, dmg: 1.6 },
  { id: 'swift', name: 'Swift', p: .004, c: '#ffe04a', time: 10, sp: 1.4 }];
const DROP_TEXT = { heart: 'Heart: health restored', bomb: 'Blast: everything near you explodes', fury: 'Fury: 60% more damage for 10 seconds', swift: 'Swift: 40% faster for 10 seconds' };
