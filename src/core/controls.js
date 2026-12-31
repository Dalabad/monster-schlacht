import { $ } from './dom.js';
import { C, locked } from './input.js';
import { G } from './state.js';
import { deck } from '../ui/deck.js';

export const mouse = matchMedia('(pointer:fine)').matches;

export function grab(retry = true) {
  if (!mouse || !G || G.over || deck || G.ask || !$('stop').hidden) return;
  try {
    C.requestPointerLock?.()?.catch?.(() => {
      if (retry)
        setTimeout(() => {
          if (!locked) grab(false);
        }, 1350); /* browsers refuse for about a second after Escape */
    });
  } catch (e) {}
}

export const input = { x: 0, z: 0, jump: -9 },
  keys = {},
  look = { x: 0, z: 0 }; /* the camera joystick on touch screens */

export let yaw = 0.4,
  pitch = 0.36;

export function setYaw(value) {
  return (yaw = value);
}

export function setPitch(value) {
  return (pitch = value);
}
