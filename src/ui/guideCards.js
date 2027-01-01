import { touch } from '../core/dom.js';
import { icon, portrait } from '../render/icons.js';
import { placePics } from '../render/placePics.js';

/* the tab with teamwork and the valley: a board of short entries, see config/guide.js */
const two = (a, b, middle = '', cls = '') =>
  `<span class="gtwo ${cls}"><img src="${portrait(a)}" alt="">${middle}<img src="${portrait(b)}" alt=""></span>`;

const STAR =
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1l2.6 6.2L21 4.8l-2.400 6.400L23 14l-6.200 1.300L17 22l-5-4.400L7 22l.2-6.700L1 14l4.400-2.800L3 4.800l6.400 2.400z"/></svg>';

/* a small icon beside a number: a picture of render/icons.js or one of these */
const SIGNS = { coin: '<i class="gcoin"></i>', nut: '<i class="nut"></i>', star: STAR };

export const sign = (name) => SIGNS[name] ?? `<img src="${icon[name]}" alt="">`;

const PICS = {
  bond: () => two('fox', 'bear', '<i class="gsilk"></i>'),
  power: () => two('owl', 'coon', STAR),
  revive: () => two('hare', 'otter', '<b class="gplus">+</b>', 'fallen'),
  share: () => two('penguin', 'frog', '<i class="gxp"></i>'),
  acorn: () => '<i class="nut"></i>',
};

const key = (text) =>
  text
    .replace('{press}', touch ? 'tap the button that appears' : 'press <kbd>E</kbd>')
    .replace('{Press}', touch ? 'Tap the button that appears' : 'Press <kbd>E</kbd>');

export const tiles = (list) =>
  `<div class="gtiles">${list.map(([n, text, name]) => `<div><b>${sign(name)}<span>${n}</span></b>${text}</div>`).join('')}</div>`;

/* the same numbers in one line each */
const chips = (list) =>
  `<div class="gchips">${list.map(([n, text, name]) => `<span><b>${sign(name)}<span>${String(n).replace('×', '<i>×</i>')}</span></b>${text}</span>`).join('')}</div>`;

const bars = (list) =>
  list
    ? `<div class="glose">${list
        .map(
          ([text, share, name]) =>
            `<div><span>${sign(name)}${text}</span><b>${share === 1 ? 'all' : Math.round(share * 100) + '%'}</b><span class="gtrack"><i style="width:${share * 100}%"></i></span></div>`,
        )
        .join('')}</div>`
    : '';

const row = (c) =>
  `<article><div class="gpic">${PICS[c.pic]?.() ?? `<img src="${icon['place-' + c.pic] || icon[c.pic]}" alt="">`}</div><div class="gtext"><h4>${c.title}</h4><p>${key(c.text)}</p>${chips(c.tiles)}${bars(c.bars)}</div></article>`;

/* sections: [title, entries of config/guide.js] */
export function openBoard(box, sections) {
  placePics();
  box.innerHTML = `<div class="gboard">${sections
    .map(([title, list]) => `<section><h3>${title}</h3>${list.map(row).join('')}</section>`)
    .join('')}</div>`;
}
