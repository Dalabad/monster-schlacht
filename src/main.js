import './styles/index.css';
import './render/fog.js';
import './styles/index.css';
import './render/fog.js';
import { initPlayback } from './audio/playback.js';
import { ENEMIES } from './config/enemies.js';
import { HERO_STATS } from './config/heroes.js';
import { build } from './core/build.js';
import { $ } from './core/dom.js';
import { initInput } from './core/input.js';
import { initMultiTouch } from './core/multiTouch.js';
import { loop } from './core/loop.js';
import { hero, initSettings, setHero } from './core/settings.js';
import { warmUp } from './core/warmUp.js';
import { Board } from './net/Board.js';
import { Net } from './net/Net.js';
import { meetServer } from './net/account.js';
import { foePics } from './render/icons.js';
import { gfxLevel } from './render/quality.js';
import { fit, vh, vw } from './render/viewport.js';
import { initGameLog } from './systems/gameLog.js';
import { known } from './systems/monsterBook.js';
import { initValley } from './systems/valley.js';
import { exposeTestHooks } from './testHooks.js';
import { openAddress } from './ui/address.js';
import { initBelt } from './ui/belt.js';
import { initDeck } from './ui/deck.js';
import { initGuide } from './ui/guide.js';
import { initItems } from './ui/items.js';
import { initWeaponSlots } from './ui/weaponSlots.js';
import { drawLead, initLeaderboard } from './ui/leaderboard.js';
import { initLobby, lobbyBefore } from './ui/lobby.js';
import { drawMenu, initMenu, menuHero } from './ui/menu.js';
import { initMinimap } from './ui/minimap.js';
import { camText, initOptions, muteText } from './ui/options.js';
import { initPause } from './ui/pause.js';
import { initReplay } from './ui/replay.js';
import { initShop } from './ui/shop.js';
import { initStash } from './ui/stash.js';
import { initStatistics } from './ui/statistics.js';

const SERVER_WAIT = 2500; // ms to wait for the player's settings before the menu opens without them

// Settings come first, because the other parts read them. The order of the rest decides which key listener is asked first.
const parts = [
  initSettings,
  initPlayback,
  initStatistics,
  initValley,
  initShop,
  initStash,
  initBelt,
  initDeck,
  initLeaderboard,
  initGameLog,
  initItems,
  initGuide,
  initWeaponSlots,
  initMenu,
  initLobby,
  initReplay,
  initInput,
  initMultiTouch,
  initMinimap,
  initPause,
  initOptions,
];

/* shows how much is done, and lets the browser draw it */
const loaded = (share) => {
  $('loadbar').firstElementChild.style.width = `${share * 100}%`;
  return new Promise((done) => setTimeout(done, 20));
};

async function openGame() {
  await Promise.race([meetServer().catch(() => {}), new Promise((done) => setTimeout(done, SERVER_WAIT))]);
  try {
    await build(loaded);
    gfxLevel();
    menuHero();
    foePics(ENEMIES.filter((e) => !e.core && !known(e.id))); // the note about a new monster needs its picture in the run
    await loaded(0.75);
    warmUp();
    await loaded(1);
  } catch (e) {
    console.error(e);
    $('load').textContent = 'This browser cannot show the 3D game.';
    return;
  }
  drawMenu();
  muteText();
  camText();
  fit();
  addEventListener('resize', fit);
  /* an iPhone tells about a turn before the page has its new size. In a timer, because a new size empties the picture that was just drawn. */
  new ResizeObserver(([{ contentRect: r }]) => {
    if (Math.round(r.width) !== vw || Math.round(r.height) !== vh) setTimeout(fit);
  }).observe($('c'));
  $('load').hidden = true;
  $('menu').hidden = false;
  Board.init(drawLead);

  const back = lobbyBefore();
  if (window.claude?.use && !back) Net.init();
  openAddress(back);
  requestAnimationFrame(loop);
}

// before: what claude.ai kept from the page before it was reloaded
function start(before) {
  if (HERO_STATS[before?.hero]) setHero(before.hero);
  window.claude?.hot?.snapshot(() => ({ hero }));
  setTimeout(openGame, 30); // the browser first shows the text on the loading screen
}

/* the guide opens this page a second time in a frame, for its live pictures. Then there is no menu, no run and no connection. */
if (location.search === '?stage' && window.frameElement)
  import('./guide/duoStage.js').then((guide) => guide.openStage());
else {
  for (const init of parts) init();
  exposeTestHooks();
  if (window.claude?.hot?.ready) window.claude.hot.ready(start);
  else start(window.claude?.hot?.data ?? {});
}
