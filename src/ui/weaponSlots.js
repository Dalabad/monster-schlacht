import { snd, wakeSound } from '../audio/playback.js';
import { SLOTS, SLOT_COST } from '../config/progress.js';
import { MAX_WEAPONS } from '../config/upgrades.js';
import { $ } from '../core/dom.js';
import { acorns, keep, setAcorns, setSlots, setSlotsOff, slots, slotsOff } from '../core/settings.js';
import { G, me } from '../core/state.js';
import { openSlots, slotOn } from '../entities/player.js';

/* Weapon slots: golden acorns unlock them on the Unlocks page. An unlocked slot can be switched off there and in the pause menu. */
const slotRow = () =>
  Array.from({ length: MAX_WEAPONS }, (_, i) =>
    i >= SLOTS && i < slots
      ? `<button class="sw" data-s="${i}" aria-pressed="${slotOn(i)}" aria-label="Weapon slot ${i + 1}">${slotOn(i) ? 'On' : 'Off'}</button>`
      : `<i class="${i < slots ? '' : 'lock'}"></i>`,
  ).join('');

export function slotPanel() {
  const cost = SLOT_COST[slots - SLOTS],
    next = slots + 1;
  return `<div class="bans wslots"><div class="bl" role="group" aria-label="${slots} of ${MAX_WEAPONS} weapon slots unlocked">${slotRow()}</div><p><b>Weapon slots</b> ${slots > SLOTS ? 'Off: no new weapon for this slot.' : 'Carry more weapons in a run.'}</p>${
    cost
      ? `<button class="buyb" id="unlock"${acorns < cost ? ' disabled' : ''}><i class="nut"></i>${acorns < cost ? `Slot ${next}: ${acorns} of ${cost} acorns` : `Unlock slot ${next} for ${cost} acorns`}</button>`
      : ''
  }</div>`;
}

export function drawPauseSlots() {
  $('pslots').hidden = slots <= SLOTS;
  $('pslots').innerHTML =
    `<b>Weapon slots</b><span>${slotRow()}</span><small>Off: no new weapon for this slot</small>`;
}

export function flipSlot(i) {
  setSlotsOff(slotsOff ^ (1 << i));
  if (G && me) me.slots = openSlots();
  keep();
}

export function buySlot() {
  const cost = SLOT_COST[slots - SLOTS];
  if (!cost || acorns < cost) return;
  setAcorns(acorns - cost);
  setSlots(slots + 1);
  keep();
  wakeSound();
  snd('rare');
}

/* event listeners, called once by main.js */
export function initWeaponSlots() {
  $('pslots').onclick = (e) => {
    const s = e.target.closest('[data-s]')?.dataset.s;
    if (!s) return;
    flipSlot(+s);
    drawPauseSlots();
    $('pslots').querySelector(`[data-s="${s}"]`)?.focus();
  };
}
