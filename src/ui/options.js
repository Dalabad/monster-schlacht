import { Sound } from '../audio/Sound.js';
import { wakeSound } from '../audio/playback.js';
import { $, touch } from '../core/dom.js';
import { C } from '../core/input.js';
import {
  autoCam,
  autoHop,
  gfx,
  keep,
  loud,
  muted,
  runLogs,
  setAutoCam,
  setAutoHop,
  setGfx,
  setMuted,
  setRunLogs,
  setShowFps,
  showFps,
} from '../core/settings.js';
import { G } from '../core/state.js';
import { GFX, gfxLevel, setLevelValue } from '../render/quality.js';
import { fit } from '../render/viewport.js';
import { keysText } from './keyHints.js';
import { EDGE_KEY, edge, placeHud, setEdge } from './screenEdge.js';

const volumes = document.querySelectorAll('[data-v]');

export const muteText = () => {
  for (const v of volumes) v.value = Math.round(loud[v.dataset.v] * 100);
  Sound.set({ ...loud, off: muted });
  $('mute').textContent = $('mute2').textContent = $('mute3').textContent = muted ? 'Sound off' : 'Sound on';
};

let edgeT = 0;

const fpsBtns = [...document.querySelectorAll('.fpsb')],
  fpsText = () => {
    $('fps').hidden = !showFps;
    fpsBtns.forEach((b) => {
      b.textContent = `Show FPS: ${showFps ? 'on' : 'off'}`;
      b.setAttribute('aria-pressed', showFps);
    });
  };

const gfxBtns = [...document.querySelectorAll('.gfxb')],
  logBtns = [...document.querySelectorAll('.logb')],
  gfxText = () => {
    gfxBtns.forEach((b) => (b.textContent = `Graphics: ${GFX[gfx]}`));
    logBtns.forEach((b) => {
      b.hidden = !window.RUN_LOGS;
      b.textContent = `Send game logs: ${runLogs ? 'on' : 'off'}`;
      b.setAttribute('aria-pressed', runLogs);
    });
  };

let fpsN = 0,
  fpsT = 0;

export function countFps(t) {
  if (!showFps) return;
  fpsN++;
  if (t - fpsT < 500) return;
  if (t - fpsT < 3000) $('fps').textContent = `${Math.round((fpsN * 1000) / (t - fpsT))} FPS`;
  fpsN = 0;
  fpsT = t;
}

const camBtns = [...document.querySelectorAll('.camera')];
export const camText = () =>
  fpsText() ||
  gfxText() ||
  camBtns.forEach((b) => {
    b.hidden = !touch;
    b.textContent = `Camera: ${autoCam ? 'follows the hero' : 'swipe to turn'}`;
  });

const hopBtns = [...document.querySelectorAll('.hop')],
  hopText = () =>
    hopBtns.forEach((b) => {
      b.hidden = !touch;
      b.textContent = `Auto jump: ${autoHop ? 'on' : 'off'}`;
    });

/* full screen, for touch devices whose browser allows it (iPhones do not) */
const fullBtns = [...document.querySelectorAll('.full')],
  isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

/* event listeners and first texts, called once by main.js */
export function initOptions() {
  for (const v of volumes)
    v.oninput = () => {
      const k = v.dataset.v;
      loud[k] = v.value / 100;
      wakeSound();
      if (muted) setMuted(false);
      muteText();
      Sound.set({ [k]: loud[k], off: false });
      clearTimeout(loud.t);
      loud.t = setTimeout(keep, 400);
      if (k === 'fx') Sound.play('gem');
      if (k === 'wep') Sound.play('shotbow');
    };
  $('mute').onclick =
    $('mute2').onclick =
    $('mute3').onclick =
      () => {
        setMuted(!muted);
        keep();
        muteText();
        if ($('stop').hidden) C.focus({ preventScroll: true });
      };
  for (const i of document.querySelectorAll('.edge input'))
    i.oninput = () => {
      setEdge(i.value / 100);
      placeHud();
      $('edgep').hidden = false;
      clearTimeout(edgeT);
      edgeT = setTimeout(() => {
        $('edgep').hidden = true;
        try {
          localStorage.setItem(EDGE_KEY, edge);
        } catch (e) {}
      }, 900);
    };
  fpsBtns.forEach(
    (b) =>
      (b.onclick = () => {
        setShowFps(!showFps);
        keep();
        fpsText();
      }),
  );
  gfxBtns.forEach(
    (b) =>
      (b.onclick = () => {
        setGfx((gfx + 1) % GFX.length);
        if (!gfx) setLevelValue(0);
        keep();
        gfxLevel();
        gfxText();
      }),
  );
  logBtns.forEach(
    (b) =>
      (b.onclick = () => {
        setRunLogs(!runLogs);
        keep();
        gfxText();
      }),
  );
  camBtns.forEach(
    (b) =>
      (b.onclick = () => {
        setAutoCam(!autoCam);
        keep();
        camText();
        if (G && !$('stop').hidden) keysText();
      }),
  );
  camText();
  hopBtns.forEach(
    (b) =>
      (b.onclick = () => {
        setAutoHop(!autoHop);
        keep();
        hopText();
      }),
  );
  hopText();
  if (touch && (document.fullscreenEnabled || document.webkitFullscreenEnabled))
    fullBtns.forEach((b) => {
      b.hidden = false;
      b.onclick = async () => {
        const d = document.documentElement;
        try {
          await (isFull()
            ? (document.exitFullscreen || document.webkitExitFullscreen).call(document)
            : (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' }));
        } catch (e) {
          b.textContent = 'Not possible here';
        }
      };
    });
  for (const e of ['fullscreenchange', 'webkitfullscreenchange'])
    document.addEventListener(e, () => {
      fullBtns.forEach((b) => (b.textContent = isFull() ? 'Exit full screen' : 'Full screen'));
      fit();
    });
}
