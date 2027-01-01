import { expect, test } from 'vitest';
import { DUO_GAIN, duoKey } from '../src/config/duoGain.js';
import { DUO_HELPS, TEAM_CARDS, VALLEY_CARDS } from '../src/config/guide.js';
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

test('the strong monsters have names instead of "big"', () => {
  const texts = JSON.stringify([...TEAM_CARDS, ...VALLEY_CARDS]);
  expect(texts).toContain('Drowner or Antlerhorn');
  expect(texts).not.toMatch(/big monster/i);
});
