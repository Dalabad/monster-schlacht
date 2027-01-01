import { expect, test } from 'vitest';
import { DUO_GAIN, duoKey } from '../src/config/duoGain.js';
import { DUO_HELPS, LOOT_CARDS, TEAM_CARDS, VALLEY_CARDS } from '../src/config/guide.js';
import { ENEMIES } from '../src/config/enemies.js';
import { MONSTER_TEXTS } from '../src/config/monsterTexts.js';
import { BOND, DUOS, bondDamage } from '../src/config/team.js';

const CARDS = [...TEAM_CARDS, ...VALLEY_CARDS, ...LOOT_CARDS];

test('the guide knows how much every duo improves, and no others', () => {
  expect(Object.keys(DUO_GAIN).sort()).toEqual(DUOS.map(duoKey).sort());
  for (const D of DUOS) expect(DUO_HELPS[D.do].tiles).toHaveLength(2);
});

test('the numbers follow the rules', () => {
  expect(DUO_HELPS.blast.tiles[0][0]).toBe('+75%');
  expect(DUO_HELPS.burn.tiles[1][0]).toBe('+330%');
  expect(TEAM_CARDS[0].tiles[0][0]).toBe(`${BOND.base} + ${BOND.grow} × level`);
  expect(bondDamage(20)).toBe(BOND.base + BOND.grow * 20);
});

test('every card has a picture, a title and a text', () => {
  for (const c of CARDS) for (const k of ['pic', 'title', 'text']) expect(c[k]).toBeTruthy();
});

test('every monster has a text, and the other tabs do not give away their names', () => {
  const list = ENEMIES.filter((e) => !e.core);
  expect(Object.keys(MONSTER_TEXTS).sort()).toEqual(list.map((e) => e.id).sort());
  const texts = JSON.stringify(CARDS);
  for (const e of list) expect(texts).not.toContain(e.name);
});

test('every number on a tile or a bar has an icon', () => {
  for (const c of [...CARDS, ...Object.values(DUO_HELPS)])
    for (const l of [...c.tiles, ...(c.bars || [])]) expect(l[2], `${l[0]} ${l[1]}`).toBeTruthy();
});
