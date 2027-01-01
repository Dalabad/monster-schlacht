import * as THREE from 'three';
import { G, me, now } from '../core/state.js';
import { foeFar, foeMesh } from './foeMesh.js';
import { dropMesh, gemCol, gemEdge, gemGlow, gemMesh, gemTier, glowMesh } from './gemMesh.js';
import { liftOf } from '../systems/foeSkills.js';
import { look } from './quality.js';
import { cam } from './scene.js';
import { veil } from './seeThrough.js';
import { map } from '../world/activeMap.js';

/* ---------- drawing ---------- */
const mtx = new THREE.Matrix4(),
  qt = new THREE.Quaternion(),
  eu = new THREE.Euler();
export const pv = new THREE.Vector3();
const sv = new THREE.Vector3(),
  BALL = 0.75; // height of the middle of a rolling model

export function drawFoes() {
  const lod = look.lod;
  [...foeMesh, ...foeFar].forEach((m) => m && (m.count = 0));
  for (const f of G.foes) {
    const m =
      foeFar[f.k] && (f.x - cam.position.x) ** 2 + (f.z - cam.position.z) ** 2 > lod * lod
        ? foeFar[f.k]
        : foeMesh[f.k];
    if (f.dead || m.count >= m.instanceMatrix.count) continue;
    const hop = f.d.core
        ? 0
        : f.d.boss
          ? Math.abs(Math.sin(f.t * 2)) * 0.3
          : Math.abs(Math.sin(f.t * (f.d.fly ? 2.4 : 8))),
      s = f.sc * f.born * (f.hit > 0 ? 1.16 : 1) * (f.d.core ? 1 + Math.sin(now * 5 + f.id) * 0.05 : 1);
    mtx.compose(
      pv.set(f.x, f.y + (f.d.fly || 0) + hop * 0.22 + liftOf(f), f.z),
      qt.setFromEuler(eu.set(0, f.dir, f.d.fly || f.d.core ? 0 : Math.sin(f.t * 8) * 0.08, 'XYZ')),
      sv.set(s * (1.04 - hop * 0.07), s * (0.95 + hop * 0.1), s * (1.04 - hop * 0.07)),
    );
    if (f.d.roll) {
      /* it turns around the middle of the ball and not around its foot */
      qt.setFromEuler(eu.set(f.spin || 0, f.dir, 0, 'YXZ'));
      const h = BALL * s;
      pv.set(0, -h, 0).applyQuaternion(qt);
      mtx.compose(pv.set(f.x + pv.x, f.y + h + pv.y, f.z + pv.z), qt, sv.set(s, s, s));
    }
    const q = m.geometry.attributes.inst;
    q.array[m.count * 3] = f.t * (f.d.boss ? 3 : f.d.fly ? 4 : 5 + f.d.sp);
    q.array[m.count * 3 + 1] = Math.min(1, f.hit * 7);
    q.array[m.count * 3 + 2] = veil(f, m.userData.top, me, (me.cy ?? me.y) + 1.9, cam.position);
    m.setMatrixAt(m.count++, mtx);
  }
  for (const m of [...foeMesh, ...foeFar])
    if (m) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      const q = m.geometry.attributes.inst;
      for (const [a, n] of [
        [m.instanceMatrix, 16],
        [q, 3],
      ]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, m.count * n);
      }
      m.instanceMatrix.needsUpdate = q.needsUpdate = true;
    }
  for (const m of [gemMesh, gemEdge, gemGlow, ...dropMesh, ...glowMesh]) m.count = 0;
  for (const g of G.gems) {
    if (g.k) {
      const m = dropMesh[g.k - 1],
        w = glowMesh[g.k - 1];
      if (!m || m.count >= 24) continue;
      const y = map.ground(g.x, g.z) ?? 0;
      mtx.compose(
        pv.set(g.x, y + 1.15 + Math.sin(now * 3 + g.x) * 0.15, g.z),
        qt.setFromEuler(eu.set(0, now * 2.2, 0)),
        sv.set(1.25, 1.25, 1.25),
      );
      m.setMatrixAt(m.count++, mtx);
      const s = 1 + Math.sin(now * 5) * 0.12;
      mtx.compose(pv.set(g.x, y + 0.1, g.z), qt.identity(), sv.set(s, 1, s));
      w.setMatrixAt(w.count++, mtx);
      continue;
    }
    const m = gemMesh;
    if (m.count >= m.instanceMatrix.count) continue;
    const i = m.count,
      y = map.ground(g.x, g.z) ?? 0,
      c = gemCol[gemTier(g.v)];
    pv.set(g.x, y + 0.62 + Math.sin(now * 4 + g.x) * 0.1, g.z);
    qt.setFromEuler(eu.set(0, now * 3 + g.x, 0));
    m.setMatrixAt(i, mtx.compose(pv, qt, sv.set(0.25, 0.42, 0.25)));
    gemEdge.setMatrixAt(i, mtx.compose(pv, qt, sv.set(0.31, 0.5, 0.31)));
    pv.y = y + 0.09;
    const s = 0.72 + Math.sin(now * 5 + g.z) * 0.07;
    gemGlow.setMatrixAt(i, mtx.compose(pv, qt.identity(), sv.set(s, 1, s)));
    m.setColorAt(i, c);
    gemGlow.setColorAt(i, c);
    m.count = gemEdge.count = gemGlow.count = i + 1;
  }
  for (const m of [gemMesh, gemEdge, gemGlow, ...dropMesh, ...glowMesh]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}
