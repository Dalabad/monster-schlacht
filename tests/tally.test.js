import { expect, test } from 'vitest';
import { foesOf, painOf } from '../src/systems/tally.js';
import { setG } from '../src/core/state.js';

test('damage taken is summed up per monster, all kinds of boss attacks together', () => {
  setG({ stage: 0 });
  const pain = painOf({ hurtBy: { mud: [3, 30], 'boss ring': [2, 50], 'boss touch': [1, 20] } });
  expect(pain.mud).toBe(30);
  expect(Object.keys(pain)).toHaveLength(2);
  expect(Object.values(pain).reduce((a, b) => a + b)).toBe(100);
});

test('a player who was never hit has no entries', () => {
  expect(painOf({ hurtBy: {} })).toEqual({});
});

test('the end screen lists the most dangerous monster first and leaves none out', () => {
  setG({ stage: 0 });
  const foes = foesOf({ slain: { mud: 90, gust: 5 }, hurtBy: { shard: [1, 40], mud: [2, 10] } });
  expect(foes.map((f) => f.id)).toEqual(['shard', 'mud', 'gust']);
  expect(foes[0]).toEqual({ id: 'shard', lost: 40, slain: 0 });
});
