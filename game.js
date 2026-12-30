'use strict';
{
const $ = i => document.getElementById(i), R = Math.random, KEY = 'monster-schlacht-game', COL = ['#ffd24a', '#ff86a3'];
const heroOf = id => HEROES.find(h => h.id === id) || HEROES[0], touch = matchMedia('(pointer:coarse)').matches;
let hero = 'coon', best = 0, muted = false, ren, world, map, sun, mapPic, mapK, G = null, me = null, ratio = Math.min(devicePixelRatio || 1, 1.5), now = 0;
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (HERO_STATS[o.hero]) hero = o.hero; best = num(o.best, 0, 1e5); muted = !!o.muted; } catch (e) {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ hero, best, muted })); } catch (e) {} };
const clockText = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/* ---------- sound ---------- */
let ac; const beepAt = {};
function snd(id, f, f2, d, type = 'square', v = .05, gap = .05) { if (muted || !ac || now - (beepAt[id] ?? -9) < gap) return; beepAt[id] = now; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(); o.stop(t + d); }
const wakeSound = () => { try { ac ||= new AudioContext(); ac.resume(); } catch (e) {} };

/* ---------- scene ---------- */
const cam = new THREE.PerspectiveCamera(58, 1, .1, 1100), foeMesh = [], MAXF = 150;
const partGeo = { b: new THREE.BoxGeometry(1, 1, 1), s: new THREE.IcosahedronGeometry(1, 1), c: new THREE.ConeGeometry(1, 1, 7), y: new THREE.CylinderGeometry(1, 1, 1, 8) };
for (const k in partGeo) if (partGeo[k].index) partGeo[k] = partGeo[k].toNonIndexed();
function foeGeo(m) { const p = [], c = []; for (const [s, k, x, y, z, a, b, d, rx = 0, ry = 0, rz = 0] of m) { const g = partGeo[s].clone().applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(a, b, d))), q = col(k), P = g.attributes.position; for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); const t = k === RED ? 1 : clamp(.72 + (P.getY(i) - y + b) / (2 * b || 1) * .38, .7, 1.1); c.push(q.r * t, q.g * t, q.b * t); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; }
const mats = {}, mat = (c, o = 1, lit) => mats[c + o + (lit || '')] ||= lit ? new THREE.MeshLambertMaterial({ color: c }) : new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o === 1, side: THREE.DoubleSide });
const geo = { s: new THREE.IcosahedronGeometry(1, 1), b: partGeo.b, ring: new THREE.RingGeometry(.88, 1, 44).rotateX(-PI / 2), disc: new THREE.CircleGeometry(1, 36).rotateX(-PI / 2), y: new THREE.CylinderGeometry(1, 1, 1, 10), axe: (() => { const s = new THREE.Shape(); s.moveTo(-.09, -.12); s.lineTo(.12, -.12); s.quadraticCurveTo(.34, -.2, .5, -.42); s.quadraticCurveTo(.66, 0, .5, .42); s.quadraticCurveTo(.34, .2, .12, .12); s.lineTo(-.09, .12); return new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .02, bevelThickness: .03, bevelSegments: 1 }).rotateX(PI / 2); })() };
const pool = {};
function mesh(g, c, o, lit) { const k = g + c + (o || 1) + (lit || ''), m = (pool[k] ||= []).pop() || new THREE.Mesh(geo[g], mat(c, o, lit)); m.k = k; m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); m.visible = true; m.castShadow = !!lit; world.add(m); return m; }
function free(m) { if (!m || !m.parent) return; world.remove(m); pool[m.k].push(m); }
function envLight() { const sc = new THREE.Scene(), c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [[0, '#cfdcdf'], [.38, '#f4e4d6'], [.49, '#fff1e2'], [.52, '#5b6a70'], [1, '#26242e']].forEach(a => g.addColorStop(...a)); x.fillStyle = g; x.fillRect(0, 0, 16, 256); sc.add(new THREE.Mesh(new THREE.SphereGeometry(500, 24, 24), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.BackSide }))); const s = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' })); s.position.set(45, 80, 55); sc.add(s); const p = new THREE.PMREMGenerator(ren); ENV = p.fromScene(sc, .01, 1, 900).texture; p.dispose(); }
let gemMesh, dropMesh = [], glowMesh = [], beam, beam2;
function dropGeos() {
  const flatShape = (pts, c) => { const sh = new THREE.Shape(); pts(sh); const g = new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 1, curveSegments: 5 }).toNonIndexed(); g.center(); g.computeVertexNormals(); const k = col(c), a = []; for (let i = 0; i < g.attributes.position.count; i++) a.push(k.r, k.g, k.b); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return g; };
  return [flatShape(q => { q.moveTo(0, -.5); q.bezierCurveTo(-.75, .02, -.55, .55, -.24, .5); q.quadraticCurveTo(-.05, .46, 0, .24); q.quadraticCurveTo(.05, .46, .24, .5); q.bezierCurveTo(.55, .55, .75, .02, 0, -.5); }, DROPS[0].c),
    foeGeo([['s', '#2b2333', 0, 0, 0, .42, .42, .42], ['y', '#8a7a90', 0, .42, 0, .13, .12, .13], ['y', '#d9b98a', .06, .55, 0, .035, .22, .035, 0, 0, -.4], ['s', '#ff8a3c', .13, .7, 0, .14, .16, .14], ['s', '#ffe08a', .13, .7, 0, .08, .19, .08]]),
    foeGeo([['b', '#e6ecf2', 0, .22, 0, .17, .75, .06], ['c', '#e6ecf2', 0, .7, 0, .1, .22, .05], ['b', '#ff5a2e', 0, -.17, 0, .5, .1, .14], ['y', '#6d3420', 0, -.38, 0, .06, .34, .06], ['s', '#ff5a2e', 0, -.58, 0, .1, .1, .1]]),
    flatShape(q => { q.moveTo(.16, .62); q.lineTo(-.34, -.06); q.lineTo(-.05, -.06); q.lineTo(-.16, -.62); q.lineTo(.34, .12); q.lineTo(.05, .12); q.closePath(); }, DROPS[3].c)];
}
function build() {
  ren = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; envLight();
  world = new THREE.Scene(); world.fog = new THREE.Fog(SKY.haze, 40, 190); world.sky = skyDome(); world.add(world.sky, new THREE.HemisphereLight('#c8ecff', '#54609c', .8)); sun = new THREE.DirectionalLight('#ffe6cf', .62); sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); const s = sun.shadow.camera; s.left = s.bottom = -34; s.right = s.top = 34; s.near = 1; s.far = 220; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; world.add(sun, sun.target);
  map = makeMap(380, 24, true); world.add(map.group); mapPic = document.createElement('canvas'); mapPic.width = mapPic.height = 220; mapK = map.chart(mapPic);
  const fm = new THREE.MeshLambertMaterial({ vertexColors: true }); ENEMIES.forEach((e, i) => { const m = new THREE.InstancedMesh(foeGeo(e.m), fm, e.elite || e.boss ? 8 : MAXF); m.castShadow = true; m.frustumCulled = false; m.count = 0; world.add(m); foeMesh[i] = m; });
  gemMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: '#7dffe0' }), 160);
  dropGeos().forEach((g, i) => { dropMesh[i] = new THREE.InstancedMesh(g, fm, 24); dropMesh[i].castShadow = true; glowMesh[i] = new THREE.InstancedMesh(geo.disc, mat(DROPS[i].c, .45), 24); });
  for (const m of [gemMesh, ...dropMesh, ...glowMesh]) { m.frustumCulled = false; m.count = 0; world.add(m); }
  beam = mesh('y', '#ffffff', .9); beam2 = mesh('y', '#7dffe0', .4); beam.visible = beam2.visible = false;
  // open ground for the plaza view
}
const FX = $('fx'), fxc = FX.getContext('2d'); let vw = 1, vh = 1;
function fit() { vw = innerWidth || 1; vh = innerHeight || 1; ren.setPixelRatio(ratio); ren.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix(); FX.width = vw; FX.height = vh; }

