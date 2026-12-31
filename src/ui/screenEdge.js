import { touch } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { KEY } from '../core/constants.js';
import { vh, vw } from '../render/viewport.js';

/* how far the display of a match moves from the edge to the center, 0 to 1. It belongs to the screen, so each device keeps its own. The parts always keep the room they need, so a phone can move them less. */
export const EDGE_KEY = KEY + '-edge';

export let edge = 0;

try {
  edge = clamp(+localStorage.getItem(EDGE_KEY) || 0, 0, 1);
} catch (e) {}

export function placeHud() {
  const low = vh < 481,
    W = touch ? (low ? 820 : 370) : 980,
    H = touch ? (low ? 340 : 640) : 600,
    mx = clamp((vw - W) / 2, 0, vw * 0.32),
    my = clamp((vh - H) / 2, 0, vh * 0.22),
    s = document.documentElement.style;
  s.setProperty('--ix', Math.round(mx * edge) + 'px');
  s.setProperty('--iy', Math.round(my * edge) + 'px');
  document.body.classList.toggle('inset', edge > 0);
  for (const l of document.querySelectorAll('.edge')) {
    l.hidden = mx < 16 && my < 16;
    const i = l.querySelector('input');
    if (+i.value !== Math.round(edge * 100)) i.value = Math.round(edge * 100);
  }
}

export function setEdge(value) {
  return (edge = value);
}
