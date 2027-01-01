import { snd, wakeSound } from '../audio/playback.js';
import { heroOf } from '../config/heroLooks.js';
import { MAX_TEAM } from '../core/constants.js';
import { grab } from '../core/controls.js';
import { $ } from '../core/dom.js';
import { personName } from '../core/format.js';
import { lobbyRoute } from '../core/route.js';
import { begin, finish, toMenu } from '../core/run.js';
import { easy, hard, hero, nick } from '../core/settings.js';
import { G } from '../core/state.js';
import { Net } from '../net/Net.js';
import { num } from '../net/validate.js';
import { logged } from '../systems/gameLog.js';
import { online } from '../systems/teamDraft.js';
import { showAddress } from './address.js';
import { setTeamKey } from './deck.js';
import { crew, drawLevel, drawMenu, swapped, uniqueHero } from './menu.js';
import { say } from './message.js';
import {
  CLEAR_RUN,
  allReady,
  drawReady,
  hostLvl,
  lastRun,
  listOf,
  lob,
  lobbySend,
  lvlOf,
  mateSet,
  ready,
  run,
  setHostLvl,
  setLastRun,
  setLob,
  setMateSet,
  setReady,
  setRun,
  setWantPlay,
  wantPlay,
  whoIs,
} from './ready.js';
import { fresh, mapSeed, newSeed, plant } from '../world/activeMap.js';

/* roomCode: the lobby this player is in or on the way to. ownCode: the last one that was opened on this page, so that the way back to it opens it again. */
export let roomCode = '';
let ownCode = '';

/* code: the lobby to join, from a friend's link */
export async function lobby(back, code = '') {
  if (!$('online').hidden) return; /* already open, for example through a link */
  $('modes').hidden = true;
  const o = $('online');
  o.hidden = false;
  o.innerHTML = '<p>Connecting…</p>';
  roomCode = back?.code || code;
  showAddress();
  const slow = setTimeout(() => {
    if (!Net.api) lobbyOff();
  }, 9000);
  const api = await Net.init();
  clearTimeout(slow);
  if (o.hidden) return;
  if (!api) return lobbyOff();
  /* a friend's link joins their game. Otherwise a game with a code of its own opens at once, and the panel also takes a friend's code. */
  o.innerHTML =
    '<p id="ls" role="status">Connecting…</p><div class="row" style="margin-top:10px"><button class="dark" id="bk">Back</button></div>';
  $('bk').onclick = toMenu;
  if (api.direct && code) {
    if (await enter(code, code === ownCode ? 'host' : 'guest')) return;
  } else if (back)
    for (let i = 0; i < 8 && !o.hidden; i++) {
      /* the old connection can take some seconds to end */ if (await enter(back.code, back.role, back))
        return;
      if (o.hidden) return;
      $('ls').textContent = 'Going back to your lobby…';
      await new Promise((q) => setTimeout(q, 1500));
    }
  if (!o.hidden) await enter(newCode(), 'host');
}

/* A reload, for example for a new version, leads back to the same lobby. The note is written only when the page closes and lives only in this tab. left: the run this player was in, so that the others know that it is over for them. */
const BACK = 'monster-schlacht-lobby',
  BACK_TIME = 5 * 60e3;

export function lobbyBefore() {
  let o = null;
  try {
    o = JSON.parse(sessionStorage.getItem(BACK));
    sessionStorage.removeItem(BACK);
  } catch (e) {}
  if (
    !o ||
    !/^[A-Z]{4}$/.test(o.code) ||
    !/^(host|guest)$/.test(o.role) ||
    !(Math.abs(Date.now() - o.at) < BACK_TIME)
  )
    return null;
  const own = /^[a-f0-9]{16}$/.test(o.id) && /^[a-f0-9]{32}$/.test(o.key);
  return { code: o.code, role: o.role, left: num(o.left, 0, 1e9), ...(own ? { id: o.id, key: o.key } : {}) };
}

const newCode = () => {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  return Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('');
};

/* leave the own, still empty game and go to the friend's */
async function joinCode() {
  const c = $('code').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(c)) {
    $('jt').textContent = 'The code has four letters.';
    return;
  }
  if (c === Net.code) {
    $('jt').textContent = 'This is your own code. Type the one from your friend.';
    return;
  }
  $('jn').disabled = true;
  clearInterval(lob);
  Net.close();
  if (!(await enter(c, 'guest')) && !$('online').hidden && (await enter(newCode(), 'host')))
    $('jt').textContent = 'That did not work. Try the code again.';
}

