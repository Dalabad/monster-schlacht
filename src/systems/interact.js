import { snd } from '../audio/playback.js';
import { heroOf } from '../config/heroLooks.js';
import { MAGNET } from '../config/places.js';
import { POWER } from '../config/team.js';
import { $ } from '../core/dom.js';
import { R } from '../core/math.js';
import { G, me, now } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { lower, up } from '../entities/player.js';
import { roll, take } from './cards.js';
import { chestCost, payChest, purse } from './economy.js';
import { banSign, carries, lift } from './giantAcorn.js';
import { startMagnet } from './placeStep.js';
import { mates, together } from './team.js';
import { called, pressPower } from './teamAttack.js';
import { showGot } from '../ui/chosenCards.js';
import { deck } from '../ui/deck.js';
import { say } from '../ui/message.js';
import { openShop } from '../ui/shop.js';
import { map } from '../world/activeMap.js';

/* the trader opens with E, or with the button on a phone */
/* ---------- E: one key for everything that can be used ---------- */
export let shopNear = null,
  useAt = null;
let useShown = '';

/* what E would do here. t: words on the button, lack: coins that are missing */
export function useTarget() {
  const P = map.places,
    far = (o) => Math.hypot(o.x - me.x, o.z - me.z),
    coins = purse(me);
  if (!up(me) || G.over) {
    me.act = '';
    return null;
  }
  const pat = mates().find((m) => m.down && far(m) < 2.6);
  if (!pat) me.act = '';
  if (pat) return me.act === 'r' ? null : { k: 'r', t: `Revive ${heroOf(pat.id).name}` };
  const calls = called();
  if (calls && far(calls) < POWER.near + 3)
    return {
      k: 'pow',
      t: `Team attack with ${heroOf(calls.id).name}!`,
    }; /* an answer goes before everything else */
  const ch = P.chest.findIndex((c, i) => !(G.chests & (1 << i)) && far(c) < 3),
    cost = chestCost(me);
  if (ch >= 0)
    return { k: 'chest', i: ch, t: `Open the chest, ${cost} coins`, lack: Math.max(0, cost - coins) };
  const mg = P.magnet.findIndex((c, i) => !((G.mags | G.askMags) & (1 << i)) && far(c) < MAGNET.reach);
  if (mg >= 0)
    return {
      k: 'magnet',
      i: mg,
      t: `Start the suction machine, ${lower(me, MAGNET.cost)} coins`,
      lack: Math.max(0, lower(me, MAGNET.cost) - coins),
    };
  if (shopNear) return { k: 'shop', t: 'Open the trader' };
  const q = G.nut;
  if (q && q.by < 0 && Math.hypot(q.x - me.x, q.z - me.z) < 3.4 && !(G.mode === 'guest' && G.nutAskT > now))
    return { k: 'nut', t: 'Carry the giant acorn', warn: 'No attacks while you carry it' };
  if (G.pow >= 1 && together(POWER.near) && !(me.powT > 0))
    return { k: 'pow', t: G.players.length > 2 ? 'Team attack, two together' : 'Team attack, both together' };
  if (q && carries(me)) return { k: 'drop', t: 'Put the acorn down' };
  /* the partner is far away: call them, or answer their call on the way */
  const L = mates().filter((m) => m.kind === 'net' && up(m));
  return G.pow >= 1 && L.length && !(me.powT > 0)
    ? {
        k: 'pow',
        t: calls
          ? `Join ${heroOf(calls.id).name}’s team attack`
          : `Call ${L.length > 1 ? 'the others' : heroOf(L[0].id).name} for the team attack`,
      }
    : null;
}

export const canPress = () => G && !G.over && up(me) && !deck && !G.team && !G.hold && $('stop').hidden;

export function useIt() {
  if (!canPress()) return;
  const u = (useAt = useTarget());
  if (!u) return;
  if (u.lack) {
    say(`${u.lack} coins are missing. Monsters drop coins.`);
    snd('tick');
    return;
  }
  if (u.k === 'shop') openShop(shopNear);
  else if (u.k === 'chest') unlockChest(u.i);
  else if (u.k === 'magnet') {
    me.spent += lower(me, MAGNET.cost);
    if (G.mode !== 'guest') startMagnet(u.i);
    else G.askMags |= 1 << u.i;
    snd('coin');
  } else if (u.k === 'pow') pressPower();
  else if (u.k === 'nut' || u.k === 'drop') {
    const on = u.k === 'nut';
    if (G.mode === 'guest') {
      G.nutAsk = [(G.nutAsk?.[0] || 0) + 1, +on];
      G.nutAskT = now + 0.6;
    } else lift(me, on);
    snd('tick');
  } else {
    me.act = u.k;
    snd('tick');
  }
}

function unlockChest(i) {
  const c = map.places.chest[i];
  payChest(me);
  G.chests |= 1 << i;
  G.stash.push(roll(me, 1));
  Fx.many(26, () =>
    Fx.puff(c.x, c.t.y + 0.8, c.z, {
      v: [Fx.any(3), 3 + R() * 5, Fx.any(3)],
      s: 0.4,
      e: 0.15,
      l: 0.9,
      c: '#ffd86a',
      k: 1,
      add: 1,
      g: 9,
    }),
  );
  snd('chest');
  for (const bot of G.players)
    if (bot.kind === 'bot' && up(bot) && purse(bot) >= chestCost(bot)) {
      payChest(bot);
      const c = roll(bot, 1)[0];
      if (c) {
        take(bot, c);
        showGot(bot, c);
      }
    }
}

export function drawUse() {
  const u = canPress() && useAt;
  $('use').hidden = !u;
  if (!u) return;
  const t = u.t + (u.lack ? `. ${u.lack} missing` : '');
  const sign = u.warn && banSign(),
    key = t + (sign ? sign.url.length : '');
  if (key === useShown) return;
  useShown = key;
  {
    const s = $('use').lastElementChild;
    s.textContent = t;
    if (u.warn) {
      const w = document.createElement('em');
      w.textContent = u.warn;
      s.append(w);
      if (sign) {
        const i = new Image();
        i.src = sign.url;
        i.alt = '';
        s.prepend(i);
      }
    }
  }
  $('use').classList.toggle('poor', !!u.lack);
  $('use').classList.toggle('warn', !!u.warn);
}

export function setShopNear(value) {
  return (shopNear = value);
}

export function setUseAt(value) {
  return (useAt = value);
}
