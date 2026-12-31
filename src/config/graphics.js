// The graphics levels, best first. The player's setting counts from 1: 0 is automatic, 1 the best level.
// ratio: picture points per screen point at most, view/fog/lod: how far trees, haze and fine monsters reach. The rest are the details that a player can also set alone.
export const LEVELS = [
  { ratio: 1.5, view: 1, fog: 190, lod: 16, shade: 3, lamps: 1, smooth: 1, fx: 2 },
  { ratio: 1, view: 0.8, fog: 175, lod: 11, shade: 1, lamps: 1, smooth: 1, fx: 2 },
  { ratio: 0.85, view: 0.62, fog: 140, lod: 7, shade: 1, lamps: 0, smooth: 0, fx: 1 },
  { ratio: 0.7, view: 0.45, fog: 110, lod: 0, shade: 0, lamps: 0, smooth: 0, fx: 1 },
];

// size of the shadow picture, and in which frames it is drawn again
export const SHADES = [
  { size: 0, every: 1 },
  { size: 1024, every: 2 },
  { size: 2048, every: 2 },
  { size: 2048, every: 1 },
];

// share of the particles, for each value of fx
export const PARTICLES = [0.25, 0.5, 1];

// the highest value of each detail
export const DETAILS = { shade: 3, lamps: 1, fx: 2, smooth: 1 };

/** The player's own details, read from outside: only known names and values stay. */
export const cleanDetails = (o) =>
  Object.fromEntries(
    Object.entries(DETAILS)
      .filter(([k, most]) => Number.isInteger(o?.[k]) && o[k] >= 0 && o[k] <= most)
      .map(([k]) => [k, o[k]]),
  );

// Automatic goes along these steps: [level, lines of the picture at most]. The resolution falls first, because that is hardly visible.
export const STEPS = [
  [0, Infinity],
  [0, 1440],
  [0, 1080],
  [0, 900],
  [1, 900],
  [1, 800],
  [2, 800],
  [2, 700],
  [3, 600],
  [3, 500],
];

export const stepRatio = (step, height, screen) => {
  const [level, lines] = STEPS[step];
  return Math.min(screen, LEVELS[level].ratio, Math.max(0.4, lines / height));
};

const SLOW = 0.02, // seconds per frame: below 50 frames
  FINE = 0.0182, // 55 frames
  WAIT = 10, // seconds without trouble before a better step is tried
  LONGEST = 240;

/** Decides about the automatic step. Once per second it hears the mean time of a frame, and returns how many steps to go: down is positive. */
export function createPacer() {
  let rest = 3,
    slow = 0,
    good = 0,
    wait = WAIT,
    sinceUp = Infinity;
  return (frame, playing) => {
    if (rest > 0) {
      rest--;
      return 0;
    }
    if (playing) sinceUp++;
    if (frame > SLOW) {
      good = 0;
      if (++slow < 2) return 0;
      /* the better step was too much: the next try comes later */
      if (sinceUp < 12) wait = Math.min(LONGEST, wait * 2);
      slow = 0;
      rest = 1;
      return frame > 0.04 ? 3 : frame > 0.028 ? 2 : 1;
    }
    slow = 0;
    if (playing) {
      if (frame <= FINE) good++;
      return 0;
    }
    /* a new resolution stops the picture for a moment, so a better step waits until the game stands still */
    if (good < wait) return 0;
    good = sinceUp = 0;
    rest = 1;
    return -1;
  };
}