/* ---------- players ---------- */
const st = (p, k) => p.s[k] || 0, maxHp = p => HERO_STATS[p.id].hp + 20 * st(p, 'hp'), up = p => p && !p.down;
function player(id, i, kind, x, z) { const r = makeHero(id, 1), ring = mesh('ring', COL[i]); r.root.scale.setScalar(1.1); world.add(r.root); ring.scale.setScalar(.85); const p = { id, i, kind, r, ring, x, z, y: map.ground(x, z) || 0, dir: 0, vy: 0, air: 0, w: { [HERO_STATS[id].w]: 1 }, s: {}, cd: {}, orb: [], cloud: null, inv: 0, down: false, rev: 0, picks: 0, look: 0, px: 0, pz: 0, fury: 0, swift: 0 }; p.hp = maxHp(p); return p; }
function dropPlayer(p) { world.remove(p.r.root); free(p.ring); p.orb.forEach(free); free(p.cloud); p.orb = []; p.cloud = null; }
const okStep = (p, x, z) => { const g = map.ground(x, z); return g !== null && g - p.y < .95; };
function walk(p, dx, dz, dt, jump) {
  const hs = HERO_STATS[p.id], g0 = map.ground(p.x, p.z) ?? p.y, wet = map.tileAt(p.x, p.z)?.river && p.y < g0 + .1 && p.id !== 'otter', sp = SPEED * hs.sp * (1 + .08 * st(p, 'speed')) * (wet ? .65 : 1) * (p.mired ? .6 : 1) * (p.swift > 0 ? DROPS[3].sp : 1) * dt; p.stuck = false;
  let nx = p.x + dx * sp + p.px * dt, nz = p.z + dz * sp + p.pz * dt; p.px *= 1 - Math.min(1, dt * 5); p.pz *= 1 - Math.min(1, dt * 5);
  if (!okStep(p, nx, nz)) { p.stuck = true; nx = p.x; nz = p.z; for (const t of [.5, -.5, 1, -1, 1.4, -1.4]) { const c = Math.cos(t), s = Math.sin(t), x = p.x + (dx * c - dz * s) * sp * c, z = p.z + (dx * s + dz * c) * sp * c; if (okStep(p, x, z)) { nx = x; nz = z; break; } } }
  const b = map.blocked(nx, nz, .38); if (b) { const l = Math.hypot(nx - b[0], nz - b[1]) || 1, x = b[0] + (nx - b[0]) / l * (b[2] + .39), z = b[1] + (nz - b[1]) / l * (b[2] + .39); if (okStep(p, x, z)) { nx = x; nz = z; } else { nx = p.x; nz = p.z; } }
  p.x = nx; p.z = nz; const g = map.ground(nx, nz) ?? g0; p.vy -= 26 * dt; if (p.air < .12 && jump) { p.vy = hs.jump; p.air = 1; if (p === me) snd('jump', 260, 520, .12, 'triangle', .06); }
  const y = p.y + p.vy * dt; if (y <= g || (p.air < .05 && p.vy <= 0 && p.y - g < .95)) { p.y += (g - p.y) * Math.min(1, dt * 22); if (Math.abs(g - p.y) < .02) p.y = g; p.vy = 0; p.air = 0; } else { p.y = y; p.air += dt; }
  p.mv = Math.hypot(dx, dz) > .05; if (p.mv) turn(p, Math.atan2(dx, dz), dt);
}
function turn(p, a, dt) { let d = a - p.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); p.dir += d * Math.min(1, dt * 12); }
function show(p, dt) { p.r.root.position.set(p.x, p.y + (p.down ? .3 : 0), p.z); p.r.root.rotation.set(p.down ? -PI / 2 : 0, p.dir, 0, 'YXZ'); p.r.root.visible = !(p.inv > 0 && !p.down && Math.floor(now * 18) % 3 === 0); pose(p.r, p.down ? 'idle' : p.air > .1 ? 'jump' : p.mv ? 'run' : 'idle', dt); p.ring.position.set(p.x, (map.ground(p.x, p.z) ?? p.y) + .07, p.z); }

