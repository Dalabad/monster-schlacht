import { LEVELS, PARTICLES, SHADES, STEPS, createPacer, stepRatio } from '../config/graphics.js';
import { touch } from '../core/dom.js';
import { gfx, gfxOwn } from '../core/settings.js';
import { Fx } from '../effects/Fx.js';
import { lamps, ren, sun, world } from './scene.js';
import { fit, vh } from './viewport.js';

export let ratio = Math.min(devicePixelRatio || 1, 1.5),
  level = 0,
  look = LEVELS[0], // the level in use together with the player's own details
  shade = SHADES[3],
  shadeN = 0;

/* the step that automatic found on this device, so that the next visit starts with it */
const STEP_KEY = 'monster-schlacht-step';
let step = 0,
  pacer = createPacer(),
  heard = () => {};

try {
  step = Math.min(STEPS.length - 1, Math.max(0, Math.floor(Number(localStorage.getItem(STEP_KEY)) || 0)));
} catch (e) {}

/* the settings show which level automatic uses */
export const onLevel = (listener) => (heard = listener);

export const pickRatio = (height) => {
  const screen = devicePixelRatio || 1;
  return (ratio = gfx ? Math.min(screen, LEVELS[level].ratio) : stepRatio(step, height, screen));
};

export const allLamps = () => [...lamps, ...Fx.lamps];

/* the number of lamps and the shadows decide which shaders are used */
export function setLight(lit, shadows) {
  for (const l of allLamps()) l.visible = lit;
  ren.shadowMap.enabled = sun.castShadow = shadows;
}

export function gfxLevel() {
  level = gfx ? gfx - 1 : STEPS[step][0];
  look = { ...LEVELS[level], ...gfxOwn };
  shade = SHADES[look.shade];
  if (!ren) return;
  const size = touch ? Math.min(1024, shade.size) : shade.size;
  world.fog.far = look.fog;
  Fx.setRich(Math.min(touch ? 0.5 : 1, PARTICLES[look.fx]));
  setLight(!!look.lamps, size > 0);
  if (size && sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  ren.shadowMap.autoUpdate = false;
  ren.shadowMap.needsUpdate = true;
  fit();
  heard();
}

/* smooth edges can only be switched when the page opens */
export const needsReload = () =>
  !!ren && (gfx > 0 || 'smooth' in gfxOwn) && ren.getContextAttributes().antialias !== !!look.smooth;

/* called once per second. f: mean time of a frame, playing: in the middle of a run, keep: remember the step for the next visit */
export function pace(f, playing, keep = true) {
  if (gfx) return;
  const way = pacer(f, playing),
    before = [level, ratio];
  for (let n = Math.abs(way); n > 0;) {
    const next = step + Math.sign(way);
    if (!STEPS[next]) break;
    step = next;
    /* a step that changes nothing on this screen does not count */
    if (STEPS[step][0] !== before[0] || stepRatio(step, vh, devicePixelRatio || 1) !== before[1]) n--;
  }
  if (STEPS[step][0] === before[0] && stepRatio(step, vh, devicePixelRatio || 1) === before[1]) return;
  gfxLevel();
  if (!keep) return;
  try {
    localStorage.setItem(STEP_KEY, step);
  } catch (e) {}
}

export function setShadeN(value) {
  return (shadeN = value);
}
