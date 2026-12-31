import { $ } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { Fx } from '../effects/Fx.js';
import { pickRatio } from './quality.js';
import { cam, ren } from './scene.js';
import { placeHud } from '../ui/screenEdge.js';

const FX = $('fx');
export const fxc = FX.getContext('2d');

export let vw = 1,
  vh = 1;

export function fit() {
  /* the size of the canvas as it is laid out: on an iPhone the size of the window is late after a turn */
  vw = $('c').clientWidth || innerWidth || 1;
  vh = $('c').clientHeight || innerHeight || 1;
  placeHud();
  const ratio = pickRatio(vh);
  ren.setPixelRatio(ratio);
  ren.setSize(vw, vh, false);
  cam.aspect = vw / vh;
  cam.updateProjectionMatrix();
  {
    const n = Math.round(
      clamp(($('mini').clientWidth || 200) * Math.min(devicePixelRatio || 1, 1.5), 140, 340),
    );
    if ($('mini').width !== n) $('mini').width = $('mini').height = n;
  }
  Fx.size(vh, ratio);
  /* a canvas is made anew even if its size stays the same */
  if (FX.width !== vw) FX.width = vw;
  if (FX.height !== vh) FX.height = vh;
}