/* ---------- foes ---------- */
let fid = 0; const near = (x, z, r, skip) => { let b = null, q = r; for (const f of G.foes) { if (f.dead || skip?.includes(f)) continue; const d = Math.hypot(f.x - x, f.z - z) - f.d.r; if (d < q) { q = d; b = f; } } return b; };
function addFoe(k, x, z, o = {}) { if (G.foes.length >= MAXF) return null; const g = map.ground(x, z); if (g === null) return null; const d = ENEMIES[k], min = G.t / 60, h = d.hp * (1 + min * .3) * (G.players.length > 1 ? 1.2 : 1) * (o.k || 1), f = { id: fid = (fid + 1) % 8000, k, d, x, z, y: g - 1, hp: h, max: h, sc: d.sc * (o.k || 1), kid: !!o.k, t: R() * 6, hit: 0, slow: 0, dash: 2 + R() * 2, born: 0, dir: 0 }; G.foes.push(f); return f; }
function ringSpot(a = 24, b = 36) { const l = G.players.filter(up), p = l[Math.floor(R() * l.length)] || G.players[0]; for (let i = 0; i < 12; i++) { const t = R() * 6.28, d = a + R() * (b - a), x = p.x + Math.cos(t) * d, z = p.z + Math.sin(t) * d; if (map.ground(x, z) !== null) return [x, z]; } return null; }
function director(dt) {
  const min = G.t / 60, two = G.players.length > 1; G.spawn -= dt; const want = Math.min(MAXF - 14, (16 + min * 15) * (two ? 1.15 : 1)) * (G.boss ? .5 : 1);
  if (G.spawn <= 0 && G.foes.length < want) { G.spawn = .16; const open = ENEMIES.map((d, k) => [d, k]).filter(([d]) => d.n && min >= d.from), tot = open.reduce((s, [d]) => s + d.n, 0); let r = R() * tot; const [, k] = open.find(([d]) => (r -= d.n) < 0) || open[0], s = ringSpot(); if (s) addFoe(k, ...s); }
  if (!G.boss && min >= G.nextElite) { G.nextElite += two ? .9 : 1.2; const l = ENEMIES.map((d, k) => [d, k]).filter(([d]) => d.elite && min >= d.from - .3), s = ringSpot(); if (l.length && s) { const f = addFoe(l[Math.floor(R() * l.length)][1], ...s); if (f) say(`${f.d.name} is coming`); } }
  if (!G.boss && G.t >= RUN_TIME) { const s = ringSpot(16, 22); if (s) { G.boss = addFoe(7, ...s); if (!G.boss) { G.foes[0].dead = 1; } else { G.slam = 5; say('The Hollow Fir is here. Jump over its shock rings.'); } } }
}
function kill(f) { if (f.dead) return; f.dead = 1; G.kills++; pop(f); if (G.mode === 'guest') return; if (f.d.split && !f.kid) for (const o of [-.6, .6]) addFoe(f.k, f.x + o, f.z, { k: .6 }); if (f.d.boom) blow(f); const n = f.d.xp; if (n && !f.kid) drop(f.x, f.z, n); if (!f.d.boss && !f.kid) loot(f); if (f.d.boss) finish(true); }
function loot(f) {
  const put = k => { if (G.gems.filter(g => g.k).length < 20) { const a = R() * 6.28, x = f.x + Math.cos(a), z = f.z + Math.sin(a), ok = map.ground(x, z) !== null; G.gems.push({ x: ok ? x : f.x, z: ok ? z : f.z, v: 0, k }); } };
  if (f.d.elite) { put(1); put(2 + Math.floor(R() * 3)); return; }
  const hurtTeam = G.players.some(p => p.hp < maxHp(p) * .35); let q = R(); for (let i = 0; i < DROPS.length; i++) { const c = DROPS[i].p * (i === 0 && hurtTeam ? 2 : 1); if (q < c) { put(i + 1); return; } q -= c; }
}
function useDrop(p, k) {
  const d = DROPS[k - 1]; if (d.heal) p.hp = Math.min(maxHp(p), p.hp + maxHp(p) * d.heal); if (d.time) p[d.id] = d.time;
  if (d.r) { G.booms.push([p.x, p.z]); G.boomN++; area(p.x, p.z, d.r, d.d * (1 + G.t / 60 * .3), null); }
  if (p === me) gotDrop(k); else if (p.kind === 'net') { G.got2 = (G.got2 || 0) + 1; G.last2 = k; }
}
function gotDrop(k) { say(DROP_TEXT[DROPS[k - 1].id]); snd('drop', 520, 1240, .22, 'triangle', .1); }
function drop(x, z, v) { if (G.gems.length >= 120) { const g = G.gems.find(q => q.v); if (g) { g.v += v; return; } } G.gems.push({ x, z, v }); }
function pop(f) { const c = f.d.m[f.d.elite || f.d.boss ? 0 : 2][1]; for (let i = 0; i < (f.d.elite || f.d.boss ? 16 : 5) && G.bits.length < 110; i++) { const m = mesh('b', c, 1, 1); m.castShadow = false; m.position.set(f.x, f.y + .6 * f.sc, f.z); m.scale.setScalar(.12 + R() * .14); G.bits.push({ m, v: V((R() - .5) * 8, 3 + R() * 5, (R() - .5) * 8), l: .6 }); } snd('pop', 300 + R() * 120, 90, .1, 'square', .035); }
function ring(x, z, r, c, l = .45, y) { const m = mesh('ring', c, .85); m.position.set(x, (y ?? map.ground(x, z) ?? 0) + .15, z); G.fx.push({ m, r, l, L: l }); }
function blow(f) { ring(f.x, f.z, 2.8, '#ff8a3c'); area(f.x, f.z, 2.8, 30, null); for (const p of G.players) if (up(p) && Math.hypot(p.x - f.x, p.z - f.z) < 2.8 && Math.abs(p.y - f.y) < 2.5) harm(p, f.d.a); }
function harm(p, a) { if (G.mode === 'guest' || p.inv > 0 || p.down) return; p.hp -= Math.max(1, (a * (1 + G.t / 60 * .05) - st(p, 'armor')) * (p.kind === 'bot' ? .55 : 1)); /* the computer dodges badly, so it takes less */ p.inv = .7; if (p === me) { snd('ouch', 170, 60, .2, 'sawtooth', .08); G.shake = .3; } if (p.hp <= 0) { p.hp = 0; p.down = true; p.rev = 0; ring(p.x, p.z, 4, '#ff5a7a', .8); if (G.players.every(q => q.down)) finish(false); else say(p === me ? 'You are down. Your partner has to reach you.' : 'Partner down. Stand next to them for 3 seconds.'); } }
// all damage goes through here; on the guest's screen it only draws the number
function hurt(f, d, p, slow) {
  if (f.dead) return; let crit = false; if (p) { d *= (1 + .15 * st(p, 'dmg')) * (p.fury > 0 ? DROPS[2].dmg : 1); crit = R() < .05 + .08 * st(p, 'crit'); if (crit) d *= 2; if (f.d.shell) { const a = Math.atan2(p.x - f.x, p.z - f.z) - f.dir; if (Math.cos(a) > .5) d *= .3; } }
  if (f.hit <= .06 || crit) { f.hit = .14; if (p === me && G.nums.length < 36) G.nums.push({ x: f.x + R() - .5, y: f.y + 1.5 * f.sc, z: f.z, t: Math.max(1, Math.round(d)), c: crit ? '#ffd24a' : '#fff', l: .6 }); }
  if (G.mode === 'guest') return; f.hp -= d; if (slow) f.slow = 2; if (f.hp <= 0) kill(f);
}
function area(x, z, r, d, p) { for (const f of G.foes.slice()) if (!f.dead && Math.hypot(f.x - x, f.z - z) < r + f.d.r) hurt(f, d, p); }
function moveFoes(dt) {
  const L = G.players.filter(up); for (const f of G.foes) {
    f.t += dt; f.born = Math.min(1, f.born + dt * 3); f.hit = Math.max(0, f.hit - dt); f.slow = Math.max(0, f.slow - dt); let p = null, l = 1e9; for (const q of L) { const e = Math.hypot(q.x - f.x, q.z - f.z); if (e < l) { l = e; p = q; } }
    if (G.mode === 'guest') { const k = Math.min(1, dt * 9); if (Math.hypot(f.tx - f.x, f.tz - f.z) > 9) { f.x = f.tx; f.z = f.tz; } f.x += (f.tx - f.x) * k; f.z += (f.tz - f.z) * k; if (p) f.dir = Math.atan2(p.x - f.x, p.z - f.z); }
    else if (p) {
      const dx = (p.x - f.x) / (l || 1), dz = (p.z - f.z) / (l || 1); let sp = f.d.sp * (f.slow ? .5 : 1) * (1 + G.t / 60 * .025), vx = dx, vz = dz; f.dir = Math.atan2(dx, dz);
      if (f.d.dash) { f.dash -= dt; if (f.dash < 0) f.dash = 4.5; if (f.dash < .9) { sp *= 4.2; vx = f.ax; vz = f.az; f.dir = Math.atan2(vx, vz); } else if (f.dash < 1.5) { sp = 0; f.ax = dx; f.az = dz; } }
      if (l < f.d.r + .3 && !f.d.dash) { vx = vz = 0; } for (const o of G.foes) if (o !== f) { const a = f.x - o.x, b = f.z - o.z, m = f.d.r + o.d.r; if (Math.abs(a) < m && Math.abs(b) < m) { const q = a * a + b * b; if (q < m * m && q > 1e-4) { const s = Math.sqrt(q); vx += a / s * .7; vz += b / s * .7; } } }
      const nx = f.x + vx * sp * dt, nz = f.z + vz * sp * dt; if (map.ground(nx, nz) !== null) { f.x = nx; f.z = nz; }
      if (l < f.d.r + .75 && Math.abs(p.y - f.y) < 1.5 + f.sc * .3) { if (f.d.boom) { kill(f); continue; } harm(p, f.d.a); }
      if (l > 70 && !f.d.boss) { const s = ringSpot(); if (s) [f.x, f.z] = s; }
    }
    const g = map.ground(f.x, f.z) ?? f.y; f.y += (g - f.y) * Math.min(1, dt * 7);
    if (me && !me.down) { const e = Math.hypot(me.x - f.x, me.z - f.z); if (f.d.push && e < 4.5) { me.px += (me.x - f.x) / e * 22 * dt; me.pz += (me.z - f.z) / e * 22 * dt; } if (f.d.slow && e < 4) me.mire = 1; }
  }
  if (me) { me.mired = me.mire; me.mire = 0; }
  if (G.boss && !G.boss.dead && G.mode !== 'guest') { G.slam -= dt; if (G.slam <= 0) { G.slam = 5; G.slams++; for (const p of G.players) if (up(p) && p.air < .08 && Math.hypot(p.x - G.boss.x, p.z - G.boss.z) < 12) harm(p, 26); for (let i = 0; i < 4; i++) addFoe(0, G.boss.x + R() * 6 - 3, G.boss.z + R() * 6 - 3); } }
  if (G.boss && G.slams !== G.slamsSeen) { G.slamsSeen = G.slams; ring(G.boss.x, G.boss.z, 12, '#ff5a3c', .5); snd('slam', 90, 35, .4, 'sawtooth', .12); G.shake = .4; }
}

