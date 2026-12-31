import { describe, expect, it } from 'vitest';
import { CAP } from '../src/config/upgrades.js';
import { pack, packPos, unpack, unpackPos } from '../src/net/pack.js';
import { cleanBuild, cleanCard, num } from '../src/net/validate.js';

describe('packed numbers', () => {
  it('come back unchanged', () => {
    for (const value of [0, 1, 90, 91, 4000, 8280]) expect(unpack(pack(value), 0)).toBe(value);
  });

  it('keep positions on the map to a few centimetres', () => {
    for (const metres of [-199, -12.34, 0, 0.07, 187.5])
      expect(Math.abs(unpackPos(packPos(metres), 0) - metres)).toBeLessThan(0.026);
  });

  it('read broken text as zero', () => {
    expect(unpack('\\\\', 0)).toBe(0);
    expect(unpack('', 0)).toBe(0);
  });
});

describe('data from other players', () => {
  it('is limited to the allowed range', () => {
    expect(num(5, 0, 3)).toBe(3);
    expect(num(NaN, 0, 3)).toBe(0);
    expect(num('2', 0, 3, 1)).toBe(1);
  });

  it('cannot bring unknown weapons or stats above the cap', () => {
    const build = cleanBuild({
      w: { bow: 1, laser: 1 },
      s: { crit: 9999, cheat: 5 },
      u: { bow: { nope: 3 } },
    });
    expect(build).toEqual({ w: { bow: 1 }, s: { crit: CAP.crit }, u: {} });
  });

  it('survives values of any type', () => {
    for (const junk of [null, undefined, 7, 'text', [], {}, { t: 'x', k: '__proto__' }]) {
      expect(cleanBuild(junk)).toEqual({ w: {}, s: {}, u: {} });
      expect(cleanCard(junk)).toBeFalsy();
    }
  });
});
