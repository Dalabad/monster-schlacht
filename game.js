'use strict';
{
const $ = i => document.getElementById(i), R = Math.random, KEY = 'monster-schlacht-game', COL = ['#ffd24a', '#ff86a3'];
const heroOf = id => HEROES.find(h => h.id === id) || HEROES[0], touch = matchMedia('(pointer:coarse)').matches;
let hero = 'coon', best = 0, muted = false, autoCam = false, ren, world, map, sun, mapPic, mapK, G = null, me = null, ratio = Math.min(devicePixelRatio || 1, 1.5), now = 0;
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (HERO_STATS[o.hero]) hero = o.hero; best = num(o.best, 0, 1e5); muted = !!o.muted; autoCam = o.follow === true; } catch (e) {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ hero, best, muted, follow: autoCam })); } catch (e) {} };
const clockText = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/* ---------- sound ---------- */
let ac; const beepAt = {};
function snd(id, f, f2, d, type = 'square', v = .05, gap = .05) { if (muted || !ac || now - (beepAt[id] ?? -9) < gap) return; beepAt[id] = now; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(); o.stop(t + d); }
const wakeSound = () => { try { ac ||= new AudioContext(); ac.resume(); } catch (e) {} };

/* ---------- scene ---------- */
const cam = new THREE.PerspectiveCamera(58, 1, .1, 1100), foeMesh = [], MAXF = 150;
const partGeo = { b: new THREE.BoxGeometry(1, 1, 1), s: new THREE.IcosahedronGeometry(1, 1), c: new THREE.ConeGeometry(1, 1, 7), y: new THREE.CylinderGeometry(1, 1, 1, 8), h: new THREE.CylinderGeometry(1, 1, 1, 10, 1, false, 0, PI) };
for (const k in partGeo) if (partGeo[k].index) partGeo[k] = partGeo[k].toNonIndexed();
function foeGeo(m) { const p = [], c = []; const gl = [], lb = []; for (const [s, k, x, y, z, a, b, d, rx = 0, ry = 0, rz = 0, sw = 0, pv = 0] of m) { const g = partGeo[s].clone().applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(a, b, d))), q = col(k), P = g.attributes.position; for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); gl.push(GLOW.has(k) ? 1 : 0); lb.push(sw, pv); const t = GLOW.has(k) ? 1 : clamp(.62 + (P.getY(i) - y + b) / (2 * b || 1) * .34, .6, .96); c.push(q.r * t, q.g * t, q.b * t); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(gl, 1)); g.setAttribute('limb', new THREE.Float32BufferAttribute(lb, 2)); g.computeVertexNormals(); return g; }
/* monsters: glowing eyes, a soft light edge, swinging limbs and a white flash when hit. inst.x: step phase, inst.y: flash */
function foeMaterial() {
  const m = touch ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, metalness: 0, envMap: ENV, envMapIntensity: .16 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute float glow;attribute vec2 limb,inst;varying vec3 vFoe;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif(limb.x!=0.){float a=sin(inst.x)*limb.x*.75,c=cos(a),n=sin(a),h=transformed.y-limb.y;transformed.y=limb.y+h*c-transformed.z*n;transformed.z=h*n+transformed.z*c;}').replace('#include <project_vertex>', '#include <project_vertex>\nvec3 foeN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vFoe=vec3(glow,inst.y,pow(1.-abs(dot(foeN,normalize(-mvPosition.xyz))),3.));');
    s.fragmentShader = 'varying vec3 vFoe;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFoe.x*.4+vec3(.55,.8,.85)*vFoe.z*.14+vec3(1.,.92,.8)*vFoe.y*.75;');
  };
  return m;
}
const mats = {}, mat = (c, o = 1, lit) => mats[c + o + (lit || '')] ||= lit ? new THREE.MeshLambertMaterial({ color: c }) : new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o === 1, side: THREE.DoubleSide });
const geo = { s: new THREE.IcosahedronGeometry(1, 1), b: partGeo.b, ring: new THREE.RingGeometry(.88, 1, 44).rotateX(-PI / 2), disc: new THREE.CircleGeometry(1, 36).rotateX(-PI / 2), y: new THREE.CylinderGeometry(1, 1, 1, 10), axe: (() => { const s = new THREE.Shape(); s.moveTo(-.09, -.12); s.lineTo(.12, -.12); s.quadraticCurveTo(.34, -.2, .5, -.42); s.quadraticCurveTo(.66, 0, .5, .42); s.quadraticCurveTo(.34, .2, .12, .12); s.lineTo(-.09, .12); return new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .02, bevelThickness: .03, bevelSegments: 1 }).rotateX(PI / 2); })() };
const pool = {}, waves = {}, waveMat = c => waves[c] ||= new THREE.MeshBasicMaterial({ color: c, map: Fx.waveMap, transparent: true, depthWrite: false, side: THREE.DoubleSide });
function mesh(g, c, o, lit) { const k = g + c + (o || 1) + (lit || ''), m = (pool[k] ||= []).pop() || new THREE.Mesh(geo[g], g === 'wave' ? waveMat(c) : mat(c, o, lit)); m.k = k; m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); m.visible = true; m.castShadow = !!lit; world.add(m); return m; }
function free(m) { if (!m || !m.parent) return; if (m.fxk) { if (m.arc) { Fx.dropArc(m.arc); m.arc = null; } if (m.bub) { Fx.drop(m.bub); m.bub = null; } Fx.drop(m); return; } world.remove(m); pool[m.k].push(m); }
function envLight() { const sc = new THREE.Scene(), c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [[0, '#cfdcdf'], [.38, '#f4e4d6'], [.49, '#fff1e2'], [.52, '#5b6a70'], [1, '#26242e']].forEach(a => g.addColorStop(...a)); x.fillStyle = g; x.fillRect(0, 0, 16, 256); sc.add(new THREE.Mesh(new THREE.SphereGeometry(500, 24, 24), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.BackSide }))); const s = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' })); s.position.set(45, 80, 55); sc.add(s); const p = new THREE.PMREMGenerator(ren); ENV = p.fromScene(sc, .01, 1, 900).texture; p.dispose(); }
let gemMesh, dropMesh = [], glowMesh = [], beam, beam2;
function dropGeos() {
  const flatShape = (pts, c) => { const sh = new THREE.Shape(); pts(sh); const g = new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 1, curveSegments: 5 }).toNonIndexed(); g.center(); g.computeVertexNormals(); const k = col(c), a = []; for (let i = 0; i < g.attributes.position.count; i++) a.push(k.r, k.g, k.b); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return g; };
  return [flatShape(q => { q.moveTo(0, -.5); q.bezierCurveTo(-.75, .02, -.55, .55, -.24, .5); q.quadraticCurveTo(-.05, .46, 0, .24); q.quadraticCurveTo(.05, .46, .24, .5); q.bezierCurveTo(.55, .55, .75, .02, 0, -.5); }, DROPS[0].c),
    foeGeo([['s', '#2b2333', 0, 0, 0, .42, .42, .42], ['y', '#8a7a90', 0, .42, 0, .13, .12, .13], ['y', '#d9b98a', .06, .55, 0, .035, .22, .035, 0, 0, -.4], ['s', '#ff8a3c', .13, .7, 0, .14, .16, .14], ['s', '#ffe08a', .13, .7, 0, .08, .19, .08]]),
    foeGeo(ICONS.dmg).scale(.62, .62, .62),
    flatShape(q => { q.moveTo(.16, .62); q.lineTo(-.34, -.06); q.lineTo(-.05, -.06); q.lineTo(-.16, -.62); q.lineTo(.34, .12); q.lineTo(.05, .12); q.closePath(); }, DROPS[3].c)];
}
let marks = [], arrow, chestMat, goldMat, placeT = 0;
/* a chest: body, lid on a hinge, and gold that shines for a moment when it opens */
function chestAt(o, rot, size, g) {
  chestMat ||= touch ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .2, envMap: ENV, envMapIntensity: .5 }); goldMat ||= new THREE.MeshBasicMaterial({ vertexColors: true });
  const root = new THREE.Group(), part = (k, m) => { const q = new THREE.Mesh(g[k], m); q.castShadow = q.receiveShadow = m === chestMat; root.add(q); return q; }; part('chest', chestMat); const lid = part('chestLid', chestMat), gold = part('chestGold', goldMat); lid.position.set(0, .74, -.43); gold.visible = false; root.position.set(o.x, o.t.y, o.z); root.rotation.y = rot; root.scale.setScalar(size); world.add(root); return { root, lid, gold, size, k: 0 };
}
function drawChest(b, open, far, dt) {
  b.root.visible = !far; b.k = open ? b.k + dt : 0; const u = Math.min(1, b.k / .55), e = u ? 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2 : 0; b.lid.rotation.x = -1.95 * e; const s = open ? clamp((3 - b.k) / 1.2, 0, 1) : 0; b.gold.visible = s > 0; b.gold.scale.set(1, .5 + s * .5, 1); b.gold.position.y = (s - 1) * .5; b.root.scale.y = b.size * (1 + (open && b.k < .5 ? Math.sin(b.k * 19) * .09 * (1 - b.k * 2) : 0));
}
function buildPlaces(fm) {
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true }), g = {}; for (const k in PLACE_LOOK) g[k] = foeGeo(PLACE_LOOK[k]);
  const put = (o, k, m, rot) => { const q = new THREE.Mesh(g[k], m); q.position.set(o.x, o.t.y, o.z); q.rotation.y = rot; q.castShadow = m === fm; q.receiveShadow = m === fm; world.add(q); return q; };
  for (const k in map.places) map.places[k].forEach((o, i) => { const rot = k === 'shop' ? Math.atan2(-o.x, -o.z) : hash(i, 91) * 6.28; if (k === 'chest') { o.box = chestAt(o, rot, 1.15, g); marks.push([k, o, i]); return; } o.m = put(o, k, fm, rot); if (k === 'nest' || k === 'shrine') o.m2 = put(o, k + 'Glow', glow, rot); if (k === 'shrine') { o.ring = mesh('ring', '#7dffe0', .8); o.fill = mesh('disc', '#7dffe0', .3); for (const [q, s] of [[o.ring, 3.4], [o.fill, .01]]) { q.position.set(o.x, o.t.y + .09, o.z); q.scale.setScalar(s); } } marks.push([k, o, i]); });
  const royal = { '#7c452c': '#5a2350', '#935637': '#6f2c60', '#84492f': '#632757', '#a5653f': '#7d3570', '#4e2c26': '#33182f' }; for (const k of ['chest', 'chestLid']) g[k] = foeGeo(PLACE_LOOK[k].map(p => [p[0], royal[p[1]] || p[1], ...p.slice(2)])); map.peaks.forEach(p => p.box = chestAt({ x: p.t.x, z: p.t.z, t: p.t }, .5, 1.7, g));
  const sh = new THREE.Shape(); sh.moveTo(0, .62); sh.lineTo(.5, -.1); sh.lineTo(.2, -.1); sh.lineTo(.2, -.5); sh.lineTo(-.2, -.5); sh.lineTo(-.2, -.1); sh.lineTo(-.5, -.1); geo.arrow = new THREE.ShapeGeometry(sh).rotateX(PI / 2); arrow = mesh('arrow', '#ff6a4a', .95); arrow.visible = false;
}
function drawPlaces() {
  const dt = Math.min(.1, now - placeT); placeT = now; map.peaks.forEach((p, i) => drawChest(p.box, !!(G.open & 1 << i), Math.hypot(p.t.x - me.x, p.t.z - me.z) > 170, dt));
  for (const [k, o, i] of marks) { const far = Math.hypot(o.x - me.x, o.z - me.z) > 170; if (k === 'nest') { const off = !!(G.cleared & 1 << i); o.m.scale.y += ((off ? .35 : 1) - o.m.scale.y) * .1; o.m2.visible = !off && !far; o.m2.scale.setScalar(1 + Math.sin(now * 4 + i) * .05); o.m.visible = !far; } else if (k === 'chest') drawChest(o.box, !!(G.chests & 1 << i), far, dt); else if (k === 'shrine') { const done = !!(G.shrines & 1 << i); o.m2.visible = !done && !far; o.ring.visible = !done && !far; o.fill.visible = !done && G.charge[i] > .05; o.fill.scale.setScalar(Math.max(.01, 3.4 * G.charge[i] / SHRINE_TIME)); o.m.visible = !far; } else o.m.visible = !far; }
  arrow.visible = false; if (G.over || G.boss || me.down || near(me.x, me.z, 10)) return; const n = nextNest(); if (!n) return; const a = Math.atan2(n.x - me.x, n.z - me.z), d = 2.3 + Math.sin(now * 5) * .2; arrow.visible = true; arrow.position.set(me.x + Math.sin(a) * d, me.y + .4, me.z + Math.cos(a) * d); arrow.rotation.y = a; arrow.scale.setScalar(1.2);
}
/* card pictures: photographs of the 3D models, taken once at the start */
const icon = {};
function studio() {
  const N = 256, rt = new THREE.WebGLRenderTarget(N, N), sc = new THREE.Scene(), cm = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20), buf = new Uint8Array(N * N * 4), key = new THREE.DirectionalLight('#fff2e0', .85); key.position.set(2, 4, 5); sc.add(new THREE.HemisphereLight('#e0f4ff', '#6a5a80', .75), key); cm.position.set(0, 0, 8); const old = new THREE.Color(); ren.getClearColor(old); const oa = ren.getClearAlpha(); ren.setClearColor('#000000', 0);
  const shot = (id, g, m, rx, ry, rz, bust) => { const o = g.isObject3D ? g : new THREE.Mesh(g, m), p = new THREE.Group(); o.rotation.set(rx, ry, rz); p.add(o); sc.add(p); p.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(V(0, 0, 0)), z = b.getSize(V(0, 0, 0)); p.position.set(-c.x, -c.y, -c.z); p.updateMatrixWorld(true); const h = bust ? z.y * .29 : Math.max(z.x, z.y) * .54; if (bust) { p.position.y = h * .96 - b.max.y; p.updateMatrixWorld(true); } cm.left = cm.bottom = -h; cm.right = cm.top = h; cm.updateProjectionMatrix(); ren.setRenderTarget(rt); ren.clear(); ren.render(sc, cm); ren.readRenderTargetPixels(rt, 0, 0, N, N, buf); sc.remove(p);
    const cv = document.createElement('canvas'), x = cv.getContext('2d'), im = x.createImageData(N, N); cv.width = cv.height = N; for (let y = 0; y < N; y++) im.data.set(buf.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); x.putImageData(im, 0, 0); const sm = document.createElement('canvas'); sm.width = sm.height = 128; const q = sm.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(cv, 0, 0, 128, 128); icon[id] = sm.toDataURL(); };
  return { shot, done() { ren.setRenderTarget(null); ren.setClearColor(old, oa); rt.dispose(); } };
}
/* a hero's portrait for the end screen, photographed when first needed */
function portrait(id) { const k = 'hero-' + id; if (!icon[k]) { const h = makeHero(id, 1), st = studio(); for (let i = 0; i < 12; i++) pose(h, 'idle', .1); st.shot(k, h.root, null, 0, .42, 0, true); st.done(); } return icon[k]; }
function takeIcons(fm) {
  const { shot, done } = studio();
  for (const [id, k, x, y, z] of [['bow', 'arrow', .5, 1.2, .6], ['axe', 'axe', 1.2, 0, 1], ['cannon', 'bomb', .3, .4, -.3], ['bubble', 'harpoon', .5, 1.2, .6], ['log', 'log', .35, .5, .2], ['bees', 'bee', .45, .8, 0]]) { const m = Fx.prop(k); shot(id, m.geometry, m.material, x, y, z); Fx.drop(m); }
  for (const k in ICONS) shot(k, foeGeo(ICONS[k]), fm, k === 'soup' ? .6 : .15, k === 'speed' ? -.35 : .35, 0); shot('hp', dropMesh[0].geometry, fm, .1, .35, 0); done();
}
const nextNest = () => { let b = null, q = 1e9; map.places.nest.forEach((o, i) => { if (G.cleared & 1 << i) return; const l = Math.hypot(o.x - me.x, o.z - me.z); if (l < q) { q = l; b = o; } }); return b; };
function build() {
  ren = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; envLight();
  world = new THREE.Scene(); world.fog = new THREE.Fog(SKY.haze, 40, 190); world.sky = skyDome(); world.add(world.sky, new THREE.HemisphereLight('#c8ecff', '#54609c', .8)); sun = new THREE.DirectionalLight('#ffe6cf', .62); sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); const s = sun.shadow.camera; s.left = s.bottom = -34; s.right = s.top = 34; s.near = 1; s.far = 220; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; world.add(sun, sun.target);
  map = makeMap(380, 24, true); world.add(map.group); mapPic = document.createElement('canvas'); mapPic.width = mapPic.height = 220; mapK = map.chart(mapPic);
  const fm = new THREE.MeshLambertMaterial({ vertexColors: true }); const foeMat = foeMaterial(); ENEMIES.forEach((e, i) => { const n = e.elite || e.boss ? 8 : MAXF, g = foeGeo(e.m), m = new THREE.InstancedMesh(g, foeMat, n); g.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); m.castShadow = true; m.frustumCulled = false; m.count = 0; world.add(m); foeMesh[i] = m; });
  gemMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: '#7dffe0' }), 160);
  dropGeos().forEach((g, i) => { dropMesh[i] = new THREE.InstancedMesh(g, fm, 24); dropMesh[i].castShadow = true; glowMesh[i] = new THREE.InstancedMesh(geo.disc, mat(DROPS[i].c, .45), 24); });
  for (const m of [gemMesh, ...dropMesh, ...glowMesh]) { m.frustumCulled = false; m.count = 0; world.add(m); }
  beam = mesh('y', '#ffffff', .9); beam2 = mesh('y', '#7dffe0', .4); beam.visible = beam2.visible = false;
  buildPlaces(fm); Fx.init(world, touch); takeIcons(fm); geo.wave = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
}
const FX = $('fx'), fxc = FX.getContext('2d'); let vw = 1, vh = 1;
function fit() { vw = innerWidth || 1; vh = innerHeight || 1; ren.setPixelRatio(ratio); ren.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix(); Fx.size(vh, ratio); FX.width = vw; FX.height = vh; }

