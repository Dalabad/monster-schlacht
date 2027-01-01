import { describe, expect, it } from 'vitest';
import { FIGHTS, GUARD, OPEN, PHASES, THINGS } from '../src/config/bossFights.js';
import { ENEMIES } from '../src/config/enemies.js';
import { bossTakes, gateOf, guardOf } from '../src/systems/bossRules.js';

const bosses = ENEMIES.filter((e) => e.boss),
  boss = (id, more) => ({
    d: bosses.find((e) => e.id === id),
    max: 900,
    hp: 900,
    x: 0,
    z: 0,
    dir: 0,
    ...more,
  });

describe('boss fights', () => {
  it('give every boss a weakness in each phase that can be reached', () => {
    expect(Object.keys(FIGHTS).sort()).toEqual(bosses.map((e) => e.id).sort());
    for (const f of Object.values(FIGHTS)) {
      expect(f.need).toHaveLength(PHASES);
      if (!f.thing) continue;
      expect(THINGS).toHaveProperty(f.thing);
      f.need.forEach((n, i) => expect(f.count[i]).toBeGreaterThanOrEqual(n));
    }
  });

  it('never let damage through the armour end a phase or the fight', () => {
    for (const form of [1, 2, 3]) {
      const f = boss('gloom', { form });
      for (let i = 0; i < 100; i++) f.hp -= bossTakes(f, 50, false);
      expect(f.hp).toBeGreaterThan(gateOf(f));
    }
  });

  it('end only one phase with one huge hit on an open boss', () => {
    const f = boss('fir', { stun: 5 });
    f.hp -= bossTakes(f, 1e6, false);
    expect(f.hp).toBeCloseTo(600);
    Object.assign(f, { form: 3 });
    f.hp -= bossTakes(f, 1e6, false);
    expect(f.hp).toBe(0);
  });

  it('block most damage until the boss lies open, less from behind on the Frost Colossus', () => {
    const front = { x: 0, z: 5 },
      back = { x: 0, z: -5 };
    expect(guardOf(boss('fir'), back)).toBe(GUARD.part);
    expect(guardOf(boss('colos'), front)).toBe(GUARD.part);
    expect(guardOf(boss('colos'), back)).toBe(GUARD.back);
    expect(guardOf(boss('colos', { stun: 1 }), front)).toBe(OPEN.hit);
  });
});
