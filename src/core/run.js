import { snd, wakeSound } from '../audio/playback.js';
import { acornsFor } from '../config/progress.js';
import { RUN_TIME } from '../config/rules.js';
import { MAX_TEAM } from './constants.js';
import { setPitch, setYaw } from './controls.js';
import { $, label, touch } from './dom.js';
import {
  acorns,
  best,
  bestEasy,
  bestHard,
  easy,
  hard,
  hero,
  keep,
  nick,
  setAcorns,
  setBest,
  setBestEasy,
  setBestHard,
} from './settings.js';
import { G, me, now, setG, setMe } from './state.js';
import { setCoast, setRan } from './step.js';
import { Fx } from '../effects/Fx.js';
import { clearBonds } from '../effects/bond.js';
import { dropPlayer, player } from '../entities/player.js';
import { Board } from '../net/Board.js';
import { Net } from '../net/Net.js';
import { meetServer } from '../net/account.js';
import { foeFar, foeMesh } from '../render/foeMesh.js';
import { dropMesh, gemEdge, gemGlow, gemMesh, glowMesh } from '../render/gemMesh.js';
import { free } from '../render/pool.js';
import { fit, fxc, vh, vw } from '../render/viewport.js';
import { castOf } from '../systems/cast.js';
import { sendLog } from '../systems/gameLog.js';
import { setShopNear, setUseAt } from '../systems/interact.js';
import { setHuntSeen } from '../systems/spawner.js';
import { addTotals } from '../systems/tally.js';
import { mates } from '../systems/team.js';
import { spotOf } from '../systems/valley.js';
import { showAddress } from '../ui/address.js';
import { setPainDirs } from '../ui/damageFeedback.js';
import { setDeck, setTeamSeen } from '../ui/deck.js';
import { endScreen } from '../ui/endScreen.js';
import { gear } from '../ui/belt.js';
import { hideGuide } from '../ui/guide.js';
import { drawBars, setHitT } from '../ui/hud.js';
import { roomPanel } from '../ui/lobby.js';
import { setMateWas } from '../ui/mateCard.js';
import { drawMenu, menuMate, stage } from '../ui/menu.js';
import { say } from '../ui/message.js';
import { wideMap } from '../ui/minimap.js';
import { nutToast } from '../ui/nutToast.js';
import { clearUnlocks } from '../ui/unlockNote.js';
import { lob, lobbySend, run, setLastRun, setRun } from '../ui/ready.js';
import { replayText } from '../ui/replay.js';
import { setShop } from '../ui/shop.js';
import { setStashKey } from '../ui/stash.js';
import { fresh, map, mapSeed, newSeed, plant, setFresh } from '../world/activeMap.js';
import { setOpenSeen } from '../world/openChest.js';
import { look } from '../world/palette.js';
import { arrow } from '../world/placeView.js';
import { marks } from '../world/places.js';

/* ---------- run ---------- */
/* team: the other heroes, each an id or { id, peer }. For a guest it is the whole team, with this player at place seat. */
export function begin(mode, team, run, tough = hard, soft = easy, seat = 0) {
  if (G) endRun();
  wakeSound();
  const T = (Array.isArray(team) ? team : team ? [team] : [])
    .map((q) => (typeof q === 'string' ? { id: q } : q))
    .slice(0, mode === 'guest' ? MAX_TEAM : MAX_TEAM - 1);
  const seed = run || (fresh ? mapSeed : newSeed());
  if (seed !== mapSeed || look) plant(seed);
  setFresh(false);
  setG({
    mode,
    hard: tough,
    easy: soft && !tough,
    run: seed,
    cast: castOf(seed),
    t: 0,
    lvl: 1,
    xp: 0,
    kills: 0,
    got: 0,
    players: [],
    foes: [],
    gems: [],
    shots: [],
    bits: [],
    fx: [],
    nums: [],
    waves: [],
    waveN: 0,
    waveSeen: 0,
    booms: [],
    boomN: 0,
    boomSeen: 0,
    spawn: 1,
    nests: [],
    cleared: 0,
    clearSeen: 0,
    chests: 0,
    shrines: 0,
    shrineSeen: 0,
    charge: [0, 0, 0, 0, 0, 0],
    mags: 0,
    magSeen: 0,
    askMags: 0,
    pulls: [0, 0, 0, 0, 0],
    woken: [],
    open: 0,
    bonus: 0,
    seen: 1,
    slams: 0,
    slamsSeen: 0,
    tether: 0,
    shake: 0,
    hold: false,
    heard: now,
    boss: null,
    strikes: [],
    queue: [],
    stash: [],
    team: null,
    pow: 0,
    powN: 0,
    powSeen: 0,
    nut: null,
    nutN: 0,
    nutSeen: 0,
    stage: 0,
    stageAt: 0,
    bossAt: RUN_TIME,
    ask: null,
    vote: 0,
    over: false,
  });
  setTeamSeen(0);
  setStashKey('');
  if (mode === 'guest')
    G.players = T.map((q, i) => player(i === seat ? hero : q.id, i, i === seat ? 'me' : 'net', ...spotOf(i)));
  else {
    G.players = [player(hero, 0, 'me', ...spotOf(0))];
    if (mode !== 'solo')
      T.forEach((q, i) =>
        G.players.push(
          Object.assign(player(q.id, i + 1, mode === 'host' ? 'net' : 'bot', ...spotOf(i + 1)), {
            peer: q.peer,
          }),
        ),
      );
  }
  setMe(G.players[seat]);
  setRan(null);
  setCoast(0);
  setOpenSeen(0);
  setHitT(0);
  setPainDirs([]);
  setShopNear(setUseAt(null));
  wideMap(false);
  map.peaks.forEach((p, i) => {
    p.hold = p.lift = p.on = 0;
    map.spots.beams[i].visible = true;
  });
  for (const [, o] of marks) {
    o.near = 0;
    o.stock = null;
  }
  setYaw(0.4);
  setPitch(0.36);
  stage.visible = false;
  $('menu').hidden = true;
  for (const i of ['opts', 'items', 'myst', 'lead']) $(i).hidden = true;
  hideGuide();
  showAddress();
  $('hud').hidden = false;
  $('jump').hidden = $('look').hidden = $('stick').hidden = !touch;
  $('boss').hidden = true;
  gear();
  drawBars(true);
  fit();
  $('c').focus({ preventScroll: true });
  say(
    mode === 'solo'
      ? 'Weapons fire on their own. The arrow points to the nearest monster nest.'
      : 'Weapons fire on their own. The arrow points to the nearest monster nest.',
  );
}

