import { expect, test } from 'vitest';
import { ENEMIES } from '../src/config/enemies.js';
import { addToBook, book, known, newIn, unlocks } from '../src/systems/monsterBook.js';
import { setTot } from '../src/systems/tally.js';

const fall = (id) => {
  const k = ENEMIES.findIndex((e) => e.id === id);
  return unlocks({ k, d: ENEMIES[k] });
};

test('a kind with a nest needs its nest, all others a kill', () => {
  expect(fall('mud')).toBe('');
  expect(fall('heart1')).toBe('mud');
  expect(fall('heart4')).toBe('shard');
  expect(fall('wolf')).toBe('wolf');
  expect(fall('grim')).toBe('grim');
});

test('every monster can be unlocked', () => {
  const all = new Set(ENEMIES.map((e) => fall(e.id)).filter(Boolean));
  expect(all.size).toBe(ENEMIES.filter((e) => !e.core).length);
});

test('another save adds monsters but never locks one, and nonsense is ignored', () => {
  expect(addToBook(['wolf'])).toBe(true);
  expect(addToBook(['fir', 'nobody', 7, 'heart0'])).toBe(true);
  expect(addToBook(undefined)).toBe(false);
  expect(addToBook(['fir'])).toBe(false);
  expect(book).toEqual(['fir', 'wolf']);
});

test('kills of earlier versions count', () => {
  setTot({ f: { boar: 3, fuse: 9 } });
  expect(known('boar')).toBe(true);
  expect(known('fuse')).toBe(false);
});

test('only monsters that were still locked are announced, and once', () => {
  setTot({ f: { boar: 3 } });
  expect(newIn(['boar', 'mud'])).toEqual({ more: true, fresh: ['mud'] });
  expect(newIn(['boar', 'mud'])).toEqual({ more: false, fresh: [] });
});
