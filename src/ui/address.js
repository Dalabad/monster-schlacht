import { $ } from '../core/dom.js';
import { lobbyRoute, readRoute } from '../core/route.js';
import { leaveRun, toMenu } from '../core/run.js';
import { G } from '../core/state.js';
import { Net } from '../net/Net.js';
import { closeGuide, openGuide } from './guide.js';
import { closeItems, openItems } from './items.js';
import { closeLead, closeOpts, leadBy, openLead, openOpts } from './leaderboard.js';
import { lobby, roomCode } from './lobby.js';
import { play } from './menu.js';
import { mayPause, pause } from './pause.js';
import { closeMine, openMine } from './statistics.js';

/* The address in the browser follows the game, and a link or the back button leads the game to an address.
   Each entry in the browser's history knows its depth: 0 the menu, 1 a page, a lobby or a run, 2 a page on top of a lobby or the end screen.
   Going deeper adds an entry, going up walks back to the one that is already there, so the back button never meets a closed page. */
const PAGES = {
  guide: ['guide', openGuide, closeGuide],
  unlocks: ['items', openItems, closeItems],
  settings: ['opts', openOpts, closeOpts],
  stats: ['myst', openMine, closeMine],
  leaderboard: ['lead', openLead, closeLead],
};

const WALK_TIME = 600; // ms until a walk through the history counts as failed

let on = false,
  asked = false,
  walking = 0,
  depth = 0;

const openPage = () => Object.keys(PAGES).find((k) => !$(PAGES[k][0]).hidden);

function here() {
  let hash = '#/',
    deep = 1;
  if (G?.over) hash = '#/result';
  else if (G)
    hash =
      Net.room && roomCode
        ? lobbyRoute(roomCode) + '/play'
        : G.mode === 'solo'
          ? '#/play/solo'
          : '#/play/computer';
  else if (!$('online').hidden) hash = lobbyRoute(roomCode);
  else deep = 0;
  const page = openPage();
  if (page) {
    hash = '#/' + page + (page === 'leaderboard' && leadBy !== 'all' ? '/' + leadBy : '');
    deep++;
  }
  return { hash, deep };
}

function write(how, hash, deep) {
  try {
    history[how]({ depth: deep }, '', hash);
    depth = deep;
  } catch (e) {
    on = false; // a page inside another one may not be allowed to change its address
  }
}

function walk(steps) {
  walking = setTimeout(() => {
    walking = 0;
    const { hash, deep } = here();
    write('replaceState', hash, deep);
  }, WALK_TIME);
  history.go(steps);
}

function update() {
  asked = false;
  if (!on || walking) return;
  const { hash, deep } = here(),
    known = history.state?.depth;
  if (known > deep) walk(deep - known);
  else if (known < deep) write('pushState', hash, deep);
  else if (known !== deep || location.hash !== hash) write('replaceState', hash, deep);
}

/* called after every change of the screen. Several changes in a row count as one. */
export function showAddress() {
  if (!on || asked) return;
  asked = true;
  queueMicrotask(update);
}

/* leads the game to an address. A run that is going on is never left this way, it only pauses. */
function go(to) {
  const open = openPage();
  if (G && !G.over) {
    if (open && open !== to.page)
      PAGES[open][2](); // the guide on top of the pause screen
    else if (mayPause()) pause();
    return;
  }
  if (open && open !== to.page) PAGES[open][2]();
  if (to.at === 'page') {
    PAGES[to.page][1](to.level);
    return;
  }
  if (to.at === 'result') return; // it is still there below the page that was closed, or gone for good
  const inLobby = !G && !$('online').hidden;
  if (to.at === 'online') {
    if (inLobby && (!to.code || to.code === roomCode)) return;
    if (G && Net.room && to.code === roomCode) {
      leaveRun();
      return;
    }
    if (G || inLobby) toMenu();
    lobby(null, to.code);
  } else if (to.at === 'play') {
    if (G || inLobby) toMenu();
    play(to.mode);
  } else if (G) {
    /* the buttons of the end screen sleep for a moment, and so does the back button */
    if (!$('again').disabled) leaveRun();
  } else if (inLobby) toMenu();
}

function moved() {
  if (walking) {
    clearTimeout(walking);
    walking = 0;
    depth = history.state?.depth ?? depth;
    update();
    return;
  }
  const before = depth,
    known = history.state?.depth;
  go(readRoute(location.hash));
  depth = known ?? before;
  const { deep } = here();
  /* the game stayed deeper, for example in a run: return to the entry that is still there. A new one would let the next press of the back button leave the page. */
  if (known < deep && before >= deep) walk(deep - known);
  else update();
}

/* the first address, once the game is ready. back: the lobby this tab was in before a reload */
export function openAddress(back) {
  const to = readRoute(location.hash);
  on = true;
  if (history.state?.depth === undefined) write('replaceState', '#/', 0);
  else depth = history.state.depth;
  addEventListener('popstate', moved);
  if (back && to.at !== 'play' && (!to.code || to.code === back.code)) {
    lobby(back);
    if (to.at === 'page') go(to);
  } else go(to);
  showAddress();
}
