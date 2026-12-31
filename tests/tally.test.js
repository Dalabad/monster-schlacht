import { expect, test } from 'vitest';
import { painOf } from '../src/systems/tally.js';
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
