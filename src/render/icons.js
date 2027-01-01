import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ENEMIES } from '../config/enemies.js';
import { ICONS } from '../config/icons.js';
import { PLACE_LOOK } from '../config/places.js';
import { STATS } from '../config/upgrades.js';
import { PI, V } from '../core/math.js';
import { G } from '../core/state.js';
import { Fx } from '../effects/Fx.js';
import { dropHero, makeHero, pose } from '../entities/heroModel.js';
import { raw } from './colors.js';
import { foeGeo } from './foeMesh.js';
import { ren } from './scene.js';
import { upgradeModels } from './upgradeModels.js';

/* card pictures: photographs of the 3D models, taken once at the start */
export const icon = {};

/* size: width and height of the pictures. They are drawn twice as large, for smooth edges. */
export function studio(size = 128) {
  const N = size * 2,
    rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType }) /* amounts of light */,
    out = new THREE.WebGLRenderTarget(N, N) /* screen colours */,
    develop = new OutputPass() /* tone mapping and colours as on the screen */,
    sc = new THREE.Scene(),
    cm = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20),
    buf = new Uint8Array(N * N * 4),
    key = new THREE.DirectionalLight(raw('#fff2e0'), 0.85 * PI);
  key.position.set(2, 4, 5);
  sc.add(new THREE.HemisphereLight(raw('#e0f4ff'), raw('#6a5a80'), 0.75 * PI), key);
  cm.position.set(0, 0, 8);
  const old = new THREE.Color();
  ren.getClearColor(old);
  const oa = ren.getClearAlpha();
  ren.setClearColor('#000000', 0);
  const shot = (id, g, m, rx, ry, rz, bust) => {
    const o = g.isObject3D ? g : new THREE.Mesh(g, m),
      p = new THREE.Group();
    o.rotation.set(rx, ry, rz);
    p.add(o);
    sc.add(p);
    p.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o),
      c = b.getCenter(V(0, 0, 0)),
      z = b.getSize(V(0, 0, 0));
    p.position.set(-c.x, -c.y, -c.z);
    p.updateMatrixWorld(true);
    const h = bust ? z.y * 0.29 : Math.max(z.x, z.y) * 0.54;
    if (bust) {
      p.position.y = h * 0.96 - b.max.y;
      p.updateMatrixWorld(true);
    }
    cm.left = cm.bottom = -h;
    cm.right = cm.top = h;
    cm.updateProjectionMatrix();
    ren.setRenderTarget(rt);
    ren.clear();
    ren.render(sc, cm);
    develop.render(ren, out, rt);
    ren.readRenderTargetPixels(out, 0, 0, N, N, buf);
    sc.remove(p);
    const cv = document.createElement('canvas'),
      x = cv.getContext('2d'),
      im = x.createImageData(N, N);
    cv.width = cv.height = N;
    for (let y = 0; y < N; y++) im.data.set(buf.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4);
    x.putImageData(im, 0, 0);
    const sm = document.createElement('canvas');
    sm.width = sm.height = size;
    const q = sm.getContext('2d');
    q.imageSmoothingQuality = 'high';
    q.drawImage(cv, 0, 0, size, size);
    icon[id] = sm.toDataURL();
    return sm;
  };
  return {
    shot,
    done() {
      ren.setRenderTarget(null);
      ren.setClearColor(old, oa);
      rt.dispose();
      out.dispose();
      develop.dispose();
    },
  };
}

/* a hero's portrait, photographed when first needed. whole: from head to foot and larger, for "My stats" */
export function portrait(id, whole = false) {
  const k = (whole ? 'whole-' : 'hero-') + id;
  if (!icon[k]) {
    const h = makeHero(id, 1),
      st = studio(whole ? 512 : 128);
    for (let i = 0; i < 12; i++) pose(h, 'idle', 0.1);
    st.shot(k, h.root, null, 0, 0.42, 0, !whole);
    st.done();
    dropHero(h);
  }
  return icon[k];
}

/* pictures that may come a moment later: one is taken at a time, so that a page with many of them opens at once. Not during a run, it would stutter. */
const NOPIC = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  wantPic = [];

let picT = 0,
  foeMat = null;

export function photo(k) {
  if (!icon[k] && !wantPic.includes(k)) wantPic.push(k);
  if (wantPic.length && !picT) picT = setTimeout(nextPic, 30);
  return `<img${icon[k] ? '' : ` data-pic="${k}"`} src="${icon[k] || NOPIC}" alt="">`;
}

function nextPic() {
  picT = 0;
  if (G && !G.over) {
    picT = setTimeout(nextPic, 1000);
    return;
  }
  const k = wantPic.shift();
  if (!k) return;
  if (!icon[k]) {
    if (k.startsWith('hero-')) portrait(k.slice(5));
    else if (k.startsWith('whole-')) portrait(k.slice(6), true);
    else {
      const m = ENEMIES.find((e) => 'foe-' + e.id === k)?.m;
      if (m) {
        const g = foeGeo(m),
          st = studio();
        st.shot(k, g, foeMat, 0.12, 0.4, 0);
        st.done();
        g.dispose();
      }
    }
  }
  for (const i of document.querySelectorAll(`img[data-pic="${k}"]`)) {
    i.src = icon[k] || NOPIC;
    i.removeAttribute('data-pic');
  }
  if (wantPic.length) picT = setTimeout(nextPic, 20);
}

/* pictures of these monsters at once, for what has to be shown during a run */
export function foePics(list) {
  if (!list.length) return;
  const { shot, done } = studio();
  for (const e of list) {
    const g = foeGeo(e.m);
    shot('foe-' + e.id, g, foeMat, 0.12, 0.4, 0);
    g.dispose();
  }
  done();
}

export function takeIcons(fm) {
  foeMat = fm;
  const { shot, done } = studio();
  for (const [id, k, x, y, z] of [
    ['bow', 'arrow', 0.5, 1.2, 0.6],
    ['axe', 'axe', 1.2, 0, 1],
    ['cannon', 'bomb', 0.3, 0.4, -0.3],
    ['bubble', 'harpoon', 0.5, 1.2, 0.6],
    ['rock', 'rock', 0.4, 0.5, 0.2],
    ['log', 'log', 0.35, 0.5, 0.2],
    ['bees', 'bee', 0.45, 0.8, 0],
    ['whip', 'whip', 0.1, 0.45, -0.2],
    ['hammer', 'hammer', 0.35, 0.85, -0.6],
    ['quill', 'quill', 0.5, 1.2, 0.6],
    ['twig', 'twig', 1.15, 0.2, 0.5],
    ['frost', 'frost', 0.25, 0.9, 0.15],
    ['mine', 'mine', 0.55, 0.3, 0],
  ]) {
    const m = Fx.prop(k);
    shot(id, m.geometry, m.material, x, y, z);
    Fx.drop(m);
  }
  for (const k in ICONS) if (!STATS[k]) shot(k, foeGeo(ICONS[k]), fm, k === 'soup' ? 0.6 : 0.15, 0.35, 0);
  shot('trader', foeGeo(PLACE_LOOK.shop.slice(16, 24)), fm, 0.08, 0.3, 0, true);
  {
    const l = upgradeModels();
    for (const k in l) {
      shot(k, l[k], null, 0.15, k === 'speed' ? -0.3 : 0.35, 0);
      l[k].traverse((o) => {
        if (o.isMesh && !o.userData.keep) o.geometry.dispose();
      });
    }
  }
  done();
}
