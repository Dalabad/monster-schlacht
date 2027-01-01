import { snd, wakeSound } from '../audio/playback.js';
import { BAN_COST } from '../config/progress.js';
import { CAP, STATS, STAT_GAIN, STAT_HELP, statValue } from '../config/upgrades.js';
import { WEAPONS } from '../config/weapons.js';
import { $ } from '../core/dom.js';
import { acorns, banSlots, bans, keep, setAcorns, setBanSlots } from '../core/settings.js';
import { icon } from '../render/icons.js';
import { showAddress } from './address.js';
import { buySlot, flipSlot, slotPanel } from './weaponSlots.js';

/* the Unlocks page: weapon slots, everything the game can offer, and what this player does not want to be offered */
let itemSays = '',
  itemTab = 'w';

function drawItems() {
  const cost = BAN_COST[banSlots],
    rng = (k) => {
      const g = STAT_GAIN[k].filter(Boolean),
        v = (n) => statValue(k, n);
      return `${v(g[0][0])} to ${v(g[g.length - 1][1])}`;
    };
  const card = (k, name, text, more) => {
    const off = bans.includes(k);
    return `<button class="it" data-k="${k}" aria-pressed="${!off}"><span class="em"><img src="${icon[k]}" alt=""></span><span class="ix"><b>${name}</b><small>${text}</small><em>${more}</em></span><i class="st">${off ? 'Off' : 'On'}</i></button>`;
  };
  $('itn').innerHTML =
    `<i class="nut"></i><span><b>${acorns.toLocaleString('en')}</b> golden acorn${acorns === 1 ? '' : 's'}</span>`;
  $('itl').innerHTML =
    `${slotPanel()}<div class="bans"><div class="bl" aria-label="${bans.length} of ${banSlots} places used">${BAN_COST.map((_, i) => (bans[i] ? `<button class="bn" data-k="${bans[i]}" title="Switch on again" aria-label="Switch ${(WEAPONS[bans[i]] || { name: STATS[bans[i]]?.[0] }).name} on again"><img src="${icon[bans[i]]}" alt=""><i></i></button>` : `<i class="bn${i < banSlots ? '' : ' lock'}"></i>`)).join('')}</div><p role="status">${itemSays || (banSlots ? `${bans.length} of ${banSlots} places used. Tap an item to switch it off or on.` : 'Buy a place, then tap an item you do not want.')}</p>${cost ? `<button class="buyb" id="banbuy"${acorns < cost ? ' disabled' : ''}><i class="nut"></i>${acorns < cost ? `Next place: ${acorns} of ${cost} acorns` : `Buy a place for ${cost} acorns`}</button>` : ''}</div>
<div id="itt" role="tablist">${[
      ['w', 'Weapons', WEAPONS],
      ['s', 'Upgrades', STATS],
    ]
      .map(([t, name, l]) => {
        const n = bans.filter((k) => Object.hasOwn(l, k)).length;
        return `<button role="tab" data-t="${t}" aria-selected="${t === itemTab}">${name}${n ? `<small>${n} off</small>` : ''}</button>`;
      })
      .join('')}</div>${
      itemTab === 'w'
        ? `<div class="itg rw">${Object.entries(WEAPONS)
            .map(([k, w]) =>
              card(k, w.name, w.text, `${w.d} damage${w.more ? `, extra projectile: ${w.more}` : ''}`),
            )
            .join('')}</div>`
        : `<div class="itg r1">${Object.keys(STATS)
            .map((k) =>
              card(
                k,
                STATS[k][0],
                STAT_HELP[k],
                `${rng(k)} per card${CAP[k] ? `, at most ${statValue(k, CAP[k])}` : ''}`,
              ),
            )
            .join('')}</div>`
    }`;
}

export function openItems() {
  itemSays = '';
  drawItems();
  $('items').hidden = false;
  $('itx').focus();
  showAddress();
}

export function closeItems() {
  $('items').hidden = true;
  $('itb').focus();
  showAddress();
}

/* event listeners and first texts, called once by main.js */
export function initItems() {
  $('itb').onclick = openItems;
  $('itx').onclick = closeItems;
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('items').hidden) closeItems();
  });
  $('itl').onclick = (e) => {
    wakeSound();
    if (e.target.closest('#unlock')) {
      buySlot();
      drawItems();
      ($('unlock') || $('itx')).focus();
      return;
    }
    const s = e.target.closest('[data-s]')?.dataset.s;
    if (s) {
      flipSlot(+s);
      drawItems();
      $('itl').querySelector(`[data-s="${s}"]`).focus();
      return;
    }
    if (e.target.closest('#banbuy')) {
      const cost = BAN_COST[banSlots];
      if (!cost || acorns < cost) return;
      setAcorns(acorns - cost);
      setBanSlots(banSlots + 1);
      itemSays = '';
      keep();
      snd('rare');
      drawItems();
      $('banbuy')?.focus();
      return;
    }
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t) {
      itemTab = t;
      drawItems();
      $('itl').scrollTop = 0;
      $('itl').querySelector(`[data-t="${t}"]`).focus();
      return;
    }
    const k = e.target.closest('[data-k]')?.dataset.k;
    if (!k) return;
    const at = bans.indexOf(k),
      name = WEAPONS[k]?.name || STATS[k][0],
      top = $('itl').scrollTop;
    if (at >= 0) {
      bans.splice(at, 1);
      itemSays = `${name} can be offered to you again.`;
    } else if (bans.length < banSlots) {
      bans.push(k);
      itemSays = `${name} is off. Only your partners can still get it.`;
    } else {
      itemSays = banSlots
        ? 'All places are used. Switch something on again first.'
        : 'You need a place first. Golden acorns buy one.';
      drawItems();
      $('itl').scrollTop = top;
      snd('over');
      return;
    }
    keep();
    snd('take');
    drawItems();
    $('itl').scrollTop = top;
    $('itl').querySelector(`.it[data-k="${k}"]`)?.focus({ preventScroll: true });
  };
}
