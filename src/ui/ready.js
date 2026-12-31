import { heroOf } from '../config/heroLooks.js';
import { MAX_TEAM } from '../core/constants.js';
import { $, label } from '../core/dom.js';
import { easy, hard, hero, nick } from '../core/settings.js';
import { Board } from '../net/Board.js';
import { Net } from '../net/Net.js';
import { crew } from './menu.js';

/* ready: this player pressed the button. rdy also says for which difficulty, so a change by the host asks the guest again. */
export let ready = false,
  hostLvl = 1,
  mateSet = 0;

export const lvlOf = (o) => (o.hard === true ? 2 : o.easy === true ? 3 : 1);
const rdyFor = () => (Net.role === 'host' ? lvlOf({ hard, easy }) : hostLvl);
export const mateReady = (o) => !!o?.lobby && o.rdy === rdyFor(),
  listOf = (l) => l.join(', ').replace(/, ([^,]*)$/, ' and $1'),
  whoIs = (q) => q.nick || heroOf(q.hero).name;

/* wantPlay: the host pressed Play. It counts only while everybody is ready. Guests have no Play button. */
export let wantPlay = false;

export function setReady(on) {
  ready = on;
  wantPlay = false;
  const b = $('gg');
  if (b) {
    /* the button shows the state like a check box, and the small line says what a press does */ b.innerHTML = `<i aria-hidden="true"></i><span><b>${on ? 'Ready' : 'Not ready'}</b><small>${on ? 'Press to cancel' : 'Press when ready'}</small></span>`;
    b.className = on ? 'on' : 'go';
  }
  if ($('pl')) drawReady();
}

/* two devices with different versions of the game: say who has to reload. A version before 60 does not send its number. */
const VERSION = (/Version (\w+)/.exec($('ver').textContent) || [])[1] || 'dev';

function versionNote(o) {
  if (!o || !o.lobby) return '';
  const his = typeof o.ver === 'string' && /^\w{1,12}$/.test(o.ver) ? o.ver : '';
  if (his === VERSION) return '';
  const old = !his || +his < +VERSION,
    mine = +VERSION < +his;
  return `Different game versions: you have ${VERSION}, ${Board.nick(o.nick) || 'your friend'} has ${his || 'an older one'}. ${old ? 'They need to reload the page.' : mine ? 'Reload this page, you come back to this lobby.' : 'Everybody reloads the page.'} Otherwise the match can go wrong.`;
}

export const allReady = () => {
  const L = crew();
  return (
    ready &&
    L.length > 0 &&
    L.every((q) => q.ready) &&
    new Set([hero, ...L.map((q) => q.hero)]).size === L.length + 1
  );
};

/* the state of all players below their heroes, and the Play button of the host, which wakes up once everybody is ready */
export function drawReady() {
  const L = crew(),
    go = allReady();
  if (!go) wantPlay = false;
  {
    const t = L.map((q) => (q.o ? versionNote(q.o) : '')).find(Boolean) || '',
      w = $('verw');
    w.hidden = !t;
    if (w.textContent !== t) w.textContent = t;
  }
  const badge = (e, on, text) => {
    e.className = 'rp' + (on ? ' on' : '');
    if (e.textContent !== text) e.textContent = text;
  };
  badge($('rme'), ready, ready ? 'Ready' : 'Not ready');
  [...document.querySelectorAll('.rit')].forEach((b, k) => {
    const q = L[k],
      e = b.firstElementChild;
    b.hidden = !q;
    if (q) badge(e, q.ready, !q.lobby ? 'In a match' : q.ready ? 'Ready' : 'Not ready');
  });
  /* Everybody sees the same lobby. Only the host can press Play and change the difficulty. */
  const host = Net.role === 'host';
  $('pl').hidden = !L.length;
  $('cl').hidden = L.length >= MAX_TEAM - 1 || !Net.api.direct;
  const b = $('pl');
  b.disabled = !host || !go || wantPlay;
  label('pl', wantPlay ? 'Starting…' : 'Play');
}

export let lob = null,
  run = 0,
  lastRun = 0;

/* what a run sends is cleared, so that nothing old reaches the next one */
export const CLEAR_RUN = Object.fromEntries(
    'me b heal mags got f g s q ps ros h n k d dr dc pr pw nq nu st vt ak tl bl ag'
      .split(' ')
      .map((k) => [k, null]),
  ),
  lobbySend = () =>
    Net.send({
      ...CLEAR_RUN,
      hero,
      nick,
      ver: VERSION,
      lobby: 1,
      rdy: ready ? rdyFor() : 0,
      left: lastRun,
      ...(Net.role === 'host'
        ? {
            to: Net.guests().map((q) => q.peer),
            ls: crew().map((q) => [q.peer, q.hero, q.nick, +q.lobby, +q.ready]),
            go: 0,
            run,
            hard,
            easy,
          }
        : { run: 0 }),
    });

export function setHostLvl(value) {
  return (hostLvl = value);
}

export function setMateSet(value) {
  return (mateSet = value);
}

export function setWantPlay(value) {
  return (wantPlay = value);
}

export function setLob(value) {
  return (lob = value);
}

export function setRun(value) {
  return (run = value);
}

export function setLastRun(value) {
  return (lastRun = value);
}
