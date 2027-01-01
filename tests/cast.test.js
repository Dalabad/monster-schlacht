import { expect, test } from 'vitest';
import { ENEMIES, isNew } from '../src/config/enemies.js';
import { bossOf, castOf } from '../src/systems/cast.js';

const runs = Array.from({ length: 3000 }, (_, i) => 1 + i * 333331),
  kinds = ENEMIES.filter((e) => !e.core);

test('all players of a run get the same monsters', () => {
  for (const run of runs.slice(0, 50)) expect([...castOf(run)]).toEqual([...castOf(run)]);
});

test('each run has only some monsters, and every valley brings new ones', () => {
  for (const run of runs) {
    const cast = kinds.filter((e) => castOf(run).has(e.id)),
      count = (fits) => cast.filter(fits).length;
    expect(castOf(run).has('stump')).toBe(true);
    expect(count((e) => !isNew(e) && !e.boss && !e.elite)).toBe(5);
    expect(count((e) => e.elite)).toBe(2);
    expect(count((e) => isNew(e) === 1)).toBe(3);
    expect(count((e) => isNew(e) === 2)).toBe(3);
    expect(count((e) => e.boss)).toBe(kinds.filter((e) => e.boss).length);
  }
});

test('no monster is much rarer than the others of its group', () => {
  const part = (id) => runs.filter((run) => castOf(run).has(id)).length / runs.length;
  for (const e of kinds) {
    if (e.boss || e.id === 'stump') continue;
    expect(part(e.id)).toBeCloseTo(isNew(e) ? 3 / 5 : 0.5, 1);
  }
});

test('each boss comes in its home valley, later any, and never the same one twice in a row', () => {
  const seen = new Set();
  for (const run of runs.slice(0, 600)) {
    const line = [0, 1, 2, 3, 4, 5].map((stage) => bossOf(run, stage));
    line.forEach((boss, stage) => {
      if (stage < 3) expect(boss.home).toBe(stage);
      else seen.add(boss.id);
      if (stage) expect(boss).not.toBe(line[stage - 1]);
    });
  }
  expect(seen.size).toBe(kinds.filter((e) => e.boss).length);
});