/* ---------- players ---------- */
const st = (p, k) => p.s[k] || 0, maxHp = p => HERO_STATS[p.id].hp + st(p, 'hp'), up = p => p && !p.down;
function player(id, i, kind, x, z) { const r = makeHero(id, 1), ring = mesh('ring', COL[i]); r.root.scale.setScalar(1.1); world.add(r.root); ring.scale.setScalar(.85); const p = { id, i, kind, r, ring, x, z, y: map.ground(x, z) || 0, dir: 0, vy: 0, air: 0, w: { [HERO_STATS[id].w]: 1 }, s: {}, cd: {}, orb: [], cloud: null, inv: 0, down: false, rev: 0, picks: 0, look: 0, px: 0, pz: 0, fury: 0, swift: 0, kills: 0, pts: 0, spent: 0, buys: 0, from: '' }; p.hp = maxHp(p); return p; }
function dropPlayer(p) { world.remove(p.r.root); free(p.ring); p.orb.forEach(free); free(p.cloud); p.orb = []; p.cloud = null; }
const okStep = (p, x, z) => { const g = map.ground(x, z); return g !== null && g - p.y < .95; };
function walk(p, dx, dz, dt, jump) {
  const hs = HERO_STATS[p.id], g0 = map.ground(p.x, p.z) ?? p.y, wet = map.tileAt(p.x, p.z)?.river && p.y < g0 + .1 && p.id !== 'otter', sp = SPEED * hs.sp * (1 + .01 * st(p, 'speed')) * (wet ? .65 : 1) * (p.mired ? .6 : 1) * (p.swift > 0 ? DROPS[3].sp : 1) * dt; p.stuck = false;
  let nx = p.x + dx * sp + p.px * dt, nz = p.z + dz * sp + p.pz * dt; p.px *= 1 - Math.min(1, dt * 5); p.pz *= 1 - Math.min(1, dt * 5);
  if (!okStep(p, nx, nz)) { p.stuck = true; nx = p.x; nz = p.z; for (const t of [.5, -.5, 1, -1, 1.4, -1.4]) { const c = Math.cos(t), s = Math.sin(t), x = p.x + (dx * c - dz * s) * sp * c, z = p.z + (dx * s + dz * c) * sp * c; if (okStep(p, x, z)) { nx = x; nz = z; break; } } }
  const b = map.blocked(nx, nz, .38); if (b) { const l = Math.hypot(nx - b[0], nz - b[1]) || 1, x = b[0] + (nx - b[0]) / l * (b[2] + .39), z = b[1] + (nz - b[1]) / l * (b[2] + .39); if (okStep(p, x, z)) { nx = x; nz = z; } else { nx = p.x; nz = p.z; } }
  p.x = nx; p.z = nz; const g = map.ground(nx, nz) ?? g0; p.vy -= 26 * dt; if (p.air < .12 && jump) { p.vy = hs.jump; p.air = 1; if (p === me) snd('jump', 260, 520, .12, 'triangle', .06); }
  const y = p.y + p.vy * dt; if (y <= g || (p.air < .05 && p.vy <= 0 && p.y - g < .95)) { p.y += (g - p.y) * Math.min(1, dt * 22); if (Math.abs(g - p.y) < .02) p.y = g; p.vy = 0; p.air = 0; } else { p.y = y; p.air += dt; }
  p.mv = Math.hypot(dx, dz) > .05; if (p.mv) turn(p, Math.atan2(dx, dz), dt);
}
function turn(p, a, dt) { let d = a - p.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); p.dir += d * Math.min(1, dt * 12); }
function show(p, dt) { p.r.root.position.set(p.x, p.y + (p.down ? .3 : G.won && !calm ? Math.abs(Math.sin(now * 5 + p.i)) * .4 : 0), p.z); p.r.root.rotation.set(p.down ? -PI / 2 : 0, p.dir, 0, 'YXZ'); p.r.root.visible = !(p.inv > 0 && !p.down && Math.floor(now * 18) % 3 === 0); pose(p.r, p.down ? 'idle' : p.air > .1 ? 'jump' : p.mv ? 'run' : 'idle', dt); p.ring.position.set(p.x, (map.ground(p.x, p.z) ?? p.y) + .07, p.z); }

