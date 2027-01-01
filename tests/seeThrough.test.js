import { ShaderLib } from 'three';
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/config/enemies.js';
import { VEIL, dotted, veil } from '../src/render/seeThrough.js';

// the hero runs away from the camera, which is 8.6 m behind and 3.2 m above the point it looks at
const hero = { x: 0, z: 0 },
  camera = { x: 0, y: 5.1, z: 8.6 },
  at = (d, x, z, sc = d.sc) => veil({ d, sc, x, y: 0, z }, 2, hero, 1.9, camera);

describe('big monsters in front of the camera', () => {
  const bosses = ENEMIES.filter((d) => d.boss);

  it.each(bosses.map((d) => [d.name, d]))('%s does not hide the hero', (_, d) => {
    for (let z = d.r + 0.5; z < 12; z += 0.5)
      expect(at(d, 0, z), `${z} m behind`).toBeGreaterThanOrEqual(0.75);
  });

  it.each(bosses.map((d) => [d.name, d]))('%s stays solid elsewhere', (_, d) => {
    for (const [x, z] of [
      [0, -d.r - 0.5],
      [d.r + 0.5, 0],
      [-d.r - 0.5, 0],
      [0, -12],
      [9, 5],
      [0, 20],
    ])
      expect(at(d, x, z), `${x}, ${z}`).toBe(0);
  });

  it('leaves small monsters, nests and those below the line of sight solid', () => {
    const [stump] = ENEMIES,
      drowner = ENEMIES.find((d) => d.id === 'drown');
    expect(at(stump, 0, 3)).toBe(0);
    expect(
      at(
        ENEMIES.find((d) => d.core),
        0,
        3,
      ),
    ).toBe(0);
    expect(at(drowner, 0, 2)).toBeCloseTo(VEIL);
    expect(veil({ d: drowner, sc: 2, x: 0, y: 0, z: 5 }, 2, hero, 1.9, { x: 0, y: 14, z: 6 })).toBe(0);
  });

  it('puts the dots into the shaders of three.js', () => {
    for (const k of ['lambert', 'standard'])
      expect(dotted(ShaderLib[k].fragmentShader)).toContain('if(b<vSee)discard;');
  });
});
