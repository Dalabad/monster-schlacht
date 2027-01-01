import { snd } from '../audio/playback.js';
import { ENEMIES } from '../config/enemies.js';
import { RUN_TIME } from '../config/rules.js';
import { CARRY } from '../config/team.js';
import { grab } from '../core/controls.js';
import { $ } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { finish } from '../core/run.js';
import { G, frameMs, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { maxHp } from '../entities/player.js';
import { free } from '../render/pool.js';
import { bossOf } from './cast.js';
import { clearHazards } from './hazards.js';
import { logged } from './gameLog.js';
import { setShopNear, setUseAt } from './interact.js';
import { mates, namesOf } from './team.js';
import { online, paused2 } from './teamDraft.js';
import { drawBars } from '../ui/hud.js';
import { say, setMsgT } from '../ui/message.js';
import { wideMap } from '../ui/minimap.js';
import { setShop } from '../ui/shop.js';
import { map, plant, setFresh } from '../world/activeMap.js';
import { setOpenSeen } from '../world/openChest.js';
import { LOOKS } from '../world/palette.js';

/* ---------- the next valley ---------- */
/* After every boss everybody is asked. All say yes: a new map, with everything the heroes have. The clock runs on, so the monsters start as strong as they were at the end and keep growing. */
export function bossDown() {
  const fell = G.boss?.d.name || '';
  G.boss = null;
  for (const q of G.foes) q.dead = 1;
  G.strikes = [];
  clearHazards();
  G.nut = null;
  G.vote = 0;
  G.ask = { v: G.players.map(() => 0), l: 1 };
  snd('win');
  logged('boss fell', fell);
}

const ASK_TIME = 60000;

let askKey = '';

function vote(v) {
  if (!G?.ask) return;
  G.vote = v;
  if (G.mode !== 'guest') G.ask.v[0] = v;
  snd('tick');
}

export function askStep() {
  const q = G.ask,
    show = !!q && !G.team && !G.queue.length;
  $('next').hidden = !show;
  if (!show) {
    askKey = '';
    return;
  }
  if (document.pointerLockElement) document.exitPointerLock?.();
  if (G.mode !== 'guest') {
    for (const p of G.players) if (p.kind === 'bot') q.v[p.i] = 1;
    if (online() && !paused2()) q.l -= frameMs / ASK_TIME;
    if (q.v.includes(2) || q.l <= 0) {
      G.ask = null;
      $('next').hidden = true;
      finish(true);
      return;
    }
    if (q.v.every((v) => v === 1)) {
      G.ask = null;
      $('next').hidden = true;
      moveOn(G.stage + 1, G.t + RUN_TIME);
      return;
    }
  }
  const key = [G.vote, q.v, G.stage].join();
  if (key !== askKey) {
    askKey = key;
    const L = mates().filter((p) => p.kind === 'net' && !p.ai),
      yes = L.filter((p) => q.v[p.i] === 1),
      wait = L.filter((p) => q.v[p.i] !== 1);
    $('nh').textContent = `${bossOf(G.run, G.stage).name} has fallen`;
    $('nb').textContent = bossOf(G.run, G.stage + 1).name;
    $('nyes').className = 'go' + (G.vote === 1 ? ' set' : '');
    $('nst').textContent =
      G.vote === 1 && wait.length
        ? `Waiting for ${namesOf(wait)}.`
        : yes.length
          ? `${namesOf(yes)} ${yes.length > 1 ? 'want' : 'wants'} to go on!`
          : L.length
            ? `You go on only if ${L.length > 1 ? 'everybody wants' : 'both of you want'} to.`
            : '';
  }
  $('nl').hidden = !online();
  $('nl').firstChild.style.width = clamp(q.l, 0, 1) * 100 + '%';
}

/* where hero i stands at the start */
export const spotOf = (i) => [i % 2 ? 2.2 : -1.2, i > 1 ? 5.4 : 3];

export function moveOn(stage, bossAt) {
  if (G.moving) return;
  const H = G;
  G.moving = 1;
  G.ask = null;
  $('next').hidden = true;
  $('load').textContent = 'On the way to the next valley…';
  $('load').hidden = false;
  setTimeout(() => {
    $('load').hidden = true;
    if (G !== H) return;
    for (const l of [G.shots, G.bits, G.fx]) {
      l.forEach((e) => free(e.m));
      l.length = 0;
    }
    Fx.clear();
    G.spits = [];
    G.pools = [];
    plant((G.run % 1e9) + 7919 * stage, stage % LOOKS.length, G.run);
    setFresh(false);
    Object.assign(G, {
      stage,
      bossAt,
      stageAt: G.t,
      vote: 0,
      foes: [],
      gems: [],
      strikes: [],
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
      boss: null,
      rage: 0,
      slam: 5,
      nut: null,
      nutNext: G.t + CARRY.first,
      hunt: G.t + 60,
      spawn: 1,
      nestHp: [],
      lastF: '',
      moving: 0,
    });
    setOpenSeen(0);
    setShopNear(setUseAt(setShop(null)));
    G.players.forEach((p, i) => {
      [p.x, p.z] = spotOf(i);
      p.ox = p.x;
      p.oz = p.z;
      p.y = map.ground(p.x, p.z) || 0;
      p.vy = p.px = p.pz = p.gx = p.gz = 0;
      p.lx = p.cy = p.cd2 = p.ga = undefined;
      p.down = p.wasDown = p.fell = false;
      p.rev = 0;
      p.hp = maxHp(p);
      p.inv = 3;
      p.chests = Math.min(p.chests, 3);
    });
    wideMap(false);
    $('boss').hidden = true;
    G.heard = now;
    drawBars(true);
    logged('valley', stage + 1);
    {
      const l = ENEMIES.filter((e) => e.stage === stage && G.cast.has(e.id)).map((e) => e.name);
      say(
        `Valley ${stage + 1}. ${l.length ? 'New here: ' + l.join(', ') + '.' : 'The monsters keep growing.'}`,
      );
      setMsgT(6);
    }
    snd('horn');
    grab();
  }, 80);
}

/* event listeners and first texts, called once by main.js */
export function initValley() {
  $('nyes').onclick = () => vote(1);
  $('nno').onclick = () => vote(2);
}
