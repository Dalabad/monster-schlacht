import { CAP, STATS, STAT_GAIN, UP_CAP, upFits, upMax } from '../config/upgrades.js';
import { WEAPONS } from '../config/weapons.js';

export const num = (v, a, b, d = 0) =>
  typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d;

export function cleanBuild(b) {
  const o = { w: {}, s: {}, u: {} };
  for (const k in WEAPONS) {
    if (num(b?.w?.[k], 0, 1)) o.w[k] = 1;
    for (const s in UP_CAP) {
      const n = Math.floor(num(b?.u?.[k]?.[s], 0, UP_CAP[s]));
      if (n && upFits(k, s)) (o.u[k] ||= {})[s] = n;
    }
  }
  for (const k in STATS) {
    const n = num(b?.s?.[k], 0, CAP[k] || 999);
    if (n) o.s[k] = Math.floor(n);
  }
  return o;
}

/* a shared card with its replacements: alt[i] is what hero i sees in that place, because they switched the card itself off. solo: nobody shares, alt holds a card for each hero */
export function cleanShared(c) {
  const o = cleanCard(c),
    a = o && Array.isArray(c.alt) ? c.alt.slice(0, 4).map(cleanCard) : [];
  if (a.some(Boolean)) {
    o.alt = a;
    if (c.solo) o.solo = 1;
  }
  return o;
}

function cleanUp(k, r, l) {
  const two = Array.isArray(l) && l.length > 1,
    o = [];
  if (Array.isArray(l))
    for (const q of l.slice(0, r > 1 ? 2 : 1)) {
      const s = q?.[0],
        m = typeof s === 'string' && Object.hasOwn(UP_CAP, s) && upFits(k, s) ? upMax(s, r, two) : 0;
      if (m && !o.some((e) => e[0] === s)) o.push([s, Math.round(num(q[1], 1, m, 1))]);
    }
  return o;
}

export function cleanCard(c) {
  if (!c || typeof c !== 'object') return null;
  const t =
    c.t === 'w' && Object.hasOwn(WEAPONS, c.k)
      ? 'w'
      : c.t === 'u' && Object.hasOwn(WEAPONS, c.k)
        ? 'u'
        : c.t === 's' && Object.hasOwn(STATS, c.k)
          ? 's'
          : 0;
  const r = Math.floor(num(c.r, 0, 3));
  if (t === 'w' || t === 'u') {
    const up = cleanUp(c.k, r, c.up);
    return up.length ? { t, k: c.k, r, n: 1, up } : t === 'w' ? { t, k: c.k, r: 0, n: 1 } : null;
  }
  const g = t && STAT_GAIN[c.k][r];
  return g
    ? {
        t,
        k: c.k,
        r,
        n: Math.round(
          num(c.n, 1, g[1], g[0]),
        ) /* can be below g[0]: XP gain is halved in co-op, and a card shrinks near the maximum */,
      }
    : null;
}