/* ---------- foes ---------- */
let fid = 0; const near = (x, z, r, skip) => { let b = null, q = r; for (const f of G.foes) { if (f.dead || skip?.includes(f)) continue; const d = Math.hypot(f.x - x, f.z - z) - f.d.r; if (d < q) { q = d; b = f; } } return b; };
function addFoe(k, x, z, o = {}) { if (G.foes.length >= MAXF) return null; const g = map.ground(x, z); if (g === null) return null; const d = ENEMIES[k], min = G.t / 60, h = d.hp * (1 + min * GROW.hp) * (G.players.length > 1 ? GROW.two : d.boss ? GROW.soloBoss : 1) * (o.k || 1), f = { id: fid = (fid + 1) % 8000, k, d, x, z, y: g - 1, hp: h, max: h, sc: d.sc * (o.k || 1), kid: !!o.k, nest: o.nest, mad: 0, t: R() * 6, hit: 0, slow: 0, dash: 2 + R() * 2, born: 0, dir: 0 }; G.foes.push(f); return f; }
function ringSpot(a = 24, b = 36) { const l = G.players.filter(up), p = l[Math.floor(R() * l.length)] || G.players[0]; for (let i = 0; i < 12; i++) { const t = R() * 6.28, d = a + R() * (b - a), x = p.x + Math.cos(t) * d, z = p.z + Math.sin(t) * d; if (map.ground(x, z) !== null) return [x, z]; } return null; }
function pickFoe(min) { const open = ENEMIES.map((d, k) => [d, k]).filter(([d]) => d.n && min >= d.from), tot = open.reduce((s, [d]) => s + d.n, 0); let r = R() * tot; return (open.find(([d]) => (r -= d.n) < 0) || open[0])[1]; }
function director(dt) {
  const min = G.t / 60, two = G.players.length > 1; G.spawn -= dt;
  if (!G.boss) map.places.nest.forEach((o, i) => {
    const n = G.nests[i] ||= { q: 0, on: 0, left: 0, done: 0 }, l = Math.min(...G.players.filter(up).map(p => Math.hypot(p.x - o.x, p.z - o.z)));
    if (n.done) { if (G.t - n.done > NEST.regrow && l > 60) { n.done = 0; G.cleared &= ~(1 << i); } return; }
    if (!n.on) { if (l > NEST.wake) return; n.on = 1; n.q = n.left || Math.round(Math.min(NEST.max, NEST.size + min * NEST.perMin) * (two ? 1.15 : 1)); if (!n.left && min > 2 && R() < .45) { const e = ENEMIES.map((d, k) => [d, k]).filter(([d]) => d.elite && min >= d.from - .4); if (e.length) { const f = addFoe(e[Math.floor(R() * e.length)][1], o.x, o.z, { nest: i }); if (f) say(`${f.d.name} guards this nest`); } } n.left = 0; }
    if (n.q > 0) { if (G.spawn <= 0 && G.foes.length < MAXF - 20) { G.spawn = .05; const a = R() * 6.28, d = 2 + R() * 8; if (addFoe(pickFoe(min), o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, { nest: i })) n.q--; } return; }
    const pack = G.foes.filter(f => f.nest === i && !f.dead); if (!pack.length) { n.done = G.t; n.on = 0; G.cleared |= 1 << i; G.earn += Math.round(NEST.coins + min * 1.5); for (const p of G.players) p.pts += 50; return; }
    if (l > 95 && pack.every(f => G.players.every(p => Math.hypot(p.x - f.x, p.z - f.z) > 50))) { n.left = pack.length; n.on = 0; for (const f of pack) f.dead = 1; }
  });
  if (!G.boss && G.t >= RUN_TIME) { const s = ringSpot(16, 22); if (s) { G.boss = addFoe(7, ...s); if (!G.boss) { G.foes[0].dead = 1; } else { G.slam = 5; say('The Hollow Fir is here. Jump over its shock rings.'); } } }
}
function kill(f, by) { if (f.dead) return; f.dead = 1; G.kills++; if (G.mode !== 'guest' && !f.kid) { G.earn += coinsFor(f.d); if (by) by.pts += points(f.d); } if (by) by.kills++; pop(f); if (G.mode === 'guest') return; if (f.d.split && !f.kid) for (const o of [-.6, .6]) addFoe(f.k, f.x + o, f.z, { k: .6, nest: f.nest }); if (f.d.boom) blow(f); const n = f.d.xp; if (n && !f.kid) drop(f.x, f.z, n); if (!f.d.boss && !f.kid) loot(f); if (f.d.boss) finish(true); }
function loot(f) {
  const put = k => { if (G.gems.filter(g => g.k).length < 20) { const a = R() * 6.28, x = f.x + Math.cos(a), z = f.z + Math.sin(a), ok = map.ground(x, z) !== null; G.gems.push({ x: ok ? x : f.x, z: ok ? z : f.z, v: 0, k }); } };
  if (f.d.elite) { put(1); put(2 + Math.floor(R() * 3)); return; }
  const hurtTeam = G.players.some(p => p.hp < maxHp(p) * .35); let q = R(); for (let i = 0; i < DROPS.length; i++) { const c = DROPS[i].p * (i === 0 && hurtTeam ? 2 : 1); if (q < c) { put(i + 1); return; } q -= c; }
}
function useDrop(p, k) {
  const d = DROPS[k - 1]; if (d.heal) p.hp = Math.min(maxHp(p), p.hp + maxHp(p) * d.heal); if (d.time) p[d.id] = d.time;
  if (d.r) { G.booms.push([p.x, p.z]); G.boomN++; area(p.x, p.z, d.r, d.d * (1 + G.t / 60 * .3), null, p); }
  if (p === me) gotDrop(k); else if (p.kind === 'net') { G.got2 = (G.got2 || 0) + 1; G.last2 = k; }
}
function gotDrop(k) { say(DROP_TEXT[DROPS[k - 1].id]); snd('drop', 520, 1240, .22, 'triangle', .1); }
function drop(x, z, v) { if (G.gems.length >= 120) { const g = G.gems.find(q => q.v); if (g) { g.v += v; return; } } G.gems.push({ x, z, v }); }
function pop(f) { const c = f.d.c; for (let i = 0; i < (f.d.elite || f.d.boss ? 16 : 5) && G.bits.length < 110; i++) { const m = mesh('b', c, 1, 1); m.castShadow = false; m.position.set(f.x, f.y + .6 * f.sc, f.z); m.scale.setScalar(.12 + R() * .14); G.bits.push({ m, v: V((R() - .5) * 8, 3 + R() * 5, (R() - .5) * 8), l: .6 }); } snd('pop', 300 + R() * 120, 90, .1, 'square', .035); }
function ring(x, z, r, c, l = .45, y) { const m = mesh('wave', c); m.position.set(x, (y ?? map.ground(x, z) ?? 0) + .15, z); G.fx.push({ m, r, l, L: l }); }
function blow(f) { ring(f.x, f.z, 2.8, '#ff8a3c'); Fx.explode(f.x, f.y, f.z, 2.4); area(f.x, f.z, 2.8, 30, null); for (const p of G.players) if (up(p) && Math.hypot(p.x - f.x, p.z - f.z) < 2.8 && Math.abs(p.y - f.y) < 2.5) harm(p, f.d.a); }
function harm(p, a) { if (G.mode === 'guest' || p.inv > 0 || p.down) return; p.hp -= Math.max(1, a * (1 + G.t / 60 * GROW.dmg) * (1 - st(p, 'armor') / 100) * (p.kind === 'bot' ? .55 : 1)); /* the computer dodges badly, so it takes less */ p.inv = .7; if (p === me) { snd('ouch', 170, 60, .2, 'sawtooth', .08); G.shake = .3; } if (p.hp <= 0) { p.hp = 0; p.down = true; p.rev = 0; ring(p.x, p.z, 4, '#ff5a7a', .8); if (G.players.every(q => q.down)) finish(false); else say(p === me ? 'You are down. Your partner has to reach you.' : 'Partner down. Stand next to them for 3 seconds.'); } }
// all damage goes through here; on the guest's screen it only draws the number
function hurt(f, d, p, slow, by = p) {
  if (f.dead) return; let crit = false; if (p) { d *= (1 + .01 * st(p, 'dmg')) * (p.fury > 0 ? DROPS[2].dmg : 1); crit = R() < .05 + .01 * st(p, 'crit'); if (crit) d *= 2; if (f.d.shell) { const a = Math.atan2(p.x - f.x, p.z - f.z) - f.dir; if (Math.cos(a) > .5) d *= .3; } }
  if (f.hit <= .06 || crit) { f.hit = .14; if (p) Fx.sparks(f.x + (p.x - f.x) * .15, f.y + .6 * f.sc, f.z + (p.z - f.z) * .15, crit ? 5 : 1.4, crit ? '#fff0b0' : '#ffd9a0', crit ? 7 : 4); if (p === me && G.nums.length < 36) G.nums.push({ x: f.x + R() - .5, y: f.y + 1.5 * f.sc, z: f.z, t: Math.max(1, Math.round(d)), c: crit ? '#ffd24a' : '#fff', l: .6 }); }
  if (G.mode === 'guest') return; f.hp -= d; f.mad = 7; if (slow) f.slow = 2; if (f.hp <= 0) kill(f, by);
}
function area(x, z, r, d, p, by = p) { for (const f of G.foes.slice()) if (!f.dead && Math.hypot(f.x - x, f.z - z) < r + f.d.r) hurt(f, d, p, 0, by); }
function moveFoes(dt) {
  const L = G.players.filter(up); for (const f of G.foes) {
    f.t += dt; f.born = Math.min(1, f.born + dt * 3); f.hit = Math.max(0, f.hit - dt); f.slow = Math.max(0, f.slow - dt); let p = null, l = 1e9; for (const q of L) { const e = Math.hypot(q.x - f.x, q.z - f.z); if (e < l) { l = e; p = q; } }
    if (G.mode === 'guest') { const k = Math.min(1, dt * 9); if (Math.hypot(f.tx - f.x, f.tz - f.z) > 9) { f.x = f.tx; f.z = f.tz; } f.x += (f.tx - f.x) * k; f.z += (f.tz - f.z) * k; if (p) f.dir = Math.atan2(p.x - f.x, p.z - f.z); }
    else if (p) {
      const dx = (p.x - f.x) / (l || 1), dz = (p.z - f.z) / (l || 1); let sp = f.d.sp * (f.slow ? .5 : 1) * (1 + G.t / 60 * .025), vx = dx, vz = dz; f.dir = Math.atan2(dx, dz);
      f.mad -= dt; const calm = f.nest !== undefined && l > NEST.sight && f.mad <= 0; if (calm) { const h = map.places.nest[f.nest], a = h.x - f.x, b = h.z - f.z, e = Math.hypot(a, b) || 1; if (e > 9) { vx = a / e; vz = b / e; sp *= .7; } else { vx = Math.sin(f.id + f.t * .2); vz = Math.cos(f.id + f.t * .2); sp *= .25; } f.dir = Math.atan2(vx, vz); }
      if (f.d.dash && !calm) { f.dash -= dt; if (f.dash < 0) f.dash = 4.5; if (f.dash < .9) { sp *= 4.2; vx = f.ax; vz = f.az; f.dir = Math.atan2(vx, vz); } else if (f.dash < 1.5) { sp = 0; f.ax = dx; f.az = dz; } }
      if (l < f.d.r + .3 && !f.d.dash) { vx = vz = 0; } for (const o of G.foes) if (o !== f) { const a = f.x - o.x, b = f.z - o.z, m = f.d.r + o.d.r; if (Math.abs(a) < m && Math.abs(b) < m) { const q = a * a + b * b; if (q < m * m && q > 1e-4) { const s = Math.sqrt(q); vx += a / s * .7; vz += b / s * .7; } } }
      const nx = f.x + vx * sp * dt, nz = f.z + vz * sp * dt; if (map.ground(nx, nz) !== null) { f.x = nx; f.z = nz; }
      if (l < f.d.r + .75 && Math.abs(p.y - f.y) < 1.5 + f.sc * .3) { if (f.d.boom) { kill(f); continue; } harm(p, f.d.a); }
      if (l > 70 && !f.d.boss && f.nest === undefined) { const s = ringSpot(); if (s) [f.x, f.z] = s; }
    }
    const g = map.ground(f.x, f.z) ?? f.y; f.y += (g - f.y) * Math.min(1, dt * 7);
    if (me && !me.down) { const e = Math.hypot(me.x - f.x, me.z - f.z); if (f.d.push && e < 4.5) { me.px += (me.x - f.x) / e * 22 * dt; me.pz += (me.z - f.z) / e * 22 * dt; } if (f.d.slow && e < 4) me.mire = 1; }
  }
  if (me) { me.mired = me.mire; me.mire = 0; }
  if (G.boss && !G.boss.dead && G.mode !== 'guest') { G.slam -= dt; if (G.slam <= 0) { G.slam = 5; G.slams++; for (const p of G.players) if (up(p) && p.air < .08 && Math.hypot(p.x - G.boss.x, p.z - G.boss.z) < 12) harm(p, 15); for (let i = 0; i < 4; i++) addFoe(0, G.boss.x + R() * 6 - 3, G.boss.z + R() * 6 - 3); } }
  if (G.boss && G.slams !== G.slamsSeen) { G.slamsSeen = G.slams; ring(G.boss.x, G.boss.z, 12, '#ff5a3c', .5); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28; Fx.dust(G.boss.x + Math.cos(a) * 5, G.boss.y, G.boss.z + Math.sin(a) * 5, 2, 5, '#a88a7a', 1.3); } snd('slam', 90, 35, .4, 'sawtooth', .12); G.shake = .4; }
}

/* ---------- weapons ---------- */
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), upv = new THREE.Vector3(0, 1, 0);
function span(m, a, b, w) { v2.copy(b).sub(a); const l = v2.length() || .01; m.position.copy(a).addScaledVector(v2, .5); m.quaternion.setFromUnitVectors(upv, v2.divideScalar(l)); m.scale.set(w, l, w); }
function fire(p, dt) {
  const rate = 1 + .01 * st(p, 'rate'), ar = 1 + .01 * st(p, 'area'), multi = st(p, 'multi');
  for (const id in p.w) {
    const w = WEAPONS[id], d = w.d; let t = (p.cd[id] ?? .3) - dt * rate;
    if (id === 'axe') { const n = 2 + multi, r = 3.1 * ar; while (p.orb.length < n) { const m = Fx.prop('axe', 1.15); m.arc = Fx.arc(); p.orb.push(m); } p.orb.forEach((m, i) => { const a = now * 3.3 + i / n * 2 * PI; m.position.set(p.x + Math.cos(a) * r, p.y + .95, p.z + Math.sin(a) * r); m.rotation.set(.25, -a - now * 15, .12); m.arc.position.set(p.x, p.y + .95, p.z); m.arc.scale.setScalar(r); m.arc.rotation.y = -a; }); if (t <= 0) { t = w.cd; for (const m of p.orb) area(m.position.x, m.position.z, .75, d, p); } }
    else if (id === 'spore') { const r = w.r * ar; p.cloud ||= mesh('wave', '#a8e878'); Fx.many(dt * 34, () => { const a = R() * 6.28, q = Math.sqrt(R()) * r; Fx.puff(p.x + Math.cos(a) * q, p.y + .2 + R() * .5, p.z + Math.sin(a) * q, { v: [-Math.sin(a) * 1.6, .35 + R() * .5, Math.cos(a) * 1.6], s: .8, e: 2.1, l: 1 + R() * .7, c: '#9fd66a', c2: '#5f9a58', a: .3, d: .5 }); }); Fx.many(dt * 22, () => { const a = R() * 6.28, q = Math.sqrt(R()) * r; Fx.puff(p.x + Math.cos(a) * q, p.y + .2, p.z + Math.sin(a) * q, { v: [Fx.any(.5), .8 + R(), Fx.any(.5)], s: .26, e: .1, l: 1.1, c: '#eaffa0', k: 1, add: 1 }); }); p.cloud.position.set(p.x, p.y + .12, p.z); p.cloud.scale.setScalar(r * (1 + Math.sin(now * 5) * .03)); if (t <= 0) { t = w.cd; area(p.x, p.z, r, d, p); if (G.mode !== 'guest') for (const q of G.players) if (up(q) && Math.hypot(q.x - p.x, q.z - p.z) < r) q.hp = Math.min(maxHp(q), q.hp + .4); } }
    else if (t <= 0) {
      const f = near(p.x, p.z, 20); if (!f) t = .1; else {
        t = w.cd; const y = p.y + 1, a = Math.atan2(f.x - p.x, f.z - p.z); p.look = a;
        const mx = p.x + Math.sin(a) * .9, mz = p.z + Math.cos(a) * .9;
        if (id === 'storm') { const pts = [V(mx, y + .5, mz)]; let e = f; const done = []; for (let i = 0; i < 4 + multi && e; i++) { pts.push(V(e.x, e.y + .6 * e.sc, e.z)); done.push(e); hurt(e, d, p); e = near(e.x, e.z, 6 * ar, done); } Fx.puff(mx, y + .5, mz, { s: 1.5, e: .4, l: .16, c: '#d8ccff', k: 1, add: 1 }); Fx.lightning(pts); snd('zap', 900, 200, .1, 'sawtooth', .03); }
        else if (id === 'cannon') { for (let i = 0; i <= multi; i++) { const m = Fx.prop('bomb', 1), b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .16, D = Math.hypot(f.x - p.x, f.z - p.z) || 1; m.position.set(mx, y, mz); G.shots.push({ m, p, d, bomb: 1, r: w.r * ar, vx: Math.sin(b) * w.v, vz: Math.cos(b) * w.v, vy: (f.y + .5 * f.sc - y) / (D / w.v), l: 1.1 }); } Fx.puff(mx, y + .1, mz, { s: 1.9, e: .7, l: .1, c: '#fff0c0', k: 1, add: 1 }); Fx.many(5, () => Fx.puff(mx, y + .1, mz, { v: [Math.sin(a) * 5 + Fx.any(1.2), 1 + R(), Math.cos(a) * 5 + Fx.any(1.2)], s: .45, e: 1.5, l: .5 + R() * .4, c: '#d8d0cc', c2: '#8a8488', a: .5, d: 3 })); Fx.sparks(mx, y, mz, 5, '#ffe0a0', 5); Fx.flash(mx, y, mz, '#ffb060', 1.6, .1); snd('boomer', 140, 50, .18, 'triangle', .1); }
        else { const n = (w.multi || 1) + multi, dist = Math.hypot(f.x - p.x, f.z - p.z) || 1; for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * (w.home ? .7 : .16), kind = w.roll ? 'log' : w.home ? 'bee' : w.slow ? 'harpoon' : 'arrow', m = Fx.prop(kind, { log: .95, bee: 1.25, harpoon: 1.1, arrow: 1.15 }[kind]); if (w.roll) m.scale.x = ar; if (w.slow) { m.bub = Fx.prop('bubble', w.s * ar * 1.7); m.bub.position.set(p.x, y, p.z); } m.position.set(p.x, y, p.z); m.rotation.set(0, b, 0); G.shots.push({ m, p, w, d, kind, yaw: b, vx: Math.sin(b) * w.v, vz: Math.cos(b) * w.v, vy: (f.y + .5 * f.sc - y) / (dist / w.v), l: w.home ? 2.6 : 1.5, n: w.pierce || 1, hit: [], rr: w.roll ? 1.1 * ar : w.s * (w.slow ? ar : 1) + .15 }); } snd('shot' + id, 520, 260, .07, 'triangle', .035); }
      }
    }
    p.cd[id] = t;
  }
}
function moveShots(dt) {
  for (const s of G.shots) {
    const q = s.m.position; if (s.bomb) {
      s.l -= dt; let end = s.l <= 0; for (let k = 0; k < 2 && !end; k++) { q.x += s.vx * dt / 2; q.y += s.vy * dt / 2; q.z += s.vz * dt / 2; const g = map.ground(q.x, q.z); end = g === null || q.y < g - .5 || G.foes.some(f => !f.dead && Math.hypot(f.x - q.x, f.z - q.z) < f.d.r + .4 && Math.abs(f.y + .5 * f.sc - q.y) < f.sc * .8 + .5); }
      s.m.rotation.x += dt * 14; Fx.many(dt * 70, () => Fx.puff(q.x - s.vx * R() * .02, q.y, q.z - s.vz * R() * .02, { v: [Fx.any(.4), .4, Fx.any(.4)], s: .4, e: 1.1, l: .45, c: '#cfc8c6', c2: '#8a8488', a: .4, d: 1 })); Fx.many(dt * 40, () => Fx.puff(q.x - s.vx * .012, q.y, q.z - s.vz * .012, { s: .75, e: .2, l: .12, c: '#ffb050', k: 1, add: 1, a: .7 }));
      if (end) { s.end = 1; const y1 = map.ground(q.x, q.z) ?? q.y; ring(q.x, q.z, s.r, '#ffb070', .35, y1); Fx.explode(q.x, Math.max(y1, q.y - .5), q.z, s.r); area(q.x, q.z, s.r, s.d, s.p); snd('bang', 120, 40, .25, 'sawtooth', .07); } continue; }
    s.l -= dt; if (s.l <= 0) s.end = 1; if (s.w.home) { const f = near(q.x, q.z, 14); if (f) { const dx = f.x - q.x, dy = f.y + .5 - q.y, dz = f.z - q.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 7); s.vx += (dx / l * s.w.v - s.vx) * k; s.vy += (dy / l * s.w.v - s.vy) * k; s.vz += (dz / l * s.w.v - s.vz) * k; } }
    q.x += s.vx * dt; q.z += s.vz * dt; q.y += s.vy * dt; if (s.w.roll) { const g = map.ground(q.x, q.z); if (g === null) s.end = 1; else q.y += (g + .5 - q.y) * Math.min(1, dt * 14); s.m.rotation.x += dt * s.w.v / .5; Fx.many(dt * 34, () => Fx.dust(q.x + Fx.any(1) * Math.cos(s.yaw), q.y - .5, q.z - Fx.any(1) * Math.sin(s.yaw), 1, 1.2)); }
    else { if (s.w.home) { s.yaw = Math.atan2(s.vx, s.vz); s.m.rotation.z = Math.sin(now * 38 + s.vx) * .22; q.y += Math.sin(now * 17 + s.rr * 40 + s.l) * dt * .8; } s.m.rotation.y = s.yaw; s.m.rotation.x = -Math.atan2(s.vy, Math.hypot(s.vx, s.vz)); if (s.m.bub) { const k = s.rr * 1.7, o = Math.sin(now * 15) * .07; s.m.bub.position.copy(q); s.m.bub.scale.set(k * (1 + o), k * (1 - o), k); Fx.many(dt * 26, () => Fx.puff(q.x, q.y, q.z, { v: [Fx.any(.6), .4, Fx.any(.6)], s: .22, e: .1, l: .5, c: '#c8f6ff', k: 1, add: 1, a: .7 })); } else if (!s.w.home) Fx.many(dt * 55, () => Fx.puff(q.x - s.vx * .02, q.y, q.z - s.vz * .02, { s: .3, e: .08, l: .2, c: '#ffe2a8', k: 1, add: 1, a: .45 })); }
    for (const f of G.foes) if (!f.dead && !s.hit.includes(f) && Math.abs(f.y + .5 * f.sc - q.y) < 1.3 * f.sc + .5 && Math.hypot(f.x - q.x, f.z - q.z) < f.d.r + s.rr) { s.hit.push(f); hurt(f, s.d, s.p, s.w.slow); if (s.w.slow) Fx.many(6, () => Fx.puff(q.x, q.y, q.z, { v: [Fx.any(4), 1 + R() * 3, Fx.any(4)], s: .3, e: .12, l: .4, c: '#d6fbff', k: 1, add: 1, g: 9 })); else if (s.w.roll) Fx.dust(f.x, f.y, f.z, 3, 3); if (--s.n <= 0) { s.end = 1; break; } }
  }
}