function endRun() {
  if (!G) return;
  if (!G.over) {
    sendLog('left');
    reap(false);
  }
  G.players.forEach(dropPlayer);
  for (const l of [G.shots, G.bits, G.fx]) l.forEach((e) => free(e.m));
  clearBonds();
  Fx.clear();
  [...foeMesh, ...foeFar].forEach((m) => m && (m.count = 0));
  for (const m of [gemMesh, gemEdge, gemGlow, ...dropMesh, ...glowMesh]) m.count = 0;
  map.spots.beams.forEach((b) => (b.visible = true));
  setG(setMe(null));
  setDeck(setShop(null));
  arrow.visible = false;
  setMateWas('');
  setHuntSeen(0);
  clearUnlocks();
  for (const i of ['mate', 'cards', 'stop', 'end', 'hud']) $(i).hidden = true;
  fxc.clearRect(0, 0, vw, vh);
}

/* after a run: online players go back to their lobby and stay together, everybody else to the menu */
export function leaveRun() {
  const got = G && !G.over ? acornsFor(G.t, false, G.hard, G.easy) : 0,
    left = G?.run || 0;
  if (!Net.room || !Net.role) {
    toMenu();
    nutToast(got);
    return;
  }
  endRun();
  setLastRun(left);
  for (const i of ['modes']) $(i).hidden = true;
  $('menu').hidden = false;
  stage.visible = true;
  if (Net.role === 'host') {
    setRun(newSeed());
    setTimeout(() => {
      if (!G && Net.room && run !== mapSeed) plant(run);
    }, 60);
  } else setRun(0);
  roomPanel(Net.role);
  drawMenu();
  lobbySend();
  showAddress();
  nutToast(got);
}

export function toMenu() {
  clearInterval(lob);
  endRun();
  meetServer().then(
    () => {
      if (!G) drawMenu();
    },
    () => {},
  );
  Net.close();
  menuMate();
  drawMenu();
  if (!fresh) {
    $('load').hidden = false;
    setTimeout(() => {
      if (!fresh && !G) plant(newSeed());
      $('load').hidden = true;
    }, 60);
  }
  $('online').hidden = true;
  $('modes').hidden = false;
  $('menu').hidden = false;
  stage.visible = true;
  showAddress();
}

/* golden acorns stay with this player and unlock weapon slots for good */
function reap(won) {
  won = won || G.stage > 0;
  addTotals(won);
  const n =
    acornsFor(G.t, won, G.hard, G.easy) +
    10 * Math.max(0, G.stage + (G.won ? 1 : 0) - 1); /* every boss after the first */
  setAcorns(acorns + n);
  keep();
  const L = mates(),
    m = L.find((p) => p.kind === 'net') || L[0];
  if (me.pts)
    Board.add({
      at: Date.now(),
      h: me.id,
      p: me.pts,
      k: me.kills,
      t: G.t,
      hard: G.hard,
      easy: G.easy,
      won,
      m: m?.id || '',
      mn: m?.kind === 'net' ? m.nick || '' : '',
      bot: m?.kind === 'bot',
      n: G.players.length,
    });
  return n;
}

export function finish(won) {
  if (G.over) return;
  G.over = true;
  G.won = won;
  sendLog(won ? 'won' : 'lost');
  G.acorns = reap(won);
  setDeck(setShop(null));
  arrow.visible = false;
  $('mate').hidden = $('cards').hidden = $('stop').hidden = true;
  document.exitPointerLock?.();
  const rec = G.t > (G.hard ? bestHard : G.easy ? bestEasy : best);
  if (rec) {
    if (G.hard) setBestHard(Math.round(G.t));
    else if (G.easy) setBestEasy(Math.round(G.t));
    else setBest(Math.round(G.t));
    keep();
  }
  snd(won ? 'win' : 'lose');
  endScreen(won, rec);
  $('hud').hidden = true;
  $('end').hidden = false;
  label('again', Net.room ? 'Lobby' : 'Heroes');
  $('askn').hidden = !!nick || !me.pts;
  /* the button is not focused and sleeps for a moment: a jump or a tap meant for the game must not close this screen */ document.activeElement?.blur?.();
  $('again').disabled = true;
  setTimeout(() => ($('again').disabled = false), 1200);
  G.overAt = performance.now();
  showAddress();
  replayText();
}
