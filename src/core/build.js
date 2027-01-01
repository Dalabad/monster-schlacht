import * as THREE from 'three';
import { DROPS } from '../config/drops.js';
import { ENEMIES } from '../config/enemies.js';
import { $, touch } from './dom.js';
import { PI } from './math.js';
import { Fx } from '../effects/Fx.js';
import { buildBonds } from '../effects/bond.js';
import { raw } from '../render/colors.js';
import { MAXF, foeFar, foeGeo, foeMaterial, foeMesh, partFar } from '../render/foeMesh.js';
import { dropGeos, dropMesh, gemEdge, gemGlow, gemMesh, gemMeshes, glowMesh } from '../render/gemMesh.js';
import { takeIcons } from '../render/icons.js';
import { dropPics } from '../render/placePics.js';
import { geo, mat } from '../render/pool.js';
import { gfxLevel, look } from '../render/quality.js';
import { envLight, lamps, ren, setRen, setSun, setWorld, sun, world } from '../render/scene.js';
import { newSeed, plant } from '../world/activeMap.js';
import { SKY } from '../world/palette.js';
import { buildArrow } from '../world/placeView.js';
import { setPlaceMat } from '../world/places.js';
import { skyDome } from '../world/sky.js';

/* pause: is awaited between the parts, so that the loading screen can show how far it is */
export async function build(pause, seed = newSeed()) {
  gfxLevel();
  setRen(
    new THREE.WebGLRenderer({
      canvas: $('c'),
      antialias: !!look.smooth,
      powerPreference: 'high-performance',
    }),
  );
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = THREE.PCFShadowMap;
  ren.toneMapping = THREE.ACESFilmicToneMapping;
  ren.toneMappingExposure = 1.12;
  envLight();
  setWorld(new THREE.Scene());
  world.fog = new THREE.Fog(SKY.haze, 40, 190);
  world.sky = skyDome();
  world.sky.traverse((o) => {
    if (o.material) o.material.toneMapped = false;
  });
  world.sky.rotation.y = -1.33;
  /* the painted sun stands where the light comes from */ world.add(
    world.sky,
    (world.air = new THREE.HemisphereLight(raw('#a9d4ff'), raw('#7a6a72'), 0.62 * PI)),
  );
  setSun(new THREE.DirectionalLight(raw('#ffd2a0'), 2 * PI));
  if (!touch)
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight('#ffffff', 0, 12, 0.45);
      world.add(l);
      lamps.push(l);
    } /* nests, shrines and stalls light their surroundings */
  sun.castShadow = true;
  sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
  const s = sun.shadow.camera;
  s.left = s.bottom = -34;
  s.right = s.top = 34;
  s.near = 1;
  s.far = 220;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.06;
  world.add(sun, sun.target);
  await pause(0.15);
  const fm = setPlaceMat(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const foeMat = foeMaterial();
  ENEMIES.forEach((e, i) => {
    const n = e.elite || e.boss || e.core ? 8 : MAXF,
      g = foeGeo(e.m),
      m = new THREE.InstancedMesh(g, foeMat, n);
    g.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
    m.castShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    world.add(m);
    foeMesh[i] = m;
    g.computeBoundingBox();
    m.userData.top = g.boundingBox.max.y;
    if (n < MAXF) return;
    const h = foeGeo(
        e.m.filter((p) => p[5] * p[6] * p[7] > 0.0012 && Math.max(p[5], p[6], p[7]) > 0.1),
        partFar,
      ),
      w = new THREE.InstancedMesh(h, foeMat, n);
    h.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
    w.castShadow = true;
    w.frustumCulled = false;
    w.count = 0;
    world.add(w);
    foeFar[i] = w;
    w.userData.top = m.userData.top;
  });
  gemMeshes();
  dropGeos().forEach((g, i) => {
    dropMesh[i] = new THREE.InstancedMesh(g, fm, 24);
    dropMesh[i].castShadow = true;
    glowMesh[i] = new THREE.InstancedMesh(geo.disc, mat(DROPS[i].c, 0.45), 24);
  });
  for (const m of [gemMesh, gemEdge, gemGlow, ...dropMesh, ...glowMesh]) {
    m.frustumCulled = false;
    m.count = 0;
    world.add(m);
  }
  buildBonds();
  buildArrow();
  await pause(0.3);
  plant(seed);
  await pause(0.5);
  Fx.init(world, touch);
  takeIcons(fm);
  dropPics();
  geo.wave = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
}
