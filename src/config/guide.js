import { EASY } from './difficulty.js';
import { DROPS } from './drops.js';
import { COIN_NEAR, chestPrice, coinsFor } from './economy.js';
import { ENEMIES } from './enemies.js';
import { BELL_TIME, MAGNET, SHRINE_TIME } from './places.js';
import { RUN_TIME } from './rules.js';
import { BOND, CARRY, DUO_DOES, POWER, SHIELD, bondDamage } from './team.js';

/* The texts of the guide. The numbers come from the rules themselves, so the guide stays right when the balance changes. */
const pct = (part) => `${Math.round(part * 100)}%`;

/* the strong monsters with the orange health bar, by their names: the players know no other word for them */
export const STRONG = ENEMIES.filter((e) => e.elite);

const strong = (word) => STRONG.map((e) => e.name).join(` ${word} `),
  purse = ENEMIES.filter((e) => e.xp && !e.elite).map(coinsFor);

/* what a duo effect does with one hit. tiles: [number, text]. extra: more damage to the monster that is hit, others: damage to each one around it, both as a share of the hit */
export const DUO_HELPS = {
  blast: {
    tiles: [
      ['+' + pct(DUO_DOES.blast.d), 'on the monster that is hit'],
      [pct(DUO_DOES.blast.d), `on all others within ${DUO_DOES.blast.r} m`],
    ],
    extra: DUO_DOES.blast.d,
    others: DUO_DOES.blast.d,
  },
  chain: {
    tiles: [
      ['+' + DUO_DOES.chain.jumps, 'more monsters hit by lightning'],
      [pct(DUO_DOES.chain.d), 'of the damage on each of them'],
    ],
    extra: 0,
    others: DUO_DOES.chain.d,
  },
  chill: {
    tiles: [
      ['+' + pct(DUO_DOES.chill.d), 'on the monster that is hit'],
      ['½ speed', `for that monster, ${DUO_DOES.chill.time} s long`],
    ],
    extra: DUO_DOES.chill.d,
    others: 0,
  },
  burn: {
    tiles: [
      ['+' + pct(DUO_DOES.burn.d), `every ${DUO_DOES.burn.every} s, for ${DUO_DOES.burn.time} s`],
      ['+' + pct(burnTotal()), 'in total, if no new hit restarts it'],
    ],
    extra: burnTotal(),
    others: 0,
  },
};

function burnTotal() {
  return DUO_DOES.burn.d * (DUO_DOES.burn.time / DUO_DOES.burn.every);
}

/* a card: pic is a picture (see ui/guideCards.js), tiles are [number, text, pictures of monsters], formula is a list of such tiles and the signs between them, bars are [text, share from 0 to 1] */
export const TEAM_CARDS = [
  {
    pic: 'bond',
    title: 'The bond',
    text: 'Stand close to a friend and a band of light joins you. It burns every monster that touches it.',
    tiles: [
      [`${BOND.near} m`, 'longest bond'],
      [bondDamage(1), 'at level 1'],
      [bondDamage(20), 'at level 20'],
    ],
    formula: [[BOND.base, 'base'], '+', [BOND.grow, 'bonus'], '×', ['Level', 'of your team']],
    formulaTitle: 'Damage per second to each monster',
  },
  {
    pic: 'power',
    title: 'Team attack',
    text: 'Monsters you beat close together fill the star. When it is full, two of you {press} while standing close.',
    tiles: [
      [`${POWER.r} m`, 'reach of the blast'],
      [`${POWER.time} s`, 'for the friend to answer'],
    ],
    bars: [
      ['Other monsters', Math.min(1, POWER.hit.foe)],
      [strong('and'), POWER.hit.elite],
      ['Nests', POWER.hit.core],
      ['Boss', POWER.hit.boss],
    ],
    barTitle: 'Health they lose',
  },
  {
    pic: 'revive',
    title: 'Help a fallen friend',
    text: 'Go to them, {press} and stand still. Walking around makes it slower. A wave then hurts the monsters near you.',
    tiles: [
      ['3 s', 'with one helper'],
      ['50%', 'health, one helper'],
      ['75%', 'health, two helpers'],
    ],
  },
  {
    pic: 'nut',
    title: 'Giant acorn',
    text: 'One of you carries it to the marked shrine and cannot attack. The others protect them.',
    tiles: [
      [`${CARRY.first} s`, 'until the first one falls'],
      [`−${pct(1 - CARRY.speed)}`, 'speed while carrying'],
      ['Rare', 'card or better for everybody'],
    ],
  },
  {
    pic: 'share',
    title: 'XP and coins',
    text: `XP fills one shared bar, and then everybody picks a card of their own. When a monster falls, every player within ${COIN_NEAR} m gets all its coins. On Easy it is ${EASY.gain === 2 ? 'twice' : EASY.gain + ' times'} as much.`,
    tiles: [
      ['1 bar', 'of XP for all of you'],
      [
        `${Math.min(...purse)} to ${Math.max(...purse)} coins`,
        'from all other monsters, but some carry none',
      ],
      [`${coinsFor(STRONG[0])} coins`, `from a ${strong('or')}`, STRONG.map((e) => e.id)],
    ],
  },
];

