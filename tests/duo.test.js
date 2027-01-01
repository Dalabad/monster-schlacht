import { expect, test } from 'vitest';
import { DUOS, duosWith } from '../src/config/team.js';
import { WEAPONS } from '../src/config/weapons.js';

test('a duo needs the second weapon on a hero who is close', () => {
  expect(duosWith('bow', [])).toEqual([]);
  expect(duosWith('bow', [{ w: { axe: 1 } }])).toEqual([]);
  expect(duosWith('bow', [{ w: { axe: 1 } }, { w: { cannon: 1 } }]).map((D) => D.name)).toEqual([
    'Powder arrows',
  ]);
});

test('only the first weapon of a pair sets the duo off', () => {
  expect(duosWith('cannon', [{ w: { bow: 1 } }])).toEqual([]);
});

test('every duo names two weapons that exist', () => {
  for (const D of DUOS) expect(WEAPONS[D.a] && WEAPONS[D.b]).toBeTruthy();
});
