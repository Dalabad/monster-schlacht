import * as THREE from 'three';
import { ENEMIES } from '../config/enemies.js';
import { NEST_KINDS } from '../config/nests.js';
import { M, PI, V, clamp } from '../core/math.js';
import { hash, hash0, noise0 } from '../core/noise.js';
import { mix, tone } from '../render/colors.js';
import { DIR, HX, Q3, STEP, corner, key } from './hex.js';
import { LOOKS, SKY, col, look, setSwap } from './palette.js';
import { waterMat } from './water.js';

/* Every seed gives another map: hills, river, paths, trees and places. The same seed gives the same map on both players' screens. Returns null when a seed leaves too little room. */
export function makeMap(...a) {
  setSwap(LOOKS[look].swap);
  try {
    return growMap(...a);
  } finally {
    setSwap(null);
  }
}

const TREE_GAP = 4.9; // metres from trunk to trunk

function growMap(diam, top, real, seed = 1, cast = null) {
  const rs = (k) => hash0((seed % 9973) + k * 1.37, (Math.floor(seed / 9973) % 9973) + k),
    ox = Math.floor(rs(1) * 900),
    oz = Math.floor(rs(2) * 900),
    hash = (a, b) => hash0(a + ox, b + oz),
    noise = (x, z) => noise0(x + ox, z + oz);
  const R = diam / 2,
    tiles = new Map(),
    n = Math.ceil(R / HX),
    levels = Math.round(top / STEP);
  const ra = rs(5) * 2 * PI,
    riv = [Math.cos(ra), Math.sin(ra), rs(7) * 2 * PI, 8 + rs(6) * 14],
    toRiver = (x, z) =>
      Math.abs(x * riv[0] + z * riv[1] + 8 - Math.sin((z * riv[0] - x * riv[1]) * 0.035 + riv[2]) * riv[3]);
  const rot = rs(3) * 2 * PI,
    first = Math.floor(rs(4) * 4),
    peaks = [0, 1, 2, 3].map((i) => {
      let a = rot + (i * PI) / 2 + (rs(10 + i) - 0.5) * 0.7;
      const d = R * (0.56 + rs(20 + i) * 0.12);
      for (let k = 0; k < 9 && toRiver(Math.cos(a) * d, Math.sin(a) * d) < 18; k++) a += 0.09;
      return { x: Math.cos(a) * d, z: Math.sin(a) * d, h: [1, 0.92, 0.8, 0.65][(i + first) % 4] };
    });
  for (let q = -n; q <= n; q++)
    for (let r = -n * 2; r <= n * 2; r++) {
      const x = 1.5 * HX * q,
        z = Q3 * HX * (r + q / 2),
        d = Math.hypot(x, z);
      if (d > R * (0.93 + noise(x * 0.05 + 9, z * 0.05) * 0.12)) continue;
      let h = (noise(x * 0.022 + 3, z * 0.022 + 7) * 0.75 + noise(x * 0.06, z * 0.06) * 0.25 - 0.38) * 0.75;
      for (const p of peaks) {
        const e = Math.hypot(x - p.x, z - p.z) / (R * 0.34);
        h = Math.max(h, p.h * (1 - e * e * 0.95) - (noise(x * 0.09, z * 0.09) - 0.5) * 0.22);
      }
      h *= clamp((d - 14) / 26, 0, 1);
      const river = toRiver(x, z) < 5.4 && d > 16;
      tiles.set(key(q, r), {
        q,
        r,
        x,
        z,
        d,
        lv: river ? -1 : clamp(Math.round(h * levels), 0, levels),
        river,
        n: hash(q, r),
        path: 0,
      });
    }
  const nb = (t, i) => tiles.get(key(t.q + DIR[i][0], t.r + DIR[i][1]));
  /* shortest walk from the centre; big height jumps are expensive, so paths wind around hills */
  const start = tiles.get(key(0, 0)),
    best = new Map([[start, 0]]),
    from = new Map(),
    heap = [[0, start]];
  const push = (e) => {
    heap.push(e);
    let i = heap.length - 1;
    while (i) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const a = heap[0],
      b = heap.pop();
    if (heap.length) {
      heap[0] = b;
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[i][0] <= heap[c][0]) break;
        [heap[c], heap[i]] = [heap[i], heap[c]];
        i = c;
      }
    }
    return a;
  };
  while (heap.length) {
    const [c, t] = pop();
    if (c > best.get(t)) continue;
    for (let i = 0; i < 6; i++) {
      const u = nb(t, i);
      if (!u) continue;
      const dl = Math.abs(Math.max(0, u.lv) - Math.max(0, t.lv)),
        k = c + 1 + dl * 0.8 + (dl > 1 ? (dl - 1) * 14 : 0) + (u.river ? 3 : 0) + u.n * 0.8;
      if (k < (best.get(u) ?? 1e9)) {
        best.set(u, k);
        from.set(u, t);
        push([k, u]);
      }
    }
  }
  for (const p of peaks) {
    let t = null,
      b = 1e9;
    for (const u of tiles.values()) {
      const e = Math.hypot(u.x - p.x, u.z - p.z) - u.lv * 2;
      if (e < b) {
        b = e;
        t = u;
      }
    }
    p.t = t;
    const line = [];
    for (let u = t; u; u = from.get(u)) line.unshift(u);
    for (let i = 1; i < line.length - 1;) {
      const a = line[i - 1],
        b = line[i + 1];
      if (!line[i].path && !b.path && DIR.some((d) => a.q + d[0] === b.q && a.r + d[1] === b.r))
        line.splice(i, 1);
      else i++;
    }
    line.forEach((u, i) => {
      if (!u.path) {
        if (u.river) {
          u.lv = 0;
          u.bridge = 1;
        }
        if (i) u.lv = clamp(u.lv, line[i - 1].lv - 1, line[i - 1].lv + 1);
        u.path = 1;
        u.links = [];
      }
      if (i && !u.links.includes(line[i - 1])) {
        u.links.push(line[i - 1]);
        line[i - 1].links.push(u);
      }
    });
    for (let i = 0; i < 6; i++) {
      const u = nb(t, i);
      if (u && !u.path) {
        u.lv = t.lv;
        u.clear = 1;
      }
    }
    t.clear = 1;
  }
  /* a hero climbs one terrace per jump: find the tiles that can be reached and left again, and fill the few pits nobody could leave */
  const flood = (ok) => {
    const s = new Set([start]),
      q = [start];
    while (q.length) {
      const t = q.pop();
      for (let i = 0; i < 6; i++) {
        const u = nb(t, i);
        if (u && !s.has(u) && ((t.path && u.path && t.links.includes(u)) || ok(t, u))) {
          s.add(u);
          q.push(u);
        }
      }
    }
    return s;
  };
  let there, back;
  for (let k = 0; k < 30; k++) {
    there = flood((t, u) => u.lv - t.lv < 2);
    back = flood((t, u) => t.lv - u.lv < 2);
    let fix = 0;
    for (const t of there) {
      if (back.has(t)) continue;
      let low = null;
      for (let i = 0; i < 6; i++) {
        const u = nb(t, i);
        if (u && back.has(u) && !u.path && (!low || u.lv < low.lv)) low = u;
      }
      if (!low) continue;
      if (t.river || t.path) low.lv = t.lv + 1;
      else t.lv = low.lv - 1;
      fix = 1;
    }
    if (!fix) break;
  }
  /* corner heights: a ramp edge sits halfway between the two linked tiles */
  for (const t of tiles.values()) {
    t.y = t.lv * STEP;
    t.c = [0, 0, 0, 0, 0, 0].map(() => t.y);
    if (!t.path) continue;
    const add = [[], [], [], [], [], []];
    for (const u of t.links) {
      const e = edgeTo(t, u),
        h = (t.y + u.lv * STEP) / 2;
      add[e].push(h);
      add[(e + 1) % 6].push(h);
    }
    add.forEach((a, i) => {
      if (a.length) t.c[i] = a.reduce((x, y) => x + y) / a.length;
    });
  }
  function edgeTo(t, u) {
    const a = Math.atan2(u.z - t.z, u.x - t.x);
    return ((Math.round((a - PI / 6) / (PI / 3)) % 6) + 6) % 6;
  }
  function tileAt(x, z) {
    const q = ((2 / 3) * x) / HX,
      r = (-x / 3 + (Q3 / 3) * z) / HX;
    let a = Math.round(q),
      b = Math.round(r);
    const c = Math.round(-q - r),
      da = Math.abs(a - q),
      db = Math.abs(b - r),
      dc = Math.abs(c + q + r);
    if (da > db && da > dc) a = -b - c;
    else if (db > dc) b = -a - c;
    return tiles.get(key(a, b));
  }
  function ground(x, z) {
    const t = tileAt(x, z);
    if (!t) return null;
    if (!t.path) return t.y;
    const dx = x - t.x,
      dz = z - t.z;
    let a = Math.atan2(dz, dx);
    if (a < 0) a += 2 * PI;
    const i = Math.min(5, Math.floor(a / (PI / 3))),
      [ax, az] = corner(i),
      [bx, bz] = corner(i + 1),
      D = ax * bz - bx * az,
      u = (dx * bz - bx * dz) / D,
      v = (ax * dz - dx * az) / D;
    return t.y + u * (t.c[i] - t.y) + v * (t.c[(i + 1) % 6] - t.y);
  }
  const seen = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  /* two heroes that trees must not hide, and the camera (three.js does not pass it to this material) */ const group =
      new THREE.Group(),
    solid = new Map(),
    solids = (t, x, z, r) => {
      if (!solid.has(t)) solid.set(t, []);
      const e = [x, z, r];
      solid.get(t).push(e);
      return e;
    };
  /* fixed places for the run; the same on both players' screens. Their tiles stay free of trees and rocks. */
  const places = { nest: [], chest: [], shop: [], shrine: [], magnet: [] };
  {
    const all = [],
      free = [...tiles.values()]
        .filter(
          (t) =>
            there.has(t) &&
            back.has(t) &&
            !t.river &&
            !t.path &&
            !t.clear &&
            [0, 1, 2, 3, 4, 5].filter((i) => {
              const u = nb(t, i);
              return u && !u.river && Math.abs(u.lv - t.lv) < 2;
            }).length > 4,
        )
        .sort((a, b) => hash(a.q + 11, a.r + 5) - hash(b.q + 11, b.r + 5));
    const put = (kind, n, own, other, min, max) => {
      for (const t of free) {
        if (places[kind].length >= n) return;
        if (
          t.d < min ||
          t.d > max ||
          all.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < (o.kind === kind ? own : other))
        )
          continue;
        const o = { kind, x: t.x, z: t.z, t };
        t.clear = 1;
        all.push(o);
        places[kind].push(o);
      }
    };
    put('nest', 1, 0, 0, 24, 32);
    put('shop', 3, R * 0.55, 18, 26, R * 0.62);
    put('shrine', 6, R * 0.38, 20, 34, R * 0.86);
    put('nest', 24, R * 0.24, 17, 40, R * 0.9);
    put('chest', 16, R * 0.2, 13, 14, R * 0.9);
    put('magnet', 5, R * 0.4, 13, 26, R * 0.85);
    for (const t of tiles.values())
      if (all.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < (o.kind === 'chest' ? 7 : 11.5))) t.open = 1; // clearing, so trees never hide a place
    for (const o of all)
      if (o.kind !== 'nest')
        o.solid = solids(o.t, o.x, o.z, { chest: 0.75, shop: 1.5, shrine: 0.7, magnet: 1.35 }[o.kind]);
    /* which monsters live in which nest: the tougher ones further out, all kinds about equally often, and neighbours differ */
    const used = NEST_KINDS.map(() => 0);
    places.nest.forEach((o, i) => {
      let b = 0,
        q = 1e9;
      NEST_KINDS.forEach((n, k) => {
        if (o.t.d < n.out * R || (!i && k) || (cast && !cast.has(ENEMIES[n.foe].id))) return;
        let v = used[k] * 10 + hash(o.t.q + k * 7, o.t.r + 3) * 9;
        for (const u of places.nest.slice(0, i))
          if (u.breed === k) v += Math.max(0, 70 - Math.hypot(u.x - o.x, u.z - o.z)) * 0.4;
        if (v < q) {
          q = v;
          b = k;
        }
      });
      o.breed = b;
      used[b]++;
    });
  }
  if (
    places.nest.length < 20 ||
    places.chest.length < 13 ||
    places.shop.length < 3 ||
    places.shrine.length < 5 ||
    places.magnet.length < 4 ||
    !peaks.every((p) => p.t.lv > 2)
  )
    return null;
  buildTerrain();
  const spots = decorate();
  /* corners below a higher terrace get less light from the sky */
  function shadeAt(t, i, c) {
    let n = 0;
    for (const e of [i + 5, i]) {
      const a = PI / 6 + ((e % 6) * PI) / 3,
        u = tileAt(t.x + Math.cos(a) * Q3 * HX, t.z + Math.sin(a) * Q3 * HX);
      if (u) n += clamp(u.lv - Math.max(0, t.lv), 0, 2);
    }
    return n ? c.clone().multiplyScalar(tone(1 - Math.min(0.42, n * 0.15))) : c;
  }
  function buildTerrain() {
    const p = [],
      c = [],
      tri = (a, b, d, ca, cb, cd) => {
        p.push(...a, ...b, ...d);
        for (const k of [ca, cb, cd]) c.push(k.r, k.g, k.b);
      };
    const gs = ['#1f9f90', '#26ab93', '#17917f'].map(col),
      hi = col('#8fd6a0'),
      path = col('#9a665c'),
      path2 = col('#a8736a'),
      wet = new Set(),
      sand = col('#a3906c'),
      sand2 = col('#7d7560'),
      wood = col('#a9774d'),
      water = col(real ? '#0f6f8c' : '#2cc3da'),
      turf = col('#127378'),
      dirt = col('#7a4a44'),
      cl = col('#4a3f63'),
      cl2 = col('#352d50'),
      ab = col(SKY.abyss),
      foam = col('#ffffff'),
      low = col(SKY.low);
    for (const t of tiles.values()) {
      const bed = real && t.river && !t.bridge ? 1 : 0,
        base = bed
          ? mix(sand, sand2, t.n)
          : t.bridge
            ? wood
            : t.path
              ? t.n > 0.5
                ? path
                : path2
              : t.river
                ? water
                : mix(gs[Math.floor(t.n * 3)], hi, clamp(t.lv / levels, 0, 1) * 0.55),
        C = (i) => {
          const [a, b] = corner(i);
          return [t.x + a, t.c[(i + 6) % 6] - bed, t.z + b];
        };
      for (let i = 0; i < 6; i++) {
        const A = C(i),
          B = C(i + 1);
        tri([t.x, t.y - bed, t.z], B, A, base, shadeAt(t, i + 1, base), shadeAt(t, i, base));
        const ang = PI / 6 + (i * PI) / 3,
          u = tileAt(t.x + Math.cos(ang) * Q3 * HX, t.z + Math.sin(ang) * Q3 * HX);
        let na = -46,
          nb2 = -46;
        if (u) {
          const e = edgeTo(u, t);
          na = u.c[(e + 1) % 6];
          nb2 = u.c[e];
          if (real && u.river && !u.bridge) {
            na--;
            nb2--;
          }
        }
        if (bed) {
          wet.add(t);
          if (!u || !u.river || u.bridge) (t.bank = t.bank || []).push([A[0], A[2], B[0], B[2], u ? 0 : 1]);
        }
        if (!real && t.river && u && !u.river && !u.bridge) {
          const f = (k) => [
            t.x + corner(i + (k > 1 ? 1 : 0))[0] * 0.93,
            t.y + 0.03,
            t.z + corner(i + (k > 1 ? 1 : 0))[1] * 0.93,
          ];
          const a2 = [A[0], t.y + 0.03, A[2]],
            b2 = [B[0], t.y + 0.03, B[2]];
          tri(a2, f(1), b2, foam, foam, foam);
          tri(b2, f(1), f(2), foam, foam, foam);
        }
        if (A[1] <= na + 0.01 && B[1] <= nb2 + 0.01) continue;
        const bands = t.river
          ? [
              [-14, water, mix(water, ab, 0.6)],
              [-46, mix(water, ab, 0.6), low],
            ]
          : t.path
            ? [
                [-0.5, dirt, dirt],
                [-8, cl, cl2],
                [-46, cl2, ab],
              ]
            : [
                [-0.34, turf, turf],
                [-0.52, dirt, dirt],
                [-9, cl, cl2],
                [-46, cl2, ab],
              ];
        let ya = A[1],
          yb = B[1];
        for (const [dy, k1, k2] of bands) {
          const za = dy < -20 ? na : Math.max(na, A[1] + dy),
            zb = dy < -20 ? nb2 : Math.max(nb2, B[1] + dy);
          const wa = Math.min(ya, za),
            wb = Math.min(yb, zb);
          if (wa < ya - 0.001 || wb < yb - 0.001) {
            const a = [A[0], ya, A[2]],
              b = [B[0], yb, B[2]],
              e = [B[0], wb, B[2]],
              f = [A[0], wa, A[2]];
            tri(a, b, e, k1, k1, k2);
            tri(a, e, f, k1, k2, k2);
          }
          ya = wa;
          yb = wb;
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.receiveShadow = m.castShadow = true;
    m.renderOrder = 1; // after everything that stands on it: hidden ground is then not calculated
    group.add(m);
    if (wet.size) {
      const wp = [],
        wi = [],
        LVL = 0.14,
        N = 4,
        segs = (t) => {
          const l = [...(t.bank || [])];
          for (let i = 0; i < 6; i++) {
            const u = nb(t, i);
            if (u?.bank) l.push(...u.bank);
          }
          return l.filter((s) => !s[4]);
        };
      const far = (l, x, z) => {
        let m = 6;
        for (const [ax, az, bx, bz] of l) {
          const dx = bx - ax,
            dz = bz - az,
            u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
          m = Math.min(m, Math.hypot(x - ax - dx * u, z - az - dz * u));
        }
        return m;
      };
      for (const t of wet) {
        const l = segs(t),
          put = (x, z) => {
            wp.push(x, t.y + LVL, z);
            wi.push(far(l, x, z), 0);
          };
        for (let i = 0; i < 6; i++) {
          const [ax, az] = corner(i),
            [bx, bz] = corner(i + 1),
            at = (a, b) => put(t.x + (ax * a + bx * b) / N, t.z + (az * a + bz * b) / N);
          for (let a = 0; a < N; a++)
            for (let b = 0; a + b < N; b++) {
              at(a, b);
              at(a, b + 1);
              at(a + 1, b);
              if (a + b < N - 1) {
                at(a + 1, b);
                at(a, b + 1);
                at(a + 1, b + 1);
              }
            }
        }
        for (const [ax, az, bx, bz, out] of t.bank || [])
          if (out) {
            const y0 = t.y + LVL,
              k = 1.012,
              q = [
                [ax, y0, az, 0.002],
                [bx, y0, bz, 0.002],
                [bx * k, y0 - 40, bz * k, 1],
                [ax * k, y0 - 40, az * k, 1],
              ];
            for (const m of [0, 1, 2, 0, 2, 3]) {
              wp.push(q[m][0], q[m][1], q[m][2]);
              wi.push(0, q[m][3]);
            }
          }
      }
      const w = new THREE.BufferGeometry();
      w.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
      w.setAttribute('info', new THREE.Float32BufferAttribute(wi, 2));
      const q = new THREE.Mesh(w, waterMat(riv));
      q.renderOrder = 1;
      group.add(q);
      group.userData.water = q.material.uniforms;
    }
  }
  function merged(parts) {
    const p = [],
      n = [],
      c = [];
    for (const [g, color, m, tint = 0.7] of parts) {
      const q = (g.index ? g.toNonIndexed() : g).clone().applyMatrix4(m);
      q.computeVertexNormals();
      q.computeBoundingBox();
      const k = col(color),
        b = q.boundingBox,
        a = q.attributes;
      for (let i = 0; i < a.position.count; i++) {
        p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
        n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
        const s = tone(tint + ((1.08 - tint) * (a.position.getY(i) - b.min.y)) / (b.max.y - b.min.y || 1));
        c.push(k.r * s, k.g * s, k.b * s);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return g;
  }
  function decorate() {
    const bx = (a, b, c) => new THREE.BoxGeometry(a, b, c),
      cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s),
      cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s);
    const jag = (r, h) => {
      const g = cone(r, h, 12).toNonIndexed(),
        a = g.attributes.position;
      for (let i = 0; i < a.count; i++)
        if (a.getY(i) < 0) {
          const an = Math.round(Math.atan2(a.getZ(i), a.getX(i)) / (PI / 6));
          const s = Math.hypot(a.getX(i), a.getZ(i)) < 0.01 ? 1 : an % 2 ? 0.74 : 1.06;
          a.setXYZ(i, a.getX(i) * s, a.getY(i) - (an % 2 ? 0 : 0.22), a.getZ(i) * s);
        }
      return g;
    };
    const G = {
      fir: merged([
        [cyl(0.2, 0.3, 1.6), '#4b3550', M(0, 0.8, 0)],
        [jag(1.7, 2.1), '#2454a0', M(0, 2, 0)],
        [jag(1.4, 1.9), '#2a5dac', M(0.05, 3.1, 0, 0, 0.5)],
        [jag(1.05, 1.7), '#3269ba', M(0, 4.1, 0.04, 0, 1)],
        [jag(0.68, 1.5), '#3b78c8', M(0, 5.05, 0, 0, 1.6)],
      ]),
      young: merged([
        [cyl(0.12, 0.16, 0.8), '#4b3550', M(0, 0.4, 0)],
        [jag(1, 1.4), '#2b63b0', M(0, 1.2, 0)],
        [jag(0.7, 1.3), '#3b78c8', M(0, 1.95, 0, 0, 0.5)],
      ]),
      rock: merged([
        [new THREE.DodecahedronGeometry(1), '#5c5c80', M(0, 0.35, 0, 0.3, 0.4, 0.2)],
        [new THREE.DodecahedronGeometry(0.6), '#6d6d94', M(1, 0.15, 0.3, 0.9, 0.1, 0.4)],
      ]),
      stump: merged([
        [cyl(0.42, 0.52, 0.6), '#8a5238', M(0, 0.3, 0)],
        [cyl(0.4, 0.4, 0.04), '#f0c592', M(0, 0.62, 0)],
        [cyl(0.22, 0.22, 0.05), '#c98a5c', M(0, 0.63, 0)],
      ]),
      grass: merged(
        [-0.3, 0.1, 0.4].map((o, i) => [
          cone(0.05, 0.5 - i * 0.07, 4),
          '#3cc4a4',
          M(o, 0.2, o * 0.7 * (i % 2 ? 1 : -1), 0.15, i, o * 0.6),
        ]),
      ),
      flower: merged([
        [cyl(0.02, 0.02, 0.35, 4), '#1f9f90', M(0, 0.17, 0)],
        [new THREE.IcosahedronGeometry(0.1, 0), '#ffb79c', M(0, 0.38, 0), 0.9],
      ]),
      tower: merged([
        [bx(3.1, 0.35, 2.7), '#6f6a80', M(0, 0.1, 0)],
        [bx(2.7, 1.9, 2.3), '#7a4a30', M(0, 1.2, 0)],
        ...[0.45, 0.85, 1.25, 1.65, 2.05].flatMap((y, i) =>
          [-1, 1].flatMap((k) => [
            [cyl(0.21, 0.21, 3.05, 6), i % 2 ? '#9a6540' : '#8a5636', M(0, y, k * 1.17, 0, 0, PI / 2)],
            [cyl(0.21, 0.21, 2.65, 6), i % 2 ? '#8a5636' : '#9a6540', M(k * 1.36, y + 0.06, 0, PI / 2, 0, 0)],
          ]),
        ),
        [
          cyl(1.36, 1.36, 2.7, 3)
            .rotateY(PI / 2)
            .scale(0.55, 1, 1),
          '#80502f',
          M(0, 2.5, 0, 0, 0, PI / 2),
        ],
        ...[-1, 1].flatMap((k) => [
          [bx(3.7, 0.16, 2.05), '#5d3a2a', M(0, 2.92, k * 0.82, k * 0.72, 0, 0)],
          [bx(3.75, 0.1, 0.5), '#7b9a4a', M(0.1, 2.62, k * 1.32, k * 0.72, 0, 0)],
          [bx(1.5, 0.1, 0.55), '#6b8a42', M(-0.8, 3.25, k * 0.56, k * 0.72, 0, 0)],
        ]),
        [cyl(0.14, 0.14, 3.85, 6), '#4a2d22', M(0, 3.56, 0, 0, 0, PI / 2)],
        [bx(0.55, 1.6, 0.55), '#7d7890', M(0.95, 3.45, -0.55)],
        [bx(0.7, 0.18, 0.7), '#5f5a72', M(0.95, 4.25, -0.55)],
        [bx(0.8, 1.45, 0.14), '#4f2f20', M(-0.45, 1.02, 1.36)],
        [bx(0.95, 0.14, 0.2), '#c08a55', M(-0.45, 1.8, 1.38)],
        [new THREE.IcosahedronGeometry(0.06, 0), '#e8ab34', M(-0.17, 1, 1.46)],
        [bx(1.1, 0.18, 0.5), '#8d879c', M(-0.45, 0.2, 1.6)],
        [bx(0.68, 0.62, 0.12), '#c08a55', M(0.72, 1.35, 1.37)],
        [bx(0.5, 0.44, 0.14), '#ffd98a', M(0.72, 1.35, 1.38)],
        [bx(0.06, 0.5, 0.16), '#c08a55', M(0.72, 1.35, 1.39)],
        [bx(0.14, 0.5, 0.56), '#ffd98a', M(1.56, 1.4, 0.1)],
      ]),
    };
    G.rock = rockGeo();
    const put = {};
    for (const k in G) put[k] = [];
    const add = (k, x, y, z, s, a) =>
      put[k].push(
        new THREE.Matrix4().compose(
          V(x, y, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)),
          V(s, s * (k === 'fir' ? 0.9 + hash(x, z) * 0.35 : 1), s),
        ),
      );
    /* no tree stands closer than this to another tree or rock, so that heroes can walk through every forest and see the monsters in it */
    const near = new Map(),
      cellOf = (x, z) => Math.floor(x / TREE_GAP) * 4096 + Math.floor(z / TREE_GAP),
      stand = (x, z) => {
        const k = cellOf(x, z);
        if (!near.has(k)) near.set(k, []);
        near.get(k).push([x, z]);
      };
    const roomy = (x, z) => {
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const s of near.get(cellOf(x + i * TREE_GAP, z + j * TREE_GAP)) || [])
            if (Math.hypot(x - s[0], z - s[1]) < TREE_GAP) return false;
      return true;
    };
    for (const t of tiles.values()) {
      const h = hash(t.q + 40, t.r + 7),
        forest = noise(t.x * 0.035 + 50, t.z * 0.035);
      if (t.river || t.clear) continue;
      const slot = (i) => {
        const a = i * 2.1 + t.n * 6,
          d = i ? 1.5 : 0.3;
        return [t.x + Math.cos(a) * d, t.z + Math.sin(a) * d];
      };
      if (!t.path) {
        if (!t.open && t.d > 13 && (forest > 0.5 ? h < 0.62 : h < 0.13)) {
          const m = forest > 0.62 ? 1 + Math.floor(t.n * 2.6) : 1;
          for (let i = 0; i < m; i++) {
            const [x, z] = slot(i);
            if (!roomy(x, z)) continue;
            stand(x, z);
            const s = 0.8 + hash(i, t.n) * 0.75,
              k = hash(t.n, i) > 0.78 ? 'young' : 'fir';
            add(k, x, t.y, z, s, t.n * 9 + i);
            solids(t, x, z, 0.42 * s);
          }
        } else if (!t.open && t.d > 24 && h > 0.985 && t.lv < levels * 0.7) {
          stand(t.x, t.z);
          add('tower', t.x, t.y, t.z, 1, t.n * 6);
          solids(t, t.x, t.z, 2.2);
        } else if (!t.open && t.d > 13 && h > 0.9) {
          if (!roomy(t.x, t.z)) continue;
          const s = 0.6 + t.n * 1.1;
          stand(t.x, t.z);
          add('rock', t.x, t.y, t.z, s, t.n * 6);
          solids(t, t.x, t.z, s * 0.85);
        } else if (h > 0.87) add('stump', t.x + 1, t.y, t.z, 0.9, t.n);
        for (let i = 0; i < 3; i++) {
          const a = hash(i, t.n) * 6.3,
            d = 0.6 + hash(t.n, i) * 1.8;
          add(
            i === 2 && h > 0.6 ? 'flower' : 'grass',
            t.x + Math.cos(a) * d,
            t.y,
            t.z + Math.sin(a) * d,
            0.8 + t.n * 0.5,
            a,
          );
        }
      }
    }
    const beams = [];
    for (const p of peaks) {
      const { x, z, y } = p.t;
      p.solid = solids(p.t, x, z, 0.9);
      p.plates = [];
      for (const k of [-1, 1]) {
        const m = new THREE.Mesh(
          new THREE.CylinderGeometry(1.05, 1.15, 0.16, 6),
          new THREE.MeshLambertMaterial({ color: k < 0 ? '#ffd24a' : '#ff6f91' }),
        );
        m.position.set(x + k * 3.4, y + 0.08, z);
        m.receiveShadow = true;
        group.add(m);
        p.plates.push(m);
      }
      const b = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.9, 60, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#fff0b8',
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
          fog: false,
          side: THREE.DoubleSide,
        }),
      );
      b.position.set(x, y + 31, z);
      group.add(b);
      beams.push(b);
    }
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    /* trees between the camera and a hero turn see-through. A fine dot pattern does it, so nothing needs sorting; shadows stay. */
    const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    treeMat.onBeforeCompile = (q) => {
      q.uniforms.seen = { value: seen };
      q.vertexShader =
        'uniform vec3 seen[3];varying float vSee;float hides(vec3 t,vec3 h,float w){vec2 a=seen[2].xz,d=h.xz-a;float u=clamp(dot(t.xz-a,d)/max(dot(d,d),.01),0.,1.);return 1.-smoothstep(w,w+1.3,length(t.xz-a-d*u));}\n' +
        q.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvec3 root=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float w=1.75*length(instanceMatrix[0].xyz);vSee=.8*max(max(hides(root,seen[0],w),hides(root,seen[1],w)),1.-smoothstep(w+1.4,w+3.,distance(root.xz,seen[2].xz)));vSee=max(vSee,1.-smoothstep(w,w+1.2,distance(root.xz,seen[2].xz)));',
        );
      q.fragmentShader =
        'varying float vSee;\n' +
        q.fragmentShader.replace(
          'void main() {',
          'void main() {\nif(vSee>.01){vec2 f=mod(floor(gl_FragCoord.xy),4.);vec2 h=mod(f,2.),k=floor(f/2.);float b=(4.*mod(2.*h.x+3.*h.y,4.)+mod(2.*k.x+3.*k.y,4.)+.5)/16.;if(b<vSee)discard;}',
        );
    };
    /* the same trees with a fraction of the triangles, for those far away */
    const FAR = {
      fir: merged([
        [cone(1.6, 2.1, 6), '#2454a0', M(0, 2, 0)],
        [cone(1.3, 1.9, 6), '#2a5dac', M(0.05, 3.1, 0, 0, 0.5)],
        [cone(0.98, 1.7, 5), '#3269ba', M(0, 4.1, 0.04, 0, 1)],
        [cone(0.62, 1.5, 5), '#3b78c8', M(0, 5.05, 0, 0, 1.6)],
      ]),
      young: merged([
        [cone(0.94, 1.4, 5), '#2b63b0', M(0, 1.2, 0)],
        [cone(0.65, 1.3, 5), '#3b78c8', M(0, 1.95, 0, 0, 0.5)],
      ]),
    };
    const cells = [],
      size = 48,
      far = { grass: 55, flower: 55, stump: 90, rock: 120 };
    for (const k in G) {
      const by = {};
      for (const a of put[k]) {
        const e = a.elements,
          id = Math.floor(e[12] / size) + ',' + Math.floor(e[14] / size);
        (by[id] = by[id] || []).push(a);
      }
      for (const id in by) {
        const l = by[id],
          g = new THREE.BufferGeometry();
        for (const n in G[k].attributes) g.setAttribute(n, G[k].attributes[n]);
        const b = new THREE.Box3();
        l.forEach((a) => b.expandByPoint(V(a.elements[12], a.elements[13], a.elements[14])));
        g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
        g.boundingSphere.radius += 8;
        let lo = null;
        if (FAR[k]) {
          lo = new THREE.BufferGeometry();
          for (const n in FAR[k].attributes) lo.setAttribute(n, FAR[k].attributes[n]);
          lo.boundingSphere = g.boundingSphere;
        }
        const m = new THREE.InstancedMesh(g, k === 'fir' || k === 'young' ? treeMat : mat, l.length);
        l.forEach((a, i) => m.setMatrixAt(i, a));
        /* the space all of them take up, with room for the tallest trees: what is out of view is not drawn */
        m.boundingSphere = g.boundingSphere.clone();
        m.boundingSphere.radius += 8;
        m.castShadow = !['grass', 'flower'].includes(k);
        m.receiveShadow = true;
        group.add(m);
        cells.push({
          m,
          c: g.boundingSphere.center,
          r: g.boundingSphere.radius,
          far: far[k] || 175,
          hi: g,
          lo,
        });
      }
    }
    return { trees: put.fir.length + put.young.length, towers: put.tower.length, cells, beams };
  }
  function blocked(x, z, r) {
    const t = tileAt(x, z);
    if (!t) return null;
    for (let i = -1; i < 6; i++) {
      const u = i < 0 ? t : nb(t, i),
        l = u && solid.get(u);
      if (l) for (const s of l) if (!s.off && Math.hypot(x - s[0], z - s[1]) < s[2] + r) return s;
    }
    return null;
  }
  function chart(cv) {
    const x = cv.getContext('2d'),
      k = cv.width / (diam * 1.1);
    x.clearRect(0, 0, cv.width, cv.height);
    for (const t of tiles.values()) {
      const f = clamp(t.lv / levels, 0, 1);
      x.fillStyle = t.river
        ? '#2cc3da'
        : t.path
          ? '#e0a48f'
          : (([a, b, c, u, v, w]) => `rgb(${a + f * u},${b + f * v},${c + f * w})`)(LOOKS[look].chart);
      x.beginPath();
      for (let i = 0; i < 6; i++) {
        const [a, b] = corner(i);
        x.lineTo(cv.width / 2 + (t.x + a * 1.08) * k, cv.height / 2 + (t.z + b * 1.08) * k);
      }
      x.fill();
    }
    return k;
  }
  let max = 0;
  for (const t of tiles.values()) max = Math.max(max, t.y);
  return {
    seed,
    seen,
    group,
    tiles,
    ground,
    tileAt,
    blocked,
    nb,
    chart,
    peaks,
    places,
    R,
    diam,
    max,
    spots,
    cull(x, z, view = 1) {
      for (const c of spots.cells) {
        const l = Math.hypot(c.c.x - x, c.c.z - z) - c.r;
        c.m.visible = l < c.far * view;
        if (c.lo) c.m.geometry = l > 34 * view ? c.lo : c.hi;
      }
    },
    dispose() {
      for (const c of spots.cells) {
        c.hi.dispose();
        c.lo?.dispose();
      }
      group.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.dispose?.();
      });
    },
  };
}

