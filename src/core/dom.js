export const $ = (i) => document.getElementById(i);

export const touch = matchMedia('(pointer:coarse)').matches;

export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* the text of a button that also has an icon */
export function label(id, text) {
  const el = $(id).querySelector('span');
  if (el.textContent !== text) el.textContent = text;
}