/* ---------- co-op ---------- */
function blasts() { if (G.boomN === G.boomSeen) return; G.boomSeen = G.boomN; const b = G.booms[G.booms.length - 1]; if (!b) return; const [x, z] = b, y = map.ground(x, z) ?? 0, d = DROPS[1]; ring(x, z, d.r, '#ff8a3c', .6); ring(x, z, d.r * .7, '#ffe08a', .5); Fx.explode(x, y, z, 7); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, u = x + Math.cos(a) * d.r * .62, w = z + Math.sin(a) * d.r * .62; Fx.explode(u, map.ground(u, w) ?? y, w, 3.2); } snd('blast', 160, 28, .6, 'sawtooth', .14); G.shake = .5; }
function coop(dt) {
  const [a, b] = G.players; beam.visible = beam2.visible = false; if (!b) return; const host = G.mode !== 'guest', l = Math.hypot(a.x - b.x, a.z - b.z);
  if (up(a) && up(b) && l > 1.5 && l < 15) { const A = V(a.x, a.y + 1, a.z), Z = V(b.x, b.y + 1, b.z), w = 1 - l / 22; beam.visible = beam2.visible = true; span(beam, A, Z, .05 * w); span(beam2, A, Z, (.15 + Math.sin(now * 14) * .03) * w); Fx.many(dt * 40, () => { const u = R(); Fx.puff(A.x + (Z.x - A.x) * u, A.y + (Z.y - A.y) * u, A.z + (Z.z - A.z) * u, { v: [Fx.any(1), Fx.any(1), Fx.any(1)], s: .42, e: .1, l: .35, c: '#b8fff0', k: 1, add: 1, a: .8 }); }); G.tether -= dt; if (G.tether <= 0) { G.tether = .2; const dx = b.x - a.x, dz = b.z - a.z; for (const f of G.foes.slice()) { const u = clamp(((f.x - a.x) * dx + (f.z - a.z) * dz) / (l * l), 0, 1); if (Math.hypot(f.x - a.x - dx * u, f.z - a.z - dz * u) < f.d.r + .35) hurt(f, 3.5 + G.lvl * .5, null, 0, u < .5 ? a : b); } } }
  for (const [p, q] of [[a, b], [b, a]]) if (p.down && host) { const ok = up(q) && Math.hypot(p.x - q.x, p.z - q.z) < 2.6; p.rev = clamp(p.rev + (ok ? dt : -dt * .5), 0, 3); if (p.rev >= 3) { p.down = false; p.rev = 0; p.hp = maxHp(p) * .5; p.inv = 2; G.waves.push([p.x, p.z]); G.waveN++; area(p.x, p.z, 8, 70, null, q); } }
  if (G.waveN !== G.waveSeen) { G.waveSeen = G.waveN; const w = G.waves[G.waves.length - 1]; if (w) { ring(w[0], w[1], 8, '#7dffe0', .7); const y = map.ground(w[0], w[1]) ?? 0; Fx.flash(w[0], y + 2, w[1], '#7dffe0', 2.5, .5); Fx.many(40, () => { const a = R() * 6.28; Fx.puff(w[0] + Math.cos(a), y + .3, w[1] + Math.sin(a), { v: [Math.cos(a) * 6, 2 + R() * 5, Math.sin(a) * 6], s: .5, e: .1, l: .9, c: '#c8fff2', k: 1, add: 1, d: 1.5 }); }); } snd('rev', 300, 900, .4, 'triangle', .1); say('Back on your feet'); }
  map.peaks.forEach((c, i) => { map.spots.beams[i].visible = !(G.open & 1 << i); if (G.open & 1 << i || !host) return; const { x, z } = c.t, on = p => up(p) ? Math.hypot(p.x - x + 3.4, p.z - z) < 1.7 ? -1 : Math.hypot(p.x - x - 3.4, p.z - z) < 1.7 ? 1 : 0 : 0; if (on(a) * on(b) === -1) { c.hold = (c.hold || 0) + dt; if (c.hold > 1.5) { G.open |= 1 << i; ring(x, z, 9, '#ffd24a', .8); for (const p of G.players) { p.hp = maxHp(p); } G.bonus++; grant(); } } else c.hold = 0; });
}
const purse = p => Math.max(0, Math.floor(G.earn - p.spent)), price = (p, c) => Math.round(priceOf(p.buys) * RARE[c?.r || 0].cost), pay = (p, c) => { p.spent += price(p, c); p.buys++; };
function placeStep(dt) {
  const host = G.mode !== 'guest', P = map.places, min = G.t / 60, mate = G.players[1 - me.i], bot = mate?.kind === 'bot' ? mate : null;
  if (!me.down) {
    P.chest.forEach((c, i) => { if (G.chests & 1 << i) return; const l = Math.hypot(c.x - me.x, c.z - me.z); if (l < 26 && R() < dt * 2.2) Fx.puff(c.x + (R() - .5) * 1.7, c.t.y + .5 + R() * .9, c.z + (R() - .5) * 1.7, { v: [0, .35, 0], s: .1, e: .42, l: .55, c: '#fff3b8', c2: '#ffc93d', k: 1, add: 1 }); if (l > 5) c.near = 0; if (l > 2.3) return; if (purse(me) >= price(me)) { pay(me); G.chests |= 1 << i; me.picks++; me.from = 'Chest opened'; Fx.many(26, () => Fx.puff(c.x, c.t.y + .8, c.z, { v: [Fx.any(3), 3 + R() * 5, Fx.any(3)], s: .4, e: .15, l: .9, c: '#ffd86a', k: 1, add: 1, g: 9 })); snd('chest', 420, 1400, .4, 'triangle', .1); if (bot && up(bot) && purse(bot) >= price(bot)) { pay(bot); bot.picks++; } } else if (!c.near) { c.near = 1; say(`This chest costs ${price(me)} coins. You have ${purse(me)}.`); } });
    P.shop.forEach(c => { const l = Math.hypot(c.x - me.x, c.z - me.z); if (l > 6) c.near = 0; if (l < 3.6 && !c.near && !me.picks && !deck) { c.near = 1; openShop(c); } });
  }
  if (host) {
    if (bot && up(bot) && P.shop.some(c => Math.hypot(c.x - bot.x, c.z - bot.z) < 12) && purse(bot) >= price(bot)) { const c = roll(bot).find(c => purse(bot) >= price(bot, c)); if (c) { pay(bot, c); take(bot, c); } }
    P.shrine.forEach((c, i) => { if (G.shrines & 1 << i) return; const n = G.players.filter(p => up(p) && Math.hypot(p.x - c.x, p.z - c.z) < 3.4).length, was = G.charge[i]; if (n && !G.woken[i]) { G.woken[i] = 1; say('Hold the shrine'); for (let k = 0; k < 7 + min * 2; k++) { const a = R() * 6.28; addFoe(pickFoe(min), c.x + Math.cos(a) * 15, c.z + Math.sin(a) * 15); } } G.charge[i] = clamp(was + (n ? dt * n : -dt * .4), 0, SHRINE_TIME); if (G.charge[i] >= SHRINE_TIME) { G.shrines |= 1 << i; G.bonus++; for (const p of G.players) p.pts += 100; me.from = 'Shrine blessing'; grant(); } });
  }
  if (G.cleared !== G.clearSeen) { const d = G.cleared & ~G.clearSeen; G.clearSeen = G.cleared; P.nest.forEach((c, i) => { if (!(d & 1 << i)) return; if (Math.hypot(c.x - me.x, c.z - me.z) < 90) say('Nest cleared, bonus coins earned. The arrow leads to the next one.'); ring(c.x, c.z, 9, '#ffd24a', .8); snd('clear', 520, 1040, .4, 'triangle', .1); }); }
  if (G.shrines !== G.shrineSeen) { const d = G.shrines & ~G.shrineSeen; G.shrineSeen = G.shrines; P.shrine.forEach((c, i) => { if (d & 1 << i) { ring(c.x, c.z, 8, '#7dffe0', .8); Fx.flash(c.x, c.t.y + 2, c.z, '#7dffe0', 2.5, .5); } }); }
}
/* the trader's stall uses the card screen */
let shop = null;
function openShop(c) { if (!c.stock || G.t - c.at > 40) { c.at = G.t; c.stock = [...roll(me), { t: 's', heal: 1 }]; } c.stock = c.stock.filter(q => q.t !== 'w' || canArm(me, q.k)); shop = c; deck = c.stock; clearTrade(); picked = null; dt0 = performance.now(); if (locked) wantLock = true; document.exitPointerLock?.(); snd('shop', 500, 760, .2, 'triangle', .08); drawDeck(true); }
function buy(i) { const c = deck[i]; if (!c || purse(me) < price(me, c)) return; pay(me, c); if (c.heal) { if (G.mode === 'guest') G.healed = (G.healed || 0) + 1; me.hp = Math.min(maxHp(me), me.hp + maxHp(me) * .6); } else { take(me, c); deck.splice(i, 1); deck = shop.stock = deck.filter(q => q.t !== 'w' || canArm(me, q.k)); } dt0 = performance.now(); snd('chest', 420, 1400, .3, 'triangle', .1); drawDeck(); }
function closeDeck() { deck = shop = null; $('cards').hidden = true; if (me.picks) draft(); else { $('c').focus({ preventScroll: true }); if (wantLock) { wantLock = false; grab(); } } }
function gemStep(dt) { for (const g of G.gems) { let p = null, l = 1e9; for (const q of G.players) if (up(q)) { const e = Math.hypot(q.x - g.x, q.z - g.z); if (e < l) { l = e; p = q; } } if (!p) continue; if (l < 3.2 * (1 + .01 * st(p, 'magnet')) || g.on) { g.on = 1; const s = 15 * dt / (l || 1); g.x += (p.x - g.x) * Math.min(1, s); g.z += (p.z - g.z) * Math.min(1, s); } if (l < .8) { g.end = 1; if (g.v) { G.xp += g.v * (1 + .01 * st(p, 'xp')); G.got++; } else useDrop(p, g.k); } } while (G.xp >= need()) { G.xp -= need(); G.lvl++; grant(); } }
const need = () => 5 + G.lvl * 2.4;
function grant() { for (const p of G.players) { if (p.kind !== 'net') p.picks++; if (up(p)) p.hp = Math.min(maxHp(p), p.hp + maxHp(p) * .12); } }
/* cards */
const canArm = (p, k) => !p.w[k] && Object.keys(p.w).length < MAX_WEAPONS;
function roll(p) {
  const mix = a => a.map(x => [R(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]), W = mix(Object.keys(WEAPONS).filter(k => canArm(p, k)));
  const S = mix(Object.keys(STATS).filter(k => st(p, k) < (CAP[k] || 999))).map(k => { const r = rollRarity(st(p, 'luck')), g = STAT_GAIN[k][r]; return g && { t: 's', k, r, n: Math.min((CAP[k] || 999) - st(p, k), g[0] + Math.floor(R() * (g[1] - g[0] + 1))) }; }).filter(Boolean);
  return mix([...(W.length && R() < .6 ? [{ t: 'w', k: W[0], r: 0, n: 1 }] : []), ...S].slice(0, 3));
}
function take(p, c) { if (c.t === 'w') { if (canArm(p, c.k)) p.w[c.k] = 1; } else { p.s[c.k] = Math.min(CAP[c.k] || 999, st(p, c.k) + c.n); if (c.k === 'hp') p.hp += c.n; } if (p === me) gear(); }
let deck = null, dt0 = 0;
const mouse = matchMedia('(pointer:fine)').matches; let wantLock = false;
function grab(retry = true) { if (!mouse || !G || G.over || deck || !$('stop').hidden) return; try { C.requestPointerLock?.()?.catch?.(() => { if (retry) setTimeout(() => { if (!locked) grab(false); }, 1350); /* browsers refuse for about a second after Escape */ }); } catch (e) {} }
/* Trading: each player sees the other's cards for this level. One finished trade per level.
   Online, the offer names both hands by id, so an answer can never swap a card from an older hand. */
const newId = () => 1 + Math.floor(R() * 1e9);
let trade = {}, handId = 0; const clearTrade = () => { trade = { sel: null, off: null, in: null, done: false, note: '' }; }; clearTrade();
const mateOf = () => G.players[1 - me.i], theirHand = () => { const m = mateOf(); return !m ? null : m.kind === 'bot' ? m.hand && { c: m.hand } : G.theirs; };
const worth = c => c.t === 'w' ? 1.5 : c.r, canUse = (p, c) => c.t === 's' || canArm(p, c.k), bare = c => ({ t: c.t, k: c.k, r: c.r, n: c.n });
function swapIn(i, card) { deck[i] = { ...bare(card), traded: 1 }; trade.done = true; trade.sel = trade.off = trade.in = null; handId = newId(); picked = null; snd('trade', 440, 990, .3, 'triangle', .1); }
function propose(j) {
  const i = trade.sel, h = theirHand(), m = mateOf(), get = h?.c[j], put = deck?.[i]; if (!get || !put || trade.off || trade.done || h.done || !canUse(me, get) || !canUse(m, put)) return;
  if (m.kind === 'bot') { if (worth(put) >= worth(get)) { m.hand[j] = bare(put); swapIn(i, get); } else { trade.sel = null; trade.note = `${heroOf(m.id).name} says no. Offer a card at least as rare.`; } }
  else trade.off = { n: newId(), mine: i, theirs: j, hid: handId, tid: h.id, card: get };
  drawDeck();
}
function answer(ok) {
  const q = trade.in; if (!q || !deck) return; const card = G.theirs?.id === q.hid && G.theirs.c[q.mine]; ok = !!(ok && card && canUse(me, card) && deck[q.theirs] && !trade.done); trade.in = null; G.ans = { n: q.n, ok: +ok }; if (ok) swapIn(q.theirs, card); dt0 = performance.now(); drawDeck();
}
function readTrade(o) {
  const raw = JSON.stringify(o.hand ?? null); if (raw !== G.handRaw) { G.handRaw = raw; const h = o.hand, c = Array.isArray(h?.c) ? h.c.slice(0, 3).map(cleanCard) : [null]; G.theirs = c.every(Boolean) && c.length ? { id: num(h.id, 0, 2e9), c, done: !!h.done } : null; if (deck && !shop) drawDeck(); }
  const a = o.ans, f = o.offer; if (a && trade.off && a.n === trade.off.n) { const q = trade.off; if (a.ok && deck?.[q.mine]) swapIn(q.mine, q.card); else { trade.off = trade.sel = null; trade.note = `${heroOf(mateOf().id).name} declined.`; } if (deck) drawDeck(); }
  if (f && typeof f.n === 'number' && f.n !== G.offSeen) {
    if (G.mode === 'host' && trade.off) return; G.offSeen = f.n; // if both ask at once, the host's offer goes first
    if (deck && !shop && !trade.done && f.tid === handId && f.hid === G.theirs?.id && deck[f.theirs] && G.theirs.c[f.mine] && canUse(me, G.theirs.c[f.mine])) { trade.off = trade.sel = null; trade.in = { n: f.n, mine: f.mine, theirs: f.theirs, hid: f.hid }; dt0 = performance.now(); snd('ask', 600, 800, .25, 'triangle', .1); drawDeck(); } else G.ans = { n: f.n, ok: 0 };
  }
  if (!f && trade.in) { trade.in = null; if (deck) drawDeck(); }
}
const PICK_TIME = 30000;
function draft() {
  if (deck || !me.picks || G.over || me.kind === 'net') return; deck = roll(me); clearTrade(); handId = newId(); dt0 = performance.now(); snd('lvl', 440, 1180, .35, 'triangle', .1);
  const mate = mateOf(); if (mate?.kind === 'bot') mate.hand = mate.picks > 0 ? roll(mate) : null; if (locked) wantLock = true; document.exitPointerLock?.(); picked = null; drawDeck(true); if (deck.some(c => c.r > 1)) snd('rare', 660, 1760, .5, 'triangle', .1);
}
const cardName = c => c.heal ? 'Warm soup' : c.t === 'w' ? WEAPONS[c.k].name : STATS[c.k][0], statNow = (k, n, p = me) => statValue(k, n + (k === 'hp' ? HERO_STATS[p.id].hp : k === 'crit' ? 5 : 0)), statAfter = (p, c) => Math.min(CAP[c.k] || 999, st(p, c.k) + c.n);
let picked = null;
const cardGain = (c, p) => c.t === 'w' ? 'New weapon' : `${statValue(c.k, c.n, '+')} (${statNow(c.k, st(p, c.k), p)} → ${statNow(c.k, statAfter(p, c), p)})`, cls = c => c.t === 'w' ? 'rw' : 'r' + c.r;
function drawTrade(mate, hand) {
  const box = $('trade'); box.className = ''; box.hidden = !mate || !!shop; if (box.hidden) return; const name = heroOf(mate.id).name;
  const chip = (c, tag, extra = '') => `<${tag} class="mini ${cls(c)}" ${extra}><img src="${icon[c.k]}" alt=""><span><b>${cardName(c)}</b><small>${cardGain(c, me)}</small></span></${tag}>`;
  if (trade.in && G.theirs) { const a = G.theirs.c[trade.in.mine], b = deck[trade.in.theirs]; box.className = 'ask'; box.innerHTML = `<p><b>${name} offers a trade</b></p><div class="swap">${chip(a, 'div')}<em>for your</em><div class="mini ${cls(b)}"><img src="${icon[b.k]}" alt=""><span><b>${cardName(b)}</b><small>${cardGain(b, me)}</small></span></div></div><div class="yn"><button class="go" data-a="1">Accept</button><button class="alt" data-a="0">Decline</button></div>`; return; }
  if (trade.off) { box.innerHTML = `<p>You offer ${cardName(deck[trade.off.mine])} for ${cardName(trade.off.card)}. Waiting for ${name}.</p><div class="yn"><button class="alt" data-x="1">Take the offer back</button></div>`; return; }
  if (!hand) { box.innerHTML = `<p>${name} has no cards to trade right now.</p>`; return; }
  const on = trade.sel !== null; box.className = on ? 'on' : ''; box.innerHTML = `<p>${trade.done ? 'Trade done. Now pick a card.' : trade.note || (on ? `Which card do you want from ${name}?` : `${name}’s cards`)}</p><div class="minis">${hand.c.map((c, j) => chip(c, 'button', `data-h="${j}"${on && canUse(me, c) ? '' : ' disabled'}`)).join('')}</div>${on ? '<div class="yn"><button class="alt" data-x="1">Cancel the trade</button></div>' : ''}`;
}
function cardBody(c) {
  const body = (text, big, small) => `<small>${text}</small><b class="big2">${big}</b><div class="chg">${small}</div>`;
  if (c.heal) { const to = Math.min(maxHp(me), me.hp + maxHp(me) * .6); return body('Restores 60% health', `+${Math.round(to - me.hp)}`, `${Math.ceil(me.hp)} → ${Math.round(to)}`); }
  if (c.t === 'w') return body(WEAPONS[c.k].text, 'New', `${WEAPONS[c.k].d} damage, every ${WEAPONS[c.k].cd} s`);
  const own = Object.keys(me.w).filter(k => WEAPONS[k].more), help = c.k === 'multi' && own.length ? own.map(k => `${WEAPONS[k].name}: ${WEAPONS[k].more.replace(/\d+/, c.n)}`).join('<br>') : STAT_HELP[c.k];
  return body(help, statValue(c.k, c.n, '+'), `${statNow(c.k, st(me, c.k))} → ${statNow(c.k, statAfter(me, c))}`);
}
// both players side by side; picked = { c: card, p: player who would get it }
function drawStats() {
  const mate = G.players[1 - me.i], P = mate && !shop ? [me, mate] : [me], c = picked?.c, to = picked?.p; $('stats').className = P.length > 1 ? 'two' : '';
  const arms = p => { const w = Object.keys(p.w), add = c?.t === 'w' && to === p && canArm(p, c.k) ? c.k : null; return `<div class="arms" style="--p:${COL[p.i]}"><b>${heroOf(p.id).name}${p === me ? ', you' : ''}</b><span>${Array.from({ length: MAX_WEAPONS }, (_, i) => { const k = w[i] || (i === w.length && add); return k ? `<img class="${w[i] ? '' : 'add'}" src="${icon[k]}" alt="${WEAPONS[k].name}" title="${WEAPONS[k].name}">` : '<i></i>'; }).join('')}</span></div>`; };
  $('stats').innerHTML = `${P.map(arms).join('')}<table><thead><tr><th>Stats</th>${P.map(p => `<th style="color:${COL[p.i]}">${p === me ? 'You' : heroOf(p.id).name}</th>`).join('')}</tr></thead><tbody>${Object.keys(STATS).map(k => { const on = c?.t === 's' && c.k === k; return `<tr class="${on ? 'on r' + c.r : P.some(p => st(p, k)) ? '' : 'nil'}"><th><img src="${icon[k]}" alt="">${STATS[k][0]}</th>${P.map(p => { const up = on && to === p; return `<td class="${up ? 'up' : st(p, k) ? 'has' : ''}">${statNow(k, up ? statAfter(p, c) : st(p, k), p)}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table>`;
}
function drawDeck(fresh) {
  const mate = mateOf(), hand = shop ? null : theirHand(), broke = shop && deck.every(c => purse(me) < price(me, c)); $('cards').hidden = false; $('ct').textContent = shop ? 'Trader' : (me.from || 'Level up') + (me.picks > 1 ? `, ${me.picks} picks` : ''); $('leave').hidden = !shop; $('deck').className = (fresh ? 'fresh' : '') + (deck.length > 3 ? ' four' : '');
  $('deck').innerHTML = deck.map((c, i) => `<div class="cd ${c.t === 'w' ? 'rw' : 'r' + (c.r || 0)}" style="--i:${i}"><button class="card" data-c="${i}"${shop && purse(me) < price(me, c) ? ' disabled' : ''}>${mouse ? `<kbd>${i + 1}</kbd>` : ''}<span class="rar">${c.heal ? 'Meal' : c.t === 'w' ? 'Weapon' : RARE[c.r || 0].name}</span><span class="art ${c.t === 's' ? 'emblem' : ''}"><img src="${icon[c.heal ? 'soup' : c.k]}" alt=""></span><h3>${cardName(c)}</h3>${cardBody(c)}${shop ? `<span class="cost">${price(me, c)} coins</span>` : ''}${c.traded ? `<span class="cost">From ${heroOf(mate.id).name}</span>` : ''}</button>${mate && !shop ? (trade.done || !hand || hand.done || trade.off || trade.in ? '' : canUse(mate, c) ? `<button class="give${trade.sel === i ? ' sel' : ''}" data-g="${i}">${trade.sel === i ? 'Trading this' : 'Trade'}<small>${c.t === 'w' ? `New for ${heroOf(mate.id).name}` : `${heroOf(mate.id).name}: ${statNow(c.k, st(mate, c.k), mate)} → ${statNow(c.k, statAfter(mate, c), mate)}`}</small></button>` : `<span class="nogive">${heroOf(mate.id).name} ${mate.w[c.k] ? 'has this' : 'has four weapons'}</span>`) : ''}</div>`).join('');
  const keysTip = mouse && trade.sel === null && !trade.off && !trade.in ? `Press ${deck.length > 1 ? `1 to ${deck.length}` : '1'} or click a card. ` : mouse && trade.sel !== null ? `Press 1 to ${hand?.c.length || 3} to choose ${heroOf(mate.id).name}’s card. ` : ''; $('cn').textContent = keysTip + (shop ? `You have ${purse(me)} coins.${broke ? ' Not enough for another card.' : ' Each purchase raises the price.'}` : mate ? 'You both level up together. One trade per level.' : ''); drawTrade(mate, hand); drawStats();
}
function choose(i) { const c = deck?.[i]; if (!c) return; if (shop) { buy(i); return; } const m = mateOf(); if (m?.kind === 'bot' && m.hand && m.picks > 0) { take(m, m.hand.reduce((a, b) => worth(b) > worth(a) ? b : a)); m.picks--; m.hand = null; } clearTrade(); take(me, c); me.picks--; me.from = ''; closeDeck(); }
$('leave').onclick = () => { if (shop) closeDeck(); };
const hint = e => { const b = e.target.closest?.('[data-c],[data-g],[data-h]'), d = b?.dataset, c = d && deck ? (d.h ? theirHand()?.c[+d.h] : deck[+(d.c ?? d.g)]) : null, p = d?.g ? mateOf() : me; if (c !== (picked?.c || null) || (c && p !== picked.p)) { picked = c ? { c, p } : null; if (deck) drawStats(); } };
$('right').addEventListener('pointerover', hint); $('right').addEventListener('focusin', hint); $('right').addEventListener('pointerleave', () => { picked = null; if (deck) drawStats(); });
const unTrade = () => { trade.sel = trade.off = null; trade.note = ''; drawDeck(); }, offer = i => { if (trade.off || trade.in || trade.done || !canUse(mateOf(), deck[i])) return; trade.sel = trade.sel === i ? null : i; trade.note = ''; drawDeck(); };
$('right').onclick = e => { const d = e.target.closest('button')?.dataset; if (!d || !deck) return; if (d.x) unTrade(); else if (d.a) answer(d.a === '1'); else if (d.h) propose(+d.h); else if (d.g) offer(+d.g); else if (trade.off || trade.in) return; else if (trade.sel !== null) offer(+d.c); else choose(+d.c); };

/* ---------- computer partner ---------- */
function bot(p, dt) {
  while (p.picks > 0) { take(p, roll(p)[0]); p.picks--; } if (p.down) return;
  const m = me; let gx, gz, tight = false; if (m.down) { gx = m.x + 1; gz = m.z; tight = true; } else { const c = map.peaks.findIndex((k, i) => !(G.open & 1 << i) && Math.hypot(k.t.x - m.x, k.t.z - m.z) < 6); if (c >= 0) { const t = map.peaks[c].t, s = m.x < t.x ? 1 : -1; gx = t.x + 3.4 * s; gz = t.z; tight = true; } else { const f = near(m.x, m.z, 14), a = f ? Math.atan2(f.x - m.x, f.z - m.z) + 1.9 : m.dir + 2.4; p.ga = p.ga === undefined ? a : p.ga + Math.atan2(Math.sin(a - p.ga), Math.cos(a - p.ga)) * Math.min(1, dt * .9); gx = m.x + Math.sin(p.ga) * 5; gz = m.z + Math.cos(p.ga) * 5; } }
  const dx = gx - p.x, dz = gz - p.z, l = Math.hypot(dx, dz); p.go = l > (p.go ? (tight ? .5 : .8) : (tight ? .7 : 2)); walk(p, p.go ? dx / l : 0, p.go ? dz / l : 0, dt, p.stuck);
  if (Math.hypot(m.x - p.x, m.z - p.z) > 34 || (m.y - p.y > 7 && l > 8)) { const x = m.x - Math.sin(m.dir) * 2, z = m.z - Math.cos(m.dir) * 2, q = map.ground(x, z) !== null ? [x, z] : [m.x, m.z]; p.x = q[0]; p.z = q[1]; p.y = Math.max(m.y, map.ground(...q)); p.vy = 0; }
}

/* ---------- network ---------- */
let sendT = 0; const mePack = () => [+me.x.toFixed(2), +me.y.toFixed(2), +me.z.toFixed(2), +me.dir.toFixed(2), +(me.air > .08), +!!me.mv, +!!(deck || me.picks), me.id, +!$('stop').hidden];
function readMate(p, a, dt) { if (!Array.isArray(a)) return; const x = num(a[0], -200, 200, p.x), y = num(a[1], -60, 80, p.y), z = num(a[2], -200, 200, p.z), k = Math.min(1, dt * 12); if (Math.hypot(x - p.x, z - p.z) > 12) { p.x = x; p.y = y; p.z = z; } p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.z += (z - p.z) * k; turn(p, num(a[3], -1e4, 1e4), dt); p.air = a[4] ? 1 : 0; p.mv = !!a[5]; p.picking = !!a[6]; p.paused = !!a[8]; }
function sync(dt) {
  if (G.mode !== 'host' && G.mode !== 'guest') return; const o = Net.other(), m = G?.players[1 - me.i]; if (!G || !Net.room) return;
  if (o && m) { readMate(m, o.me, dt); const b = cleanBuild(o.b); if (Object.keys(b.w).length) { const was = JSON.stringify([m.w, m.s]); m.w = b.w; m.s = b.s; if (deck && was !== JSON.stringify([m.w, m.s])) drawDeck(); } readTrade(o); if (G.mode === 'host' && num(o.heal, 0, 1e5) > (G.healSeen || 0)) { G.healSeen = num(o.heal, 0, 1e5); if (up(m)) m.hp = Math.min(maxHp(m), m.hp + maxHp(m) * .6); } if (G.mode === 'guest') readWorld(o); if (o.run === G.run) G.heard = now; }
  sendT -= dt; if (sendT > 0) return; sendT = 1 / 15; const out = { me: mePack(), b: { w: me.w, s: me.s }, run: G.run, hand: deck && !shop ? { id: handId, c: deck.map(bare), done: +trade.done } : null, offer: trade.off ? { n: trade.off.n, mine: trade.off.mine, theirs: trade.off.theirs, hid: trade.off.hid, tid: trade.off.tid } : null, ans: G.ans || null, heal: G.healed || 0 };
  if (G.mode === 'host') { out.to = Net.peer; out.go = 1; out.f = G.foes.map(f => pack(f.id) + ABC[f.k * 2 + (f.kid ? 1 : 0)] + packPos(f.x) + packPos(f.z)).join(''); out.g = [...G.gems].sort((a, b) => (b.k || 0) - (a.k || 0)).slice(0, 130).map(g => ABC[g.k || (g.v >= 4 ? 5 : 0)] + packPos(g.x) + packPos(g.z)).join(''); const [a, b] = G.players, w = G.waves[G.waves.length - 1] || [0, 0]; out.s = [+G.t.toFixed(1), G.lvl, +G.xp.toFixed(1), G.kills, Math.round(a.hp), Math.round(b.hp), +a.down, +b.down, +a.rev.toFixed(1), +b.rev.toFixed(1), G.open, G.bonus, +G.hold, G.over ? (G.won ? 2 : 1) : 0, G.boss ? +(Math.max(0, G.boss.hp) / G.boss.max).toFixed(3) : -1, G.slams, G.waveN, Math.round(w[0]), Math.round(w[1]), +(b.inv > 0), ...[a.fury, a.swift, b.fury, b.swift].map(v => +v.toFixed(1)), G.boomN, ...(G.booms[G.booms.length - 1] || [0, 0]).map(Math.round), G.got2, G.last2 || 0, a.kills, b.kills, a.pts, b.pts, G.earn, G.cleared, G.shrines, ...G.charge.map(v => +v.toFixed(1))]; }
  Net.send(out);
}
function readWorld(o) {
  const s = o.s; if (!Array.isArray(s) || o.run !== G.run) return; const [a, b] = G.players, n = (i, x, y) => num(s[i], x, y); G.t = n(0, 0, 1e5); const lv = n(1, 1, 999) + n(11, 0, 99); if (lv > G.seen) { me.picks += lv - G.seen; G.seen = lv; } G.lvl = n(1, 1, 999); if (n(2, 0, 1e6) > G.xp) snd('gem', 900, 1300, .06, 'sine', .04); G.xp = n(2, 0, 1e6); G.kills = n(3, 0, 1e6);
  const h = b.hp; a.hp = n(4, 0, 1e4); b.hp = n(5, 0, 1e4); if (b.hp < h - 2) { snd('ouch', 170, 60, .2, 'sawtooth', .08); G.shake = .3; } a.down = !!s[6]; b.down = !!s[7]; a.rev = n(8, 0, 3); b.rev = n(9, 0, 3); G.open = n(10, 0, 15); G.hold = !!s[12]; b.inv = s[19] ? .1 : 0; G.slams = n(15, 0, 1e5); if (n(16, 0, 1e5) !== G.waveN) { G.waveN = n(16, 0, 1e5); G.waves.push([n(17, -200, 200), n(18, -200, 200)]); }
  a.fury = n(20, 0, 10); a.swift = n(21, 0, 10); b.fury = n(22, 0, 10); b.swift = n(23, 0, 10); if (n(24, 0, 1e5) !== G.boomN) { G.boomN = n(24, 0, 1e5); G.booms.push([n(25, -200, 200), n(26, -200, 200)]); } if (n(27, 0, 1e5) > G.got2) { G.got2 = n(27, 0, 1e5); const k = Math.floor(n(28, 0, 4)); if (k) gotDrop(k); }
  a.kills = n(29, 0, 1e6); b.kills = n(30, 0, 1e6); a.pts = n(31, 0, 1e8); b.pts = n(32, 0, 1e8); G.earn = n(33, 0, 1e7); G.cleared = Math.floor(n(34, 0, 2 ** 24 - 1)); G.shrines = Math.floor(n(35, 0, 63)); if (G.shrines & ~G.shrineSeen) b.from = 'Shrine blessing'; G.charge = G.charge.map((_, i) => n(36 + i, 0, SHRINE_TIME));
  if (typeof o.f === 'string' && o.f !== G.lastF) { G.lastF = o.f; const byId = new Map(G.foes.map(f => [f.id, f])), nextL = []; for (let i = 0; i + 6 < o.f.length && nextL.length < MAXF; i += 7) { const id = unpack(o.f, i), c = Math.max(0, ABC.indexOf(o.f[i + 2])), k = Math.min(7, c >> 1), x = unpackPos(o.f, i + 3), z = unpackPos(o.f, i + 5); let f = byId.get(id); if (f && f.k === k) byId.delete(id); else { const d = ENEMIES[k]; f = { id, k, d, x, z, y: (map.ground(x, z) ?? 0) - 1, hp: 1, max: 1, sc: d.sc * (c & 1 ? .6 : 1), t: R() * 6, hit: 0, slow: 0, born: 0, dir: 0 }; } f.tx = x; f.tz = z; nextL.push(f); } for (const f of byId.values()) if (!f.dead && Math.hypot(f.x - me.x, f.z - me.z) < 45) pop(f); G.foes = nextL; G.boss = nextL.find(f => f.d.boss) || null; }
  if (G.boss) { G.boss.hp = n(14, 0, 1); }
  if (typeof o.g === 'string') { G.gems = []; for (let i = 0; i + 4 < o.g.length && G.gems.length < 130; i += 5) { const c = clamp(ABC.indexOf(o.g[i]), 0, 5); G.gems.push({ v: c === 5 ? 4 : c ? 0 : 1, k: c === 5 ? 0 : c, x: unpackPos(o.g, i + 1), z: unpackPos(o.g, i + 3) }); } }
  if (s[13] && !G.over) finish(s[13] === 2);
}

/* ---------- run ---------- */
function begin(mode, mateId, run) {
  if (G) endRun(); wakeSound(); const spot = i => [i ? 2.2 : -1.2, 3];
  G = { mode, run: run || Math.floor(R() * 1e9), t: 0, lvl: 1, xp: 0, kills: 0, got: 0, players: [], foes: [], gems: [], shots: [], bits: [], fx: [], nums: [], waves: [], waveN: 0, waveSeen: 0, booms: [], boomN: 0, boomSeen: 0, got2: 0, spawn: 1, nests: [], cleared: 0, clearSeen: 0, chests: 0, shrines: 0, shrineSeen: 0, charge: [0, 0, 0, 0, 0, 0], woken: [], earn: 0, open: 0, bonus: 0, seen: 1, slams: 0, slamsSeen: 0, tether: 0, shake: 0, hold: false, heard: now, boss: null, over: false };
  const mine = mode === 'guest' ? 1 : 0; if (mode === 'guest') G.players = [player(mateId, 0, 'net', ...spot(0)), player(hero, 1, 'me', ...spot(1))]; else { G.players = [player(hero, 0, 'me', ...spot(0))]; if (mode !== 'solo') G.players.push(player(mateId, 1, mode === 'host' ? 'net' : 'bot', ...spot(1))); }
  me = G.players[mine]; map.peaks.forEach((p, i) => { p.hold = 0; map.spots.beams[i].visible = true; }); for (const [, o] of marks) { o.near = 0; o.stock = null; } yaw = .4; pitch = .36; stage.visible = false; $('menu').hidden = true; $('hud').hidden = false; $('jump').hidden = $('stick').hidden = !touch; $('boss').hidden = true; gear(); drawBars(true); $('c').focus({ preventScroll: true });
  say(mode === 'solo' ? 'Weapons fire on their own. The arrow points to the nearest monster nest.' : 'Weapons fire on their own. The arrow points to the nearest monster nest.');
}
function endRun() { if (!G) return; G.players.forEach(dropPlayer); for (const l of [G.shots, G.bits, G.fx]) l.forEach(e => free(e.m)); beam.visible = beam2.visible = false; Fx.clear(); foeMesh.forEach(m => m.count = 0); for (const m of [gemMesh, ...dropMesh, ...glowMesh]) m.count = 0; map.spots.beams.forEach(b => b.visible = true); G = me = null; deck = shop = null; arrow.visible = false; for (const i of ['cards', 'stop', 'end', 'hud']) $(i).hidden = true; fxc.clearRect(0, 0, vw, vh); }
function toMenu() { endRun(); Net.close(); $('online').hidden = true; $('modes').hidden = false; $('menu').hidden = false; stage.visible = true; }
const bits = n => { let c = 0; for (; n; n &= n - 1) c++; return c; };
function endScreen(won, rec) {
  $('end').className = 'over ' + (won ? 'won' : 'lost'); $('et').textContent = won ? 'The Hollow Fir has fallen' : 'The forest wins'; $('es').textContent = won ? 'The valley can sleep in peace again.' : G.t < RUN_TIME ? `You held out for ${clockText(G.t)}. The Hollow Fir wakes at ${clockText(RUN_TIME)}.` : 'You made it to the Hollow Fir. So close!';
  $('leaves').innerHTML = Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 37 + 9) % 100}%;--d:${(-i * 1.37).toFixed(2)}s;--t:${7 + i % 5}s;--z:${8 + i * 5 % 9}px"></i>`).join('');
  $('sum').innerHTML = [['Time', clockText(G.t), rec ? 'New best' : `Best ${clockText(best)}`], ['Level', G.lvl, ''], ['Nests cleared', bits(G.cleared), `of ${map.places.nest.length}`]].map(([k, v, x]) => `<div${x === 'New best' ? ' class="rec"' : ''}><small>${k}</small><b>${v}</b><small>${x}</small></div>`).join('');
  const top = Math.max(...G.players.map(p => p.pts)), duo = G.players.length > 1; $('who').innerHTML = [me, ...G.players.filter(p => p !== me)].map((p, i) => `<div class="hero" style="--c:var(--p${p.i + 1});--n:${i}"><img class="face" src="${portrait(p.id)}" alt=""><div class="nm"><h3>${heroOf(p.id).name}</h3><small>${p === me ? 'You' : 'Partner'}</small>${duo && top && p.pts === top ? '<span class="best">Most points</span>' : ''}</div><div class="num"><span><b>${p.kills}</b> kills</span><span><b>${p.pts}</b> points</span></div><div class="kit">${Object.keys(p.w).map(k => `<img class="w" src="${icon[k]}" alt="${WEAPONS[k].name}" title="${WEAPONS[k].name}">`).join('')}${Object.keys(p.s).filter(k => p.s[k]).map(k => `<span title="${STATS[k][0]}"><img src="${icon[k]}" alt="${STATS[k][0]}">${statValue(k, p.s[k], '+')}</span>`).join('')}</div></div>`).join('');
}
function finish(won) { if (G.over) return; G.over = true; G.won = won; deck = shop = null; arrow.visible = false; $('cards').hidden = $('stop').hidden = true; document.exitPointerLock?.(); const rec = G.t > best; if (rec) { best = Math.round(G.t); keep(); } snd('end', won ? 400 : 300, won ? 1200 : 70, .9, 'triangle', .12); endScreen(won, rec); $('hud').hidden = true; $('end').hidden = false; $('again').focus(); }
let msgT = 0; function say(t) { $('msg').textContent = t; $('msg').hidden = false; msgT = 3.6; }
/* touch camera. Manual (default): only swipes turn it, never the joystick. Automatic: it stays behind the hero, turns with the run and settles after a stop. A swipe takes over for a moment. */
let swipeT = 0, stillT = 0;
function steerCam(dt) {
  if (!autoCam) return;
  swipeT -= dt; stillT = me.mv ? 0 : stillT + dt; if (swipeT > 0 || me.down) return;
  const d = Math.atan2(Math.sin(me.dir + PI - yaw), Math.cos(me.dir + PI - yaw)), push = Math.min(1, Math.hypot(input.x, input.z));
  if (me.mv) yaw += (Math.abs(d) > 2.7 ? 0 : Math.sin(d)) * 1.6 * push * dt; /* straight towards the camera does not spin it */ else if (stillT > .35) yaw += d * Math.min(1, dt * 3.2);
  pitch += (.36 - pitch) * Math.min(1, dt * 2);
}
const input = { x: 0, z: 0, jump: -9 }, keys = {}; let yaw = .4, pitch = .36;
function step(dt) {
  sync(dt); if (!G) return; const guest = G.mode === 'guest', paused = !$('stop').hidden; for (const p of G.players) p.inv = Math.max(0, p.inv - dt);
  if (!guest) { const m = G.players[1]; G.hold = !!(deck || me.picks || (m?.kind === 'net' && (m.picking || m.paused)) || paused); }
  if (paused || G.players[1 - me.i]?.paused) dt0 += dt * 1000; // a pause also stops the time to choose
  draft(); if (deck && (G.mode === 'host' || guest)) { const left = 1 - (performance.now() - dt0) / PICK_TIME; $('left').hidden = false; $('left').firstChild.style.width = clamp(left, 0, 1) * 100 + '%'; if (left <= 0) shop ? closeDeck() : choose(0); } else $('left').hidden = true;
  if (G.over) { Fx.step(dt, now); G.players.forEach(p => show(p, dt)); return; }
  if (G.hold) { { const m = G.players[1 - me.i]; if (!deck && !me.picks && !paused && m?.kind === 'net') { say(`${heroOf(m.id).name} ${m.paused ? 'paused the game' : 'is choosing a card'}`); msgT = .4; } } G.players.forEach(p => { p.mv = p.mv && p.kind === 'net'; show(p, dt * .3); }); return; }
  let x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + input.x, z = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + input.z; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (paused) x = z = 0; const c = Math.cos(yaw), s = Math.sin(yaw);
  if (!me.down) walk(me, x * c + z * s, -x * s + z * c, dt, now - input.jump < .12 || (keys[' '] && !paused)); if (touch) steerCam(dt);
  for (const p of G.players) { p.fury = Math.max(0, p.fury - dt); p.swift = Math.max(0, p.swift - dt); if (p.kind === 'bot') bot(p, dt); if (!guest && up(p) && st(p, 'regen')) p.hp = Math.min(maxHp(p), p.hp + .1 * st(p, 'regen') * dt); if (up(p)) fire(p, dt); else { p.orb.forEach(free); p.orb = []; free(p.cloud); p.cloud = null; } show(p, dt); }
  if (!guest) { G.t += dt; const n = G.got; director(dt); gemStep(dt); if (G.got > n) snd('gem', 900, 1300, .06, 'sine', .04); } moveFoes(dt); if (G.over) return; moveShots(dt); blasts(); coop(dt); placeStep(dt); Fx.step(dt, now);
  for (const b of G.bits) { b.l -= dt; b.v.y -= 20 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 9; if (b.l <= 0) b.end = 1; }
  for (const f of G.fx) { f.l -= dt; const u = 1 - f.l / f.L; if (f.bolt) f.m.scale.x = f.m.scale.z = .06 * (1 - u); else f.m.scale.setScalar(Math.max(.01, f.r * Math.sqrt(clamp(u, 0, 1)))); if (f.l <= 0) f.end = 1; }
  for (const k of ['shots', 'bits', 'fx']) G[k] = G[k].filter(e => { if (e.end) free(e.m); return !e.end; }); G.foes = G.foes.filter(f => !f.dead); G.gems = G.gems.filter(g => !g.end);
  if (!guest && G.mode === 'solo' && !G.told && map.peaks.some(p => Math.hypot(p.t.x - me.x, p.t.z - me.z) < 7)) { G.told = 1; say('This chest needs two players, one on each plate.'); }
  if (guest && now - G.heard > 2.5) say('Waiting for your partner’s connection');
}

/* ---------- drawing ---------- */
const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
function drawFoes() { foeMesh.forEach(m => m.count = 0); for (const f of G.foes) { const m = foeMesh[f.k]; if (f.dead || m.count >= m.instanceMatrix.count) continue; const hop = f.d.boss ? Math.abs(Math.sin(f.t * 2)) * .3 : Math.abs(Math.sin(f.t * (f.d.fly ? 2.4 : 8))), s = f.sc * f.born * (f.hit > 0 ? 1.16 : 1); mtx.compose(pv.set(f.x, f.y + (f.d.fly || 0) + hop * .22, f.z), qt.setFromEuler(eu.set(0, f.dir, f.d.fly ? 0 : Math.sin(f.t * 8) * .08)), sv.set(s * (1.04 - hop * .07), s * (.95 + hop * .1), s * (1.04 - hop * .07))); const q = m.geometry.attributes.inst; q.array[m.count * 2] = f.t * (f.d.boss ? 3 : f.d.fly ? 4 : 5 + f.d.sp); q.array[m.count * 2 + 1] = Math.min(1, f.hit * 7); m.setMatrixAt(m.count++, mtx); } foeMesh.forEach(m => { m.instanceMatrix.needsUpdate = m.geometry.attributes.inst.needsUpdate = true; }); for (const m of [gemMesh, ...dropMesh, ...glowMesh]) m.count = 0; for (const g of G.gems) { if (g.k) { const m = dropMesh[g.k - 1], w = glowMesh[g.k - 1]; if (!m || m.count >= 24) continue; const y = map.ground(g.x, g.z) ?? 0; mtx.compose(pv.set(g.x, y + 1.15 + Math.sin(now * 3 + g.x) * .15, g.z), qt.setFromEuler(eu.set(0, now * 2.2, 0)), sv.set(1.25, 1.25, 1.25)); m.setMatrixAt(m.count++, mtx); const s = 1 + Math.sin(now * 5) * .12; mtx.compose(pv.set(g.x, y + .1, g.z), qt.identity(), sv.set(s, 1, s)); w.setMatrixAt(w.count++, mtx); continue; } const m = gemMesh; if (m.count >= m.instanceMatrix.count) continue; const k = g.v >= 4 ? 1.7 : 1; mtx.compose(pv.set(g.x, (map.ground(g.x, g.z) ?? 0) + .5 + Math.sin(now * 4 + g.x) * .1, g.z), qt.setFromEuler(eu.set(0, now * 3, 0)), sv.set(.17 * k, .27 * k, .17 * k)); m.setMatrixAt(m.count++, mtx); } for (const m of [gemMesh, ...dropMesh, ...glowMesh]) m.instanceMatrix.needsUpdate = true; }
function follow(dt) { const p = me; if (G.over && !calm) { yaw += dt * .13; pitch += (.22 - pitch) * Math.min(1, dt); } p.cy = p.cy === undefined ? p.y : p.cy + (p.y - p.cy) * Math.min(1, dt * 9); const hx = p.x, hy = p.cy + 1.9, hz = p.z, cp = Math.cos(pitch), dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp, far = vw < vh ? 11 : 9.2; let D = far; for (let t = 1; t <= far; t += .4) { const g = map.ground(hx + dx * t, hz + dz * t), b = map.blocked(hx + dx * t, hz + dz * t, .3); if ((g !== null && g > hy + dy * t - .35) || (b && b[2] === 2.2 && hy + dy * t < g + 5)) { D = Math.max(1.8, t - .4); break; } } p.cd2 = p.cd2 === undefined ? D : p.cd2 + (D - p.cd2) * Math.min(1, dt * (D < p.cd2 ? 14 : 4)); const k = G.shake = Math.max(0, G.shake - dt); cam.position.set(hx + dx * p.cd2 + (R() - .5) * k * .7, hy + dy * p.cd2 + (R() - .5) * k * .7, hz + dz * p.cd2); cam.lookAt(hx, hy - (G.over ? vw < vh ? 4.2 : 2.4 : 0), hz); }
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
function overlay(dt) { fxc.clearRect(0, 0, vw, vh); if (G.over) return; fxc.textAlign = 'center'; fxc.font = '900 21px "Londrina Solid",Impact,sans-serif'; fxc.lineWidth = 4; fxc.strokeStyle = '#0b2530'; const at = (x, y, z) => { pv.set(x, y, z).project(cam); return pv.z < 1 && [(pv.x + 1) / 2 * vw, (1 - pv.y) / 2 * vh]; }; for (const n of G.nums) { n.l -= dt; n.y += dt * 2; const q = at(n.x, n.y, n.z); if (!q) continue; fxc.globalAlpha = clamp(n.l * 3, 0, 1); fxc.strokeText(n.t, ...q); fxc.fillStyle = n.c; fxc.fillText(n.t, ...q); } fxc.globalAlpha = 1; fxc.font = '900 22px "Londrina Solid",Impact,sans-serif'; if (arrow.visible) { const n = nextNest(), q = at(arrow.position.x, arrow.position.y + .7, arrow.position.z); if (n && q) { const t = `Nest, ${Math.round(Math.hypot(n.x - me.x, n.z - me.z))} m`; fxc.strokeText(t, ...q); fxc.fillStyle = '#ffb59c'; fxc.fillText(t, ...q); } } for (const [k, o, i] of marks) { if (k === 'nest' || Math.hypot(o.x - me.x, o.z - me.z) > 20 || (k === 'chest' && G.chests & 1 << i) || (k === 'shrine' && G.shrines & 1 << i)) continue; const q = at(o.x, o.t.y + (k === 'chest' ? 2 : k === 'shop' ? 4.2 : 3.9), o.z); if (!q) continue; const t = k === 'chest' ? `Chest, ${price(me)} coins` : k === 'shop' ? 'Trader' : 'Shrine, stay in the circle'; fxc.strokeText(t, ...q); fxc.fillStyle = k === 'chest' && purse(me) < price(me) ? '#ffb0a0' : '#fff6d8'; fxc.fillText(t, ...q); } G.nums = G.nums.filter(n => n.l > 0); for (const p of G.players) if (p.down) { const q = at(p.x, p.y + 1.6, p.z); if (!q) continue; fxc.lineWidth = 9; fxc.strokeStyle = '#0b2530'; fxc.beginPath(); fxc.arc(...q, 24, 0, 7); fxc.stroke(); fxc.strokeStyle = '#7dffe0'; fxc.beginPath(); fxc.arc(...q, 24, -PI / 2, -PI / 2 + p.rev / 3 * 2 * PI); fxc.stroke(); } }
let hudT = 0; function drawBars(full) { if (full) $('bars').innerHTML = G.players.map((p, i) => `<div class="bar" style="color:${COL[i]}"><span>${heroOf(p.id).name}${p === me ? ', you' : ''}</span><div><i style="background:${COL[i]}"></i></div><small></small></div>`).join(''); G.players.forEach((p, i) => { const b = $('bars').children[i]; if (!b) return; b.querySelector('i').style.width = clamp(p.hp / maxHp(p), 0, 1) * 100 + '%'; b.style.opacity = p.down ? .6 : 1; b.querySelector('small').innerHTML = `<span>${p.kills} kills</span> <span>${p.pts.toLocaleString('en')} points</span>`; }); $('coins').textContent = `${purse(me)} coins`; }
function gear() { $('gear').innerHTML = `<div>${Object.keys(me.w).map(k => `<span class="w"><img src="${icon[k]}" alt="${WEAPONS[k].name}"><b>${WEAPONS[k].name}</b></span>`).join('')}</div><div>${Object.keys(me.s).filter(k => me.s[k]).map(k => `<span class="s"><img src="${icon[k]}" alt="${STATS[k][0]}"><b>${STATS[k][0]}</b> <em>${statValue(k, me.s[k], '+')}</em></span>`).join('')}</div>`; }
function hud(dt) { if (msgT > 0 && (msgT -= dt) <= 0) $('msg').hidden = true; if ((hudT -= dt) > 0) return; hudT = .1; drawBars(); const bs = DROPS.filter(d => d.time && me[d.id] > 0); $('boost').hidden = !bs.length; $('boost').innerHTML = bs.map(d => `<span style="background:${d.c}">${d.name} ${Math.ceil(me[d.id])} s</span>`).join(''); $('xp').firstChild.style.width = clamp(G.xp / need(), 0, 1) * 100 + '%'; $('time').textContent = G.t < RUN_TIME ? clockText(RUN_TIME - G.t) : 'Boss'; $('lvl').innerHTML = `Level ${G.lvl}${G.players.length > 1 ? `<small>Shared XP ${Math.floor(G.xp)} / ${Math.ceil(need())}</small>` : ''}`; $('boss').hidden = !G.boss; if (G.boss) $('boss').querySelector('i').style.width = clamp(G.boss.hp / G.boss.max, 0, 1) * 100 + '%';
  const m = $('mini').getContext('2d'), dot = (x, z, r, c) => { m.fillStyle = c; m.beginPath(); m.arc(110 + x * mapK, 110 + z * mapK, r, 0, 7); m.fill(); }; m.clearRect(0, 0, 220, 220); m.drawImage(mapPic, 0, 0); map.peaks.forEach((p, i) => { if (!(G.open & 1 << i)) dot(p.t.x, p.t.z, 6, '#fff0a8'); }); const sq = (x, z, r, c) => { m.fillStyle = '#0b2530'; m.fillRect(108.5 + x * mapK - r, 108.5 + z * mapK - r, r * 2 + 3, r * 2 + 3); m.fillStyle = c; m.fillRect(110 + x * mapK - r, 110 + z * mapK - r, r * 2, r * 2); }; for (const [k, o, i] of marks) { if (k === 'nest') { if (!(G.cleared & 1 << i)) dot(o.x, o.z, 4, '#c8283a'); } else if (k === 'chest') { if (!(G.chests & 1 << i)) sq(o.x, o.z, 2.5, '#ffb52e'); } else if (k === 'shrine') { if (!(G.shrines & 1 << i)) sq(o.x, o.z, 3.5, '#7dffe0'); } else sq(o.x, o.z, 5.5, '#ffffff'); } for (const g of G.gems) if (g.k) dot(g.x, g.z, 5, DROPS[g.k - 1].c); for (const f of G.foes) if (f.d.elite || f.d.boss) dot(f.x, f.z, 6, '#ff4a2e'); for (const p of [...G.players].reverse()) { dot(p.x, p.z, 9, '#0b2530'); dot(p.x, p.z, 7, COL[p.i]); } }

/* ---------- menu ---------- */
const stage = { visible: true, r: null }; function menuHero() { if (stage.r) world.remove(stage.r.root); stage.r = makeHero(hero, 1); world.add(stage.r.root); }
function drawMenu() { $('heroes').innerHTML = HEROES.map(h => `<button data-h="${h.id}" aria-pressed="${h.id === hero}"><b>${h.name}</b><small>${h.role.split(' ')[0]}</small></button>`).join(''); const h = heroOf(hero); $('about').textContent = `${h.role}. ${HERO_TEXT[hero]}. Starts with ${WEAPONS[HERO_STATS[hero].w].name}.${best ? ` Your best time: ${clockText(best)}.` : ''}`; }
$('heroes').onclick = e => { const b = e.target.closest('[data-h]'); if (!b) return; hero = b.dataset.h; keep(); drawMenu(); menuHero(); document.querySelector(`[data-h="${hero}"]`).focus(); if (Net.room) lobbySend(); };
const mateFor = () => ['bear', 'fox', 'otter'].find(i => i !== hero);
$('modes').onclick = e => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; wakeSound(); if (m === 'online') lobby(); else { begin(m, mateFor()); wantLock = false; grab(); } };
let lob = null, run = 0; const lobbySend = () => Net.send(Net.role === 'host' ? { hero, to: Net.peer, go: 0, run } : { hero });
async function lobby() {
  $('modes').hidden = true; const o = $('online'); o.hidden = false; o.innerHTML = '<p>Connecting…</p>'; const slow = setTimeout(() => { if (!Net.api) lobbyOff(); }, 9000); const api = await Net.init(); clearTimeout(slow); if (o.hidden) return; if (!api) return lobbyOff();
  o.innerHTML = `<p style="margin-bottom:10px">${api.direct ? 'No login needed. Start a game and send your friend the link or the code.' : 'On claude.ai, your friend must be signed in and have access to this page. Share it with them first.'}</p>`+'<div class="row"><button class="go" id="mk">Start a new game</button><input id="code" maxlength="4" placeholder="Code" aria-label="Game code" autocomplete="off"><button class="alt" id="jn">Join</button></div><div class="row" style="margin-top:10px"><claude-share></claude-share><button class="dark" id="bk">Back</button></div><p id="ls" role="status" style="margin-top:8px"></p>';
  $('bk').onclick = toMenu; $('mk').onclick = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; enter(Array.from({ length: 4 }, () => A[Math.floor(R() * A.length)]).join(''), 'host'); }; $('jn').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) enter(c, 'guest'); else $('ls').textContent = 'The code has four letters.'; }; if (api.direct && /^#join-[A-Z]{4}$/.test(location.hash)) $('code').value = location.hash.slice(6); $('code').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') $('jn').click(); };
}
function lobbyOff() { $('online').innerHTML = '<p>Online play is not available here. On claude.ai, both players must be signed in. You can still play with the computer partner.</p><div class="row" style="margin-top:10px"><button class="go" id="bk">Back</button></div>'; $('bk').onclick = toMenu; }
async function enter(code, role) {
  $('ls').textContent = 'Connecting…'; try { await Net.open(code, role, gone); } catch (e) { $('ls').textContent = 'Could not connect. Try again in a moment.'; return; } run = Math.floor(R() * 1e9); lobbySend();
  $('online').innerHTML = `<div class="row"><div class="big">${code}</div><p id="ls" role="status" style="flex:1 1 200px"></p></div><div class="row" style="margin-top:10px"><button class="go" id="gg" hidden>Start</button><button class="alt" id="cl" hidden>Copy link for your friend</button><button class="dark" id="bk">Back</button></div>`; $('cl').hidden = role !== 'host' || !Net.api.direct; $('cl').onclick = async () => { const u = location.href.split('#')[0] + '#join-' + code; try { await navigator.clipboard.writeText(u); $('cl').textContent = 'Link copied'; } catch (e) { $('cl').textContent = u; } }; $('bk').onclick = toMenu; $('gg').onclick = () => { const o = Net.other(); if (o) { begin('host', heroOf(o.hero).id, run); grab(); } };
  clearInterval(lob); lob = setInterval(() => { if (!Net.room || G) { clearInterval(lob); return; } const o = Net.other(); lobbySend(); if (!$('ls')) return; if (role === 'host') { $('gg').hidden = !o; $('ls').textContent = o ? `Your friend is here as ${heroOf(o.hero).name}.` : 'Give your friend this code. Waiting for them.'; } else { $('ls').textContent = Net.full() ? 'This game already has two players.' : o ? `Playing with ${heroOf(o.hero || o.me?.[7]).name}. Waiting for the start.` : 'Looking for this game.'; if (o?.go === 1 && o.to === Net.mine()) begin('guest', heroOf(Array.isArray(o.me) ? o.me[7] : o.hero).id, num(o.run, 0, 1e9)); } }, 250);
}
function gone() { if (!G) { toMenu(); return; } if (G.over) return; if (G.mode === 'host') { G.mode = 'bot'; G.players[1].kind = 'bot'; G.players[1].paused = false; G.players[1].picks = 0; if (deck && !shop) { clearTrade(); drawDeck(); } say('Your friend left. The computer takes over.'); } else { finish(false); $('et').textContent = 'Connection lost'; $('es').textContent = 'Your friend left the game.'; } }

