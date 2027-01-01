import { cleanDetails } from '../config/graphics.js';
import { KEY } from './constants.js';
import { Sound } from '../audio/Sound.js';
import { HERO_STATS } from '../config/heroes.js';
import { BAN_COST, SLOTS } from '../config/progress.js';
import { MAX_WEAPONS, STATS } from '../config/upgrades.js';
import { WEAPONS } from '../config/weapons.js';
import { Board } from '../net/Board.js';
import { Own } from '../net/Own.js';
import { num } from '../net/validate.js';
import { gfxLevel } from '../render/quality.js';
import { ren } from '../render/scene.js';
import { addToBook, book } from '../systems/monsterBook.js';
import { setTot, tot } from '../systems/tally.js';

export let hero = 'coon',
  best = 0,
  bestHard = 0,
  bestEasy = 0,
  hard = false,
  easy = false,
  slots = SLOTS,
  slotsOff = 0,
  banSlots = 0,
  bans = [],
  acorns = 0,
  nick = '',
  loud = { fx: 0.7, wep: 0.6, mus: 0.5 },
  muted = false,
  autoCam = false,
  autoHop = false,
  showFps = false,
  showCounts = false; // nests, chests and so on below the small map

export const cleanBans = (l) =>
  Array.isArray(l)
    ? [...new Set(l)]
        .filter((k) => typeof k === 'string' && (Object.hasOwn(WEAPONS, k) || Object.hasOwn(STATS, k)))
        .slice(0, BAN_COST.length)
    : [];

export let gfx = 0,
  gfxOwn = {}, // details of the graphics that the player chose apart from the level
  runLogs = true,
  changed = 0;

export const adopt = (o) => {
  changed = num(o.at, 0, 1e14);
  if (HERO_STATS[o.hero]) hero = o.hero;
  best = Math.max(best, num(o.best, 0, 1e5));
  bestHard = Math.max(bestHard, num(o.bestHard, 0, 1e5));
  bestEasy = Math.max(bestEasy, num(o.bestEasy, 0, 1e5));
  hard = o.hard === true;
  easy = !hard && o.easy === true;
  nick = Board.nick(o.nick);
  slots = Math.floor(num(o.slots, SLOTS, MAX_WEAPONS, SLOTS));
  slotsOff = Math.floor(num(o.slotsOff, 0, 255));
  banSlots = Math.floor(num(o.banSlots, 0, BAN_COST.length));
  bans = cleanBans(o.bans).slice(0, banSlots);
  acorns = Math.floor(num(o.acorns, 0, 1e6));
  muted = !!o.muted;
  loud = { fx: num(o.fx, 0, 1, 0.7), wep: num(o.wep, 0, 1, 0.6), mus: num(o.music, 0, 1, 0.5) };
  Sound.set({ ...loud, off: muted });
  autoCam = o.follow === true;
  autoHop = o.hop === true;
  showFps = o.fps === true;
  showCounts = o.counts === true;
  gfx = Math.floor(num(o.gfx, 0, 4));
  gfxOwn = cleanDetails(o.gfxOwn);
  runLogs = o.logs !== false;
  setTot(o.tot && typeof o.tot === 'object' ? o.tot : {});
  addToBook(o.book);
  if (ren) gfxLevel();
};

export const settings = () => ({
  at: changed,
  hero,
  best,
  bestHard,
  bestEasy,
  hard,
  easy,
  slots,
  slotsOff,
  banSlots,
  bans,
  acorns,
  nick,
  muted,
  fx: loud.fx,
  wep: loud.wep,
  music: loud.mus,
  follow: autoCam,
  hop: autoHop,
  fps: showFps,
  counts: showCounts,
  gfx,
  gfxOwn,
  logs: runLogs,
  tot,
  book,
});

export const keep = () => {
    changed = Date.now();
    store();
    Own.push(settings());
  },
  store = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings()));
    } catch (e) {}
  };

export function setHero(value) {
  return (hero = value);
}

export function setBest(value) {
  return (best = value);
}

export function setBestHard(value) {
  return (bestHard = value);
}

export function setBestEasy(value) {
  return (bestEasy = value);
}

export function setHard(value) {
  return (hard = value);
}

export function setEasy(value) {
  return (easy = value);
}

export function setSlots(value) {
  return (slots = value);
}

export function setSlotsOff(value) {
  return (slotsOff = value);
}

export function setBanSlots(value) {
  return (banSlots = value);
}

export function setBans(value) {
  return (bans = value);
}

export function setAcorns(value) {
  return (acorns = value);
}

export function setNick(value) {
  return (nick = value);
}

export function setMuted(value) {
  return (muted = value);
}

export function setAutoCam(value) {
  return (autoCam = value);
}

export function setAutoHop(value) {
  return (autoHop = value);
}

export function setShowFps(value) {
  return (showFps = value);
}

export function setShowCounts(value) {
  return (showCounts = value);
}

export function setGfx(value) {
  return (gfx = value);
}

export function setGfxOwn(value) {
  return (gfxOwn = value);
}

export function setRunLogs(value) {
  return (runLogs = value);
}

export function setChanged(value) {
  return (changed = value);
}

/* event listeners and first texts, called once by main.js */
export function initSettings() {
  try {
    adopt(JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch (e) {}
}
