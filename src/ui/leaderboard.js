import { heroOf } from '../config/heroLooks.js';
import { $ } from '../core/dom.js';
import { clockText } from '../core/format.js';
import { keep, nick, setNick } from '../core/settings.js';
import { G } from '../core/state.js';
import { Board } from '../net/Board.js';
import { Own } from '../net/Own.js';
import { otherPlayer } from '../net/account.js';
import { photo } from '../render/icons.js';
import { showAddress } from './address.js';
import { listPlace } from './listColumns.js';
import { drawMenu, menuHero } from './menu.js';
import { camText, muteText } from './options.js';

/* leaderboard */
export let leadBy = 'all';

/* the best five runs in the main menu, and my own best one if it is further down */
export function drawTop() {
  if (G) return;
  const all = Board.list(),
    l = all.slice(0, 5).map((r, i) => [r, i]),
    mine = all.findIndex((r) => r.mine);
  if (mine > 4) l.push([all[mine], mine]);
  $('topl').hidden = !l.length;
  $('topl').innerHTML =
    `<b class="tt">Best runs<small>See all</small></b>${l.map(([r, i]) => `<span class="tr${r.mine ? ' mine' : ''}${i < 3 ? ` m${i + 1}` : ''}${i > 4 ? ' far' : ''}"><b class="rk">${i + 1}</b>${photo('hero-' + r.h)}<span class="tn">${Board.esc(r.name)}${r.hard ? '<i class="hd">Hard</i>' : r.easy ? '<i class="hd ez">Easy</i>' : ''}</span><b class="pt">${r.p.toLocaleString('en')}</b></span>`).join('')}`;
}

export function drawLead() {
  drawTop();
  if ($('lead').hidden) return;
  const l = Board.list().filter(
      (r) => leadBy === 'all' || leadBy === (r.hard ? 'hard' : r.easy ? 'easy' : 'normal'),
    ),
    e = (v) => Board.esc(v);
  for (const b of $('lt3').children) b.setAttribute('aria-pressed', b.dataset.b === leadBy);
  $('ln').textContent =
    Board.note || (Board.db ? 'Scores of everyone who plays on this page.' : 'Scores of this device.');
  const partner = (r) =>
      !r.m
        ? ', alone'
        : r.bot
          ? ' with computer'
          : ` with ${r.mn ? `${e(r.mn)} (${heroOf(r.m).name})` : heroOf(r.m).name}${r.n > 2 ? ` and ${r.n - 2} more` : ''}`,
    line = (r, i) =>
      `<li class="${r.mine ? 'mine' : ''}${i < 3 ? ` m${i + 1}` : ''}" style="--h:${heroOf(r.h).shirt};--hd:${heroOf(r.h).shirt2}">${i < 3 ? `<span class="whole">${photo('whole-' + r.h)}</span><div class="blk">` : ''}<b class="rk">${i + 1}</b><span class="pf2">${photo('hero-' + r.h)}</span><span class="wh"><b>${e(r.name)}${r.mine ? ' <small class="you">You</small>' : ''}</b><small>${heroOf(r.h).name}${partner(r)}</small></span><span class="tg">${r.hard ? '<i class="hd">Hard</i>' : r.easy ? '<i class="hd ez">Easy</i>' : ''}${r.won ? '<i class="wn">Won</i>' : ''}<small>${clockText(r.t)}, ${r.k.toLocaleString('en')} kills</small></span><b class="pt">${r.p.toLocaleString('en')}</b>${i < 3 ? '</div>' : ''}</li>`,
    lines = l.slice(0, 50).map(line);
  $('lp').innerHTML =
    lines.slice(0, 3).join('') || '<li class="none">No runs yet. Finish one to get on the list.</li>';
  $('ll').innerHTML = lines.slice(3).join('') || '<li class="none">The next places are still free.</li>';
  $('ll').hidden = !lines.length;
  layLead();
}

/* a column and a row of the list, in font sizes, and the pixels between rows. leaderboard.css has the same gap. */
const COL_WIDTH = 29,
  ROW_HEIGHT = 3.1,
  ROW_MOST = 4.2,
  ROW_GAP = 7;

/* rows and columns of the list in a wide window, 0 rows while it simply scrolls with the page */
let fits = { rows: 0, cols: 1 };

/* wide windows: the places go down the first column, then down the next one. What does not fit follows below in the same way. */
function layLead() {
  const box = $('ll'),
    n = box.children.length;
  $('lmore').hidden = true;
  fits = { rows: 0, cols: 1 };
  if ($('lead').hidden || box.hidden) return;
  const look = getComputedStyle(box),
    em = parseFloat(look.fontSize);
  if (look.overflowY === 'auto') {
    fits = room(box, em, n);
    if (n > fits.rows * fits.cols) {
      $('lmore').hidden = false; // it takes some of the height
      fits = room(box, em, n);
    }
    box.style.setProperty('--n', fits.cols);
    box.style.setProperty(
      '--row',
      `${Math.min(ROW_MOST * em, (box.clientHeight + ROW_GAP) / fits.rows - ROW_GAP)}px`,
    );
  }
  [...box.children].forEach((c, i) => {
    const { row, col } = listPlace(i, fits.rows, fits.cols);
    c.style.gridArea = fits.rows ? `${row} / ${col}` : '';
  });
  nameMore();
}

