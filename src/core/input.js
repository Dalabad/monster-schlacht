import { grab, input, keys, look, pitch, setPitch, setYaw, yaw } from './controls.js';
import { $, touch } from './dom.js';
import { clamp } from './math.js';
import { G, now } from './state.js';
import { setSendT, sync } from '../net/sync.js';
import { setSwipeT } from '../render/camera.js';
import { useIt } from '../systems/interact.js';
import { choose, deck } from '../ui/deck.js';
import { keyed } from '../ui/deckView.js';
import { setTabAt, tabAt, wideMap } from '../ui/minimap.js';
import { pause } from '../ui/pause.js';
import { replayOnline } from '../ui/replay.js';
import { closeDeck, restock, shop } from '../ui/shop.js';
import { openStash } from '../ui/stash.js';

/* ---------- input ---------- */
export let grabOnUp = false;

export const C = $('c');
const ptr = {};

export let locked = false;
let unlockedAt = 0;

export function setGrabOnUp(value) {
  return (grabOnUp = value);
}

/* A fixed joystick that writes its direction to out.x and out.z (each -1 to 1). It keeps its finger even when the thumb slides off it. */
function joystick(s, out) {
  const k = s.firstElementChild;
  let id = null;
  const move = (e) => {
      const b = s.getBoundingClientRect(),
        R0 = b.width / 2;
      let x = (e.clientX - b.left - R0) / (R0 * 0.72),
        z = (e.clientY - b.top - R0) / (R0 * 0.72);
      const l = Math.hypot(x, z),
        m = Math.max(1, l);
      x /= m;
      z /= m;
      out.x = l < 0.16 ? 0 : x;
      out.z = l < 0.16 ? 0 : z;
      k.style.transform = `translate(${x * R0 * 0.62}px,${z * R0 * 0.62}px)`;
    },
    end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      out.x = out.z = 0;
      k.style.transform = '';
    };
  s.onpointerdown = (e) => {
    if (id !== null) return;
    e.preventDefault();
    id = e.pointerId;
    try {
      s.setPointerCapture(id);
    } catch (x) {}
    move(e);
  };
  s.onpointermove = (e) => {
    if (e.pointerId === id) move(e);
  };
  s.onpointerup = s.onpointercancel = s.onlostpointercapture = end;
}

/* event listeners and first texts, called once by main.js */
export function initInput() {
  addEventListener('keyup', (e) => {
    if (e.key === 'Escape' && grabOnUp) {
      grabOnUp = false;
      grab();
    }
  });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT' || !G) return;
    const k = e.key.toLowerCase();
    if (/^([wasd]|arrow(up|down|left|right))$/.test(k)) keys[k] = 1;
    /* also while cards are open, so the hero runs on right after */ if (shop && k === 'r') {
      if (!e.repeat) restock();
      return;
    }
    if (shop && (k === 'escape' || k === 'e')) {
      if (e.repeat) return;
      grabOnUp = k === 'escape';
      /* a held Escape would free the mouse again at once */ closeDeck(grabOnUp);
      return;
    }
    const nr = /^(?:Digit|Numpad)([1-5])$/.exec(e.code || '');
    /* the key's position, so it also works on keyboards that need Shift for digits */ if (
      deck &&
      (nr || /^[1-5]$/.test(k))
    ) {
      e.preventDefault();
      if (!e.repeat) {
        const i = (nr ? +nr[1] : +k) - 1;
        choose(keyed[i]);
      }
      return;
    }
    if (k === 'tab') {
      e.preventDefault();
      if (!e.repeat && !deck && !G.over && $('stop').hidden) {
        setTabAt(now);
        wideMap($('wide').hidden);
      }
      return;
    }
    if (deck || G.over || G.ask || G.moving) return;
    if (G.stash.length && (nr ? +nr[1] : +k) >= 1 && (nr ? +nr[1] : +k) <= 3) {
      if (!e.repeat) openStash((nr ? +nr[1] : +k) - 1);
      return;
    }
    if (k === 'e') {
      if (!e.repeat) useIt();
      return;
    }
    if (k === 'escape' || k === 'p') {
      if (!e.repeat && !(k === 'escape' && performance.now() - unlockedAt < 250)) pause(k === 'escape');
      return;
    }
    if (!$('stop').hidden) return;
    if (k === ' ' || k.startsWith('arrow')) {
      e.preventDefault();
      if (document.activeElement !== $('c')) $('c').focus({ preventScroll: true });
    }
    keys[k] = 1;
    if (!locked && !e.repeat) grab(false);
  });
  addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = 0;
    if (e.key === 'Tab' && now - tabAt > 0.4)
      wideMap(false); /* held: the map goes away with the key; a short press leaves it open */
  });
  addEventListener('blur', () => {
    for (const k in keys) keys[k] = 0;
  });
  addEventListener('contextmenu', (e) => {
    if (G) e.preventDefault();
  });
  $('stall').onclick = (e) => {
    if (e.target.closest('#swap')) restock();
  };
  C.onpointerdown = (e) => {
    C.focus({ preventScroll: true });
    if (!G) {
      ptr.menu = e.clientX;
      return;
    }
    if (e.pointerType === 'mouse') grab();
    try {
      C.setPointerCapture(e.pointerId);
    } catch (x) {}
    ptr[e.pointerId] = { x: e.clientX, y: e.clientY };
  };
  addEventListener('mousemove', (e) => {
    if (locked && G) {
      setYaw(yaw - clamp(e.movementX, -90, 90) * 0.0028);
      setPitch(clamp(pitch + clamp(e.movementY, -90, 90) * 0.0024, -0.1, 1.25));
    }
  });
  C.onpointermove = (e) => {
    const p = ptr[e.pointerId];
    if (!p || locked) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    setSwipeT(1.5);
    setYaw(yaw - dx * 0.0065);
    setPitch(clamp(pitch + dy * 0.005, -0.1, 1.25));
  };
  C.onpointerup = C.onpointercancel = (e) => {
    delete ptr[e.pointerId];
  };
  joystick($('stick'), input);
  joystick($('look'), look);
  document.body.classList.toggle('touch', touch);
  /* in full screen, browsers that allow it leave Escape to the game, so it closes the trader and not the full screen */
  document.addEventListener('fullscreenchange', () => {
    try {
      document.fullscreenElement
        ? navigator.keyboard?.lock?.(['Escape'])?.catch?.(() => {})
        : navigator.keyboard?.unlock?.();
    } catch (e) {}
  });
  /* online, a hidden tab stands still: pause, and tell the partner at once */
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !G || !replayOnline() || G.over) return;
    if (!deck && !G.team && !G.ask && !G.moving && $('stop').hidden) pause();
    setSendT(0);
    sync(0);
  });
  document.addEventListener('pointerlockchange', () => {
    const l = document.pointerLockElement === C;
    if (locked && !l) {
      unlockedAt = performance.now();
      if (G && !deck && !G.team && !G.ask && !G.moving && !G.over && $('stop').hidden) pause();
    }
    locked = l;
  });
  $('jump').onpointerdown = (e) => {
    e.preventDefault();
    input.jump = now;
  };
}
