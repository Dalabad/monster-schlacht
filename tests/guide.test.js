import { expect, test } from 'vitest';
import { DUO_GAIN, duoKey } from '../src/config/duoGain.js';
import { DUO_HELPS, TEAM_CARDS, VALLEY_CARDS } from '../src/config/guide.js';
import { ENEMIES } from '../src/config/enemies.js';
import { MONSTER_TEXTS } from '../src/config/monsterTexts.js';
import { DUOS } from '../src/config/team.js';

test('the guide knows how much every duo improves, and no others', () => {
  expect(Object.keys(DUO_GAIN).sort()).toEqual(DUOS.map(duoKey).sort());
  for (const D of DUOS) expect(DUO_HELPS[D.do].tiles).toHaveLength(2);
});

test('the numbers follow the rules', () => {
  expect(DUO_HELPS.blast.tiles[0][0]).toBe('+75%');
  expect(DUO_HELPS.burn.tiles[1][0]).toBe('+330%');
});

test('every card has a picture, a title and a text', () => {
  for (const c of [...TEAM_CARDS, ...VALLEY_CARDS])
    for (const k of ['pic', 'title', 'text']) expect(c[k]).toBeTruthy();
});

test('every monster has a text, and the other tabs do not give away their names', () => {
  const list = ENEMIES.filter((e) => !e.core);
  expect(Object.keys(MONSTER_TEXTS).sort()).toEqual(list.map((e) => e.id).sort());
  const texts = JSON.stringify([...TEAM_CARDS, ...VALLEY_CARDS]);
  for (const e of list) expect(texts).not.toContain(e.name);
});

test('every number on a tile, a bar or in the formula has an icon', () => {
  for (const c of [...TEAM_CARDS, ...VALLEY_CARDS, ...Object.values(DUO_HELPS)])
    for (const l of [...(c.tiles || []), ...(c.bars || []), ...(c.formula || []).filter(Array.isArray)])
      expect(l[2], `${l[0]} ${l[1]}`).toBeTruthy();
});