function lobbyOff() {
  $('online').innerHTML =
    '<p>Online play is not available here. On claude.ai, both players must be signed in. You can still play with the computer partner.</p><div class="row" style="margin-top:10px"><button class="go" id="bk">Back</button></div>';
  $('bk').onclick = toMenu;
}

async function enter(code, role, back) {
  $('ls').textContent = 'Connecting…';
  roomCode = code;
  showAddress();
  try {
    await Net.open(
      code,
      role,
      gone,
      () => {
        if (G) alone();
      },
      back,
    );
  } catch (e) {
    $('ls').textContent = 'Could not connect. Try again in a moment.';
    if (!back) roomCode = '';
    showAddress();
    return false;
  }
  if ($('online').hidden) {
    Net.close();
    return false;
  }
  /* Back was pressed meanwhile */ setRun(fresh ? mapSeed : newSeed());
  if (role === 'host' && run !== mapSeed) plant(run);
  setLastRun(back?.left || 0);
  Net.code = code;
  if (role === 'host') ownCode = code;
  lobbySend();
  drawMenu();
  roomPanel(role);
  return true;
}

export function roomPanel(role) {
  const code = Net.code;
  $('online').hidden = false;
  $('online').innerHTML =
    `<div class="row"><div class="big">${code}</div><p id="ls" role="status" style="flex:1 1 200px"></p></div><p id="verw" role="alert" hidden></p><div class="row" style="margin-top:10px"><button class="dark" id="bk">Back</button><button class="alt" id="cl" hidden>Copy link for your friends</button><button class="go" id="gg" hidden></button><button class="gold" id="pl" disabled hidden><svg aria-hidden="true"><use href="#i-play" /></svg><span>Play</span></button></div>${role === 'host' ? `<div id="jr"><p>Got a code from a friend instead?</p><div class="row"><input id="code" maxlength="4" placeholder="Code" aria-label="Code from a friend" autocomplete="off"><button class="alt" id="jn">Join</button><p id="jt" role="status"></p></div>${Net.api.direct ? '' : '<p>Your friends must be signed in to claude.ai and have access to this page.</p><claude-share></claude-share>'}</div>` : ''}`;
  if (role === 'host') {
    $('jn').onclick = joinCode;
    $('code').onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') joinCode();
    };
  }
  setReady(false);
  setMateSet(0);
  $('cl').hidden = !Net.api.direct;
  $('cl').onclick = async () => {
    const u = location.href.split('#')[0] + lobbyRoute(code);
    try {
      await navigator.clipboard.writeText(u);
      $('cl').textContent = 'Link copied';
    } catch (e) {
      $('cl').textContent = u;
    }
  };
  $('bk').onclick = toMenu;
  $('gg').onclick = () => {
    setReady(!ready);
    lobbySend();
    wakeSound();
  };
  $('pl').onclick = () => {
    if (role !== 'host' || !allReady()) return;
    setWantPlay(true);
    drawReady();
    wakeSound();
    tryStart();
  };
  clearInterval(lob);
  setLob(
    setInterval(() => {
      if (!Net.room) {
        clearInterval(lob);
        return;
      }
      if (G) {
        /* the others went back to the lobby while this run goes on: stay in touch */ if (G.mode === 'bot') {
          Net.guests();
          Net.send({ ...CLEAR_RUN, hero, nick, lobby: 0, busy: 1, go: 0, left: 0, ls: null, hard, easy });
        }
        return;
      }
      const o = role === 'guest' ? Net.other() : null;
      if (!Net.room) return;
      uniqueHero(role);
      lobbySend();
      if (!$('ls')) return;
      if (o?.lobby && num(o.run, 0, 1e9) && o.run !== mapSeed) {
        $('ls').textContent = 'Growing the same forest…';
        plant(num(o.run, 0, 1e9));
        return;
      }
      if (o?.lobby && hostLvl !== lvlOf(o)) {
        setHostLvl(lvlOf(o));
        setReady(false);
        drawLevel();
      }
      const L = crew(),
        here = L.filter((q) => q.lobby),
        away = L.filter((q) => !q.lobby),
        set = here.filter((q) => q.ready),
        there = role === 'host' ? here.length > 0 : !!o?.lobby;
      if (!there && ready) setReady(false);
      $('gg').hidden = !there;
      if ($('jr')) $('jr').hidden = L.length > 0;
      if (set.length > mateSet) snd('mate');
      setMateSet(set.length);
      drawReady();
      const wait = here.filter((q) => !q.ready),
        all = !wait.length && !away.length,
        text = !there
          ? ''
          : !ready
            ? all
              ? `${listOf(set.map(whoIs))} ${set.length > 1 ? 'are' : 'is'} ready. Only you are missing.`
              : 'Choose your hero, then press the button below when you are ready.'
            : wait.length
              ? `Waiting for ${listOf(wait.map(whoIs))} to be ready.`
              : away.length
                ? `${listOf(away.map(whoIs))} ${away.length > 1 ? 'are' : 'is'} still in the last run.`
                : role === 'host'
                  ? 'Everybody is ready. Press Play to start.'
                  : 'Everybody is ready. Waiting for the host to press Play.';
      const n = L.length + 1,
        count = `${n} of ${MAX_TEAM} players${n < MAX_TEAM ? ', more can join with this code' : ''}.`;
      if (role === 'host') {
        $('ls').textContent = !L.length
          ? Net.trouble() || 'Give your friends this code. Up to four can play.'
          : `${text || `${listOf(away.map(whoIs))} ${away.length > 1 ? 'are' : 'is'} still in the last run and will come back here.`} ${count}`;
        tryStart();
        return;
      }
      const seat = o?.go === 1 && Array.isArray(o.to) ? o.to.indexOf(Net.mine()) + 1 : 0,
        started = o && !o.lobby;
      $('ls').textContent = Net.full()
        ? 'This game already has four players.'
        : started && !(seat && o.run !== lastRun)
          ? 'The others are still in a run. You can join when they come back here.'
          : o
            ? `${text || 'Starting…'} ${count}${swapped}`
            : Net.peer
              ? 'The host is away for a moment. Waiting for them to come back.'
              : Net.trouble() || 'Looking for this game.';
      if (seat && o.run !== lastRun) joinRun(o, seat);
    }, 250),
  );
}

