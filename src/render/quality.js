import { touch } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { gfx } from '../core/settings.js';
import { lamps, ren, sun, world } from './scene.js';
import { fit } from './viewport.js';

export let ratio = Math.min(devicePixelRatio || 1, 1.5);

// Graphics: 0 the player's choice is automatic, 1 high … 4 lowest. Automatic goes one level down when two seconds in a row stay below 50 frames.
export const LEVELS = [
    { ratio: 1.5, shadow: 2048, every: 1, lamps: 1, view: 1, fog: 190, lod: 16 },
    { ratio: 1, shadow: 1024, every: 2, lamps: 1, view: 0.8, fog: 175, lod: 11 },
    { ratio: 0.85, shadow: 1024, every: 2, lamps: 0, view: 0.62, fog: 140, lod: 7 },
    { ratio: 0.7, shadow: 0, every: 1, lamps: 0, view: 0.45, fog: 110, lod: 0 },
  ],
  GFX = ['automatic', 'high', 'medium', 'low', 'lowest'];

export let level = 0,
  shadeN = 0;
let slowN = 0,
  calmN = 3;

function setLevel(n) {
  level = clamp(n, 0, 3);
  if (!ren) return;
  const q = LEVELS[level],
    size = touch ? Math.min(1024, q.shadow) : q.shadow;
  ratio = Math.min(devicePixelRatio || 1, q.ratio);
  world.fog.far = q.fog;
  lamps.forEach((l) => (l.visible = !!q.lamps));
  slowN = 0;
  calmN = 2;
  ren.shadowMap.enabled = sun.castShadow = size > 0;
  if (size && sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  ren.shadowMap.autoUpdate = false;
  ren.shadowMap.needsUpdate = true;
  fit();
}

export const gfxLevel = () => setLevel(gfx ? gfx - 1 : level);

export function pace(f) {
  if (calmN > 0) {
    calmN--;
    return;
  }
  if (gfx) return;
  slowN = f > 0.02 ? slowN + 1 : 0;
  if (slowN < 2) return;
  if (level < 3) setLevel(level + 1);
  else if (f > 0.027 && ratio > 0.5) {
    ratio = Math.max(0.5, ratio * 0.85);
    slowN = 0;
    fit();
  }
}

export function setLevelValue(value) {
  return (level = value);
}

export function setShadeN(value) {
  return (shadeN = value);
}
