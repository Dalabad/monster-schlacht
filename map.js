// Hex terrace map. Terraces are 1.6 m, one jump clears one terrace. Paths become ramps to the peaks.
const SUN = [55, 48, 36]; // where the sunlight comes from
const HX = 3, Q3 = Math.sqrt(3), STEP = 1.6, DIR = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const SKY = { haze: '#83cdd0', abyss: '#3a6fb0', low: '#27478c' };
// The looks of the valleys. The first is the one painted in this file: a blue forest in the morning. The others swap its colours: autumn at dusk, then snow. After that they take turns.
const LOOKS = [{ haze: '#83cdd0', abyss: '#3a6fb0', low: '#27478c', sun: '#ffd2a0', air: '#a9d4ff', soil: '#7a6a72', chart: [20, 110, 110, 215, 135, 100] },
  { haze: '#dba28f', abyss: '#6a4a78', low: '#3a2a58', sun: '#ffb277', air: '#cbb4e6', soil: '#80604f', chart: [118, 84, 44, 122, 118, 96],
    swap: { '#1f9f90': '#a8863a', '#26ab93': '#b8933e', '#17917f': '#987830', '#8fd6a0': '#e2c468', '#9a665c': '#75564c', '#a8736a': '#836257', '#127378': '#86652a', '#7a4a44': '#5d3a34', '#4a3f63': '#5a434a', '#352d50': '#3e2d37',
      '#4b3550': '#43302c', '#2454a0': '#9c3a24', '#2a5dac': '#b84a26', '#3269ba': '#cf6229', '#3b78c8': '#e08a36', '#2b63b0': '#c4552a', '#3cc4a4': '#dcab44', '#ffb79c': '#f1e6ff', '#3f8f78': '#9a7a3a', '#6a6b86': '#75666e', '#5a5b78': '#63545e', '#7b7c98': '#87767c', '#64657f': '#6d5e68',
      '#2fae98': '#4a4a8c', '#7fcbb2': '#9a6aa0', '#f3b09c': '#f0936a', '#ffd0b6': '#ffc27a', '#fff6e2': '#ffe9b8', '#ffd3cd': '#ffb9a0', '#a9d9d6': '#c98f9c', '#7cc4c9': '#a26f8c', '#64b4c2': '#7d5579' } },
  // snow on a clear morning
  { haze: '#b3cfe0', abyss: '#4a6a98', low: '#2a3f6a', sun: '#ffe6cc', air: '#bcd4f4', soil: '#6d7690', chart: [128, 156, 180, 116, 94, 74],
    swap: { '#1f9f90': '#9db8c8', '#26ab93': '#a9c3d1', '#17917f': '#90acbe', '#8fd6a0': '#d3e4ec', '#9a665c': '#716f84', '#a8736a': '#7d7b90', '#127378': '#7899ae', '#7a4a44': '#50526c', '#4a3f63': '#4b5676', '#352d50': '#363e5a',
      '#4b3550': '#453a48', '#2454a0': '#2c6078', '#2a5dac': '#4f889e', '#3269ba': '#93bccb', '#3b78c8': '#dcedf4', '#2b63b0': '#6fa2b6', '#3cc4a4': '#cfe2ea', '#ffb79c': '#9fd8ff', '#3f8f78': '#dcebf2', '#6a6b86': '#66708e', '#5a5b78': '#566080', '#7b7c98': '#7a86a4', '#64657f': '#606a88',
      '#2fae98': '#27508c', '#7fcbb2': '#5f93c4', '#f3b09c': '#b4d2e8', '#ffd0b6': '#ecf4f8', '#ffd3cd': '#f4f9fc', '#a9d9d6': '#cfe0ea', '#7cc4c9': '#a4c0d4', '#64b4c2': '#83a2be' } }];