/* ---------- weapons ---------- */
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), upv = new THREE.Vector3(0, 1, 0);
function span(m, a, b, w) { v2.copy(b).sub(a); const l = v2.length() || .01; m.position.copy(a).addScaledVector(v2, .5); m.quaternion.setFromUnitVectors(upv, v2.divideScalar(l)); m.scale.set(w, l, w); }
function fire(p, dt) {
  const rate = 1 + .12 * st(p, 'rate'), ar = 1 + .12 * st(p, 'area'), multi = st(p, 'multi');
  for (const id in p.w) {
    const w = WEAPONS[id], L = p.w[id], d = w.d * (1 + .28 * (L - 1)); let t = (p.cd[id] ?? .3) - dt * rate;
    if (id === 'axe') { const n = 2 + Math.floor(L / 2) + multi, r = 3.1 * ar; while (p.orb.length < n) { const m = mesh('axe', '#9aa6b4', 1, 1); p.orb.push(m); } p.orb.forEach((m, i) => { const a = now * 3.3 + i / n * 2 * PI; m.position.set(p.x + Math.cos(a) * r, p.y + .9, p.z + Math.sin(a) * r); m.scale.setScalar(1.25); m.rotation.y = -a; }); if (t <= 0) { t = w.cd; for (const m of p.orb) area(m.position.x, m.position.z, .75, d, p); } }
    else if (id === 'spore') { const r = w.r * ar * (1 + .06 * L); p.cloud ||= mesh('disc', '#b8f28a', .26); p.cloud.position.set(p.x, p.y + .12, p.z); p.cloud.scale.setScalar(r * (1 + Math.sin(now * 5) * .03)); if (t <= 0) { t = w.cd; area(p.x, p.z, r, d, p); if (G.mode !== 'guest') for (const q of G.players) if (up(q) && Math.hypot(q.x - p.x, q.z - p.z) < r) q.hp = Math.min(maxHp(q), q.hp + .25 + .12 * L); } }
    else if (t <= 0) {
      const f = near(p.x, p.z, 20); if (!f) t = .1; else {
        t = w.cd; const y = p.y + 1, a = Math.atan2(f.x - p.x, f.z - p.z); p.look = a;
        if (id === 'storm') { let q = v1.set(p.x, y + .5, p.z).clone(), e = f; const done = []; for (let i = 0; i < 3 + L + multi && e; i++) { const b = V(e.x, e.y + .6 * e.sc, e.z), m = mesh('y', '#d8ccff'); span(m, q, b, .06); G.fx.push({ m, l: .16, L: .16, bolt: 1 }); done.push(e); hurt(e, d, p); q = b; e = near(b.x, b.z, 6 * ar, done); } snd('zap', 900, 200, .1, 'sawtooth', .03); }
        else if (id === 'cannon') { for (let i = 0; i <= multi; i++) { const m = mesh('s', '#2c2430', 1, 1); m.scale.setScalar(.32); G.shots.push({ m, p, d, bomb: 1, r: w.r * ar * (1 + .06 * L), x0: p.x, y0: y, z0: p.z, x1: f.x + (i ? R() * 6 - 3 : 0), z1: f.z + (i ? R() * 6 - 3 : 0), l: 0, T: .45 + Math.hypot(f.x - p.x, f.z - p.z) * .025 }); } snd('boomer', 140, 50, .18, 'triangle', .1); }
        else { const n = (w.multi || 1) + multi + (L > 3 ? 1 : 0), dist = Math.hypot(f.x - p.x, f.z - p.z) || 1; for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * (w.home ? .7 : .16), m = w.roll ? mesh('y', w.c, 1, 1) : mesh('s', w.c, w.slow ? .65 : 1); if (w.roll) { m.scale.set(.5, 2.2 * ar, .5); m.rotation.set(0, b + PI / 2, PI / 2, 'YXZ'); } else m.scale.setScalar(w.s * (w.slow ? ar : 1)); m.position.set(p.x, y, p.z); G.shots.push({ m, p, w, d, vx: Math.sin(b) * w.v, vz: Math.cos(b) * w.v, vy: (f.y + .5 * f.sc - y) / (dist / w.v), l: w.home ? 2.6 : 1.5, n: w.pierce || 1, hit: [], rr: w.roll ? 1.1 * ar : w.s * (w.slow ? ar : 1) + .15 }); } snd('shot' + id, 520, 260, .07, 'triangle', .035); }
      }
    }
    p.cd[id] = t;
  }
}
function moveShots(dt) {
  for (const s of G.shots) {
    const q = s.m.position; if (s.bomb) { s.l += dt / s.T; const u = Math.min(1, s.l), y1 = map.ground(s.x1, s.z1) ?? s.y0; q.set(s.x0 + (s.x1 - s.x0) * u, s.y0 * (1 - u) + y1 * u + Math.sin(u * PI) * 4, s.z0 + (s.z1 - s.z0) * u); if (u >= 1) { s.end = 1; ring(s.x1, s.z1, s.r, '#ff8a3c', .4, y1); const m = mesh('s', '#ffc27a', .55); m.position.set(s.x1, y1 + .4, s.z1); G.fx.push({ m, r: s.r * .8, l: .22, L: .22 }); area(s.x1, s.z1, s.r, s.d, s.p); snd('bang', 120, 40, .25, 'sawtooth', .07); } continue; }
    s.l -= dt; if (s.l <= 0) s.end = 1; if (s.w.home) { const f = near(q.x, q.z, 14); if (f) { const dx = f.x - q.x, dy = f.y + .5 - q.y, dz = f.z - q.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 7); s.vx += (dx / l * s.w.v - s.vx) * k; s.vy += (dy / l * s.w.v - s.vy) * k; s.vz += (dz / l * s.w.v - s.vz) * k; } }
    q.x += s.vx * dt; q.z += s.vz * dt; q.y += s.vy * dt; if (s.w.roll) { const g = map.ground(q.x, q.z); if (g === null) s.end = 1; else q.y += (g + .5 - q.y) * Math.min(1, dt * 14); s.m.rotateY(dt * 12); }
    for (const f of G.foes) if (!f.dead && !s.hit.includes(f) && Math.abs(f.y + .5 * f.sc - q.y) < 1.3 * f.sc + .5 && Math.hypot(f.x - q.x, f.z - q.z) < f.d.r + s.rr) { s.hit.push(f); hurt(f, s.d, s.p, s.w.slow); if (--s.n <= 0) { s.end = 1; break; } }
  }
}