export const VALLEY_CARDS = [
  {
    pic: 'nest',
    title: 'Monster nest',
    text: 'It breeds monsters until you destroy its heart. Then it stays quiet and gives bonus coins. The arrow shows the nearest one.',
  },
  {
    pic: 'chest',
    title: 'Chest',
    text: '{Press} to open it with coins. You pick one of its cards. Each chest costs more than your last one.',
    tiles: [0, 1, 2].map((n) => [
      chestPrice(n),
      ['coins for the first', 'for the second', 'for the third'][n],
    ]),
  },
  {
    pic: 'royal',
    title: 'Golden chest',
    text: 'It stands on a hill. Stand on the glowing plates beside it. It gives full health and a card to everybody.',
    tiles: [
      ['1 plate', 'when you play alone, 3 s'],
      ['2 plates', 'in a team, 2.5 s together'],
    ],
  },
  {
    pic: 'shrine',
    title: 'Shrine',
    text: 'Stay in its circle until it is full. Monsters will come. Everybody gets a card.',
    tiles: [
      [`${SHRINE_TIME} s`, 'with one hero'],
      [`${SHRINE_TIME / 2} s`, 'with two heroes'],
    ],
  },
  {
    pic: 'magnet',
    title: 'Suction machine',
    text: 'It pulls all XP of the valley to itself, once. Stay close to it and collect.',
    tiles: [
      [MAGNET.cost, 'coins'],
      [`${MAGNET.time} s`, 'long'],
    ],
  },
  {
    pic: 'shop',
    title: 'Trader',
    text: 'Sells cards for coins. The price rises with each purchase and with your level. Better cards cost more.',
    tiles: [[`${SHIELD} s`, 'safe from monsters while you choose in an online game']],
  },
  {
    pic: 'bell',
    title: 'Boss bell',
    text: 'The boss comes by itself. If you are ready earlier, everybody stands in the circle of the bell.',
    tiles: [
      [`${RUN_TIME / 60} min`, 'until the boss comes'],
      [`${BELL_TIME} s`, 'in the circle calls it now'],
    ],
  },
  {
    pic: 'acorn',
    title: 'Golden acorns',
    text: 'You keep them after a run. In the menu under Unlocks they buy weapon slots and switch off cards you do not want.',
    tiles: [
      ['1', 'for each full minute'],
      ['+5', 'for a win'],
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
      d.heal && ['+' + pct(d.heal), 'health'],
      d.r && [`${d.r} m`, 'around you'],
      d.dmg && ['+' + pct(d.dmg - 1), 'damage'],
      d.sp && ['+' + pct(d.sp - 1), 'speed'],
      d.time && [`${d.time} s`, 'long'],
    ].filter(Boolean),
  })),
];
