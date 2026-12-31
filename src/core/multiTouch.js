/* Browsers make a click only from a tap with a single finger. While one thumb holds a joystick, a tap of another finger on a button (a card, a chest item, Pause) would do nothing, so that click is made here. */
const SLIDE = 16, // pixels a tap may move
  TWICE = 500, // ms in which a click of the browser counts as the same tap
  fingers = new Map();
let made = { button: null, at: 0 };

export function initMultiTouch() {
  const on = (type, run) => document.addEventListener(type, run, true);
  on('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    if (e.isPrimary) fingers.clear(); // the first finger on the screen: whatever is left over is gone
    fingers.set(e.pointerId, {
      button: e.target.closest?.('button, [role="button"]'),
      x: e.clientX,
      y: e.clientY,
      several: false,
    });
    if (fingers.size > 1) for (const f of fingers.values()) f.several = true;
  });
  on('pointercancel', (e) => fingers.delete(e.pointerId));
  on('pointerup', (e) => {
    const f = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (!f?.several || !f.button?.isConnected) return;
    if (Math.hypot(e.clientX - f.x, e.clientY - f.y) > SLIDE) return;
    f.button.click();
    made = { button: f.button, at: performance.now() };
  });
  on('click', (e) => {
    if (!e.isTrusted || !made.button?.contains(e.target) || performance.now() - made.at > TWICE) return;
    e.preventDefault();
    e.stopPropagation();
  });
}