/* ---------- co-op ---------- */
function blasts() { if (G.boomN === G.boomSeen) return; G.boomSeen = G.boomN; const b = G.booms[G.booms.length - 1]; if (!b) return; const [x, z] = b, y = map.ground(x, z) ?? 0, d = DROPS[1]; ring(x, z, d.r, '#ff8a3c', .6); ring(x, z, d.r * .7, '#ffe08a', .5); const m = mesh('s', '#ffc27a', .5); m.position.set(x, y, z); G.fx.push({ m, r: d.r * .75, l: .35, L: .35 }); snd('blast', 160, 28, .6, 'sawtooth', .14); G.shake = .5; }
function coop(dt) {
  const [a, b] = G.players; beam.visible = beam2.visible = false; if (!b) return; const host = G.mode !== 'guest', l = Math.hypot(a.x - b.x, a.z - b.z);
  if (up(a) && up(b) && l > 1.5 && l < 15) { const A = V(a.x, a.y + 1, a.z), Z = V(b.x, b.y + 1, b.z), w = 1 - l / 22; beam.visible = beam2.visible = true; span(beam, A, Z, .05 * w); span(beam2, A, Z, (.15 + Math.sin(now * 14) * .03) * w); G.tether -= dt; if (G.tether <= 0) { G.tether = .2; const dx = b.x - a.x, dz = b.z - a.z; for (const f of G.foes.slice()) { const u = clamp(((f.x - a.x) * dx + (f.z - a.z) * dz) / (l * l), 0, 1); if (Math.hypot(f.x - a.x - dx * u, f.z - a.z - dz * u) < f.d.r + .35) hurt(f, 3.5 + G.lvl * .5, null); } } }
  for (const [p, q] of [[a, b], [b, a]]) if (p.down && host) { const ok = up(q) && Math.hypot(p.x - q.x, p.z - q.z) < 2.6; p.rev = clamp(p.rev + (ok ? dt : -dt * .5), 0, 3); if (p.rev >= 3) { p.down = false; p.rev = 0; p.hp = maxHp(p) * .5; p.inv = 2; G.waves.push([p.x, p.z]); G.waveN++; area(p.x, p.z, 8, 70, null); } }
  if (G.waveN !== G.waveSeen) { G.waveSeen = G.waveN; const w = G.waves[G.waves.length - 1]; if (w) ring(w[0], w[1], 8, '#7dffe0', .7); snd('rev', 300, 900, .4, 'triangle', .1); say('Back on your feet'); }
  map.peaks.forEach((c, i) => { map.spots.beams[i].visible = !(G.open & 1 << i); if (G.open & 1 << i || !host) return; const { x, z } = c.t, on = p => up(p) ? Math.hypot(p.x - x + 3.4, p.z - z) < 1.7 ? -1 : Math.hypot(p.x - x - 3.4, p.z - z) < 1.7 ? 1 : 0 : 0; if (on(a) * on(b) === -1) { c.hold = (c.hold || 0) + dt; if (c.hold > 1.5) { G.open |= 1 << i; ring(x, z, 9, '#ffd24a', .8); for (const p of G.players) { p.hp = maxHp(p); } G.bonus++; grant(); } } else c.hold = 0; });
}
function gemStep(dt) { for (const g of G.gems) { let p = null, l = 1e9; for (const q of G.players) if (up(q)) { const e = Math.hypot(q.x - g.x, q.z - g.z); if (e < l) { l = e; p = q; } } if (!p) continue; if (l < 3.2 * (1 + .25 * st(p, 'magnet')) || g.on) { g.on = 1; const s = 15 * dt / (l || 1); g.x += (p.x - g.x) * Math.min(1, s); g.z += (p.z - g.z) * Math.min(1, s); } if (l < .8) { g.end = 1; if (g.v) { G.xp += g.v * (1 + .1 * st(p, 'xp')); G.got++; } else useDrop(p, g.k); } } while (G.xp >= need()) { G.xp -= need(); G.lvl++; grant(); } }
const need = () => 5 + G.lvl * 5.4;
function grant() { for (const p of G.players) { if (p.kind !== 'net') p.picks++; if (up(p)) p.hp = Math.min(maxHp(p), p.hp + maxHp(p) * .12); } }
/* cards */
function roll(p) {
  const own = Object.keys(p.w), W = Object.keys(WEAPONS).filter(k => own.includes(k) ? p.w[k] < MAX_LEVEL : own.length < MAX_WEAPONS), T = Object.keys(STATS).filter(k => st(p, k) < (CAP[k] || 60)), mix = a => a.map(x => [R(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]), n = k => R() < .06 + .05 * st(p, 'luck') && !CAP[k] ? 2 : 1;
  const w = mix(W).map(k => ({ t: 'w', k, n: 1 })), s = mix(T).map(k => ({ t: 's', k, n: n(k) })); return mix([...w.slice(0, 1), ...s.slice(0, 1), ...mix([...w.slice(1, 2), ...s.slice(1, 3)])].slice(0, 3));
}
function take(p, c) { if (c.t === 'w') { if (p.w[c.k]) p.w[c.k] = Math.min(MAX_LEVEL, p.w[c.k] + 1); else if (Object.keys(p.w).length < MAX_WEAPONS) p.w[c.k] = 1; } else { p.s[c.k] = Math.min(CAP[c.k] || 60, st(p, c.k) + c.n); if (c.k === 'hp') p.hp += 20 * c.n; } if (p === me) gear(); }
let deck = null, offered = false, dt0 = 0;
function draft() {
  if (deck || !me.picks || G.over || me.kind === 'net') return; deck = roll(me); offered = false; dt0 = performance.now(); snd('lvl', 440, 1180, .35, 'triangle', .1);
  const mate = G.players[1 - me.i]; if (mate?.kind === 'bot' && R() < .4) deck.push({ ...roll(mate)[0], gift: 1 }); document.exitPointerLock?.(); drawDeck();
}
const cardName = c => c.t === 'w' ? WEAPONS[c.k].name : STATS[c.k][0], cardText = c => c.t === 'w' ? (me.w[c.k] ? `Weapon, level ${me.w[c.k]} to ${Math.min(MAX_LEVEL, me.w[c.k] + 1)}` : 'New weapon. ' + WEAPONS[c.k].text) : `Stat, ${STATS[c.k][1]}${c.n > 1 ? ', twice' : ''}`;
function drawDeck() { const mate = G.players[1 - me.i]; $('cards').hidden = false; $('ct').textContent = me.picks > 1 ? `Level up, ${me.picks} picks` : 'Level up'; $('deck').innerHTML = deck.map((c, i) => `<div class="cd"><button class="${c.t}" data-c="${i}"><h3>${cardName(c)}</h3><small>${cardText(c)}</small>${c.gift ? '<small><b>From your partner</b></small>' : ''}</button>${mate && !offered && !c.gift && deck.length > 1 ? `<button class="give" data-g="${i}">Give to partner</button>` : ''}</div>`).join(''); $('cn').textContent = mate ? (offered ? 'Card given. Now pick yours.' : 'You can give one card to your partner per level.') : 'Keys 1, 2 and 3 pick a card.'; }
function choose(i) { const c = deck?.[i]; if (!c) return; take(me, c); me.picks--; deck = null; $('cards').hidden = true; if (me.picks) draft(); else $('c').focus({ preventScroll: true }); }
function give(i) { const c = deck?.[i], m = G.players[1 - me.i]; if (!c || offered || !m) return; deck.splice(i, 1); offered = true; if (m.kind === 'bot') m.gift = c; else G.gift = { n: (G.gift?.n || 0) + 1, c }; drawDeck(); }
$('deck').onclick = e => { const b = e.target.closest('button'); if (!b) return; b.dataset.g ? give(+b.dataset.g) : choose(+b.dataset.c); };

/* ---------- computer partner ---------- */
function bot(p, dt) {
  while (p.picks > 0) { const c = p.gift || roll(p)[0]; p.gift = null; take(p, c); p.picks--; } if (p.down) return;
  const m = me; let gx, gz, tight = false; if (m.down) { gx = m.x + 1; gz = m.z; tight = true; } else { const c = map.peaks.findIndex((k, i) => !(G.open & 1 << i) && Math.hypot(k.t.x - m.x, k.t.z - m.z) < 6); if (c >= 0) { const t = map.peaks[c].t, s = m.x < t.x ? 1 : -1; gx = t.x + 3.4 * s; gz = t.z; tight = true; } else { const f = near(m.x, m.z, 14), a = f ? Math.atan2(f.x - m.x, f.z - m.z) + 1.9 : m.dir + 2.4; p.ga = p.ga === undefined ? a : p.ga + Math.atan2(Math.sin(a - p.ga), Math.cos(a - p.ga)) * Math.min(1, dt * .9); gx = m.x + Math.sin(p.ga) * 5; gz = m.z + Math.cos(p.ga) * 5; } }
  const dx = gx - p.x, dz = gz - p.z, l = Math.hypot(dx, dz); p.go = l > (p.go ? (tight ? .5 : .8) : (tight ? .7 : 2)); walk(p, p.go ? dx / l : 0, p.go ? dz / l : 0, dt, p.stuck);
  if (Math.hypot(m.x - p.x, m.z - p.z) > 34 || (m.y - p.y > 7 && l > 8)) { const x = m.x - Math.sin(m.dir) * 2, z = m.z - Math.cos(m.dir) * 2, q = map.ground(x, z) !== null ? [x, z] : [m.x, m.z]; p.x = q[0]; p.z = q[1]; p.y = Math.max(m.y, map.ground(...q)); p.vy = 0; }
}

/* ---------- network ---------- */
let sendT = 0; const mePack = () => [+me.x.toFixed(2), +me.y.toFixed(2), +me.z.toFixed(2), +me.dir.toFixed(2), +(me.air > .08), +!!me.mv, +!!(deck || me.picks), me.id];
function readMate(p, a, dt) { if (!Array.isArray(a)) return; const x = num(a[0], -200, 200, p.x), y = num(a[1], -60, 80, p.y), z = num(a[2], -200, 200, p.z), k = Math.min(1, dt * 12); if (Math.hypot(x - p.x, z - p.z) > 12) { p.x = x; p.y = y; p.z = z; } p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.z += (z - p.z) * k; turn(p, num(a[3], -1e4, 1e4), dt); p.air = a[4] ? 1 : 0; p.mv = !!a[5]; p.picking = !!a[6]; }
function readGift(o) { const g = o?.gift; if (!g || !(g.n > (G.giftSeen || 0))) return; G.giftSeen = num(g.n, 0, 1e6); const c = cleanCard(g.c); if (!c) return; if (deck) { deck.push({ ...c, gift: 1 }); drawDeck(); } else G.held = c; }
function sync(dt) {
  if (G.mode !== 'host' && G.mode !== 'guest') return; const o = Net.other(), m = G?.players[1 - me.i]; if (!G || !Net.room) return;
  if (o && m) { readMate(m, o.me, dt); const b = cleanBuild(o.b); if (Object.keys(b.w).length) { m.w = b.w; m.s = b.s; } readGift(o); if (G.mode === 'guest') readWorld(o); if (o.run === G.run) G.heard = now; }
  if (G.held && deck) { deck.push({ ...G.held, gift: 1 }); G.held = null; drawDeck(); }
  sendT -= dt; if (sendT > 0) return; sendT = 1 / 15; const out = { me: mePack(), b: { w: me.w, s: me.s }, run: G.run, gift: G.gift || null };
  if (G.mode === 'host') { out.to = Net.peer; out.go = 1; out.f = G.foes.map(f => pack(f.id) + ABC[f.k * 2 + (f.kid ? 1 : 0)] + packPos(f.x) + packPos(f.z)).join(''); out.g = [...G.gems].sort((a, b) => (b.k || 0) - (a.k || 0)).slice(0, 130).map(g => ABC[g.k || (g.v >= 4 ? 5 : 0)] + packPos(g.x) + packPos(g.z)).join(''); const [a, b] = G.players, w = G.waves[G.waves.length - 1] || [0, 0]; out.s = [+G.t.toFixed(1), G.lvl, +G.xp.toFixed(1), G.kills, Math.round(a.hp), Math.round(b.hp), +a.down, +b.down, +a.rev.toFixed(1), +b.rev.toFixed(1), G.open, G.bonus, +G.hold, G.over ? (G.won ? 2 : 1) : 0, G.boss ? +(Math.max(0, G.boss.hp) / G.boss.max).toFixed(3) : -1, G.slams, G.waveN, Math.round(w[0]), Math.round(w[1]), +(b.inv > 0), ...[a.fury, a.swift, b.fury, b.swift].map(v => +v.toFixed(1)), G.boomN, ...(G.booms[G.booms.length - 1] || [0, 0]).map(Math.round), G.got2, G.last2 || 0]; }
  Net.send(out);
}
function readWorld(o) {
  const s = o.s; if (!Array.isArray(s) || o.run !== G.run) return; const [a, b] = G.players, n = (i, x, y) => num(s[i], x, y); G.t = n(0, 0, 1e5); const lv = n(1, 1, 999) + n(11, 0, 9); if (lv > G.seen) { me.picks += lv - G.seen; G.seen = lv; } G.lvl = n(1, 1, 999); if (n(2, 0, 1e6) > G.xp) snd('gem', 900, 1300, .06, 'sine', .04); G.xp = n(2, 0, 1e6); G.kills = n(3, 0, 1e6);
  const h = b.hp; a.hp = n(4, 0, 1e4); b.hp = n(5, 0, 1e4); if (b.hp < h - 2) { snd('ouch', 170, 60, .2, 'sawtooth', .08); G.shake = .3; } a.down = !!s[6]; b.down = !!s[7]; a.rev = n(8, 0, 3); b.rev = n(9, 0, 3); G.open = n(10, 0, 15); G.hold = !!s[12]; b.inv = s[19] ? .1 : 0; G.slams = n(15, 0, 1e5); if (n(16, 0, 1e5) !== G.waveN) { G.waveN = n(16, 0, 1e5); G.waves.push([n(17, -200, 200), n(18, -200, 200)]); }
  a.fury = n(20, 0, 10); a.swift = n(21, 0, 10); b.fury = n(22, 0, 10); b.swift = n(23, 0, 10); if (n(24, 0, 1e5) !== G.boomN) { G.boomN = n(24, 0, 1e5); G.booms.push([n(25, -200, 200), n(26, -200, 200)]); } if (n(27, 0, 1e5) > G.got2) { G.got2 = n(27, 0, 1e5); const k = Math.floor(n(28, 0, 4)); if (k) gotDrop(k); }
  if (typeof o.f === 'string' && o.f !== G.lastF) { G.lastF = o.f; const byId = new Map(G.foes.map(f => [f.id, f])), nextL = []; for (let i = 0; i + 6 < o.f.length && nextL.length < MAXF; i += 7) { const id = unpack(o.f, i), c = Math.max(0, ABC.indexOf(o.f[i + 2])), k = Math.min(7, c >> 1), x = unpackPos(o.f, i + 3), z = unpackPos(o.f, i + 5); let f = byId.get(id); if (f && f.k === k) byId.delete(id); else { const d = ENEMIES[k]; f = { id, k, d, x, z, y: (map.ground(x, z) ?? 0) - 1, hp: 1, max: 1, sc: d.sc * (c & 1 ? .6 : 1), t: R() * 6, hit: 0, slow: 0, born: 0, dir: 0 }; } f.tx = x; f.tz = z; nextL.push(f); } for (const f of byId.values()) if (!f.dead) pop(f); G.foes = nextL; G.boss = nextL.find(f => f.d.boss) || null; }
  if (G.boss) { G.boss.hp = n(14, 0, 1); }
  if (typeof o.g === 'string') { G.gems = []; for (let i = 0; i + 4 < o.g.length && G.gems.length < 130; i += 5) { const c = clamp(ABC.indexOf(o.g[i]), 0, 5); G.gems.push({ v: c === 5 ? 4 : c ? 0 : 1, k: c === 5 ? 0 : c, x: unpackPos(o.g, i + 1), z: unpackPos(o.g, i + 3) }); } }
  if (s[13] && !G.over) finish(s[13] === 2);
}

/* ---------- run ---------- */
function begin(mode, mateId, run) {
  if (G) endRun(); wakeSound(); const spot = i => [i ? 2.2 : -1.2, 3];
  G = { mode, run: run || Math.floor(R() * 1e9), t: 0, lvl: 1, xp: 0, kills: 0, got: 0, players: [], foes: [], gems: [], shots: [], bits: [], fx: [], nums: [], waves: [], waveN: 0, waveSeen: 0, booms: [], boomN: 0, boomSeen: 0, got2: 0, spawn: 1, nextElite: 2.4, open: 0, bonus: 0, seen: 1, slams: 0, slamsSeen: 0, tether: 0, shake: 0, hold: false, heard: now, boss: null, over: false };
  const mine = mode === 'guest' ? 1 : 0; if (mode === 'guest') G.players = [player(mateId, 0, 'net', ...spot(0)), player(hero, 1, 'me', ...spot(1))]; else { G.players = [player(hero, 0, 'me', ...spot(0))]; if (mode !== 'solo') G.players.push(player(mateId, 1, mode === 'host' ? 'net' : 'bot', ...spot(1))); }
  me = G.players[mine]; map.peaks.forEach((p, i) => { p.hold = 0; map.spots.beams[i].visible = true; }); yaw = .4; pitch = .36; stage.visible = false; $('menu').hidden = true; $('hud').hidden = false; $('jump').hidden = !touch; $('boss').hidden = true; gear(); drawBars(true); $('c').focus({ preventScroll: true });
  say(mode === 'solo' ? 'Weapons fire on their own. Keep moving.' : 'Weapons fire on their own. The beam between you cuts monsters too.');
}
function endRun() { if (!G) return; G.players.forEach(dropPlayer); for (const l of [G.shots, G.bits, G.fx]) l.forEach(e => free(e.m)); beam.visible = beam2.visible = false; foeMesh.forEach(m => m.count = 0); for (const m of [gemMesh, ...dropMesh, ...glowMesh]) m.count = 0; map.spots.beams.forEach(b => b.visible = true); G = me = null; deck = null; for (const i of ['cards', 'stop', 'end', 'hud']) $(i).hidden = true; fxc.clearRect(0, 0, vw, vh); }
function toMenu() { endRun(); Net.close(); $('online').hidden = true; $('modes').hidden = false; $('menu').hidden = false; stage.visible = true; }
function finish(won) { if (G.over) return; G.over = true; G.won = won; deck = null; $('cards').hidden = $('stop').hidden = true; document.exitPointerLock?.(); const rec = G.t > best; if (rec) { best = Math.round(G.t); keep(); } snd('end', won ? 400 : 300, won ? 1200 : 70, .9, 'triangle', .12); $('et').textContent = won ? 'The Hollow Fir has fallen' : 'The forest wins'; $('es').textContent = `${clockText(G.t)} survived, level ${G.lvl}, ${G.kills} monsters beaten.${rec ? ' New best time.' : ` Best time ${clockText(best)}.`}`; $('end').hidden = false; $('again').focus(); }
let msgT = 0; function say(t) { $('msg').textContent = t; $('msg').hidden = false; msgT = 3.6; }
const input = { x: 0, z: 0, jump: -9 }, keys = {}; let yaw = .4, pitch = .36;
function step(dt) {
  sync(dt); if (!G) return; const guest = G.mode === 'guest', paused = !$('stop').hidden; for (const p of G.players) p.inv = Math.max(0, p.inv - dt);
  if (!guest) { const m = G.players[1]; G.hold = !!(deck || me.picks || (m?.kind === 'net' && m.picking) || (paused && G.mode !== 'host')); }
  draft(); if (deck && (G.mode === 'host' || guest) && performance.now() - dt0 > 20000) choose(0);
  if (G.over) { G.players.forEach(p => show(p, dt)); return; }
  if (G.hold) { G.players.forEach(p => { p.mv = p.mv && p.kind === 'net'; show(p, dt * .3); }); return; }
  let x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + input.x, z = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + input.z; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (paused) x = z = 0; const c = Math.cos(yaw), s = Math.sin(yaw);
  if (!me.down) walk(me, x * c + z * s, -x * s + z * c, dt, now - input.jump < .12 || (keys[' '] && !paused)); if (input.x) yaw -= input.x * dt * .8;
  for (const p of G.players) { p.fury = Math.max(0, p.fury - dt); p.swift = Math.max(0, p.swift - dt); if (p.kind === 'bot') bot(p, dt); if (!guest && up(p) && st(p, 'regen')) p.hp = Math.min(maxHp(p), p.hp + .5 * st(p, 'regen') * dt); if (up(p)) fire(p, dt); else { p.orb.forEach(free); p.orb = []; free(p.cloud); p.cloud = null; } show(p, dt); }
  if (!guest) { G.t += dt; const n = G.got; director(dt); gemStep(dt); if (G.got > n) snd('gem', 900, 1300, .06, 'sine', .04); } moveFoes(dt); if (G.over) return; moveShots(dt); blasts(); coop(dt);
  for (const b of G.bits) { b.l -= dt; b.v.y -= 20 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 9; if (b.l <= 0) b.end = 1; }
  for (const f of G.fx) { f.l -= dt; const u = 1 - f.l / f.L; if (f.bolt) f.m.scale.x = f.m.scale.z = .06 * (1 - u); else f.m.scale.setScalar(Math.max(.01, f.r * Math.sqrt(clamp(u, 0, 1)))); if (f.l <= 0) f.end = 1; }
  for (const k of ['shots', 'bits', 'fx']) G[k] = G[k].filter(e => { if (e.end) free(e.m); return !e.end; }); G.foes = G.foes.filter(f => !f.dead); G.gems = G.gems.filter(g => !g.end);
  if (!guest && G.mode === 'solo' && !G.told && map.peaks.some(p => Math.hypot(p.t.x - me.x, p.t.z - me.z) < 7)) { G.told = 1; say('This chest needs two players, one on each plate.'); }
  if (guest && now - G.heard > 2.5) say('Waiting for your partner’s connection');
}

/* ---------- drawing ---------- */
const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
function drawFoes() { foeMesh.forEach(m => m.count = 0); for (const f of G.foes) { const m = foeMesh[f.k]; if (f.dead || m.count >= m.instanceMatrix.count) continue; const hop = f.d.boss ? Math.abs(Math.sin(f.t * 2)) * .3 : Math.abs(Math.sin(f.t * (f.d.fly ? 2.4 : 8))), s = f.sc * f.born * (f.hit > 0 ? 1.16 : 1); mtx.compose(pv.set(f.x, f.y + (f.d.fly || 0) + hop * .22, f.z), qt.setFromEuler(eu.set(0, f.dir, f.d.fly ? 0 : Math.sin(f.t * 8) * .08)), sv.set(s * (1.04 - hop * .07), s * (.95 + hop * .1), s * (1.04 - hop * .07))); m.setMatrixAt(m.count++, mtx); } foeMesh.forEach(m => m.instanceMatrix.needsUpdate = true); for (const m of [gemMesh, ...dropMesh, ...glowMesh]) m.count = 0; for (const g of G.gems) { if (g.k) { const m = dropMesh[g.k - 1], w = glowMesh[g.k - 1]; if (!m || m.count >= 24) continue; const y = map.ground(g.x, g.z) ?? 0; mtx.compose(pv.set(g.x, y + 1.15 + Math.sin(now * 3 + g.x) * .15, g.z), qt.setFromEuler(eu.set(0, now * 2.2, 0)), sv.set(1.25, 1.25, 1.25)); m.setMatrixAt(m.count++, mtx); const s = 1 + Math.sin(now * 5) * .12; mtx.compose(pv.set(g.x, y + .1, g.z), qt.identity(), sv.set(s, 1, s)); w.setMatrixAt(w.count++, mtx); continue; } const m = gemMesh; if (m.count >= m.instanceMatrix.count) continue; const k = g.v >= 4 ? 1.7 : 1; mtx.compose(pv.set(g.x, (map.ground(g.x, g.z) ?? 0) + .5 + Math.sin(now * 4 + g.x) * .1, g.z), qt.setFromEuler(eu.set(0, now * 3, 0)), sv.set(.17 * k, .27 * k, .17 * k)); m.setMatrixAt(m.count++, mtx); } for (const m of [gemMesh, ...dropMesh, ...glowMesh]) m.instanceMatrix.needsUpdate = true; }
function follow(dt) { const p = me; p.cy = p.cy === undefined ? p.y : p.cy + (p.y - p.cy) * Math.min(1, dt * 9); const hx = p.x, hy = p.cy + 1.9, hz = p.z, cp = Math.cos(pitch), dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp, far = vw < vh ? 11 : 9.2; let D = far; for (let t = 1; t <= far; t += .4) { const g = map.ground(hx + dx * t, hz + dz * t), b = map.blocked(hx + dx * t, hz + dz * t, .3); if ((g !== null && g > hy + dy * t - .35) || (b && b[2] === 2.2 && hy + dy * t < g + 5)) { D = Math.max(1.8, t - .4); break; } } p.cd2 = p.cd2 === undefined ? D : p.cd2 + (D - p.cd2) * Math.min(1, dt * (D < p.cd2 ? 14 : 4)); const k = G.shake = Math.max(0, G.shake - dt); cam.position.set(hx + dx * p.cd2 + (R() - .5) * k * .7, hy + dy * p.cd2 + (R() - .5) * k * .7, hz + dz * p.cd2); cam.lookAt(hx, hy, hz); }
function overlay(dt) { fxc.clearRect(0, 0, vw, vh); fxc.textAlign = 'center'; fxc.font = '900 21px "Londrina Solid",Impact,sans-serif'; fxc.lineWidth = 4; fxc.strokeStyle = '#0b2530'; const at = (x, y, z) => { pv.set(x, y, z).project(cam); return pv.z < 1 && [(pv.x + 1) / 2 * vw, (1 - pv.y) / 2 * vh]; }; for (const n of G.nums) { n.l -= dt; n.y += dt * 2; const q = at(n.x, n.y, n.z); if (!q) continue; fxc.globalAlpha = clamp(n.l * 3, 0, 1); fxc.strokeText(n.t, ...q); fxc.fillStyle = n.c; fxc.fillText(n.t, ...q); } fxc.globalAlpha = 1; G.nums = G.nums.filter(n => n.l > 0); for (const p of G.players) if (p.down) { const q = at(p.x, p.y + 1.6, p.z); if (!q) continue; fxc.lineWidth = 9; fxc.strokeStyle = '#0b2530'; fxc.beginPath(); fxc.arc(...q, 24, 0, 7); fxc.stroke(); fxc.strokeStyle = '#7dffe0'; fxc.beginPath(); fxc.arc(...q, 24, -PI / 2, -PI / 2 + p.rev / 3 * 2 * PI); fxc.stroke(); } }
let hudT = 0; function drawBars(full) { if (full) $('bars').innerHTML = G.players.map((p, i) => `<div class="bar" style="color:${COL[i]}"><span>${heroOf(p.id).name}${p === me ? ', you' : ''}</span><div><i style="background:${COL[i]}"></i></div></div>`).join(''); G.players.forEach((p, i) => { const b = $('bars').children[i]; if (!b) return; b.querySelector('i').style.width = clamp(p.hp / maxHp(p), 0, 1) * 100 + '%'; b.style.opacity = p.down ? .6 : 1; }); }
function gear() { $('gear').innerHTML = Object.keys(me.w).map(k => `<span>${WEAPONS[k].name} ${me.w[k]}</span>`).join(''); }
function hud(dt) { if (msgT > 0 && (msgT -= dt) <= 0) $('msg').hidden = true; if ((hudT -= dt) > 0) return; hudT = .1; drawBars(); const bs = DROPS.filter(d => d.time && me[d.id] > 0); $('boost').hidden = !bs.length; $('boost').innerHTML = bs.map(d => `<span style="background:${d.c}">${d.name} ${Math.ceil(me[d.id])} s</span>`).join(''); $('xp').firstChild.style.width = clamp(G.xp / need(), 0, 1) * 100 + '%'; $('time').textContent = G.t < RUN_TIME ? clockText(RUN_TIME - G.t) : 'Boss'; $('lvl').innerHTML = `Level ${G.lvl}<span>, ${G.kills} beaten</span>`; $('boss').hidden = !G.boss; if (G.boss) $('boss').querySelector('i').style.width = clamp(G.boss.hp / G.boss.max, 0, 1) * 100 + '%';
  const m = $('mini').getContext('2d'), dot = (x, z, r, c) => { m.fillStyle = c; m.beginPath(); m.arc(110 + x * mapK, 110 + z * mapK, r, 0, 7); m.fill(); }; m.clearRect(0, 0, 220, 220); m.drawImage(mapPic, 0, 0); map.peaks.forEach((p, i) => { if (!(G.open & 1 << i)) dot(p.t.x, p.t.z, 6, '#fff0a8'); }); for (const g of G.gems) if (g.k) dot(g.x, g.z, 5, DROPS[g.k - 1].c); for (const f of G.foes) if (f.d.elite || f.d.boss) dot(f.x, f.z, 6, '#ff4a2e'); for (const p of [...G.players].reverse()) { dot(p.x, p.z, 9, '#0b2530'); dot(p.x, p.z, 7, COL[p.i]); } }

/* ---------- menu ---------- */
const stage = { visible: true, r: null }; function menuHero() { if (stage.r) world.remove(stage.r.root); stage.r = makeHero(hero, 1); world.add(stage.r.root); }
function drawMenu() { $('heroes').innerHTML = HEROES.map(h => `<button data-h="${h.id}" aria-pressed="${h.id === hero}"><b>${h.name}</b><small>${h.role.split(' ')[0]}</small></button>`).join(''); const h = heroOf(hero); $('about').textContent = `${h.role}. ${HERO_TEXT[hero]}. Starts with ${WEAPONS[HERO_STATS[hero].w].name}.${best ? ` Your best time: ${clockText(best)}.` : ''}`; }
$('heroes').onclick = e => { const b = e.target.closest('[data-h]'); if (!b) return; hero = b.dataset.h; keep(); drawMenu(); menuHero(); document.querySelector(`[data-h="${hero}"]`).focus(); if (Net.room) lobbySend(); };
const mateFor = () => ['bear', 'fox', 'otter'].find(i => i !== hero);
$('modes').onclick = e => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; wakeSound(); if (m === 'online') lobby(); else begin(m, mateFor()); };
let lob = null, run = 0; const lobbySend = () => Net.send(Net.role === 'host' ? { hero, to: Net.peer, go: 0, run } : { hero });
async function lobby() {
  $('modes').hidden = true; const o = $('online'); o.hidden = false; o.innerHTML = '<p>Connecting…</p>'; const slow = setTimeout(() => { if (!Net.api) lobbyOff(); }, 9000); const api = await Net.init(); clearTimeout(slow); if (o.hidden) return; if (!api) return lobbyOff();
  o.innerHTML = `<p style="margin-bottom:10px">${api.direct ? 'No login needed. Start a game and send your friend the link or the code.' : 'On claude.ai, your friend must be signed in and have access to this page. Share it with them first.'}</p>`+'<div class="row"><button class="go" id="mk">Start a new game</button><input id="code" maxlength="4" placeholder="Code" aria-label="Game code" autocomplete="off"><button class="alt" id="jn">Join</button></div><div class="row" style="margin-top:10px"><claude-share></claude-share><button class="dark" id="bk">Back</button></div><p id="ls" role="status" style="margin-top:8px"></p>';
  $('bk').onclick = toMenu; $('mk').onclick = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; enter(Array.from({ length: 4 }, () => A[Math.floor(R() * A.length)]).join(''), 'host'); }; $('jn').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) enter(c, 'guest'); else $('ls').textContent = 'The code has four letters.'; }; if (api.direct && /^#join-[A-Z]{4}$/.test(location.hash)) $('code').value = location.hash.slice(6); $('code').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') $('jn').click(); };
}
function lobbyOff() { $('online').innerHTML = '<p>Online play is not available here. On claude.ai, both players must be signed in. You can still play with the computer partner.</p><div class="row" style="margin-top:10px"><button class="go" id="bk">Back</button></div>'; $('bk').onclick = toMenu; }
async function enter(code, role) {
  $('ls').textContent = 'Connecting…'; try { await Net.open(code, role, gone); } catch (e) { $('ls').textContent = 'Could not connect. Try again in a moment.'; return; } run = Math.floor(R() * 1e9); lobbySend();
  $('online').innerHTML = `<div class="row"><div class="big">${code}</div><p id="ls" role="status" style="flex:1 1 200px"></p></div><div class="row" style="margin-top:10px"><button class="go" id="gg" hidden>Start</button><button class="alt" id="cl" hidden>Copy link for your friend</button><button class="dark" id="bk">Back</button></div>`; $('cl').hidden = role !== 'host' || !Net.api.direct; $('cl').onclick = async () => { const u = location.href.split('#')[0] + '#join-' + code; try { await navigator.clipboard.writeText(u); $('cl').textContent = 'Link copied'; } catch (e) { $('cl').textContent = u; } }; $('bk').onclick = toMenu; $('gg').onclick = () => { const o = Net.other(); if (o) begin('host', heroOf(o.hero).id, run); };
  clearInterval(lob); lob = setInterval(() => { if (!Net.room || G) { clearInterval(lob); return; } const o = Net.other(); lobbySend(); if (!$('ls')) return; if (role === 'host') { $('gg').hidden = !o; $('ls').textContent = o ? `Your friend is here as ${heroOf(o.hero).name}.` : 'Give your friend this code. Waiting for them.'; } else { $('ls').textContent = Net.full() ? 'This game already has two players.' : o ? `Playing with ${heroOf(o.hero || o.me?.[7]).name}. Waiting for the start.` : 'Looking for this game.'; if (o?.go === 1 && o.to === Net.mine()) begin('guest', heroOf(Array.isArray(o.me) ? o.me[7] : o.hero).id, num(o.run, 0, 1e9)); } }, 250);
}
function gone() { if (!G) { toMenu(); return; } if (G.over) return; if (G.mode === 'host') { G.mode = 'bot'; G.players[1].kind = 'bot'; G.players[1].picks = 0; say('Your friend left. The computer takes over.'); } else { finish(false); $('et').textContent = 'Connection lost'; } }

