import { soundScene } from '../audio/soundscape.js';
import { $ } from './dom.js';
import { PI, clamp } from './math.js';
import { G, frameMs, me, now, setFrameMs, setNow } from './state.js';
import { step } from './step.js';
import { pose } from '../entities/heroModel.js';
import { follow } from '../render/camera.js';
import { drawFoes } from '../render/drawFoes.js';
import { drawGlow } from '../render/glow.js';
import { look, pace, setShadeN, shade, shadeN } from '../render/quality.js';
import { cam, ren, sun, world } from '../render/scene.js';
import { vh, vw } from '../render/viewport.js';
import { logFrame, logPace } from '../systems/gameLog.js';
import { dt0, setDt0 } from '../ui/deck.js';
import { guideOpen } from '../ui/guide.js';
import { hud } from '../ui/hud.js';
import { menuMate, stage } from '../ui/menu.js';
import { names } from '../ui/names.js';
import { countFps } from '../ui/options.js';
import { overlay } from '../ui/overlay.js';
import { map } from '../world/activeMap.js';
import { drawBell } from '../world/bossBell.js';
import { drawThings } from '../world/bossThings.js';
import { SUN } from '../world/palette.js';
import { drawPlaces } from '../world/placeView.js';

/* ---------- loop ---------- */
let last = 0,
  slowT = 0,
  frames = 0;

function render(dt) {
  drawThings();
  let x = 0,
    y,
    z = 0;
  if (G) {
    drawFoes();
    drawPlaces();
    drawBell(dt);
    follow(dt);
    overlay(dt);
    hud(dt);
    x = me.x;
    y = me.y;
    z = me.z;
  } else {
    const r = stage.r.root,
      a = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0.5 : 0.5 + Math.sin(now * 0.25) * 0.25,
      wide = vw > 900;
    menuMate();
    const M = stage.mates,
      n = M.length,
      gap = n ? (n > 1 ? Math.min(0.72, stage.fit || 1) : 0.85) : 0,
      tight = (stage.tight = n > 1 && gap < 0.6),
      spot = (k) => {
        /* little room: every second one stands further back */ const b = tight
            ? ((k + n) / 2) % 2
              ? -0.5
              : 0.3
            : 0,
          x = Math.cos(a) * gap * k + Math.sin(a) * b,
          z = 3 - Math.sin(a) * gap * k + Math.cos(a) * b;
        return [x, map.ground(x, z) || 0, z];
      };
    r.position.set(...spot(-n));
    y = map.ground(0, 3) || 0;
    r.rotation.set(0, a + (n ? 0.16 : 0), 0, 'YXZ');
    pose(stage.r, 'idle', dt);
    M.forEach((m, i) => {
      const k = 2 * (i + 1) - n;
      m.r.root.position.set(...spot(k));
      m.r.root.rotation.set(0, a - (0.16 * k) / n, 0, 'YXZ');
      pose(m.r, 'idle', dt);
    });
    const tall = vw < vh,
      tan = Math.tan((cam.fov * PI) / 360);
    if (!(stage.n = ((stage.n || 0) + 1) % 20)) {
      const p = $('pick').getBoundingClientRect();
      stage.right = ((p.right + vw) / 2 / vw) * 2 - 1;
    }
    if (tall && !stage.n) {
      const a = document.querySelector('#menu h1').getBoundingClientRect().bottom + 34,
        b = $('pick').getBoundingClientRect().top;
      stage.gap = [a, Math.max(90, b - a)];
    }
    /* upright phones: the hero stands in the free space between title and panel */ const F = (tall &&
        stage.gap) || [0, vh],
      d = tall
        ? clamp((2.1 * vh) / (2 * tan * F[1]), 5.5, 15)
        : (wide ? 5.4 : 7.2) + (n ? 1.1 + (n - 1) * 1.6 : 0),
      off = wide ? (stage.right ?? 0.35) * d * tan * cam.aspect : 0;
    /* wide: in the middle of the space right of the panel */ stage.fit =
      n > 1
        ? Math.max(0.3, ((wide ? 1 - (stage.right ?? 0.35) : 1) * 2 * d * tan * cam.aspect - 1.2) / (2 * n))
        : 0;
    /* half the distance between two heroes that still lets all of them fit */ cam.position.set(
      Math.sin(a) * d - Math.cos(a) * off,
      y + 1.7,
      3 + Math.cos(a) * d + Math.sin(a) * off,
    );
    cam.lookAt(
      -Math.cos(a) * off,
      y + (wide ? 0.95 : tall ? 0.95 - ((vh / 2 - F[0] - F[1] / 2) / vh) * 2 * d * tan : 0.1),
      3 + Math.sin(a) * off,
    );
  }
  if (stage.r) stage.r.root.visible = !G;
  for (const m of stage.mates) m.r.root.visible = !G;
  if (!G) names();
  world.sky.position.copy(cam.position);
  sun.position.set(x + SUN[0], y + SUN[1], z + SUN[2]);
  sun.target.position.set(x, y, z);
  {
    const m = G && G.players.find((p) => p !== me && Math.hypot(p.x - me.x, p.z - me.z) < 32),
      S = map.seen;
    S[2].copy(cam.position);
    if (G) S[0].set(me.x, me.y, me.z);
    else S[0].copy(stage.r.root.position);
    if (m) S[1].set(m.x, m.y, m.z);
    else S[1].copy(S[0]);
  }
  map.cull(cam.position.x, cam.position.z, look.view);
  setShadeN(shadeN + 1);
  if (shade.every === 1 || shadeN % 2) ren.shadowMap.needsUpdate = true;
  drawGlow();
  const w = map.group.userData.water;
  if (w) w.time.value = now;
  ren.render(world, cam);
}

export function loop(t) {
  countFps(t);
  const raw = (t - last) / 1000;
  last = t;
  const dt = clamp(raw, 0, 0.05);
  setFrameMs(raw * 1000);
  if (raw > 1) {
    /* the page was in the background */ setDt0(dt0 + frameMs);
    setFrameMs(0);
  }
  if (!document.hidden) {
    if (raw < 1) logFrame(raw);
    setNow(now + dt);
    if (G) step(dt);
    /* the guide hides the game and needs the graphics chip for its own pictures */
    if (guideOpen()) frames = slowT = 0;
    else render(dt);
    soundScene();
    if (raw < 0.5 && !guideOpen()) {
      slowT += raw;
      frames++;
      /* once per second, not after a number of frames: a slow device has to be helped soon */
      if (slowT >= 1) {
        pace(slowT / frames, !!G && !G.hold && !G.over);
        logPace(slowT / frames);
        frames = slowT = 0;
      }
    }
  }
  requestAnimationFrame(loop);
}