let look = 0, swap = null; const setLook = n => { look = n; Object.assign(SKY, LOOKS[n]); }, dye = c => LOOKS[look].swap?.[c] || c;
const col = c => new THREE.Color(swap?.[c] || c), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hash0 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const hash = hash0; // pictures and textures always look the same
function noise0(x, z) { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
const key = (q, r) => (q + 500) * 1000 + r + 500;
// edge i lies between corner i and corner i+1 and faces DIR neighbour EDGE[i] (flat-top hexes)
const corner = i => [Math.cos(i * PI / 3) * HX, Math.sin(i * PI / 3) * HX];

/* Every seed gives another map: hills, river, paths, trees and places. The same seed gives the same map on both players' screens. Returns null when a seed leaves too little room. */
function makeMap(...a) { swap = LOOKS[look].swap; try { return growMap(...a); } finally { swap = null; } }
const TREE_GAP = 4.9; // metres from trunk to trunk
function growMap(diam, top, real, seed = 1) {
  const rs = k => hash0(seed % 9973 + k * 1.37, Math.floor(seed / 9973) % 9973 + k), ox = Math.floor(rs(1) * 900), oz = Math.floor(rs(2) * 900), hash = (a, b) => hash0(a + ox, b + oz), noise = (x, z) => noise0(x + ox, z + oz);
  const R = diam / 2, tiles = new Map(), n = Math.ceil(R / HX), levels = Math.round(top / STEP);
  const ra = rs(5) * 2 * PI, riv = [Math.cos(ra), Math.sin(ra), rs(7) * 2 * PI, 8 + rs(6) * 14], toRiver = (x, z) => Math.abs(x * riv[0] + z * riv[1] + 8 - Math.sin((z * riv[0] - x * riv[1]) * .035 + riv[2]) * riv[3]);
  const rot = rs(3) * 2 * PI, first = Math.floor(rs(4) * 4), peaks = [0, 1, 2, 3].map(i => { let a = rot + i * PI / 2 + (rs(10 + i) - .5) * .7; const d = R * (.56 + rs(20 + i) * .12); for (let k = 0; k < 9 && toRiver(Math.cos(a) * d, Math.sin(a) * d) < 18; k++) a += .09; return { x: Math.cos(a) * d, z: Math.sin(a) * d, h: [1, .92, .8, .65][(i + first) % 4] }; });
  for (let q = -n; q <= n; q++) for (let r = -n * 2; r <= n * 2; r++) {
    const x = 1.5 * HX * q, z = Q3 * HX * (r + q / 2), d = Math.hypot(x, z); if (d > R * (.93 + noise(x * .05 + 9, z * .05) * .12)) continue;
    let h = (noise(x * .022 + 3, z * .022 + 7) * .75 + noise(x * .06, z * .06) * .25 - .38) * .75;
    for (const p of peaks) { const e = Math.hypot(x - p.x, z - p.z) / (R * .34); h = Math.max(h, p.h * (1 - e * e * .95) - (noise(x * .09, z * .09) - .5) * .22); }
    h *= clamp((d - 14) / 26, 0, 1);
    const river = toRiver(x, z) < 5.4 && d > 16;
    tiles.set(key(q, r), { q, r, x, z, d, lv: river ? -1 : clamp(Math.round(h * levels), 0, levels), river, n: hash(q, r), path: 0 });
  }
  const nb = (t, i) => tiles.get(key(t.q + DIR[i][0], t.r + DIR[i][1]));
  /* shortest walk from the centre; big height jumps are expensive, so paths wind around hills */
  const start = tiles.get(key(0, 0)), best = new Map([[start, 0]]), from = new Map(), heap = [[0, start]];
  const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const a = heap[0], b = heap.pop(); if (heap.length) { heap[0] = b; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return a; };
  while (heap.length) { const [c, t] = pop(); if (c > best.get(t)) continue; for (let i = 0; i < 6; i++) { const u = nb(t, i); if (!u) continue; const dl = Math.abs(Math.max(0, u.lv) - Math.max(0, t.lv)), k = c + 1 + dl * .8 + (dl > 1 ? (dl - 1) * 14 : 0) + (u.river ? 3 : 0) + u.n * .8; if (k < (best.get(u) ?? 1e9)) { best.set(u, k); from.set(u, t); push([k, u]); } } }
  for (const p of peaks) { let t = null, b = 1e9; for (const u of tiles.values()) { const e = Math.hypot(u.x - p.x, u.z - p.z) - u.lv * 2; if (e < b) { b = e; t = u; } } p.t = t; const line = []; for (let u = t; u; u = from.get(u)) line.unshift(u);
    for (let i = 1; i < line.length - 1;) { const a = line[i - 1], b = line[i + 1]; if (!line[i].path && !b.path && DIR.some(d => a.q + d[0] === b.q && a.r + d[1] === b.r)) line.splice(i, 1); else i++; }
    line.forEach((u, i) => { if (!u.path) { if (u.river) { u.lv = 0; u.bridge = 1; } if (i) u.lv = clamp(u.lv, line[i - 1].lv - 1, line[i - 1].lv + 1); u.path = 1; u.links = []; } if (i && !u.links.includes(line[i - 1])) { u.links.push(line[i - 1]); line[i - 1].links.push(u); } });
    for (let i = 0; i < 6; i++) { const u = nb(t, i); if (u && !u.path) { u.lv = t.lv; u.clear = 1; } } t.clear = 1; }
  /* a hero climbs one terrace per jump: find the tiles that can be reached and left again, and fill the few pits nobody could leave */
  const flood = ok => { const s = new Set([start]), q = [start]; while (q.length) { const t = q.pop(); for (let i = 0; i < 6; i++) { const u = nb(t, i); if (u && !s.has(u) && ((t.path && u.path && t.links.includes(u)) || ok(t, u))) { s.add(u); q.push(u); } } } return s; };
  let there, back; for (let k = 0; k < 30; k++) { there = flood((t, u) => u.lv - t.lv < 2); back = flood((t, u) => t.lv - u.lv < 2); let fix = 0; for (const t of there) { if (back.has(t)) continue; let low = null; for (let i = 0; i < 6; i++) { const u = nb(t, i); if (u && back.has(u) && !u.path && (!low || u.lv < low.lv)) low = u; } if (!low) continue; if (t.river || t.path) low.lv = t.lv + 1; else t.lv = low.lv - 1; fix = 1; } if (!fix) break; }
  /* corner heights: a ramp edge sits halfway between the two linked tiles */
  for (const t of tiles.values()) { t.y = t.lv * STEP; t.c = [0, 0, 0, 0, 0, 0].map(() => t.y); if (!t.path) continue; const add = [[], [], [], [], [], []]; for (const u of t.links) { const e = edgeTo(t, u), h = (t.y + u.lv * STEP) / 2; add[e].push(h); add[(e + 1) % 6].push(h); } add.forEach((a, i) => { if (a.length) t.c[i] = a.reduce((x, y) => x + y) / a.length; }); }
  function edgeTo(t, u) { const a = Math.atan2(u.z - t.z, u.x - t.x); return ((Math.round((a - PI / 6) / (PI / 3)) % 6) + 6) % 6; }
  function tileAt(x, z) { const q = 2 / 3 * x / HX, r = (-x / 3 + Q3 / 3 * z) / HX; let a = Math.round(q), b = Math.round(r); const c = Math.round(-q - r), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c + q + r); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return tiles.get(key(a, b)); }
  function ground(x, z) { const t = tileAt(x, z); if (!t) return null; if (!t.path) return t.y; const dx = x - t.x, dz = z - t.z; let a = Math.atan2(dz, dx); if (a < 0) a += 2 * PI; const i = Math.min(5, Math.floor(a / (PI / 3))), [ax, az] = corner(i), [bx, bz] = corner(i + 1), D = ax * bz - bx * az, u = (dx * bz - bx * dz) / D, v = (ax * dz - dx * az) / D; return t.y + u * (t.c[i] - t.y) + v * (t.c[(i + 1) % 6] - t.y); }
  const seen = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]; /* two heroes that trees must not hide, and the camera (three.js does not pass it to this material) */ const group = new THREE.Group(), solid = new Map(), solids = (t, x, z, r) => { if (!solid.has(t)) solid.set(t, []); const e = [x, z, r]; solid.get(t).push(e); return e; };
  /* fixed places for the run; the same on both players' screens. Their tiles stay free of trees and rocks. */
  const places = { nest: [], chest: [], shop: [], shrine: [], magnet: [] }; {
    const all = [], free = [...tiles.values()].filter(t => there.has(t) && back.has(t) && !t.river && !t.path && !t.clear && [0, 1, 2, 3, 4, 5].filter(i => { const u = nb(t, i); return u && !u.river && Math.abs(u.lv - t.lv) < 2; }).length > 4).sort((a, b) => hash(a.q + 11, a.r + 5) - hash(b.q + 11, b.r + 5));
    const put = (kind, n, own, other, min, max) => { for (const t of free) { if (places[kind].length >= n) return; if (t.d < min || t.d > max || all.some(o => Math.hypot(o.x - t.x, o.z - t.z) < (o.kind === kind ? own : other))) continue; const o = { kind, x: t.x, z: t.z, t }; t.clear = 1; all.push(o); places[kind].push(o); } };
    put('nest', 1, 0, 0, 24, 32); put('shop', 3, R * .55, 18, 26, R * .62); put('shrine', 6, R * .38, 20, 34, R * .86); put('nest', 24, R * .24, 17, 40, R * .9); put('chest', 16, R * .2, 13, 14, R * .9); put('magnet', 5, R * .4, 13, 26, R * .85);
    for (const t of tiles.values()) if (all.some(o => Math.hypot(o.x - t.x, o.z - t.z) < (o.kind === 'chest' ? 7 : 11.5))) t.open = 1; // clearing, so trees never hide a place
    for (const o of all) if (o.kind !== 'nest') o.solid = solids(o.t, o.x, o.z, { chest: .75, shop: 1.5, shrine: .7, magnet: 1.35 }[o.kind]);
    /* which monsters live in which nest: the tougher ones further out, all kinds about equally often, and neighbours differ */
    const used = NEST_KINDS.map(() => 0); places.nest.forEach((o, i) => { let b = 0, q = 1e9; NEST_KINDS.forEach((n, k) => { if (o.t.d < n.out * R || (!i && k)) return; let v = used[k] * 10 + hash(o.t.q + k * 7, o.t.r + 3) * 9; for (const u of places.nest.slice(0, i)) if (u.breed === k) v += Math.max(0, 70 - Math.hypot(u.x - o.x, u.z - o.z)) * .4; if (v < q) { q = v; b = k; } }); o.breed = b; used[b]++; });
  }
  if (places.nest.length < 20 || places.chest.length < 13 || places.shop.length < 3 || places.shrine.length < 5 || places.magnet.length < 4 || !peaks.every(p => p.t.lv > 2)) return null;
  buildTerrain(); const spots = decorate();
  /* corners below a higher terrace get less light from the sky */
  function shadeAt(t, i, c) { let n = 0; for (const e of [i + 5, i]) { const a = PI / 6 + (e % 6) * PI / 3, u = tileAt(t.x + Math.cos(a) * Q3 * HX, t.z + Math.sin(a) * Q3 * HX); if (u) n += clamp(u.lv - Math.max(0, t.lv), 0, 2); } return n ? c.clone().multiplyScalar(1 - Math.min(.42, n * .15)) : c; }
  function buildTerrain() {
    const p = [], c = [], tri = (a, b, d, ca, cb, cd) => { p.push(...a, ...b, ...d); for (const k of [ca, cb, cd]) c.push(k.r, k.g, k.b); };
    const gs = ['#1f9f90', '#26ab93', '#17917f'].map(col), hi = col('#8fd6a0'), path = col('#9a665c'), path2 = col('#a8736a'), wet = new Set(), sand = col('#a3906c'), sand2 = col('#7d7560'), wood = col('#a9774d'), water = col(real ? '#0f6f8c' : '#2cc3da'), turf = col('#127378'), dirt = col('#7a4a44'), cl = col('#4a3f63'), cl2 = col('#352d50'), ab = col(SKY.abyss), foam = col('#ffffff'), low = col(SKY.low);
    for (const t of tiles.values()) {
      const bed = real && t.river && !t.bridge ? 1 : 0, base = bed ? sand.clone().lerp(sand2, t.n) : t.bridge ? wood : t.path ? (t.n > .5 ? path : path2) : t.river ? water : gs[Math.floor(t.n * 3)].clone().lerp(hi, clamp(t.lv / levels, 0, 1) * .55), C = i => { const [a, b] = corner(i); return [t.x + a, t.c[(i + 6) % 6] - bed, t.z + b]; };
      for (let i = 0; i < 6; i++) {
        const A = C(i), B = C(i + 1); tri([t.x, t.y - bed, t.z], B, A, base, shadeAt(t, i + 1, base), shadeAt(t, i, base));
        const ang = PI / 6 + i * PI / 3, u = tileAt(t.x + Math.cos(ang) * Q3 * HX, t.z + Math.sin(ang) * Q3 * HX); let na = -46, nb2 = -46;
        if (u) { const e = edgeTo(u, t); na = u.c[(e + 1) % 6]; nb2 = u.c[e]; if (real && u.river && !u.bridge) { na--; nb2--; } }
        if (bed) { wet.add(t); if (!u || !u.river || u.bridge) (t.bank = t.bank || []).push([A[0], A[2], B[0], B[2], u ? 0 : 1]); }
        if (!real && t.river && u && !u.river && !u.bridge) { const f = k => [t.x + corner(i + (k > 1 ? 1 : 0))[0] * .93, t.y + .03, t.z + corner(i + (k > 1 ? 1 : 0))[1] * .93]; const a2 = [A[0], t.y + .03, A[2]], b2 = [B[0], t.y + .03, B[2]]; tri(a2, f(1), b2, foam, foam, foam); tri(b2, f(1), f(2), foam, foam, foam); }
        if (A[1] <= na + .01 && B[1] <= nb2 + .01) continue;
        const bands = t.river ? [[-14, water, water.clone().lerp(ab, .6)], [-46, water.clone().lerp(ab, .6), low]] : t.path ? [[-.5, dirt, dirt], [-8, cl, cl2], [-46, cl2, ab]] : [[-.34, turf, turf], [-.52, dirt, dirt], [-9, cl, cl2], [-46, cl2, ab]];
        let ya = A[1], yb = B[1]; for (const [dy, k1, k2] of bands) { const za = dy < -20 ? na : Math.max(na, A[1] + dy), zb = dy < -20 ? nb2 : Math.max(nb2, B[1] + dy); const wa = Math.min(ya, za), wb = Math.min(yb, zb); if (wa < ya - .001 || wb < yb - .001) { const a = [A[0], ya, A[2]], b = [B[0], yb, B[2]], e = [B[0], wb, B[2]], f = [A[0], wa, A[2]]; tri(a, b, e, k1, k1, k2); tri(a, e, f, k1, k2, k2); } ya = wa; yb = wb; }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = m.castShadow = true; group.add(m);
    if (wet.size) {
      const wp = [], wi = [], LVL = .14, N = 4, segs = t => { const l = [...(t.bank || [])]; for (let i = 0; i < 6; i++) { const u = nb(t, i); if (u?.bank) l.push(...u.bank); } return l.filter(s => !s[4]); };
      const far = (l, x, z) => { let m = 6; for (const [ax, az, bx, bz] of l) { const dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, Math.hypot(x - ax - dx * u, z - az - dz * u)); } return m; };
      for (const t of wet) { const l = segs(t), put = (x, z) => { wp.push(x, t.y + LVL, z); wi.push(far(l, x, z), 0); };
        for (let i = 0; i < 6; i++) { const [ax, az] = corner(i), [bx, bz] = corner(i + 1), at = (a, b) => put(t.x + (ax * a + bx * b) / N, t.z + (az * a + bz * b) / N); for (let a = 0; a < N; a++) for (let b = 0; a + b < N; b++) { at(a, b); at(a, b + 1); at(a + 1, b); if (a + b < N - 1) { at(a + 1, b); at(a, b + 1); at(a + 1, b + 1); } } }
        for (const [ax, az, bx, bz, out] of t.bank || []) if (out) { const y0 = t.y + LVL, k = 1.012, q = [[ax, y0, az, .002], [bx, y0, bz, .002], [bx * k, y0 - 40, bz * k, 1], [ax * k, y0 - 40, az * k, 1]]; for (const m of [0, 1, 2, 0, 2, 3]) { wp.push(q[m][0], q[m][1], q[m][2]); wi.push(0, q[m][3]); } }
      }
      const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); w.setAttribute('info', new THREE.Float32BufferAttribute(wi, 2)); const q = new THREE.Mesh(w, waterMat(riv)); q.renderOrder = 1; group.add(q); group.userData.water = q.material.uniforms;
    }
  }
  function merged(parts) { const p = [], n = [], c = []; for (const [g, color, m, tint = .7] of parts) { const q = (g.index ? g.toNonIndexed() : g).clone().applyMatrix4(m); q.computeVertexNormals(); q.computeBoundingBox(); const k = col(color), b = q.boundingBox, a = q.attributes; for (let i = 0; i < a.position.count; i++) { p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); const s = tint + (1.08 - tint) * (a.position.getY(i) - b.min.y) / (b.max.y - b.min.y || 1); c.push(k.r * s, k.g * s, k.b * s); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; }
  function decorate() {
    const bx = (a, b, c) => new THREE.BoxGeometry(a, b, c), cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s), cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s);
    const jag = (r, h) => { const g = cone(r, h, 12).toNonIndexed(), a = g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) < 0) { const an = Math.round(Math.atan2(a.getZ(i), a.getX(i)) / (PI / 6)); const s = Math.hypot(a.getX(i), a.getZ(i)) < .01 ? 1 : an % 2 ? .74 : 1.06; a.setXYZ(i, a.getX(i) * s, a.getY(i) - (an % 2 ? 0 : .22), a.getZ(i) * s); } return g; };
    const G = {
      fir: merged([[cyl(.2, .3, 1.6), '#4b3550', M(0, .8, 0)], [jag(1.7, 2.1), '#2454a0', M(0, 2, 0)], [jag(1.4, 1.9), '#2a5dac', M(.05, 3.1, 0, 0, .5)], [jag(1.05, 1.7), '#3269ba', M(0, 4.1, .04, 0, 1)], [jag(.68, 1.5), '#3b78c8', M(0, 5.05, 0, 0, 1.6)]]),
      young: merged([[cyl(.12, .16, .8), '#4b3550', M(0, .4, 0)], [jag(1, 1.4), '#2b63b0', M(0, 1.2, 0)], [jag(.7, 1.3), '#3b78c8', M(0, 1.95, 0, 0, .5)]]),
      rock: merged([[new THREE.DodecahedronGeometry(1), '#5c5c80', M(0, .35, 0, .3, .4, .2)], [new THREE.DodecahedronGeometry(.6), '#6d6d94', M(1, .15, .3, .9, .1, .4)]]),
      stump: merged([[cyl(.42, .52, .6), '#8a5238', M(0, .3, 0)], [cyl(.4, .4, .04), '#f0c592', M(0, .62, 0)], [cyl(.22, .22, .05), '#c98a5c', M(0, .63, 0)]]),
      grass: merged([-.3, .1, .4].map((o, i) => [cone(.05, .5 - i * .07, 4), '#3cc4a4', M(o, .2, o * .7 * (i % 2 ? 1 : -1), .15, i, o * .6)])),
      flower: merged([[cyl(.02, .02, .35, 4), '#1f9f90', M(0, .17, 0)], [new THREE.IcosahedronGeometry(.1, 0), '#ffb79c', M(0, .38, 0), .9]]),
      tower: merged([[bx(3.1, .35, 2.7), '#6f6a80', M(0, .1, 0)], [bx(2.7, 1.9, 2.3), '#7a4a30', M(0, 1.2, 0)],
        ...[.45, .85, 1.25, 1.65, 2.05].flatMap((y, i) => [-1, 1].flatMap(k => [[cyl(.21, .21, 3.05, 6), i % 2 ? '#9a6540' : '#8a5636', M(0, y, k * 1.17, 0, 0, PI / 2)], [cyl(.21, .21, 2.65, 6), i % 2 ? '#8a5636' : '#9a6540', M(k * 1.36, y + .06, 0, PI / 2, 0, 0)]])),
        [cyl(1.36, 1.36, 2.7, 3).rotateY(PI / 2).scale(.55, 1, 1), '#80502f', M(0, 2.5, 0, 0, 0, PI / 2)],
        ...[-1, 1].flatMap(k => [[bx(3.7, .16, 2.05), '#5d3a2a', M(0, 2.92, k * .82, k * .72, 0, 0)], [bx(3.75, .1, .5), '#7b9a4a', M(.1, 2.62, k * 1.32, k * .72, 0, 0)], [bx(1.5, .1, .55), '#6b8a42', M(-.8, 3.25, k * .56, k * .72, 0, 0)]]),
        [cyl(.14, .14, 3.85, 6), '#4a2d22', M(0, 3.56, 0, 0, 0, PI / 2)], [bx(.55, 1.6, .55), '#7d7890', M(.95, 3.45, -.55)], [bx(.7, .18, .7), '#5f5a72', M(.95, 4.25, -.55)],
        [bx(.8, 1.45, .14), '#4f2f20', M(-.45, 1.02, 1.36)], [bx(.95, .14, .2), '#c08a55', M(-.45, 1.8, 1.38)], [new THREE.IcosahedronGeometry(.06, 0), '#e8ab34', M(-.17, 1, 1.46)], [bx(1.1, .18, .5), '#8d879c', M(-.45, .2, 1.6)],
        [bx(.68, .62, .12), '#c08a55', M(.72, 1.35, 1.37)], [bx(.5, .44, .14), '#ffd98a', M(.72, 1.35, 1.38)], [bx(.06, .5, .16), '#c08a55', M(.72, 1.35, 1.39)], [bx(.14, .5, .56), '#ffd98a', M(1.56, 1.4, .1)]])
    };
    G.rock = rockGeo();
    const put = {}; for (const k in G) put[k] = [];
    const add = (k, x, y, z, s, a) => put[k].push(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), V(s, s * (k === 'fir' ? .9 + hash(x, z) * .35 : 1), s)));
    /* no tree stands closer than this to another tree or rock, so that heroes can walk through every forest and see the monsters in it */
    const near = new Map(), cellOf = (x, z) => Math.floor(x / TREE_GAP) * 4096 + Math.floor(z / TREE_GAP), stand = (x, z) => { const k = cellOf(x, z); if (!near.has(k)) near.set(k, []); near.get(k).push([x, z]); };
    const roomy = (x, z) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of near.get(cellOf(x + i * TREE_GAP, z + j * TREE_GAP)) || []) if (Math.hypot(x - s[0], z - s[1]) < TREE_GAP) return false; return true; };
    for (const t of tiles.values()) {
      const h = hash(t.q + 40, t.r + 7), forest = noise(t.x * .035 + 50, t.z * .035); if (t.river || t.clear) continue;
      const slot = i => { const a = i * 2.1 + t.n * 6, d = i ? 1.5 : .3; return [t.x + Math.cos(a) * d, t.z + Math.sin(a) * d]; };
      if (!t.path) {
        if (!t.open && t.d > 13 && (forest > .5 ? h < .62 : h < .13)) { const m = forest > .62 ? 1 + Math.floor(t.n * 2.6) : 1; for (let i = 0; i < m; i++) { const [x, z] = slot(i); if (!roomy(x, z)) continue; stand(x, z); const s = .8 + hash(i, t.n) * .75, k = hash(t.n, i) > .78 ? 'young' : 'fir'; add(k, x, t.y, z, s, t.n * 9 + i); solids(t, x, z, .42 * s); } }
        else if (!t.open && t.d > 24 && h > .985 && t.lv < levels * .7) { stand(t.x, t.z); add('tower', t.x, t.y, t.z, 1, t.n * 6); solids(t, t.x, t.z, 2.2); }
        else if (!t.open && t.d > 13 && h > .9) { if (!roomy(t.x, t.z)) continue; const s = .6 + t.n * 1.1; stand(t.x, t.z); add('rock', t.x, t.y, t.z, s, t.n * 6); solids(t, t.x, t.z, s * .85); }
        else if (h > .87) add('stump', t.x + 1, t.y, t.z, .9, t.n);
        for (let i = 0; i < 3; i++) { const a = hash(i, t.n) * 6.3, d = .6 + hash(t.n, i) * 1.8; add(i === 2 && h > .6 ? 'flower' : 'grass', t.x + Math.cos(a) * d, t.y, t.z + Math.sin(a) * d, .8 + t.n * .5, a); }
      }
    }
    const beams = [];
    for (const p of peaks) { const { x, z, y } = p.t; p.solid = solids(p.t, x, z, .9); p.plates = []; for (const k of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, .16, 6), new THREE.MeshLambertMaterial({ color: k < 0 ? '#ffd24a' : '#ff6f91' })); m.position.set(x + k * 3.4, y + .08, z); m.receiveShadow = true; group.add(m); p.plates.push(m); } const b = new THREE.Mesh(new THREE.CylinderGeometry(.5, .9, 60, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: .32, depthWrite: false, fog: false, side: THREE.DoubleSide })); b.position.set(x, y + 31, z); group.add(b); beams.push(b); }
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    /* trees between the camera and a hero turn see-through. A fine dot pattern does it, so nothing needs sorting; shadows stay. */
    const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true }); treeMat.onBeforeCompile = q => {
      q.uniforms.seen = { value: seen };
      q.vertexShader = 'uniform vec3 seen[3];varying float vSee;float hides(vec3 t,vec3 h,float w){vec2 a=seen[2].xz,d=h.xz-a;float u=clamp(dot(t.xz-a,d)/max(dot(d,d),.01),0.,1.);return 1.-smoothstep(w,w+1.3,length(t.xz-a-d*u));}\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 root=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float w=1.75*length(instanceMatrix[0].xyz);vSee=.8*max(max(hides(root,seen[0],w),hides(root,seen[1],w)),1.-smoothstep(w+1.4,w+3.,distance(root.xz,seen[2].xz)));vSee=max(vSee,1.-smoothstep(w,w+1.2,distance(root.xz,seen[2].xz)));');
      q.fragmentShader = 'varying float vSee;\n' + q.fragmentShader.replace('void main() {', 'void main() {\nif(vSee>.01){vec2 f=mod(floor(gl_FragCoord.xy),4.);vec2 h=mod(f,2.),k=floor(f/2.);float b=(4.*mod(2.*h.x+3.*h.y,4.)+mod(2.*k.x+3.*k.y,4.)+.5)/16.;if(b<vSee)discard;}');
    };
    /* the same trees with a fraction of the triangles, for those far away */
    const FAR = { fir: merged([[cone(1.6, 2.1, 6), '#2454a0', M(0, 2, 0)], [cone(1.3, 1.9, 6), '#2a5dac', M(.05, 3.1, 0, 0, .5)], [cone(.98, 1.7, 5), '#3269ba', M(0, 4.1, .04, 0, 1)], [cone(.62, 1.5, 5), '#3b78c8', M(0, 5.05, 0, 0, 1.6)]]), young: merged([[cone(.94, 1.4, 5), '#2b63b0', M(0, 1.2, 0)], [cone(.65, 1.3, 5), '#3b78c8', M(0, 1.95, 0, 0, .5)]]) };
    const cells = [], size = 48, far = { grass: 55, flower: 55, stump: 90, rock: 120 };
    for (const k in G) { const by = {}; for (const a of put[k]) { const e = a.elements, id = Math.floor(e[12] / size) + ',' + Math.floor(e[14] / size); (by[id] = by[id] || []).push(a); }
      for (const id in by) { const l = by[id], g = new THREE.BufferGeometry(); for (const n in G[k].attributes) g.setAttribute(n, G[k].attributes[n]); const b = new THREE.Box3(); l.forEach(a => b.expandByPoint(V(a.elements[12], a.elements[13], a.elements[14]))); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 8; let lo = null; if (FAR[k]) { lo = new THREE.BufferGeometry(); for (const n in FAR[k].attributes) lo.setAttribute(n, FAR[k].attributes[n]); lo.boundingSphere = g.boundingSphere; } const m = new THREE.InstancedMesh(g, k === 'fir' || k === 'young' ? treeMat : mat, l.length); l.forEach((a, i) => m.setMatrixAt(i, a)); m.castShadow = !['grass', 'flower'].includes(k); m.receiveShadow = true; group.add(m); cells.push({ m, c: g.boundingSphere.center, r: g.boundingSphere.radius, far: far[k] || 175, hi: g, lo }); } }
    return { trees: put.fir.length + put.young.length, towers: put.tower.length, cells, beams };
  }
  function blocked(x, z, r) { const t = tileAt(x, z); if (!t) return null; for (let i = -1; i < 6; i++) { const u = i < 0 ? t : nb(t, i), l = u && solid.get(u); if (l) for (const s of l) if (!s.off && Math.hypot(x - s[0], z - s[1]) < s[2] + r) return s; } return null; }
  function chart(cv) { const x = cv.getContext('2d'), k = cv.width / (diam * 1.1); x.clearRect(0, 0, cv.width, cv.height); for (const t of tiles.values()) { const f = clamp(t.lv / levels, 0, 1); x.fillStyle = t.river ? '#2cc3da' : t.path ? '#e0a48f' : (([a, b, c, u, v, w]) => `rgb(${a + f * u},${b + f * v},${c + f * w})`)(LOOKS[look].chart); x.beginPath(); for (let i = 0; i < 6; i++) { const [a, b] = corner(i); x.lineTo(cv.width / 2 + (t.x + a * 1.08) * k, cv.height / 2 + (t.z + b * 1.08) * k); } x.fill(); } return k; }
  let max = 0; for (const t of tiles.values()) max = Math.max(max, t.y);
  return { seed, seen, group, tiles, ground, tileAt, blocked, nb, chart, peaks, places, R, diam, max, spots, cull(x, z, view = 1) { for (const c of spots.cells) { const l = Math.hypot(c.c.x - x, c.c.z - z) - c.r; c.m.visible = l < c.far * view; if (c.lo) c.m.geometry = l > 34 * view ? c.lo : c.hi; } }, dispose() { for (const c of spots.cells) { c.hi.dispose(); c.lo?.dispose(); } group.traverse(o => { if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); o.material?.dispose?.(); }); } };
}