/* ---------- input ---------- */
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT' || !G) return; const k = e.key.toLowerCase(); if (deck && '1234'.includes(k)) { choose(+k - 1); return; } if (deck || G.over) return; if (k === 'escape' || k === 'p') { if (!e.repeat) pause(); return; } if (!$('stop').hidden) return; if (k === ' ' || k.startsWith('arrow')) { e.preventDefault(); if (document.activeElement !== $('c')) $('c').focus({ preventScroll: true }); } keys[k] = 1; });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; }); addEventListener('contextmenu', e => { if (G) e.preventDefault(); });
const C = $('c'), ptr = {}; let locked = false, unlockedAt = 0;
C.onpointerdown = e => { C.focus({ preventScroll: true }); if (!G) { ptr.menu = e.clientX; return; } if (e.pointerType === 'mouse') { try { C.requestPointerLock?.()?.catch?.(() => {}); } catch (x) {} } try { C.setPointerCapture(e.pointerId); } catch (x) {} const stick = e.pointerType !== 'mouse' && e.clientX < vw * .45; ptr[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, stick }; if (stick) { const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstChild.style.transform = ''; } };
addEventListener('mousemove', e => { if (locked && G) { yaw -= clamp(e.movementX, -90, 90) * .0028; pitch = clamp(pitch + clamp(e.movementY, -90, 90) * .0024, -.1, 1.25); } });
C.onpointermove = e => { const p = ptr[e.pointerId]; if (!p || locked) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (p.stick) { let x = (p.x - p.x0) / 46, z = (p.y - p.y0) / 46; const l = Math.max(1, Math.hypot(x, z)); input.x = x / l; input.z = z / l; $('stick').firstChild.style.transform = `translate(${input.x * 38}px,${input.z * 38}px)`; } else { yaw -= dx * .0065; pitch = clamp(pitch + dy * .005, -.1, 1.25); } };
C.onpointerup = C.onpointercancel = e => { if (ptr[e.pointerId]?.stick) { input.x = input.z = 0; $('stick').hidden = true; } delete ptr[e.pointerId]; };
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === C; if (locked && !l && G && !deck && !G.over && !G.hold && $('stop').hidden) { pause(); } locked = l; });
$('jump').onpointerdown = e => { e.preventDefault(); input.jump = now; };
function pause() { if (!G || G.over) return; const s = $('stop'); s.hidden = !s.hidden; if (!s.hidden) { document.exitPointerLock?.(); $('keys').textContent = (touch ? 'Left thumb runs, right thumb turns the camera.' : 'W A S D runs, space jumps, the mouse turns the camera.') + (G.mode === 'host' || G.mode === 'guest' ? ' The battle goes on for your friend.' : ''); $('resume').focus(); for (const k in keys) keys[k] = 0; } else C.focus({ preventScroll: true }); }
$('pause').onclick = $('resume').onclick = pause; $('quit').onclick = $('again').onclick = toMenu; const muteText = () => $('mute').textContent = muted ? 'Sound off' : 'Sound on'; $('mute').onclick = () => { muted = !muted; keep(); muteText(); C.focus({ preventScroll: true }); };

