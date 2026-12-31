import { ShaderChunk, ShaderLib } from 'three';
import { describe, expect, it } from 'vitest';

// The game changes shaders of three.js by replacing lines of text. If a new version of three.js words such a line differently, nothing is replaced and no error is shown.
const before = { ...ShaderChunk };
await import('../src/render/fog.js');

describe('changes to the shaders of three.js', () => {
  it.each(['fog_fragment', 'lights_fragment_begin'])('%s is changed', (name) => {
    expect(ShaderChunk[name]).not.toBe(before[name]);
  });

  it('finds the places for trees, fur and monsters', () => {
    const { vertexShader, fragmentShader } = ShaderLib.lambert;
    for (const chunk of ['begin_vertex', 'project_vertex', 'fog_vertex'])
      expect(vertexShader).toContain(`#include <${chunk}>`);
    for (const chunk of ['map_fragment', 'emissivemap_fragment', 'fog_fragment'])
      expect(fragmentShader).toContain(`#include <${chunk}>`);
    expect(fragmentShader).toContain('void main() {');
    expect(ShaderLib.standard.vertexShader).toContain('#include <project_vertex>');
    expect(ShaderLib.standard.fragmentShader).toContain('#include <emissivemap_fragment>');
  });
});
