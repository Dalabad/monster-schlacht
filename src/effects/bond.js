import * as THREE from 'three';
import { calm, touch } from '../core/dom.js';
import { V, clamp } from '../core/math.js';
import { now } from '../core/state.js';
import { Fx } from './Fx.js';
import { BITES, GLINT, GLOW, silk } from './bondShader.js';
import { raw } from '../render/colors.js';
import { world } from '../render/scene.js';

/* The magic bond between two heroes who are close. It is calculated on the graphics chip; here are only its two ends, its colours and what happens to it. */

const BONDS = 4, // three can exist at the same time, one more may still fade out
  STEPS = 56,
  MINT = '#5dffd8',
  bonds = [];

function ribbonShape() {
  const p = [],
    ix = [];
  for (let i = 0; i <= STEPS; i++) {
    p.push(i / STEPS, -1, 0, i / STEPS, 1, 0);
    if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  return g;
}

function glintShape(n) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setAttribute(
    'seed',
    new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, Math.random), 4),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = n;
  return g;
}

/* called once while the world is built */
export function buildBonds() {
  const long = ribbonShape(),
    stars = glintShape(touch ? 22 : 44),
    threads = silk(touch ? 11 : 18);
  for (let i = 0; i < BONDS; i++) {
    const u = {
        t: { value: 0 },
        L: { value: 1 },
        S: { value: 1 },
        P: { value: -1 },
        on: { value: 0 },
        A: { value: V(0, 0, 0) },
        Z: { value: V(1, 0, 0) },
        mint: { value: raw(MINT) },
        ca: { value: raw(MINT) },
        cz: { value: raw(MINT) },
        bite: { value: Array.from({ length: BITES }, () => new THREE.Vector3()) },
      },
      parts = [
        [long, GLOW],
        [long, threads],
        [stars, GLINT],
      ].map(([shape, code], j) => {
        /* the colour is added, and what is behind it gets a little darker */
        const m = new THREE.Mesh(
          shape,
          new THREE.ShaderMaterial({
            ...code,
            uniforms: u,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
          }),
        );
        m.frustumCulled = false;
        m.visible = false;
        m.renderOrder = 5 + j;
        world.add(m);
        return m;
      });
    bonds.push({ a: null, b: null, on: 0, held: false, u, parts });
  }
}

const show = (o, yes) => o.parts.forEach((m) => (m.visible = yes));

export function clearBonds() {
  for (const o of bonds) {
    o.a = o.b = null;
    o.on = 0;
    show(o, false);
  }
}

/* the bond of these two heroes, or a free one that starts to appear */
export function holdBond(a, b) {
  let o = bonds.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  if (!o) {
    o = bonds.find((x) => !x.a);
    if (!o) return null;
    Object.assign(o, { a, b, on: 0, flash: 0, way: 1 });
    for (const k of ['ca', 'cz']) o.u[k].value.copy(o.u.mint.value);
    for (const v of o.u.bite.value) v.y = 0;
  }
  o.held = true;
  return o;
}

/* a flash that runs from one hero to the other; way: 1 from a to b, -1 back. The one before has to arrive first. */
export function flashBond(o, way) {
  if (o.flash > 0) return;
  o.flash = 1;
  o.way = way;
}

/* strong, clear colours: the pale ones of some duos would look like plain white */
const hsl = {},
  clear = {},
  strong = (c) =>
    (clear[c] ||= (() => {
      const q = raw(c).getHSL(hsl, THREE.LinearSRGBColorSpace);
      return raw(c).setHSL(q.h, Math.max(q.s, 0.9), Math.min(q.l, 0.68), THREE.LinearSRGBColorSpace);
    })());

/* the colours at both ends, or null for a bond without a duo on that side */
export function tintBond(o, ca, cz, dt) {
  const k = Math.min(1, dt * 4);
  o.u.ca.value.lerp(ca ? strong(ca) : o.u.mint.value, k);
  o.u.cz.value.lerp(cz ? strong(cz) : o.u.mint.value, k);
}

/* places: where monsters touch the bond now, from 0 to 1, and how wide they are. Each one keeps its burn for a moment. */
export function burnBond(o, places, dt) {
  const l = o.u.bite.value,
    used = new Set();
  for (const [k, r] of places) {
    const v =
      l.find((x) => !used.has(x) && x.y > 0 && Math.abs(x.x - k) * o.u.L.value < 1) ||
      l.find((x) => !used.has(x) && x.y <= 0);
    if (!v) continue;
    used.add(v);
    v.x = k;
    v.z = r;
    v.y = Math.min(1, v.y + dt * 9);
  }
  for (const v of l) if (!used.has(v)) v.y = Math.max(0, v.y - dt * 3.5);
}

const spot = V(0, 0, 0);

export const onBond = (o, k) =>
  spot.lerpVectors(o.u.A.value, o.u.Z.value, k).setY(spot.y + 0.48 * k * (1 - k));

/* sparks and smoke where the bond enters and leaves a monster. Its middle is hidden inside the body. */
function sizzle(o, dt) {
  for (const { x, y, z } of o.u.bite.value)
    for (const side of y > 0.2 ? [-1, 1] : []) {
      const q = onBond(o, clamp(x + (side * (z + 0.1)) / o.u.L.value, 0, 1));
      Fx.many(dt * 36 * y, () =>
        Fx.puff(q.x + Fx.any(0.2), q.y + Fx.any(0.2), q.z + Fx.any(0.2), {
          v: [Fx.any(4.5), 1 + Math.random() * 3.5, Fx.any(4.5)],
          s: 0.34,
          e: 0.05,
          l: 0.2 + Math.random() * 0.25,
          c: '#fff0c0',
          c2: '#ff5a1e',
          k: 2,
          add: 1,
          g: 11,
          d: 1,
        }),
      );
      Fx.many(dt * 6 * y, () =>
        Fx.puff(q.x, q.y, q.z, {
          v: [Fx.any(0.4), 1.1, Fx.any(0.4)],
          s: 0.4,
          e: 1.1,
          l: 0.6,
          c: '#ffd9c0',
          c2: '#8d8a99',
          a: 0.3,
          d: 1,
        }),
      );
    }
}

/* after all bonds of this frame are held */
export function drawBonds(dt) {
  for (const o of bonds) {
    if (!o.a) continue;
    o.on = clamp(o.on + (o.held ? dt * 4 : -dt * 4), 0, 1);
    o.held = false;
    const { a, b, u } = o,
      far = Math.hypot(a.x - b.x, a.z - b.z);
    if (!o.on) {
      o.a = o.b = null;
      show(o, false);
      continue;
    }
    /* it starts at the edge of the body, not inside it */
    u.A.value.set(a.x, a.y + 1.05, a.z);
    u.Z.value.set(b.x, b.y + 1.05, b.z);
    const gap = Math.min(0.45 / (u.A.value.distanceTo(u.Z.value) || 1), 0.4);
    spot.copy(u.A.value);
    u.A.value.lerp(u.Z.value, gap);
    u.Z.value.lerp(spot, gap / (1 - gap));
    u.L.value = u.A.value.distanceTo(u.Z.value);
    u.S.value = 1 - 0.75 * clamp((far - 7) / 8, 0, 1) ** 1.5;
    u.on.value = o.on;
    u.t.value = calm ? now * 0.3 : now;
    o.flash = Math.max(0, o.flash - dt / 0.55);
    u.P.value = o.flash && !calm ? (o.way > 0 ? 1 - o.flash : o.flash) : -1;
    show(o, far > 1.5);
    if (far > 1.5) sizzle(o, dt);
  }
}