/* ---------- input ---------- */
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT' || !G) return; const k = e.key.toLowerCase(); if (shop && (k === 'escape' || k === 'e')) { closeDeck(); return; } const nr = /^(?:Digit|Numpad)([1-5])$/.exec(e.code || ''); /* the key's position, so it also works on keyboards that need Shift for digits */ if (deck && (nr || /^[1-5]$/.test(k))) { e.preventDefault(); if (!e.repeat) { const i = (nr ? +nr[1] : +k) - 1; if (trade.off || trade.in) return; trade.sel !== null ? propose(i) : choose(i); } return; } if (deck && !shop && k === 'escape' && (trade.sel !== null || trade.off)) { unTrade(); return; } if (deck || G.over) return; if (k === 'escape' || k === 'p') { if (!e.repeat) pause(); return; } if (!$('stop').hidden) return; if (k === ' ' || k.startsWith('arrow')) { e.preventDefault(); if (document.activeElement !== $('c')) $('c').focus({ preventScroll: true }); } keys[k] = 1; });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; }); addEventListener('contextmenu', e => { if (G) e.preventDefault(); });
const C = $('c'), ptr = {}; let locked = false, unlockedAt = 0;
C.onpointerdown = e => { C.focus({ preventScroll: true }); if (!G) { ptr.menu = e.clientX; return; } if (e.pointerType === 'mouse') grab(); try { C.setPointerCapture(e.pointerId); } catch (x) {} ptr[e.pointerId] = { x: e.clientX, y: e.clientY }; };
addEventListener('mousemove', e => { if (locked && G) { yaw -= clamp(e.movementX, -90, 90) * .0028; pitch = clamp(pitch + clamp(e.movementY, -90, 90) * .0024, -.1, 1.25); } });
C.onpointermove = e => { const p = ptr[e.pointerId]; if (!p || locked) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; swipeT = 1.5; yaw -= dx * .0065; pitch = clamp(pitch + dy * .005, -.1, 1.25); };
C.onpointerup = C.onpointercancel = e => { delete ptr[e.pointerId]; };
/* fixed joystick; it keeps its finger even when the thumb slides off it */
{ const s = $('stick'), k = s.firstElementChild; let id = null; const move = e => { const b = s.getBoundingClientRect(), R0 = b.width / 2; let x = (e.clientX - b.left - R0) / (R0 * .72), z = (e.clientY - b.top - R0) / (R0 * .72); const l = Math.hypot(x, z), m = Math.max(1, l); x /= m; z /= m; input.x = l < .16 ? 0 : x; input.z = l < .16 ? 0 : z; k.style.transform = `translate(${x * R0 * .62}px,${z * R0 * .62}px)`; }, end = e => { if (e.pointerId !== id) return; id = null; input.x = input.z = 0; k.style.transform = ''; };
  s.onpointerdown = e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { s.setPointerCapture(id); } catch (x) {} move(e); }; s.onpointermove = e => { if (e.pointerId === id) move(e); }; s.onpointerup = s.onpointercancel = s.onlostpointercapture = end; }
