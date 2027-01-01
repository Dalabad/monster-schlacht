import { expect, test } from 'vitest';
import { bondDamage } from '../src/config/team.js';
import { pairsOf, touching } from '../src/systems/bondRules.js';

const at = (x, z = 0) => ({ x, z }),
  foe = (x, z, dead) => ({ x, z, dead, d: { r: 0.5 } }),
  near = (l) => (p, r) => l.filter((q) => q !== p && Math.hypot(p.x - q.x, p.z - q.z) < r);

test('two heroes who are close make one bond, not two', () => {
  const l = [at(0), at(5)];
  expect(pairsOf(l, near(l))).toEqual([[l[0], l[1]]]);
});

test('heroes who are too far apart have no bond', () => {
  const l = [at(0), at(16)];
  expect(pairsOf(l, near(l))).toEqual([]);
});

test('four heroes never have more than three bonds', () => {
  const l = [at(0), at(4), at(9), at(13)];
  expect(pairsOf(l, near(l)).length).toBeLessThanOrEqual(3);
});

test('the bond touches monsters on the line, also at its edge, but not beside or behind it', () => {
  const on = foe(5, 0.8),
    l = [on, foe(5, 0.9), foe(-2, 0), foe(3, 0, true)];
  expect(touching(at(0), at(10), l)).toEqual([[on, 0.5]]);
});

test('the damage is the base and a fixed bonus for each level', () => {
  expect([1, 2, 20].map(bondDamage)).toEqual([18, 21, 75]);
});