/* the run starts when everybody is ready and the host pressed Play */
function tryStart() {
  if (G || Net.role !== 'host' || !allReady() || !wantPlay) return;
  begin(
    'host',
    crew().map((q) => ({ id: q.hero, peer: q.peer })),
    run,
  );
  grab();
}

/* the host has started a run with this player in it. ros: all heroes in their order, seat: this player's place */
export const teamFrom = (o, seat) => {
  const l = Array.isArray(o.ros) ? o.ros.slice(0, MAX_TEAM).map((id) => heroOf(id).id) : [];
  return seat < l.length ? l : null;
};

function joinRun(o, seat) {
  const T = teamFrom(o, seat);
  if (T && num(o.run, 0, 1e9)) begin('guest', T, num(o.run, 0, 1e9), o.hard === true, o.easy === true, seat);
}

function gone() {
  if (!G) {
    toMenu();
    return;
  }
  alone();
}

/* a guest is gone, or went back to the lobby on their own: the computer plays their hero from now on */
export function leftRun(p) {
  if (G.over) return;
  logged('left', p.i);
  say(`${personName(p)} left. The computer takes over.`);
  p.kind = 'bot';
  p.paused = false;
  p.picking = 0;
  setTeamKey('');
  if (!online()) G.mode = 'bot';
}

/* the whole connection is lost: the host plays on with the computer, for a guest the run is over */
export function alone() {
  if (G.over) return;
  if (G.mode === 'host') {
    for (const p of G.players) if (p.kind === 'net') leftRun(p);
  } else {
    finish(false);
    $('et').textContent = 'Connection lost';
    $('es').textContent = 'The host left the game.';
  }
}

/* event listeners and first texts, called once by main.js */
export function initLobby() {
  addEventListener('pagehide', () => {
    try {
      if (Net.room && Net.role && Net.code)
        sessionStorage.setItem(
          BACK,
          JSON.stringify({
            code: Net.code,
            role: Net.role,
            left: G ? G.run : lastRun,
            ...Net.room.self,
            at: Date.now(),
          }),
        );
      else sessionStorage.removeItem(BACK);
    } catch (e) {}
    Net.room?.leave?.().catch?.(() => {});
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted && Net.room) location.reload();
  }); /* the browser kept the old page, but its connection is closed */
}
