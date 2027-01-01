import * as THREE from 'three';
import { V } from './math.js';
import { gfx, gfxOwn } from './settings.js';
import { now } from './state.js';
import { Fx } from '../effects/Fx.js';
import { DUOS } from '../config/team.js';
import { dress } from '../effects/duoSkin.js';
import { butterfly, clod, puff, sleepZ } from '../effects/heroProps.js';
import { drawGlow } from '../render/glow.js';
import { free, mesh } from '../render/pool.js';
import { look, setLight, shade } from '../render/quality.js';
import { cam, ren, world } from '../render/scene.js';
import { frostFan } from '../weapons/frostFan.js';

/* A browser builds a shader and sends a model to the graphics chip when it draws them for the first time, and the picture stands still meanwhile. So everything that can appear in a run is drawn once behind the loading screen. */

const PROPS = ['arrow', 'axe', 'bomb', 'harpoon', 'rock', 'log', 'bee', 'whip', 'hammer', 'quill', 'twig'];

/* things that are only made during a run. Returns how to take them away again. */
function showcase() {
  const pooled = [
      ...[...PROPS, 'frost', 'mine', 'bubble'].map((k) => Fx.prop(k)),
      ...['s', 'b', 'ring', 'disc', 'col', 'y', 'spike', 'axe'].flatMap((g) => [
        mesh(g, '#ffffff', 1),
        mesh(g, '#ffffff', 0.5),
        mesh(g, '#ffffff', 1, 1),
      ]),
      mesh('wave', '#ffffff'),
      frostFan(),
    ],
    glass = { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false },
    pic = new THREE.CanvasTexture(document.createElement('canvas')),
    flat = new THREE.PlaneGeometry(1, 1),
    /* stand-ins for the beam over a fallen hero, the runes at a chest and the beam of the giant acorn. They stay in memory, because their shaders would be thrown away with them. */
    single = [
      new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ ...glass, map: pic, toneMapped: false })),
      new THREE.Mesh(flat, new THREE.MeshBasicMaterial(glass)),
      puff(),
      clod(),
      sleepZ(),
      butterfly(),
    ],
    arc = Fx.arc();
  pic.colorSpace = THREE.SRGBColorSpace;
  single.forEach((m) => world.add(m));
  for (const add of [0, 1]) Fx.puff(0, 0, 0, { s: 0.1, l: 1, c: '#ffffff', add });
  Fx.lightning([V(0, 0, 0), V(0, 1, 0)]);
  Fx.ribbon([V(0, 0, 0), V(0, 1, 0)], cam.position, [['#ffffff', 0.1, 1]]);
  dress(pooled[0], DUOS[0]);
  Fx.step(0.001, now);
  return () => {
    pooled.forEach(free);
    single.forEach((m) => world.remove(m));
    Fx.dropArc(arc);
    Fx.clear();
  };
}

export function warmUp() {
  drawGlow();
  const tidy = showcase(),
    before = [];
  world.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isSprite && !o.isGroup) return;
    before.push([o, o.visible, o.frustumCulled, o.count]);
    o.visible = true;
    o.frustumCulled = false;
    if (o.isInstancedMesh) o.count = Math.max(1, o.count);
  });
  try {
    if (!gfx) {
      /* automatic may switch to these later. The browser builds them in the background. */
      for (const [lit, shadows] of [
        [true, true],
        [false, true],
        [false, false],
      ]) {
        setLight('lamps' in gfxOwn ? !!gfxOwn.lamps : lit, 'shade' in gfxOwn ? gfxOwn.shade > 0 : shadows);
        ren.compile(world, cam);
      }
    }
    setLight(!!look.lamps, shade.size > 0);
    ren.shadowMap.needsUpdate = true;
    ren.render(world, cam);
  } finally {
    for (const [o, visible, culled, count] of before) {
      o.visible = visible;
      o.frustumCulled = culled;
      if (o.isInstancedMesh) o.count = count;
    }
    tidy();
  }
}