function room(box, em, n) {
  const rows = Math.max(1, Math.floor((box.clientHeight + ROW_GAP) / (em * ROW_HEIGHT + ROW_GAP)));
  return { rows, cols: n > rows ? Math.max(1, Math.floor(box.clientWidth / (em * COL_WIDTH))) : 1 };
}

/* the screen of places that the button leads to, 0 from the end back to the start */
function nextPlaces() {
  const box = $('ll');
  return box.scrollTop + box.clientHeight >= box.scrollHeight - 2
    ? 0
    : Math.floor((box.scrollTop + 2) / (box.clientHeight + ROW_GAP)) + 1;
}

function nameMore() {
  if ($('lmore').hidden) return;
  const each = fits.rows * fits.cols,
    from = nextPlaces() * each,
    to = Math.min(from + each, $('ll').children.length);
  /* the list starts with place 4 */
  $('lmore').textContent = `${from ? 'Show' : 'Back to'} places ${from + 4} to ${to + 3}`;
}

export function openLead(level = leadBy) {
  leadBy = level;
  $('lead').hidden = false;
  $('nick').value = nick;
  Own.again?.();
  drawLead();
  $('ll').scrollTop = $('lbody').scrollTop = 0;
  $('lx').focus();
  showAddress();
}

export function closeLead() {
  $('lead').hidden = true;
  if (!$('end').hidden) $('again').focus();
  showAddress();
}

/* settings in the main menu: the same switches as in the pause screen */
export function openOpts() {
  $('opts').hidden = false;
  muteText();
  $('ox').focus();
  showAddress();
}

export function closeOpts() {
  $('opts').hidden = true;
  $('setb').focus();
  showAddress();
}

/* event listeners and first texts, called once by main.js */
export function initLeaderboard() {
  Board.name = () => nick;
  if (Own.on()) {
    Own.begin();
    addEventListener('pagehide', () => Own.flush(true));
    /* the player code in the settings */
    const boxes = [...document.querySelectorAll('.pcode')],
      show = (b, on) => {
        const c = b.querySelector('.pmine');
        c.innerHTML = (on ? Own.show().split('-') : Array(4).fill('••••')).map((v) => `<i>${v}</i>`).join('');
        c.classList.toggle('off', !on);
        c.setAttribute('aria-label', on ? 'Player code ' + Own.show() : 'Player code, hidden');
        b.querySelector('.pshow').textContent = on ? 'Hide' : 'Show';
      };
    for (const b of boxes) {
      const q = (s) => b.querySelector(s),
        copy = q('.pcopy');
      b.hidden = false;
      show(b, false);
      q('.pshow').onclick = () => show(b, q('.pmine').classList.contains('off'));
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(Own.show());
          copy.textContent = 'Copied';
        } catch (e) {
          /* no access to the clipboard, for example without https: select it for the player */ show(b, true);
          getSelection().selectAllChildren(q('.pmine'));
          copy.textContent = 'Now copy it';
        }
        setTimeout(() => (copy.textContent = 'Copy code'), 2500);
      };
      q('.puse').onsubmit = async (e) => {
        e.preventDefault();
        const i = q('.pin'),
          bad = await otherPlayer(Own.clean(i.value));
        q('.ptell').textContent =
          bad || `Welcome back${nick ? ', ' + nick : ''}. This device now uses that player.`;
        q('.ptell').classList.toggle('bad', !!bad);
        if (bad) return;
        i.value = '';
        for (const x of boxes) show(x, false);
        $('nick').value = nick;
        if (!G) {
          menuHero();
          drawMenu();
        }
        muteText();
        camText();
        Own.again?.();
        drawLead();
      };
      q('.pin').onkeydown = (e) => e.stopPropagation();
    }
  }
  $('setb').onclick = openOpts;
  $('ox').onclick = closeOpts;
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('opts').hidden) closeOpts();
  });
  $('lx').onclick = closeLead;
  addEventListener('resize', layLead);
  $('ll').onscroll = nameMore;
  $('lmore').onclick = () => {
    const box = $('ll');
    box.scrollTop = nextPlaces() * (box.clientHeight + ROW_GAP);
  };
  $('lt3').onclick = (e) => {
    const b = e.target.closest('[data-b]');
    if (b) {
      leadBy = b.dataset.b;
      drawLead();
      $('ll').scrollTop = $('lbody').scrollTop = 0;
      showAddress();
    }
  };
  for (const b of document.querySelectorAll('.lead')) b.onclick = () => openLead();
  for (const f of document.querySelectorAll('.nickf'))
    f.onsubmit = (e) => {
      e.preventDefault();
      setNick(Board.nick(f.querySelector('input').value));
      keep();
      $('askn').hidden = true;
      f.querySelector('button').textContent = 'Saved';
      setTimeout(() => (f.querySelector('button').textContent = 'Save name'), 1500);
      Board.save();
      drawLead();
    };
  for (const i of document.querySelectorAll('.nickf input')) i.onkeydown = (e) => e.stopPropagation();
}
