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

/* the tab with the monsters. Those that are still locked are only shadows without a name. */
const GROUPS = [
  ['From the first valley on', (e) => !e.boss && !isNew(e)],
  ['From the second valley on', (e) => isNew(e) === 1],
  ['From the third valley on', (e) => isNew(e) === 2],
  ['Bosses', (e) => e.boss],
];

/* the values are for two players on Normal. The time can be chosen, because monsters grow with time and not with the level. */
const HEROES = 2,
  MOST = 20; // minutes: the first boss comes after 8, each further valley takes longer
let min = 0;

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

const card = (e) =>
  known(e.id)
    ? `<article class="gcard small" data-id="${e.id}"><div class="gpic"><img src="${icon['guide-' + e.id]}" alt=""></div><div class="gtext"><h3>${e.name}</h3><p>${MONSTER_TEXTS[e.id]}</p>${tiles(facts(e))}</div></article>`
    : `<article class="gcard small locked"><div class="gpic"><img src="${icon['guide-' + e.id]}" alt=""></div><div class="gtext"><h3>Locked</h3><p>${hasNest(e.id) ? 'Destroy one of its nests to unlock it.' : 'Beat one to unlock it.'}</p></div></article>`;

/* new numbers on all unlocked cards */
function setTime(box, value) {
  min = value;
  box.querySelector('.gtime b').textContent = min;
  for (const c of box.querySelectorAll('[data-id]'))
    c.querySelector('.gtiles').outerHTML = tiles(facts(ENEMIES.find((e) => e.id === c.dataset.id)));
}

export function openMonsters(box) {
  monsterPics();
  const all = ENEMIES.filter((e) => !e.core),
    n = (list) => list.filter((e) => known(e.id)).length;
  box.innerHTML = `<div class="gfoes"><header><span>${sign('skull')}Unlocked</span><span class="gtrack"><i style="width:${(n(all) / all.length) * 100}%;background:#ffd24a"></i></span><b>${n(all)} of ${all.length}</b></header><p>Every game has other monsters. You unlock one when you beat it, or when it falls within ${COIN_NEAR} m of you. Monsters get stronger with time. The numbers are for ${HEROES} players on Normal.</p><label class="gtime"><span>${sign('glass')}Time in the run</span><input type="range" min="0" max="${MOST}" value="${min}"><span><b>${min}</b> min</span></label>${GROUPS.map(
    ([title, fits]) => {
      const list = all.filter(fits).sort((a, b) => known(b.id) - known(a.id));
      return `<h3>${title} <b>${n(list)} / ${list.length}</b>${list[0].boss ? '<small>their numbers never change with time</small>' : ''}</h3><div class="gcards">${list.map(card).join('')}</div>`;
    },
  ).join('')}</div>`;
  box.querySelector('.gtime input').oninput = (e) => setTime(box, +e.target.value);
}
