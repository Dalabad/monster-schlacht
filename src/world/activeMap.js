import { R } from '../core/math.js';
import { raw } from '../render/colors.js';
import { sun, world } from '../render/scene.js';
import { castOf } from '../systems/cast.js';
import { mapPic, setMapPic } from '../ui/minimap.js';
import { bell, buildBell, setBell } from './bossBell.js';
import { makeMap } from './createMap.js';
import { SKY, look, setLook } from './palette.js';
import { buildPlaces, marks, setMarks } from './places.js';
import { skyDome } from './sky.js';

export let mapSeed = 0,
  fresh = false;

export let map;

export const newSeed = () => Math.floor(R() * 1e9) + 1;

/* grow the map for a seed; the old one is thrown away. run: the number of the run, which decides what lives in the nests */
export function plant(seed, to = 0, run = seed) {
  const cast = castOf(run);
  if (to !== look) {
    setLook(to);
    world.fog.color.set(SKY.haze);
    sun.color.copy(raw(SKY.sun));
    world.air.color.copy(raw(SKY.air));
    world.air.groundColor.copy(raw(SKY.soil));
    const d = skyDome(),
      a = world.sky.material,
      b = d.material;
    a.map.dispose();
    a.map = b.map;
    a.needsUpdate = true;
    d.geometry.dispose();
    b.dispose();
  }
  if (bell) {
    world.remove(bell.root);
    for (const m of [bell.ring, bell.fill]) world.remove(m);
    setBell(null);
  }
  if (map) {
    world.remove(map.group);
    map.dispose();
    for (const [, o] of marks)
      for (const m of [o.m, o.m2, o.ring, o.fill, o.col, o.box?.root, o.box?.rest]) if (m) world.remove(m);
    for (const o of map.places.magnet) o.ring?.geometry.dispose();
    for (const p of map.peaks) world.remove(p.box.root, p.box.rest);
    setMarks([]);
  }
  for (let s = seed, n = 0; !(map = makeMap(380, 24, true, s, cast)); s++)
    if (++n > 60) throw Error('no map');
  mapSeed = seed;
  fresh = true;
  map.group.traverse((o) => {
    if (o.material?.isMeshBasicMaterial) o.material.toneMapped = false;
  });
  world.add(map.group);
  setMapPic(mapPic || document.createElement('canvas'));
  mapPic.width = mapPic.height = 1100;
  map.chart(mapPic);
  buildPlaces();
  buildBell();
}

export function setFresh(value) {
  return (fresh = value);
}
