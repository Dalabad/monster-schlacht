import { SHIELD } from '../config/team.js';
import { LEECH } from '../config/upgrades.js';
import { input, keys, yaw } from './controls.js';
import { $, touch } from './dom.js';
import { PI, clamp } from './math.js';
import { autoHop } from './settings.js';
import { G, frameMs, me, now } from './state.js';
import { Fx } from '../effects/Fx.js';
import { blasts } from '../effects/bursts.js';
import { bot } from '../entities/bot.js';
import { ledge, walk, wallAt } from '../entities/movement.js';
import { st, up } from '../entities/player.js';
import { show } from '../entities/playerView.js';
import { sync } from '../net/sync.js';
import { steerCam } from '../render/camera.js';
import { free } from '../render/pool.js';
import { duoStep } from '../systems/duo.js';
import { moveFoes } from '../systems/foeStep.js';
import { hazards } from '../systems/hazards.js';
import { logStep } from '../systems/gameLog.js';
import { gemStep } from '../systems/gems.js';
import { carries, nutStep } from '../systems/giantAcorn.js';
import { heal } from '../systems/health.js';
import { placeStep } from '../systems/placeStep.js';
import { coop } from '../systems/revive.js';
import { director, huntCall } from '../systems/spawner.js';
import { powerStep } from '../systems/teamAttack.js';
import { PICK_TIME, draft, online, paused2 } from '../systems/teamDraft.js';
import { askStep } from '../systems/valley.js';
import { dt0, setDt0 } from '../ui/deck.js';
import { healMarks } from '../ui/healMarks.js';
import { nuts } from '../ui/hud.js';
import { mateCard } from '../ui/mateCard.js';
import { say } from '../ui/message.js';
import { replayStep } from '../ui/replay.js';
import { closeDeck, shop } from '../ui/shop.js';
import { fire } from '../weapons/fire.js';
import { moveShots } from '../weapons/shots.js';
import { map } from '../world/activeMap.js';
import { bellStep } from '../world/bossBell.js';
import { chestMagic } from '../world/openChest.js';

/* Choosing a card must not stop a run: the hero keeps going the same way for a moment (in the air until landing), or until the player steers again. */
const COAST = 0.8;

export let ran = null,
  coast = 0;

