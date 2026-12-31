import * as THREE from 'three';

// three.js calculates with amounts of light. Colours written as text ('#83cdd0') are screen colours and are converted by three.js itself.
// These helpers cover the cases in which this game does something else.

/* a colour whose numbers are used as they are written: for lights, and for shaders that write screen colours themselves */
export const raw = (c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace);

/* how much to change the light, so that something looks v times as bright on the screen */
export const tone = (v) => v ** 2.2;

/* a mix that looks even to the eye: the colours are mixed as they appear on the screen, not as amounts of light */
export const mix = (a, b, t) =>
  a.clone().convertLinearToSRGB().lerp(b.clone().convertLinearToSRGB(), t).convertSRGBToLinear();

/* a texture from a canvas that was painted with screen colours */
export function picture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
