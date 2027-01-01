import { DUO_GAIN, duoKey } from '../config/duoGain.js';
import { DUO_HELPS } from '../config/guide.js';
import { DUOS, DUO_DOES, DUO_RANGE } from '../config/team.js';
import { WEAPONS } from '../config/weapons.js';
import { G } from '../core/state.js';
import { icon } from '../render/icons.js';
import { duoList } from '../systems/duo.js';
import { tiles } from './guideCards.js';

/* The duo weapons in the guide: how they work, all pairs, and each effect live beside the normal weapon. The live pictures come from guide/duoStage.js in a frame. */
const MODES = [
    ['six', '6 dummies'],
    ['one', '1 dummy'],
    ['attack', 'Attack wave'],
  ],
  SPEEDS = [
    [1, 'Normal speed'],
    [0.3, 'Slow motion'],
  ],
  PATIENCE = 30000; // ms until the guide says that the live pictures do not come

let box = null,
  stage = null, // what the frame offers once it is ready
  timers = [],
  at = 0,
  mode = 'six',
  speed = 1;

const $$ = (s) => box.querySelector(s),
  signed = (n) => '+' + Math.round(n) + '%',
  img = (k) => `<img src="${icon[k]}" alt="">`;

/* made late: the pictures of the weapons exist only after the start of the game */
const steps = () => [
  [`${img('bow')}<i>+</i>${img('cannon')}`, 'Matching weapons', 'You have one, a friend has the other.'],
  [`${img('area')}<b>${DUO_RANGE} m</b>`, 'Stay close', 'The bond between you takes the colour of the duo.'],
  [
    `${img('rate')}<b>${1 / DUO_DOES.gap} / s</b>`,
    'The effect',
    'Hits of the first weapon do something extra, at most this often.',
  ],
  [
    `${img('dmg')}<b>1 + 1</b>`,
    'Nothing is lost',
    'Both weapons attack as before. The first one gets stronger.',
  ],
];

const half = (cls) =>
  `<div class="ghalf ${cls}"><h3></h3><div class="gmeter"><div>${img('dmg')}<span></span><b></b></div><span class="gtrack"><i></i></span></div></div>`;

const buttons = (name, list) =>
  `<div class="gseg" role="group" aria-label="${name === 'mode' ? 'Targets' : 'Speed'}">${list.map(([v, text]) => `<button data-${name}="${v}">${text}</button>`).join('')}</div>`;

/* one hit as bars: the plain damage, and in the colour of the duo what comes on top */
function hitBars(D) {
  const d = WEAPONS[D.a].d,
    { extra, others } = DUO_HELPS[D.do],
    max = d * (1 + Math.max(extra, others)),
    row = (name, text, plain, more) =>
      `<span>${img(name)}${text}</span><span class="gtrack"><i style="width:${(plain / max) * 100}%"></i><i class="d" style="width:${(more / max) * 100}%"></i></span><b>${+(plain + more).toFixed(1)}</b>`;
  return `<div class="gbars">${row('dmg', 'One hit', d, 0)}${extra ? row('dmg', 'With duo', d, d * extra) : ''}${others ? row('area', D.do === 'chain' ? '3 others' : 'Others', 0, d * others) : ''}</div>`;
}

function list() {
  const mine = G ? duoList().map((q) => q.D) : [],
    row = (D) => {
      const gain = DUO_GAIN[duoKey(D)][mode === 'one' ? 0 : 1];
      return `<button class="gpair" data-i="${DUOS.indexOf(D)}" style="--duo:${D.c}">${img(D.b)}<span><b>${D.name}</b><small>${mine.includes(D) ? '<em>In your team now</em>' : `Friend has the ${WEAPONS[D.b].name.toLowerCase()}`}</small></span><b>${signed(gain)}</b></button>`;
    };
  $$('.glist').innerHTML =
    [...new Set(DUOS.map((D) => D.a))]
      .map(
        (a) =>
          `<h3>${WEAPONS[a].name}</h3>${DUOS.filter((D) => D.a === a)
            .map(row)
            .join('')}`,
      )
      .join('') +
    `<p>The percentage is the extra damage of the whole weapon over two minutes against ${mode === 'one' ? 'one dummy' : 'six dummies'}, without upgrades.</p>`;
}