let rip = null;
function ripples() { if (rip) return rip; const N = 256, H = (x, y) => { let v = 0; for (let i = 0; i < 14; i++) { const a = hash(i, 1) * 6.28, k = 1 + Math.floor(hash(i, 2) * 7); v += Math.sin((Math.round(Math.cos(a) * k) * x + Math.round(Math.sin(a) * k) * y) / N * 2 * PI + hash(i, 3) * 6) / (1 + k * .55); } return v; }; const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h = H(i, j), n = V((h - H(i + 1, j)) * 2.6, (h - H(i, j + 1)) * 2.6, 1).normalize(), k = (j * N + i) * 4; d.data[k] = n.x * 127 + 128; d.data[k + 1] = n.y * 127 + 128; d.data[k + 2] = n.z * 127 + 128; d.data[k + 3] = 255; } x.putImageData(d, 0, 0); rip = new THREE.CanvasTexture(c); rip.wrapS = rip.wrapT = THREE.RepeatWrapping; return rip; }
// angular boulder: few big facets, each with its own shade, a little moss on the flat tops
function rockGeo() {
  const p = [], c = [], a = V(0, 0, 0), b = V(0, 0, 0), stone = ['#6a6b86', '#5a5b78', '#7b7c98', '#64657f'].map(col), moss = col('#3f8f78');
  for (const [size, ox, oz, sd, tall] of [[1, 0, 0, 1, 1.05], [.55, 1.05, .35, 5, .8], [.34, -.85, .75, 9, .7]]) {
    const g = new THREE.IcosahedronGeometry(1, 0), P = g.attributes.position; let quads = []; for (let i = 0; i < P.count; i++) { const v = V(P.getX(i), P.getY(i), P.getZ(i)), k = hash(Math.round(v.x * 50) + sd, Math.round(v.y * 50) * 3 + Math.round(v.z * 50) * 7), f = .74 + k * .5; quads.push(V(v.x * f * 1.15, Math.max(-.35, v.y * f * tall), v.z * f)); }
    for (let i = 0; i < quads.length; i += 3) { const t = quads.slice(i, i + 3), n = b.copy(t[1]).sub(t[0]).cross(a.copy(t[2]).sub(t[0])).normalize().clone(), k = stone[Math.floor(hash(i, sd) * 4)].clone().lerp(moss, n.y > .72 ? .6 : 0); for (const v of t) { p.push(v.x * size + ox, v.y * size + .3 * size, v.z * size + oz); c.push(k.r, k.g, k.b); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

/* river: depth colour, sky reflection, sun glints, ripples that follow the bends, foam at the banks */
const RIVER = 'uniform vec4 riv;vec2 flow(vec3 p){float u=p.x*riv.x+p.z*riv.y,v=p.z*riv.x-p.x*riv.y;return vec2(u+8.-sin(v*.035+riv.z)*riv.w,v);}'
  /* height of the waves and its slope across and along the river: four swells that run downstream at different speeds */
  + 'vec3 wave(vec2 f,float t){vec3 r=vec3(0.);vec4 k;float a;k=vec4(.35,1.15,2.6,.050);a=f.x*k.x+f.y*k.y-t*k.z;r+=k.w*vec3(sin(a),k.xy*cos(a));k=vec4(-.8,1.7,3.7,.030);a=f.x*k.x+f.y*k.y-t*k.z;r+=k.w*vec3(sin(a),k.xy*cos(a));k=vec4(1.5,.7,2.1,.026);a=f.x*k.x+f.y*k.y-t*k.z;r+=k.w*vec3(sin(a),k.xy*cos(a));k=vec4(-1.9,2.6,5.2,.014);a=f.x*k.x+f.y*k.y-t*k.z;r+=k.w*vec3(sin(a),k.xy*cos(a));return r;}';
function waterMat(riv) {
  return new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, rip: { value: ripples() }, haze: { value: col(SKY.haze) }, sun: { value: V(...SUN).normalize() }, riv: { value: new THREE.Vector4(...riv) } },
    vertexShader: 'uniform float time;attribute vec2 info;varying vec3 vP;varying vec2 vI;' + RIVER + 'void main(){vP=position;vI=info;if(info.y<.001)vP.y+=wave(flow(position),time).x*(.35+.65*smoothstep(0.,1.5,info.x));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragmentShader: `uniform float time;uniform sampler2D rip;uniform vec3 haze,sun;varying vec3 vP;varying vec2 vI;${RIVER}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 a=mix(vec3(1.,.83,.72),vec3(.62,.80,.76),smoothstep(0.,.32,y));return mix(a,vec3(.20,.62,.62),smoothstep(.3,.9,y));}
void main(){
 float dist=length(cameraPosition-vP);vec3 V0=normalize(cameraPosition-vP);
 if(vI.y>.001){ // waterfall
  float s=texture2D(rip,vec2((vP.x+vP.z)*.21,vP.y*.035+time*.55)).r,q=texture2D(rip,vec2((vP.x-vP.z)*.5,vP.y*.08+time*.9)).g;float w=smoothstep(.5,.78,s*.6+q*.5);
  vec3 c=mix(vec3(.05,.36,.46),vec3(.86,.97,1.),w*.8+.5*smoothstep(.12,0.,vI.y));c=mix(c,haze*.8,smoothstep(.2,1.,vI.y));gl_FragColor=vec4(c,mix(.95,.0,smoothstep(.55,1.,vI.y)));return;}
 vec2 f=flow(vP);float mid=smoothstep(0.,3.2,vI.x);float sp=mix(.35,1.,mid);
 /* the current is fast in the middle and slow at the banks */
 vec2 n1=texture2D(rip,f*vec2(.13,.07)-vec2(0.,time*.14)).xy,n2=texture2D(rip,f*vec2(.31,.2)+vec2(time*.03,-time*.31)).xy,n3=texture2D(rip,f*vec2(.83,.6)+vec2(-time*.09,-time*.62)).xy;
 vec3 wv=wave(f,time);vec2 n=(n1-.5)*.30+(n2-.5)*.34+(n3-.5)*.26;n=n*sp-wv.yz*(.5+.9*mid);n*=mix(1.,.3,smoothstep(25.,130.,dist));vec3 N=normalize(vec3(n.x*riv.x-n.y*riv.y,1.,n.x*riv.y+n.y*riv.x));
 float depth=smoothstep(.1,3.6,vI.x+n.x*1.6);float cosv=max(dot(N,V0),0.);float fr=.03+.97*pow(1.-cosv,5.);
 vec3 body=mix(vec3(.20,.70,.68),vec3(.02,.36,.47),depth);body+=vec3(.05,.17,.14)*(max(n.x+n.y,0.)*2.+wv.x*4.);
 vec3 R=reflect(-V0,N);R.y=abs(R.y);vec3 c=mix(body,sky(R),clamp(fr*.8,0.,.62));
 vec3 H=normalize(sun+V0);float g=pow(max(dot(N,H),0.),420.)*1.5+pow(max(dot(N,H),0.),60.)*.13;c+=vec3(1.,.93,.8)*g;
 float lace=texture2D(rip,f*vec2(.42,.3)-vec2(time*.02,time*.1)).b*.0+n2.x*.9+n3.y*.7;float edge=vI.x+sin(time*1.1+vP.z*.5+vP.x*.3)*.1;float foam=smoothstep(.42,.05,edge+(lace-.8)*.7)*.8+smoothstep(1.05,1.2,lace)*.22*mid;
 /* foam that drifts along in long torn streaks, and white tips on the higher waves */
 float st1=texture2D(rip,f*vec2(.36,.045)-vec2(sin(f.y*.12)*.05,time*.115)).x,st2=texture2D(rip,f*vec2(.95,.16)-vec2(0.,time*.42)).y;float drift=smoothstep(.60,.74,st1*.62+st2*.42)*.55*mid;float tip=smoothstep(.04,.10,wv.x)*smoothstep(.46,.66,st1*.5+st2*.5)*.4*mid;foam=max(foam,max(drift,tip)*smoothstep(110.,30.,dist));
 c=mix(c,vec3(.93,.99,1.),clamp(foam,0.,.85));float a=mix(.42,.9,depth);a=max(a,max(fr,foam));
 c=mix(c,haze,smoothstep(40.,190.,dist));gl_FragColor=vec4(c,a);}` });
}

function skyDome() {
  const cv = document.createElement('canvas'), w = cv.width = 2048, h = cv.height = 1024, x = cv.getContext('2d'), hz = h * .5; let g = x.createLinearGradient(0, h * .12, 0, hz);
  ['#2fae98', '#7fcbb2', '#f3b09c', '#ffd0b6'].forEach((c, i) => g.addColorStop([0, .45, .8, 1][i], dye(c))); x.fillStyle = g; x.fillRect(0, 0, w, hz);
  const wrap = f => { f(0); f(w); f(-w); }, sx = w * .62, sy = h * .3;
  g = x.createRadialGradient(sx, sy, 20, sx, sy, 330); g.addColorStop(0, 'rgba(255,236,205,.75)'); g.addColorStop(1, 'rgba(255,200,170,0)'); x.fillStyle = g; x.fillRect(0, 0, w, hz); x.fillStyle = dye('#fff6e2'); x.beginPath(); x.arc(sx, sy, 38, 0, 7); x.fill();
  x.fillStyle = dye('#ffd3cd'); for (let c = 0; c < 6; c++) wrap(o => { const cx = c * w / 6 + hash(c, 1) * 160 + o, cy = h * (.43 + hash(c, 2) * .03); for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(cx + i * 26, cy - Math.sin(i / 8 * PI) * 38, 24 + hash(i, c) * 22, 0, 7); x.fill(); } });
  x.strokeStyle = 'rgba(255,240,232,.8)'; x.lineCap = 'round'; for (let i = 0; i < 26; i++) wrap(o => { const a = hash(i, 5) * w + o, b = h * (.16 + hash(i, 6) * .24), l = 70 + hash(i, 7) * 190; x.lineWidth = 1.5 + hash(i, 8) * 4; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + l * .5, b - l * .06, a + l, b - l * .16); x.stroke(); });
  [['#a9d9d6', 105, 7], ['#7cc4c9', 70, 11], ['#64b4c2', 42, 17]].forEach(([c, a, n], j) => { x.fillStyle = dye(c); for (let i = 0; i < n; i++) wrap(o => { const cx = (i + hash(i, j)) * w / n + o, ph = a * (.6 + hash(i, j + 3) * .6), b = w / n * .8; x.beginPath(); x.moveTo(cx - b, hz + 6); x.lineTo(cx - b * .4, hz - ph * .55); x.lineTo(cx - 6, hz - ph); x.lineTo(cx + 10, hz - ph * .94); x.lineTo(cx + b * .5, hz - ph * .4); x.lineTo(cx + b, hz + 6); x.fill(); }); });
  g = x.createLinearGradient(0, hz, 0, h * .8); g.addColorStop(0, SKY.haze); g.addColorStop(.35, SKY.abyss); g.addColorStop(1, SKY.low); x.fillStyle = g; x.fillRect(0, hz, w, h);
  const m = new THREE.Mesh(new THREE.SphereGeometry(500, 40, 24), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.BackSide, fog: false, depthWrite: false })); m.renderOrder = -1; m.frustumCulled = false; return m;
}
