import { EASY } from './difficulty.js';
import { DROPS } from './drops.js';
import { COIN_NEAR, chestPrice, coinsFor } from './economy.js';
import { ENEMIES } from './enemies.js';
import { NEST } from './nests.js';
import { BELL_TIME, MAGNET, SHRINE_TIME } from './places.js';
import { RUN_TIME } from './rules.js';
import { BOND, CARRY, DUO_DOES, POWER, SHIELD, bondDamage } from './team.js';

/* The texts of the guide. The numbers come from the rules themselves, so the guide stays right when the balance changes. */
const pct = (part) => `${Math.round(part * 100)}%`;

const purse = ENEMIES.filter((e) => e.xp).map(coinsFor);

/* what a duo effect does with one hit. tiles: [number, text, icon]. extra: more damage to the monster that is hit, others: damage to each one around it, both as a share of the hit */
export const DUO_HELPS = {
  blast: {
    tiles: [
      ['+' + pct(DUO_DOES.blast.d), 'on the monster that is hit', 'dmg'],
      [pct(DUO_DOES.blast.d), `on all others within ${DUO_DOES.blast.r} m`, 'area'],
    ],
    extra: DUO_DOES.blast.d,
    others: DUO_DOES.blast.d,
  },
  chain: {
    tiles: [
      ['+' + DUO_DOES.chain.jumps, 'more monsters hit by lightning', 'storm'],
      [pct(DUO_DOES.chain.d), 'of the damage on each of them', 'dmg'],
    ],
    extra: 0,
    others: DUO_DOES.chain.d,
  },
  chill: {
    tiles: [
      ['+' + pct(DUO_DOES.chill.d), 'on the monster that is hit', 'dmg'],
      ['½ speed', `for that monster, ${DUO_DOES.chill.time} s long`, 'speed'],
    ],
    extra: DUO_DOES.chill.d,
    others: 0,
  },
  burn: {
    tiles: [
      ['+' + pct(DUO_DOES.burn.d), `every ${DUO_DOES.burn.every} s, for ${DUO_DOES.burn.time} s`, 'glass'],
      ['+' + pct(burnTotal()), 'in total, if no new hit restarts it', 'dmg'],
    ],
    extra: burnTotal(),
    others: 0,
  },
};

function burnTotal() {
  return DUO_DOES.burn.d * (DUO_DOES.burn.time / DUO_DOES.burn.every);
}

/* a card: pic is a picture (see ui/guideCards.js), tiles are [number, text, icon], formula is a list of such tiles and the signs between them, bars are [text, share from 0 to 1, icon] */
export const TEAM_CARDS = [
  {
    pic: 'bond',
    title: 'The bond',
    text: 'Stand close to a friend and a band of light joins you. It burns every monster that touches it.',
    tiles: [
      [`${BOND.near} m`, 'longest bond', 'area'],
      [bondDamage(1), 'at level 1', 'dmg'],
      [bondDamage(20), 'at level 20', 'dmg'],
    ],
    formula: [
      [BOND.base, 'base', 'dmg'],
      '+',
      [BOND.grow, 'bonus', 'dmg'],
      '×',
      ['Level', 'of your team', 'xp'],
    ],
    formulaTitle: 'Damage per second to each monster',
  },
  {
    pic: 'power',
    title: 'Team attack',
    text: 'Monsters you beat close together fill the star. When it is full, two of you {press} while standing close.',
    tiles: [
      [`${POWER.r} m`, 'reach of the blast', 'area'],
      [`${POWER.time} s`, 'for the friend to answer', 'glass'],
    ],
    bars: [
      ['Most monsters', Math.min(1, POWER.hit.foe), 'skull'],
      ['Nests', POWER.hit.core, 'place-nest'],
      ['Boss', POWER.hit.boss, 'place-bell'],
    ],
    barTitle: 'Health they lose',
  },
  {
    pic: 'revive',
    title: 'Help a fallen friend',
    text: 'Go to them, {press} and stand still. Walking around makes it slower. A wave then hurts the monsters near you.',
    tiles: [
      ['3 s', 'with one helper', 'glass'],
      ['50%', 'health, one helper', 'hp'],
      ['75%', 'health, two helpers', 'hp'],
    ],
  },
  {
    pic: 'nut',
    title: 'Giant acorn',
    text: 'One of you carries it to the marked shrine and cannot attack. The others protect them.',
    tiles: [
      [`${CARRY.first} s`, 'until the first one falls', 'glass'],
      [`−${pct(1 - CARRY.speed)}`, 'speed while carrying', 'speed'],
      ['Rare', 'card or better for everybody', 'luck'],
    ],
  },
  {
    pic: 'share',
    title: 'XP and coins',
    text: `XP fills one shared bar, and then everybody picks a card of their own. When a monster falls, every player within ${COIN_NEAR} m gets all its coins. On Easy it is ${EASY.gain === 2 ? 'twice' : EASY.gain + ' times'} as much.`,
    tiles: [
      ['1 bar', 'of XP for all of you', 'xp'],
      [
        `${Math.min(...purse)} to ${Math.max(...purse)} coins`,
        'from a monster. Stronger ones give more, a few carry none',
        'coin',
      ],
    ],
  },
];

