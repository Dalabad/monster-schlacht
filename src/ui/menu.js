import { snd, wakeSound } from '../audio/playback.js';
import { HEROES, heroOf } from '../config/heroLooks.js';
import { HERO_PERK, HERO_STATS, HERO_TEXT } from '../config/heroes.js';
import { SLOTS, SLOT_COST } from '../config/progress.js';
import { MAX_WEAPONS } from '../config/upgrades.js';
import { WEAPONS } from '../config/weapons.js';
import { MAX_TEAM } from '../core/constants.js';
import { grab } from '../core/controls.js';
import { $, calm } from '../core/dom.js';
import { begin } from '../core/run.js';
import {
  acorns,
  easy,
  hard,
  hero,
  keep,
  setAcorns,
  setEasy,
  setHard,
  setHero,
  setSlots,
  setSlotsOff,
  slots,
  slotsOff,
} from '../core/settings.js';
import { G, me } from '../core/state.js';
import { makeHero } from '../entities/heroModel.js';
import { openSlots, slotOn } from '../entities/player.js';
import { Board } from '../net/Board.js';
import { Net } from '../net/Net.js';
import { icon, photo } from '../render/icons.js';
import { world } from '../render/scene.js';
import { cleanTot, setTot, tot } from '../systems/tally.js';
import { drawTop } from './leaderboard.js';
import { lobby } from './lobby.js';
import { hostLvl, lobbySend, mateReady, setReady } from './ready.js';
import { totTiles } from './statistics.js';

/* ---------- menu ---------- */
export const stage = { visible: true, r: null, mates: [] };

export function menuHero() {
  if (stage.r) world.remove(stage.r.root);
  stage.r = makeHero(hero, 1);
  stage.r.calm = calm;
  if (!calm) {
    stage.r.rest = 0.7;
    stage.r.hello = 1;
  }
  world.add(stage.r.root);
}

/* The other players in the lobby: i their place, 0 is the host. The host hears every guest; a guest hears the host, who sends a list of all guests along. */
export function crew() {
  if (!Net.room) return [];
  const id = (o) => {
    const h = o.hero || o.me?.[7];
    return HERO_STATS[h] ? h : null;
  };
  if (Net.role === 'host')
    return Net.guests()
      .map(({ peer, p }, k) => ({
        i: k + 1,
        peer,
        hero: id(p),
        nick: Board.nick(p.nick),
        lobby: !!p.lobby,
        ready: mateReady(p),
        o: p,
      }))
      .filter((q) => q.hero);
  const o = Net.other();
  if (!o) return [];
  const l = [
    { i: 0, peer: Net.peer, hero: id(o), nick: Board.nick(o.nick), lobby: !!o.lobby, ready: mateReady(o), o },
  ];
  if (Array.isArray(o.ls))
    o.ls.slice(0, MAX_TEAM - 1).forEach((q, k) => {
      if (Array.isArray(q) && q[0] !== Net.mine())
        l.push({
          i: k + 1,
          peer: q[0],
          hero: HERO_STATS[q[1]] ? q[1] : null,
          nick: Board.nick(q[2]),
          lobby: !!q[3],
          ready: !!q[4],
        });
    });
  return l.filter((q) => q.hero);
}

export const mySeat = () => {
  if (Net.role !== 'guest') return 0;
  const l = Net.other()?.ls,
    k = Array.isArray(l) ? l.findIndex((q) => q?.[0] === Net.mine()) : -1;
  return k < 0 ? MAX_TEAM - 1 : k + 1;
};

/* online, each hero can be taken once. If two pick the same one, whoever joined later gets the next free hero. */
/* lobby: all chosen heroes stand next to each other */
export function menuMate() {
  const L = G ? [] : crew();
  if (L.map((q) => q.hero).join() === stage.mates.map((q) => q.id).join()) {
    L.forEach((q, k) => {
      stage.mates[k].q = q;
    });
    return;
  }
  const old = stage.mates;
  stage.mates = L.map((q) => {
    const k = old.findIndex((m) => m.id === q.hero);
    if (k >= 0) return Object.assign(old.splice(k, 1)[0], { q });
    const r = makeHero(q.hero, 1);
    r.calm = calm;
    if (!calm) {
      r.rest = 0.4;
      r.hello = 1;
    }
    world.add(r.root);
    return { id: q.hero, r, q };
  });
  for (const m of old) world.remove(m.r.root);
}

let taken = '';
export let swapped = '';

export function uniqueHero(role) {
  const L = crew(),
    seat = mySeat();
  if (role === 'guest' && L.some((q) => q.i < seat && q.hero === hero)) {
    swapped = ` ${heroOf(hero).name} was taken, so you are now `;
    setHero(HEROES.find((h) => !L.some((q) => q.hero === h.id)).id);
    swapped += heroOf(hero).name + '.';
    taken = '';
    menuHero();
  }
  const t = L.map((q) => q.hero).join();
  if (t !== taken) {
    taken = t;
    drawMenu();
  }
}

