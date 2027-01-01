import { expect, test } from 'vitest';
import { DUOS, duoFrom, duosWith } from '../src/config/team.js';
import { WEAPONS } from '../src/config/weapons.js';
import { LOOKS } from '../src/effects/duoLooks.js';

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

test('the duo that a weapon shows is the one that goes off, as long as it still fits', () => {
  const [a, b, c] = DUOS;
  for (const r of [0, 0.5, 0.99]) expect(duoFrom([a, b], b, () => r)).toBe(b);
  expect(duoFrom([a, b], c, () => 0)).toBe(a);
  expect(duoFrom([a, b], null, () => 0.99)).toBe(b);
  expect(duoFrom([], a)).toBe(null);
});

test('without a shown duo, all that fit are equally likely', () => {
  const l = DUOS.slice(0, 4),
    picks = Array.from({ length: 8 }, (_, i) => duoFrom(l, null, () => i / 8));
  for (const D of l) expect(picks.filter((p) => p === D)).toHaveLength(2);
});

test('every duo has a look, and the duos of one weapon look different', () => {
  for (const D of DUOS) expect(LOOKS[D.look], D.name).toBeTruthy();
  for (const a of new Set(DUOS.map((D) => D.a))) {
    const looks = DUOS.filter((D) => D.a === a).map((D) => D.look);
    expect(new Set(looks).size, a).toBe(looks.length);
  }
});

test('the look fits what the duo does', () => {
  const fits = {
    blast: ['fire', 'stone', 'gold', 'ice'],
    chain: ['charge'],
    chill: ['ice'],
    burn: ['fire', 'poison'],
  };
  for (const D of DUOS) expect(fits[D.do], D.name).toContain(D.look);
  for (const D of DUOS) if (D.name.startsWith('Poison')) expect(D.look).toBe('poison');
});