// angular boulder: few big facets, each with its own shade, a little moss on the flat tops
function rockGeo() {
  const p = [],
    c = [],
    a = V(0, 0, 0),
    b = V(0, 0, 0),
    stone = ['#6a6b86', '#5a5b78', '#7b7c98', '#64657f'].map(col),
    moss = col('#3f8f78');
  for (const [size, ox, oz, sd, tall] of [
    [1, 0, 0, 1, 1.05],
    [0.55, 1.05, 0.35, 5, 0.8],
    [0.34, -0.85, 0.75, 9, 0.7],
  ]) {
    const g = new THREE.IcosahedronGeometry(1, 0),
      P = g.attributes.position;
    let quads = [];
    for (let i = 0; i < P.count; i++) {
      const v = V(P.getX(i), P.getY(i), P.getZ(i)),
        k = hash(Math.round(v.x * 50) + sd, Math.round(v.y * 50) * 3 + Math.round(v.z * 50) * 7),
        f = 0.74 + k * 0.5;
      quads.push(V(v.x * f * 1.15, Math.max(-0.35, v.y * f * tall), v.z * f));
    }
    for (let i = 0; i < quads.length; i += 3) {
      const t = quads.slice(i, i + 3),
        n = b.copy(t[1]).sub(t[0]).cross(a.copy(t[2]).sub(t[0])).normalize().clone(),
        k = mix(stone[Math.floor(hash(i, sd) * 4)], moss, n.y > 0.72 ? 0.6 : 0);
      for (const v of t) {
        p.push(v.x * size + ox, v.y * size + 0.3 * size, v.z * size + oz);
        c.push(k.r, k.g, k.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}
