import { snd } from '../audio/playback.js';
import { ENEMIES } from '../config/enemies.js';
import { $ } from '../core/dom.js';
import { store } from '../core/settings.js';
import { G } from '../core/state.js';
import { icon } from '../render/icons.js';
import { newIn } from '../systems/monsterBook.js';

/* A note beside the game when this player unlocks a monster in the guide. Several wait for each other. */
const SHOWN = 4.5, // seconds
  BUSY = 2.5; // when more are waiting

const queue = [];
let age = -1; // of the note on the screen, -1: none

/* ids: what the host says that this player has unlocked in the run */
export function learn(ids) {
  const { more, fresh } = newIn(ids);
  if (more) store();
  queue.push(...fresh);
}

function open(id) {
  const n = $('unlock'),
    s = $('side').getBoundingClientRect();
  n.style.left = `${s.left}px`;
  n.style.top = `${s.bottom + 8}px`;
  n.querySelector('img').src = icon['foe-' + id] || icon.skull;
  n.querySelector('b').textContent = ENEMIES.find((e) => e.id === id).name;
  snd('learn');
}

/* cards and the pause screen need the room, so the note waits until they close */
export function unlockNote(dt) {
  const n = $('unlock');
  if (G.over || G.moving || !$('cards').hidden || !$('stop').hidden) {
    n.hidden = true;
    return;
  }
  if (age >= 0 && (age += dt) > (queue.length ? BUSY : SHOWN)) {
    age = -1;
    n.hidden = true;
    return; // one picture without it, so that the next one comes in with its own movement
  }
  if (age < 0) {
    if (!queue.length) return;
    age = 0;
    open(queue.shift());
  }
  n.hidden = false;
}

export function clearUnlocks() {
  queue.length = 0;
  age = -1;
  $('unlock').hidden = true;
}
