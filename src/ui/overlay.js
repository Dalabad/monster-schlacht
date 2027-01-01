import { ENEMIES } from '../config/enemies.js';
import { MAGNET, SHRINE_TIME } from '../config/places.js';
import { COL } from '../core/constants.js';
import { calm, touch } from '../core/dom.js';
import { PI, clamp } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { CORE } from '../entities/foes.js';
import { lower } from '../entities/player.js';
import { pv } from '../render/drawFoes.js';
import { cam } from '../render/scene.js';
import { fxc, vh, vw } from '../render/viewport.js';
import { chestCost, purse } from '../systems/economy.js';
import { drawGain } from '../systems/gems.js';
import { nutSigns } from '../systems/giantAcorn.js';
import { canPress, shopNear, useAt } from '../systems/interact.js';
import { mates } from '../systems/team.js';
import { drawGot } from './chosenCards.js';
import { drawCoins } from './coins.js';
import { painArcs } from './damageFeedback.js';
import { foeBars } from './foeBars.js';
import { hitNumber } from './hitNumbers.js';
import { keyCaps } from './keyHints.js';
import { mateDoes } from './mateCard.js';
import { mateArrow } from './mateNeeds.js';
import { say } from './message.js';
import { map } from '../world/activeMap.js';
import { bellSign } from '../world/bossBell.js';
import { thingSigns } from '../world/bossThings.js';
import { arrow, nextNest } from '../world/placeView.js';
import { marks } from '../world/places.js';

/* a speech bubble over the partner's head with a sign for pause or cards */
function bubble(m) {
  const d = mateDoes(m);
  if (!d) return;
  pv.set(m.x, m.y + 2.35, m.z).project(cam);
  if (pv.z >= 1) return;
  const x = clamp(((pv.x + 1) / 2) * vw, 34, vw - 34),
    y = clamp(((1 - pv.y) / 2) * vh + (calm ? 0 : Math.sin(now * 4) * 3), 40, vh - 40);
  fxc.save();
  fxc.translate(x, y);
  fxc.fillStyle = COL[m.i];
  fxc.strokeStyle = '#0b2530';
  fxc.lineWidth = 4;
  fxc.beginPath();
  fxc.moveTo(-7, 19);
  fxc.lineTo(0, 32);
  fxc.lineTo(7, 19);
  fxc.arc(0, 0, 22, 1.2, 1.94 + 2 * PI - 2 * PI, false);
  fxc.closePath();
  fxc.stroke();
  fxc.fill();
  fxc.beginPath();
  fxc.arc(0, 0, 22, 0, 7);
  fxc.fill();
  fxc.fillStyle = '#0b2530';
  if (d === 'pause') {
    fxc.fillRect(-9, -10, 6, 20);
    fxc.fillRect(3, -10, 6, 20);
  } else
    for (const a of [-0.42, 0, 0.42]) {
      fxc.save();
      fxc.translate(0, 9);
      fxc.rotate(a);
      fxc.fillStyle = a ? '#0b2530' : '#fff';
      fxc.lineWidth = 2;
      fxc.fillRect(-5, -20, 10, 16);
      fxc.strokeRect(-5, -20, 10, 16);
      fxc.restore();
    }
  fxc.restore();
}

