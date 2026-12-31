import { Sound } from './Sound.js';
import { snd } from './playback.js';
import { $ } from '../core/dom.js';
import { G, me, now } from '../core/state.js';
import { deck } from '../ui/deck.js';
import { map } from '../world/activeMap.js';

/* tells the music what is going on */
let sceneT = 0;

export function soundScene() {
  if (now - sceneT < 0.12 && now >= sceneT) return;
  sceneT = now;
  if (!G || G.over) {
    Sound.scene({ mood: 'menu', heat: 0, water: 0 });
    return;
  }
  let n = 0;
  for (const f of G.foes) if (!f.d.core && Math.hypot(f.x - me.x, f.z - me.z) < 24) n += f.d.elite ? 6 : 1;
  let w = 0;
  for (let k = 0; k < 8; k++)
    for (const r of [2, 7, 13])
      if (map.tileAt(me.x + Math.sin(k * 0.785) * r, me.z + Math.cos(k * 0.785) * r)?.river)
        w = Math.max(w, 1 - r / 17);
  if (G.boss && !G.roared) {
    G.roared = 1;
    snd('roar');
  }
  soundScene.n = n > 5 ? now : soundScene.n || -99;
  Sound.scene({
    mood: G.boss ? 'boss' : n > 5 || now - soundScene.n < 7 ? 'fight' : 'calm',
    heat: Math.min(1, n / 32),
    water: w,
    hush: !!deck || !$('stop').hidden || G.hold,
  });
}
