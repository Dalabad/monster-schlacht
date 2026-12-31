import { describe, expect, it } from 'vitest';
import { LEVELS, SHADES, STEPS, cleanDetails, createPacer, stepRatio } from '../src/config/graphics.js';

/* the time until the pacer wants another step, in calls */
const until = (pacer, frame, want, most = 400) => {
  for (let i = 1; i <= most; i++) if (pacer(frame, true) === want) return i;
  return Infinity;
};
const calm = (pacer) => {
  for (let i = 0; i < 3; i++) pacer(1 / 60, true);
};

describe('graphics levels', () => {
  it('have a shadow setting that exists', () => {
    for (const level of LEVELS) expect(SHADES[level.shade]).toBeDefined();
  });

  it('never get sharper on the way down', () => {
    for (const height of [768, 1080, 1440, 2160])
      for (const screen of [1, 1.5, 2]) {
        const l = STEPS.map((_, i) => stepRatio(i, height, screen));
        for (let i = 1; i < l.length; i++) expect(l[i]).toBeLessThanOrEqual(l[i - 1]);
        expect(l[0]).toBeLessThanOrEqual(1.5);
      }
  });

  it('keep only details that exist', () => {
    expect(cleanDetails({ shade: 2, lamps: 5, fx: '1', other: 1 })).toEqual({ shade: 2 });
    expect(cleanDetails(undefined)).toEqual({});
  });
});

describe('automatic graphics', () => {
  it('goes down after two slow seconds, further when it is very slow', () => {
    const a = createPacer(),
      b = createPacer();
    calm(a);
    calm(b);
    expect(a(0.022, true)).toBe(0);
    expect(a(0.022, true)).toBe(1);
    b(0.05, true);
    expect(b(0.05, true)).toBe(3);
  });

  it('goes up after some good seconds, but only while the game stands still', () => {
    const pacer = createPacer();
    calm(pacer);
    for (let i = 0; i < 5; i++) pacer(1 / 60, true);
    expect(pacer(1 / 60, false)).toBe(0);
    for (let i = 0; i < 60; i++) expect(pacer(1 / 60, true)).toBe(0);
    expect(pacer(1 / 60, false)).toBe(-1);
    expect(pacer(1 / 60, false)).toBe(0);
  });

  it('waits longer after a better step was too much', () => {
    const pacer = createPacer(),
      play = (seconds) => {
        for (let i = 0; i < seconds; i++) pacer(1 / 60, true);
        return pacer(1 / 60, false);
      };
    calm(pacer);
    expect(play(10)).toBe(-1);
    expect(until(pacer, 0.025, 1)).toBeLessThan(5);
    expect(play(15)).toBe(0);
    expect(play(10)).toBe(-1);
  });
});
