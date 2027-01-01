import { Sound } from '../audio/Sound.js';
import { wakeSound } from '../audio/playback.js';
import { $, touch } from '../core/dom.js';
import { C } from '../core/input.js';
import {
  autoCam,
  autoHop,
  keep,
  loud,
  muted,
  runLogs,
  setAutoCam,
  setAutoHop,
  setMuted,
  setRunLogs,
  setShowCounts,
  setShowFps,
  showCounts,
  showFps,
} from '../core/settings.js';
import { G } from '../core/state.js';
import { fit } from '../render/viewport.js';
import { drawGraphics, initGraphics } from './graphicsPanel.js';
import { keysText } from './keyHints.js';
import { EDGE_KEY, edge, placeHud, setEdge } from './screenEdge.js';

/* A switch. In the settings it is a line with the state at its end, in the pause menu a button with both in one text. */
const label = (b, name, on, states = ['off', 'on']) => {
  const state = states[+on];
  if (b.classList.contains('flip')) {
    const text = document.createElement('span'),
      pill = document.createElement('em');
    text.textContent = name;
    pill.textContent = state[0].toUpperCase() + state.slice(1);
    b.replaceChildren(text, pill);
  } else b.textContent = `${name}: ${state}`;
  b.setAttribute('aria-pressed', on);
};

const volumes = document.querySelectorAll('[data-v]');

export const muteText = () => {
  for (const v of volumes) v.value = Math.round(loud[v.dataset.v] * 100);
  Sound.set({ ...loud, off: muted });
  $('mute').textContent = $('mute2').textContent = muted ? 'Sound off' : 'Sound on';
  $('mute3').textContent = muted ? 'Off' : 'On';
  $('mute3').setAttribute('aria-pressed', !muted);
  $('mute3').setAttribute('aria-label', 'Sound');
};

let edgeT = 0;

const fpsBtns = [...document.querySelectorAll('.fpsb')],
  fpsText = () => {
    $('fps').hidden = !showFps;
    fpsBtns.forEach((b) => label(b, 'Show FPS', showFps));
  };

const countBtns = [...document.querySelectorAll('.countb')],
  countText = () => countBtns.forEach((b) => label(b, 'Nests and chests below the map', showCounts));

const logBtns = [...document.querySelectorAll('.logb')],
  logText = () => {
    logBtns.forEach((b) => {
      b.hidden = !window.RUN_LOGS;
      label(b, 'Send game logs', runLogs);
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
  countText() ||
  logText() ||
  drawGraphics() ||
  camBtns.forEach((b) => {
    b.hidden = !touch;
    label(b, 'Camera', autoCam, ['right joystick', 'follows the hero']);
  });

const hopBtns = [...document.querySelectorAll('.hop')],
  hopText = () =>
    hopBtns.forEach((b) => {
      b.hidden = !touch;
      label(b, 'Auto jump', autoHop);
    });

/* Full screen, for touch devices whose browser allows it. Safari on the iPhone does not: there the button in the menu shows how to add the game to the Home Screen. Only Safari on such devices knows navigator.standalone, it is true for the app. */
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
  countBtns.forEach(
    (b) =>
      (b.onclick = () => {
        setShowCounts(!showCounts);
        keep();
        countText();
      }),
  );
  initGraphics();
  logBtns.forEach(
    (b) =>
      (b.onclick = () => {
        setRunLogs(!runLogs);
        keep();
        logText();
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
  else if (touch && navigator.standalone === false && !window.claude) {
    const b = $('menu').querySelector('.full'),
      close = () => {
        $('home').hidden = true;
        b.focus();
      };
    b.hidden = false;
    b.onclick = () => {
      $('home').hidden = false;
      $('homex').focus();
    };
    $('homex').onclick = close;
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('home').hidden) close();
    });
  }
  for (const e of ['fullscreenchange', 'webkitfullscreenchange'])
    document.addEventListener(e, () => {
      fullBtns.forEach((b) => (b.textContent = isFull() ? 'Exit full screen' : 'Full screen'));
      fit();
    });
}
