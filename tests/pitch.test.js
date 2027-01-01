import { expect, test } from 'vitest';
import { pitcher } from '../src/audio/pitch.js';

const semitones = (rate) => 12 * Math.log2(rate);

test('no pitch is near one of the two before it', () => {
  const next = pitcher(3),
    l = Array.from({ length: 500 }, () => semitones(next()));
  for (let i = 1; i < l.length; i++)
    for (const j of [i - 1, i - 2]) if (j >= 0) expect(Math.abs(l[i] - l[j])).toBeGreaterThan(0.85);
});

test('the pitch stays in its range and uses all of it', () => {
  const next = pitcher(3),
    l = Array.from({ length: 500 }, () => semitones(next()));
  expect(Math.max(...l)).toBeLessThanOrEqual(3.3);
  expect(Math.min(...l)).toBeGreaterThanOrEqual(-3.3);
  expect(new Set(l.map((s) => Math.round(s / 1.5))).size).toBe(5);
});
