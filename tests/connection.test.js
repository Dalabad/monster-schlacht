import { describe, expect, it } from 'vitest';
import { AHEAD, FAR, runOn, share, speedOf } from '../src/net/glide.js';
import { ASK, MAX_PATIENCE, PATIENCE, lineWatch } from '../src/net/lineWatch.js';

/* looks at the line every ASK ms from one time to another. Returns when it was called dead. */
function look(watch, from, to, each = () => {}) {
  const dead = [];
  for (let t = from; t <= to; t += ASK) {
    each(t);
    if (watch.dead(t)) {
      dead.push(t);
      watch.renew(t);
    }
  }
  return dead;
}

describe('a partner without news', () => {
  it('runs on for a moment and then stops', () => {
    expect(runOn(0, 0, 10, 0, 0.1)[0]).toBeCloseTo(1);
    expect(runOn(0, 0, 10, 0, 5)[0]).toBeCloseTo(10 * AHEAD);
  });

  it('glides back and only jumps over a very long way', () => {
    expect(share(13, 1 / 60)).toBeLessThan(0.2);
    expect(share(FAR + 1, 1 / 60)).toBe(1);
  });

  it('does not run after a jump to another place', () => {
    expect(speedOf(1, 0, 0.1)).toEqual([10, 0]);
    expect(speedOf(100, 0, 0.1)).toEqual([0, 0]);
    expect(speedOf(1, 0, 0)).toEqual([0, 0]);
  });
});

describe('the line to the server', () => {
  it('stays while the server answers', () => {
    const w = lineWatch(0);
    expect(look(w, 0, 60000, (t) => w.hear(t, t - 20))).toEqual([]);
    expect(w.report(60000)).toMatchObject({ delay: 20, again: 0 });
  });

  it('is replaced soon after it went silent, then with more and more patience', () => {
    const w = lineWatch(0);
    w.hear(0, 0);
    const dead = look(w, 0, 30000);
    expect(dead[0]).toBeLessThanOrEqual(PATIENCE + ASK);
    for (let i = 2; i < dead.length; i++)
      expect(dead[i] - dead[i - 1]).toBeGreaterThanOrEqual(dead[i - 1] - dead[i - 2]);
    expect(dead.at(-1) - dead.at(-2)).toBeLessThanOrEqual(MAX_PATIENCE + ASK);
    expect(w.report(30000)).toMatchObject({ gap: 30000, again: dead.length });
  });

  it('is left alone with an older server that does not answer', () => {
    expect(look(lineWatch(0), 0, 20000)).toEqual([]);
  });

  it('is left alone when this device was asleep', () => {
    const w = lineWatch(0);
    w.hear(0, 0);
    expect(w.dead(60000)).toBe(false);
    expect(w.report(60000).gap).toBe(0);
  });
});
