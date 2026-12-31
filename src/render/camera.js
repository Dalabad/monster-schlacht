import { input, look, pitch, setPitch, setYaw, yaw } from '../core/controls.js';
import { calm } from '../core/dom.js';
import { clamp, PI, R } from '../core/math.js';
import { autoCam } from '../core/settings.js';
import { G, me } from '../core/state.js';
import { cam } from './scene.js';
import { vh, vw } from './viewport.js';
import { map } from '../world/activeMap.js';

/* touch camera. Manual (default): only the right joystick and swipes turn it. Automatic: it stays behind the hero, turns with the run and settles after a stop. The right joystick or a swipe takes over for a moment. */
export let swipeT = 0;
let stillT = 0;

export function steerCam(dt) {
  const l = Math.hypot(look.x, look.z);
  if (l) {
    /* times l: small movements turn slowly, for aiming */
    setYaw(yaw - look.x * l * 2.8 * dt);
    setPitch(clamp(pitch + look.z * l * 1.5 * dt, -0.1, 1.25));
    swipeT = 1.5;
  }
  if (!autoCam) return;
  swipeT -= dt;
  stillT = me.mv ? 0 : stillT + dt;
  if (swipeT > 0 || me.down) return;
  const d = Math.atan2(Math.sin(me.dir + PI - yaw), Math.cos(me.dir + PI - yaw)),
    push = Math.min(1, Math.hypot(input.x, input.z));
  if (me.mv)
    setYaw(
      yaw + (Math.abs(d) > 2.7 ? 0 : Math.sin(d)) * 1.6 * push * dt,
    ); /* straight towards the camera does not spin it */
  else if (stillT > 0.35) setYaw(yaw + d * Math.min(1, dt * 3.2));
  setPitch(pitch + (0.36 - pitch) * Math.min(1, dt * 2));
}

/* The end screen needs a free view of the hero: look all around, take the lowest angle with a wide enough gap, start in its middle and stay inside it. */
const viewRoom = (yw, pt, far) => {
  const cp = Math.cos(pt);
  for (let t = 1; t <= far; t += 0.4) {
    const x = me.x + Math.sin(yw) * cp * t,
      z = me.z + Math.cos(yw) * cp * t,
      y = me.y + 1.9 + Math.sin(pt) * t,
      g = map.ground(x, z),
      b = map.blocked(x, z, 0.3);
    if ((g !== null && g > y - 0.6) || (b && b[2] === 2.2 && y < (g ?? 0) + 5)) return t;
  }
  return far;
};

function endView() {
  const N = 48,
    far = (vw < vh ? 11 : 9.2) + 0.6;
  let best = null;
  for (const pt of [0.22, 0.4, 0.6, 0.85, 1.1, 1.3]) {
    const ok = Array.from({ length: N }, (_, i) => viewRoom((i / N) * 6.2832, pt, far) >= far);
    if (ok.every(Boolean)) {
      best = { pt, mid: yaw, half: 0, all: 1 };
      break;
    }
    let run = 0,
      r = [0, 0];
    for (let i = 0; i < N * 2; i++) {
      run = ok[i % N] ? run + 1 : 0;
      if (run > r[0]) r = [run, i];
    }
    const v = {
      pt,
      mid: ((r[1] - (r[0] - 1) / 2) / N) * 6.2832,
      half: (Math.max(0, (r[0] - 1) / 2 - 1.5) / N) * 6.2832,
      n: r[0],
    };
    if (!best || v.n > best.n) best = v;
    if (r[0] >= 9) break;
  }
  G.view = { ...best, t: 0 };
  setYaw(best.mid);
  setPitch(best.pt);
  me.cd2 = far - 0.6;
  for (const f of G.fx)
    f.m.visible = false; /* rings and spikes of the last fight would stand still in the picture */
}

export function follow(dt) {
  const p = me;
  if (G.over) {
    if (!G.view) endView();
    if (!calm) {
      const v = G.view;
      v.t += dt;
      if (v.all) setYaw(yaw + dt * 0.13);
      else setYaw(v.mid + v.half * Math.sin((v.t * 0.13) / Math.max(0.2, v.half)));
    }
  }
  p.cy = p.cy === undefined ? p.y : p.cy + (p.y - p.cy) * Math.min(1, dt * 9);
  const hx = p.x,
    hy = p.cy + 1.9,
    hz = p.z,
    cp = Math.cos(pitch),
    dx = Math.sin(yaw) * cp,
    dy = Math.sin(pitch),
    dz = Math.cos(yaw) * cp,
    far = vw < vh ? 11 : 9.2;
  let D = far;
  for (let t = 1; t <= far; t += 0.4) {
    const g = map.ground(hx + dx * t, hz + dz * t),
      b = map.blocked(hx + dx * t, hz + dz * t, 0.3);
    if ((g !== null && g > hy + dy * t - 0.35) || (b && b[2] === 2.2 && hy + dy * t < g + 5)) {
      D = Math.max(1.8, t - 0.4);
      break;
    }
  }
  p.cd2 = p.cd2 === undefined ? D : p.cd2 + (D - p.cd2) * Math.min(1, dt * (D < p.cd2 ? 14 : 4));
  const k = (G.shake = Math.max(0, G.shake - dt));
  cam.position.set(
    hx + dx * p.cd2 + (R() - 0.5) * k * 0.7,
    hy + dy * p.cd2 + (R() - 0.5) * k * 0.7,
    hz + dz * p.cd2,
  );
  cam.lookAt(hx, hy - (G.over ? (vw < vh ? 4.2 : 2.4) : 0), hz);
}

export function setSwipeT(value) {
  return (swipeT = value);
}
