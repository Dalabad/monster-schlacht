import { snd } from '../audio/playback.js';
import { DROPS } from '../config/drops.js';
import { heroOf } from '../config/heroLooks.js';
import { acornsFor } from '../config/progress.js';
import { STATS, statValue } from '../config/upgrades.js';
import { WEAPONS } from '../config/weapons.js';
import { COL } from '../core/constants.js';
import { $, calm } from '../core/dom.js';
import { clockText } from '../core/format.js';
import { clamp } from '../core/math.js';
import { G, frameMs, me, now } from '../core/state.js';
import { maxHp } from '../entities/player.js';
import { icon } from '../render/icons.js';
import { vh, vw } from '../render/viewport.js';
import { duoList } from '../systems/duo.js';
import { purse } from '../systems/economy.js';
import { drawUse } from '../systems/interact.js';
import { need } from '../systems/leveling.js';
import { shrineBar } from '../systems/shrine.js';
import { mates } from '../systems/team.js';
import { upChips } from './deckView.js';
import { DOES, mateDoes } from './mateCard.js';
import { drawNeeds } from './mateNeeds.js';
import { msgT, setMsgT } from './message.js';
import { drawMap, largePic, mapN, mapPic, setMapN } from './minimap.js';
import { drawStash } from './stash.js';

export let hitT = 0;

let hudT = 0;

export function drawBars(full) {
  if (full)
    $('bars').innerHTML = G.players
      .map(
        (p, i) =>
          `<div class="bar" style="color:${COL[i]}"><span>${heroOf(p.id).name}${p === me ? ', you' : ''}<em hidden></em></span><div><i style="background:${COL[i]}"></i><u></u></div><small></small></div>`,
      )
      .join('');
  G.players.forEach((p, i) => {
    const b = $('bars').children[i];
    if (!b) return;
    const hu = clamp(p.hp / maxHp(p), 0, 1);
    b.querySelector('i').style.width = hu * 100 + '%';
    b.querySelector('u').textContent = p.down ? 'Down' : `${Math.ceil(p.hp)} / ${maxHp(p)}`;
    b.classList.toggle('low', hu < 0.35);
    b.classList.toggle('ouch', p.painT > 0);
    b.style.opacity = p.down ? 0.6 : 1;
    {
      const e = b.querySelector('em'),
        d = p === me ? '' : mateDoes(p);
      e.hidden = !d;
      if (d) {
        e.textContent = DOES[d][2];
        e.className = 'is-' + d;
      }
    }
    b.querySelector('small').innerHTML =
      `<span>${p.kills} kills</span> <span>${p.pts.toLocaleString('en')} points</span>`;
  });
  $('coins').textContent = `${purse(me)} coins`;
}

/* golden acorns of this run so far, counted live */
let nutsSeen = 0;

export function nuts() {
  const boss = G.stage + (G.won ? 1 : 0),
    n = acornsFor(G.t, boss > 0, G.hard, G.easy) + 10 * Math.max(0, boss - 1);
  if (G.t < 0.5) nutsSeen = 0;
  if (n === nutsSeen) return;
  const more = n - nutsSeen;
  nutsSeen = n;
  const b = $('nuts');
  b.querySelector('b').textContent = n;
  b.classList.remove('pop');
  void b.offsetWidth;
  if (more > 0 && G.t > 1) {
    b.classList.add('pop');
    const why = boss > (G.nutBoss || 0) ? 'boss beaten' : `${Math.floor(G.t / 60)} min survived`;
    G.nutBoss = boss;
    G.nums.push({
      x: me.x,
      y: me.y + 3.1,
      z: me.z,
      t: `+${more} golden acorn${more > 1 ? 's' : ''}: ${why}`,
      c: '#ffd24a',
      l: 2.4,
      slow: 1,
    });
    for (let i = 0; i < Math.min(more, 8); i++)
      (G.fly ||= []).push({
        nut: 1,
        x: vw / 2,
        y: vh * 0.36,
        a: i * 2.4,
        h: more > 1 ? 30 : 0,
        l: -0.5 - i * 0.09,
        d: 1.1,
      });
    snd('nut');
  }
}

/* the own health: large, with what was lost still visible for a moment, and a red screen edge when it gets dangerous */
let ghost = 1;

