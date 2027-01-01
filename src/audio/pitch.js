/* Sounds that are heard again and again get another pitch each time. Plain chance often gives two that are nearly the same in a row, so the pitch is one of five steps, and never one of the last two. */
const STEPS = [-1, -0.5, 0, 0.5, 1],
  JITTER = 0.3; // semitones

/* range: semitones up and down. Returns a function that gives the next playback rate */
export function pitcher(range, random = Math.random) {
  let used = [];
  return () => {
    const free = STEPS.filter((s) => !used.includes(s)),
      step = free[Math.floor(random() * free.length)];
    used = [step, ...used].slice(0, 2);
    return 2 ** ((step * range + (random() * 2 - 1) * JITTER) / 12);
  };
}