export const VALLEY_CARDS = [
  {
    pic: 'nest',
    title: 'Monster nest',
    text: 'It breeds monsters until you destroy its heart. Then it stays quiet and gives bonus coins. The arrow shows the nearest one.',
    tiles: [[`${NEST.coins}+`, 'bonus coins, more with each minute', 'coin']],
  },
  {
    pic: 'chest',
    title: 'Chest',
    text: '{Press} to open it with coins. You pick one of its cards. Each chest costs more than your last one.',
    tiles: [0, 1, 2].map((n) => [
      chestPrice(n),
      ['coins for the first', 'for the second', 'for the third'][n],
      'coin',
    ]),
  },
  {
    pic: 'royal',
    title: 'Golden chest',
    text: 'It stands on a hill. Stand on the glowing plates beside it. It gives full health and a card to everybody.',
    tiles: [
      ['1 plate', 'when you play alone, 3 s', 'area'],
      ['2 plates', 'in a team, 2.5 s together', 'area'],
    ],
  },
  {
    pic: 'shrine',
    title: 'Shrine',
    text: 'Stay in its circle until it is full. Monsters will come. Everybody gets a card.',
    tiles: [
      [`${SHRINE_TIME} s`, 'with one hero', 'glass'],
      [`${SHRINE_TIME / 2} s`, 'with two heroes', 'glass'],
    ],
  },
  {
    pic: 'magnet',
    title: 'Suction machine',
    text: 'It pulls all XP of the valley to itself, once. Stay close to it and collect.',
    tiles: [
      [MAGNET.cost, 'coins', 'coin'],
      [`${MAGNET.time} s`, 'long', 'glass'],
    ],
  },
  {
    pic: 'shop',
    title: 'Trader',
    text: 'Sells cards for coins. The price rises with each purchase and with your level. Better cards cost more.',
    tiles: [[`${SHIELD} s`, 'safe from monsters while you choose in an online game', 'armor']],
  },
  {
    pic: 'bell',
    title: 'Boss bell',
    text: 'The boss comes by itself. If you are ready earlier, everybody stands in the circle of the bell.',
    tiles: [
      [`${RUN_TIME / 60} min`, 'until the boss comes', 'glass'],
      [`${BELL_TIME} s`, 'in the circle calls it now', 'glass'],
    ],
  },
  {
    pic: 'acorn',
    title: 'Golden acorns',
    text: 'You keep them after a run. In the menu under Unlocks they buy weapon slots and switch off cards you do not want.',
    tiles: [
      ['1', 'for each full minute', 'nut'],
      ['+5', 'for a win', 'nut'],
    ],
  },
  ...DROPS.map((d) => ({
    small: true,
    pic: 'drop-' + d.id,
    title: d.name,
    text: {
      heart: 'Gives back health. Twice as likely while somebody is nearly down.',
      bomb: 'Everything near you explodes.',
      fury: 'You hit harder.',
      swift: 'You run faster.',
    }[d.id],
    tiles: [
      d.heal && ['+' + pct(d.heal), 'health', 'hp'],
      d.r && [`${d.r} m`, 'around you', 'area'],
      d.dmg && ['+' + pct(d.dmg - 1), 'damage', 'dmg'],
      d.sp && ['+' + pct(d.sp - 1), 'speed', 'speed'],
      d.time && [`${d.time} s`, 'long', 'glass'],
    ].filter(Boolean),
  })),
];