/* ---------- loop ---------- */
let last = 0, slowT = 0, frames = 0;
function render(dt) {
  let x = 0, y = 0, z = 0; if (G) { drawFoes(); follow(dt); overlay(dt); hud(dt); x = me.x; y = me.y; z = me.z; } else { const r = stage.r.root, a = matchMedia('(prefers-reduced-motion:reduce)').matches ? .5 : .5 + Math.sin(now * .25) * .25, wide = vw > 900; r.position.set(0, map.ground(0, 3) || 0, 3); y = r.position.y; r.rotation.y = a; pose(stage.r, 'idle', dt); const d = wide ? 5.4 : 7.2, off = wide ? 1.7 : 0; cam.position.set(Math.sin(a) * d - Math.cos(a) * off, y + 1.7, 3 + Math.cos(a) * d + Math.sin(a) * off); cam.lookAt(-Math.cos(a) * off, y + (wide ? .95 : .1), 3 + Math.sin(a) * off); }
  if (stage.r) stage.r.root.visible = !G; world.sky.position.copy(cam.position); sun.position.set(x + 45, y + 75, z + 30); sun.target.position.set(x, y, z); map.cull(cam.position.x, cam.position.z); const w = map.group.userData.water; if (w) w.time.value = now; ren.render(world, cam);
}
function loop(t) { const raw = (t - last) / 1000; last = t; const dt = clamp(raw, 0, .05); if (!document.hidden) { now += dt; if (G) step(dt); render(dt); if (raw < .5) { slowT += raw; if (++frames === 60) { const f = slowT / 60; if (f > .027 && ratio > .6) { ratio = Math.max(.6, ratio * .8); fit(); } else if (f > .034 && ren.shadowMap.enabled) { ren.shadowMap.enabled = false; sun.castShadow = false; } frames = slowT = 0; } } } requestAnimationFrame(loop); }
function start(d) { if (HERO_STATS[d?.hero]) hero = d.hero; window.claude?.hot?.snapshot(() => ({ hero })); setTimeout(() => { try { build(); } catch (e) { console.error(e); $('load').textContent = 'This browser cannot show the 3D game.'; return; } menuHero(); drawMenu(); muteText(); fit(); addEventListener('resize', fit); $('load').hidden = true; $('menu').hidden = false; if (window.claude?.use) Net.init(); else if (/^#join-[A-Z]{4}$/.test(location.hash)) lobby(); requestAnimationFrame(loop); }, 30); }
self.game = { get G() { return G; }, get me() { return me; }, get deck() { return deck; }, map, keys, begin, step(n, dt = .033) { for (let i = 0; i < n && G; i++) { now += dt; step(dt); } }, choose, give, harm, addFoe, get map2() { return map; }, set yaw(v) { yaw = v; } };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