document.body.classList.toggle('touch', touch);
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === C; if (locked && !l && G && !deck && !G.over && !G.hold && $('stop').hidden) { pause(); } locked = l; });
$('jump').onpointerdown = e => { e.preventDefault(); input.jump = now; };
function keysText() { $('keys').textContent = (touch ? (autoCam ? 'The joystick runs and the camera follows. Swipe to look around.' : 'The joystick runs. Swipe anywhere else to turn the camera.') : 'W A S D runs, space jumps, the mouse turns the camera.') + (G.mode === 'host' || G.mode === 'guest' ? ' The game is paused for both of you.' : ''); }
function pause() { if (!G || G.over) return; const s = $('stop'); s.hidden = !s.hidden; if (!s.hidden) { document.exitPointerLock?.(); keysText(); $('legend').hidden = false; $('resume').focus(); for (const k in keys) keys[k] = 0; } else { C.focus({ preventScroll: true }); grab(); } }
$('pause').onclick = $('resume').onclick = pause; $('quit').onclick = $('again').onclick = toMenu; const muteText = () => $('mute').textContent = muted ? 'Sound off' : 'Sound on'; $('mute').onclick = () => { muted = !muted; keep(); muteText(); C.focus({ preventScroll: true }); };

const camBtns = [...document.querySelectorAll('.camera')], camText = () => camBtns.forEach(b => { b.hidden = !touch; b.textContent = `Camera: ${autoCam ? 'follows the hero' : 'swipe to turn'}`; });
camBtns.forEach(b => b.onclick = () => { autoCam = !autoCam; keep(); camText(); if (G && !$('stop').hidden) keysText(); }); camText();