/* show what is chosen. scroll: bring the pair into view in the list */
function choose(i, scroll) {
  at = (i + DUOS.length) % DUOS.length;
  const D = DUOS[at],
    who = (k, text) => `<span>${img(k)}<span><b>${WEAPONS[k].name}</b>${text}</span></span>`;
  box.style.setProperty('--duo', D.c);
  $$('.gname').textContent = D.name;
  $$('.gdoes').textContent = `${D.text}.`;
  $$('.gwho').innerHTML = who(D.a, 'gets stronger') + '<i>+</i>' + who(D.b, `friend within ${DUO_RANGE} m`);
  $$('.ggain').innerHTML = tiles(DUO_HELPS[D.do].tiles) + hitBars(D);
  $$('.ghalf h3').textContent = `${WEAPONS[D.a].name}, alone`;
  $$('.ghalf.both h3').textContent = D.name;
  for (const b of box.querySelectorAll('.gpair')) b.setAttribute('aria-pressed', +b.dataset.i === at);
  for (const b of box.querySelectorAll('[data-mode]'))
    b.setAttribute('aria-pressed', b.dataset.mode === mode);
  for (const b of box.querySelectorAll('[data-speed]'))
    b.setAttribute('aria-pressed', +b.dataset.speed === speed);
  if (scroll) $$(`.gpair[data-i="${at}"]`).scrollIntoView({ block: 'nearest' });
  stage?.set(at, mode);
}

export const nextDuo = (step) => choose(at + step, true);

function meters() {
  if (!stage) return;
  const s = stage.score,
    beaten = mode === 'attack',
    v = beaten ? s.kills : s.dealt.map((d) => (s.t > 1 ? d / s.t : 0)),
    max = Math.max(...v, 1);
  box.querySelectorAll('.gmeter').forEach((m, i) => {
    const text = beaten ? 'Monsters beaten' : 'Damage per second',
      label = m.querySelector('span');
    if (label.textContent !== text) {
      label.textContent = text;
      m.querySelector('img').src = icon[beaten ? 'skull' : 'dmg'];
    }
    m.querySelector('b').textContent = Math.round(v[i]).toLocaleString('en');
    m.querySelector('i').style.width = (v[i] / max) * 100 + '%';
  });
}

function addStage() {
  const f = document.createElement('iframe'),
    wait = $$('.gwait');
  f.title = 'Two fights side by side: the normal weapon and the duo weapon';
  f.inert = true;
  f.tabIndex = -1;
  const sorry = () => {
    if (!stage) wait.querySelector('p').textContent = 'This device cannot show the live pictures.';
  };
  f.addEventListener('progress', (e) => (wait.querySelector('i').style.width = e.detail * 100 + '%'));
  f.addEventListener('split', (e) => $$('.gstage').classList.toggle('tall', !e.detail));
  f.addEventListener('fail', sorry);
  f.addEventListener('ready', (e) => {
    stage = e.detail;
    stage.speed = speed;
    stage.set(at, mode);
    wait.hidden = true;
  });
  f.src = '?stage';
  $$('.gstage').prepend(f);
  timers = [setInterval(meters, 250), setTimeout(sorry, PATIENCE)];
}

/* fills the tab. It stays as it is until the guide closes, because the frame needs seconds to start. */
export function openDuos(into) {
  box = into;
  box.innerHTML = `<ol class="gsteps">${steps()
    .map(([pic, title, text]) => `<li><span>${pic}</span><div><h3>${title}</h3>${text}</div></li>`)
    .join('')}</ol>
<div class="gduo"><section class="gstage">${half('')}${half('both')}<div class="gwait"><p>Loading the live pictures</p><span class="gtrack"><i></i></span></div></section>
<section class="gside"><div class="gnow"><div class="grow"><h3 class="gname"></h3><button data-go="-1" aria-label="Previous pair">‹</button><button data-go="1" aria-label="Next pair">›</button></div><p class="gdoes"></p><div class="gwho"></div><div class="ggain"></div>${buttons('mode', MODES)}${buttons('speed', SPEEDS)}</div><div class="glist"></div></section></div>`;
  box.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { i, go, mode: monsters, speed: pace } = b.dataset;
    if (i) choose(+i);
    else if (go) nextDuo(+go);
    else if (monsters) {
      mode = monsters;
      list();
      choose(at);
    } else if (pace) {
      speed = +pace;
      if (stage) stage.speed = speed;
      for (const q of box.querySelectorAll('[data-speed]'))
        q.setAttribute('aria-pressed', +q.dataset.speed === speed);
    }
  };
  const now = G && duoList().sort((a, b) => b.on - a.on)[0];
  list();
  choose(now ? DUOS.indexOf(now.D) : at, true);
  addStage();
}

export function closeDuos() {
  timers.forEach(clearTimeout);
  timers = [];
  stage?.close();
  stage = box = null;
}

export const pauseDuos = (off) => {
  if (stage) stage.paused = off;
};
