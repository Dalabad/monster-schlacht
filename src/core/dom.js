export const $ = (i) => document.getElementById(i);

export const touch = matchMedia('(pointer:coarse)').matches;

export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
