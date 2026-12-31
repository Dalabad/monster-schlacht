import { keys, setYaw, yaw } from './core/controls.js';
import { begin, finish, toMenu } from './core/run.js';
import { hero, setAcorns, setSlots } from './core/settings.js';
import { G, me, now, setNow } from './core/state.js';
import { step } from './core/step.js';
import { addFoe } from './entities/foes.js';
import { icon } from './render/icons.js';
import { ren, world } from './render/scene.js';
import { harm } from './systems/health.js';
import { choose, deck } from './ui/deck.js';
import { drawDeck } from './ui/deckView.js';
import { drawSlots, stage } from './ui/menu.js';
import { map, mapSeed, plant } from './world/activeMap.js';

/** Lets the browser tests look into a run and move the time forward. The game itself never uses window.game. */
export function exposeTestHooks() {
  window.game = {
    stage,
    keys,
    icon,
    begin,
    choose,
    plant,
    toMenu,
    harm,
    finish,
    addFoe,
    redraw: () => drawDeck(true),
    step(times, dt = 0.033) {
      for (let i = 0; i < times && G; i++) {
        setNow(now + dt);
        step(dt);
      }
    },
    get G() {
      return G;
    },
    get me() {
      return me;
    },
    get deck() {
      return deck;
    },
    get map() {
      return map;
    },
    get seed() {
      return mapSeed;
    },
    get hero() {
      return hero;
    },
    get info() {
      return { ...ren.info.memory, scene: world.children.length };
    },
    get yaw() {
      return yaw;
    },
    set yaw(value) {
      setYaw(value);
    },
    set slots(value) {
      setSlots(value);
      drawSlots();
    },
    set acorns(value) {
      setAcorns(value);
    },
  };
}