export function overlay(dt) {
  fxc.clearRect(0, 0, vw, vh);
  if (G.over) return;
  fxc.textAlign = 'center';
  mates().forEach(bubble);
  fxc.font = `900 ${vh < 480 ? Math.round(21 * 0.7) : 21}px "Londrina Solid",Impact,sans-serif`;
  fxc.lineWidth = 4;
  fxc.strokeStyle = '#0b2530';
  const at = (x, y, z) => {
    pv.set(x, y, z).project(cam);
    return pv.z < 1 && [((pv.x + 1) / 2) * vw, ((1 - pv.y) / 2) * vh];
  };
  foeBars(at);
  painArcs(dt);
  drawCoins(dt, at);
  for (const n of G.nums.some((n) => n.hit === 2)
    ? [...G.nums].sort((a, b) => (a.hit === 2) - (b.hit === 2))
    : G.nums) {
    /* critical hits on top */ n.l -= dt;
    if (n.l <= 0) continue;
    if (!n.hit) n.y += dt * (n.slow ? 0.4 : 2);
    const q = at(n.x, n.y, n.z);
    if (!q) continue;
    if (n.hit) {
      hitNumber(n, q);
      continue;
    }
    fxc.globalAlpha = clamp(n.l * 3, 0, 1);
    fxc.strokeText(n.t, ...q);
    fxc.fillStyle = n.c;
    fxc.fillText(n.t, ...q);
  }
  fxc.globalAlpha = 1;
  for (const [i, h] of G.mode === 'guest'
    ? G.nestHp || []
    : G.foes.filter((f) => f.d.core).map((f) => [f.nest, f.hp / f.max])) {
    const o = map.places.nest[i];
    if (!o || Math.hypot(o.x - me.x, o.z - me.z) > 32) continue;
    if (!G.nestTold) {
      G.nestTold = 1;
      say('Destroy the nest. Until then it breeds more monsters.');
    }
    const q = at(o.x, o.t.y + 3.1, o.z);
    if (!q) continue;
    fxc.fillStyle = '#0b2530';
    fxc.fillRect(q[0] - 48, q[1] - 7, 96, 14);
    fxc.fillStyle = '#ff5a3c';
    fxc.fillRect(q[0] - 45, q[1] - 4, 90 * clamp(h, 0, 1), 8);
    fxc.font = `900 ${vh < 480 ? Math.round(18 * 0.7) : 18}px "Londrina Solid",Impact,sans-serif`;
    fxc.strokeText(ENEMIES[CORE + o.breed].name, q[0], q[1] - 12);
    fxc.fillStyle = '#fff';
    fxc.fillText(ENEMIES[CORE + o.breed].name, q[0], q[1] - 12);
  }
  fxc.font = `900 ${vh < 480 ? Math.round(22 * 0.7) : 22}px "Londrina Solid",Impact,sans-serif`;
  if (arrow.visible) {
    const n = nextNest(),
      q = at(arrow.position.x, arrow.position.y + 0.7, arrow.position.z);
    if (n && q) {
      const t = `${ENEMIES[CORE + n.breed].name}, ${Math.round(Math.hypot(n.x - me.x, n.z - me.z))} m`;
      fxc.strokeText(t, ...q);
      fxc.fillStyle = '#ffb59c';
      fxc.fillText(t, ...q);
    }
  }
  drawGain(dt, at);
  bellSign(at);
  thingSigns(at);
  nutSigns();
  fxc.font = `900 ${vh < 480 ? Math.round(22 * 0.7) : 22}px "Londrina Solid",Impact,sans-serif`;
  if (!touch) keyCaps(at);
  for (const [k, o, i] of marks) {
    if (
      k === 'nest' ||
      Math.hypot(o.x - me.x, o.z - me.z) > 20 ||
      (!touch && useAt && canPress() && useAt.k === k && (k === 'shop' ? o === shopNear : useAt.i === i))
    )
      continue;
    const used =
      (k === 'shrine' ? G.shrines : k === 'chest' ? G.chests : k === 'magnet' ? G.mags : 0) & (1 << i);
    if (used && k === 'chest' && (o.box.k < 2.6 || Math.hypot(o.x - me.x, o.z - me.z) > 9)) continue;
    const q = at(o.x, o.t.y + (k === 'chest' ? 2 : k === 'shop' ? 4.2 : 3.9), o.z);
    if (!q) continue;
    const t =
      k === 'chest'
        ? used
          ? 'Chest, already opened'
          : `Chest, ${chestCost(me)} coins`
        : k === 'shop'
          ? touch
            ? 'Trader'
            : o === shopNear
              ? ''
              : 'Trader'
          : k === 'magnet'
            ? G.pulls[i] > 0
              ? `Suction machine: ${Math.ceil(G.pulls[i])} s left`
              : used
                ? 'Suction machine, already used'
                : `Suction machine, ${lower(me, MAGNET.cost)} coins`
            : used
              ? 'Shrine, already used'
              : G.charge[i] > 0.05
                ? `Shrine ${Math.floor((G.charge[i] / SHRINE_TIME) * 100)}%`
                : `Shrine, stand in the circle for ${SHRINE_TIME} s`;
    fxc.strokeText(t, ...q);
    fxc.fillStyle =
      used && !(k === 'magnet' && G.pulls[i] > 0)
        ? '#a9b4c0'
        : (k === 'chest' && purse(me) < chestCost(me)) ||
            (k === 'magnet' && !used && purse(me) < lower(me, MAGNET.cost))
          ? '#ffb0a0'
          : '#fff6d8';
    fxc.fillText(t, ...q);
  }
  G.nums = G.nums.filter((n) => n.l > 0);
  for (const p of G.players)
    if (p.down) {
      const q = at(p.x, p.y + 1.6, p.z);
      if (!q) continue;
      fxc.lineWidth = 9;
      fxc.strokeStyle = '#0b2530';
      fxc.beginPath();
      fxc.arc(...q, 24, 0, 7);
      fxc.stroke();
      fxc.strokeStyle = '#7dffe0';
      fxc.beginPath();
      fxc.arc(...q, 24, -PI / 2, -PI / 2 + (p.rev / 3) * 2 * PI);
      fxc.stroke();
      const t =
        p.rev > 0.05
          ? `Reviving ${Math.floor((p.rev / 3) * 100)}%${p.helpers > 1 ? `, ${p.helpers} helping` : ''}`
          : p === me
            ? 'Wait for a partner'
            : 'Needs help';
      fxc.lineWidth = 5;
      fxc.strokeStyle = '#0b2530';
      fxc.strokeText(t, q[0], q[1] - 34);
      fxc.fillStyle = p.rev > 0.05 ? '#7dffe0' : '#ff9ab0';
      fxc.fillText(t, q[0], q[1] - 34);
    }
  mates().forEach(mateArrow);
  drawGot(at, dt);
}
