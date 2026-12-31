import { ENEMIES } from '../config/enemies.js';
import { heroOf } from '../config/heroLooks.js';
import { WEAPONS } from '../config/weapons.js';
import { $ } from '../core/dom.js';
import { hero, nick } from '../core/settings.js';
import { Board } from '../net/Board.js';
import { icon, photo } from '../render/icons.js';
import { TALLY, cleanTot, setTot, tot } from '../systems/tally.js';

export const short = (v) =>
  v >= 1e6
    ? (v / 1e6).toFixed(1) + 'M'
    : v >= 1e4
      ? Math.round(v / 1e3) + 'k'
      : Math.round(v).toLocaleString('en');

export function battle(p) {
  const l = Object.entries(p.by || {})
      .sort((a, b) => b[1][1] - a[1][1])
      .slice(0, 5),
    top = l[0]?.[1][1] || 1,
    f = Object.entries(p.slain || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  return `<div class="btl"><div class="bh"><b>Weapon</b><span>Kills</span><span>Damage</span></div>${l.map(([k, [n, v]]) => `<div class="bw"><i style="width:${(v / top) * 100}%"></i>${icon[k] ? `<img src="${icon[k]}" alt="">` : `<em style="background:${TALLY[k]?.[1] || '#fff'}"></em>`}<b>${WEAPONS[k]?.name || TALLY[k]?.[0]}</b><span>${n}</span><span>${short(v)}</span></div>`).join('') || '<p>No damage done.</p>'}<p class="sl">${f.map(([k, n]) => `<span><b>${n}</b> ${ENEMIES.find((e) => e.id === k)?.name}</span>`).join('')}</p><p class="tk">Damage taken: <b>${short(p.taken || 0)}</b></p></div>`;
}

export function totText() {
  const best = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0],
    h = best(tot.h),
    w = best(tot.w);
  return tot.n
    ? `All your games: ${tot.n} played, ${tot.won} won, ${short(tot.k)} kills${h ? `, most played ${heroOf(h[0]).name} (${h[1]})` : ''}${w ? `, deadliest weapon ${WEAPONS[w[0]]?.name || TALLY[w[0]][0]}` : ''}`
    : '';
}

/* the same totals as small tiles with pictures, below the logo */
export function totTiles() {
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0],
    h = top(tot.h),
    w = top(tot.w),
    won = Math.round((tot.won / tot.n) * 100),
    tile = (c, pic, v, k, more = '') =>
      `<span class="mt" style="--c:${c}">${pic}<span><b>${v}</b><small>${k}</small></span>${more}</span>`,
    pic = (k) => `<img src="${icon[k]}" alt="">`;
  return (
    tile('#7dffe0', pic('xp'), short(tot.n), tot.n === 1 ? 'game' : 'games') +
    tile(
      '#ffd24a',
      photo('foe-fir'),
      short(tot.won),
      `won, ${won}%`,
      `<i class="mw"><u style="width:${won}%"></u></i>`,
    ) +
    tile('#ff7a6a', pic('dmg'), short(tot.k), 'kills') +
    (h ? tile('#ffb79c', photo('hero-' + h), heroOf(h).name, 'most played') : '') +
    (w
      ? tile(
          '#c27bff',
          icon[w] ? pic(w) : `<em style="background:${TALLY[w]?.[1] || '#fff'}"></em>`,
          WEAPONS[w]?.name || TALLY[w][0],
          'deadliest weapon',
        )
      : '')
  );
}

/* the same totals as a page of their own, from the main menu */
function drawMine() {
  const q = setTot(cleanTot(tot)),
    foe = (k) => ENEMIES.find((e) => e.id === k),
    dot = (c) => `<em style="background:${c}"></em>`,
    num = (v) => v.toLocaleString('en');
  const list = (t, c, o, name, pic) => {
    const l = Object.entries(o).sort((a, b) => b[1] - a[1]),
      top = l[0]?.[1] || 1;
    return `<section style="--c:${c}"><h3>${t}</h3>${l.map(([k, v], i) => `<div class="bw${i ? '' : ' top'}"><i style="width:${(v / top) * 100}%"></i><span class="pi">${pic(k)}</span><b>${name(k)}</b><span>${num(v)}</span></div>`).join('')}</section>`;
  };
  if (!q.n) {
    $('myl').innerHTML = '<p>No games counted yet. Finish one and it shows up here.</p>';
    return;
  }
  const fav = Object.entries(q.h).sort((a, b) => b[1] - a[1])[0]?.[0] || hero,
    h = heroOf(fav),
    tile = (k, v, s, p) => `<div>${p}<p><b>${v}</b><small>${k}</small>${s ? `<em>${s}</em>` : ''}</p></div>`,
    pic = (k) => `<img src="${icon[k]}" alt="">`;
  $('myl').innerHTML =
    `<div class="myh" style="--h:${h.shirt};--hd:${h.shirt2}"><span class="bigf">${photo('hero-' + fav)}</span><p><small>${nick ? Board.esc(nick) + ', your' : 'Your'} favourite hero</small><b>${h.name}</b><span>${h.role}, played ${q.h[fav] || 0} times</span></p></div><div class="mys">${tile('Games', num(q.n), '', pic('xp'))}${tile('Wins', num(q.won), `${Math.round((q.won / q.n) * 100)}% of all games`, photo('foe-fir'))}${tile('Time played', q.t >= 3600 ? `${(q.t / 3600).toFixed(1)} h` : `${Math.round(q.t / 60)} min`, '', pic('speed'))}${tile('Kills', short(q.k), `${num(Math.round(q.k / q.n))} in each game`, pic('dmg'))}${tile('Damage', short(q.d), `${short(q.d / q.n)} in each game`, pic('crit'))}</div><div class="myc">${list(
      'Games per hero',
      '#ffb79c',
      q.h,
      (k) => heroOf(k).name,
      (k) => photo('hero-' + k),
    )}${list(
      'Kills per weapon',
      '#ff9d73',
      q.w,
      (k) => WEAPONS[k]?.name || TALLY[k][0],
      (k) => (icon[k] ? pic(k) : dot(TALLY[k]?.[1] || '#fff')),
    )}${list(
      'Kills per monster',
      '#c27bff',
      q.f,
      (k) => foe(k).name,
      (k) => (foe(k).m ? photo('foe-' + k) : dot(foe(k).c || '#c98')),
    )}</div>`;
}

/* event listeners and first texts, called once by main.js */
export function initStatistics() {
  $('myb').onclick = () => {
    drawMine();
    $('myst').hidden = false;
    $('myx').focus();
  };
  $('myx').onclick = () => {
    $('myst').hidden = true;
    $('myb').focus();
  };
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('myst').hidden) $('myx').onclick();
  });
  $('eswap').onclick = () => {
    const on = $('end').classList.toggle('stats');
    $('eswap').textContent = on ? 'Show the battle' : 'Show the stats';
  };
}