export function step(dt) {
  if (G.moving) return;
  sync(dt);
  if (!G) return;
  replayStep();
  const guest = G.mode === 'guest',
    paused = !$('stop').hidden;
  for (const p of G.players) p.inv = Math.max(0, p.inv - dt);
  if (!guest) {
    const L = G.players.filter((p) => p.kind === 'net');
    G.hold = !!(
      G.team ||
      G.ask ||
      (shop && !L.length) ||
      L.some((p) => p.stage !== G.stage || p.paused) ||
      paused
    );
  }
  if (paused2()) setDt0(dt0 + frameMs); // a pause also stops the time at the trader
  if (shop && (me.down || (online() && performance.now() - dt0 > PICK_TIME))) closeDeck();
  draft();
  askStep();
  if (G.moving || G.over) return;
  if (!G.hold) bellStep(dt);
  {
    const left = !online() ? -1 : shop ? 1 - (performance.now() - dt0) / PICK_TIME : G.team ? G.team.l : -1;
    $('left').hidden = left < 0;
    if (left >= 0) $('left').firstChild.style.width = clamp(left, 0, 1) * 100 + '%';
  }
  for (const p of G.players) {
    const s = online() && (p === me ? !!shop : p.picking === 2);
    p.shield = clamp((p.shield ?? SHIELD) + (s ? -dt : dt * 0.25), 0, SHIELD);
    p.safe = s && p.shield > 0;
  }
  mateCard();
  if (G.over) {
    Fx.step(dt, now);
    G.players.forEach((p) => show(p, dt));
    return;
  }
  if (G.hold) {
    if (G.team && ran) coast = COAST;
    G.players.forEach((p) => {
      if (G.team && p === me) {
        show(p, dt * 0.02);
        return;
      }
      p.mv = p.mv && p.kind === 'net';
      show(p, dt * 0.3);
    });
    return;
  }
  let x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + input.x,
    z = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + input.z;
  const l = Math.hypot(x, z);
  if (l > 1) {
    x /= l;
    z /= l;
  }
  if (paused || shop) x = z = 0;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  let wx = x * c + z * s,
    wz = -x * s + z * c;
  if (l > 0.05 || paused || shop || me.down) {
    ran = l > 0.05 && !me.down ? { x: wx, z: wz } : null;
    coast = 0;
  } else if (coast > 0 && ran) {
    coast = me.air > 0.12 ? Math.max(coast - dt, 0.01) : coast - dt;
    wx = ran.x;
    wz = ran.z;
  } else ran = null;
  {
    me.wall =
      !me.down && me.air < 0.12 && me.stuck && wallAt(me, wx, wz) && !ledge(me, wx, wz)
        ? (me.wall || 0) + dt
        : 0;
    if (me.wall > 0.7 && (G.wallTip || 0) < 2) {
      G.wallTip = (G.wallTip || 0) + 1;
      me.wall = -6;
      say('Jump at the wall and keep running to climb it.');
    }
  }
  if (!me.down)
    walk(
      me,
      wx,
      wz,
      dt,
      now - input.jump < 0.12 || (keys[' '] && !paused) || (touch && autoHop && ledge(me, wx, wz)),
    );
  if (touch) steerCam(dt);
  for (const p of G.players) {
    p.fury = Math.max(0, p.fury - dt);
    p.swift = Math.max(0, p.swift - dt);
    if (p.kind === 'bot') bot(p, dt);
    p.sip = Math.min(LEECH, (p.sip ?? LEECH) + LEECH * dt);
    if (!guest && up(p) && st(p, 'regen')) heal(p, 0.1 * st(p, 'regen') * dt, 'regen');
    if (up(p) && !carries(p)) fire(p, dt);
    else {
      p.orb.forEach(free);
      p.orb = [];
      free(p.cloud);
      p.cloud = null;
    }
    show(p, dt);
  }
  if (!guest) {
    G.t += dt;
    director(dt);
    gemStep(dt);
  }
  moveFoes(dt);
  hazards(dt);
  if (G.over) return;
  huntCall();
  moveShots(dt);
  blasts();
  duoStep(dt);
  powerStep(dt);
  nutStep(dt);
  coop(dt);
  healMarks(dt);
  chestMagic(dt);
  nuts();
  placeStep(dt);
  Fx.step(dt, now);
  for (const b of G.bits) {
    b.l -= dt;
    b.v.y -= 20 * dt;
    b.m.position.addScaledVector(b.v, dt);
    b.m.rotation.x += dt * 9;
    if (b.l <= 0) b.end = 1;
  }
  for (const f of G.fx) {
    f.l -= dt;
    const u = 1 - f.l / f.L;
    if (f.bolt) f.m.scale.x = f.m.scale.z = 0.06 * (1 - u);
    else if (f.still) f.m.scale.setScalar(f.r);
    else if (f.pop)
      f.m.scale.set(f.r * 0.5, Math.max(0.01, f.r * 2.4 * Math.sin(Math.min(1, u * 1.15) * PI)), f.r * 0.5);
    else f.m.scale.setScalar(Math.max(0.01, f.r * Math.sqrt(clamp(u, 0, 1))));
    if (f.l <= 0) f.end = 1;
  }
  for (const k of ['shots', 'bits', 'fx'])
    G[k] = G[k].filter((e) => {
      if (e.end) free(e.m);
      return !e.end;
    });
  G.foes = G.foes.filter((f) => !f.dead);
  G.gems = G.gems.filter((g) => !g.end);
  logStep(dt);
  if (
    !guest &&
    G.mode === 'solo' &&
    !G.told &&
    map.peaks.some((p) => Math.hypot(p.t.x - me.x, p.t.z - me.z) < 7)
  ) {
    G.told = 1;
    say('Stand on one of the plates for 3 seconds to open the golden chest.');
  }
  if (guest && now - G.heard > 2.5) say('Waiting for the connection to the host');
}

export function setRan(value) {
  return (ran = value);
}

export function setCoast(value) {
  return (coast = value);
}
