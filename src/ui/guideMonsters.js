import { bossHp } from '../config/difficulty.js';
import { COIN_NEAR, coinsFor } from '../config/economy.js';
import { ENEMIES, isNew } from '../config/enemies.js';
import { MONSTER_TEXTS } from '../config/monsterTexts.js';
import { POWER } from '../config/team.js';
import { icon } from '../render/icons.js';
import { monsterPics } from '../render/placePics.js';
import { hasNest, known } from '../systems/monsterBook.js';
import { tiles } from './guideCards.js';

/* the tab with the monsters. Those that are still locked are only shadows without a name. */
const GROUPS = [
  ['From the first valley on', (e) => !e.boss && !isNew(e)],
  ['From the second valley on', (e) => isNew(e) === 1],
  ['From the third valley on', (e) => isNew(e) === 2],
  ['Bosses', (e) => e.boss],
];

const facts = (e) =>
  e.boss
    ? [
        [bossHp(e.bear ? 1 : 0, false, 1).toLocaleString('en'), 'health, alone'],
        [`${Math.round(POWER.hit.boss * 100)}%`, 'lost by a team attack'],
      ]
    : [
        [e.hp, 'health at first'],
        [e.a, 'damage'],
        [coinsFor(e), coinsFor(e) === 1 ? 'coin' : 'coins'],
        e.elite
          ? [`${Math.round(POWER.hit.elite * 100)}%`, 'lost by a team attack']
          : [`${e.sp} m`, 'each second'],
      ];

const card = (e) =>
  known(e.id)
    ? `<article class="gcard small"><div class="gpic"><img src="${icon['guide-' + e.id]}" alt=""></div><div class="gtext"><h3>${e.name}</h3><p>${MONSTER_TEXTS[e.id]}</p>${tiles(facts(e))}</div></article>`
    : `<article class="gcard small locked"><div class="gpic"><img src="${icon['guide-' + e.id]}" alt=""></div><div class="gtext"><h3>Locked</h3><p>${hasNest(e.id) ? 'Destroy one of its nests to unlock it.' : 'Beat one to unlock it.'}</p></div></article>`;

export function monsters() {
  monsterPics();
  const all = ENEMIES.filter((e) => !e.core),
    n = (list) => list.filter((e) => known(e.id)).length;
  return `<div class="gfoes"><header><span>Unlocked</span><span class="gtrack"><i style="width:${(n(all) / all.length) * 100}%;background:#ffd24a"></i></span><b>${n(all)} of ${all.length}</b></header><p>Every game has other monsters. You unlock one when you beat it, or when it falls within ${COIN_NEAR} m of you.</p>${GROUPS.map(
    ([title, fits]) => {
      const list = all.filter(fits);
      return `<h3>${title} <b>${n(list)} / ${list.length}</b></h3><div class="gcards">${list.map(card).join('')}</div>`;
    },
  ).join('')}</div>`;
}
