import { clamp } from '../core/math.js';

/* A fine dot pattern makes things see-through, so nothing needs sorting and shadows stay. vSee: 0 solid, 1 gone */
export const dotted = (fragmentShader) =>
  'varying float vSee;\n' +
  fragmentShader.replace(
    'void main() {',
    'void main() {\nif(vSee>.01){vec2 f=mod(floor(gl_FragCoord.xy),4.);vec2 h=mod(f,2.),k=floor(f/2.);float b=(4.*mod(2.*h.x+3.*h.y,4.)+mod(2.*k.x+3.*k.y,4.)+.5)/16.;if(b<vSee)discard;}',
  );

const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export const BIG = 1.9, // smaller monsters do not hide the hero
  VEIL = 0.8,
  INSIDE = 0.94; // the camera is in the monster, so its dots cover the whole screen

/* How see-through a big monster has to be: only between the camera and the hero, or around the camera. One in front of the hero or beside them stays solid. eye: height of the point the camera looks at, top: height of the model at size 1 */
export function veil(f, top, hero, eye, camera) {
  if (f.sc < BIG || f.d.core) return 0;
  const ax = camera.x - hero.x,
    az = camera.z - hero.z,
    long = Math.hypot(ax, az) || 0.01,
    x = f.x - hero.x,
    z = f.z - hero.z,
    along = (x * ax + z * az) / long,
    wide = f.sc * 0.75,
    roof = f.y + (f.d.fly || 0) + top * f.sc,
    lowest = eye + ((camera.y - eye) * clamp(along - wide, 0, long)) / long, // the line of sight where it leaves the body
    off = Math.hypot(x - (ax / long) * clamp(along, 0, long), z - (az / long) * clamp(along, 0, long)),
    between = ease(0, 1.5, along) * (1 - ease(wide, wide + 1.5, off)) * (1 - ease(roof, roof + 1, lowest)),
    around =
      (1 - ease(wide, wide + 1.5, Math.hypot(f.x - camera.x, f.z - camera.z))) *
      (1 - ease(roof, roof + 1, camera.y));
  return Math.max(VEIL * between, INSIDE * around);
}