function drawLife(dt) {
  const u = clamp(me.hp / maxHp(me), 0, 1),
    b = $('life'),
    low = u < 0.35 && !me.down;
  ghost = u > ghost ? u : Math.max(u, ghost - dt * 0.45);
  b.querySelector('.ghost').style.width = ghost * 100 + '%';
  b.querySelector('.now').style.width = u * 100 + '%';
  b.className = me.down ? 'down' : low ? 'low' : u < 0.6 ? 'mid' : '';
  b.classList.toggle('heals', me.glow > 0);
  const t = me.down ? 'You are down' : `${Math.ceil(me.hp)} / ${maxHp(me)}`;
  if (b.t !== t) {
    b.t = t;
    b.querySelector('b').textContent = t;
  }
  b.classList.toggle('ouch', hitT > 0.4);
  hitT = Math.max(0, hitT - dt * 1.7);
  $('hurt').style.opacity = Math.max(
    Math.min(1, hitT * 1.15),
    low ? ((0.35 - u) / 0.35) * 0.5 + 0.2 + (calm ? 0 : Math.sin(now * 7) * 0.12) : 0,
  );
  if (low && !(now - (me.beatT || 0) < 0.85)) {
    me.beatT = now;
    snd('heart');
  }
}

export function gear() {
  $('gear').innerHTML = `<div>${Object.keys(me.w)
    .map(
      (k) =>
        `<span class="w"><img src="${icon[k]}" alt="${WEAPONS[k].name}"><b>${WEAPONS[k].name}</b>${me.u[k] ? upChips(k, me.u[k]) : ''}</span>`,
    )
    .join('')}</div><div>${Object.keys(me.s)
    .filter((k) => me.s[k])
    .map(
      (k) =>
        `<span class="s"><img src="${icon[k]}" alt="${STATS[k][0]}"><b>${STATS[k][0]}</b> <em>${statValue(k, me.s[k], '+')}</em></span>`,
    )
    .join('')}</div>`;
}

let powKey = '';

function drawPower() {
  const b = $('pow'),
    two = !!G.players[1],
    full = G.pow >= 1,
    L = mates(),
    m = L.find((q) => q.powT > 0),
    key = [two, G.pow, m?.i, me.powT > 0].join();
  if (key === powKey) return;
  powKey = key;
  b.hidden = !two;
  if (!two) return;
  b.className = full ? 'full' : '';
  b.querySelector('i').style.width = G.pow * 100 + '%';
  b.querySelector('span').textContent = !full
    ? 'Team attack'
    : m
      ? `${heroOf(m.id).name} is ready!`
      : me.powT > 0
        ? `Waiting for ${L.length > 1 ? 'the others' : heroOf(L[0].id).name}`
        : 'Team attack ready';
}

export function hud(dt) {
  drawLife(dt);
  drawUse();
  /* the small map turns with the camera, so it is drawn with every frame; on slow devices with every second one */ setMapN(
    mapN + 1,
  );
  if (frameMs < 28 || mapN % 2) drawMap($('mini'), mapPic, true);
  if (!$('wide').hidden && mapN % 2 === 0) drawMap($('wide'), largePic());
  if (msgT > 0 && setMsgT(msgT - dt) <= 0) $('msg').hidden = true;
  if ((hudT -= dt) > 0) return;
  hudT = 0.1;
  drawBars();
  shrineBar();
  drawNeeds();
  drawStash();
  drawPower();
  const bs = DROPS.filter((d) => d.time && me[d.id] > 0);
  const du = duoList();
  $('boost').hidden = !bs.length && !du.length;
  $('boost').innerHTML =
    du
      .map(
        ({ D, on }) =>
          `<span class="du${on ? '' : ' off'}" style="--d:${D.c}">${D.name}${on ? '' : ': stay closer'}</span>`,
      )
      .join('') +
    bs.map((d) => `<span style="background:${d.c}">${d.name} ${Math.ceil(me[d.id])} s</span>`).join('');
  $('xp').firstChild.style.width = clamp(G.xp / need(), 0, 1) * 100 + '%';
  $('time').textContent = G.t < G.bossAt ? clockText(G.bossAt - G.t) : 'Boss';
  $('lvl').innerHTML =
    `${G.stage ? `Valley ${G.stage + 1}, level` : 'Level'} ${G.lvl}${G.hard ? ', hard' : G.easy ? ', easy' : ''}${G.players.length > 1 ? `<small>Shared XP ${Math.min(Math.floor(G.xp), Math.ceil(need()))} / ${Math.ceil(need())}</small>` : ''}`;
  $('boss').hidden = !G.boss;
  if (G.boss)
    (($('bn').textContent = G.boss.d.name),
      ($('boss').querySelector('i').style.width = clamp(G.boss.hp / G.boss.max, 0, 1) * 100 + '%'),
      ($('bhp').textContent =
        `${Math.max(0, Math.ceil(G.boss.hp)).toLocaleString('en')} / ${Math.round(G.boss.max).toLocaleString('en')}`));
}

export function setHitT(value) {
  return (hitT = value);
}

/* the lines at the top grow with the boss and with a partner who needs help. --under tells the style sheets where they end. */
export function initHud() {
  const top = $('top');
  new ResizeObserver(() => {
    if (top.offsetHeight) $('hud').style.setProperty('--under', `${top.offsetTop + top.offsetHeight + 8}px`);
  }).observe(top);
}
