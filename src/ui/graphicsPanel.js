import { gfx, gfxOwn, keep, setGfx, setGfxOwn } from '../core/settings.js';
import { gfxLevel, level, look, needsReload, onLevel } from '../render/quality.js';

/* the graphics settings: one row with the levels, and on the settings page also each detail alone */
const panels = [...document.querySelectorAll('.gfxp')];

const LEVEL_NAMES = [
  [0, 'Auto'],
  [4, 'Lowest'],
  [3, 'Low'],
  [2, 'Medium'],
  [1, 'High'],
];

const ROWS = [
  ['shade', 'Shadows', ['Off', 'Simple', 'Good', 'Best']],
  ['lamps', 'Lamps', ['Painted', 'Real']],
  ['fx', 'Effects', ['Few', 'Some', 'All']],
  ['smooth', 'Smooth edges', ['Off', 'On']],
];

/* four bars, more of them filled for a better level */
const bars = (n) =>
  `<svg viewBox="0 0 26 16" aria-hidden="true">${[0, 1, 2, 3]
    .map(
      (i) =>
        `<rect x="${i * 7}" y="${12 - i * 4}" width="5" height="${4 + i * 4}" rx="1.2"${i < n ? ' class="on"' : ''}/>`,
    )
    .join('')}</svg>`;

const levels = () =>
  `<div class="gfxl" role="group" aria-label="Graphics">${LEVEL_NAMES.map(([v, name]) => {
    const filled = 4 - (v ? v - 1 : level);
    return `<button type="button" data-gfx="${v}" aria-pressed="${gfx === v}">${bars(filled)}${name}</button>`;
  }).join('')}</div>`;

const details = () =>
  ROWS.map(
    ([k, title, names]) =>
      `<div class="gfxd"><span${k in gfxOwn ? ' class="own" title="Your own choice, not from the level"' : ''}>${title}</span><div role="group" aria-label="${title}">${names
        .map(
          (name, v) =>
            `<button type="button" data-detail="${k}" data-value="${v}" aria-pressed="${look[k] === v}">${name}</button>`,
        )
        .join('')}</div></div>`,
  ).join('') +
  (needsReload()
    ? '<button type="button" class="buyb" data-reload>Reload to change the smooth edges</button>'
    : '');

export function drawGraphics() {
  for (const p of panels) {
    const {
      gfx: g,
      detail,
      value,
    } = p.contains(document.activeElement) ? document.activeElement.dataset : {};
    p.innerHTML = `${'full' in p.dataset ? '' : '<b>Graphics</b>'}${levels()}${'full' in p.dataset ? details() : ''}`;
    /* the buttons are new: the keyboard stays where it was */
    if (g || detail)
      p.querySelector(g ? `[data-gfx="${g}"]` : `[data-detail="${detail}"][data-value="${value}"]`)?.focus();
  }
}

function change(e) {
  const b = e.target.closest('button');
  if (!b) return;
  if ('reload' in b.dataset) {
    location.reload();
    return;
  }
  const { gfx: g, detail, value } = b.dataset;
  if (g) {
    /* a level sets all details again */
    setGfx(+g);
    setGfxOwn({});
  } else setGfxOwn({ ...gfxOwn, [detail]: +value });
  keep();
  gfxLevel();
}

export function initGraphics() {
  for (const p of panels) p.onclick = change;
  onLevel(drawGraphics);
}
