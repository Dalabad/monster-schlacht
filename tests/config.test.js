import { describe, expect, it } from 'vitest';
import { EASY, HARD, bossHp, foeHealth, foeHit, foeTeam, grown } from '../src/config/difficulty.js';
import { chestPrice, coinsFor, points } from '../src/config/economy.js';
import { ENEMIES } from '../src/config/enemies.js';
import { HERO_STATS } from '../src/config/heroes.js';
import { acornsFor } from '../src/config/progress.js';
import { RARE, UP_CAP, makeUp, rollRarity, upFits } from '../src/config/upgrades.js';
import { WEAPONS } from '../src/config/weapons.js';

describe('content', () => {
  it('gives every hero a starting weapon that exists', () => {
    for (const hero of Object.values(HERO_STATS)) expect(WEAPONS).toHaveProperty(hero.w);
  });

  it('has a different id for every monster that is not a nest', () => {
    const ids = ENEMIES.filter((enemy) => !enemy.core).map((enemy) => enemy.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('weapon upgrades', () => {
  it('only offer stats that fit the weapon, and stay below the cap', () => {
    for (const weapon of Object.keys(WEAPONS))
      for (let rarity = 0; rarity < RARE.length; rarity++)
        for (let i = 0; i < 50; i++)
          for (const [stat, amount] of makeUp(weapon, rarity)) {
            expect(upFits(weapon, stat)).toBeTruthy();
            expect(amount).toBeGreaterThan(0);
            expect(amount).toBeLessThanOrEqual(UP_CAP[stat]);
          }
  });

  it('offer nothing more once every stat is at its cap', () => {
    for (const weapon of Object.keys(WEAPONS)) expect(makeUp(weapon, 3, UP_CAP)).toEqual([]);
  });

  it('are rarer the better they are', () => {
    const count = RARE.map(() => 0);
    for (let i = 0; i < 20000; i++) count[rollRarity(0)]++;
    expect(count).toEqual([...count].sort((a, b) => b - a));
  });
});

describe('difficulty', () => {
  it('lets monsters grow with time, faster on Hard', () => {
    expect(grown(0, 0.12, 0.16, false)).toBe(1);
    expect(grown(8, 0.12, 0.16, false)).toBeGreaterThan(grown(4, 0.12, 0.16, false));
    expect(grown(8, 0.12, 0.16, true)).toBeGreaterThan(grown(8, 0.12, 0.16, false));
  });

  /* the numbers of the game before these formulas moved to one place */
  it('grows monsters by the same factors in the fight and in the guide', () => {
    expect(foeHealth(0, false, 2)).toBe(1);
    expect(foeHealth(5, false, 1)).toBeCloseTo(1 + 0.6 + 9 * 0.16 * 0.6);
    expect(foeHealth(5, true, 2)).toBeCloseTo(1.3 * (1 + 0.6 + 9 * 0.16 + 5 * 0.06 * 1.6));
    expect(foeHealth(5, false, 1, 9)).toBe(9);
    expect(foeHit(5, false, 2)).toBeCloseTo(1 + 0.4 + 9 * 0.05 * 0.6 + 0.175);
    expect([1, 2, 3, 4].map(foeTeam)).toEqual([1, 1.5, 1.75, 2]);
  });

  it('makes hits weaker on Easy and stronger on Hard', () => {
    expect(EASY.dmg).toBeLessThan(1);
    expect(HARD.dmg).toBeGreaterThan(1);
  });

  it('gives bosses more health in larger teams and later valleys', () => {
    expect(bossHp(0, false, 2)).toBeGreaterThan(bossHp(0, false, 1));
    expect(bossHp(1, false, 1)).toBeGreaterThan(bossHp(0, false, 1));
  });
});

describe('rewards', () => {
  it('raise the price of every further chest', () => {
    expect([0, 1, 2, 3].map(chestPrice)).toEqual([30, 50, 80, 120]);
  });

  it('pay points but no coins for a boss', () => {
    expect(coinsFor({ boss: true })).toBe(0);
    expect(points({ boss: true })).toBe(1000);
  });

  it('give more golden acorns on Hard and fewer on Easy', () => {
    const normal = acornsFor(600, true);
    expect(acornsFor(600, true, false, true)).toBeLessThan(normal);
    expect(acornsFor(600, true, true)).toBeGreaterThan(normal);
  });
});
