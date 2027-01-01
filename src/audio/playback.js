import { Sound } from './Sound.js';
import { yaw } from '../core/controls.js';
import { clamp } from '../core/math.js';
import { me } from '../core/state.js';

/* ---------- sound ---------- */
/* x, z: where it happens. Far things are quieter, and heard from the side they are on. */
export function snd(id, x, z, extra) {
  if (x === undefined || x === null || !me) {
    Sound.play(id, null, extra);
    return;
  }
  const dx = x - me.x,
    dz = z - me.z,
    l = Math.hypot(dx, dz);
  Sound.play(
    id,
    {
      v: 1 / (1 + (l / 13) ** 2),
      pan: l < 1.5 ? 0 : clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / l, -1, 1) * Math.min(0.8, l / 14),
    },
    extra,
  );
}

let silent = false;

/* for the live pictures of the guide */
export const silence = () => (silent = true);

export const wakeSound = () => silent || Sound.wake();

/* event listeners and first texts, called once by main.js */
export function initPlayback() {
  for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, wakeSound, { passive: true });
  addEventListener('click', (e) => {
    if (e.target.closest?.('button') && !e.target.closest('[data-c],[data-a],[data-h]')) Sound.play('tick');
  });
}
