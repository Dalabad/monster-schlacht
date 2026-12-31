import { SLOTS } from '../config/progress.js';
import {
  adopt,
  best,
  bestEasy,
  bestHard,
  changed,
  setAcorns,
  setBanSlots,
  setBans,
  setBest,
  setBestEasy,
  setBestHard,
  setChanged,
  setNick,
  setSlots,
  setSlotsOff,
  settings,
  store,
} from '../core/settings.js';
import { Board } from './Board.js';
import { Own } from './Own.js';
import { num } from './validate.js';

/* own server: whichever is newer counts, this device's settings or the server's; the best times are joined */
export async function meetServer() {
  if (!Own.on() || Own.loaded) return;
  const o = await Own.load();
  if (o && o.at >= changed) {
    adopt(o);
    store();
    if (
      best > num(o.best, 0, 1e5) ||
      bestHard > num(o.bestHard, 0, 1e5) ||
      bestEasy > num(o.bestEasy, 0, 1e5)
    )
      Own.push(settings());
  } else {
    if (o) {
      setBest(Math.max(best, num(o.best, 0, 1e5)));
      setBestHard(Math.max(bestHard, num(o.bestHard, 0, 1e5)));
      setBestEasy(Math.max(bestEasy, num(o.bestEasy, 0, 1e5)));
    }
    setChanged(changed || Date.now());
    Own.push(settings());
  }
}

export async function otherPlayer(code) {
  /* → what to tell */ if (!Own.valid(code)) return 'The code has 16 letters and numbers.';
  if (code === Own.code) return 'This device already uses this code.';
  let p;
  try {
    p = await Own.ask('GET', null, code);
  } catch (e) {
    return 'The server does not answer. Try again in a moment.';
  }
  if (!p) return 'No player has this code.';
  clearTimeout(Own.timer);
  Own.next = null;
  Own.code = code;
  Own.id = Board.id = p.id;
  Own.loaded = true;
  Own.remember();
  try {
    localStorage.setItem(Board.KEY, JSON.stringify(Board.merge(p.runs)));
  } catch (e) {}
  setBest(setBestHard(setBestEasy(0)));
  setSlots(SLOTS);
  setSlotsOff(0);
  setBanSlots(0);
  setBans([]);
  setAcorns(0);
  setNick(Board.nick(p.name));
  if (p.settings?.at) adopt(p.settings);
  store();
  return '';
}
