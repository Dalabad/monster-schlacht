import { ENEMIES } from '../config/enemies.js';
import { heroOf } from '../config/heroLooks.js';
import { WEAPONS } from '../config/weapons.js';
import { $, label } from '../core/dom.js';
import { hero, nick } from '../core/settings.js';
import { Board } from '../net/Board.js';
import { icon, photo } from '../render/icons.js';
import { TALLY, cleanTot, setTot, tot } from '../systems/tally.js';
import { showAddress } from './address.js';
import { listColumns } from './listColumns.js';

export const short = (v) =>
  v >= 1e6
    ? (v / 1e6).toFixed(1) + 'M'
    : v >= 1e4
      ? Math.round(v / 1e3) + 'k'
      : Math.round(v).toLocaleString('en');

/* the totals of all games as small tiles with pictures: below the logo and on the end screen */
export function totTiles() {
  if (!tot.n) return '';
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
      pic('cup'),
      short(tot.won),
      `won, ${won}%`,
      `<i class="mw"><u style="width:${won}%"></u></i>`,
    ) +
    tile('#ff7a6a', pic('skull'), short(tot.k), 'kills') +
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

/* a column and a row of the lists on "My stats", in font sizes, and the pixels between rows. my-stats.css has the same row and gap. */
const COL_WIDTH = 16,
  COL_WIDTH_FLOW = 18, // on a page that scrolls there is no need to be narrow
  ROW_HEIGHT = 2.6,
  ROW_MOST = 5,
  ROW_GAP = 5;

/* the same totals as a page of their own, from the main menu */
function drawMine() {
  const q = setTot(cleanTot(tot)),
    foe = (k) => ENEMIES.find((e) => e.id === k),
    dot = (c) => `<em style="background:${c}"></em>`,
    num = (v) => v.toLocaleString('en');
  const list = (t, c, o, name, pic) => {
    const l = Object.entries(o).sort((a, b) => b[1] - a[1]),
      top = l[0]?.[1] || 1;
    return `<section style="--c:${c};--digits:${num(top).length}"><h3>${t}</h3><div class="myrows">${l.map(([k, v], i) => `<div class="myrow${i ? '' : ' top'}">${pic(k)}<div><b>${name(k)}</b><i style="--part:${(v / top) * 100}%"></i></div><span>${num(v)}</span></div>`).join('')}</div></section>`;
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
    `<div class="myside"><div class="myh" style="--h:${h.shirt};--hd:${h.shirt2}"><span class="face">${photo('hero-' + fav)}</span><span class="whole">${photo('whole-' + fav)}</span><p><small>${nick ? Board.esc(nick) + ', your' : 'Your'} favourite hero</small><b>${h.name}</b><span>${h.role}, played ${q.h[fav] || 0} times</span></p></div><div class="mys">${tile('Games', num(q.n), '', pic('xp'))}${tile('Wins', num(q.won), `${Math.round((q.won / q.n) * 100)}% of all games`, pic('cup'))}${tile('Time played', q.t >= 3600 ? `${(q.t / 3600).toFixed(1)} h` : `${Math.round(q.t / 60)} min`, '', pic('glass'))}${tile('Kills', short(q.k), `${num(Math.round(q.k / q.n))} in each game`, pic('skull'))}${tile('Damage', short(q.d), `${short(q.d / q.n)} in each game`, pic('crit'))}</div></div><div class="myc">${list(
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

/* gives each list as many columns as it needs in this window, so that new heroes, weapons and monsters find their place */
function layMine() {
  const box = document.querySelector('.myc');
  if (!box || $('myst').hidden) return;
  const lists = [...box.querySelectorAll('.myrows')],
    em = parseFloat(getComputedStyle(box).fontSize),
    board = getComputedStyle(box).overflowY === 'auto',
    room = Math.floor(box.clientWidth / (em * (board ? COL_WIDTH : COL_WIDTH_FLOW))),
    lengths = lists.map((l) => l.children.length);
  /* the height that the rows can use: on a wide screen the lists fill the window, otherwise the page scrolls */
  const free = board
      ? box.clientHeight -
        (lists[0].getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop) -
        12
      : 0,
    row = (n) => (free + ROW_GAP) / n - ROW_GAP,
    each = Math.max(1, room),
    side = board || room >= lists.length,
    cols = side
      ? listColumns(lengths, room, (free + ROW_GAP) / (em * ROW_HEIGHT + ROW_GAP)).cols
      : lists.map(() => each);
  box.style.setProperty('--cols', side ? cols.map((n) => `minmax(0, ${n}fr)`).join(' ') : '1fr');
  lists.forEach((l, i) => {
    const rows = Math.ceil(lengths[i] / cols[i]);
    l.style.setProperty('--n', cols[i]);
    l.style.setProperty('--rows', rows);
    const high = Math.min(ROW_MOST, Math.max(ROW_HEIGHT, row(rows) / em));
    l.style.setProperty('--row', `${high}em`);
    l.classList.toggle('wrap', high > 3.2); // room for a long name on two lines
  });
}

export function openMine() {
  drawMine();
  $('myst').hidden = false;
  layMine();
  $('myx').focus();
  showAddress();
}

export function closeMine() {
  $('myst').hidden = true;
  $('myb').focus();
  showAddress();
}

/* event listeners and first texts, called once by main.js */
export function initStatistics() {
  $('myb').onclick = openMine;
  $('myx').onclick = closeMine;
  addEventListener('resize', layMine);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('myst').hidden) closeMine();
  });
  $('eswap').onclick = () => {
    const on = $('end').classList.toggle('stats');
    label('eswap', on ? 'Battle' : 'Stats');
  };
}
