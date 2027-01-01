import { touch } from '../core/dom.js';
import { icon, portrait } from '../render/icons.js';
import { placePics } from '../render/placePics.js';

/* the tabs of the guide that consist of cards, see config/guide.js */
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
  list?.length
    ? `<div class="gtiles">${list.map(([n, text, name]) => `<div><b>${sign(name)}<span>${n}</span></b>${text}</div>`).join('')}</div>`
    : '';

const formula = ({ formula: parts, formulaTitle }) =>
  parts
    ? `<div class="gformula"><small>${formulaTitle}</small><div>${parts.map((p) => (Array.isArray(p) ? `<span><b>${sign(p[2])}${p[0]}</b>${p[1]}</span>` : `<i>${p}</i>`)).join('')}</div></div>`
    : '';

const bars = ({ bars, barTitle }) =>
  bars
    ? `<div class="gbars"><small>${barTitle}</small>${bars
        .map(
          ([text, share, name]) =>
            `<span>${sign(name)}${text}</span><span class="gtrack"><i style="width:${share * 100}%"></i></span><b>${share === 1 ? 'All' : Math.round(share * 100) + '%'}</b>`,
        )
        .join('')}</div>`
    : '';

export function cards(list) {
  placePics();
  return `<div class="gcards">${list
    .map(
      (c) =>
        `<article class="gcard${c.small ? ' small' : ''}"><div class="gpic">${PICS[c.pic]?.() ?? `<img src="${icon['place-' + c.pic] || icon[c.pic]}" alt="">`}</div><div class="gtext"><h3>${c.title}</h3><p>${key(c.text)}</p>${formula(c)}${tiles(c.tiles)}${bars(c)}</div></article>`,
    )
    .join('')}</div>`;
}