export function drawMenu() {
  drawTop();
  setTot(cleanTot(tot));
  $('mtot').hidden = !tot.n;
  $('mtot').innerHTML = totTiles();
  if (!Net.room) {
    taken = '';
    swapped = '';
  }
  const gone = taken.split(',');
  $('heroes').innerHTML = HEROES.map(
    (h) =>
      `<button data-h="${h.id}" style="--h:${h.shirt};--hd:${h.shirt2}" aria-pressed="${h.id === hero}" aria-label="${h.name}, ${h.role}${gone.includes(h.id) ? ', taken' : ''}"${gone.includes(h.id) ? ' disabled' : ''}>${photo('hero-' + h.id)}<b>${gone.includes(h.id) ? 'Taken' : h.name}</b></button>`,
  ).join('');
  const h = heroOf(hero),
    q = HERO_STATS[hero],
    w = WEAPONS[q.w],
    [pk, pt] = HERO_PERK[hero],
    bar = (n, v, lo, hi, t) =>
      `<span class="hb"><em>${n}</em><i><u style="width:${Math.round(18 + ((v - lo) / (hi - lo)) * 82)}%"></u></i><b>${t}</b></span>`;
  $('about').innerHTML =
    `<div class="hw"><h2>${h.name} <small>${h.role}</small></h2><p>${HERO_TEXT[hero]}.</p><div class="hbs">${bar('Health', q.hp, 85, 150, q.hp)}${bar('Speed', q.sp, 0.9, 1.14, Math.round(q.sp * 100) + '%')}${bar('Jump', q.jump ** 2, 121, 182, (q.jump ** 2 / 52).toFixed(1) + ' m')}</div></div><div class="hc rw"><span class="em"><img src="${icon[q.w]}" alt=""></span><p><small>Starting weapon</small><b>${w.name}</b><span>${w.text}</span></p></div><div class="hc r3"><span class="em">${icon[pk] ? `<img src="${icon[pk]}" alt="">` : '<i class="cn"></i>'}</span><p><small>Special strength</small><b>${pt}</b></p></div>`;
  drawSlots();
  drawLevel();
}

/* The difficulty. In a lobby everybody sees the choice of the host, but only the host can change it. */
export function drawLevel() {
  const guest = Net.role === 'guest',
    now = guest ? ['', 'normal', 'hard', 'easy'][hostLvl] : hard ? 'hard' : easy ? 'easy' : 'normal';
  for (const b of $('level').querySelectorAll('button')) {
    b.setAttribute('aria-pressed', b.dataset.l === now);
    b.disabled = guest;
  }
  $('lt').textContent =
    {
      hard: 'Stronger, faster monsters and packs that hunt you.',
      easy: 'Half as many monsters, weaker hits. Fewer golden acorns.',
      normal: 'A fair fight for a first run.',
    }[now] + (guest ? ' The host chooses.' : '');
}

const slotRow = () =>
  `<span>${Array.from({ length: MAX_WEAPONS }, (_, i) => (i >= SLOTS && i < slots ? `<button class="sw" data-s="${i}" aria-pressed="${slotOn(i)}" aria-label="Weapon slot ${i + 1}">${slotOn(i) ? 'On' : 'Off'}</button>` : `<i class="${i < slots ? '' : 'lock'}"></i>`)).join('')}</span>`;

export function drawSlots() {
  const cost = SLOT_COST[slots - SLOTS];
  $('slots').innerHTML =
    `<b>Weapon slots</b>${slotRow()}${cost ? `<button id="unlock"${acorns < cost ? ' disabled' : ''}>Unlock slot ${slots + 1}: ${acorns} of ${cost} <span class="gd">golden </span>acorns</button>` : slotsOff ? '' : '<small>All unlocked</small>'}`;
  $('pslots').hidden = slots <= SLOTS;
  $('pslots').innerHTML = `<b>Weapon slots</b>${slotRow()}<small>Off: no new weapon for this slot</small>`;
}

function flipSlot(e) {
  const q = e.target.closest('[data-s]');
  if (!q) return;
  const id = e.currentTarget.id,
    i = +q.dataset.s;
  setSlotsOff(slotsOff ^ (1 << i));
  if (G && me) me.slots = openSlots();
  keep();
  drawSlots();
  $(id).querySelector(`[data-s="${i}"]`)?.focus();
}

const mateFor = () => ['bear', 'fox', 'otter'].find((i) => i !== hero);

/* event listeners and first texts, called once by main.js */
export function initMenu() {
  $('pslots').onclick = flipSlot;
  $('slots').addEventListener('click', flipSlot);
  $('slots').onclick = (e) => {
    const cost = SLOT_COST[slots - SLOTS];
    if (!e.target.closest('#unlock') || !cost || acorns < cost) return;
    setAcorns(acorns - cost);
    setSlots(slots + 1);
    keep();
    wakeSound();
    snd('rare');
    drawSlots();
  };
  $('level').onclick = (e) => {
    const l = e.target.closest('[data-l]')?.dataset.l;
    if (!l) return;
    if (hard !== (l === 'hard') || easy !== (l === 'easy')) setReady(false);
    setHard(l === 'hard');
    setEasy(l === 'easy');
    keep();
    drawMenu();
    document.querySelector(`[data-l="${l}"]`).focus();
    if (Net.room) lobbySend();
  };
  $('heroes').onclick = (e) => {
    const b = e.target.closest('[data-h]');
    if (!b || crew().some((q) => q.hero === b.dataset.h)) return;
    swapped = '';
    setHero(b.dataset.h);
    setReady(false);
    keep();
    drawMenu();
    menuHero();
    document.querySelector(`[data-h="${hero}"]`).focus();
    if (Net.room) lobbySend();
  };
  $('modes').onclick = (e) => {
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (!m) return;
    wakeSound();
    if (m === 'online') lobby();
    else {
      begin(m, mateFor());
      grab();
    }
  };
}
