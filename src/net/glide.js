/* Where a partner is between two messages. Each message says how fast the hero runs, so the hero keeps running for a moment when the next message is late. */
export const AHEAD = 0.5, // seconds a hero runs on without news
  FAR = 40, // metres: a longer way is a jump to another place, not a late message
  TOP_SPEED = 25; // metres per second, faster is a jump to another place

/* metres per second between two places, or standing still when the numbers make no sense */
export function speedOf(dx, dz, seconds) {
  if (!(seconds > 0) || Math.hypot(dx, dz) / seconds > TOP_SPEED) return [0, 0];
  return [dx / seconds, dz / seconds];
}

/* the place after `age` seconds without news */
export function runOn(x, z, vx, vz, age) {
  const t = Math.min(Math.max(age, 0), AHEAD);
  return [x + vx * t, z + vz * t];
}

/* which part of the way to the right place a hero goes in this frame. A long way takes a little longer, so the eye can follow. */
export function share(distance, dt) {
  if (distance > FAR) return 1;
  return Math.min(1, dt * (distance > 3 ? 7 : 12));
}
