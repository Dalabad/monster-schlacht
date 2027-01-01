import { LOOT_CARDS, TEAM_CARDS, VALLEY_CARDS } from '../config/guide.js';
import { $ } from '../core/dom.js';
import { showAddress } from './address.js';
import { openBoard } from './guideCards.js';
import { openMonsters, unlocked } from './guideMonsters.js';
import { closeDuos, nextDuo, openDuos, pauseDuos } from './guideDuos.js';

/* the guide, from the main menu and from the pause screen */
const TABS = {
  duo: ['Duo weapons', openDuos],
  foes: ['Monsters', openMonsters],
  team: [
    'Team and valley',
    (box) =>
      openBoard(box, [
        ['Teamwork', TEAM_CARDS],
        ['Places in the valley', VALLEY_CARDS],
        ['Things you collect', LOOT_CARDS],
      ]),
  ],
};

let tab = 'duo',
  opener = null;

export const guideOpen = () => !$('guide').hidden;

/* each tab is made when it is first opened and stays until the guide closes */
function show(next) {
  tab = next;
  for (const b of $('gtabs').children) b.setAttribute('aria-selected', b.dataset.t === tab);
  for (const p of $('gbody').children) p.hidden = p.dataset.t !== tab;
  const box = $('gbody').querySelector(`[data-t=${tab}]`);
  if (!box.firstChild) TABS[tab][1](box);
  $('gnote').innerHTML = tab === 'foes' ? unlocked() : '';
  pauseDuos(tab !== 'duo');
}

export function openGuide() {
  if (guideOpen()) return;
  opener = document.activeElement;
  $('guide').hidden = false;
  $('gbody').innerHTML = Object.keys(TABS)
    .map((t) => `<div role="tabpanel" data-t="${t}" hidden></div>`)
    .join('');
  show(tab);
  $('gx').focus();
  showAddress();
}

export function hideGuide() {
  if (!guideOpen()) return;
  closeDuos();
  $('guide').hidden = true;
  $('gbody').replaceChildren();
}

export function closeGuide() {
  hideGuide();
  opener?.focus();
  showAddress();
}

/* event listeners and first texts, called once by main.js */
export function initGuide() {
  $('gb').onclick = $('gb2').onclick = openGuide;
  $('gx').onclick = closeGuide;
  $('gtabs').innerHTML = Object.entries(TABS)
    .map(([t, [name]]) => `<button role="tab" data-t="${t}">${name}</button>`)
    .join('');
  $('gtabs').onclick = (e) => {
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t) show(t);
  };
  /* before all others: a key must not reach the paused run below */
  addEventListener(
    'keydown',
    (e) => {
      if (!guideOpen()) return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape') closeGuide();
      else if (tab === 'duo' && e.key === 'ArrowLeft') nextDuo(-1);
      else if (tab === 'duo' && e.key === 'ArrowRight') nextDuo(1);
    },
    true,
  );
}
