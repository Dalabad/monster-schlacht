// Duo weapons: when one hero has weapon a and the other has weapon b, and they stay within DUO_RANGE, hits with a do something extra.
// do: what happens. look: what it is made of, see effects/duoLooks.js
export const DUO_RANGE = 15,
  DUOS = [
    {
      a: 'bow',
      b: 'cannon',
      name: 'Powder arrows',
      text: 'Arrows explode',
      do: 'blast',
      c: '#ffb050',
      look: 'fire',
    },
    {
      a: 'bow',
      b: 'storm',
      name: 'Lightning arrows',
      text: 'Arrows send lightning to 3 more enemies',
      do: 'chain',
      c: '#d8ccff',
      look: 'charge',
    },
    {
      a: 'axe',
      b: 'bow',
      name: 'Splinter axes',
      text: 'Axe hits burst',
      do: 'blast',
      c: '#ffd27a',
      look: 'gold',
    },
    {
      a: 'axe',
      b: 'bubble',
      name: 'Frost axes',
      text: 'Axes slow enemies and cut deeper',
      do: 'chill',
      c: '#8feaff',
      look: 'ice',
    },
    {
      a: 'rock',
      b: 'storm',
      name: 'Thunder rocks',
      text: 'Rocks send lightning to 3 more enemies',
      do: 'chain',
      c: '#b9a8ff',
      look: 'charge',
    },
    {
      a: 'rock',
      b: 'axe',
      name: 'Flint rocks',
      text: 'Rocks set enemies on fire',
      do: 'burn',
      c: '#ff8a3c',
      look: 'fire',
    },
    {
      a: 'bubble',
      b: 'storm',
      name: 'Charged bubbles',
      text: 'Bubbles send lightning to 3 more enemies',
      do: 'chain',
      c: '#a8d8ff',
      look: 'charge',
    },
    {
      a: 'spore',
      b: 'cannon',
      name: 'Burning cloud',
      text: 'The spore cloud sets enemies on fire',
      do: 'burn',
      c: '#ff8a3c',
      look: 'fire',
    },
    {
      a: 'spore',
      b: 'bubble',
      name: 'Cold mist',
      text: 'The spore cloud slows enemies and hurts more',
      do: 'chill',
      c: '#b8f4ff',
      look: 'ice',
    },
    {
      a: 'log',
      b: 'cannon',
      name: 'Burning log',
      text: 'The log sets enemies on fire',
      do: 'burn',
      c: '#ff8a3c',
      look: 'fire',
    },
    {
      a: 'log',
      b: 'rock',
      name: 'Avalanche',
      text: 'The log throws up bursts of stone',
      do: 'blast',
      c: '#c8ccd8',
      look: 'stone',
    },
    {
      a: 'bees',
      b: 'spore',
      name: 'Poison bees',
      text: 'Stings poison enemies',
      do: 'burn',
      c: '#9fd66a',
      look: 'poison',
    },
    {
      a: 'bees',
      b: 'axe',
      name: 'Splinter bees',
      text: 'Stings burst',
      do: 'blast',
      c: '#ffc928',
      look: 'gold',
    },
    {
      a: 'whip',
      b: 'storm',
      name: 'Live wire',
      text: 'Lashes send lightning to 3 more enemies',
      do: 'chain',
      c: '#d8ccff',
      look: 'charge',
    },
    {
      a: 'whip',
      b: 'hammer',
      name: 'Red-hot rope',
      text: 'Lashes set enemies on fire',
      do: 'burn',
      c: '#ff8a3c',
      look: 'fire',
    },
    {
      a: 'hammer',
      b: 'frost',
      name: 'Ice breaker',
      text: 'Hammer hits burst',
      do: 'blast',
      c: '#b8f4ff',
      look: 'ice',
    },
    {
      a: 'quill',
      b: 'spore',
      name: 'Poison quills',
      text: 'Quills poison enemies',
      do: 'burn',
      c: '#9fd66a',
      look: 'poison',
    },
    {
      a: 'quill',
      b: 'frost',
      name: 'Icicles',
      text: 'Quills slow enemies and cut deeper',
      do: 'chill',
      c: '#b8f4ff',
      look: 'ice',
    },
    {
      a: 'twig',
      b: 'mine',
      name: 'Burning boomerang',
      text: 'The boomerang sets enemies on fire',
      do: 'burn',
      c: '#ff8a3c',
      look: 'fire',
    },
    {
      a: 'twig',
      b: 'bow',
      name: 'Splinter boomerang',
      text: 'Boomerang hits burst',
      do: 'blast',
      c: '#ffd27a',
      look: 'gold',
    },
    {
      a: 'frost',
      b: 'bubble',
      name: 'Ice bubbles',
      text: 'The icy breath cuts deeper',
      do: 'chill',
      c: '#8feaff',
      look: 'ice',
    },
    {
      a: 'mine',
      b: 'rock',
      name: 'Stone mines',
      text: 'Mines throw up bursts of stone',
      do: 'blast',
      c: '#c8ccd8',
      look: 'stone',
    },
    {
      a: 'mine',
      b: 'storm',
      name: 'Thunder mines',
      text: 'Mines send lightning to 3 more enemies',
      do: 'chain',
      c: '#b9a8ff',
      look: 'charge',
    },
  ];

/* what an effect does, as a share of the damage of the hit. gap: seconds between two effects of one hero.
   blast: also on everything within r. chain: on `jumps` more monsters. chill: slow for `time` seconds. burn: every `every` seconds, for `time` seconds */
export const DUO_DOES = {
  gap: 0.25,
  blast: { d: 0.75, r: 2.6 },
  chain: { d: 0.8, jumps: 3, far: 7 },
  chill: { d: 0.7, time: 2.5 },
  burn: { d: 0.55, every: 0.5, time: 3 },
};

/* the duos that weapon a sets off, with the heroes who are close enough */
export const duosWith = (a, close) => DUOS.filter((D) => D.a === a && close.some((q) => q.w[D.b]));

/* one duo of a list: the one that is already shown if it still fits, otherwise any. null: none fits */
export const duoFrom = (list, shown, random = Math.random) =>
  list.includes(shown) ? shown : (list[Math.floor(random() * list.length)] ?? null);

// The bond between two heroes who are close: it hurts each monster that touches it, `every` so many seconds. base, grow: see bondDamage, reach: how close to the line, min: heroes closer than this have no bond between them
export const BOND = { near: 15, min: 1.5, every: 0.2, base: 15, grow: 3, reach: 0.35 };

/* damage per second to each monster in the bond. The guide shows this formula to the players. */
export const bondDamage = (level) => BOND.base + BOND.grow * level;

// Team attack: kills near each other fill a shared bar, then both heroes press the key within `time` seconds
export const POWER = {
  near: 15,
  kill: 0.014,
  elite: 0.09,
  time: 8 /* seconds the partner has to answer */,
  r: 17,
  /* the part of their health that monsters lose */
  hit: { foe: 1.2, elite: 0.6, core: 0.35, boss: 0.05 },
};

// The giant acorn: one hero carries it to a shrine and cannot fight, the other protects them. Both get a choice of epic and legendary cards.
export const CARRY = { first: 70, again: 100, speed: 0.62, min: 45, max: 80, reach: 4.6, pack: 7 },
  SHIELD = 15; // SHIELD: seconds at a trader without being hurt, online
