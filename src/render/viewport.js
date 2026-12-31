import { $ } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { Fx } from '../effects/Fx.js';
import { ratio } from './quality.js';
import { cam, ren } from './scene.js';
import { placeHud } from '../ui/screenEdge.js';

const FX = $('fx');
export const fxc = FX.getContext('2d');

export let vw = 1,
  vh = 1;

export function fit() {
  vw = innerWidth || 1;
  vh = innerHeight || 1;
  placeHud();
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
  FX.width = vw;
  FX.height = vh;
}
