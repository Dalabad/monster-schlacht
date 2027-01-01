import { bossHit, bossHp, foeHealth, foeHit, foePace, foeTeam } from '../config/difficulty.js';
import { COIN_NEAR, coinsFor } from '../config/economy.js';
import { ENEMIES, isNew } from '../config/enemies.js';
import { MONSTER_TEXTS } from '../config/monsterTexts.js';
import { POWER } from '../config/team.js';
import { icon } from '../render/icons.js';
import { monsterPics } from '../render/placePics.js';
import { hasNest, known } from '../systems/monsterBook.js';
import { sign, tiles } from './guideCards.js';
import { short } from './statistics.js';

/* the tab with the monsters: an album of pictures, and a panel with all about the chosen one. Those that are still locked are only shadows without a name. */
const GROUPS = [
  ['First valley', (e) => !e.boss && !isNew(e)],
  ['Second valley', (e) => isNew(e) === 1],
  ['Third valley', (e) => isNew(e) === 2],
  ['Bosses', (e) => e.boss],
];

/* the values are for two players on Normal. The time can be chosen, because monsters grow with time and not with the level. */
const HEROES = 2,
  MOST = 20; // minutes: the first boss comes after 8, each further valley takes longer
let min = 0,
  chosen = null; // id of the monster in the panel

const lost = (part) => [`${Math.round(part * 100)}%`, 'lost by a team attack', 'star'];

function facts(e) {
  if (e.boss) {
    const stage = e.home; // the valley where it comes first
    return [
      [short(bossHp(stage, false, HEROES)), 'health', 'hp'],
      [short(e.a * bossHit(stage)), 'damage', 'dmg'],
      lost(POWER.hit.boss),
    ];
  }
  return [
    [short(e.hp * foeHealth(min, false, HEROES) * foeTeam(HEROES)), 'health', 'hp'],
    [short(e.a * foeHit(min, false, HEROES)), 'damage', 'dmg'],
    [coinsFor(e), coinsFor(e) === 1 ? 'coin' : 'coins', 'coin'],
    e.elite ? lost(POWER.hit.elite) : [`${(e.sp * foePace(min)).toFixed(1)} m`, 'each second', 'speed'],
  ];
}

const ALL = ENEMIES.filter((e) => !e.core),
  count = (list) => list.filter((e) => known(e.id)).length,
  pic = (e) => `<img src="${icon['guide-' + e.id]}" alt="">`;

/* for the top of the guide */
export const unlocked = () => `Unlocked <b>${count(ALL)} of ${ALL.length}</b>`;

const tile = (e) =>
  `<button data-id="${e.id}"${known(e.id) ? '' : ' class="locked"'}>${pic(e)}<span>${known(e.id) ? e.name : 'Locked'}</span></button>`;

/* many monsters take two rows */
function group([title, fits]) {
  const list = ALL.filter(fits).sort((a, b) => known(b.id) - known(a.id)),
    cols = list.length > 9 ? Math.ceil(list.length / 2) : list.length;
  return `<section style="--n:${cols}"><h3>${title} <b>${count(list)} / ${list.length}</b></h3><div>${list.map(tile).join('')}</div></section>`;
}

const slider = () =>
  `<label class="gtime"><span>${sign('glass')}Time in the run</span><input type="range" min="0" max="${MOST}" value="${min}"><span><b>${min}</b> min</span></label>`;

function details(e) {
  if (!known(e.id))
    return `<h3>Locked</h3><p>${hasNest(e.id) ? 'Destroy one of its nests to unlock it' : 'Beat one to unlock it'}. It also counts when a friend does it within ${COIN_NEAR} m of you.</p>`;
  return `<h3>${e.name}</h3><p>${MONSTER_TEXTS[e.id]}</p>${tiles(facts(e))}${e.boss ? '' : slider()}<small>For ${HEROES} players on Normal. ${e.boss ? 'The numbers of a boss never change with time.' : 'Monsters get stronger with time.'}</small>`;
}

/* show a monster in the panel */
function choose(box, id) {
  chosen = id;
  const e = ALL.find((q) => q.id === id),
    panel = box.querySelector('.gfoe');
  for (const b of box.querySelectorAll('.galbum button')) b.setAttribute('aria-pressed', b.dataset.id === id);
  panel.classList.toggle('locked', !known(id));
  panel.innerHTML = `<div class="gpic">${pic(e)}</div><div class="gtext">${details(e)}</div>`;
  panel.scrollTop = 0;
}

/* the slider itself stays, so that it can be dragged on */
function setTime(box, value) {
  min = value;
  box.querySelector('.gtime b').textContent = min;
  box.querySelector('.gfoe .gtiles').outerHTML = tiles(facts(ALL.find((e) => e.id === chosen)));
}

export function openMonsters(box) {
  monsterPics();
  box.innerHTML = `<div class="gfoes"><div class="galbum">${GROUPS.map(group).join('')}</div><div class="gfoe" aria-live="polite"></div></div>`;
  box.querySelector('.galbum').onclick = (e) => {
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (id) choose(box, id);
  };
  box.querySelector('.gfoe').oninput = (e) => setTime(box, +e.target.value);
  choose(box, chosen ?? box.querySelector('[data-id]').dataset.id);
}