/* full screen, for touch devices whose browser allows it (iPhones do not) */
const fullBtns = [...document.querySelectorAll('.full')], isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
if (touch && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) fullBtns.forEach(b => {
  b.hidden = false; b.onclick = async () => { const d = document.documentElement; try { await (isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' })); } catch (e) { b.textContent = 'Not possible here'; } };
});
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { fullBtns.forEach(b => b.textContent = isFull() ? 'Exit full screen' : 'Full screen'); fit(); });

/* ---------- loop ---------- */
let last = 0, slowT = 0, frames = 0;
function render(dt) {
  let x = 0, y = 0, z = 0; if (G) { drawFoes(); drawPlaces(); follow(dt); overlay(dt); hud(dt); x = me.x; y = me.y; z = me.z; } else { const r = stage.r.root, a = matchMedia('(prefers-reduced-motion:reduce)').matches ? .5 : .5 + Math.sin(now * .25) * .25, wide = vw > 900; r.position.set(0, map.ground(0, 3) || 0, 3); y = r.position.y; r.rotation.y = a; pose(stage.r, 'idle', dt); const d = wide ? 5.4 : 7.2, off = wide ? 1.7 : 0; cam.position.set(Math.sin(a) * d - Math.cos(a) * off, y + 1.7, 3 + Math.cos(a) * d + Math.sin(a) * off); cam.lookAt(-Math.cos(a) * off, y + (wide ? .95 : .1), 3 + Math.sin(a) * off); }
  if (stage.r) stage.r.root.visible = !G; world.sky.position.copy(cam.position); sun.position.set(x + 45, y + 75, z + 30); sun.target.position.set(x, y, z); { const m = G && G.players.find(p => p !== me && Math.hypot(p.x - me.x, p.z - me.z) < 32), S = map.seen; S[2].copy(cam.position); if (G) S[0].set(me.x, me.y, me.z); else S[0].copy(stage.r.root.position); if (m) S[1].set(m.x, m.y, m.z); else S[1].copy(S[0]); } map.cull(cam.position.x, cam.position.z); const w = map.group.userData.water; if (w) w.time.value = now; ren.render(world, cam);
}
function loop(t) { const raw = (t - last) / 1000; last = t; const dt = clamp(raw, 0, .05); if (!document.hidden) { now += dt; if (G) step(dt); render(dt); if (raw < .5) { slowT += raw; if (++frames === 60) { const f = slowT / 60; if (f > .027 && ratio > .6) { ratio = Math.max(.6, ratio * .8); fit(); } else if (f > .034 && ren.shadowMap.enabled) { ren.shadowMap.enabled = false; sun.castShadow = false; } frames = slowT = 0; } } } requestAnimationFrame(loop); }
function start(d) { if (HERO_STATS[d?.hero]) hero = d.hero; window.claude?.hot?.snapshot(() => ({ hero })); setTimeout(() => { try { build(); } catch (e) { console.error(e); $('load').textContent = 'This browser cannot show the 3D game.'; return; } menuHero(); drawMenu(); muteText(); fit(); addEventListener('resize', fit); $('load').hidden = true; $('menu').hidden = false; if (window.claude?.use) Net.init(); else if (/^#join-[A-Z]{4}$/.test(location.hash)) lobby(); requestAnimationFrame(loop); }, 30); }
self.game = { get G() { return G; }, get me() { return me; }, get deck() { return deck; }, get map() { return map; }, keys, begin, step(n, dt = .033) { for (let i = 0; i < n && G; i++) { now += dt; step(dt); } }, choose, offer, propose, answer, get trade() { return trade; }, get yaw() { return yaw; }, harm, finish, redraw: () => drawDeck(true), icon, addFoe, set yaw(v) { yaw = v; } };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
