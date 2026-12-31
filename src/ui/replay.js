import { snd, wakeSound } from '../audio/playback.js';
import { grab } from '../core/controls.js';
import { $, label } from '../core/dom.js';
import { personName } from '../core/format.js';
import { begin } from '../core/run.js';
import { G } from '../core/state.js';
import { Net } from '../net/Net.js';
import { num } from '../net/validate.js';
import { mates } from '../systems/team.js';
import { teamFrom } from './lobby.js';
import { listOf, setLastRun } from './ready.js';
import { newSeed } from '../world/activeMap.js';

/* another match with the same heroes and difficulty. Online both have to want it; then the host starts it and the guest follows. */
export const replayOnline = () => G.mode === 'host' || G.mode === 'guest';

/* who is still at the end of the same run: for the host the guests, for a guest only the host counts */
const replayMates = () =>
  !Net.room
    ? []
    : G.mode === 'host'
      ? Net.guests()
          .filter((q) => !q.p.lobby && q.p.run === G.run)
          .map((q) => ({ peer: q.peer, ag: q.p.ag === 1, p: G.players.find((p) => p.peer === q.peer) }))
          .filter((q) => q.p)
      : [Net.other()]
          .filter((o) => o && !o.lobby && o.run === G.run)
          .map((o) => ({ ag: o.ag === 1, p: G.players[0] }));

export function replayText() {
  const b = $('replay'),
    online = replayOnline(),
    L = online ? replayMates() : [],
    name = (q) => personName(q.p),
    yes = L.filter((q) => q.ag);
  let t = 'Play again',
    off = performance.now() - G.overAt < 1150;
  if (G.starting) {
    t = 'Starting…';
    off = true;
  } else if (online && !L.length) {
    t =
      mates().length > 1
        ? G.mode === 'guest'
          ? 'The host is gone'
          : 'The others are gone'
        : `${personName(mates()[0])} is gone`;
    off = true;
  } else if (online && G.again) {
    const wait = L.filter((q) => !q.ag);
    t =
      wait.length === 1 && mates().length === 1 ? `Waiting for ${name(wait[0])}…` : 'Waiting for the others…';
  } else if (yes.length) t = `Play again: ${listOf(yes.map(name))} ${yes.length > 1 ? 'are' : 'is'} ready`;
  label('replay', t);
  b.classList.toggle('long', t.length > 14);
  if (b.disabled !== off) b.disabled = off;
}

function replay(run, team, seat) {
  const H = G,
    { mode, hard: tough, easy: soft } = G;
  team ||= mates().map((p) => p.id);
  G.starting = 1;
  replayText();
  $('load').textContent = 'Growing the forest…';
  $('load').hidden = false;
  setTimeout(() => {
    $('load').hidden = true;
    if (G !== H) return;
    setLastRun(H.run);
    begin(mode, team, run || newSeed(), tough, soft, seat);
    grab();
  }, 60); /* first the note, then the work */
}

export function replayStep() {
  if (!G?.over || G.starting) return;
  replayText();
  if (!replayOnline() || !G.again) return;
  if (G.mode === 'host') {
    const L = replayMates();
    if (L.length && L.every((q) => q.ag))
      replay(
        0,
        L.map((q) => ({ id: q.p.id, peer: q.peer })),
      );
    return;
  }
  const o = Net.room && Net.other();
  if (!o || o.go !== 1 || o.lobby || o.run === G.run || !num(o.run, 0, 1e9) || !Array.isArray(o.to)) return;
  const seat = o.to.indexOf(Net.mine()) + 1,
    T = seat && teamFrom(o, seat);
  if (T) replay(num(o.run, 0, 1e9), T, seat);
}

/* event listeners and first texts, called once by main.js */
export function initReplay() {
  $('replay').onclick = () => {
    if (!G?.over || G.starting) return;
    wakeSound();
    if (!replayOnline()) {
      replay();
      return;
    }
    G.again = G.again ? 0 : 1;
    snd('tick');
    replayStep();
  };
}
