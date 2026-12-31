'use strict';
{
const $ = i => document.getElementById(i), R = Math.random, KEY = 'monster-schlacht-game', COL = ['#ffd24a', '#ff86a3', '#6fc8ff', '#b6ec62'], MAX_TEAM = 4;
/* Light in real units: colours are turned into light amounts, lit, then mapped back like a camera does. Haze glows towards the sun. */
{ const C = THREE.ShaderChunk, d = V(...SUN).normalize(), v = d.toArray().map(k => k.toFixed(4)).join(','); C.alphatest_fragment += '\ndiffuseColor.rgb = pow( max( diffuseColor.rgb, 0. ), vec3( 2.2 ) );';
  C.fog_pars_vertex += '\n#ifdef USE_FOG\nvarying vec3 vToEye;\n#endif'; C.fog_vertex += '\n#ifdef USE_FOG\nvToEye = mvPosition.xyz * mat3( viewMatrix );\n#endif'; C.fog_pars_fragment += '\n#ifdef USE_FOG\nvarying vec3 vToEye;\n#endif';
  C.fog_fragment = C.fog_fragment.replace('gl_FragColor.rgb, fogColor, fogFactor', `gl_FragColor.rgb, mix( fogColor, vec3( 1., .86, .72 ), .75 * pow( max( dot( normalize( vToEye ), vec3( ${v} ) ), 0. ), 5. ) ), fogFactor`); }
const heroOf = id => HEROES.find(h => h.id === id) || HEROES[0], touch = matchMedia('(pointer:coarse)').matches;
let hero = 'coon', best = 0, bestHard = 0, bestEasy = 0, hard = false, easy = false, slots = SLOTS, slotsOff = 0, banSlots = 0, bans = [], acorns = 0, nick = '', loud = { fx: .7, wep: .6, mus: .5 }, muted = false, autoCam = false, autoHop = false, showFps = false, mapSeed = 0, fresh = false, lamps = [], ren, world, map, sun, mapPic, G = null, me = null, ratio = Math.min(devicePixelRatio || 1, 1.5), now = 0;
const cleanBans = l => Array.isArray(l) ? [...new Set(l)].filter(k => typeof k === 'string' && (Object.hasOwn(WEAPONS, k) || Object.hasOwn(STATS, k))).slice(0, BAN_COST.length) : [];
let tot = {}, gfx = 0, runLogs = true, changed = 0; const adopt = o => { changed = num(o.at, 0, 1e14); if (HERO_STATS[o.hero]) hero = o.hero; best = Math.max(best, num(o.best, 0, 1e5)); bestHard = Math.max(bestHard, num(o.bestHard, 0, 1e5)); bestEasy = Math.max(bestEasy, num(o.bestEasy, 0, 1e5)); hard = o.hard === true; easy = !hard && o.easy === true; nick = Board.nick(o.nick); slots = Math.floor(num(o.slots, SLOTS, MAX_WEAPONS, SLOTS)); slotsOff = Math.floor(num(o.slotsOff, 0, 255)); banSlots = Math.floor(num(o.banSlots, 0, BAN_COST.length)); bans = cleanBans(o.bans).slice(0, banSlots); acorns = Math.floor(num(o.acorns, 0, 1e6)); muted = !!o.muted; loud = { fx: num(o.fx, 0, 1, .7), wep: num(o.wep, 0, 1, .6), mus: num(o.music, 0, 1, .5) }; Sound.set({ ...loud, off: muted }); autoCam = o.follow === true; autoHop = o.hop === true; showFps = o.fps === true; gfx = Math.floor(num(o.gfx, 0, 4)); runLogs = o.logs !== false; tot = o.tot && typeof o.tot === 'object' ? o.tot : {}; if (ren) gfxLevel(); };
try { adopt(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const settings = () => ({ at: changed, hero, best, bestHard, bestEasy, hard, easy, slots, slotsOff, banSlots, bans, acorns, nick, muted, fx: loud.fx, wep: loud.wep, music: loud.mus, follow: autoCam, hop: autoHop, fps: showFps, gfx, logs: runLogs, tot });
const keep = () => { changed = Date.now(); store(); Own.push(settings()); }, store = () => { try { localStorage.setItem(KEY, JSON.stringify(settings())); } catch (e) {} };
/* own server: whichever is newer counts, this device's settings or the server's; the best times are joined */
async function meetServer() { if (!Own.on() || Own.loaded) return; const o = await Own.load(); if (o && o.at >= changed) { adopt(o); store(); if (best > num(o.best, 0, 1e5) || bestHard > num(o.bestHard, 0, 1e5) || bestEasy > num(o.bestEasy, 0, 1e5)) Own.push(settings()); } else { if (o) { best = Math.max(best, num(o.best, 0, 1e5)); bestHard = Math.max(bestHard, num(o.bestHard, 0, 1e5)); bestEasy = Math.max(bestEasy, num(o.bestEasy, 0, 1e5)); } changed ||= Date.now(); Own.push(settings()); } }
async function otherPlayer(code) { /* → what to tell */ if (!Own.valid(code)) return 'The code has 16 letters and numbers.'; if (code === Own.code) return 'This device already uses this code.'; let p; try { p = await Own.ask('GET', null, code); } catch (e) { return 'The server does not answer. Try again in a moment.'; } if (!p) return 'No player has this code.'; clearTimeout(Own.timer); Own.next = null; Own.code = code; Own.id = Board.id = p.id; Own.loaded = true; Own.remember(); try { localStorage.setItem(Board.KEY, JSON.stringify(Board.merge(p.runs))); } catch (e) {} best = bestHard = bestEasy = 0; slots = SLOTS; slotsOff = 0; banSlots = 0; bans = []; acorns = 0; nick = Board.nick(p.name); if (p.settings?.at) adopt(p.settings); store(); return ''; }
const clockText = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/* ---------- sound ---------- */
/* x, z: where it happens. Far things are quieter, and heard from the side they are on. */
function snd(id, x, z, extra) {
  if (x === undefined || x === null || !me) { Sound.play(id, null, extra); return; } const dx = x - me.x, dz = z - me.z, l = Math.hypot(dx, dz); Sound.play(id, { v: 1 / (1 + (l / 13) ** 2), pan: l < 1.5 ? 0 : clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / l, -1, 1) * Math.min(.8, l / 14) }, extra);
}
const wakeSound = () => Sound.wake(); for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, wakeSound, { passive: true });
addEventListener('click', e => { if (e.target.closest?.('button') && !e.target.closest('[data-c],[data-a],[data-h]')) Sound.play('tick'); });
/* tells the music what is going on */
let sceneT = 0; function soundScene() {
  if (now - sceneT < .12 && now >= sceneT) return; sceneT = now; if (!G || G.over) { Sound.scene({ mood: 'menu', heat: 0, water: 0 }); return; } let n = 0; for (const f of G.foes) if (!f.d.core && Math.hypot(f.x - me.x, f.z - me.z) < 24) n += f.d.elite ? 6 : 1; let w = 0; for (let k = 0; k < 8; k++) for (const r of [2, 7, 13]) if (map.tileAt(me.x + Math.sin(k * .785) * r, me.z + Math.cos(k * .785) * r)?.river) w = Math.max(w, 1 - r / 17);
  if (G.boss && !G.roared) { G.roared = 1; snd('roar'); }
  soundScene.n = n > 5 ? now : soundScene.n || -99; Sound.scene({ mood: G.boss ? 'boss' : n > 5 || now - soundScene.n < 7 ? 'fight' : 'calm', heat: Math.min(1, n / 32), water: w, hush: !!deck || !$('stop').hidden || G.hold });
}

/* ---------- scene ---------- */
const cam = new THREE.PerspectiveCamera(58, 1, .1, 1100), foeMesh = [], MAXF = 150;
const partGeo = { b: new THREE.BoxGeometry(1, 1, 1), s: new THREE.IcosahedronGeometry(1, 1), c: new THREE.ConeGeometry(1, 1, 7), y: new THREE.CylinderGeometry(1, 1, 1, 8), h: new THREE.CylinderGeometry(1, 1, 1, 10, 1, false, 0, PI) };
// the same parts with far fewer triangles, for monsters that are small on the screen
const partFar = { b: new THREE.BoxGeometry(1, 1, 1), s: new THREE.IcosahedronGeometry(1.06, 0), c: new THREE.ConeGeometry(1, 1, 4, 1, true), y: new THREE.CylinderGeometry(1, 1, 1, 5), h: new THREE.CylinderGeometry(1, 1, 1, 5, 1, false, 0, PI) }, foeFar = [];
for (const l of [partGeo, partFar]) for (const k in l) if (l[k].index) l[k] = l[k].toNonIndexed();
function foeGeo(m, parts = partGeo) { const p = [], c = []; const gl = [], lb = []; for (const [s, k, x, y, z, a, b, d, rx = 0, ry = 0, rz = 0, sw = 0, pv = 0] of m) { const g = parts[s].clone().applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(a, b, d))), q = col(k), P = g.attributes.position; for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); gl.push(GLOW.has(k) ? 1 : 0); lb.push(sw, pv); const t = GLOW.has(k) ? 1 : clamp(.62 + (P.getY(i) - y + b) / (2 * b || 1) * .34, .6, .96); c.push(q.r * t, q.g * t, q.b * t); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(gl, 1)); g.setAttribute('limb', new THREE.Float32BufferAttribute(lb, 2)); g.computeVertexNormals(); return g; }
/* monsters: glowing eyes, a soft light edge, swinging limbs and a white flash when hit. inst.x: step phase, inst.y: flash */
function foeMaterial() {
  const m = touch ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, metalness: 0, envMap: ENV, envMapIntensity: .16 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute float glow;attribute vec2 limb,inst;varying vec3 vFoe;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif(limb.x!=0.){float a=sin(inst.x)*limb.x*.75,c=cos(a),n=sin(a),h=transformed.y-limb.y;transformed.y=limb.y+h*c-transformed.z*n;transformed.z=h*n+transformed.z*c;}').replace('#include <project_vertex>', '#include <project_vertex>\nvec3 foeN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vFoe=vec3(glow,inst.y,pow(1.-abs(dot(foeN,normalize(-mvPosition.xyz))),3.));');
    s.fragmentShader = 'varying vec3 vFoe;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFoe.x*.4+vec3(.55,.8,.85)*vFoe.z*.14+vec3(1.,.92,.8)*vFoe.y*.75;');
  };
  return m;
}
const mats = {}, mat = (c, o = 1, lit) => mats[c + o + (lit || '')] ||= lit ? new THREE.MeshLambertMaterial({ color: c }) : new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: o < 1, opacity: o, depthWrite: o === 1, side: THREE.DoubleSide });
const geo = { s: new THREE.IcosahedronGeometry(1, 1), b: partGeo.b, ring: new THREE.RingGeometry(.88, 1, 44).rotateX(-PI / 2), disc: new THREE.CircleGeometry(1, 36).rotateX(-PI / 2), col: new THREE.CylinderGeometry(3.4, 3.4, 1, 36, 1, true).translate(0, .5, 0), y: new THREE.CylinderGeometry(1, 1, 1, 10), spike: new THREE.ConeGeometry(.5, 1, 5).translate(0, .5, 0), axe: (() => { const s = new THREE.Shape(); s.moveTo(-.09, -.12); s.lineTo(.12, -.12); s.quadraticCurveTo(.34, -.2, .5, -.42); s.quadraticCurveTo(.66, 0, .5, .42); s.quadraticCurveTo(.34, .2, .12, .12); s.lineTo(-.09, .12); return new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .02, bevelThickness: .03, bevelSegments: 1 }).rotateX(PI / 2); })() };
const pool = {}, waves = {}, waveMat = c => waves[c] ||= new THREE.MeshBasicMaterial({ color: c, map: Fx.waveMap, transparent: true, depthWrite: false, side: THREE.DoubleSide });
function mesh(g, c, o, lit) { const k = g + c + (o || 1) + (lit || ''), m = (pool[k] ||= []).pop() || new THREE.Mesh(geo[g], g === 'wave' ? waveMat(c) : mat(c, o, lit)); m.k = k; m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); m.visible = true; m.castShadow = !!lit; world.add(m); return m; }
function free(m) { if (!m || !m.parent) return; if (m.fxk) { if (m.arc) { Fx.dropArc(m.arc); m.arc = null; } if (m.bub) { Fx.drop(m.bub); m.bub = null; } Fx.drop(m); return; } world.remove(m); pool[m.k].push(m); }
function envLight() { const sc = new THREE.Scene(), c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [[0, '#cfdcdf'], [.38, '#f4e4d6'], [.49, '#fff1e2'], [.52, '#5b6a70'], [1, '#26242e']].forEach(a => g.addColorStop(...a)); x.fillStyle = g; x.fillRect(0, 0, 16, 256); sc.add(new THREE.Mesh(new THREE.SphereGeometry(500, 24, 24), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.BackSide }))); const s = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' })); s.position.set(45, 80, 55); sc.add(s); const p = new THREE.PMREMGenerator(ren); ENV = p.fromScene(sc, .01, 1, 900).texture; p.dispose(); }
/* XP crystals: all the same size, the colour tells how much they hold. [from this much XP, colour, value a guest sees] */
const GEMS = [[0, '#2f8bff', 1], [3, '#b84dff', 3], [8, '#ff8a1c', 8], [20, '#ff2f6e', 25]], gemTier = v => { let i = GEMS.length - 1; while (i && v < GEMS[i][0]) i--; return i; };
function gemMeshes() {
  const g = new THREE.OctahedronGeometry(1).toNonIndexed(), c = [], P = g.attributes.position; for (let i = 0; i < P.count; i += 3) { const top = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) > 0, k = (top ? 1.15 : .7) + (i / 3 % 2 ? .45 : 0); for (let j = 0; j < 3; j++) c.push(k, k, k); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const inst = (geo, m) => { const q = new THREE.InstancedMesh(geo, m, 160); for (let i = 0; i < 160; i++) q.setColorAt(i, col('#ffffff')); return q; }; gemMesh = inst(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }));
  gemEdge = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.BackSide, toneMapped: false }), 160);
  const pic = document.createElement('canvas'); pic.width = pic.height = 64; const x = pic.getContext('2d'), r = x.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.45, '#ffffff90'); r.addColorStop(1, '#ffffff00'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); gemGlow = inst(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pic), transparent: true, opacity: .75, depthWrite: false, toneMapped: false }));
}
let gemEdge, gemGlow; const gemCol = GEMS.map(q => new THREE.Color(q[1]));
let gemMesh, dropMesh = [], glowMesh = [], beams = [];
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
  chestMat ||= touch ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .2, envMap: ENV, envMapIntensity: .5 }); goldMat ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const root = new THREE.Group(), part = (k, m) => { const q = new THREE.Mesh(g[k], m); q.castShadow = q.receiveShadow = m === chestMat; root.add(q); return q; }; part('chest', chestMat); const lid = part('chestLid', chestMat), gold = part('chestGold', goldMat); lid.position.set(0, .74, -.43); gold.visible = false; root.position.set(o.x, o.t.y, o.z); root.rotation.y = rot; root.scale.setScalar(size); world.add(root); const rest = new THREE.Mesh(g.chestRest, chestMat); rest.position.copy(root.position); rest.rotation.y = rot; rest.visible = false; rest.castShadow = rest.receiveShadow = true; world.add(rest); return { rest, root, lid, gold, size, k: 0 };
}
function drawChest(b, open, far, dt, o) {
  b.k = open ? b.k + dt : 0; const gone = clamp((2.6 - b.k) / .45, 0, 1); /* an opened chest shows its gold, then only broken boards stay */ o.solid.off = open && !gone; o.plates?.forEach(p => p.visible = !!gone); b.rest.visible = open && !far && gone < 1; b.rest.scale.setScalar(b.size * Math.max(.01, 1 - gone)); b.root.visible = !far && gone > 0; b.root.scale.x = b.root.scale.z = b.size * Math.max(.01, gone); const u = Math.min(1, b.k / .55), e = u ? 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2 : 0; b.lid.rotation.x = -1.95 * e; const s = open ? clamp((2.4 - b.k) / .8, 0, 1) : 0; b.gold.visible = s > 0; b.gold.scale.set(1, .5 + s * .5, 1); b.gold.position.y = (s - 1) * .5; b.root.scale.y = b.size * Math.max(.01, gone) * (1 + (open && b.k < .5 ? Math.sin(b.k * 19) * .09 * (1 - b.k * 2) : 0));
}
let placeGeo, royalGeo, glowMat, placeMat;
function buildPlaces() {
  if (!placeGeo) { placeGeo = {}; for (const k in PLACE_LOOK) placeGeo[k] = foeGeo(PLACE_LOOK[k]); royalGeo = { ...placeGeo }; const royal = { '#7c452c': '#5a2350', '#935637': '#6f2c60', '#84492f': '#632757', '#a5653f': '#7d3570', '#4e2c26': '#33182f' }; for (const k of ['chest', 'chestLid', 'chestRest']) royalGeo[k] = foeGeo(PLACE_LOOK[k].map(p => [p[0], royal[p[1]] || p[1], ...p.slice(2)])); glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); }
  const g = placeGeo, glow = glowMat, fm = placeMat;
  const put = (o, k, m, rot) => { const q = new THREE.Mesh(g[k], m); q.position.set(o.x, o.t.y, o.z); q.rotation.y = rot; q.castShadow = m === fm; q.receiveShadow = m === fm; world.add(q); return q; };
  for (const k in map.places) map.places[k].forEach((o, i) => { const rot = k === 'shop' ? Math.atan2(-o.x, -o.z) : hash(i, 91) * 6.28; if (k === 'chest') { o.box = chestAt(o, rot, 1.15, g); marks.push([k, o, i]); return; } const kn = k === 'nest' ? o.breed : ''; o.m = put(o, k + kn, fm, rot); if (k !== 'shop') o.m2 = put(o, k + 'Glow' + kn, glow, rot); if (k === 'shrine' || k === 'magnet') { const c = k === 'shrine' ? '#7dffe0' : '#c58bff'; if (k === 'magnet') { o.wheel = new THREE.Mesh(g.magnetWheel, fm); o.wheel.position.set(.78, 1.12, -.3); o.bag = new THREE.Mesh(g.magnetBag, fm); o.bag.position.set(-1.02, .25, .1); o.wheel.castShadow = o.bag.castShadow = true; o.m.add(o.wheel, o.bag); } o.ring = mesh('ring', c, .8); o.fill = mesh('disc', c, .3); o.col = mesh('col', c, .26); o.col.position.set(o.x, o.t.y + .1, o.z); o.col.visible = false; for (const [q, s] of [[o.ring, k === 'shrine' ? 3.4 : MAGNET.reach], [o.fill, .01]]) { q.position.set(o.x, o.t.y + .09, o.z); q.scale.setScalar(s); } if (k === 'magnet') { o.ring.geometry = groundRing(o); o.ring.scale.setScalar(1); } } marks.push([k, o, i]); });
  map.peaks.forEach(p => p.box = chestAt({ x: p.t.x, z: p.t.z, t: p.t }, .5, 1.7, royalGeo));
}
/* ---------- the boss bell ----------
   Near the start of every valley. When all players stand in its circle for a few seconds, the boss comes at once instead of when the time is up. */
let bell = null; const BELL_R = 3.4;
function bellSpot() {
  const all = [...Object.values(map.places).flat(), ...map.peaks.map(p => ({ x: p.t.x, z: p.t.z }))];
  for (const strict of [1, 0]) for (let r = 10; r < 30; r += 2) for (let i = 0; i < 24; i++) {
    const a = i / 24 * 6.283 + .4, x = Math.sin(a) * r, z = Math.cos(a) * r, t = map.tileAt(x, z), y = map.ground(x, z); if (!t || y === null || t.river || map.blocked(x, z, 1.6)) continue;
    if (strict && (t.path || all.some(o => Math.hypot(o.x - x, o.z - z) < 9) || [0, 1, 2, 3, 4, 5].some(k => Math.abs((map.ground(x + Math.sin(k * 1.05) * 2.6, z + Math.cos(k * 1.05) * 2.6) ?? 99) - y) > .3))) continue; return { x, z, y };
  }
  return null;
}
function buildBell() {
  const o = bell = bellSpot(); if (!o) return; o.root = new THREE.Group(); o.root.position.set(o.x, o.y, o.z); o.root.rotation.y = Math.atan2(-o.x, -o.z); o.gold = new THREE.Mesh(placeGeo.bellGold, goldMat); o.gold.position.y = 3.05;
  const f = new THREE.Mesh(placeGeo.bell, placeMat); for (const m of [f, o.gold]) { m.castShadow = m.receiveShadow = true; o.root.add(m); } world.add(o.root);
  o.ring = mesh('ring', '#ff6a4a', .85); o.fill = mesh('disc', '#ff6a4a', .32); for (const [q, s] of [[o.ring, BELL_R], [o.fill, .01]]) { q.position.set(o.x, o.y + .1, o.z); q.scale.setScalar(s); } o.swing = 0;
}
const bellOpen = () => bell && G && !G.boss && !G.ask && G.t < G.bossAt - 1, atBell = p => up(p) && Math.hypot(p.x - bell.x, p.z - bell.z) < BELL_R, bellCrew = () => G.players.filter(p => p.kind !== 'bot');
function bellStep(dt) {
  if (G.bossSeen === undefined || G.bossAt > G.bossSeen) G.bossSeen = G.bossAt; else if (G.bossAt < G.bossSeen - .5) { G.bossSeen = G.bossAt; if (bell) bell.swing = 1; snd('royal'); snd('horn'); say('The bell calls. The boss is coming!'); }
  if (!bell || G.mode === 'guest') return; const c = bellCrew(), all = bellOpen() && c.every(atBell); G.bell = clamp((G.bell || 0) + (all ? dt : -dt * 1.5), 0, BELL_TIME);
  if (G.bell >= BELL_TIME) { G.bell = 0; G.bossAt = G.t; G.rung = 1; logged('bell', Math.round(G.t)); }
}
function drawBell(dt) {
  if (!bell) return; const o = bell, on = bellOpen(), u = clamp((G.bell || 0) / BELL_TIME, 0, 1); o.swing = Math.max(on ? u * .5 : 0, o.swing - dt * .25); o.gold.rotation.x = Math.sin(now * 7) * .75 * o.swing;
  o.ring.visible = on; o.fill.visible = on && u > .01; o.fill.scale.setScalar(Math.max(.01, BELL_R * u)); o.root.visible = Math.hypot(o.x - me.x, o.z - me.z) < 170;
}
/* health of the big monsters nearby: a bar with "left / full" in it. Nests have their own bar, the boss has the big one at the top. */
function foeBars(at) {
  const k = vh < 480 ? .8 : 1, near = []; for (const f of G.foes) { if (f.dead || f.d.sc < 1.9 || f.d.core || f.d.boss) continue; const l = Math.hypot(f.x - me.x, f.z - me.z); if (l < 24) near.push([l, f]); }
  near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, 20); fxc.save(); fxc.textBaseline = 'middle'; fxc.font = `700 ${Math.round(11 * k)}px Karla,sans-serif`;
  for (const [l, f] of near.reverse()) { const q = at(f.x, f.y + (f.d.fly || 0) + 1.75 * f.sc * (f.d.elite ? 1.1 : 1), f.z); if (!q) continue; const t = `${short(Math.max(1, Math.ceil(f.hp)))} / ${short(Math.ceil(f.max))}`, H = 14 * k, w = Math.max(44 * k, fxc.measureText(t).width + 10 * k), x = Math.round(q[0] - w / 2), y = Math.round(q[1] - H);
    fxc.globalAlpha = clamp((26 - l) / 6, .35, 1); fxc.fillStyle = '#0b2530'; fxc.fillRect(x - 1.5, y - 1.5, w + 3, H + 3); fxc.fillStyle = '#4a1c22'; fxc.fillRect(x, y, w, H); fxc.fillStyle = f.d.elite ? '#c77a12' : '#d8392f'; fxc.fillRect(x, y, w * clamp(f.hp / f.max, 0, 1), H); fxc.fillStyle = '#fff'; fxc.fillText(t, q[0], y + H / 2 + .5); }
  fxc.restore();
}
/* Money you can see: coins jump out of a beaten monster and fly to the counter, golden acorns fly there from above the hero. Host and guest both go by what this hero has earned, me.earn. */
let nutPic = null; function drawCoins(dt, at) {
  const l = G.fly ||= [], src = G.coinSrc ||= [], more = me.earn - (G.coinSeen ?? me.earn), box = id => $(id).getBoundingClientRect(); G.coinSeen = me.earn;
  if (more > 0) { const o = src.length ? src : [[me.x, me.y + 1.5, me.z]], big = more >= 8; if (big) { const p = o[o.length - 1]; G.nums.push({ x: p[0], y: p[1] + 1.4, z: p[2], t: `+${more} coins`, c: '#ffd24a', l: 1.4 }); snd('coin'); }
    for (let i = 0; i < Math.min(more, 10) && l.length < 30; i++) { const p = at(...o[o.length - 1 - i % o.length]) || [vw / 2, vh * .6]; l.push({ x: clamp(p[0], 0, vw), y: clamp(p[1], 0, vh), a: Math.random() * 6.28, h: 26 + Math.random() * 34, l: -i * .04, d: .75 + Math.random() * .2, v: 0 }); } const g = G.coinGot ||= { v: 0, l: 0 }; if (g.l <= 0) g.v = 0; g.v += more; g.l = 2; src.length = 0; }
  if (!l.length && !(G.coinGot?.l > 0)) return; const A = box('coins'), B = box('nuts'), k = vh < 480 ? .75 : 1; fxc.save();
  for (const c of l) { c.l += dt; if (c.l < 0) continue; const T = c.nut ? B : A, u = Math.min(1, c.l / c.d), sx = c.x + Math.cos(c.a) * c.h * Math.min(1, u * 3), sy = c.y + Math.sin(c.a) * c.h * .5 * Math.min(1, u * 3) - Math.sin(Math.min(1, u * 2) * Math.PI) * 30, w = Math.max(0, (u - .25) / .75) ** 2, x = sx + (T.left + 16 - sx) * w, y = sy + (T.top + T.height / 2 - sy) * w;
    if (c.nut) { nutPic ||= Object.assign(new Image(), { src: /url\("?(.*?)"?\)$/.exec(getComputedStyle($('nuts').querySelector('.nut')).backgroundImage.replace(/\\"/g, '"'))?.[1] || '' }); const z = (46 - 22 * w) * k; if (nutPic.naturalWidth) { fxc.shadowColor = '#ffd24a'; fxc.shadowBlur = 16; fxc.drawImage(nutPic, x - z / 2, y - z / 2, z, z * 1.1); fxc.shadowBlur = 0; } }
    else { const r = 8 * k, q = Math.max(.15, Math.abs(Math.cos(c.l * 11 + c.a))); fxc.fillStyle = '#7a4a08'; fxc.beginPath(); fxc.ellipse(x, y, r * q + 2, r + 2, 0, 0, 6.3); fxc.fill(); fxc.fillStyle = '#ffd24a'; fxc.beginPath(); fxc.ellipse(x, y, r * q, r, 0, 0, 6.3); fxc.fill(); fxc.fillStyle = '#fff3b0'; fxc.beginPath(); fxc.ellipse(x, y, r * q * .5, r * .55, 0, 0, 6.3); fxc.fill(); }
    if (u >= 1) { c.out = true; if (!calm && !(G.coinPulse > now)) { G.coinPulse = now + .16; $(c.nut ? 'nuts' : 'coins').animate?.([{ transform: 'none' }, { transform: `scale(${c.nut ? 1.4 : 1.14})` }, { transform: 'none' }], c.nut ? 420 : 150); } } }
  G.fly = l.filter(c => !c.out); const g = G.coinGot; if (g?.l > 0) { g.l -= dt; fxc.globalAlpha = clamp(g.l * 2, 0, 1); fxc.textAlign = 'left'; fxc.textBaseline = 'middle'; fxc.lineWidth = 4; fxc.strokeStyle = '#0b2530'; fxc.font = `900 ${Math.round(20 * k)}px "Londrina Solid",Impact,sans-serif`; const x = (matchMedia('(max-height:480px)').matches ? Math.max(A.right, B.right) : A.right) + 9, y = A.top + A.height / 2; fxc.strokeText('+' + g.v, x, y); fxc.fillStyle = '#ffd24a'; fxc.fillText('+' + g.v, x, y); }
  fxc.restore();
}
function bellSign(at) {
  if (!bell || !bellOpen() || Math.hypot(bell.x - me.x, bell.z - me.z) > 20) return; const q = at(bell.x, bell.y + 4.5, bell.z); if (!q) return; const c = bellCrew(), n = c.filter(atBell).length, boss = ENEMIES[G.stage % 2 ? GRIM : FIR].name;
  const l = n && n === c.length ? [`${boss} comes in ${Math.ceil(BELL_TIME - (G.bell || 0))} s`, 'Leave the circle to stop'] : n ? ['Everybody must stand here', `${n} of ${c.length}`] : [`Boss bell: ${boss}`, 'Ready early? Stand in the circle'];
  l.forEach((t, i) => { const y = q[1] + i * (vh < 480 ? 16 : 22); fxc.strokeText(t, q[0], y); fxc.fillStyle = i ? '#fff6d8' : '#ffb59c'; fxc.fillText(t, q[0], y); });
}
function buildArrow() {
  const sh = new THREE.Shape(); sh.moveTo(0, .62); sh.lineTo(.5, -.1); sh.lineTo(.2, -.1); sh.lineTo(.2, -.5); sh.lineTo(-.2, -.5); sh.lineTo(-.2, -.1); sh.lineTo(-.5, -.1); geo.arrow = new THREE.ShapeGeometry(sh).rotateX(PI / 2); arrow = mesh('arrow', '#ff6a4a', .95); arrow.visible = false;
}
/* p.act: 'r' while a hero revives the partner. It starts with E and ends when they step away. */
const shrineTeam = o => G.players.filter(p => up(p) && Math.hypot(p.x - o.x, p.z - o.z) < 3.4);
/* the bar that shows how long a shrine must still be held */
let shrineLast = -1;
function shrineBar() {
  const g = map.peaks.find((c, i) => !(G.open & 1 << i) && Math.hypot(c.t.x - me.x, c.t.z - me.z) < 9 && (c.on || c.hold > .05)); $('shr').classList.toggle('gold', !!g); if (g && !G.over) { const b = $('shr'), u = clamp((g.hold || 0) / CHEST_TIME(), 0, 1), solo = G.mode === 'solo', here = plateOf(g, me); b.hidden = false; b.className = 'gold'; b.querySelector('i').style.width = u * 100 + '%'; b.querySelector('span').textContent = solo || g.on > 1 || u > .02 ? Math.floor(u * 100) + '%' : `${g.on} of 2`; b.querySelector('b').textContent = solo || g.on > 1 ? 'The chest is waking up' : here ? 'The other plate needs a partner' : g.on ? 'Step on the other plate' : 'Back onto the plates!'; return; }
  const P = map.places.shrine, i = P.findIndex((o, k) => !(G.shrines & 1 << k) && Math.hypot(o.x - me.x, o.z - me.z) < 26 && (G.charge[k] > .05 || shrineTeam(o).includes(me))), box = $('shr'); box.hidden = i < 0 || G.over; if (i < 0) { shrineLast = -1; return; }
  const t = shrineTeam(P[i]), u = clamp(G.charge[i] / SHRINE_TIME, 0, 1), left = Math.ceil((SHRINE_TIME - G.charge[i]) / Math.max(1, t.length)); box.className = t.length ? '' : 'lost'; box.querySelector('i').style.width = u * 100 + '%';
  box.querySelector('b').textContent = !t.length ? 'Go back into the circle!' : t.includes(me) ? `Hold the shrine: ${left} s` : `${heroOf(t[0].id).name} holds the shrine: ${left} s`; box.querySelector('span').textContent = Math.floor(u * 100) + '%';
  if (t.length && left !== shrineLast) { if (shrineLast > 0) snd('count', null, null, u); shrineLast = left; }
}
/* a large circle line that follows the steps of the ground */
function groundRing(o) { const P = [], I = [], N = 96; for (let i = 0; i <= N; i++) { const a = i / N * 6.2832; for (const r of [MAGNET.reach - .22, MAGNET.reach + .05]) { const x = Math.sin(a) * r, z = Math.cos(a) * r; P.push(x, (map.ground(o.x + x, o.z + z) ?? o.t.y) - o.t.y, z); } if (i < N) { const j = i * 2; I.push(j, j + 1, j + 2, j + 2, j + 1, j + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }
function drawMagnet(o, i, far, dt) {
  const left = G.pulls[i], on = left > 0, used = !!(G.mags & 1 << i); o.m.visible = !far; o.m2.visible = !far && (on || !used); o.ring.visible = o.m2.visible; o.m.rotation.z += ((used && !on ? .07 : 0) - o.m.rotation.z) * .08;
  const u = on ? left / MAGNET.time : 0; o.fill.visible = !far && u > .02; o.fill.scale.setScalar(Math.max(.01, 2.7 * u)); o.col.visible = false; o.m2.scale.set(1, 1, 1);
  /* running: the wheel turns, the bellows pump and the whole machine rattles */
  o.run = (o.run || 0) + ((on ? 1 : used ? 0 : .06) - (o.run || 0)) * Math.min(1, dt * 3); o.wheel.rotation.x += dt * 13 * o.run; o.beat = (o.beat || 0) + dt * 11 * o.run; o.bag.scale.y = used && !on ? .45 : .78 + Math.sin(o.beat) * .24; const rattle = on ? .035 : 0; o.m.position.set(o.x + Math.sin(now * 61) * rattle, o.t.y + Math.abs(Math.sin(now * 47)) * rattle, o.z + Math.sin(now * 53) * rattle); o.m2.position.copy(o.m.position);
  if (!on || far) return; if ((o.puls = (o.puls || 0) - dt) <= 0) { o.puls = .55; ring(o.x, o.z, MAGNET.reach + 1.5, '#c58bff', .5); snd('pull', o.x, o.z); }
  /* air streams in from all around and ends in the horn, steam leaves through the pipe */
  const f = o.m.rotation.y, at = (x, y, z) => [o.x + x * Math.cos(f) + z * Math.sin(f), o.t.y + y, o.z - x * Math.sin(f) + z * Math.cos(f)], [hx, hy, hz] = at(0, 3.2, .52), [px, py, pz] = at(-.3, 2.4, -.5);
  Fx.many(dt * 80, () => { const a = R() * 6.28, l = 3 + R() * 6, x = Math.cos(a) * l, y = R() * 4 - 1.6, z = Math.sin(a) * l; Fx.puff(hx + x, hy + y, hz + z, { v: [-x * 1.9, -y * 1.9, -z * 1.9], s: .3, e: .06, l: .52, c: '#e8dcff', c2: '#b06bff', k: 1, add: 1, a: .75 }); });
  Fx.many(dt * 14, () => Fx.puff(px, py, pz, { v: [Fx.any(.4), 2 + R(), Fx.any(.4)], s: .22, e: .9, l: 1.1, c: '#f2f2f2', a: .55, d: .8 }));
}
function drawPlaces() {
  const dt = Math.min(.1, now - placeT); placeT = now; map.peaks.forEach((p, i) => drawChest(p.box, !!(G.open & 1 << i), Math.hypot(p.t.x - me.x, p.t.z - me.z) > 170, dt, p));
  for (const [k, o, i] of marks) { const far = Math.hypot(o.x - me.x, o.z - me.z) > 170; if (k === 'nest') { const off = !!(G.cleared & 1 << i); o.m.scale.y += ((off ? .35 : 1) - o.m.scale.y) * .1; o.m2.visible = !off && !far; o.m2.scale.setScalar(1 + Math.sin(now * 4 + i) * .05); o.m.visible = !far; } else if (k === 'chest') drawChest(o.box, !!(G.chests & 1 << i), far, dt, o); else if (k === 'shrine') { const done = !!(G.shrines & 1 << i); o.m2.visible = !done && !far; o.ring.visible = !done && !far; o.fill.visible = !done && G.charge[i] > .05; const u = G.charge[i] / SHRINE_TIME, held = !!shrineTeam(o).length, c = held ? '#7dffe0' : '#ff6a5a'; o.fill.scale.setScalar(Math.max(.01, 3.4 * u)); o.col.visible = !done && !far && u > .01; o.col.scale.y = Math.max(.01, u * 4.2); o.col.material = mat(c, .26); o.fill.material = mat(c, .3); o.ring.material = mat(u > .01 ? c : '#7dffe0', .8); o.m.visible = !far; } else if (k === 'magnet') drawMagnet(o, i, far, dt); else o.m.visible = !far; }
  if (lamps.length) { const l = marks.filter(([k, o, i]) => k !== 'chest' && !((k === 'nest' ? G.cleared : k === 'shrine' ? G.shrines : k === 'magnet' && !(G.pulls[i] > 0) ? G.mags : 0) & 1 << i)).map(([k, o]) => [Math.hypot(o.x - me.x, o.z - me.z), k, o]).sort((a, b) => a[0] - b[0]); lamps.forEach((p, i) => { const [d, k, o] = l[i] || [99]; p.intensity = d > 50 ? 0 : { nest: 3.2, shrine: 2.2, shop: 2.4, magnet: 2.2 }[k] * (k === 'shrine' ? 1 : .88 + Math.sin(now * 9 + i) * .07 + Math.sin(now * 23) * .05); if (o) { p.color.set({ nest: NEST_KINDS[o.breed]?.c, shrine: '#4dffe0', shop: '#ffc070', magnet: '#c58bff' }[k]); p.position.set(o.x, o.t.y + 2, o.z); } }); }
  arrow.visible = false; if (G.over || G.boss || me.down || near(me.x, me.z, 10)) return; const n = nextNest(); if (!n) return; const a = Math.atan2(n.x - me.x, n.z - me.z), d = 2.3 + Math.sin(now * 5) * .2; arrow.visible = true; arrow.position.set(me.x + Math.sin(a) * d, me.y + .4, me.z + Math.cos(a) * d); arrow.rotation.y = a; arrow.scale.setScalar(1.2);
}
/* card pictures: photographs of the 3D models, taken once at the start */
const icon = {};
function studio() {
  const N = 256, rt = new THREE.WebGLRenderTarget(N, N, { encoding: THREE.sRGBEncoding }), sc = new THREE.Scene(), cm = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20), buf = new Uint8Array(N * N * 4), key = new THREE.DirectionalLight('#fff2e0', .85); key.position.set(2, 4, 5); sc.add(new THREE.HemisphereLight('#e0f4ff', '#6a5a80', .75), key); cm.position.set(0, 0, 8); const old = new THREE.Color(); ren.getClearColor(old); const oa = ren.getClearAlpha(); ren.setClearColor('#000000', 0);
  const shot = (id, g, m, rx, ry, rz, bust) => { const o = g.isObject3D ? g : new THREE.Mesh(g, m), p = new THREE.Group(); o.rotation.set(rx, ry, rz); p.add(o); sc.add(p); p.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(V(0, 0, 0)), z = b.getSize(V(0, 0, 0)); p.position.set(-c.x, -c.y, -c.z); p.updateMatrixWorld(true); const h = bust ? z.y * .29 : Math.max(z.x, z.y) * .54; if (bust) { p.position.y = h * .96 - b.max.y; p.updateMatrixWorld(true); } cm.left = cm.bottom = -h; cm.right = cm.top = h; cm.updateProjectionMatrix(); ren.setRenderTarget(rt); ren.clear(); ren.render(sc, cm); ren.readRenderTargetPixels(rt, 0, 0, N, N, buf); sc.remove(p);
    const cv = document.createElement('canvas'), x = cv.getContext('2d'), im = x.createImageData(N, N); cv.width = cv.height = N; for (let y = 0; y < N; y++) im.data.set(buf.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); x.putImageData(im, 0, 0); const sm = document.createElement('canvas'); sm.width = sm.height = 128; const q = sm.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(cv, 0, 0, 128, 128); icon[id] = sm.toDataURL(); };
  return { shot, done() { ren.setRenderTarget(null); ren.setClearColor(old, oa); rt.dispose(); } };
}
/* a hero's portrait for the end screen, photographed when first needed */
function portrait(id) { const k = 'hero-' + id; if (!icon[k]) { const h = makeHero(id, 1), st = studio(); for (let i = 0; i < 12; i++) pose(h, 'idle', .1); st.shot(k, h.root, null, 0, .42, 0, true); st.done(); } return icon[k]; }
/* pictures that may come a moment later: one is taken at a time, so that a page with many of them opens at once. Not during a run, it would stutter. */
const NOPIC = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', wantPic = []; let picT = 0, foeMat = null;
function photo(k) { if (!icon[k] && !wantPic.includes(k)) wantPic.push(k); if (wantPic.length && !picT) picT = setTimeout(nextPic, 30); return `<img${icon[k] ? '' : ` data-pic="${k}"`} src="${icon[k] || NOPIC}" alt="">`; }
function nextPic() {
  picT = 0; if (G && !G.over) { picT = setTimeout(nextPic, 1000); return; } const k = wantPic.shift(); if (!k) return;
  if (!icon[k]) { if (k.startsWith('hero-')) portrait(k.slice(5)); else { const m = ENEMIES.find(e => 'foe-' + e.id === k)?.m; if (m) { const g = foeGeo(m), st = studio(); st.shot(k, g, foeMat, .12, .4, 0); st.done(); g.dispose(); } } }
  for (const i of document.querySelectorAll(`img[data-pic="${k}"]`)) { i.src = icon[k] || NOPIC; i.removeAttribute('data-pic'); } if (wantPic.length) picT = setTimeout(nextPic, 20);
}
function takeIcons(fm) {
  foeMat = fm;
  const { shot, done } = studio();
  for (const [id, k, x, y, z] of [['bow', 'arrow', .5, 1.2, .6], ['axe', 'axe', 1.2, 0, 1], ['cannon', 'bomb', .3, .4, -.3], ['bubble', 'harpoon', .5, 1.2, .6], ['rock', 'rock', .4, .5, .2], ['log', 'log', .35, .5, .2], ['bees', 'bee', .45, .8, 0], ['whip', 'whip', .1, .45, -.2], ['hammer', 'hammer', .35, .85, -.6], ['quill', 'quill', .5, 1.2, .6], ['twig', 'twig', 1.15, .2, .5], ['frost', 'frost', .25, .9, .15], ['mine', 'mine', .55, .3, 0]]) { const m = Fx.prop(k); shot(id, m.geometry, m.material, x, y, z); Fx.drop(m); }
  for (const k in ICONS) if (!STATS[k]) shot(k, foeGeo(ICONS[k]), fm, k === 'soup' ? .6 : .15, .35, 0); shot('trader', foeGeo(PLACE_LOOK.shop.slice(16, 24)), fm, .08, .3, 0, true); { const l = upgradeModels(); for (const k in l) { shot(k, l[k], null, .15, k === 'speed' ? -.3 : .35, 0); l[k].traverse(o => { if (o.isMesh && !o.userData.keep) o.geometry.dispose(); }); } } done();
}
const nextNest = () => { let b = null, q = 1e9; map.places.nest.forEach((o, i) => { if (G.cleared & 1 << i) return; const l = Math.hypot(o.x - me.x, o.z - me.z); if (l < q) { q = l; b = o; } }); return b; };
const newSeed = () => Math.floor(R() * 1e9) + 1;
/* grow the map for a seed; the old one is thrown away */
function plant(seed, to = 0) {
  if (to !== look) { setLook(to); world.fog.color.set(SKY.haze); sun.color.set(SKY.sun); world.air.color.set(SKY.air); world.air.groundColor.set(SKY.soil); const d = skyDome(), a = world.sky.material, b = d.material; a.map.dispose(); a.map = b.map; a.needsUpdate = true; d.geometry.dispose(); b.dispose(); }
  if (bell) { world.remove(bell.root); for (const m of [bell.ring, bell.fill]) world.remove(m); bell = null; }
  if (map) { world.remove(map.group); map.dispose(); for (const [, o] of marks) for (const m of [o.m, o.m2, o.ring, o.fill, o.col, o.box?.root, o.box?.rest]) if (m) world.remove(m); for (const o of map.places.magnet) o.ring?.geometry.dispose(); for (const p of map.peaks) world.remove(p.box.root, p.box.rest); marks = []; }
  for (let s = seed, n = 0; !(map = makeMap(380, 24, true, s)); s++) if (++n > 60) throw Error('no map'); mapSeed = seed; fresh = true;
  map.group.traverse(o => { if (o.material?.isMeshBasicMaterial) o.material.toneMapped = false; }); world.add(map.group); mapPic ||= document.createElement('canvas'); mapPic.width = mapPic.height = 1100; map.chart(mapPic); buildPlaces(); buildBell();
}
function build() {
  ren = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.outputEncoding = THREE.sRGBEncoding; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.12; envLight();
  world = new THREE.Scene(); world.fog = new THREE.Fog(SKY.haze, 40, 190); world.sky = skyDome(); world.sky.traverse(o => { if (o.material) o.material.toneMapped = false; }); world.sky.rotation.y = -1.33; /* the painted sun stands where the light comes from */ world.add(world.sky, world.air = new THREE.HemisphereLight('#a9d4ff', '#7a6a72', .62)); sun = new THREE.DirectionalLight('#ffd2a0', 2);
  if (!touch) for (let i = 0; i < 2; i++) { const l = new THREE.PointLight('#ffffff', 0, 15, 2); world.add(l); lamps.push(l); } /* nests, shrines and stalls light their surroundings */
  sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); const s = sun.shadow.camera; s.left = s.bottom = -34; s.right = s.top = 34; s.near = 1; s.far = 220; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; world.add(sun, sun.target);
  const fm = placeMat = new THREE.MeshLambertMaterial({ vertexColors: true }); const foeMat = foeMaterial(); ENEMIES.forEach((e, i) => { const n = e.elite || e.boss || e.core ? 8 : MAXF, g = foeGeo(e.m), m = new THREE.InstancedMesh(g, foeMat, n); g.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); m.castShadow = true; m.frustumCulled = false; m.count = 0; world.add(m); foeMesh[i] = m; if (n < MAXF) return; const h = foeGeo(e.m.filter(p => p[5] * p[6] * p[7] > .0012 && Math.max(p[5], p[6], p[7]) > .1), partFar), w = new THREE.InstancedMesh(h, foeMat, n); h.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); w.castShadow = true; w.frustumCulled = false; w.count = 0; world.add(w); foeFar[i] = w; });
  gemMeshes();
  dropGeos().forEach((g, i) => { dropMesh[i] = new THREE.InstancedMesh(g, fm, 24); dropMesh[i].castShadow = true; glowMesh[i] = new THREE.InstancedMesh(geo.disc, mat(DROPS[i].c, .45), 24); });
  for (const m of [gemMesh, gemEdge, gemGlow, ...dropMesh, ...glowMesh]) { m.frustumCulled = false; m.count = 0; world.add(m); }
  beams = Array.from({ length: 6 }, (_, i) => i % 2 ? mesh('y', '#7dffe0', .4) : mesh('y', '#ffffff', .9)); for (const m of beams) m.visible = false; /* two for each link between heroes */
  buildArrow(); plant(newSeed()); Fx.init(world, touch); takeIcons(fm); geo.wave = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
}
const FX = $('fx'), fxc = FX.getContext('2d'); let vw = 1, vh = 1;
// Graphics: 0 the player's choice is automatic, 1 high … 4 lowest. Automatic goes one level down when two seconds in a row stay below 50 frames.
const LEVELS = [{ ratio: 1.5, shadow: 2048, every: 1, lamps: 1, view: 1, fog: 190, lod: 16 }, { ratio: 1, shadow: 1024, every: 2, lamps: 1, view: .8, fog: 175, lod: 11 }, { ratio: .85, shadow: 1024, every: 2, lamps: 0, view: .62, fog: 140, lod: 7 }, { ratio: .7, shadow: 0, every: 1, lamps: 0, view: .45, fog: 110, lod: 0 }], GFX = ['automatic', 'high', 'medium', 'low', 'lowest'];
let level = 0, shadeN = 0, slowN = 0, calmN = 3;
function setLevel(n) {
  level = clamp(n, 0, 3); if (!ren) return; const q = LEVELS[level], size = touch ? Math.min(1024, q.shadow) : q.shadow; ratio = Math.min(devicePixelRatio || 1, q.ratio); world.fog.far = q.fog; lamps.forEach(l => l.visible = !!q.lamps); slowN = 0; calmN = 2;
  ren.shadowMap.enabled = sun.castShadow = size > 0; if (size && sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; } ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = true; fit();
}
const gfxLevel = () => setLevel(gfx ? gfx - 1 : level);
function pace(f) { if (calmN > 0) { calmN--; return; } if (gfx) return; slowN = f > .0200 ? slowN + 1 : 0; if (slowN < 2) return; if (level < 3) setLevel(level + 1); else if (f > .027 && ratio > .5) { ratio = Math.max(.5, ratio * .85); slowN = 0; fit(); } }
/* how far the display of a match moves from the edge to the center, 0 to 1. It belongs to the screen, so each device keeps its own. The parts always keep the room they need, so a phone can move them less. */
const EDGE_KEY = KEY + '-edge'; let edge = 0; try { edge = clamp(+localStorage.getItem(EDGE_KEY) || 0, 0, 1); } catch (e) {}
function placeHud() {
  const low = vh < 481, W = touch ? low ? 820 : 370 : 980, H = touch ? low ? 340 : 640 : 600, mx = clamp((vw - W) / 2, 0, vw * .32), my = clamp((vh - H) / 2, 0, vh * .22), s = document.documentElement.style;
  s.setProperty('--ix', Math.round(mx * edge) + 'px'); s.setProperty('--iy', Math.round(my * edge) + 'px'); document.body.classList.toggle('inset', edge > 0);
  for (const l of document.querySelectorAll('.edge')) { l.hidden = mx < 16 && my < 16; const i = l.querySelector('input'); if (+i.value !== Math.round(edge * 100)) i.value = Math.round(edge * 100); }
}
function fit() { vw = innerWidth || 1; vh = innerHeight || 1; placeHud(); ren.setPixelRatio(ratio); ren.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix(); { const n = Math.round(clamp(($('mini').clientWidth || 200) * Math.min(devicePixelRatio || 1, 1.5), 140, 340)); if ($('mini').width !== n) $('mini').width = $('mini').height = n; } Fx.size(vh, ratio); FX.width = vw; FX.height = vh; }

/* ---------- players ---------- */
/* XP boosts belong to the team: every crystal gets the boosts of both heroes, whoever collects it. For that, each boost is half as big with two players. */
const half = (k, n) => k === 'xp' && G?.players.length > 1 ? Math.ceil(n / 2) : n, xpBoost = () => .01 * G.players.reduce((n, p) => n + st(p, 'xp'), 0);
const base = (p, k) => half(k, HERO_BASE[p.id]?.[k] || 0), st = (p, k) => (p.s[k] || 0) + base(p, k), lower = (p, v) => Math.round(v * (1 - st(p, 'off') / 100)), maxHp = p => HERO_STATS[p.id].hp + st(p, 'hp'), up = p => p && !p.down;
/* slotsOff: one bit for each bought weapon slot that is switched off. It stays owned, but the game offers no weapon for it. */
const slotOn = i => i < SLOTS || (i < slots && !(slotsOff & 1 << i)), openSlots = () => { let n = 0; for (let i = 0; i < slots; i++) n += slotOn(i); return n; };
function player(id, i, kind, x, z) { const r = makeHero(id, 1), ring = mesh('ring', COL[i]); r.root.scale.setScalar(1.1); world.add(r.root); ring.scale.setScalar(.85); const p = { id, i, kind, r, ring, x, z, y: map.ground(x, z) || 0, dir: 0, vy: 0, air: 0, w: { [HERO_STATS[id].w]: 1 }, s: {}, u: {}, slots: kind === 'net' ? SLOTS : kind === 'bot' ? slots : openSlots(), ban: kind === 'net' || kind === 'bot' ? [] : [...bans], cd: {}, orb: [], cloud: null, inv: 0, down: false, rev: 0, took: [0, 0, 0, 0], picks: 0, look: 0, px: 0, pz: 0, fury: 0, swift: 0, kills: 0, pts: 0, earn: 0, spent: 0, buys: 0, chests: 0, why: [] }; p.hp = maxHp(p); return p; }
function dropPlayer(p) { if (p.red) for (const [m, c] of p.red) m.color.copy(c); if (p.bea) { world.remove(p.bea); for (const m of p.bea.children) m.material.dispose(); p.bea = null; } p.line?.forEach(o => o.l.forEach(free)); p.line = null; world.remove(p.r.root); free(p.ring); p.orb.forEach(free); free(p.cloud); p.orb = []; p.cloud = null; }
const okStep = (p, x, z) => { const g = map.ground(x, z); return g !== null && g - p.y < .95; };
/* Walls too high for a jump: jump at the wall and keep running towards it, and the hero climbs, so nobody is trapped in a ravine. */
const CLIMB = 7, wallAt = (p, dx, dz) => { const l = Math.hypot(dx, dz); if (l < .3) return false; const g = map.ground(p.x + dx / l * .5, p.z + dz / l * .5); return g !== null && g - p.y >= .9; };
function climb(p, dx, dz, dt) {
  if (!((p.climb || (p.air > .12 && p.vy <= 1)) && wallAt(p, dx, dz))) { if (p.climb) { p.climb = 0; p.vy = 3; } return false; }
  p.climb = (p.climb || 0) + dt; p.vy = 0; p.air = .2; p.y += CLIMB * (carries(p) ? CARRY.speed : 1) * dt; p.mv = true; p.stuck = false; turn(p, Math.atan2(dx, dz), dt); p.lx = p.x; p.lz = p.z;
  if ((p.grip = (p.grip || 0) - dt) <= 0) { p.grip = .2; Fx.dust(p.x + dx * .4, p.y, p.z + dz * .4, 1.2, 2, '#c8b8a8', .6); if (p === me) snd('step'); } return true;
}
function walk(p, dx, dz, dt, jump) {
  if (climb(p, dx, dz, dt)) return;
  const hs = HERO_STATS[p.id], g0 = map.ground(p.x, p.z) ?? p.y, wet = map.tileAt(p.x, p.z)?.river && p.y < g0 + .1 && !hs.swims, sp = SPEED * hs.sp * (1 + .01 * st(p, 'speed')) * (wet ? .65 : 1) * (p.mired ? .6 : 1) * (p.swift > 0 ? DROPS[3].sp : 1) * (carries(p) ? CARRY.speed : 1) * dt; p.stuck = false;
  let nx = p.x + dx * sp + p.px * dt, nz = p.z + dz * sp + p.pz * dt; p.px *= 1 - Math.min(1, dt * 5); p.pz *= 1 - Math.min(1, dt * 5);
  if (!okStep(p, nx, nz)) { p.stuck = true; nx = p.x; nz = p.z; for (const t of [.5, -.5, 1, -1, 1.4, -1.4]) { const c = Math.cos(t), s = Math.sin(t), x = p.x + (dx * c - dz * s) * sp * c, z = p.z + (dx * s + dz * c) * sp * c; if (okStep(p, x, z)) { nx = x; nz = z; break; } } }
  const b = map.blocked(nx, nz, .38); if (b) { const l = Math.hypot(nx - b[0], nz - b[1]) || 1, x = b[0] + (nx - b[0]) / l * (b[2] + .39), z = b[1] + (nz - b[1]) / l * (b[2] + .39); if (okStep(p, x, z)) { nx = x; nz = z; } else { nx = p.x; nz = p.z; } }
  p.x = nx; p.z = nz; const g = map.ground(nx, nz) ?? g0; p.vy -= 26 * dt; if (GLIDE[p.id] && p.air > .1) p.vy = Math.max(p.vy, -GLIDE[p.id]); if (p.air < .12 && jump) { p.vy = hs.jump; p.air = 1; if (p === me) snd('jump'); }
  const y = p.y + p.vy * dt; if (y <= g || (p.air < .05 && p.vy <= 0 && p.y - g < .95)) { p.y += (g - p.y) * Math.min(1, dt * 22); if (Math.abs(g - p.y) < .02) p.y = g; p.vy = 0; if (p === me) { if (p.air > .3) snd('land'); p.paces = (p.paces || 0) + Math.hypot(p.x - (p.lx ?? p.x), p.z - (p.lz ?? p.z)); p.lx = p.x; p.lz = p.z; if (p.paces > 2.1) { p.paces = 0; snd(wet ? 'splash' : 'step'); } } p.air = 0; } else { p.y = y; p.air += dt; }
  p.mv = Math.hypot(dx, dz) > .05; if (p.mv) turn(p, Math.atan2(dx, dz), dt);
}
/* auto jump: a terrace ahead that one jump can climb */
const ledge = (p, x, z) => { const top = HERO_STATS[p.id].jump ** 2 / 52 - .15; return Math.hypot(x, z) > .2 && [.45, .8].some(d => { const g = map.ground(p.x + x * d, p.z + z * d); return g !== null && g - p.y > .95 && g - p.y < top; }); };
function turn(p, a, dt) { let d = a - p.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); p.dir += d * Math.min(1, dt * 12); }
/* a hero who is down lies with the whole body on the ground: not over an edge, not into a wall, tilted on a slope. Only the picture turns and moves a little, the place for the rescue stays. */
const BODY = 2.2, FLAT = Array.from({ length: 5 }, (_, i) => [0, .45, -.45].map(s => [i / 4, s])).flat();
function bed(p) {
  const key = [p.x, p.z, p.dir].map(v => Math.round(v * 8)).join(); if (p.bedKey === key) return p.bed; p.bedKey = key; const g0 = map.ground(p.x, p.z) ?? p.y; let best = null;
  for (const [far, n] of [[0, 1], [.6, 8], [1.2, 12], [1.7, 16]]) {
    for (let j = 0; j < n; j++) { const b = j / n * 2 * PI, x = p.x + Math.sin(b) * far, z = p.z + Math.cos(b) * far, y = map.ground(x, z); if (y === null || Math.abs(y - g0) > .8) continue;
      for (let i = 0; i < 16; i++) { const turnBy = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * PI / 8, dir = p.dir + turnBy, s = Math.sin(dir), c = Math.cos(dir), head = map.ground(x - s * BODY, z - c * BODY); if (head === null) continue; let off = 0;
        for (const [t, w] of FLAT) { const h = map.ground(x - s * BODY * t + c * w, z - c * BODY * t - s * w); off = Math.max(off, h === null ? 9 : Math.abs(h - y - (head - y) * t)); }
        const cost = off * 10 + Math.max(0, Math.abs(head - y) - .9) * 10 + (map.blocked(x - s * BODY * .7, z - c * BODY * .7, .4) ? 1.5 : 0) + far * .5 + Math.abs(turnBy) * .12; if (!best || cost < best.cost) best = { x, z, y, dir, off, tilt: Math.atan2(head - y, BODY), cost }; } }
    if (best && best.off < .12) break;
  }
  return p.bed = best || { x: p.x, z: p.z, y: g0, dir: p.dir, off: 0, tilt: 0 };
}
/* whoever goes down in the air falls. The partner's own device does it for them. */
function sink(p, dt) { if (p.kind === 'net') return; const g = map.ground(p.x, p.z) ?? p.y; p.climb = 0; p.vy = Math.min(p.vy, 0) - 26 * dt; p.y = Math.max(g, p.y + p.vy * dt); if (p.y <= g) { p.vy = 0; p.air = 0; } }
/* a column of light over a hero who is down, high enough to be seen from everywhere in the valley */
let beaconGeo, beaconPic; function beacon(p) {
  if (!p.down || G.over) { if (p.bea) p.bea.visible = false; return; }
  if (!p.bea) { if (!beaconGeo) { beaconGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, .5, 0); const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), l = x.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#ffffff00'); l.addColorStop(.5, '#ffffff70'); l.addColorStop(1, '#ffffff'); x.fillStyle = l; x.fillRect(0, 0, 4, 256); beaconPic = new THREE.CanvasTexture(c); } p.bea = new THREE.Group(); for (const [c, r, o] of [['#ff4a5e', 1.25, .5], ['#fff2ee', .42, .85]]) { const m = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ map: beaconPic, color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); m.scale.set(r, 80, r); m.frustumCulled = false; p.bea.add(m); } world.add(p.bea); }
  const u = p.rev / 3; p.bea.visible = true; { const l = bed(p); p.bea.position.set(l.x - Math.sin(l.dir) * .9, p.y - .2, l.z - Math.cos(l.dir) * .9); } const k = 1 + (calm ? 0 : Math.sin(now * 5) * .14); p.bea.scale.set(k, 1, k); p.bea.children[0].material.color.set(u > .02 ? '#5dffd8' : '#ff4a5e'); Fx.many(dt60 * 14, () => { const a = R() * 6.28; Fx.puff(p.bea.position.x + Math.cos(a), p.y + R() * 3, p.bea.position.z + Math.sin(a), { v: [0, 4 + R() * 3, 0], s: .4, e: .1, l: 1, c: u > .02 ? '#8dffe6' : '#ff9aa6', k: 1, add: 1 }); });
}
const dt60 = 1 / 60;
const reviving = p => p.kind === 'bot' || p.act === 'r';
function show(p, dt) { if (p.down) sink(p, dt); beacon(p); if (HERO_BASE[p.id].chill && !p.down) Fx.many(dt * 7, () => { const a = R() * 6.28, l = 1 + R() * (CHILL_RANGE - 2); Fx.puff(p.x + Math.cos(a) * l, p.y + 1.5 + R(), p.z + Math.sin(a) * l, { v: [Fx.any(.6), -.8, Fx.any(.6)], s: .17, e: .12, l: 1.3, c: '#e8fbff', k: 1, add: 1, a: .7 }); });  if (p.down && !p.fell) snd('down'); p.fell = p.down; const pat = G.players.find(q => q !== p && q.down && Math.hypot(p.x - q.x, p.z - q.z) < 2.6), cpr = !!pat && reviving(p) && up(p) && !p.mv && p.air < .1 && !G.over; p.cpr = clamp((p.cpr || 0) + (cpr ? dt * 5 : -dt * 7), 0, 1); const push = Math.max(0, Math.sin(now * 11.5)); p.r.pump = push; p.r.root.position.set(p.x, p.y + (p.down ? .3 : G.won && !calm ? Math.abs(Math.sin(now * 5 + p.i)) * .4 : 0), p.z); p.r.root.rotation.set(0, p.dir, 0, 'YXZ'); if (p.down) { const l = bed(p); p.r.root.position.set(l.x, l.y + Math.max(0, p.y - (map.ground(p.x, p.z) ?? p.y)) + .3, l.z); p.r.root.rotation.set(-PI / 2 + l.tilt, l.dir, 0, 'YXZ'); } p.r.root.visible = !(p.inv > 0 && !p.down && Math.floor(now * 18) % 3 === 0); p.r.calm = calm; p.r.busy = p.down || (!G.won && (!!near(p.x, p.z, 14) || G.over)); /* no games while monsters are close */ if (G.won && !calm && !p.r.move && !p.down) perform(p.r, 'dance'); pose(p.r, p.down ? 'idle' : p.cpr ? 'cpr' : p.climb ? 'climb' : p.air > .1 ? 'jump' : p.mv ? 'run' : 'idle', dt); if (p.r.gust) { p.r.gust = 0; Fx.many(p.id === 'owl' ? 5 : 3, () => Fx.puff(p.x + Fx.any(.7), p.y + .7, p.z + Fx.any(.7), { v: [Fx.any(.8), -2.2 - R(), Fx.any(.8)], s: .2, e: .5, l: .4, c: '#f2fbff', a: .4, d: 2 })); } if (p.r.thump) { p.r.thump = 0; Fx.dust(p.x, p.y, p.z, 2.4, 10, '#c8b8a8', .8); } p.ring.visible = p !== me; p.ring.position.set(p.x, (map.ground(p.x, p.z) ?? p.y) + .07, p.z); if (p.cpr && pat) kneel(p, pat, push); }
/* the helper kneels beside the chest of the partner, who lies on the back */
function kneel(p, q, push) { const l = bed(q), s = Math.sin(l.dir), c = Math.cos(l.dir), cx = l.x - s * 1.0, cz = l.z - c * 1.0, side = (p.x - cx) * c - (p.z - cz) * s < 0 ? -1 : 1, x = cx + c * side * .78, z = cz - s * side * .78, k = p.cpr; p.r.root.position.x += (x - p.x) * k; p.r.root.position.z += (z - p.z) * k; const g = map.ground(x, z); if (g !== null) p.r.root.position.y += (g - p.y) * k; const a = Math.atan2(cx - x, cz - z); p.r.root.rotation.y = p.dir + Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir)) * k; if (k === 1) { q.r.root.position.y -= push * .07; if (push > .97 && !(now - (p.pumpT || 0) < .3)) { p.pumpT = now; snd('pump', cx, cz); Fx.many(5, () => Fx.puff(cx, q.y + .7, cz, { v: [Fx.any(1.2), 1.6 + R(), Fx.any(1.2)], s: .3, e: .06, l: .6, c: '#ff9ab0', k: 1, add: 1 })); } } }

/* ---------- foes ---------- */
let fid = 0; const near = (x, z, r, skip) => { let b = null, q = r; for (const f of G.foes) { if (f.dead || skip?.includes(f)) continue; const d = Math.hypot(f.x - x, f.z - z) - f.d.r; if (d < q) { q = d; b = f; } } return b; };
/* no monster appears next to a hero: a spot that is too near moves away from everybody. Only the two halves of a split monster stay where it died. */
const AWAY = 12, CALM = .8, awayBy = (x, z) => Math.min(99, ...G.players.filter(up).map(p => Math.hypot(p.x - x, p.z - z)));
function clearSpot(x, z) {
  if (awayBy(x, z) >= AWAY) return [x, z]; const p = G.players.filter(up).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0], a = Math.atan2(x - p.x, z - p.z); let best = [x, z], far = awayBy(x, z);
  for (let i = 0; i < 24; i++) { const t = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .27, d = AWAY + .5 + R() * 3, u = p.x + Math.sin(t) * d, v = p.z + Math.cos(t) * d, e = map.ground(u, v) === null ? -1 : awayBy(u, v); if (e >= AWAY) return [u, v]; if (e > far) { far = e; best = [u, v]; } }
  return best;
}
/* what a second hero multiplies by k, every further one raises by the same step again */
const foeHealth = n => n < 2 ? 1 : GROW.two + GROW.more * (n - 2), perHero = k => 1 + (k - 1) * (G.players.length - 1);
function addFoe(k, x, z, o = {}) { if (G.foes.length >= MAXF) return null; if (!o.k && !ENEMIES[k].core) [x, z] = clearSpot(x, z); const g = map.ground(x, z); if (g === null) return null; const d = ENEMIES[k], min = G.t / 60, h = d.boss ? bossHp(G.stage, G.hard, G.players.length) : d.hp * (G.hard ? HARD.hp : 1) * (Math.max(d.core ? 1 + min * (G.players.length > 1 ? NEST.coGrow : NEST.grow) : 0, grown(min, GROW.hp, GROW.hp2, G.hard)) + (G.players.length > 1 ? min * GROW.coHp * (1 + min * .12) : 0)) * (d.core ? perHero(NEST.two) : foeHealth(G.players.length)) * (o.k || 1), f = { id: fid = (fid + 1) % 8000, k, d, x, z, y: g - 1, hp: h, max: h, sc: d.sc * (o.k || 1), kid: !!o.k, nest: o.nest, poor: !!o.poor, mad: 0, t: R() * 6, hit: 0, slow: 0, dash: 2 + R() * 2, born: 0, wait: CALM, dir: 0 }; G.foes.push(f); return f; }
function ringSpot(a = 24, b = 36) { const l = G.players.filter(up), p = l[Math.floor(R() * l.length)] || G.players[0]; for (let i = 0; i < 12; i++) { const t = R() * 6.28, d = a + R() * (b - a), x = p.x + Math.cos(t) * d, z = p.z + Math.sin(t) * d; if (map.ground(x, z) !== null && awayBy(x, z) >= AWAY) return [x, z]; } return null; }
function pickFoe(min) { const open = ENEMIES.map((d, k) => [d, k]).filter(([d]) => d.n && isNew(d) <= G.stage && (isNew(d) ? G.t - G.stageAt > d.from * 60 || isNew(d) < G.stage : min >= d.from)), tot = open.reduce((s, [d]) => s + d.n, 0); let r = R() * tot; return (open.find(([d]) => (r -= d.n) < 0) || open[0])[1]; }
const pickNew = () => { const l = ENEMIES.flatMap((d, k) => d.stage && d.stage <= G.stage ? Array(d.n * (d.stage === G.stage ? 2 : 1)).fill(k) : []); return l.length ? l[Math.floor(R() * l.length)] : 0; };
let huntSeen = 0; function huntCall() { if ((G.hunts || 0) === huntSeen) return; const more = G.hunts > huntSeen; huntSeen = G.hunts || 0; if (more) { say('A pack is hunting you!'); snd('horn'); } }
/* small packs between the nests. They need the hero to run, so standing still never pays, except against the boss */
const few = n => G.easy ? Math.max(1, Math.round(n * EASY.count)) : n, gain = v => G.easy ? v * EASY.gain : v;
function roam(dt, min) {
  for (const p of G.players) {
    const crowd = Math.max(Math.min(1, G.players.length - 1), G.players.filter(q => q !== p && up(q) && Math.hypot(q.x - p.x, q.z - p.z) < 30).length); /* heroes who run together meet larger packs */
    const mx = p.x - (p.ox ?? p.x), mz = p.z - (p.oz ?? p.z), k = Math.min(1, dt * 5), l = Math.hypot(mx, mz); p.ox = p.x; p.oz = p.z; if (l > 4) continue; p.gx = (p.gx || 0) + (mx / dt - (p.gx || 0)) * k; p.gz = (p.gz || 0) + (mz / dt - (p.gz || 0)) * k; p.ran = (p.ran || 0) + l; p.rest = (p.rest || 0) - dt;
    if (!up(p) || G.t < ROAM.from || p.rest > 0 || (p.ran < ROAM.run && !G.boss) || G.foes.length > MAXF - 24) continue;
    const near = G.foes.filter(f => !f.d.core && !f.dead && Math.hypot(f.x - p.x, f.z - p.z) < ROAM.near).length; if (near >= (ROAM.want + min * ROAM.wantMin) * (1 + (ROAM.two - 1) * crowd) * (G.hard ? ROAM.hard : G.easy ? EASY.count : 1) * (G.boss ? ROAM.boss : 1)) continue;
    const a = (Math.hypot(p.gx, p.gz) > 2 ? Math.atan2(p.gx, p.gz) + R() * 1.8 - .9 : R() * 6.28), r = 23 + R() * 8, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (map.ground(x, z) === null) continue;
    p.ran = 0; p.rest = ROAM.pause; const n = few(Math.round((ROAM.size + min * ROAM.sizeMin) * (1 + .2 * crowd))), kind = pickFoe(min); for (let i = 0; i < n; i++) { const f = addFoe(R() < .7 ? kind : pickFoe(min), x + R() * 6 - 3, z + R() * 6 - 3, { poor: i % 2 === 1 }); if (f) f.roam = 1; }
  }
}
function director(dt) {
  const min = G.t / 60, two = G.players.length > 1; G.spawn -= dt; roam(dt, min);
  /* a nest sends out its pack when a hero comes near, then breeds more until its heart is destroyed. The later ones carry nothing, so waiting there does not pay. */
  if (!G.boss) map.places.nest.forEach((o, i) => {
    if (G.cleared & 1 << i) return; const kind = NEST_KINDS[o.breed], n = G.nests[i] ||= { q: 0, on: 0, left: 0, hp: 1, next: 0 }, l = Math.min(...G.players.filter(up).map(p => Math.hypot(p.x - o.x, p.z - o.z)));
    if (!n.on) {
      if (l > NEST.wake) return; const f = addFoe(CORE + o.breed, o.x, o.z, { nest: i }); if (!f) return; f.hp *= n.hp; n.core = f; n.on = 1; const first = !n.size;
      n.size = Math.round(Math.min(NEST.max, NEST.size + min * NEST.perMin) * (two ? perHero(1.15) : GROW.soloPack) * (G.hard ? HARD.nest : G.easy ? EASY.count : 1) * kind.size); n.q = first ? n.size : n.left; n.next = 4;
      if (first && min > (G.hard ? HARD.guardFrom : 2) && R() < (G.hard ? HARD.guard : G.easy ? .45 * EASY.count : .45)) { const e = ENEMIES.map((d, k) => [d, k]).filter(([d]) => d.elite && min >= d.from - .4).sort(([a], [b]) => (b.id === kind.guard) - (a.id === kind.guard)); if (e.length) { const f = addFoe(e[0][1], o.x, o.z, { nest: i }); if (f) say(`${f.d.name} guards this nest`); } }
    }
    if (!n.hit && n.core.hp < n.core.max) n.hit = G.t; if (n.core.dead) { logged('nest', i, ENEMIES[CORE + o.breed].name, Math.round(G.t - (n.hit ?? G.t)), Math.round(n.core.max)); n.on = 0; G.cleared |= 1 << i; payOut(o.x, o.z, Math.round(NEST.coins + min * 1.5)); for (const p of G.players) p.pts += 50; return; }
    const born = poor => { const a = R() * 6.28, d = 2 + R() * 8; /* in later valleys the nests also breed the new kinds */ const k = G.stage && R() < .45 ? pickNew() : kind.foe; return addFoe(k, o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, { nest: i, poor }); };
    if (n.q > 0) { if (G.spawn <= 0 && G.foes.length < MAXF - 20) { G.spawn = .05; if (born(false)) n.q--; } return; }
    const pack = G.foes.filter(f => f.nest === i && !f.dead && !f.d.core); n.next -= dt;
    if (n.next <= 0 && l < NEST.wake && pack.length < n.size * .5 && G.foes.length < MAXF - 20) { n.next = Math.max(.8, NEST.breed - min * .12) * (G.hard ? .75 : G.easy ? 1 / EASY.count : 1); born(true); }
    if (l > 95 && pack.every(f => G.players.every(p => Math.hypot(p.x - f.x, p.z - f.z) > 50))) { n.left = pack.filter(f => !f.poor).length; n.hp = n.core.hp / n.core.max; n.core.dead = 1; n.on = 0; for (const f of pack) f.dead = 1; }
  });
  if (!G.boss && G.t > (G.hunt ||= G.hard ? HARD.hunt : 150)) { const all = bits(G.cleared) === map.places.nest.length; G.hunt = G.t + Math.max(HARD.huntMin, HARD.hunt - min * 3) * (G.hard || all ? 1 : 1.5); G.hunts = (G.hunts || 0) + 1; const s = ringSpot(26, 32), n = few(Math.round((HARD.pack + min * HARD.packGrow) * (two ? perHero(1.3) : GROW.soloPack) * (G.hard || all ? 1 : .6))); if (s) for (let i = 0; i < n; i++) addFoe(pickFoe(min + .7), s[0] + R() * 7 - 3.5, s[1] + R() * 7 - 3.5); }
  if (!G.boss && G.t >= G.bossAt) { const s = ringSpot(16, 22); if (s) { G.boss = addFoe(G.stage % 2 ? GRIM : FIR, ...s); if (!G.boss) { G.foes.find(f => !f.d.core).dead = 1; } else { for (const f of G.foes) if (f.d.core) f.dead = 1; /* the nests fall silent */ G.slam = 5; say(`${G.boss.d.name} is here. Jump over the shock rings and leave the red circles.`); } } }
}
const CORE = ENEMIES.findIndex(d => d.core);
/* coins for all heroes close to this spot */
const coinNear = (p, x, z) => Math.hypot(p.x - x, p.z - z) <= COIN_NEAR, payOut = (x, z, n) => { for (const p of G.players) if (coinNear(p, x, z)) p.earn += n; };
function kill(f, by) { if (f.dead) return; f.dead = 1; if (f.d.core) { if (G.mode === 'guest') return; blowNest(f); for (let i = 0; i < 4; i++) drop(f.x + R() * 3 - 1.5, f.z + R() * 3 - 1.5, 3); return; } G.kills++; if (G.mode !== 'guest' && !f.kid && !f.poor) { payOut(f.x, f.z, gain(coinsFor(f.d))); if (by) by.pts += points(f.d); } if (by) { by.kills++; tally(by, f.last || 'other', 1, 0); const s = by.slain ||= {}; s[f.d.id] = (s[f.d.id] || 0) + 1; } pop(f); if (G.mode === 'guest') return; charge(f); if (f.d.split && !f.kid) for (const o of [-.6, .6]) addFoe(f.k, f.x + o, f.z, { k: .6, nest: f.nest }); if (f.d.boom) blow(f); const n = f.d.xp; if (n && !f.kid && !f.poor) { let v = WORTH[n] || n; if (n === 1) { let q = R(); for (const [c, w] of LUCKY) { if (q < c) { v = w; break; } q -= c; } } drop(f.x, f.z, gain(v)); } if (!f.d.boss && !f.kid && !f.poor) loot(f); if (f.d.boss) bossDown(); }
function blowNest(f) { Fx.explode(f.x, f.y + .6, f.z, 3.4); ring(f.x, f.z, 6, '#ff6a3c', .6); G.shake = .25; snd('fall', f.x, f.z); }
function loot(f) {
  const put = k => { if (G.gems.filter(g => g.k).length < 20) { const a = R() * 6.28, x = f.x + Math.cos(a), z = f.z + Math.sin(a), ok = map.ground(x, z) !== null; G.gems.push({ x: ok ? x : f.x, z: ok ? z : f.z, v: 0, k }); } };
  if (f.d.elite) { put(1); put(2 + Math.floor(R() * 3)); return; }
  const hurtTeam = G.players.some(p => p.hp < maxHp(p) * .35); let q = R(); for (let i = 0; i < DROPS.length; i++) { const c = DROPS[i].p * (i === 0 ? (hurtTeam ? 2 : 1) * (G.hard ? HARD.hearts : 1) : 1); if (q < c) { put(i + 1); return; } q -= c; }
}
function useDrop(p, k) {
  const d = DROPS[k - 1]; p.drops = (p.drops || 0) + 1; if (d.heal) heal(p, maxHp(p) * d.heal, 'heart'); if (d.time) p[d.id] = d.time;
  if (d.r) { G.booms.push([p.x, p.z]); G.boomN++; area(p.x, p.z, d.r, d.d * (1 + G.t / 60 * .3), null, p); }
  if (p === me) gotDrop(k); else if (p.kind === 'net') { p.got2 = (p.got2 || 0) + 1; p.last2 = k; }
}
function gotDrop(k) { say(DROP_TEXT[DROPS[k - 1].id]); snd('drop'); }
function drop(x, z, v) { if (G.gems.length >= 120) { /* ground is full: the crystal farthest from everybody moves here and adds its value, so no XP is ever left behind out of reach */
  let g = null, b = 20; for (const q of G.gems) if (q.v && !q.on) { const l = Math.min(...G.players.map(p => Math.hypot(p.x - q.x, p.z - q.z))); if (l > b) { b = l; g = q; } } if (g) { G.gems.splice(G.gems.indexOf(g), 1); v += g.v; }
  else { b = 1e9; for (const q of G.gems) if (q.v) { const l = Math.hypot(q.x - x, q.z - z) + q.v * 3; if (l < b) { b = l; g = q; } } if (g) { g.v += v; return; } } } G.gems.push({ x, z, v }); }
function pop(f) { if (!f.kid && coinNear(me, f.x, f.z)) { (G.coinSrc ||= []).push([f.x, f.y + .8 * f.sc, f.z]); if (G.coinSrc.length > 8) G.coinSrc.shift(); } const c = f.d.c; for (let i = 0; i < (f.d.elite || f.d.boss ? 16 : 5) && G.bits.length < 110; i++) { const m = mesh('b', c, 1, 1); m.castShadow = false; m.position.set(f.x, f.y + .6 * f.sc, f.z); m.scale.setScalar(.12 + R() * .14); G.bits.push({ m, v: V((R() - .5) * 8, 3 + R() * 5, (R() - .5) * 8), l: .6 }); } snd('pop', f.x, f.z); }
function ring(x, z, r, c, l = .45, y) { const m = mesh('wave', c); m.position.set(x, (y ?? map.ground(x, z) ?? 0) + .15, z); G.fx.push({ m, r, l, L: l }); }
function blow(f) { ring(f.x, f.z, 2.8, '#ff8a3c'); Fx.explode(f.x, f.y, f.z, 2.4); area(f.x, f.z, 2.8, 30, null); for (const p of G.players) if (up(p) && Math.hypot(p.x - f.x, p.z - f.z) < 2.8 && Math.abs(p.y - f.y) < 2.5) harm(p, f.d.a, 0, f.d.id); }
/* health for a hero. why: what it came from, for the game log. Counts only what was really missing. */
function heal(p, n, why) { const d = Math.min(n, maxHp(p) - p.hp); if (d <= 0) return; p.hp += d; (p.healBy ||= {})[why] = (p.healBy[why] || 0) + d; }
function harm(p, a, boss, by = 'other') { if (G.mode === 'guest' || p.inv > 0 || p.down || p.safe) return; const cut = Math.max(1, a * (G.players.length > 1 ? 1 : GROW.soloDmg) * (G.hard ? HARD.dmg : G.easy ? EASY.dmg : 1) * (boss ? bossHit(G.stage) : grown(G.t / 60, GROW.dmg, GROW.dmg2, G.hard) + (G.players.length > 1 ? G.t / 60 * GROW.coDmg : 0)) * (1 - st(p, 'armor') / 100) * (p.kind === 'bot' ? .55 : 1)); p.hp -= cut; p.taken = (p.taken || 0) + cut; { const h = (p.hurtBy ||= {})[by] ||= [0, 0]; h[0]++; h[1] += cut; (p.hits ||= []).push([G.t, by, cut]); if (p.hits.length > 5) p.hits.shift(); } /* the computer dodges badly, so it takes less */ p.inv = .7; if (p === me) { snd('ouch'); G.shake = .3; } if (p.hp <= 0) { p.hp = 0; p.down = true; p.rev = 0; logDown(p); ring(p.x, p.z, 4, '#ff5a7a', .8); if (G.players.every(q => q.down)) finish(false); else say(p === me ? 'You are down. A partner has to reach you.' : `${heroOf(p.id).name} is down! ` + (touch ? 'Tap the button' : 'Press E') + ' next to them to revive them.'); } }
/* ---------- statistics ---------- */
/* p.by: what each weapon of a hero did [kills, damage]; p.slain: how many of each monster. The host counts and sends it once with the end of the run. tot: all runs of this player so far. */
let src = ''; const TALLY = { duo: ['Duo weapons', '#ffb050'], beam: ['Light beam', '#7dffe0'], team: ['Team attack', '#ffd24a'], other: ['Explosions', '#ff8a5a'] };
const tally = (p, id, k, d) => { const q = (p.by ||= {})[id] ||= [0, 0]; q[0] += k; q[1] += d; };
const cleanCount = (o, ok, max = 1e9) => { const l = {}; if (o && typeof o === 'object') for (const k in o) if (ok(k) && Object.keys(l).length < 60) { const v = Math.round(num(o[k], 0, max)); if (v) l[k] = v; } return l; }, isFoe = k => ENEMIES.some(e => e.id === k), isArm = k => Object.hasOwn(WEAPONS, k) || Object.hasOwn(TALLY, k);
function cleanTot(o) { const n = k => Math.round(num(o?.[k], 0, 1e12)); return { n: n('n'), won: n('won'), t: n('t'), k: n('k'), d: n('d'), h: cleanCount(o?.h, k => Object.hasOwn(HERO_STATS, k)), w: cleanCount(o?.w, isArm), f: cleanCount(o?.f, isFoe) }; }
function readTally(l) { if (Array.isArray(l)) G.players.forEach((p, i) => { const q = l[i]; if (!Array.isArray(q)) return; p.by = {}; for (const k in q[0]) if (isArm(k) && Array.isArray(q[0][k])) p.by[k] = [num(q[0][k][0], 0, 1e7), num(q[0][k][1], 0, 1e12)]; p.slain = cleanCount(q[1], isFoe); p.dealt = num(q[2], 0, 1e12); p.taken = num(q[3], 0, 1e12); }); }
function addTotals(won) { if (G.t < 15) return; const up1 = (o, k, v) => { o[k] = Math.round((o[k] || 0) + v); }; tot = cleanTot(tot); tot.n++; if (won) tot.won++; tot.t += Math.round(G.t); tot.k += me.kills; tot.d += Math.round(me.dealt || 0); up1(tot.h, me.id, 1); for (const k in me.by) if (me.by[k][0]) up1(tot.w, k, me.by[k][0]); for (const k in me.slain) up1(tot.f, k, me.slain[k]); }
const short = v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? Math.round(v / 1e3) + 'k' : Math.round(v).toLocaleString('en');
function battle(p) {
  const l = Object.entries(p.by || {}).sort((a, b) => b[1][1] - a[1][1]).slice(0, 5), top = l[0]?.[1][1] || 1, f = Object.entries(p.slain || {}).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return `<div class="btl"><div class="bh"><b>Weapon</b><span>Kills</span><span>Damage</span></div>${l.map(([k, [n, v]]) => `<div class="bw"><i style="width:${v / top * 100}%"></i>${icon[k] ? `<img src="${icon[k]}" alt="">` : `<em style="background:${TALLY[k]?.[1] || '#fff'}"></em>`}<b>${WEAPONS[k]?.name || TALLY[k]?.[0]}</b><span>${n}</span><span>${short(v)}</span></div>`).join('') || '<p>No damage done.</p>'}<p class="sl">${f.map(([k, n]) => `<span><b>${n}</b> ${ENEMIES.find(e => e.id === k)?.name}</span>`).join('')}</p><p class="tk">Damage taken: <b>${short(p.taken || 0)}</b></p></div>`;
}
function totText() { const best = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0], h = best(tot.h), w = best(tot.w); return tot.n ? `All your games: ${tot.n} played, ${tot.won} won, ${short(tot.k)} kills${h ? `, most played ${heroOf(h[0]).name} (${h[1]})` : ''}${w ? `, deadliest weapon ${WEAPONS[w[0]]?.name || TALLY[w[0]][0]}` : ''}` : ''; }
/* the same totals as small tiles with pictures, below the logo */
function totTiles() {
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0], h = top(tot.h), w = top(tot.w), won = Math.round(tot.won / tot.n * 100), tile = (c, pic, v, k, more = '') => `<span class="mt" style="--c:${c}">${pic}<span><b>${v}</b><small>${k}</small></span>${more}</span>`, pic = k => `<img src="${icon[k]}" alt="">`;
  return tile('#7dffe0', pic('xp'), short(tot.n), tot.n === 1 ? 'game' : 'games') + tile('#ffd24a', photo('foe-fir'), short(tot.won), `won, ${won}%`, `<i class="mw"><u style="width:${won}%"></u></i>`) + tile('#ff7a6a', pic('dmg'), short(tot.k), 'kills') + (h ? tile('#ffb79c', photo('hero-' + h), heroOf(h).name, 'most played') : '') + (w ? tile('#c27bff', icon[w] ? pic(w) : `<em style="background:${TALLY[w]?.[1] || '#fff'}"></em>`, WEAPONS[w]?.name || TALLY[w][0], 'deadliest weapon') : '');
}
/* the same totals as a page of their own, from the main menu */
function drawMine() {
  const q = tot = cleanTot(tot), foe = k => ENEMIES.find(e => e.id === k), dot = c => `<em style="background:${c}"></em>`, num = v => v.toLocaleString('en');
  const list = (t, c, o, name, pic) => { const l = Object.entries(o).sort((a, b) => b[1] - a[1]), top = l[0]?.[1] || 1; return `<section style="--c:${c}"><h3>${t}</h3>${l.map(([k, v], i) => `<div class="bw${i ? '' : ' top'}"><i style="width:${v / top * 100}%"></i><span class="pi">${pic(k)}</span><b>${name(k)}</b><span>${num(v)}</span></div>`).join('')}</section>`; };
  if (!q.n) { $('myl').innerHTML = '<p>No games counted yet. Finish one and it shows up here.</p>'; return; }
  const fav = Object.entries(q.h).sort((a, b) => b[1] - a[1])[0]?.[0] || hero, h = heroOf(fav), tile = (k, v, s, p) => `<div>${p}<p><b>${v}</b><small>${k}</small>${s ? `<em>${s}</em>` : ''}</p></div>`, pic = k => `<img src="${icon[k]}" alt="">`;
  $('myl').innerHTML = `<div class="myh" style="--h:${h.shirt};--hd:${h.shirt2}"><span class="bigf">${photo('hero-' + fav)}</span><p><small>${nick ? Board.esc(nick) + ', your' : 'Your'} favourite hero</small><b>${h.name}</b><span>${h.role}, played ${q.h[fav] || 0} times</span></p></div><div class="mys">${tile('Games', num(q.n), '', pic('xp'))}${tile('Wins', num(q.won), `${Math.round(q.won / q.n * 100)}% of all games`, photo('foe-fir'))}${tile('Time played', q.t >= 3600 ? `${(q.t / 3600).toFixed(1)} h` : `${Math.round(q.t / 60)} min`, '', pic('speed'))}${tile('Kills', short(q.k), `${num(Math.round(q.k / q.n))} in each game`, pic('dmg'))}${tile('Damage', short(q.d), `${short(q.d / q.n)} in each game`, pic('crit'))}</div><div class="myc">${list('Games per hero', '#ffb79c', q.h, k => heroOf(k).name, k => photo('hero-' + k))}${list('Kills per weapon', '#ff9d73', q.w, k => WEAPONS[k]?.name || TALLY[k][0], k => icon[k] ? pic(k) : dot(TALLY[k]?.[1] || '#fff'))}${list('Kills per monster', '#c27bff', q.f, k => foe(k).name, k => foe(k).m ? photo('foe-' + k) : dot(foe(k).c || '#c98'))}</div>`;
}
$('myb').onclick = () => { drawMine(); $('myst').hidden = false; $('myx').focus(); }; $('myx').onclick = () => { $('myst').hidden = true; $('myb').focus(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('myst').hidden) $('myx').onclick(); });
$('eswap').onclick = () => { const on = $('end').classList.toggle('stats'); $('eswap').textContent = on ? 'Show the battle' : 'Show the stats'; };
/* ---------- the next valley ---------- */
/* After every boss everybody is asked. All say yes: a new map, with everything the heroes have. The clock runs on, so the monsters start as strong as they were at the end and keep growing. */
function bossDown() { const fell = G.boss?.d.name || ''; G.boss = null; for (const q of G.foes) q.dead = 1; G.strikes = []; G.nut = null; G.vote = 0; G.ask = { v: G.players.map(() => 0), l: 1 }; snd('win'); logged('boss fell', fell); }
const ASK_TIME = 60000; let askKey = '';
function vote(v) { if (!G?.ask) return; G.vote = v; if (G.mode !== 'guest') G.ask.v[0] = v; snd('tick'); }
$('nyes').onclick = () => vote(1); $('nno').onclick = () => vote(2);
function askStep() {
  const q = G.ask, show = !!q && !G.team && !G.queue.length; $('next').hidden = !show; if (!show) { askKey = ''; return; } if (document.pointerLockElement) document.exitPointerLock?.();
  if (G.mode !== 'guest') { for (const p of G.players) if (p.kind === 'bot') q.v[p.i] = 1; if (online() && !paused2()) q.l -= frameMs / ASK_TIME; if (q.v.includes(2) || q.l <= 0) { G.ask = null; $('next').hidden = true; finish(true); return; } if (q.v.every(v => v === 1)) { G.ask = null; $('next').hidden = true; moveOn(G.stage + 1, G.t + RUN_TIME); return; } }
  const key = [G.vote, q.v, G.stage].join(); if (key !== askKey) { askKey = key; const L = mates().filter(p => p.kind === 'net' && !p.ai), yes = L.filter(p => q.v[p.i] === 1), wait = L.filter(p => q.v[p.i] !== 1); $('nh').textContent = `${ENEMIES[G.stage % 2 ? GRIM : FIR].name} has fallen`; $('nb').textContent = `${ENEMIES[G.stage % 2 ? FIR : GRIM].name}${G.stage ? '' : ', a giant bear,'}`; $('nyes').className = 'go' + (G.vote === 1 ? ' set' : ''); $('nst').textContent = G.vote === 1 && wait.length ? `Waiting for ${namesOf(wait)}.` : yes.length ? `${namesOf(yes)} ${yes.length > 1 ? 'want' : 'wants'} to go on!` : L.length ? `You go on only if ${L.length > 1 ? 'everybody wants' : 'both of you want'} to.` : ''; } $('nl').hidden = !online(); $('nl').firstChild.style.width = clamp(q.l, 0, 1) * 100 + '%';
}
/* where hero i stands at the start */
const spotOf = i => [i % 2 ? 2.2 : -1.2, i > 1 ? 5.4 : 3];
function moveOn(stage, bossAt) {
  if (G.moving) return; const H = G; G.moving = 1; G.ask = null; $('next').hidden = true; $('load').textContent = 'On the way to the next valley…'; $('load').hidden = false;
  setTimeout(() => {
    $('load').hidden = true; if (G !== H) return; for (const l of [G.shots, G.bits, G.fx]) { l.forEach(e => free(e.m)); l.length = 0; } Fx.clear(); plant(G.run % 1e9 + 7919 * stage, stage % LOOKS.length); fresh = false;
    Object.assign(G, { stage, bossAt, stageAt: G.t, vote: 0, foes: [], gems: [], strikes: [], nests: [], cleared: 0, clearSeen: 0, chests: 0, shrines: 0, shrineSeen: 0, charge: [0, 0, 0, 0, 0, 0], mags: 0, magSeen: 0, askMags: 0, pulls: [0, 0, 0, 0, 0], woken: [], open: 0, boss: null, rage: 0, slam: 5, nut: null, nutNext: G.t + CARRY.first, hunt: G.t + 60, spawn: 1, nestHp: [], lastF: '', moving: 0 }); openSeen = 0; shopNear = useAt = shop = null;
    G.players.forEach((p, i) => { [p.x, p.z] = spotOf(i); p.ox = p.x; p.oz = p.z; p.y = map.ground(p.x, p.z) || 0; p.vy = p.px = p.pz = p.gx = p.gz = 0; p.lx = p.cy = p.cd2 = p.ga = undefined; p.down = p.wasDown = p.fell = false; p.rev = 0; p.hp = maxHp(p); p.inv = 3; p.chests = Math.min(p.chests, 3); });
    wideMap(false); $('boss').hidden = true; G.heard = now; drawBars(true); logged('valley', stage + 1); { const l = ENEMIES.filter(e => e.stage === stage).map(e => e.name); say(`Valley ${stage + 1}. ${l.length ? 'New here: ' + l.join(', ') + '.' : 'The monsters keep growing.'}`); msgT = 6; }; snd('horn'); grab();
  }, 80);
}
/* ---------- duo weapons, team attack, giant acorn ---------- */
let arm = null; /* the weapon that is hitting right now */
/* the other heroes; is another one near this hero, near me, or are any two near each other? */
const mates = () => G.players.filter(p => p !== me), nearTo = (p, r) => G.players.filter(q => q !== p && up(p) && up(q) && Math.hypot(p.x - q.x, p.z - q.z) < r), together = r => nearTo(me, r).length > 0, anyPair = r => G.players.some(p => nearTo(p, r).length);
const namesOf = l => l.map(p => heroOf(p.id).name).join(', ').replace(/, ([^,]*)$/, ' and $1');
/* the duo weapons that I have with somebody. on: one of these partners is close enough */
const duoList = () => DUOS.map(D => { const l = mates().filter(q => (me.w[D.a] && q.w[D.b]) || (q.w[D.a] && me.w[D.b])); return l.length && { D, on: nearTo(me, DUO_RANGE).some(q => l.includes(q)) }; }).filter(Boolean);
function duoHit(f, d, p, id) {
  if ((p.duoT || 0) > now) return; const Q = nearTo(p, DUO_RANGE); if (!Q.length) return; const l = DUOS.filter(D => D.a === id && Q.some(q => q.w[D.b])); if (!l.length) return; const D = l[Math.floor(R() * l.length)]; p.duoT = now + .25; arm = null; const y = f.y + .6 * f.sc;
  if (D.do === 'chain') { const pts = [V(f.x, y, f.z)], done = [f]; let e = f; for (let i = 0; i < 3; i++) { e = near(e.x, e.z, 7, done); if (!e) break; done.push(e); pts.push(V(e.x, e.y + .6 * e.sc, e.z)); } if (pts.length > 1) Fx.lightning(pts); for (const e of done.slice(1)) hurt(e, d * .8, p); }
  else if (D.do === 'blast') { ring(f.x, f.z, 2.6, D.c, .3); Fx.explode(f.x, y - .4, f.z, 1.8); area(f.x, f.z, 2.6, d * .75, p); }
  else if (D.do === 'chill') { f.slow = 2.5; Fx.many(7, () => Fx.puff(f.x, y, f.z, { v: [Fx.any(3), 1 + R() * 3, Fx.any(3)], s: .34, e: .1, l: .5, c: D.c, k: 1, add: 1, g: 7 })); hurt(f, d * .7, p); }
  else f.fire = { l: 3, t: .4, d: d * .55, p, c: D.c };
  arm = id;
}
let duoTold = new Set(); function duoStep(dt) {
  if (G.t < 1) duoTold = new Set(); for (const { D, on } of duoList()) if (on && !duoTold.has(D.name)) { duoTold.add(D.name); say(`Duo weapon: ${D.name}. ${D.text} while you stay close.`); snd('rare'); break; }
  for (const f of G.foes) { const b = f.fire; if (!b || f.dead) continue; b.l -= dt; b.t -= dt; Fx.many(dt * 12, () => Fx.puff(f.x + Fx.any(f.d.r * .6), f.y + R() * f.sc, f.z + Fx.any(f.d.r * .6), { v: [0, 1.6 + R(), 0], s: .42, e: .08, l: .4, c: b.c, k: 1, add: 1, a: .8 })); if (b.t <= 0) { b.t = .5; hurt(f, b.d, b.p); } if (b.l <= 0) f.fire = null; }
}
function charge(f) { if (!G.players[1] || G.pow >= 1 || !anyPair(POWER.near)) return; G.pow = Math.min(1, G.pow + 2 / G.players.length /* a larger team beats more monsters */ * gain(f.d.elite ? POWER.elite : f.poor ? POWER.kill * .5 : POWER.kill)); }
function readPower(o, m) {
  if (G.mode === 'host') {
    const n = num(o.pr, 0, 1e6); if (n > (m.pressSeen || 0)) { m.pressSeen = n; if (G.pow >= 1) { m.powT = POWER.time; botsPress(); } }
    if (Array.isArray(o.nq) && num(o.nq[0], 0, 1e6) > (m.nutAskSeen || 0)) { m.nutAskSeen = num(o.nq[0], 0, 1e6); lift(m, !!o.nq[1]); } return; }
  const w = o.pw, q = o.nu; if (Array.isArray(w)) { G.pow = num(w[0], 0, 1); G.powAt = [num(w[2], -200, 200), num(w[3], -200, 200)]; G.powN = num(w[1], 0, 1e5); }
  if (Array.isArray(q)) { G.nutN = num(q[0], 0, 1e4); G.nutAt2 = [num(q[1], -200, 200), num(q[2], -200, 200)]; if (q.length > 7) { const id = num(q[3], 0, 1e4), x = num(q[4], -200, 200), z = num(q[5], -200, 200); if (G.nut?.id !== id) G.nut = { id, x, z, tell: 1 }; Object.assign(G.nut, { tx: x, tz: z, by: Math.floor(num(q[6], -1, MAX_TEAM - 1, -1)), to: Math.floor(num(q[7], 0, map.places.shrine.length - 1)) }); } else G.nut = null; }
}
/* the partner who pressed E for the team attack and waits for this player, or null. Two heroes are enough for it, whatever the size of the team. */
const called = () => G.pow >= 1 && !(me.powT > 0) && up(me) && mates().find(m => m.kind === 'net' && m.powT > 0 && up(m)) || null;
const botsPress = () => { for (const p of G.players) if (p.kind === 'bot') p.powT = POWER.time; };
function pressPower() { const L = mates().filter(m => m.kind === 'net' && up(m)); if (L.length && !called()) say(L.length > 1 ? 'The others get your call. Two of you have to stand close together.' : `${heroOf(L[0].id).name} gets your call. Stand close together.`); me.powT = POWER.time; snd('tick'); if (G.mode === 'guest') G.pressed = (G.pressed || 0) + 1; else botsPress(); }
function powerStep(dt) {
  if (!G.players[1]) return; for (const p of G.players) if (p.powT > 0 && !(G.mode === 'guest' && p !== me)) p.powT -= dt;
  if (G.pow >= 1 && !G.powTold) { G.powTold = 1; say('Team attack ready. Stand close and press E together.'); snd('horn'); }
  const a = G.mode !== 'guest' && G.pow >= 1 && G.players.find(p => p.powT > 0 && nearTo(p, POWER.near + 3).some(q => q.powT > 0)); if (a) {
    const b = nearTo(a, POWER.near + 3).find(q => q.powT > 0); G.pow = 0; for (const p of G.players) p.powT = 0; const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; G.powAt = [x, z]; G.powN++; logged('team');
    src = 'team'; for (const f of G.foes.slice()) if (!f.dead && Math.hypot(f.x - x, f.z - z) < POWER.r + f.d.r) hurt(f, f.d.boss ? f.max * .05 : f.d.core ? f.max * .35 : f.d.elite ? f.max * .6 : f.max * 1.2, null, 0, Math.hypot(a.x - f.x, a.z - f.z) < Math.hypot(b.x - f.x, b.z - f.z) ? a : b); src = '';
  }
  if (G.powN !== G.powSeen) { G.powSeen = G.powN; const [x, z] = G.powAt || [me.x, me.z], y = map.ground(x, z) ?? me.y; for (const p of G.players) p.powT = 0; ring(x, z, POWER.r, '#7dffe0', .9); ring(x, z, POWER.r * .7, '#ffd24a', .7); ring(x, z, POWER.r * .4, '#fff', .5); Fx.explode(x, y, z, 6); Fx.flash(x, y + 3, z, '#d8fff4', 6, .6);
    for (let i = 0; i < 10; i++) { const t = i / 10 * 6.28, u = x + Math.cos(t) * POWER.r * .6, w = z + Math.sin(t) * POWER.r * .6, v = map.ground(u, w) ?? y; Fx.explode(u, v, w, 2.8); Fx.lightning([V(x, y + 4, z), V(u, v + .5, w)]); } snd('blast', x, z); snd('rev'); G.shake = .7; }
}
const carries = p => !!G?.nut && G.nut.by === p.i;
function lift(p, on) { const q = G.nut; if (!q || !up(p)) return; if (!on) { if (q.by === p.i) q.by = -1; } else if (q.by < 0 && Math.hypot(q.x - p.x, q.z - p.z) < 4.2) q.by = p.i; }
let nutMesh = null, nutBeam = null; function nutStep(dt) {
  const S = map.places.shrine, two = !!G.players[1];
  if (G.mode !== 'guest' && two) {
    if (G.boss) G.nut = null; else if (!G.nut && G.t > (G.nutNext ??= CARRY.first) && G.t < G.bossAt - 45) { const l = G.players.filter(up); for (let i = 0; i < 30 && l.length && !G.nut; i++) { const to = Math.floor(R() * S.length), a = R() * 6.28, d = CARRY.min + R() * (CARRY.max - CARRY.min), x = S[to].x + Math.cos(a) * d, z = S[to].z + Math.sin(a) * d, far = Math.min(...l.map(p => Math.hypot(p.x - x, p.z - z))); if (map.ground(x, z) !== null && !map.blocked(x, z, 1) && far > 14 && far < 85) G.nut = { id: G.nutId = (G.nutId || 0) + 1, x, z, by: -1, to, w: 2, tell: 1 }; } if (!G.nut) G.nutNext = G.t + 3; }
    const q = G.nut, p = q && G.players[q.by]; if (p) { if (p.down) q.by = -1; q.x = p.x; q.z = p.z; q.w -= dt; if (q.w <= 0) { q.w = CARRY.pack; const s = ringSpot(20, 27), min = G.t / 60; if (s) for (let i = 0; i < few(4 + min); i++) { const f = addFoe(pickFoe(min), s[0] + R() * 6 - 3, s[1] + R() * 6 - 3, { poor: i % 2 === 1 }); if (f) f.roam = 1; } }
      const o = S[q.to]; if (Math.hypot(o.x - p.x, o.z - p.z) < CARRY.reach) { G.nut = null; G.nutNext = G.t + CARRY.again; G.nutAt2 = [o.x, o.z]; G.nutN++; for (const r of G.players) r.pts += 150; grant(3); logged('acorn'); } }
  }
  if (G.nutN !== G.nutSeen) { G.nutSeen = G.nutN; const [x, z] = G.nutAt2 || [me.x, me.z], y = map.ground(x, z) ?? me.y; say('The giant acorn is home. Rare cards or better for everybody!'); ring(x, z, 9, '#ffd24a', .8); Fx.flash(x, y + 2, z, '#ffd86a', 4, .5); Fx.many(70, () => Fx.puff(x, y + 1, z, { v: [Fx.any(5), 5 + R() * 8, Fx.any(5)], s: .5, e: .1, l: 1 + R() * .6, c: '#ffd86a', k: 1, add: 1, g: 9 })); snd('royal'); }
  const q = G.nut; if (!nutMesh) { nutMesh = new THREE.Mesh(foeGeo([['s', '#f0b429', 0, .62, 0, .6, .72, .6], ['c', '#ffd24a', 0, .05, 0, .22, .34, .22, Math.PI], ['s', '#8a5a2c', 0, 1.08, 0, .68, .3, .68], ['s', '#6e4522', 0, 1.24, 0, .48, .2, .48], ['y', '#5c3820', .04, 1.5, 0, .07, .3, .07, 0, 0, -.2], ['s', '#fff0b8', -.26, .82, .42, .12, .2, .08]]), placeMat); nutMesh.castShadow = true; world.add(nutMesh); nutBeam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .8, 40, 10, 1, true).translate(0, 20, 0), new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: .32, depthWrite: false, fog: false, side: THREE.DoubleSide })); world.add(nutBeam); }
  nutMesh.visible = nutBeam.visible = !!q; if (!q) return; if (q.tell) { q.tell = 0; say('A giant acorn has fallen. Whoever carries it to the shrine cannot attack, so ' + (G.players.length > 2 ? 'the others protect them.' : 'the other one protects them.')); msgT = 6; snd('nut'); }
  const p = G.players[q.by], o = S[q.to]; if (p) { q.x = p.x; q.z = p.z; } else if (q.tx !== undefined) { q.x = q.tx; q.z = q.tz; } const gy = map.ground(q.x, q.z) ?? 0; nutMesh.position.set(q.x, p ? p.y + 2.15 + (p.mv ? Math.abs(Math.sin(now * 9)) * .12 : 0) : gy + .1 + (calm ? 0 : Math.abs(Math.sin(now * 2.5)) * .25), q.z); nutMesh.rotation.y = p ? p.dir : now * .8; nutMesh.scale.setScalar(p ? 1 : 1.5);
  if (p) nutBeam.position.set(o.x, o.t.y, o.z); else nutBeam.position.set(q.x, gy, q.z); Fx.many(dt * 10, () => Fx.puff(q.x + Fx.any(.8), nutMesh.position.y + R() * 1.4, q.z + Fx.any(.8), { v: [0, .5, 0], s: .1, e: .4, l: .6, c: '#fff3b8', c2: '#ffc93d', k: 1, add: 1 }));
}
/* names over the acorn and its shrine; at the edge of the screen when they are out of view */
/* a round "no weapons" sign with the axe, for whoever carries the acorn. null while the picture still loads */
let banned = null; function banSign() {
  if (banned) return banned; const im = picOf('axe'); if (!im.complete || !im.naturalWidth) return null;
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128; x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.drawImage(im, 17, 17, 94, 94);
  const d = 50 * Math.SQRT1_2, bar = (w, s) => { x.lineWidth = w; x.strokeStyle = s; x.beginPath(); x.moveTo(64 - d, 64 - d); x.lineTo(64 + d, 64 + d); x.stroke(); }; bar(19, '#fff'); bar(13, '#e3262e'); x.lineWidth = 14; x.beginPath(); x.arc(64, 64, 55, 0, 7); x.stroke(); c.url = c.toDataURL(); return banned = c;
}
function nutSigns() {
  const q = G.nut; if (!q) return; const p = G.players[q.by], o = map.places.shrine[q.to], put = (x, y, z, t, warn) => { pv.set(x, y, z).project(cam); const s = pv.z >= 1 ? -1 : 1, w = fxc.measureText(t).width / 2 + 10; let X = pv.x * s, Y = -pv.y * s; const k = Math.max(1, Math.abs(X) / .97, Math.abs(Y) / .62); if (s < 0 && k === 1) Y = .62; X /= k; Y /= k; const a = clamp((X + 1) / 2 * vw, w, vw - w), b = clamp((Y + 1) / 2 * vh, 60, vh - 90); fxc.strokeText(t, a, b); fxc.fillStyle = '#ffd24a'; fxc.fillText(t, a, b); if (warn) { const c = banSign(), H = vh < 480 ? 40 : 62; if (c) fxc.drawImage(c, a - H / 2, b - H - (vh < 480 ? 13 : 20), H, H); } }, far = (x, z) => Math.round(Math.hypot(x - me.x, z - me.z));
  if (!p) put(q.x, nutMesh.position.y + 2.9, q.z, `Giant acorn, ${far(q.x, q.z)} m`, far(q.x, q.z) < 25 && !(useAt?.k === 'nut')); else put(o.x, o.t.y + 4.6, o.z, `${p === me ? 'Carry it here' : 'Protect ' + heroOf(p.id).name + ' to here'}, ${far(o.x, o.z)} m`);
  if (p) { const c = banSign(), H = vh < 480 ? 30 : 42; pv.set(p.x, p.y + 3.1, p.z).project(cam); if (c && pv.z < 1) fxc.drawImage(c, (pv.x + 1) / 2 * vw - H / 2, (1 - pv.y) / 2 * vh - H, H, H); }
}
/* the number of a hit: small and light, it hops up and falls to the side. A critical hit is the same in gold and a little larger. q: place on the screen */
const HITFONT = '"Londrina Solid",Impact,sans-serif';
function hitNumber(n, q) {
  const u = 1 - n.l / n.L, small = vh < 480 ? .7 : 1, text = n.t >= 10000 ? (n.t / 1000).toFixed(n.t < 1e5 ? 1 : 0) + 'k' : '' + n.t; fxc.save(); fxc.lineJoin = 'round'; fxc.textBaseline = 'middle';
  if (n.hit === 3) { /* a hero is hurt: red with a white rim, it jumps out and drops */
    const k = calm ? 1 : u < .12 ? 2 - u / .12 * .9 : 1.1 - Math.min(.1, u - .12), size = Math.round((n.own ? 46 : 28) * small); fxc.translate(q[0] + n.side * 30 * u * small, q[1] + (-46 * Math.sin(Math.min(1, u * 1.6) * PI / 2) + 60 * Math.max(0, u - .5) ** 2) * small); fxc.scale(k, k); fxc.globalAlpha = clamp((1 - u) * 3, 0, 1); fxc.font = `900 ${size}px ${HITFONT}`;
    fxc.lineWidth = size * .34; fxc.strokeStyle = '#3a0510'; fxc.strokeText(text, 0, 2); fxc.lineWidth = size * .17; fxc.strokeStyle = '#fff'; fxc.strokeText(text, 0, 0); fxc.fillStyle = '#f01f38'; fxc.fillText(text, 0, 0); fxc.restore(); return;
  }
  const crit = n.hit === 2; fxc.translate(q[0] + n.side * 26 * u * small, q[1] + (-70 * u + 78 * u * u) * small); fxc.globalAlpha = clamp((1 - u) * 2.6, 0, crit ? 1 : .92); fxc.font = `900 ${Math.round((crit ? 24 : 19) * small)}px ${HITFONT}`; fxc.lineWidth = crit ? 4.5 : 3.5; fxc.strokeStyle = '#0b2530'; fxc.strokeText(text, 0, 0); fxc.fillStyle = crit ? '#ffc928' : '#eaf6f8'; fxc.fillText(text, 0, 0); fxc.restore();
}
// all damage goes through here; on the guest's screen it only draws the number
function hurt(f, d, p, slow, by = p) {
  if (f.dead) return; const with1 = arm, base = d; let crit = false; if (p) { d *= (1 + .01 * st(p, 'dmg')) * (p.fury > 0 ? DROPS[2].dmg : 1); crit = R() < .05 + .01 * st(p, 'crit'); if (crit) d *= 2; if (f.d.shell) { const a = Math.atan2(p.x - f.x, p.z - f.z) - f.dir; if (Math.cos(a) > .5) d *= .3; } }
  if (f.hit <= .06 || crit) { f.hit = .14; if (p) snd(f.d.core ? 'bark' : crit ? 'crit' : 'hit', f.x, f.z); if (p) Fx.sparks(f.x + (p.x - f.x) * .15, f.y + .6 * f.sc, f.z + (p.z - f.z) * .15, crit ? 5 : 1.4, crit ? '#fff0b0' : '#ffd9a0', crit ? 7 : 4); if (p === me && G.nums.length < (crit ? 48 : 30)) G.nums.push({ hit: crit ? 2 : 1, x: f.x + R() - .5, y: f.y + 1.5 * f.sc, z: f.z, t: Math.max(1, Math.round(d)), l: .55, L: .55, side: R() * 2 - 1 }) }
  if (with1 && p) duoHit(f, base, p, with1);
  if (f.dead || G.mode === 'guest') return; if (by) { const real = Math.min(d, Math.max(0, f.hp)); by.dealt = (by.dealt || 0) + real; f.last = with1 || (p ? 'duo' : src || 'other'); tally(by, f.last, 0, real); } if (p && up(p) && p.hp < maxHp(p) && (p.sip ?? LEECH) >= 1 && R() < .01 * st(p, 'leech')) { p.sip = (p.sip ?? LEECH) - 1; heal(p, 1, 'lifesteal'); } /* lifesteal */ f.hp -= d; f.mad = 7; if (f.d.core) for (const o of G.foes) if (o.nest === f.nest) o.mad = 7; if (slow) f.slow = 2; if (f.hp <= 0) kill(f, by);
}
function area(x, z, r, d, p, by = p) { for (const f of G.foes.slice()) if (!f.dead && Math.hypot(f.x - x, f.z - z) < r + f.d.r) hurt(f, d, p, 0, by); }
/* warnings on the ground: the ring grows until it reaches the full circle, then it strikes. Host and guest draw them alike, only the host hurts. */
function warn(x, z, r, t) { ring(x, z, r, '#ff4a3c', t); const y = (map.ground(x, z) ?? 0) + .13, m = mesh('disc', '#ff4a3c', .28); m.position.set(x, y, z); G.fx.push({ m, r, l: t, L: t, still: 1 }); const e = mesh('wave', '#ffd0a0'); e.position.set(x, y + .02, z); G.fx.push({ m: e, r, l: t, L: t, still: 1 }); }
function burst(x, z, r) { const y = map.ground(x, z) ?? 0; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + R(), q = r * (.25 + R() * .55), m = mesh('spike', '#6b4430', 1, 1); m.position.set(x + Math.cos(a) * q, y - .2, z + Math.sin(a) * q); m.rotation.set(Math.sin(a) * .35, a, -Math.cos(a) * .35); G.fx.push({ m, r: .5 + r * .16 + R() * .3, l: .55, L: .55, pop: 1 }); } for (let i = 0; i < 10; i++) Fx.dust(x + Fx.any(r), y, z + Fx.any(r), 2, 4, '#a88a7a', 1); snd('fall', x, z); if (Math.hypot(me.x - x, me.z - z) < 14) G.shake = Math.max(G.shake, .18); }
function strike(x, z, r, t, a, leap) { if (map.ground(x, z) === null) return; const s = { id: G.strikeN = (G.strikeN || 0) + 1, x, z, r, t, a, leap }; G.strikes.push(s); warn(x, z, r, t); }
function strikes(dt) {
  for (const s of G.strikes) { s.t -= dt; if (s.leap && G.boss && !G.boss.dead && s.t < .4) { const k = Math.min(1, dt / Math.max(dt, s.t + dt)); G.boss.x += (s.x - G.boss.x) * k; G.boss.z += (s.z - G.boss.z) * k; } if (s.t > 0) continue; s.end = 1; burst(s.x, s.z, s.r); if (s.a && G.mode !== 'guest') for (const p of G.players) if (up(p) && Math.hypot(p.x - s.x, p.z - s.z) < s.r + .2) harm(p, s.a, 1, s.leap ? 'boss leap' : 'boss strike'); }
  G.strikes = G.strikes.filter(s => !s.end); const b = G.boss; if (!b || b.dead || G.mode === 'guest') return;
  const Q = b.d.bear || G.stage ? { ...BOSS, ...BEAR } : BOSS, rage = b.hp < b.max * .5, L = G.players.filter(up), ahead = (p, t) => [p.x + (p.gx || 0) * t, p.z + (p.gz || 0) * t]; if (!L.length) return; if (rage && !G.rage) { G.rage = 1; say(`${b.d.name} is furious!`); snd('horn'); }
  b.root = (b.root ?? 3) - dt; b.leap = (b.leap ?? 5) - dt * (rage ? 1.4 : 1);
  if (b.root <= 0) { b.root = (rage ? Q.fast : Q.every) * (G.hard ? .85 : 1); for (const p of L) { strike(...ahead(p, Q.warn), Q.r, Q.warn, Q.a); strike(...ahead(p, Q.warn * .35), Q.r, Q.warn, Q.a); if (rage) { const a = R() * 6.28, [x, z] = ahead(p, Q.warn * .7); strike(x + Math.cos(a) * 5, z + Math.sin(a) * 5, Q.r, Q.warn + .25, Q.a); } } }
  if (b.leap <= 0 && !G.strikes.some(s => s.leap)) { const far = L.map(p => [Math.hypot(p.x - b.x, p.z - b.z), p]).sort((p, q) => q[0] - p[0])[0]; if (far[0] > Q.leapAt) { b.leap = Q.leapEvery; let [x, z] = ahead(far[1], Q.leapWarn * .8); const l = Math.hypot(x - b.x, z - b.z), k = l > 60 ? 1 : Math.min(1, Q.reach / l); x = b.x + (x - b.x) * k; z = b.z + (z - b.z) * k; strike(x, z, Q.leapR, Q.leapWarn, Q.leapA, 1); } }
}
function moveFoes(dt) {
  strikes(dt);
  const L = G.players.filter(up); for (const f of G.foes) {
    f.t += dt; f.born = Math.min(1, f.born + dt * 3); f.wait = Math.max(0, (f.wait || 0) - dt); /* a new one does no harm yet */ f.hit = Math.max(0, f.hit - dt); f.slow = Math.max(0, f.slow - dt); let p = null, l = 1e9; for (const q of L) { const e = Math.hypot(q.x - f.x, q.z - f.z); if (e < l) { l = e; p = q; } }
    if (f.d.core) { f.y = map.ground(f.x, f.z) ?? f.y; continue; }
    if (f.d.mend && (f.cast = (f.cast ?? 1.5) - dt) <= 0) { f.cast = 3; if (Math.hypot(f.x - me.x, f.z - me.z) < 45) ring(f.x, f.z, 8, '#9fff8a', .7); for (const o of G.foes) if (o !== f && !o.dead && !o.d.core && !o.d.boss && Math.hypot(o.x - f.x, o.z - f.z) < 8) { if (G.mode !== 'guest') o.hp = Math.min(o.max, o.hp + o.max * .22); Fx.puff(o.x, o.y + o.sc, o.z, { v: [0, 1.5, 0], s: .5, e: .1, l: .6, c: '#b8ff9a', k: 1, add: 1 }); } }
    if (f.d.blink && G.mode !== 'guest' && p && (f.cast = (f.cast ?? 2 + R() * 2) - dt) <= 0) { f.cast = 3.5 + R() * 2; if (l > 8 && l < 34) { const a = p.dir + PI + R() - .5, x = p.x + Math.sin(a) * 6, z = p.z + Math.cos(a) * 6, y = map.ground(x, z); if (y !== null) { const poof = () => Fx.many(12, () => Fx.puff(f.x, f.y + 1, f.z, { v: [Fx.any(3), Fx.any(3), Fx.any(3)], s: .5, e: .1, l: .45, c: '#b8a0ff', k: 1, add: 1 })); poof(); f.x = x; f.z = z; f.y = y; f.born = .2; f.wait = CALM; poof(); } } }
    if (G.mode === 'guest') { const k = Math.min(1, dt * 9); if (Math.hypot(f.tx - f.x, f.tz - f.z) > 9) { f.x = f.tx; f.z = f.tz; } f.x += (f.tx - f.x) * k; f.z += (f.tz - f.z) * k; if (p) f.dir = Math.atan2(p.x - f.x, p.z - f.z); }
    else if (p) {
      const dx = (p.x - f.x) / (l || 1), dz = (p.z - f.z) / (l || 1); let sp = f.d.sp * (G.hard ? HARD.speed : 1) * (f.slow ? .5 : 1) * (l < CHILL_RANGE && !f.d.boss ? 1 - base(p, 'chill') / 100 : 1) * (1 + G.t / 60 * .025), vx = dx, vz = dz; f.dir = Math.atan2(dx, dz);
      f.mad -= dt; const calm = f.nest !== undefined && l > NEST.sight && f.mad <= 0; if (calm) { const h = map.places.nest[f.nest], a = h.x - f.x, b = h.z - f.z, e = Math.hypot(a, b) || 1; if (e > 9) { vx = a / e; vz = b / e; sp *= .7; } else { vx = Math.sin(f.id + f.t * .2); vz = Math.cos(f.id + f.t * .2); sp *= .25; } f.dir = Math.atan2(vx, vz); }
      if (f.d.mend && !calm && l < 11) { vx = -dx; vz = -dz; } if (f.d.dash && !calm) { f.dash -= dt; if (f.dash < 0) f.dash = 4.5; if (f.dash < .9) { sp *= 4.2; vx = f.ax; vz = f.az; f.dir = Math.atan2(vx, vz); } else if (f.dash < 1.5) { sp = 0; f.ax = dx; f.az = dz; } }
      if (l < f.d.r + .3 && !f.d.dash) { vx = vz = 0; } for (const o of G.foes) if (o !== f) { const a = f.x - o.x, b = f.z - o.z, m = f.d.r + o.d.r; if (Math.abs(a) < m && Math.abs(b) < m) { const q = a * a + b * b; if (q < m * m && q > 1e-4) { const s = Math.sqrt(q); vx += a / s * .7; vz += b / s * .7; } } }
      const nx = f.x + vx * sp * dt, nz = f.z + vz * sp * dt; if (map.ground(nx, nz) !== null) { f.x = nx; f.z = nz; }
      if (!f.wait && l < f.d.r + .75 && Math.abs(p.y - f.y) < 1.5 + f.sc * .3) { if (f.d.boom) { kill(f); continue; } harm(p, f.d.a, f.d.boss, f.d.boss ? 'boss touch' : f.d.id); }
      if (l > (f.roam ? 48 : 70) && !f.d.boss && f.nest === undefined) { const s = ringSpot(); if (s) [f.x, f.z] = s; }
    }
    const g = map.ground(f.x, f.z) ?? f.y; f.y += (g - f.y) * Math.min(1, dt * 7);
    if (me && !me.down) { const e = Math.hypot(me.x - f.x, me.z - f.z); if (f.d.push && e < 4.5) { me.px += (me.x - f.x) / e * 22 * dt; me.pz += (me.z - f.z) / e * 22 * dt; } if (f.d.slow && e < 4) me.mire = 1; }
  }
  if (me) { me.mired = me.mire; me.mire = 0; }
  if (G.boss && !G.boss.dead && G.mode !== 'guest') { G.slam -= dt; if (G.slam <= 0) { G.slam = G.hard ? HARD.slamEvery : 5; G.slams++; for (const p of G.players) if (up(p) && p.air < .08 && Math.hypot(p.x - G.boss.x, p.z - G.boss.z) < 12) harm(p, G.hard ? HARD.slam : 15, 1, 'boss ring'); for (let i = 0; i < few(4); i++) addFoe(G.stage ? pickFoe(G.t / 60) : 0, G.boss.x + R() * 6 - 3, G.boss.z + R() * 6 - 3); } }
  if (G.boss && G.slams !== G.slamsSeen) { G.slamsSeen = G.slams; ring(G.boss.x, G.boss.z, 12, '#ff5a3c', .5); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28; Fx.dust(G.boss.x + Math.cos(a) * 5, G.boss.y, G.boss.z + Math.sin(a) * 5, 2, 5, '#a88a7a', 1.3); } snd('slam', G.boss.x, G.boss.z); G.shake = .4; }
}

/* ---------- weapons ---------- */
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), upv = new THREE.Vector3(0, 1, 0);
function span(m, a, b, w) { v2.copy(b).sub(a); const l = v2.length() || .01; m.position.copy(a).addScaledVector(v2, .5); m.quaternion.setFromUnitVectors(upv, v2.divideScalar(l)); m.scale.set(w, l, w); }
/* Weapons that do more than fly straight. Each gets the hero, the weapon, damage, area and extra projectiles, and says whether it was used. A shot with `step` moves itself. */
const SIDES = [0, PI, PI / 2, -PI / 2, PI / 4], ahead = (p, f) => p.look = Math.atan2(f.x - p.x, f.z - p.z);
/* hit every monster around q once; the list in s.hit remembers them. true: the shot has used up its hits */
function graze(s, q, r) { for (const f of G.foes) if (!f.dead && !s.hit.includes(f) && Math.abs(f.y + .5 * f.sc - q.y) < 1.3 * f.sc + .7 && Math.hypot(f.x - q.x, f.z - q.z) < f.d.r + r) { s.hit.push(f); arm = s.id; hurt(f, s.d, s.p); arm = null; if (--s.n <= 0) return true; } return false; }
/* move over the ground at the height of the chest. false: a wall or the edge of the map */
function skim(q, vx, vz, dt) { const x = q.x + vx * dt, z = q.z + vz * dt, g = map.ground(x, z); if (g === null || g > q.y + .7) return false; q.x = x; q.z = z; q.y += (g + .95 - q.y) * Math.min(1, dt * 9); return true; }
/* one target for each of n projectiles: all different, the nearest first. Only when there are fewer enemies do several share one, side by side (off). */
function volley(p, r, n) { const L = G.foes.filter(f => !f.dead).map(f => [Math.hypot(f.x - p.x, f.z - p.z) - f.d.r, f]).filter(q => q[0] < r).sort((a, b) => a[0] - b[0]).slice(0, n), m = L.length; return !m ? [] : Array.from({ length: n }, (_, i) => { const k = Math.floor(i / m); return { f: L[i % m][1], off: (k % 2 ? 1 : -1) * Math.ceil(k / 2) }; }); }
/* the direction of strike i: the nearest enemy that the strikes before it did not hit, otherwise another side */
const sideOf = (p, i, a0, r, done) => { const f = i && near(p.x, p.z, r, done); return !i ? a0 : f ? Math.atan2(f.x - p.x, f.z - p.z) : a0 + SIDES[i % SIDES.length]; };
/* the breath of the frost horn on the ground: a white and blue fan with a jagged front, drawn once */
let fanGeo = null, fanMat = null; const FAN = 'frostfan';
function frostFan() {
  if (!fanGeo) {
    const W = WEAPONS.frost.wide, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 512; x.translate(256, 256); x.rotate(PI / 2); const N = 18, tip = i => 250 - (i % 2 ? 34 : 0) - hash(i, 5) * 14, at = i => -W + i / N * 2 * W, edge = k => { for (let i = 0; i <= N; i++) x.lineTo(Math.cos(at(i)) * tip(i) * k, Math.sin(at(i)) * tip(i) * k); };
    const g = x.createRadialGradient(0, 0, 20, 0, 0, 250); g.addColorStop(0, 'rgba(120,215,255,0)'); g.addColorStop(.35, 'rgba(120,215,255,.45)'); g.addColorStop(.8, 'rgba(190,240,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); edge(1); x.closePath(); x.fill();
    x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); edge(.97); x.stroke(); for (let i = 0; i < 16; i++) { const a = -W * .92 + i / 15 * W * 1.84, r0 = 60 + hash(i, 8) * 90, r1 = r0 + 40 + hash(i, 9) * 70; x.globalAlpha = .55 + hash(i, 7) * .4; x.lineWidth = 3 + hash(i, 6) * 5; x.beginPath(); x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); x.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); x.stroke(); }
    fanGeo = new THREE.CircleGeometry(1, 20, -PI / 2 - W, 2 * W).rotateX(-PI / 2); fanMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  const m = (pool[FAN] ||= []).pop() || new THREE.Mesh(fanGeo, fanMat.clone()); m.k = FAN; m.visible = true; world.add(m); return m;
}
const MORE = {
  whip(p, w, d, ar, multi) {
    const L = w.reach * ar, f = near(p.x, p.z, L - .5); if (!f) return false; const a0 = ahead(p, f), done = [];
    for (let i = 0; i <= multi; i++) {
      const a = sideOf(p, i, a0, L - .5, done), s = Math.sin(a), c = Math.cos(a), pts = [], y1 = i ? p.y + .8 : f.y + .5 * f.sc, bend = (R() < .5 ? -1 : 1) * .7;
      for (let k = 0; k <= 12; k++) { const u = k / 12, o = Math.sin(u * PI * 1.6) * bend * (1 - u * .5); pts.push(V(p.x + s * (.5 + u * (L - .5)) + c * o, p.y + 1.15 + (y1 - p.y - 1.15) * u + Math.sin(u * PI) * .55, p.z + c * (.5 + u * (L - .5)) - s * o)); }
      Fx.lash(pts, '#ffd9a0'); const e = pts[12]; Fx.puff(e.x, e.y, e.z, { s: 1.3, e: .3, l: .14, c: '#fff0c8', k: 1, add: 1 }); Fx.sparks(e.x, e.y, e.z, 4, '#ffe6b0', 5);
      for (const f of G.foes.slice()) { const x = f.x - p.x, z = f.z - p.z, u = x * s + z * c; if (!f.dead && u > -.4 && u < L + f.d.r && Math.abs(x * c - z * s) < .75 + f.d.r) { done.push(f); hurt(f, d, p); } }
    }
    snd('shotwhip', p.x, p.z); return true;
  },
  hammer(p, w, d, ar, multi) {
    const f = near(p.x, p.z, 3.4 * ar + 1.2); if (!f) return false; const a = ahead(p, f), T = .24, m = Fx.prop('hammer', 1.15);
    G.shots.push({ m, l: T, step(s, dt, q) {
      s.l -= dt; const u = 1 - s.l / T, sx = Math.sin(a), cz = Math.cos(a); q.set(p.x + sx * .7, p.y + 1 + Math.sin(u * PI) * .25, p.z + cz * .7); m.rotation.set(-1.1 + u * u * 2.75, a, 0); Fx.many(dt * 60, () => Fx.puff(q.x + sx * u, q.y + 1.1 * (1 - u), q.z + cz * u, { s: .5, e: .1, l: .12, c: '#ffd9a0', k: 1, add: 1, a: .35 })); if (s.l > 0) return; s.end = 1;
      const done = []; for (let i = 0; i <= multi; i++) { const o = 1.8 + i * 2.5, e = i && near(p.x, p.z, 9 * ar, done), x = e ? e.x : p.x + sx * o, z = e ? e.z : p.z + cz * o, y = map.ground(x, z); if (y === null) continue; for (const q of G.foes) if (!q.dead && Math.hypot(q.x - x, q.z - z) < w.r * ar + q.d.r) done.push(q); arm = 'hammer'; area(x, z, w.r * ar, d, p); arm = null; ring(x, z, w.r * ar, '#ffc890', .32); Fx.dust(x, y, z, 9, 4.5, '#c2a48c', .8); Fx.sparks(x, y + .2, z, 6, '#ffd890', 6); }
      snd('shothammer', p.x, p.z);
    } }); return true;
  },
  quill(p, w, d, ar, multi) {
    const f = near(p.x, p.z, w.r); if (!f) return false; const a = ahead(p, f), n = w.multi + multi * 2;
    for (let i = 0; i < n; i++) { const b = a + i / n * 2 * PI, m = Fx.prop('quill', 1.25), vx = Math.sin(b) * w.v, vz = Math.cos(b) * w.v; m.position.set(p.x + vx * .025, p.y + .95, p.z + vz * .025); m.rotation.set(0, b, 0); G.shots.push({ m, p, d, id: 'quill', l: w.r * ar / w.v, n: w.pierce, hit: [], step(s, dt, q) { s.l -= dt; if (s.l <= 0 || !skim(q, vx, vz, dt) || graze(s, q, .32)) s.end = 1; Fx.many(dt * 24, () => Fx.puff(q.x, q.y, q.z, { s: .26, e: .06, l: .14, c: '#fff0d8', k: 1, add: 1, a: .4 })); } }); }
    snd('shotquill', p.x, p.z); return true;
  },
  twig(p, w, d, ar, multi) {
    const T = volley(p, 12, 1 + multi); if (!T.length) return false; ahead(p, T[0].f);
    for (const { f, off } of T) {
      const b = Math.atan2(f.x - p.x, f.z - p.z) + off * .42, m = Fx.prop('twig', 1.2 * Math.sqrt(ar)); m.position.set(p.x, p.y + 1, p.z);
      G.shots.push({ m, p, d, id: 'twig', l: 3, n: 1e9, hit: [], t: 0, step(s, dt, q) {
        s.l -= dt; s.t += dt; m.rotation.set(.15, s.t * 24, 0); const T = .62; let vx, vz;
        if (s.t < T) { const v = w.v * (1 - (s.t / T) ** 2 * .85); vx = Math.sin(b) * v; vz = Math.cos(b) * v; if (!skim(q, vx, vz, dt)) s.t = T; } else { if (!s.back) { s.back = 1; s.hit = []; } const x = p.x - q.x, z = p.z - q.z, l = Math.hypot(x, z) || 1, v = Math.min(w.v * 1.25, w.v * .15 + (s.t - T) * 40); if (l < .9 || p.down) { s.end = 1; return; } q.x += x / l * v * dt; q.z += z / l * v * dt; q.y += (p.y + 1 - q.y) * Math.min(1, dt * 6); }
        graze(s, q, w.s * ar + .2); if (s.l <= 0) s.end = 1; Fx.many(dt * 45, () => Fx.puff(q.x + Fx.any(.3), q.y, q.z + Fx.any(.3), { s: .42, e: .08, l: .2, c: '#ffdca0', k: 1, add: 1, a: .4 }));
      } });
    }
    snd('shottwig', p.x, p.z); return true;
  },
  frost(p, w, d, ar, multi) {
    const r = w.r * ar, f = near(p.x, p.z, r - .3); if (!f) return false; const a0 = ahead(p, f), done = [];
    for (let i = 0; i <= multi; i++) {
      const a = sideOf(p, i, a0, r - .3, done), sa = Math.sin(a), ca = Math.cos(a), fan = frostFan(), horn = Fx.prop('frost', 1.15);
      /* the fan shoots out to the full reach and fades, the horn is held out for a moment, ice stands where the breath went */
      G.shots.push({ m: fan, l: .55, step(s, dt, q) { s.l -= dt; const u = 1 - s.l / .55, k = 1 - (1 - Math.min(1, u * 3.2)) ** 2; q.set(p.x, p.y + .22, p.z); if (s.at) q.copy(s.at); else if (u > .3) s.at = q.clone(); fan.rotation.set(0, a, 0); fan.scale.set(r * k + .01, 1, r * k + .01); fan.material.opacity = Math.min(1, (1 - u) * 1.7); if (s.l <= 0) s.end = 1; } });
      G.shots.push({ m: horn, l: .34, step(s, dt, q) { s.l -= dt; const u = s.l / .34; q.set(p.x + sa * .95, p.y + 1.15, p.z + ca * .95); horn.rotation.set(-.15, a, 0); horn.scale.setScalar(1.15 * (1 + Math.sin(u * PI) * .25)); if (s.l <= 0) s.end = 1; } });
      for (let k = 0, n = i > 1 ? 5 : 9; k < n; k++) { const b = a + ((k + .5) / n * 2 - 1) * w.wide * .92, o = r * (k % 2 ? .92 : .6), x = p.x + Math.sin(b) * o, z = p.z + Math.cos(b) * o, y = map.ground(x, z); if (y === null || Math.abs(y - p.y) > 3) continue; const m = mesh('spike', k % 2 ? '#e4faff' : '#8fdcff', 1, 1); m.position.set(x, y - .1, z); m.rotation.set(Math.cos(b) * .45, 0, -Math.sin(b) * .45); G.fx.push({ m, r: .55 + R() * .35, l: .6, L: .6, pop: 1 }); }
      for (const f of G.foes.slice()) { const x = f.x - p.x, z = f.z - p.z, l = Math.hypot(x, z), o = Math.atan2(x, z) - a; if (!f.dead && l < r + f.d.r && (l < f.d.r + .8 || Math.abs(Math.atan2(Math.sin(o), Math.cos(o))) < w.wide + f.d.r / l)) { done.push(f); Fx.many(4, () => Fx.puff(f.x, f.y + .6 * f.sc, f.z, { v: [Fx.any(3), 1.5 + R() * 2, Fx.any(3)], s: .3, e: .08, l: .45, c: '#ffffff', c2: '#7fdcff', k: 1, add: 1, g: 6 })); hurt(f, d, p, 1); } }
      Fx.many(26, () => { const b = a + (R() - .5) * 2 * w.wide, v = r * (1.6 + R() * 1.6); Fx.puff(p.x + Math.sin(b) * .7, p.y + 1, p.z + Math.cos(b) * .7, { v: [Math.sin(b) * v, Fx.any(.7), Math.cos(b) * v], s: .6, e: 2.2, l: .4 + R() * .2, c: '#d8f6ff', c2: '#5cc4f4', a: .5, d: 2.2 }); });
      Fx.many(20, () => { const b = a + (R() - .5) * 2 * w.wide, v = r * (1.8 + R() * 1.8); Fx.puff(p.x + Math.sin(b) * .7, p.y + 1, p.z + Math.cos(b) * .7, { v: [Math.sin(b) * v, .5 + R(), Math.cos(b) * v], s: .24, e: .08, l: .5 + R() * .3, c: '#ffffff', c2: '#7fdcff', k: 1, add: 1, d: 1.8, g: 3 }); });
    }
    snd('shotfrost', p.x, p.z); return true;
  },
  mine(p, w, d, ar, multi) {
    if (!near(p.x, p.z, 16)) return false; const mine = G.shots.filter(s => s.mine === p.i && !s.end), over = mine.length + 1 + multi - (w.max + multi * 3); for (let i = 0; i < over; i++) if (mine[i]) mine[i].l = 0; /* too many: the oldest go off */
    for (let i = 0; i <= multi; i++) {
      const a = p.dir + PI + (multi ? (i / multi - .5) * 2.4 : 0), o = 1 + (i ? .9 : 0), x = p.x + Math.sin(a) * o, z = p.z + Math.cos(a) * o, y = map.ground(x, z); if (y === null) continue; const m = Fx.prop('mine', 1), r = w.r * ar; m.position.set(x, y + .7, z);
      G.shots.push({ m, mine: p.i, l: 9, t: 0, step(s, dt, q) {
        s.l -= dt; s.t += dt; q.y = y + Math.max(0, .7 - s.t * s.t * 14); m.scale.setScalar(1 + Math.max(0, Math.sin(s.t * 9)) * .07); Fx.many(dt * 16, () => Fx.puff(x, q.y + .45, z + .05, { v: [Fx.any(1), 1.4 + R(), Fx.any(1)], s: .16, e: .05, l: .22, c: '#ffd070', c2: '#ff7a2a', k: 1, add: 1 }));
        if (s.l > 0 && (s.t < .3 || !near(x, z, 1.35))) return; s.end = 1; ring(x, z, r, '#ffb070', .35, y); Fx.explode(x, y, z, r * .8); arm = 'mine'; area(x, z, r, d, p); arm = null; snd('bang', x, z);
      } });
    }
    snd('shotmine', p.x, p.z); return true;
  }
};
function fire(p, dt) {
  const rate = 1 + .01 * st(p, 'rate'), area0 = st(p, 'area'), multi0 = st(p, 'multi');
  for (const id in p.w) { arm = id;
    const w = WEAPONS[id], u = p.u[id] || {}, d = w.d * (1 + .01 * (u.dmg || 0)), ar = 1 + .01 * (area0 + (u.area || 0)), multi = multi0 + (u.multi || 0); let t = (p.cd[id] ?? .3) - dt * rate * (1 + .01 * (u.rate || 0));
    if (id === 'axe') { const n = 2 + multi, r = 3.1 * ar; while (p.orb.length < n) { const m = Fx.prop('axe', 1.15); m.arc = Fx.arc(); p.orb.push(m); } p.orb.forEach((m, i) => { const a = now * 3.3 + i / n * 2 * PI; m.position.set(p.x + Math.cos(a) * r, p.y + .95, p.z + Math.sin(a) * r); m.rotation.set(.25, -a - now * 15, .12); m.arc.position.set(p.x, p.y + .95, p.z); m.arc.scale.setScalar(r); m.arc.rotation.y = -a; }); if (t <= 0) { t = w.cd; for (const m of p.orb) area(m.position.x, m.position.z, .75, d, p); } }
    else if (id === 'spore') { const r = w.r * ar; p.cloud ||= mesh('wave', '#a8e878'); Fx.many(dt * 34, () => { const a = R() * 6.28, q = Math.sqrt(R()) * r; Fx.puff(p.x + Math.cos(a) * q, p.y + .2 + R() * .5, p.z + Math.sin(a) * q, { v: [-Math.sin(a) * 1.6, .35 + R() * .5, Math.cos(a) * 1.6], s: .8, e: 2.1, l: 1 + R() * .7, c: '#9fd66a', c2: '#5f9a58', a: .3, d: .5 }); }); Fx.many(dt * 22, () => { const a = R() * 6.28, q = Math.sqrt(R()) * r; Fx.puff(p.x + Math.cos(a) * q, p.y + .2, p.z + Math.sin(a) * q, { v: [Fx.any(.5), .8 + R(), Fx.any(.5)], s: .26, e: .1, l: 1.1, c: '#eaffa0', k: 1, add: 1 }); }); for (const q of G.players) if (q !== p && up(q)) healLine(p, q, w, dt); p.cloud.position.set(p.x, p.y + .12, p.z); p.cloud.scale.setScalar(r * (1 + Math.sin(now * 5) * .03)); if (t <= 0) { t = w.cd; area(p.x, p.z, r, d, p); if (G.mode !== 'guest') for (const q of G.players) if (up(q) && Math.hypot(q.x - p.x, q.z - p.z) < w.line) heal(q, w.heal * (q === p ? .6 : 1) * ar, 'spore'); } }
    else if (MORE[id]) { if (t <= 0) t = MORE[id](p, w, d, ar, multi) ? w.cd : .1; }
    else if (t <= 0) {
      const f = near(p.x, p.z, 20); if (!f) t = .1; else {
        t = w.cd; const y = p.y + 1, a = Math.atan2(f.x - p.x, f.z - p.z); p.look = a;
        const mx = p.x + Math.sin(a) * .9, mz = p.z + Math.cos(a) * .9;
        if (id === 'storm') { const pts = [V(mx, y + .5, mz)]; let e = f; const done = []; for (let i = 0; i < 4 + multi && e; i++) { pts.push(V(e.x, e.y + .6 * e.sc, e.z)); done.push(e); hurt(e, d, p); e = near(e.x, e.z, 6 * ar, done); } Fx.puff(mx, y + .5, mz, { s: 1.5, e: .4, l: .16, c: '#d8ccff', k: 1, add: 1 }); Fx.lightning(pts); snd('zap', p.x, p.z); }
        else if (id === 'cannon') { for (const { f, off } of volley(p, 20, 1 + multi)) { const m = Fx.prop('bomb', 1), b = Math.atan2(f.x - p.x, f.z - p.z) + off * .16, D = Math.hypot(f.x - p.x, f.z - p.z) || 1; m.position.set(p.x + Math.sin(b) * .9, y, p.z + Math.cos(b) * .9); G.shots.push({ m, p, d, bomb: 1, r: w.r * ar, vx: Math.sin(b) * w.v, vz: Math.cos(b) * w.v, vy: (f.y + .5 * f.sc - y) / (D / w.v), l: 1.1 }); } Fx.puff(mx, y + .1, mz, { s: 1.9, e: .7, l: .1, c: '#fff0c0', k: 1, add: 1 }); Fx.many(5, () => Fx.puff(mx, y + .1, mz, { v: [Math.sin(a) * 5 + Fx.any(1.2), 1 + R(), Math.cos(a) * 5 + Fx.any(1.2)], s: .45, e: 1.5, l: .5 + R() * .4, c: '#d8d0cc', c2: '#8a8488', a: .5, d: 3 })); Fx.sparks(mx, y, mz, 5, '#ffe0a0', 5); Fx.flash(mx, y, mz, '#ffb060', 1.6, .1); snd('boomer', p.x, p.z); }
        else { const n = (w.multi || 1) + multi; for (const [i, { f, off }] of volley(p, 20, n).entries()) { const dist = Math.hypot(f.x - p.x, f.z - p.z) || 1, b = w.home ? a + (i - (n - 1) / 2) * .7 : Math.atan2(f.x - p.x, f.z - p.z) + off * .16, kind = w.toss ? 'rock' : w.roll ? 'log' : w.home ? 'bee' : w.slow ? 'harpoon' : 'arrow', m = Fx.prop(kind, { log: .95, bee: 1.25, harpoon: 1.1, arrow: 1.15, rock: .62 }[kind]); if (w.roll) m.scale.x = ar; if (w.slow) { m.bub = Fx.prop('bubble', w.s * ar * 1.7); m.bub.position.set(p.x, y, p.z); } m.position.set(p.x, y, p.z); m.rotation.set(0, b, 0); G.shots.push({ m, p, w, id, d, aim: f, kind, yaw: b, vx: Math.sin(b) * w.v, vz: Math.cos(b) * w.v, vy: (f.y + .5 * f.sc - y) / (dist / w.v) + (w.toss || 0) * dist / w.v / 2, l: w.home ? 2.6 : 1.5, n: w.pierce || 1, hit: [], rr: w.roll ? 1.1 * ar : w.s * (w.slow ? ar : 1) + .15 }); } snd('shot' + id, p.x, p.z); }
      }
    }
    p.cd[id] = t;
  } arm = null;
}
/* splinters and dust where a rock hits */
function chips(x, y, z) { Fx.dust(x, y, z, 4, 2.4, '#b9bccb', .5); Fx.many(8, () => Fx.puff(x, y, z, { v: [Fx.any(4.5), 1.5 + R() * 4, Fx.any(4.5)], s: .17, e: .1, l: .35 + R() * .25, c: '#8b8fa6', c2: '#5e6278', g: 16 })); snd('knock', x, z); }
function moveShots(dt) {
  for (const s of G.shots) {
    if (s.step) { s.step(s, dt, s.m.position); continue; } const q = s.m.position; if (s.bomb) {
      s.l -= dt; let end = s.l <= 0; for (let k = 0; k < 2 && !end; k++) { q.x += s.vx * dt / 2; q.y += s.vy * dt / 2; q.z += s.vz * dt / 2; const g = map.ground(q.x, q.z); end = g === null || q.y < g - .5 || G.foes.some(f => !f.dead && Math.hypot(f.x - q.x, f.z - q.z) < f.d.r + .4 && Math.abs(f.y + .5 * f.sc - q.y) < f.sc * .8 + .5); }
      s.m.rotation.x += dt * 14; Fx.many(dt * 70, () => Fx.puff(q.x - s.vx * R() * .02, q.y, q.z - s.vz * R() * .02, { v: [Fx.any(.4), .4, Fx.any(.4)], s: .4, e: 1.1, l: .45, c: '#cfc8c6', c2: '#8a8488', a: .4, d: 1 })); Fx.many(dt * 40, () => Fx.puff(q.x - s.vx * .012, q.y, q.z - s.vz * .012, { s: .75, e: .2, l: .12, c: '#ffb050', k: 1, add: 1, a: .7 }));
      if (end) { s.end = 1; const y1 = map.ground(q.x, q.z) ?? q.y; ring(q.x, q.z, s.r, '#ffb070', .35, y1); Fx.explode(q.x, Math.max(y1, q.y - .5), q.z, s.r); arm = 'cannon'; area(q.x, q.z, s.r, s.d, s.p); arm = null; snd('bang', q.x, q.z); } continue; }
    s.l -= dt; if (s.l <= 0) s.end = 1; if (s.w.home) { /* each bee keeps its own enemy and looks for a free one when that is gone */ if (!s.aim || s.aim.dead || !G.foes.includes(s.aim)) s.aim = near(q.x, q.z, 14, G.shots.filter(o => o !== s && !o.end && o.w?.home).map(o => o.aim)) || near(q.x, q.z, 14); const f = s.aim; if (f) { const dx = f.x - q.x, dy = f.y + .5 - q.y, dz = f.z - q.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 7); s.vx += (dx / l * s.w.v - s.vx) * k; s.vy += (dy / l * s.w.v - s.vy) * k; s.vz += (dz / l * s.w.v - s.vz) * k; } }
    q.x += s.vx * dt; q.z += s.vz * dt; q.y += s.vy * dt; if (s.w.roll) { const g = map.ground(q.x, q.z); if (g === null) s.end = 1; else q.y += (g + .5 - q.y) * Math.min(1, dt * 14); s.m.rotation.x += dt * s.w.v / .5; Fx.many(dt * 34, () => Fx.dust(q.x + Fx.any(1) * Math.cos(s.yaw), q.y - .5, q.z - Fx.any(1) * Math.sin(s.yaw), 1, 1.2)); }
    else if (s.w.toss) { s.vy -= s.w.toss * dt; s.m.rotation.x += dt * 11; s.m.rotation.z += dt * 5; const g = map.ground(q.x, q.z); Fx.many(dt * 26, () => Fx.puff(q.x, q.y, q.z, { v: [0, .2, 0], s: .34, e: .12, l: .28, c: '#d5d9e4', a: .35 })); if (g === null || q.y < g + .12) { s.end = 1; if (g !== null) chips(q.x, g + .15, q.z); } }
    else { if (s.w.home) { s.yaw = Math.atan2(s.vx, s.vz); s.m.rotation.z = Math.sin(now * 38 + s.vx) * .22; q.y += Math.sin(now * 17 + s.rr * 40 + s.l) * dt * .8; } s.m.rotation.y = s.yaw; s.m.rotation.x = -Math.atan2(s.vy, Math.hypot(s.vx, s.vz)); if (s.m.bub) { const k = s.rr * 1.7, o = Math.sin(now * 15) * .07; s.m.bub.position.copy(q); s.m.bub.scale.set(k * (1 + o), k * (1 - o), k); Fx.many(dt * 26, () => Fx.puff(q.x, q.y, q.z, { v: [Fx.any(.6), .4, Fx.any(.6)], s: .22, e: .1, l: .5, c: '#c8f6ff', k: 1, add: 1, a: .7 })); } else if (!s.w.home) Fx.many(dt * 55, () => Fx.puff(q.x - s.vx * .02, q.y, q.z - s.vz * .02, { s: .3, e: .08, l: .2, c: '#ffe2a8', k: 1, add: 1, a: .45 })); }
    for (const f of G.foes) if (!f.dead && !s.hit.includes(f) && Math.abs(f.y + .5 * f.sc - q.y) < 1.3 * f.sc + .5 && Math.hypot(f.x - q.x, f.z - q.z) < f.d.r + s.rr) { s.hit.push(f); arm = s.id; hurt(f, s.d, s.p, s.w.slow); arm = null; if (s.w.slow) Fx.many(6, () => Fx.puff(q.x, q.y, q.z, { v: [Fx.any(4), 1 + R() * 3, Fx.any(4)], s: .3, e: .12, l: .4, c: '#d6fbff', k: 1, add: 1, g: 9 })); else if (s.w.roll) Fx.dust(f.x, f.y, f.z, 3, 3); if (--s.n <= 0) { s.end = 1; if (s.w.toss) chips(q.x, q.y, q.z); break; } if (s.w.toss) { chips(q.x, q.y, q.z); const e = near(q.x, q.z, 8, s.hit); if (!e) { s.end = 1; break; } const dx = e.x - q.x, dz = e.z - q.z, l = Math.hypot(dx, dz) || 1, T = Math.max(.28, l / (s.w.v * .75)); s.vx = dx / T; s.vz = dz / T; s.vy = (e.y + .5 * e.sc - q.y) / T + s.w.toss * T / 2; s.l = 1.5; break; } }
  }
}

/* ---------- co-op ---------- */
function blasts() { if (G.boomN === G.boomSeen) return; G.boomSeen = G.boomN; const b = G.booms[G.booms.length - 1]; if (!b) return; const [x, z] = b, y = map.ground(x, z) ?? 0, d = DROPS[1]; ring(x, z, d.r, '#ff8a3c', .6); ring(x, z, d.r * .7, '#ffe08a', .5); Fx.explode(x, y, z, 7); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, u = x + Math.cos(a) * d.r * .62, w = z + Math.sin(a) * d.r * .62; Fx.explode(u, map.ground(u, w) ?? y, w, 3.2); } snd('blast', x, z); G.shake = .5; }
/* the healing line from the owner of the spore cloud to the partner: light that flows in an arc, brighter while it heals */
function healLine(p, q, w, dt) {
  const l = Math.hypot(q.x - p.x, q.z - p.z); if (l > w.line || l < 1) return; const need = q.hp < maxHp(q) - .5, h = 1 + Math.min(2.4, l * .11), at = u => [p.x + (q.x - p.x) * u + Math.sin(u * 9 - now * 5) * .16 * Math.sin(u * PI), p.y + 1.1 + (q.y - p.y) * u + Math.sin(u * PI) * h, p.z + (q.z - p.z) * u + Math.cos(u * 9 - now * 5) * .16 * Math.sin(u * PI)];
  const N = 14, o = (p.line ||= [])[q.i] ||= { t: 0, l: Array.from({ length: N * 2 }, (_, i) => mesh('y', i < N ? '#f2ffe0' : '#6dff7a', i < N ? .95 : .3)) }, L = o.l; o.t = now; let a = V(...at(0)); for (let i = 0; i < N; i++) { const b = V(...at((i + 1) / N)), w = need ? 1 + Math.sin(now * 12 - i) * .18 : .45; span(L[i], a, b, .035 * w); span(L[i + N], a, b, .11 * w); L[i].visible = L[i + N].visible = true; a = b; }
  const n = Math.max(3, Math.round(l / 3)), run = now * (need ? 1.6 : .5) % 1; for (let i = 0; i < n; i++) { const [x, y, z] = at((i + run) / n); Fx.puff(x, y, z, { s: need ? .8 : .4, e: .3, l: .08, c: '#a8ff9c', k: 1, add: 1, a: need ? .9 : .4 }); }
  if (need) Fx.many(dt * 26, () => { const [x, y, z] = at(R()); Fx.puff(x, y, z, { v: [Fx.any(.5), .5, Fx.any(.5)], s: .3, e: .05, l: .5, c: '#e6ffb0', k: 1, add: 1 }); });
}
/* A hero is hurt, on every screen: the number, a red flash of the body, a jolt and red splinters. For the own hero also a shake, a red screen edge and an arc that points to the attacker. */
let painDirs = []; function painHit(p, d) {
  const k = clamp(d / maxHp(p) * 4, .3, 1), own = p === me; p.painT = .32; if (Math.hypot(p.x - me.x, p.z - me.z) > 45) return;
  G.nums.push({ hit: 3, own, x: p.x, y: p.y + 2.2, z: p.z, t: '-' + Math.max(1, Math.round(d)), l: own ? 1 : .8, L: own ? 1 : .8, side: R() * 2 - 1 });
  Fx.puff(p.x, p.y + 1, p.z, { s: 2.6, e: .8, l: .14, c: '#ff5a5a', k: 1, add: 1 }); Fx.many(8 + 14 * k, () => { const a = R() * 6.28, v = 3 + R() * 6; Fx.puff(p.x, p.y + .9, p.z, { v: [Math.cos(a) * v, 2 + R() * 4, Math.sin(a) * v], s: .36, e: .1, l: .4 + R() * .25, c: '#ff3b4a', c2: '#8a0a1c', k: 1, g: 14, d: 1 }); }); ring(p.x, p.z, 1.6 + k, '#ff3b4a', .3, p.y);
  if (!own) return; hitT = Math.max(hitT, .35 + .65 * k); if (!calm) G.shake = Math.max(G.shake, .28 + .3 * k); let f = null, l = 16; for (const q of G.foes) { if (q.dead || q.d.core) continue; const e = Math.hypot(q.x - p.x, q.z - p.z) - q.d.r; if (e < l) { l = e; f = q; } } if (f) painDirs.push({ a: Math.atan2(f.x - p.x, f.z - p.z), l: 1, k });
}
/* the red flash and the jolt. The materials belong to this hero alone, because each hero is there once. */
function painLook(p, dt) {
  if (!(p.painT > 0) && !p.red) return; p.painT = Math.max(0, (p.painT || 0) - dt); const u = p.painT / .32, on = u > 0; p.red ||= [...new Set((() => { const l = []; p.r.root.traverse(o => { if (o.material?.color) l.push(o.material); }); return l; })())].map(m => [m, m.color.clone()]);
  for (const [m, c] of p.red) { m.color.copy(c); if (on) { m.color.r = c.r * (1 + 1.2 * u); m.color.g = c.g * (1 - .85 * u); m.color.b = c.b * (1 - .8 * u); } } const s = calm ? 0 : Math.sin(u * PI) * .2; p.r.root.scale.set(1.1 * (1 + s), 1.1 * (1 - s), 1.1 * (1 + s)); if (!on) p.red = null;
}
function painArcs(dt) {
  painDirs = painDirs.filter(q => (q.l -= dt * 1.1) > 0).slice(-4); const r = Math.min(vw, vh) * .3; for (const q of painDirs) { const a = yaw + PI - q.a - PI / 2, w = .3 + .16 * q.k; fxc.save(); fxc.translate(vw / 2, vh / 2); fxc.globalAlpha = clamp(q.l * 1.6, 0, .95); fxc.beginPath(); fxc.arc(0, 0, r, a - w, a + w); fxc.lineTo(Math.cos(a) * (r + 40), Math.sin(a) * (r + 40)); fxc.closePath(); fxc.lineJoin = 'round'; fxc.lineWidth = 5; fxc.strokeStyle = '#3a0510'; fxc.stroke(); fxc.fillStyle = '#ff2d45'; fxc.fill(); fxc.restore(); }
}
/* green numbers and sparks whenever a hero gets health back, whatever it comes from */
function healMarks(dt) {
  for (const p of G.players) { for (const o of p.line || []) if (o && now - o.t > .06) for (const m of o.l) m.visible = false;
    const d = p.hp - (p.hpSeen ?? p.hp); p.hpSeen = p.hp; if (d < -.5) painHit(p, -d); painLook(p, dt); p.healT = Math.max(0, (p.healT || 0) - dt); p.glow = Math.max(0, (p.glow || 0) - dt); if (!up(p)) { p.heal = 0; continue; } if (d > 0) p.heal = (p.heal || 0) + d;
    if (p.heal >= 1 && !p.healT) { const n = Math.floor(p.heal); p.heal -= n; p.healT = .7; p.glow = .8; if (Math.hypot(p.x - me.x, p.z - me.z) < 45) { G.nums.push({ x: p.x + Fx.any(.4), y: p.y + 2.3, z: p.z, t: '+' + n, c: '#8dff8a', l: 1 }); Fx.many(Math.min(22, 7 + n), () => { const a = R() * 6.28; Fx.puff(p.x + Math.cos(a) * .6, p.y + .2 + R() * .7, p.z + Math.sin(a) * .6, { v: [Math.cos(a) * .3, 1.4 + R() * 1.4, Math.sin(a) * .3], s: .3, e: .08, l: .8, c: '#a8ff9c', k: 1, add: 1 }); }); } if (p === me) snd('heal'); }
  }
}
/* golden chests: runes on the ground, light that spirals up, and a chest that lifts off while the plates are held */
let runes = null, openSeen = 0; const CHEST_TIME = () => G.mode === 'solo' ? 3 : 2.5;
function runePic() { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.translate(256, 256); x.strokeStyle = x.fillStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 12; const arc = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }; arc(238, 7); arc(196, 3); arc(92, 4); x.lineWidth = 4; for (const o of [0, PI / 3]) { x.beginPath(); for (let i = 0; i < 3; i++) x.lineTo(Math.cos(o + i * 2 * PI / 3) * 194, Math.sin(o + i * 2 * PI / 3) * 194); x.closePath(); x.stroke(); } for (let i = 0; i < 16; i++) { x.save(); x.rotate(i * PI / 8); x.translate(0, -217); x.lineWidth = 4; x.beginPath(); for (let k = 0; k < 4; k++) x.lineTo((hash(i, k * 7 + 3) - .5) * 26, (k / 3 - .5) * 28); if (i % 2) { x.moveTo(-9, 0); x.lineTo(9, 0); } x.stroke(); x.restore(); } return new THREE.CanvasTexture(c); }
function chestMagic(dt) {
  if (!runes) { const t = runePic(), g = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), m = c => { const q = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, side: THREE.DoubleSide })); q.visible = false; world.add(q); return q; }; runes = [m('#ffd24a'), m('#c58bff'), m('#fff0b0')]; }
  const need = CHEST_TIME(); let live = null; map.peaks.forEach((c, i) => {
    const open = !!(G.open & 1 << i), u = open ? 0 : clamp((c.hold || 0) / need, 0, 1), y0 = c.t.y, near = Math.hypot(c.t.x - me.x, c.t.z - me.z) < 60; c.lift = (c.lift || 0) + ((open ? 0 : u * 1.15) - (c.lift || 0)) * Math.min(1, dt * (open ? 14 : 7)); c.box.root.position.y = y0 + c.lift + (u > .05 ? Math.sin(now * 23) * .03 * u : 0); c.box.root.rotation.z = u > .3 ? Math.sin(now * 31) * .045 * u : 0;
    if (open && !(openSeen & 1 << i)) { openSeen |= 1 << i; if (near) { G.shake = Math.max(G.shake, .3); snd('royal'); ring(c.t.x, c.t.z, 10, '#ffd24a', .8); ring(c.t.x, c.t.z, 6, '#c58bff', .6); Fx.flash(c.t.x, y0 + 2, c.t.z, '#ffd86a', 4, .5); Fx.many(110, () => { const a = R() * 6.28, r = R() * 1.2, v = 2 + R() * 5; Fx.puff(c.t.x + Math.cos(a) * r, y0 + 1 + R(), c.t.z + Math.sin(a) * r, { v: [Math.cos(a) * v, 5 + R() * 9, Math.sin(a) * v], s: .5, e: .1, l: 1 + R() * .7, c: R() < .7 ? '#ffd86a' : '#d8a8ff', k: 1, add: 1, g: 9 }); }); } }
    if (!open && near && (u > 0 || c.on)) live = { c, u, y0 };
  });
  runes.forEach((r, i) => { if (!live) { r.visible = false; return; } const { c, u, y0 } = live; r.visible = true; r.position.set(c.t.x, y0 + [.22, .3 + u * 1.2, .26 + u * 2.6][i], c.t.z); r.rotation.y = now * [.5, -1.3, 2][i] * (1 + u); r.scale.setScalar([4.6, 2.5, 1.5][i] * (i ? .6 + u * .5 : 1)); r.material.opacity = [.3 + u * .65, u * .9, u * .8][i]; });
  if (!live) return; const { c, u, y0 } = live, { x, z } = c.t; if (u > .02 && !(now - (c.hum || 0) < .17)) { c.hum = now; snd('charge', null, null, u); }
  Fx.many(dt * (24 + 150 * u), () => { const k = Math.floor(R() * 3), h = R(), a = now * (2.5 + u * 4) + k * 2.094 + h * 5, r = 3.1 * (1 - h * .75); Fx.puff(x + Math.cos(a) * r, y0 + .3 + h * (1.2 + u * 3.4), z + Math.sin(a) * r, { v: [-Math.sin(a) * 1.6, .9, Math.cos(a) * 1.6], s: .34, e: .07, l: .5, c: k ? '#ffd86a' : '#cf9bff', k: 1, add: 1 }); });
  for (const p of G.players) { if (!up(p) || !plateOf(c, p)) continue; const px = x + 3.4 * plateOf(c, p); Fx.many(dt * 46, () => { const h = R(); Fx.puff(px + (x - px) * h, y0 + .3 + Math.sin(h * PI) * .9 + h * (.7 + c.lift), z + Fx.any(.18), { v: [(x - px) * .8, .3, 0], s: .4, e: .12, l: .3, c: '#fff0b0', k: 1, add: 1, a: .8 }); }); }
}
/* -1 or 1: the plate of a golden chest that this hero stands on */
const plateOf = (c, p) => !up(p) ? 0 : Math.hypot(p.x - c.t.x + 3.4, p.z - c.t.z) < 1.7 ? -1 : Math.hypot(p.x - c.t.x - 3.4, p.z - c.t.z) < 1.7 ? 1 : 0;
function coop(dt) {
  const host = G.mode !== 'guest', pairs = []; for (const a of G.players) { const b = nearTo(a, 15).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0]; if (b && !pairs.some(([p, q]) => (p === a && q === b) || (p === b && q === a))) pairs.push([a, b]); }
  G.tether -= dt; const hot = G.tether <= 0; if (hot) G.tether = .2; beams.forEach((m, i) => { m.visible = i < pairs.length * 2; });
  pairs.forEach(([a, b], i) => { const l = Math.hypot(a.x - b.x, a.z - b.z); if (l <= 1.5) { beams[i * 2].visible = beams[i * 2 + 1].visible = false; return; } const A = V(a.x, a.y + 1, a.z), Z = V(b.x, b.y + 1, b.z), w = 1 - l / 22; span(beams[i * 2], A, Z, .05 * w); span(beams[i * 2 + 1], A, Z, (.15 + Math.sin(now * 14) * .03) * w); Fx.many(dt * 40, () => { const u = R(); Fx.puff(A.x + (Z.x - A.x) * u, A.y + (Z.y - A.y) * u, A.z + (Z.z - A.z) * u, { v: [Fx.any(1), Fx.any(1), Fx.any(1)], s: .42, e: .1, l: .35, c: '#b8fff0', k: 1, add: 1, a: .8 }); }); if (!hot) return; const dx = b.x - a.x, dz = b.z - a.z; for (const f of G.foes.slice()) { const u = clamp(((f.x - a.x) * dx + (f.z - a.z) * dz) / (l * l), 0, 1); if (Math.hypot(f.x - a.x - dx * u, f.z - a.z - dz * u) < f.d.r + .35) { src = 'beam'; hurt(f, 3.5 + G.lvl * .5, null, 0, u < .5 ? a : b); src = ''; } } });
  if (host) for (const p of G.players) if (p.down) { const L = nearTo({ ...p, down: false, hp: 1 }, 2.6).filter(q => q !== p && reviving(q)), q = L.find(q => !q.mv) || L[0], old = p.rev; /* every helper adds their own speed */ p.helpers = L.length; p.rev = clamp(old + (q ? L.reduce((s, h) => s + (h.mv ? dt * .4 : dt), 0) : -dt * .5), 0, 3); /* effort: progress times helpers, so the health depends on how many helped for how long */ p.effort = p.rev > old ? (old ? p.effort || 0 : 0) + (p.rev - old) * L.length : old ? (p.effort || 0) * p.rev / old : 0; if (p.rev >= 3) { p.wasDown = false; logged('up', p.i, +(p.effort / 3).toFixed(1), Math.round(G.t - (p.downAt ?? G.t))); p.down = false; p.rev = 0; p.helpers = 0; p.hp = maxHp(p) * Math.min(1, .25 + .25 * p.effort / 3); p.effort = 0; p.inv = 2; G.waves.push([p.x, p.z]); G.waveN++; area(p.x, p.z, 8, 70, null, q); } }
  if (G.waveN !== G.waveSeen) { G.waveSeen = G.waveN; const w = G.waves[G.waves.length - 1]; if (w) { ring(w[0], w[1], 8, '#7dffe0', .7); const y = map.ground(w[0], w[1]) ?? 0; Fx.flash(w[0], y + 2, w[1], '#7dffe0', 2.5, .5); Fx.many(40, () => { const a = R() * 6.28; Fx.puff(w[0] + Math.cos(a), y + .3, w[1] + Math.sin(a), { v: [Math.cos(a) * 6, 2 + R() * 5, Math.sin(a) * 6], s: .5, e: .1, l: .9, c: '#c8fff2', k: 1, add: 1, d: 1.5 }); }); } snd('rev'); say('Back on your feet'); }
  map.peaks.forEach((c, i) => { map.spots.beams[i].visible = !(G.open & 1 << i); c.on = G.open & 1 << i ? 0 : new Set(G.players.map(p => plateOf(c, p)).filter(Boolean)).size; if (G.open & 1 << i || !host) return; const { x, z } = c.t, on = p => plateOf(c, p); const solo = G.mode === 'solo'; /* alone, one plate is enough but takes longer */ if (solo ? on(me) : c.on > 1) { c.hold = (c.hold || 0) + dt; if (c.hold >= CHEST_TIME()) { if (solo) say('The golden chest is open. Full health and an upgrade.'); G.open |= 1 << i; ring(x, z, 9, '#ffd24a', .8); for (const p of G.players) { heal(p, maxHp(p), 'golden chest'); } G.bonus++; grant(2); } } else c.hold = Math.max(0, (c.hold || 0) - dt * 2); });
}
/* what a card is worth next to a common one: its rarity, and inside the rarity a high roll costs up to 15% more and a low one up to 15% less. A new weapon counts like a good rare card. */
let shopLvl = 1;
const valueOf = c => { if (!c || c.heal) return 1; if (c.t === 'w') return 2; const r = c.r || 0; if (c.t === 'u') return RARE[r].cost * (.85 + .3 * c.up.reduce((n, [s, v]) => n + v / upMax(s, r, c.up.length > 1), 0) / c.up.length); const [a, b] = STAT_GAIN[c.k][r] || [1, 1], lo = half(c.k, a), hi = half(c.k, b); return RARE[r].cost * (hi > lo ? .85 + .3 * clamp((c.n - lo) / (hi - lo), 0, 1) : 1); };
const chestCost = p => lower(p, chestPrice(p.chests)), full = c => !!c.heal && Math.round(me.hp) >= Math.round(maxHp(me)), purse = p => Math.max(0, Math.floor(p.earn - p.spent)), price = (p, c) => lower(p, priceOf(p.buys, shop && p === me ? shopLvl : G.lvl) * valueOf(c)), pay = (p, c) => { p.spent += price(p, c); p.buys++; }, payChest = p => { p.spent += chestCost(p); p.chests++; };
function startMagnet(i) { if (G.mags & 1 << i || !map.places.magnet[i]) return; G.mags |= 1 << i; G.pulls[i] = MAGNET.time; }
function placeStep(dt) {
  const host = G.mode !== 'guest', P = map.places, min = G.t / 60;
  if (!me.down) {
    P.chest.forEach((c, i) => { if (G.chests & 1 << i) return; const l = Math.hypot(c.x - me.x, c.z - me.z); if (l < 26 && R() < dt * 2.2) Fx.puff(c.x + (R() - .5) * 1.7, c.t.y + .5 + R() * .9, c.z + (R() - .5) * 1.7, { v: [0, .35, 0], s: .1, e: .42, l: .55, c: '#fff3b8', c2: '#ffc93d', k: 1, add: 1 }); });
    shopNear = P.shop.find(c => Math.hypot(c.x - me.x, c.z - me.z) < 4.2) || null;
  } else shopNear = null;
  useAt = useTarget();
  if (host) {
    for (const bot of G.players) if (bot.kind === 'bot' && up(bot) && P.shop.some(c => Math.hypot(c.x - bot.x, c.z - bot.z) < 12) && purse(bot) >= price(bot)) { const c = roll(bot).find(c => purse(bot) >= price(bot, c)); if (c) { pay(bot, c); take(bot, c); } }
    P.shrine.forEach((c, i) => { if (G.shrines & 1 << i) return; const n = shrineTeam(c).length, was = G.charge[i]; if (n && !G.woken[i]) { G.woken[i] = 1; for (let k = 0; k < few(7 + min * 2); k++) { const a = R() * 6.28; addFoe(pickFoe(min), c.x + Math.cos(a) * 15, c.z + Math.sin(a) * 15); } } G.charge[i] = clamp(was + (n ? dt * n : -dt * .4), 0, SHRINE_TIME); if (G.charge[i] >= SHRINE_TIME) { G.shrines |= 1 << i; G.bonus++; for (const p of G.players) p.pts += 100; say('Shrine complete. Everyone gets an upgrade.'); ring(c.x, c.z, 9, '#7dffe0', .8); grant(1); } });
  }
  if (G.cleared !== G.clearSeen) { const d = G.cleared & ~G.clearSeen; G.clearSeen = G.cleared; P.nest.forEach((c, i) => { if (!(d & 1 << i)) return; if (Math.hypot(c.x - me.x, c.z - me.z) < 90) say('Nest destroyed, bonus coins earned. The arrow leads to the next one.'); ring(c.x, c.z, 9, '#ffd24a', .8); snd('clear'); }); }
  if (G.mags !== G.magSeen) { const d = G.mags & ~G.magSeen; G.magSeen = G.mags; P.magnet.forEach((c, i) => { if (!(d & 1 << i)) return; say(Math.hypot(c.x - me.x, c.z - me.z) < 30 ? `All XP flies here for ${MAGNET.time} seconds. Stay close.` : 'A partner started a suction machine.'); ring(c.x, c.z, 9, '#c58bff', .8); snd('magnet'); }); }
  if (G.shrines !== G.shrineSeen) { const d = G.shrines & ~G.shrineSeen; G.shrineSeen = G.shrines; P.shrine.forEach((c, i) => { if (d & 1 << i) { ring(c.x, c.z, 8, '#7dffe0', .8); Fx.flash(c.x, c.t.y + 2, c.z, '#7dffe0', 2.5, .5); } }); }
}
/* the trader's stall uses the card screen */
let shop = null;
const SAY = { hello: ['Fresh goods, fair prices!', 'You look like you need a good deal.', 'The monsters pay worse than you do.', 'Look around, but do not touch the soup.'], sold: ['A fine choice!', 'You will not regret it.', 'Pleasure doing business.'], poor: ['Come back with more coins.', 'Monsters that fall near you drop coins.'], fresh: ['Straight from the back of the cart!', 'Something else, then?'] };
let traderSays = ''; const speak = k => { const l = SAY[k]; traderSays = l[Math.floor(R() * l.length)]; };
const RESTOCK = 40, swapPrice = c => lower(me, 10 + 10 * (c.swaps || 0) + .5 * (shopLvl - 1)), stockUp = c => { c.stock = [...roll(me), { t: 's', heal: 1 }]; };
const usable = l => l.filter(q => q.sold || q.t !== 'w' || canArm(me, q.k));
/* the trader opens with E, or with the button on a phone */
/* ---------- E: one key for everything that can be used ---------- */
let shopNear = null, useAt = null, useShown = '';
/* what E would do here. t: words on the button, lack: coins that are missing */
function useTarget() {
  const P = map.places, far = o => Math.hypot(o.x - me.x, o.z - me.z), coins = purse(me); if (!up(me) || G.over) { me.act = ''; return null; }
  const pat = mates().find(m => m.down && far(m) < 2.6);
  if (!pat) me.act = '';
  if (pat) return me.act === 'r' ? null : { k: 'r', t: `Revive ${heroOf(pat.id).name}` };
  const calls = called(); if (calls && far(calls) < POWER.near + 3) return { k: 'pow', t: `Team attack with ${heroOf(calls.id).name}!` }; /* an answer goes before everything else */
  const ch = P.chest.findIndex((c, i) => !(G.chests & 1 << i) && far(c) < 3), cost = chestCost(me); if (ch >= 0) return { k: 'chest', i: ch, t: `Open the chest, ${cost} coins`, lack: Math.max(0, cost - coins) };
  const mg = P.magnet.findIndex((c, i) => !((G.mags | G.askMags) & 1 << i) && far(c) < MAGNET.reach); if (mg >= 0) return { k: 'magnet', i: mg, t: `Start the suction machine, ${lower(me, MAGNET.cost)} coins`, lack: Math.max(0, lower(me, MAGNET.cost) - coins) };
  if (shopNear) return { k: 'shop', t: 'Open the trader' }; const q = G.nut;
  if (q && q.by < 0 && Math.hypot(q.x - me.x, q.z - me.z) < 3.4 && !(G.mode === 'guest' && G.nutAskT > now)) return { k: 'nut', t: 'Carry the giant acorn', warn: 'No attacks while you carry it' };
  if (G.pow >= 1 && together(POWER.near) && !(me.powT > 0)) return { k: 'pow', t: G.players.length > 2 ? 'Team attack, two together' : 'Team attack, both together' };
  if (q && carries(me)) return { k: 'drop', t: 'Put the acorn down' };
  /* the partner is far away: call them, or answer their call on the way */
  const L = mates().filter(m => m.kind === 'net' && up(m)); return G.pow >= 1 && L.length && !(me.powT > 0) ? { k: 'pow', t: calls ? `Join ${heroOf(calls.id).name}’s team attack` : `Call ${L.length > 1 ? 'the others' : heroOf(L[0].id).name} for the team attack` } : null;
}
const canPress = () => G && !G.over && up(me) && !deck && !G.team && !G.hold && $('stop').hidden;
function useIt() {
  if (!canPress()) return; const u = useAt = useTarget(); if (!u) return; if (u.lack) { say(`${u.lack} coins are missing. Monsters drop coins.`); snd('tick'); return; }
  if (u.k === 'shop') openShop(shopNear); else if (u.k === 'chest') unlockChest(u.i); else if (u.k === 'magnet') { me.spent += lower(me, MAGNET.cost); if (G.mode !== 'guest') startMagnet(u.i); else G.askMags |= 1 << u.i; snd('coin'); } else if (u.k === 'pow') pressPower(); else if (u.k === 'nut' || u.k === 'drop') { const on = u.k === 'nut'; if (G.mode === 'guest') { G.nutAsk = [(G.nutAsk?.[0] || 0) + 1, +on]; G.nutAskT = now + .6; } else lift(me, on); snd('tick'); } else { me.act = u.k; snd('tick'); }
}
function unlockChest(i) {
  const c = map.places.chest[i]; payChest(me); G.chests |= 1 << i; G.stash.push(roll(me, 1)); Fx.many(26, () => Fx.puff(c.x, c.t.y + .8, c.z, { v: [Fx.any(3), 3 + R() * 5, Fx.any(3)], s: .4, e: .15, l: .9, c: '#ffd86a', k: 1, add: 1, g: 9 })); snd('chest'); for (const bot of G.players) if (bot.kind === 'bot' && up(bot) && purse(bot) >= chestCost(bot)) { payChest(bot); const c = roll(bot, 1)[0]; if (c) { take(bot, c); showGot(bot, c); } }
}
function drawUse() { const u = canPress() && useAt; $('use').hidden = !u; if (!u) return; const t = u.t + (u.lack ? `. ${u.lack} missing` : ''); const sign = u.warn && banSign(), key = t + (sign ? sign.url.length : ''); if (key === useShown) return; useShown = key; { const s = $('use').lastElementChild; s.textContent = t; if (u.warn) { const w = document.createElement('em'); w.textContent = u.warn; s.append(w); if (sign) { const i = new Image(); i.src = sign.url; i.alt = ''; s.prepend(i); } } } $('use').classList.toggle('poor', !!u.lack); $('use').classList.toggle('warn', !!u.warn); }
$('use').onclick = useIt;
function openShop(c) { shopLvl = G.lvl; /* fixed for this visit, so a price never jumps while you choose */ if (!c.stock || G.t - c.at > RESTOCK) { c.at = G.t; c.swaps = 0; stockUp(c); } c.stock = usable(c.stock); shop = c; deck = c.stock; picked = null; dt0 = performance.now(); document.exitPointerLock?.(); speak(deck.some(q => !q.sold && purse(me) >= price(me, q)) ? 'hello' : 'poor'); snd('shop'); drawDeck(true); }
function buy(i) { const c = deck[i]; if (!c || c.sold || full(c) || purse(me) < price(me, c)) return; pay(me, c); if (c.heal) { if (G.mode === 'guest') G.healed = (G.healed || 0) + 1; heal(me, maxHp(me) * .6, 'soup'); } else { take(me, c); showGot(me, c); c.sold = 1; deck = shop.stock = usable(deck); } speak('sold'); dt0 = performance.now(); snd('coin'); snd('take'); drawDeck(); }
/* new goods at once for a few coins; it costs more each time until the free delivery */
function restock() { const c = shop; if (!c || purse(me) < swapPrice(c)) return; me.spent += swapPrice(c); c.swaps = (c.swaps || 0) + 1; stockUp(c); deck = c.stock = usable(c.stock); picked = null; speak('fresh'); snd('shop'); drawDeck(true); }
function drawStall() { const c = shop; $('stall').hidden = !c; $('cards').classList.toggle('shop', !!c); if (!c) return; const w = Math.max(0, Math.ceil(RESTOCK - (G.t - c.at))); $('stall').innerHTML = `<img src="${icon.trader}" alt=""><div class="says"><b>Trader</b><p>${traderSays}</p></div><div class="till"><span class="coin">${purse(me)}<small> coins</small></span><button class="swap" id="swap"${purse(me) < swapPrice(c) ? ' disabled' : ''}>${mouse ? '<kbd>R</kbd>' : ''}New goods: ${swapPrice(c)} coins</button><small>${w ? `Free delivery in ${w} s` : 'Free delivery on your next visit'}</small></div>`; }
function closeDeck(later) { deck = shop = null; $('cards').hidden = true; if (G.queue.length) return; $('c').focus({ preventScroll: true }); if (!later) grab(); }
/* what I collect adds up in one number over my hero, in the colour of the best crystal. The bar at the top lights up in that colour too. */
function gotXp(i, n = 1, v = GEMS[i][2]) {
  const c = GEMS[i][1], q = G.gain ||= { v: 0, b: 0, i: 0, l: 0, k: 0, t: 0 }; if (q.l <= 0) { q.v = q.b = q.i = 0; q.t = now; } q.v += v * n; q.b += v * n * xpBoost(); q.i = Math.max(q.i, i); q.l = 1.3; q.k = 1; snd('gem', undefined, undefined, i);
  Fx.many(4 + i * 7, () => Fx.puff(me.x + Fx.any(.5), me.y + .6 + R() * .8, me.z + Fx.any(.5), { v: [Fx.any(1.5 + i), 1.5 + R() * (2 + i), Fx.any(1.5 + i)], s: .26 + i * .05, e: .04, l: .5 + i * .12, c, k: 1, add: 1 })); if (i > 1) ring(me.x, me.z, 1.6 + i * .5, c, .4, me.y);
  const b = $('xp'); b.style.setProperty('--c', c); b.classList.remove('hit'); b.offsetWidth; b.classList.add('hit');
}
function drawGain(dt, at) {
  const font = s => fxc.font = `900 ${Math.round(s * (vh < 480 ? .7 : 1))}px "Londrina Solid",Impact,sans-serif`; let n = 0; font(17);
  for (const g of G.gems) { const i = g.v ? gemTier(g.v) : 0; if (!i || n > 14 || Math.hypot(g.x - me.x, g.z - me.z) > 16) continue; const q = at(g.x, (map.ground(g.x, g.z) ?? 0) + 1.35, g.z); if (!q) continue; n++; fxc.strokeText(GEMS[i][2] + ' XP', ...q); fxc.fillStyle = GEMS[i][1]; fxc.fillText(GEMS[i][2] + ' XP', ...q); }
  const g = G.gain; if (!g || g.l <= 0) return; g.l -= dt; g.k = Math.max(0, g.k - dt * 6); const q = at(me.x, me.y + 1.7 + (1.3 - g.l) * .25, me.z), top = at(me.x, me.y + 2.5, me.z); if (!q || !top) return;
  /* beside the hero, on the side without the nest arrow, and always below the banner that shows a new card */
  if (g.on !== g.t) { const w = arrow.visible && at(arrow.position.x, arrow.position.y, arrow.position.z); g.on = g.t; g.side = w && w[0] > q[0] ? -1 : 1; }
  const k = vh < 480 ? .7 : 1, size = 22 + g.i * 6 + g.k * 8, x = q[0] + g.side * 48 * k, y0 = Math.max(q[1], top[1] + (size - 12) * k); fxc.textAlign = g.side > 0 ? 'left' : 'right';
  font(size); fxc.globalAlpha = clamp(g.l * 3, 0, 1); const t = `+${Math.round(g.v)} XP`; fxc.strokeText(t, x, y0); fxc.fillStyle = GEMS[g.i][1]; fxc.fillText(t, x, y0);
  /* a moment later the part that comes from the XP boosts pops up below it */
  const u = (now - g.t - .22) / .16; if (g.b >= .05 && u > 0) { const y = y0 + (28 + g.i * 3) * k, b = `+${g.b < 10 ? +g.b.toFixed(1) : Math.round(g.b)} bonus`; font(20 + g.i * 3 + g.k * 6 + Math.max(0, 1 - Math.abs(u - 1)) * 10); fxc.strokeText(b, x, y); fxc.fillStyle = '#ffd24a'; fxc.fillText(b, x, y); }
  fxc.textAlign = 'center';
  fxc.globalAlpha = 1;
}
function gemStep(dt) {
  G.pulls.forEach((t, i) => { if (t > 0) G.pulls[i] = Math.max(0, t - dt); }); const mags = map.places.magnet.filter((_, i) => G.pulls[i] > 0);
  if (mags.length) for (const g of G.gems) if (!g.on && g.v) { /* only XP: hearts and other drops stay where they are */ let m = null, l = 1e9; for (const q of mags) { const e = Math.hypot(q.x - g.x, q.z - g.z); if (e < l) { l = e; m = q; } } if (l > MAGNET.orbit + .3) {
      const s = Math.min(l - MAGNET.orbit, (MAGNET.speed + l * .35) * dt) / l, dx = (m.x - g.x) * s, dz = (m.z - g.z) * s;
      /* a hero anywhere along this step's path catches it, however fast it flies */
      for (const p of G.players) if (up(p) && !g.on) { const u = clamp(((p.x - g.x) * dx + (p.z - g.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(p.x - g.x - dx * u, p.z - g.z - dz * u) < 3.2 * (1 + .01 * st(p, 'magnet'))) { g.on = 1; g.x += dx * u; g.z += dz * u; } }
      if (!g.on) { g.x += dx; g.z += dz; }
    } else { const a = Math.atan2(g.z - m.z, g.x - m.x) + dt * 2.4; g.x = m.x + Math.cos(a) * MAGNET.orbit; g.z = m.z + Math.sin(a) * MAGNET.orbit; } /* they circle the machine, so all of them pass a hero who stands there */ }
  for (const g of G.gems) { let p = null, l = 1e9; for (const q of G.players) if (up(q)) { const e = Math.hypot(q.x - g.x, q.z - g.z); if (e < l) { l = e; p = q; } } if (!p) continue; if (l < PICKUP * (1 + .01 * st(p, 'magnet')) || g.on) { g.on = 1; const s = 15 * dt / (l || 1); g.x += (p.x - g.x) * Math.min(1, s); g.z += (p.z - g.z) * Math.min(1, s); } if (l < .8) { g.end = 1; if (g.v) { G.xp += g.v * (1 + xpBoost()); const i = gemTier(g.v); p.took[i]++; if (p === me) gotXp(i, 1, g.v); } else useDrop(p, g.k); } } if (G.xp >= need() && G.t >= (G.lvlT || 0)) { G.xp -= need(); G.lvl++; G.lvlT = G.t + LEVEL_GAP; grant(); } /* one level at a time; the rest of the XP is kept */ }
/* more heroes collect more, so they need more. LEVEL_GAP: seconds of play between two levels, however much XP is waiting */
const LEVEL_GAP = 15, need = () => (6 + G.lvl * 4 + G.lvl * G.lvl * .08) * [1, 2.2, 2.6, 3][G.players.length - 1];
/* why: what each waiting pick is for, so that two at the same time do not look like one level */
function grant(why = 0) { G.queue.push(why); for (const p of G.players) if (up(p)) heal(p, maxHp(p) * .12, 'level'); }
/* cards */
const canArm = (p, k) => !p.w[k] && Object.keys(p.w).length < p.slots;
const luckyRarity = rollRarity, /* loot: the lowest rarity that can come */ lootRarity = (loot, luck) => Math.max(+loot || 0, luckyRarity(luck)), barred = (p, k) => p.ban.includes(k); /* switched off by this player on the Items page: never offered to them, but still to the partner */
function roll(p, loot, all = false) { /* all: nothing else is left, so offer the switched off ones too */ const may = k => all || !barred(p, k); /* loot: a chest holds no new weapons, but its stats are always at least rare; 2: a giant acorn, epic and legendary ones */
  const rollRarity = l => lootRarity(loot, l);
  const mix = a => a.map(x => [R(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]), W = mix(Object.keys(WEAPONS).filter(k => canArm(p, k) && may(k)));
  const S = mix(Object.keys(STATS).filter(k => st(p, k) < (CAP[k] || 999) && may(k))).map(k => { const r = rollRarity(st(p, 'luck')), g = STAT_GAIN[k][r]; return g && { t: 's', k, r, n: Math.min((CAP[k] || 999) - st(p, k), half(k, g[0] + Math.floor(R() * (g[1] - g[0] + 1)))) }; }).filter(Boolean);
  /* no free slot: improve weapons the hero has instead, also the same one twice with different stats */
  const full = Object.keys(p.w).length >= p.slots, U = []; for (const chance of [.6, .4]) { const k = full && R() < chance && mix(Object.keys(p.w).filter(k => canUp(p, k) && may(k)))[0]; if (!k) continue; const q = rollRarity(st(p, 'luck')), c = { t: 'u', k, r: q, n: 1, up: makeUp(k, q, p.u[k]) }; if (c.up.length && !U.some(o => sameCard(o, c, [p]))) U.push(c); }
  if (!all && !S.length) return roll(p, loot, true);
  return mix([...U, ...(!loot && W.length && R() < .6 ? [{ t: 'w', k: W[0], r: 0, n: 1 }] : []), ...S].slice(0, 3));
}
/* two cards that would be the same choice for these heroes. Upgrades of one weapon are different ones if they raise different stats; for a hero without that weapon both would only be the new weapon. */
const upKey = c => c.up.map(q => q[0]).sort().join(), sameCard = (a, b, ps) => a.k === b.k && !(a.up && b.up && ps.every(p => p.w[a.k]) && upKey(a) !== upKey(b));
/* is there anything left to raise on this weapon? With a card: anything of what the card gives */
const canUp = (p, k, up) => (up ? up.map(q => q[0]) : Object.keys(UP_CAP).filter(s => s !== 'multi' && upFits(k, s))).some(s => (p.u[k]?.[s] || 0) < UP_CAP[s]);
/* what was on offer when this player chose, so that the choices can be judged. why: 0 a level, 1 to 3 the other reasons of grant(), 'chest' or 'shop' */
const cardKey = c => `${c.t}:${c.k}:${c.r || 0}${c.up ? ':' + c.up.map(q => q[0]).join('+') : ''}`, logOffer = (why, l, sec) => logged('offer', me.i, why, sec, l.filter(Boolean).map(cardKey).join(' '));
function take(p, c) { if (p === me && shop) logOffer('shop', shop.stock.filter(q => q && !q.heal && !q.sold), 0); else if (p === me && G.offer) { const o = G.offer; G.offer = null; logOffer(o.w, o.c.filter(q => canUse(me, q)).map(q => asFor(me, q)), Math.round((performance.now() - o.at) / 1000)); } logged('card', p.i, c.t, c.k, c.r ?? 0, c.t === 'u' ? c.up.map(q => q.join(' ')).join(', ') : c.n || 0); if (c.t === 'w') { if (canArm(p, c.k)) p.w[c.k] = 1; } else if (c.t === 'u') { if (p.w[c.k]) { const u = p.u[c.k] ||= {}; for (const [s, n] of c.up) u[s] = Math.min(UP_CAP[s], (u[s] || 0) + n); } } else { p.s[c.k] = Math.min((CAP[c.k] || 999) - base(p, c.k), (p.s[c.k] || 0) + c.n); if (c.k === 'hp') p.hp += c.n; } if (p === me) gear(); }
let deck = null, dt0 = 0, frameMs = 0;
const mouse = matchMedia('(pointer:fine)').matches; 
function grab(retry = true) { if (!mouse || !G || G.over || deck || G.ask || !$('stop').hidden) return; try { C.requestPointerLock?.()?.catch?.(() => { if (retry) setTimeout(() => { if (!locked) grab(false); }, 1350); /* browsers refuse for about a second after Escape */ }); } catch (e) {} }
let quietTill = 0, teamSeen = 0, teamKey = ''; const settle = () => { quietTill = performance.now() + 350; }; /* the panel just changed: a click or key meant for what was there before must not count */
/* mateOf: the partner in a team of two, who shares cards with me. In a larger team nobody shares cards, so there is none. */
const mateOf = () => G.players.length === 2 ? G.players[1 - me.i] : undefined, online = () => G.players.some(p => p.kind === 'net'), worth = c => c.t === 'w' ? 1.5 : c.r, /* a weapon card in the shared draft means something else for each hero: an upgrade for the one who has the weapon, a new weapon for the other one */ asFor = (p, c) => c.alt?.[p.i] ? c.alt[p.i] : c.t === 's' || c.heal ? c : (c.t === 'u') === !!p.w[c.k] ? c : { ...c, t: p.w[c.k] ? 'u' : 'w' },
  canUse = (p, c) => c.solo ? !!c.alt[p.i] : (c = c.alt?.[p.i] || c, G.players.length > 1 && barred(p, c.k)) ? false : c.t === 's' ? st(p, c.k) < (CAP[c.k] || 999) : p.w[c.k] ? canUp(p, c.k, c.up) : canArm(p, c.k), bare = c => ({ t: c.t, k: c.k, r: c.r, n: c.n, ...(c.up ? { up: c.up } : {}) });
/* The shared draft. Level-ups, shrines, golden chests and giant acorns lay out five cards for each hero: three shared ones, each of which can be taken only once, and two that only this hero sees (alt, one card per hero in the same place).
   The host's device keeps it in G.team: n number, w reason, c cards, p what each player holds (-1 nothing), l time left (1 to 0). The guest asks for a card with G.want.
   Alone it is the same with three cards. With three or four heroes nothing is shared: everybody has three cards of their own, as if alone (solo). */
const PICK_TIME = 40000, SHARED = 3, OWN = 2, isOwn = c => !!(c?.solo || (c?.alt?.[0] && c.alt[1]));
function rollTeam(why) {
  const loot = why === 3 ? 1 : 0 /* the giant acorn gives rare cards or better */, [a, b] = G.players; if (!b) return roll(a, loot);
  if (G.players.length > 2) { const own = G.players.map(p => roll(p, loot)); return [0, 1, 2].map(n => { const alt = own.map(l => l[n] ? bare(l[n]) : null), c = alt.find(Boolean); return c && { ...c, alt, solo: 1 }; }).filter(Boolean); }
  const l = [], ai = b.kind === 'bot'; let both = true; /* shared cards are ones that both can use, as long as there are enough of them */ const add = c => { if (c && l.length < SHARED && (both ? canUse(a, c) && canUse(b, c) : !ai || canUse(a, c)) && /* with the computer partner every card is one the player can use */ !l.some(q => sameCard(q, c, G.players))) { const q = bare(c); if (q.t === 'w') { q.r = lootRarity(loot, Math.max(st(a, 'luck'), st(b, 'luck'))); q.up = makeUp(q.k, q.r, (a.w[q.k] ? a : b).u[q.k]); if (!q.up.length) return; } l.push(q); } }, A = roll(a, loot), B = roll(b, loot), take2 = own => own.filter(c => c.t !== 's').forEach(add);
  take2(A); take2(B); for (let i = 0; i < 3; i++) { add(A[i]); add(B[i]); } for (let i = 0; l.length < SHARED && i < 40; i++) { both = i < 28; roll(i % 2 ? a : b, loot).forEach(add); }
  /* everybody needs a card of their own, whatever the other one takes */
  for (const p of G.players) for (let i = 0; l.filter(c => canUse(p, c)).length < 2 && i < 20; i++) { const c = roll(p, loot).find(c => c.t === 's' && (!ai || canUse(a, c)) && !l.some(q => q.k === c.k)), j = l.findIndex(c => !canUse(p, c)); if (c && j >= 0) l[j] = bare(c); }
  /* a card that one of two people switched off, or a weapon card they cannot use (no free slot, or fully upgraded): they see another one in its place, which only they can take */
  if (!ai) for (const c of l) for (const p of G.players) if (barred(p, c.k) || (c.t !== 's' && !canUse(p, c))) for (let i = 0; i < 20 && !c.alt?.[p.i]; i++) { const o = roll(p, loot).find(o => o.t !== 'u' && !barred(p, o.k) && canUse(p, o) && !l.some(q => q.k === o.k || q.alt?.[p.i]?.k === o.k)); if (o) (c.alt ||= [null, null])[p.i] = bare(o); }
  /* two more for each hero, which the other one neither sees nor can take */
  const mine = G.players.map((p, i) => { const own = []; for (let n = 0; own.length < OWN && n < 40; n++) for (const c of n ? roll(p, loot) : i ? B : A) if (own.length < OWN && canUse(p, c) && ![...own, ...l].some(q => sameCard(q, c, [p]) || (q.alt?.[i] && sameCard(q.alt[i], c, [p])))) own.push(bare(c)); return own; });
  for (let n = 0; n < OWN; n++) if (mine[0][n] && mine[1][n]) l.push({ ...mine[0][n], alt: [mine[0][n], mine[1][n]] });
  return l;
}
/* Both want the same card: one dice roll per draft. t.r is [card, dice of hero 0, dice of hero 1], t.at the moment this device saw it. The winner keeps the card, the other one picks again. */
const DICE_ROLL = 1300, DICE_SHOW = 2100, DICE_FREE = 1550 /* from here on the next card can be chosen, which also closes the roll */, rollAge = t => t?.r ? performance.now() - t.at : 1e9, wonBy = t => t?.r ? t.r[1] > t.r[2] ? 0 : 1 : -1;
/* Luck helps a little: 10 points more luck than the partner are 1.5 points more chance to win, at most 70 to 30. */
const diceOdds = i => { const [a, b] = G.players, o = .5 + clamp((st(a, 'luck') - st(b, 'luck')) * .0015, -.2, .2); return i ? 1 - o : o; };
/* the dice are about the two people, so they show player names. Without one, the partner is called by the hero. As text for HTML. */
const personName = p => p === me ? nick || 'You' : p.kind === 'net' && p.nick || heroOf(p.id).name, safeText = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
/* Two twenty-sided gem dice (dice.js). One stops early, the other keeps everybody waiting. The rolled face turns to the viewer and the number also appears large below the die. */
const FIRST = 700, LAST = 1250, KNOCK = [.31, .53, .7, .84].flatMap((k, i) => [[k * FIRST, i], [k * LAST, i]]).sort((a, b) => a[0] - b[0]); /* when a die hits the table */
function drawDice(t) {
  const b = $('dice'), a = rollAge(t), on = a < DICE_SHOW && !t.skip; if (b.hidden === on) b.hidden = !on; if (!on) return; const w = wonBy(t), c = t.c[t.r[0]], who = G.players[w], name = personName(who), title = b.querySelector('.dt'), small = b.querySelector('.ds'), late = t.n % 2, order = me.i === 1 ? [1, 0] : [0, 1]; /* on each screen the own die is on the left */
  if (b.of !== t) { /* a new roll, also when the last match had one in the same draft */
    b.of = t; b.dataset.p = 0; b.className = (c.t === 'w' ? 'rw' : 'r' + (c.r || 0)) + (calm ? ' calm' : ''); b.style.setProperty('--w', COL[w]);
    b.innerHTML = `<div class="rays"></div><div class="dbox"><p class="dt">You both want this card</p><div class="drow">${order.map((i, at) => { const p = G.players[i]; return `<div class="dp ${at ? 'r' : 'l'}${i === w ? ' win' : ' lose'}${i === late ? ' late' : ''}" style="--p:${COL[i]}"><div class="toss"></div><strong class="num">${t.r[i + 1]}</strong><span class="dn"><img src="${portrait(p.id)}" alt=""><b>${safeText(personName(p))}<small>${Math.round(diceOdds(i) * 100)}% chance</small></b></span></div>`; }).join(`<div class="prize"><span class="pem"><img src="${icon[c.k]}" alt=""></span><b>${cardName(c)}</b></div>`)}</div><small class="ds">The higher number gets it. Luck helps a little.</small></div><div class="sparks">${Array.from({ length: 34 }, (_, i) => `<i style="--a:${Math.round(i * 137.5) % 360}deg;--r:${Math.round(20 + Math.random() * 40)}cqmin;--s:${Math.round(6 + Math.random() * 9)}px;--t:${(Math.random() * .25).toFixed(2)}s;--c:${['#ffd24a', '#fff', COL[w]][i % 3]}"></i>`).join('')}</div>`;
  }
  const at = [...b.querySelectorAll('.toss')]; Dice.draw(b, at.map((e, k) => [e, order[k]]).map(([e, i]) => ({ die: i, box: e.getBoundingClientRect(), v: t.r[i + 1], ms: i === late ? LAST : FIRST, late: i === late, win: i === w })), [COL[0], COL[1]], a, DICE_ROLL, calm); if (!title) return;
  let p = +b.dataset.p; if (p < KNOCK.length && a >= KNOCK[p][0] && a < DICE_ROLL) { b.dataset.p = p + 1; if (!calm) snd('dice', undefined, undefined, 1 - KNOCK[p][1] * .22); }
  if (a >= FIRST && a < DICE_ROLL && !b.classList.contains('wait') && !calm) { b.classList.add('wait'); title.textContent = `${G.players[1 - late] === me ? 'You have' : `${personName(G.players[1 - late])} has`} ${t.r[2 - late]} …`; snd('drum'); }
  if (a >= DICE_ROLL && !b.classList.contains('end')) { b.classList.add('end'); const hi = Math.max(t.r[1], t.r[2]), lo = Math.min(t.r[1], t.r[2]); title.textContent = `${who === me ? 'You win' : `${name} wins`}: ${hi} beats ${lo}!`; small.textContent = who === me ? `${cardName(c)} is yours. ${personName(mateOf())} picks another card.` : 'Pick another card.'; snd(who === me ? 'dicewin' : 'dicelose'); }
}
const heldBy = i => { const t = G.team; return !t ? -1 : rollAge(t) < DICE_ROLL ? t.r[0] : i === me.i && G.want?.[0] === t.n ? G.want[1] : t.p[i]; };
const bestFor = p => { const t = G.team; let b = -1; t.c.forEach((c, i) => { if (canUse(p, c) && (c.alt || !t.p.includes(i)) && (b < 0 || worth(asFor(p, c)) > worth(asFor(p, t.c[b])))) b = i; }); return b; };
function draft() {
  const host = G.mode !== 'guest'; if (host && !G.team && G.queue.length && !G.over) { const w = G.queue.shift(), c = rollTeam(w); G.teamN = (G.teamN || 0) + 1; if (c.length) G.team = { n: G.teamN, w, c, p: G.players.map(() => -1), l: 1, wait: 0 }; }
  const t = G.team; if (!t) { if (!$('dice').hidden) $('dice').hidden = true; if (deck && !shop) closeDeck(); return; } drawDice(t);
  if (t.n !== teamSeen || deck !== t.c) { const fresh = t.n !== teamSeen; teamSeen = t.n; shop = null; deck = t.c; if (fresh) G.offer = { at: performance.now(), w: t.w, c: t.c }; picked = null; teamKey = ''; wideMap(false); if (document.pointerLockElement) document.exitPointerLock?.(); $('cards').classList.toggle('loot', t.w === 3); if (fresh) { settle(); snd('lvl'); if (deck.some(c => c.r > 1)) snd('rare'); if (online() && mateOf()) setTimeout(async () => { await document.fonts?.load('900 70px "Londrina Solid"', '0123456789').catch(() => 0); Dice.stage([COL[0], COL[1]]); }, 600); /* ready before it is needed */ } drawDeck(fresh); }
  const held = G.players.map(p => heldBy(p.i)), key = [mateOf() ? held : held[me.i], rollAge(t) < DICE_ROLL, JSON.stringify(mateOf()?.w)].join(); if (t.held && mates().some(p => held[p.i] >= 0 && held[p.i] !== t.held[p.i])) snd('mate'); t.held = held; if (key !== teamKey) { teamKey = key; drawDeck(); }
  if (!host) return; const m = mateOf(), still = paused2(); if (m?.kind === 'net' && !t.r && t.p[0] >= 0 && t.p[0] === t.p[1] && !t.c[t.p[0]].alt /* two different cards in one place: no conflict */) { const a = 1 + Math.floor(Math.random() * 20), b = 1 + (a + Math.floor(Math.random() * 19)) % 20, hi = Math.max(a, b), lo = Math.min(a, b); t.r = [t.p[0], ...(Math.random() < diceOdds(0) ? [hi, lo] : [lo, hi])]; t.at = performance.now(); t.p[1 - wonBy(t)] = -1; t.l = Math.max(t.l, .5); t.wait = 0; drawDice(t); }
  if (rollAge(t) < DICE_FREE) return; if (online() && !still) t.l -= frameMs / PICK_TIME;
  /* the computer partner always waits for the player, and gives way when the player changes their mind */
  if (m?.kind === 'bot' && wonBy(t) !== 1) { if (t.p[0] < 0 && bestFor(G.players[0]) >= 0) { t.p[1] = -1; t.think = 0; } else if (t.p[1] < 0 && !still && (t.think = (t.think || 0) + frameMs) > 450) t.p[1] = bestFor(m); }
  if (G.players.length > 2 && !still && (t.think = (t.think || 0) + frameMs) > 450) for (const p of G.players) if (p.kind === 'bot' && t.p[p.i] < 0) t.p[p.i] = bestFor(p);
  const late = t.l <= 0, open = G.players.filter(p => t.p[p.i] < 0 && bestFor(p) >= 0); if (late) for (const p of open) t.p[p.i] = bestFor(p); /* time is up: the rarest card that is left */
  const now2 = t.p.join(); if (now2 !== t.was) { t.was = now2; t.wait = 0; } if (open.length && !late) return; t.wait += still ? 0 : frameMs; if (t.wait < (G.players[1] ? t.r ? 700 : online() ? 1200 : 1100 : 0)) return;
  for (const p of G.players) { let c = t.c[t.p[p.i]]; if (!c) continue; c = asFor(p, c); if (p.kind === 'net') { (p.given ||= []).push([t.n, bare(c)]); if (p.given.length > 3) p.given.shift(); } else { take(p, c); showGot(p, c); } } G.team = null; snd('take'); closeDeck();
}
const paused2 = () => !$('stop').hidden || mates().some(p => p.paused);
/* hold a card, or let it go again. The partner's card is taken: talk about it */
function claim(i) {
  const t = G.team, c = t?.c[i]; if (!c || !canUse(me, c) || rollAge(t) < DICE_FREE || wonBy(t) === me.i || (t.r && t.r[0] === i)) return; if (mateOf()?.kind === 'bot' && t.p[1] === i) { t.p[1] = -1; t.think = 0; } if (t.r) t.skip = true; const v = heldBy(me.i) === i ? -1 : i; if (G.mode === 'guest') G.want = [t.n, v]; else t.p[me.i] = v; snd('tick'); picked = null; teamKey = ''; }
function readTeam(o, from) {
  if (G.mode === 'host') { const t = G.team, w = o.dc; if (!t || !Array.isArray(w) || w[0] !== t.n || wonBy(t) === from.i) return; const i = Math.floor(num(w[1], -1, SHARED + OWN - 1, -1)); if (t.r && i === t.r[0]) return; /* lost in the dice roll */ if (i !== t.p[from.i] && (i < 0 || (t.c[i] && canUse(from, t.c[i])))) t.p[from.i] = i; return; }
  const q = o.d, c = Array.isArray(q?.c) ? q.c.slice(0, SHARED + OWN).map(cleanShared) : []; const mineOf = Array.isArray(o.dr) && o.dr[me.i]; if (Array.isArray(mineOf)) for (const r of mineOf.slice(0, 3)) if (Array.isArray(r) && num(r[0], 0, 1e6) > (G.givenSeen || 0)) { G.givenSeen = num(r[0], 0, 1e6); const k = cleanCard(r[1]); if (k) { take(me, k); showGot(me, k); snd('take'); } }
  if (!c.length || !c.every(Boolean)) { G.team = null; G.want = null; return; } const n = num(q.n, 1, 1e6), p = G.players.map((_, i) => Math.floor(num(q.p?.[i], -1, SHARED + OWN - 1, -1))); if (G.team?.n !== n) { if (n <= (G.givenSeen || 0)) return; G.team = { n, c, w: 0, p, l: 1 }; G.want = null; }
  Object.assign(G.team, { p, w: Math.floor(num(q.w, 0, WHY.length - 1)), l: num(q.l, 0, 1), q: num(q.q, 0, 99) });
  const r = Array.isArray(q.r) ? [num(q.r[0], 0, c.length - 1), num(q.r[1], 1, 20), num(q.r[2], 1, 20)].map(Math.floor) : null; if (r && !G.team.r && r[1] !== r[2]) { G.team.r = r; G.team.at = performance.now(); G.want = [n, wonBy(G.team) === 1 ? r[0] : -1]; }
}
/* Chest cards wait in a corner and never stop the game: keys 1 to 3, or a tap */
let stashKey = '', stashAt = 0, stashOf = null; function drawStash() {
  const l = G.stash, b = $('stash'), key = l.length + JSON.stringify(l[0] || 0) + JSON.stringify([me.s, me.u]); b.hidden = !l.length || !!deck || G.over; if (l[0] !== stashOf) { stashOf = l[0]; stashAt = now; } const late = !b.hidden && now - stashAt > 5; if (late && !b.classList.contains('late')) snd('coin'); b.classList.toggle('late', late); /* nobody picked for 5 seconds: shake and ring once */ if (key === stashKey || !l.length) return; stashKey = key;
  b.innerHTML = `<b>${mouse ? 'Choose your treasure: press 1, 2 or 3' : 'Tap your treasure'}${l.length > 1 ? ` <small>${l.length} chests waiting</small>` : ''}</b>` + l[0].map((c, i) => `<button class="mini ${cls(c)}" data-i="${i}">${mouse ? `<kbd>${i + 1}</kbd>` : ''}<img src="${icon[c.k]}" alt=""><span><b>${cardName(c)}</b><small>${cardGain(c, me).replace(' upgrade', '')}</small></span></button>`).join('');
}
function openStash(i) { const c = G.stash[0]?.[i]; if (!c || deck || G.over || G.hold || performance.now() < quietTill) return; logOffer('chest', G.stash[0], 0); G.offer = null; G.stash.shift(); settle(); take(me, c); showGot(me, c); snd('take'); drawStash(); }
$('stash').onclick = e => { const b = e.target.closest('button'); if (b) openStash(+b.dataset.i); };
const cardName = c => c.heal ? 'Warm soup' : c.t === 'w' || c.t === 'u' ? WEAPONS[c.k].name : STATS[c.k][0], statNow = (k, n, p = me) => statValue(k, n + (k === 'hp' ? HERO_STATS[p.id].hp : k === 'crit' ? 5 : 0)), statAfter = (p, c) => Math.min(CAP[c.k] || 999, st(p, c.k) + c.n);
let picked = null;
/* what a weapon has gained, short: the picture of each stat with its number */
const upChips = (k, u) => `<span class="ups" title="${upList(k, u)}">${Object.keys(UP_CAP).filter(s => u[s]).map(s => `<span><img src="${icon[s]}" alt="${UP_NAME[s] || 'projectiles'}">+${u[s]}${s === 'multi' ? '' : '%'}</span>`).join('')}</span>`;
const upNow = (p, k, s, n) => { const a = p.u[k]?.[s] || 0, b = Math.min(UP_CAP[s], a + n); return s === 'multi' ? `+${a} → +${b}` : `+${a}% → +${b}%`; }, wUp = (p, c) => c.up.map(([s, n]) => `${s === 'multi' ? 'projectiles' : UP_NAME[s]} ${upNow(p, c.k, s, n)}`).join(', '), upAll = c => c.up.map(([s, n]) => upText(c.k, s, n)).join(', '), cardGain = (c, p) => c.t === 'w' ? 'New weapon' : c.t === 'u' ? `Weapon upgrade: ${wUp(p, c)}` : `${statValue(c.k, c.n, '+')} (${statNow(c.k, st(p, c.k), p)} → ${statNow(c.k, statAfter(p, c), p)})`, cls = c => c.t === 'w' ? 'rw' : 'r' + c.r;
/* the duo weapon that this card would make possible for hero p */
const duoOf = (p, k) => DUOS.find(D => G.players.some(q => q !== p && ((D.a === k && q.w[D.b]) || (D.b === k && q.w[D.a])))), duoTag = (c, p) => { const D = c.t === 'w' && canArm(p, c.k) && duoOf(p, c.k); return D ? `<span class="duo" style="--d:${D.c}"><b>Duo: ${D.name}</b>${D.text}</span>` : ''; };
/* a new weapon that the partner already has: both heroes would then want the same upgrade cards */
const sameTag = c => { const q = mateOf(); return c.t === 'w' && q?.w[c.k] && canArm(me, c.k) ? `<span class="duo same" style="--d:${COL[q.i]}"><b><img src="${portrait(q.id)}" alt="">${heroOf(q.id).name} has this</b>You would compete for its upgrades</span>` : ''; };
function cardBody(c) {
  const body = (text, big, small) => `<small>${text}</small><b class="big2">${big}</b><div class="chg">${small}</div>`;
  if (c.heal) { const to = Math.min(maxHp(me), me.hp + maxHp(me) * .6); return body('Restores 60% health', full(c) ? 'Not needed' : `+${Math.round(to - me.hp)} health`, full(c) ? 'Your health is full' : `${Math.ceil(me.hp)} → ${Math.round(to)}`); }
  if (c.t === 'w') return body(WEAPONS[c.k].text, 'New', `${WEAPONS[c.k].d} damage, every ${WEAPONS[c.k].cd} s`) + sameTag(c) + duoTag(c, me);
  if (c.t === 'u') return body(c.up.map(([s]) => s === 'dmg' ? 'Hits harder' : s === 'rate' ? 'Attacks faster' : s === 'multi' ? 'More at once' : AREA_HELP[c.k][0].toUpperCase() + AREA_HELP[c.k].slice(1)).join('<br>'), c.up.map(([s, n]) => s === 'multi' ? `+${n} <i>${upText(c.k, s, n).replace(/^\+\d+ /, '')}</i>` : `+${n}% <i>${UP_NAME[s]}</i>`).join('<br>'), c.up.map(([s, n]) => upNow(me, c.k, s, n)).join('<br>'));
  const own = Object.keys(me.w).filter(k => WEAPONS[k].more), grown = Object.keys(me.w).filter(k => AREA_HELP[k]), help = c.k === 'multi' && own.length ? own.map(k => `${WEAPONS[k].name}: ${WEAPONS[k].more.replace(/\d+/, c.n)}`).join('<br>') : c.k === 'area' ? grown.length ? grown.map(k => `${WEAPONS[k].name}: ${AREA_HELP[k]}`).join('<br>') : 'Changes none of your weapons yet' : STAT_HELP[c.k];
  return body(help, statValue(c.k, c.n, '+'), `${statNow(c.k, st(me, c.k))} → ${statNow(c.k, statAfter(me, c))}`);
}
// both players side by side; picked = { c: card, p: player who would get it }
function drawStats() {
  const mate = mateOf(), P = mate && !shop ? [me, mate] : [me], c = picked?.c, to = picked?.p; $('stats').className = P.length > 1 ? 'two' : '';
  const arms = p => { const w = Object.keys(p.w), add = c?.t === 'w' && to === p && canArm(p, c.k) ? c.k : null; return `<div class="arms" style="--p:${COL[p.i]}"><b>${heroOf(p.id).name}${p === me ? ', you' : ''}</b><span>${Array.from({ length: MAX_WEAPONS }, (_, i) => { const k = w[i] || (i === w.length && add), up = k && upList(k, p.u[k]), now = c?.t === 'u' && to === p && c.k === k; return k ? `<span class="wp${now ? ' now' : ''}"><img class="${w[i] ? '' : 'add'}" src="${icon[k]}" alt="${WEAPONS[k].name}" title="${WEAPONS[k].name}${up ? `: ${up}` : ''}">${up || now ? `<small>▲${new Set([...Object.keys(p.u[k] || {}), ...(now ? c.up.map(q => q[0]) : [])]).size}</small>` : ''}</span>` : i >= p.slots ? '<i class="lock" title="Closed weapon slot"></i>' : '<i></i>'; }).join('')}</span></div>`; };
  $('stats').innerHTML = `${P.map(arms).join('')}<table><thead><tr><th>Stats</th>${P.map(p => `<th style="color:${COL[p.i]}">${p === me ? 'You' : heroOf(p.id).name}</th>`).join('')}</tr></thead><tbody>${Object.keys(STATS).map(k => { const on = c?.t === 's' && c.k === k; return `<tr class="${on ? 'on r' + c.r : P.some(p => st(p, k)) ? '' : 'nil'}"><th><img src="${icon[k]}" alt="">${STATS[k][0]}</th>${P.map(p => { const up = on && to === p; return `<td class="${up ? 'up' : st(p, k) ? 'has' : ''}">${statNow(k, up ? statAfter(p, c) : st(p, k), p)}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table>`;
}
/* the draft for two in two groups: cards that both can take, and cards that only this player sees. keyed = the cards from left to right, for the number keys */
let keyed = [];
const faces = l => `<span class="gf">${l.map(p => `<img src="${portrait(p.id)}" alt="" style="--p:${COL[p.i]}">`).join('')}</span>`;
function groups(html, mate) {
  const all = deck.map((c, i) => i), mineOnly = all.filter(i => deck[i].alt), both = all.filter(i => !deck[i].alt); keyed = [...both, ...mineOnly];
  const box = (cls, l, who, title, text) => l.length ? `<section class="gp ${cls}" style="--n:${l.length};--p:${COL[me.i]}"><header>${faces(who)}<b>${title}</b><small>${text}</small></header>${l.map(i => html[i]).join('')}</section>` : '';
  const his = heldBy(mate.i), away = his >= 0 && isOwn(deck[his]); /* the partner took a card that is not on this screen: say it where the player looks, on the shared cards */
  return (away ? box('both away', both, [mate], `${heroOf(mate.id).name} chose a card of their own`, 'All shared cards are free for you').replace(`--p:${COL[me.i]}`, `--p:${COL[mate.i]}`) : box('both', both, [me, mate], 'Shared', `For you or ${heroOf(mate.id).name}: one hero per card`)) + box('own', mineOnly, [me], 'Only yours', `${heroOf(mate.id).name} cannot take these`);
}
function drawDeck(fresh) {
  const mate = shop ? null : mateOf(), t = shop ? null : G.team, broke = shop && deck.every(c => c.sold || purse(me) < price(me, c)), nth = i => t && mate ? deck.filter((c, j) => !c.alt === !deck[i].alt ? j < i : !c.alt).length : i, mine = t ? heldBy(me.i) : -1, his = t && mate ? heldBy(mate.i) : -1, name = mate && heroOf(mate.id).name, more = t ? G.mode === 'guest' ? t.q || 0 : G.queue.length : 0; $('cards').hidden = false; drawStall(); $('ct').hidden = !!shop; if (t) $('ct').innerHTML = WHY[t.w] + (more ? ` <small>then ${more} more</small>` : ''); $('leave').hidden = !shop; $('deck').className = (fresh ? 'fresh' : '') + (deck.length > 4 ? ' five' : deck.length > 3 ? ' four' : '') + (t && mate ? ' grouped' : ''); keyed = deck.map((c, i) => i);
  const html = deck.map((c0, i) => { if (t && c0.solo && !c0.alt[me.i]) return ''; const c = t ? asFor(me, c0) : c0, cm = mate && asFor(mate, c0), me1 = mine === i, own = !!(t && c0.alt), him = his === i && !own, no = t && !canUse(me, c), shut = t?.r && rollAge(t) >= DICE_ROLL && (wonBy(t) === me.i ? !me1 : i === t.r[0]); return `<div class="cd ${c.t === 'w' ? 'rw' : 'r' + (c.r || 0)}${c.heal ? ' meal' : ''}${c.sold ? ' sold' : ''}${him ? ' taken' : ''}" style="--i:${i}${mate ? `;--p:${COL[mate.i]}` : ''}"><button class="card${me1 ? ' mine' : ''}" data-c="${i}"${t ? ` aria-pressed="${me1}"` : ''}${(shop && (c.sold || full(c) || purse(me) < price(me, c))) || shut || no ? ' disabled' : ''}>${mouse ? `<kbd>${nth(i) + 1}</kbd>` : ''}${me1 ? '<span class="yours">Your choice</span>' : him ? `<span class="yours his">${name} chose this</span>` : ''}<span class="rar">${c.heal ? 'Meal' : c.t === 'w' ? 'Weapon' : RARE[c.r || 0].name + (c.t === 'u' ? ' upgrade' : '')}</span><span class="art ${c.t === 's' ? 'emblem' : c.t === 'u' ? 'better' : ''}"><img src="${icon[c.heal ? 'soup' : c.k]}" alt=""></span><h3>${cardName(c)}</h3>${cardBody(c)}${shop && !c.sold ? `<span class="cost${purse(me) < price(me, c) ? ' far' : ''}">${price(me, c)}<small>${purse(me) < price(me, c) ? `${price(me, c) - purse(me)} more needed` : 'coins'}</small></span>` : ''}${no && !him ? `<span class="cost">${barred(me, c.k) ? 'You switched this off' : c.t === 'w' ? 'No free slot' : 'Already at the maximum'}</span>` : ''}</button>${mate && !own ? `<span class="formate${canUse(mate, c0) ? '' : ' cant'}"><img src="${portrait(mate.id)}" alt=""><span><b>${name}${canUse(mate, c0) ? cm.t === 'w' ? ' gets a new weapon' : cm.t === 'u' ? ' upgrades' : ' gets' : ' cannot take it'}</b>${canUse(mate, c0) ? cm.t === 'w' ? '' : cm.t === 'u' ? wUp(mate, cm) : `${statNow(cm.k, st(mate, cm.k), mate)} → ${statNow(cm.k, statAfter(mate, cm), mate)}` : cm.t === 'w' ? 'No free slot' : 'At the maximum'}</span>${duoTag(cm, mate)}</span>` : ''}</div>`; });
  $('deck').innerHTML = t && mate ? groups(html, mate) : html.join('');
  $('cn').textContent = shop ? broke ? 'Not enough coins for another card.' : 'Better goods cost more. Prices rise with your level and with each purchase.' : rollAge(t) < DICE_ROLL ? '' : mate ? mine < 0 ? t.r ? `${personName(mate)} won the roll. Pick another card.` : mate.kind === 'bot' ? `You choose first, then ${name} takes one of the others.` : his >= 0 ? isOwn(deck[his]) ? `${name} chose a card of their own.` : `${name} chose ${cardName(asFor(mate, deck[his]))}. ${deck[his].alt ? 'You have another card in that place, so you can take yours.' : 'Take it too, and the dice decide.'}` : deck.some(c => c.alt) ? 'Take one card. If you both want the same shared card, the dice decide.' : 'Each card can be taken only once. If you both want the same one, the dice decide.' : t.r && wonBy(t) === me.i ? `You won the roll. ${his < 0 ? `${personName(mate)} picks another card.` : ''}` : his < 0 && mate.kind === 'net' ? `Waiting for ${name}. You can still change your card.` : '' : t && mine >= 0 && G.players[1] ? 'Waiting for the others. You can still change your card.' : ''; drawStats();
}
/* what a hero just got, shown above them for a moment */
const GOT_TIME = 4.5, GOT_COL = ['#c4d3da', '#58b8ff', '#c77dff', '#ffc23d'], pics = {}, picOf = k => { if (!pics[k]) { pics[k] = new Image(); pics[k].src = icon[k]; } return pics[k]; };
function showGot(p, c) { if (c.heal) return; (p.got ||= []).push({ c: bare(c), l: GOT_TIME }); if (p.got.length > 3) p.got.shift(); p.gotMine = [(p.gotMine?.[0] || 0) + 1, bare(c)]; }
function drawGot(at, dt) {
  if (deck || G.hold) return; const k = vh < 480 ? .78 : 1; for (const p of G.players) { if (!p.got?.length) continue; for (const g of p.got) g.l -= dt; p.got = p.got.filter(g => g.l > 0); const q = at(p.x, p.y + 2.5, p.z); if (!q) continue;
    p.got.forEach((g, i) => { const c = g.c, t = `${cardName(c)} ${c.t === 'w' ? '' : c.t === 'u' ? upAll(c) : statValue(c.k, c.n, '+')}`.trim(), age = GOT_TIME - g.l, grow = calm ? 1 : clamp(age * 6, .05, 1), H = 34 * k; fxc.save(); fxc.font = `700 ${Math.round(16 * k)}px Karla,sans-serif`; const w = fxc.measureText(t).width + H + 16 * k, x = clamp(q[0], w / 2 + 6, vw - w / 2 - 6), y = Math.max(H, q[1] - 34 * k) - i * (H + 5); fxc.globalAlpha = clamp(g.l * 2.5, 0, 1); fxc.translate(x, y); fxc.scale(grow, grow); const r = H / 2; fxc.beginPath(); fxc.arc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5); fxc.arc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2); fxc.closePath(); fxc.fillStyle = '#0b2530ee'; fxc.fill(); fxc.lineWidth = 3; fxc.strokeStyle = c.t === 'w' ? '#ffb59c' : GOT_COL[c.r]; fxc.stroke(); const im = picOf(c.k); if (im.complete && im.naturalWidth) fxc.drawImage(im, -w / 2 + 5 * k, -H / 2 + 4 * k, H - 8 * k, H - 8 * k); fxc.fillStyle = '#fff'; fxc.textAlign = 'left'; fxc.textBaseline = 'middle'; fxc.fillText(t, -w / 2 + H, 1); fxc.restore(); });
  }
}
function choose(i) { if (!deck?.[i] || performance.now() < quietTill) return; if (shop) buy(i); else claim(i); }
$('leave').onclick = () => { if (shop) closeDeck(); };
const hint = e => { const b = e.target.closest?.('.cd')?.querySelector('[data-c]'), p = e.target.closest?.('.formate') ? mateOf() : me, c0 = b && deck ? deck[+b.dataset.c] : null, c = c0 && G.team && !shop ? asFor(p, c0) : c0; if (c0 !== (picked?.c0 || null) || (c && p !== picked.p)) { picked = c ? { c, c0, p } : null; if (deck) drawStats(); } };
$('right').addEventListener('pointerover', hint); $('right').addEventListener('focusin', hint); $('right').addEventListener('pointerleave', () => { picked = null; if (deck) drawStats(); });
$('dice').onclick = () => { if (rollAge(G?.team) >= DICE_FREE && G?.team) G.team.skip = true; };
$('right').onclick = e => { const b = e.target.closest('[data-c]'); if (b && deck) choose(+b.dataset.c); };

/* ---------- computer partner ---------- */
function bot(p, dt) {
  if (p.down) return;
  const m = !me.down && G.players.find(q => q !== p && q.down && Math.hypot(q.x - p.x, q.z - p.z) < 25) || me; let gx, gz, tight = false; if (m.down) { gx = m.x + 1; gz = m.z; tight = true; } else { const c = map.peaks.findIndex((k, i) => !(G.open & 1 << i) && Math.hypot(k.t.x - m.x, k.t.z - m.z) < 6); if (c >= 0) { const t = map.peaks[c].t, s = m.x < t.x ? 1 : -1; gx = t.x + 3.4 * s; gz = t.z; tight = true; } else { const f = near(m.x, m.z, 14), a = f ? Math.atan2(f.x - m.x, f.z - m.z) + 1.9 : m.dir + 2.4; p.ga = p.ga === undefined ? a : p.ga + Math.atan2(Math.sin(a - p.ga), Math.cos(a - p.ga)) * Math.min(1, dt * .9); const b = p.ga + (p.i - 1) * 2.1; /* several of them spread around me */ gx = m.x + Math.sin(b) * 5; gz = m.z + Math.cos(b) * 5; } }
  const dx = gx - p.x, dz = gz - p.z, l = Math.hypot(dx, dz); p.go = l > (p.go ? (tight ? .5 : .8) : (tight ? .7 : 2)); walk(p, p.go ? dx / l : 0, p.go ? dz / l : 0, dt, p.stuck);
  if (Math.hypot(m.x - p.x, m.z - p.z) > 34 || (m.y - p.y > 7 && l > 8)) { const x = m.x - Math.sin(m.dir) * 2, z = m.z - Math.cos(m.dir) * 2, q = map.ground(x, z) !== null ? [x, z] : [m.x, m.z]; p.x = q[0]; p.z = q[1]; p.y = Math.max(m.y, map.ground(...q)); p.vy = 0; }
}

/* ---------- network ---------- */
let sendT = 0; /* what the others need to see of a hero. The host passes on what each guest sent, because guests only hear the host. */
const packOf = p => [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +p.dir.toFixed(2), +(p.air > .08), +!!p.mv, p === me ? shop ? 2 : 0 : p.picking || 0, p.id, +(p === me ? !$('stop').hidden : !!p.paused), 1, p.slots, p.ban], buildOf = p => ({ w: p.w, s: p.s, u: p.u });
function readMate(p, a, dt) { if (!Array.isArray(a)) return; const x = num(a[0], -200, 200, p.x), y = num(a[1], -60, 80, p.y), z = num(a[2], -200, 200, p.z), k = Math.min(1, dt * 12); if (Math.hypot(x - p.x, z - p.z) > 12) { p.x = x; p.y = y; p.z = z; } p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.z += (z - p.z) * k; turn(p, num(a[3], -1e4, 1e4), dt); p.air = a[4] ? 1 : 0; p.mv = !!a[5]; p.picking = Math.floor(num(a[6], 0, 2)); p.paused = !!a[8]; p.left = num(a[9], 0, 1, 1); p.slots = Math.floor(num(a[10], SLOTS, MAX_WEAPONS, SLOTS)); p.ban = cleanBans(a[11]); }
/* o: what this hero's own device sent, directly or passed on by the host */
function readPlayer(m, o, dt) {
  readMate(m, o.me, dt); m.act = o.act === 'r' ? 'r' : ''; m.nick = Board.nick(o.nick) || m.nick; if (Array.isArray(o.got) && num(o.got[0], 0, 1e6) > (m.gotSeen || 0)) { m.gotSeen = num(o.got[0], 0, 1e6); const c = cleanCard(o.got[1]); if (c) showGot(m, c); }
  const b = cleanBuild(o.b); if (!Object.keys(b.w).length) return; const was = JSON.stringify(buildOf(m)); m.w = b.w; m.s = b.s; m.u = b.u; if (deck && mateOf() && was !== JSON.stringify(buildOf(m))) drawDeck();
}
function fromGuest(p, o, dt) {
  p.stage = Math.floor(num(Array.isArray(o.st) ? o.st[0] : 0, 0, 99)); p.ag = o.ag === 1; if (p.stage !== G.stage) return;
  if (G.ask) G.ask.v[p.i] = Math.floor(num(o.vt, 0, 2)); readPlayer(p, o, dt); readTeam(o, p); readPower(o, p);
  const q = Math.floor(num(o.mags, 0, 31)) & ~G.mags; for (let i = 0; i < 5; i++) if (q & 1 << i) startMagnet(i);
  if (num(o.heal, 0, 1e5) > (p.healSeen || 0)) { p.healSeen = num(o.heal, 0, 1e5); if (up(p)) heal(p, maxHp(p) * .6, 'soup'); }
}
function fromHost(o, dt) {
  const st = Array.isArray(o.st) ? o.st : [0], stage = Math.floor(num(st[0], 0, 99)); if (stage > G.stage) { G.heard = now; readTeam(o); moveOn(stage, num(st[1], 0, 1e5, G.t + RUN_TIME)); return; } if (stage !== G.stage) return;
  if (!G.moving) { G.bossAt = num(st[1], 0, 1e5, G.bossAt); G.bell = num(o.bl, 0, BELL_TIME, 0); }
  const q = o.ak; G.ask = Array.isArray(q) && Array.isArray(q[0]) ? { v: G.players.map((p, i) => p === me ? G.vote : Math.floor(num(q[0][i], 0, 2))), l: num(q[1], 0, 1) } : null;
  for (const p of mates()) { if (!p.i) { readPlayer(p, o, dt); p.ag = o.ag === 1; continue; } const l = Array.isArray(o.ps) && o.ps[p.i]; if (!Array.isArray(l)) continue; readPlayer(p, { me: l[0], b: l[1], act: l[2], got: l[3], nick: l[4] }, dt); p.ag = l[6] === 1; if (l[5] === 1 && !p.ai) { p.ai = true; if (!G.over) say(`${personName(p)} left. The computer takes over.`); } }
  readTeam(o); readPower(o); readWorld(o); if (!G) return; G.hunts = num(o.h, 0, 1e4); G.nestHp = Array.isArray(o.n) ? o.n.slice(0, 8).filter(Array.isArray).map(a => [Math.floor(num(a[0], 0, 23)), num(a[1], 0, 1)]) : []; if (o !== G.lastMsg) { G.lastMsg = o; G.heard = now; } /* the same message is read again in every frame until a new one arrives */
}
function sync(dt) {
  if (G.mode !== 'host' && G.mode !== 'guest') return;
  if (G.mode === 'host') { const L = Net.guests(); for (const p of G.players) { if (p.kind !== 'net') continue; const o = L.find(q => q.peer === p.peer)?.p; if (!o || (o.lobby && o.left === G.run)) leftRun(p); else if (o.run === G.run) fromGuest(p, o, dt); } if (G.mode !== 'host') return; }
  else { const o = Net.other(); if (!G || !Net.room) return; if (o?.lobby && o.left === G.run) { alone(); return; } if (o?.run === G.run) fromHost(o, dt); }
  if (!G || !Net.room) return; sendT -= dt; if (sendT > 0) return; sendT = 1 / 15; const out = { nick, act: me.act || '', got: me.gotMine || null, me: packOf(me), b: buildOf(me), run: G.run, lobby: 0, busy: 0, ls: null, st: [G.stage, G.bossAt], vt: G.vote || 0, dc: G.want || null, pr: G.pressed || 0, nq: G.nutAsk || null, heal: G.healed || 0, mags: G.askMags, ag: G.again ? 1 : 0 };
  if (G.mode === 'host') {
    const P = G.players, w = G.waves[G.waves.length - 1] || [0, 0], t = G.team, q = G.nut; out.to = seatsOf(); out.ros = P.map(p => p.id); out.go = 1; out.hard = G.hard; out.easy = G.easy;
    out.f = G.foes.map(f => pack(f.id) + ABC[f.k * 2 + (f.kid ? 1 : 0)] + packPos(f.x) + packPos(f.z) + pack(Math.log2(Math.max(1, f.max)) * 300) + ABC[clamp(Math.ceil(f.hp / f.max * 90), 0, 90)]).join('');
    out.g = [...G.gems].sort((a, b) => (b.k || 0) - (a.k || 0)).slice(0, 130).map(g => ABC[g.k || (gemTier(g.v) ? 4 + gemTier(g.v) : 0)] + packPos(g.x) + packPos(g.z)).join('');
    /* s: the state of the match, q: what only the host knows about each hero, ps: what the other guests sent */
    out.s = [+G.t.toFixed(1), G.lvl, +G.xp.toFixed(1), G.kills, G.open, G.bonus, +G.hold, G.over ? (G.won ? 2 : 1) : 0, G.boss ? +(Math.max(0, G.boss.hp) / G.boss.max).toFixed(3) : -1, G.slams, G.waveN, Math.round(w[0]), Math.round(w[1]), G.boomN, ...(G.booms[G.booms.length - 1] || [0, 0]).map(Math.round), G.cleared, G.shrines, G.mags, ...G.charge.map(v => +v.toFixed(1)), ...G.pulls.map(v => +v.toFixed(1)), ...map.peaks.map(p => +(p.hold || 0).toFixed(2))];
    out.q = P.map(p => [Math.round(p.hp), p.down ? 1 + (p.helpers || 0) : 0 /* down, and how many are helping */, +p.rev.toFixed(1), +(p.inv > 0), +p.fury.toFixed(1), +p.swift.toFixed(1), p.kills, p.pts, p.got2 || 0, p.last2 || 0, +(p.powT > 0), ...p.took, Math.round(p.earn)]);
    out.ps = P.map(p => p === me ? 0 : [packOf(p), buildOf(p), p.act || '', p.gotMine || null, p.nick || '', +(p.kind === 'bot'), +!!p.ag]);
    out.h = G.hunts || 0; out.k = G.strikes.map(q => [q.id, +q.x.toFixed(1), +q.z.toFixed(1), q.r, +Math.max(0, q.t).toFixed(2)]); out.d = t ? { n: t.n, w: t.w, c: t.c, p: t.p, r: t.r || null, l: +Math.max(0, t.l).toFixed(3), q: G.queue.length } : null; out.dr = P.map(p => p.given || 0); out.bl = +(G.bell || 0).toFixed(1);
    out.tl = G.over ? P.map(p => [Object.fromEntries(Object.entries(p.by || {}).map(([k, v]) => [k, v.map(Math.round)])), p.slain || {}, Math.round(p.dealt || 0), Math.round(p.taken || 0)]) : null; out.ak = G.ask ? [G.ask.v, +Math.max(0, G.ask.l).toFixed(2)] : null;
    out.pw = [+G.pow.toFixed(2), G.powN, ...(G.powAt || [0, 0]).map(Math.round)]; out.nu = [G.nutN, ...(G.nutAt2 || [0, 0]).map(Math.round), ...(q ? [q.id, +q.x.toFixed(1), +q.z.toFixed(1), q.by, q.to] : [])]; out.n = G.foes.filter(f => f.d.core).slice(0, 8).map(f => [f.nest, +(f.hp / f.max).toFixed(2)]);
  }
  Net.send(out);
}
/* the guests of this run in the order of their heroes, '' for one who left */
const seatsOf = () => G.players.slice(1).map(p => p.kind === 'net' ? p.peer : '');
function readWorld(o) {
  const s = o.s; if (!Array.isArray(s) || o.run !== G.run) return; let at = 0; const n = (x, y) => num(s[at++], x, y); G.t = n(0, 1e5); G.lvl = n(1, 999); G.xp = n(0, 1e6); G.kills = n(0, 1e6); G.open = n(0, 15); at++; G.hold = !!s[at++]; const end = s[at++], boss = n(0, 1); G.slams = n(0, 1e5);
  const wave = n(0, 1e5), wx = n(-200, 200), wz = n(-200, 200); if (wave !== G.waveN) { G.waveN = wave; G.waves.push([wx, wz]); } const boom = n(0, 1e5), bx = n(-200, 200), bz = n(-200, 200); if (boom !== G.boomN) { G.boomN = boom; G.booms.push([bx, bz]); }
  G.cleared = Math.floor(n(0, 2 ** 24 - 1)); G.shrines = Math.floor(n(0, 63)); G.mags = Math.floor(n(0, 31)); G.charge = G.charge.map(() => n(0, SHRINE_TIME)); G.pulls = G.pulls.map(() => n(0, MAGNET.time)); map.peaks.forEach(p => { p.hold = n(0, 3); });
  if (Array.isArray(o.q)) for (const p of G.players) {
    const l = o.q[p.i]; if (!Array.isArray(l)) continue; const v = (i, x, y) => num(l[i], x, y), was = p.hp; p.hp = v(0, 0, 1e4); p.down = !!l[1]; p.helpers = p.down ? Math.max(0, Math.floor(v(1, 0, 4)) - 1) : 0; p.rev = v(2, 0, 3); p.inv = l[3] ? .1 : 0; p.fury = v(4, 0, 10); p.swift = v(5, 0, 10); p.kills = v(6, 0, 1e6); p.pts = v(7, 0, 1e8); p.earn = v(15, 0, 1e7);
    if (p !== me) { p.powT = l[10] ? 1 : 0; continue; } if (l[10]) p.powT = 1; if (p.hp < was - 2) { snd('ouch'); G.shake = .3; } if (v(8, 0, 1e5) > (p.got2 || 0)) { p.got2 = v(8, 0, 1e5); const k = Math.floor(v(9, 0, 4)); if (k) gotDrop(k); }
    p.took.forEach((n, i) => { const w = Math.floor(v(11 + i, 0, 1e6)); if (w > n) { p.took[i] = w; gotXp(i, Math.min(30, w - n)); } });
  }
  if (typeof o.f === 'string' && o.f !== G.lastF) { G.lastF = o.f; const byId = new Map(G.foes.map(f => [f.id, f])), nextL = []; for (let i = 0; i + 9 < o.f.length && nextL.length < MAXF; i += 10) { const id = unpack(o.f, i), c = Math.max(0, ABC.indexOf(o.f[i + 2])), k = Math.min(ENEMIES.length - 1, c >> 1), x = unpackPos(o.f, i + 3), z = unpackPos(o.f, i + 5); let f = byId.get(id); if (f && f.k === k) byId.delete(id); else { const d = ENEMIES[k]; f = { id, k, d, x, z, y: (map.ground(x, z) ?? 0) - 1, hp: 1, max: 1, sc: d.sc * (c & 1 ? .6 : 1), t: R() * 6, hit: 0, slow: 0, born: 0, dir: 0 }; } f.tx = x; f.tz = z; f.max = Math.round(2 ** (unpack(o.f, i + 7) / 300)); f.hp = f.max * Math.max(0, ABC.indexOf(o.f[i + 9])) / 90; nextL.push(f); } for (const f of byId.values()) if (f.d.core) { if (Math.hypot(f.x - me.x, f.z - me.z) < 45) blowNest(f); } else if (!f.dead && Math.hypot(f.x - me.x, f.z - me.z) < 45) pop(f); G.foes = nextL; G.boss = nextL.find(f => f.d.boss) || null; }
  if (G.boss) { G.boss.hp = boss * G.boss.max; }
  if (typeof o.g === 'string') { G.gems = []; for (let i = 0; i + 4 < o.g.length && G.gems.length < 130; i += 5) { const c = clamp(ABC.indexOf(o.g[i]), 0, 7); G.gems.push({ v: c > 4 ? GEMS[c - 4][2] : c ? 0 : 1, k: c > 4 ? 0 : c, x: unpackPos(o.g, i + 1), z: unpackPos(o.g, i + 3) }); } }
  if (Array.isArray(o.k)) for (const q of o.k.slice(0, 12)) if (Array.isArray(q) && num(q[0], 0, 1e6) > (G.strikeSeen || 0)) { G.strikeSeen = num(q[0], 0, 1e6); const x = num(q[1], -200, 200), z = num(q[2], -200, 200), r = num(q[3], 1, 8), t = num(q[4], 0, 2); G.strikes.push({ x, z, r, t }); warn(x, z, r, Math.max(.05, t)); }
  if (o.tl && !G.over) readTally(o.tl);
  if (end && !G.over) finish(end === 2);
}

/* ---------- run ---------- */
/* team: the other heroes, each an id or { id, peer }. For a guest it is the whole team, with this player at place seat. */
function begin(mode, team, run, tough = hard, soft = easy, seat = 0) {
  if (G) endRun(); wakeSound(); const T = (Array.isArray(team) ? team : team ? [team] : []).map(q => typeof q === 'string' ? { id: q } : q).slice(0, mode === 'guest' ? MAX_TEAM : MAX_TEAM - 1);
  const seed = run || (fresh ? mapSeed : newSeed()); if (seed !== mapSeed || look) plant(seed); fresh = false;
  G = { mode, hard: tough, easy: soft && !tough, run: seed, t: 0, lvl: 1, xp: 0, kills: 0, got: 0, players: [], foes: [], gems: [], shots: [], bits: [], fx: [], nums: [], waves: [], waveN: 0, waveSeen: 0, booms: [], boomN: 0, boomSeen: 0, spawn: 1, nests: [], cleared: 0, clearSeen: 0, chests: 0, shrines: 0, shrineSeen: 0, charge: [0, 0, 0, 0, 0, 0], mags: 0, magSeen: 0, askMags: 0, pulls: [0, 0, 0, 0, 0], woken: [], open: 0, bonus: 0, seen: 1, slams: 0, slamsSeen: 0, tether: 0, shake: 0, hold: false, heard: now, boss: null, strikes: [], queue: [], stash: [], team: null, pow: 0, powN: 0, powSeen: 0, nut: null, nutN: 0, nutSeen: 0, stage: 0, stageAt: 0, bossAt: RUN_TIME, ask: null, vote: 0, over: false }; teamSeen = 0; stashKey = '';
  if (mode === 'guest') G.players = T.map((q, i) => player(i === seat ? hero : q.id, i, i === seat ? 'me' : 'net', ...spotOf(i))); else { G.players = [player(hero, 0, 'me', ...spotOf(0))]; if (mode !== 'solo') T.forEach((q, i) => G.players.push(Object.assign(player(q.id, i + 1, mode === 'host' ? 'net' : 'bot', ...spotOf(i + 1)), { peer: q.peer }))); }
  me = G.players[seat]; ran = null; coast = 0; openSeen = 0; hitT = 0; painDirs = []; shopNear = useAt = null; wideMap(false); map.peaks.forEach((p, i) => { p.hold = p.lift = p.on = 0; map.spots.beams[i].visible = true; }); for (const [, o] of marks) { o.near = 0; o.stock = null; } yaw = .4; pitch = .36; stage.visible = false; $('menu').hidden = true; $('opts').hidden = true; $('hud').hidden = false; $('jump').hidden = $('stick').hidden = !touch; $('boss').hidden = true; gear(); drawBars(true); fit(); $('c').focus({ preventScroll: true });
  say(mode === 'solo' ? 'Weapons fire on their own. The arrow points to the nearest monster nest.' : 'Weapons fire on their own. The arrow points to the nearest monster nest.');
}
function endRun() { if (!G) return; if (!G.over) { sendLog('left'); reap(false); } G.players.forEach(dropPlayer); for (const l of [G.shots, G.bits, G.fx]) l.forEach(e => free(e.m)); for (const m of beams) m.visible = false; Fx.clear(); [...foeMesh, ...foeFar].forEach(m => m && (m.count = 0)); for (const m of [gemMesh, gemEdge, gemGlow, ...dropMesh, ...glowMesh]) m.count = 0; map.spots.beams.forEach(b => b.visible = true); G = me = null; deck = shop = null; arrow.visible = false; mateWas = ''; huntSeen = 0; for (const i of ['mate', 'cards', 'stop', 'end', 'hud']) $(i).hidden = true; fxc.clearRect(0, 0, vw, vh); }
/* after a run: online players go back to their lobby and stay together, everybody else to the menu */
function leaveRun() { const got = G && !G.over ? acornsFor(G.t, false, G.hard, G.easy) : 0, left = G?.run || 0; if (!Net.room || !Net.role) { toMenu(); nutToast(got); return; } endRun(); lastRun = left; for (const i of ['modes']) $(i).hidden = true; $('menu').hidden = false; stage.visible = true; if (Net.role === 'host') { run = newSeed(); setTimeout(() => { if (!G && Net.room && run !== mapSeed) plant(run); }, 60); } else run = 0; roomPanel(Net.role); drawMenu(); lobbySend(); nutToast(got); }
function nutToast(n) { const t = $('toast'); if (!(n > 0)) return; t.innerHTML = `<i class="nut"></i>+${n} golden acorn${n > 1 ? 's' : ''} earned`; t.hidden = false; clearTimeout(t.t); t.t = setTimeout(() => { t.hidden = true; }, 5000); }
function toMenu() { clearInterval(lob); endRun(); meetServer().then(() => { if (!G) drawMenu(); }, () => {}); Net.close(); menuMate(); drawMenu(); if (!fresh) { $('load').hidden = false; setTimeout(() => { if (!fresh && !G) plant(newSeed()); $('load').hidden = true; }, 60); } $('online').hidden = true; $('modes').hidden = false; $('menu').hidden = false; stage.visible = true; }
const bits = n => { let c = 0; for (; n; n &= n - 1) c++; return c; };
function endScreen(won, rec) {
  $('end').className = 'over ' + (won ? 'won' : 'lost'); $('et').textContent = won ? `${ENEMIES[G.stage % 2 ? GRIM : FIR].name} has fallen` : G.stage ? `Valley ${G.stage + 1} wins` : 'The forest wins'; $('es').textContent = won ? G.stage ? `${G.stage + 1} valleys can sleep in peace again.` : 'The valley can sleep in peace again.' : G.stage ? `You saved ${G.stage === 1 ? 'one valley' : G.stage + ' valleys'}, and that counts as a victory.` : G.t < RUN_TIME && !G.rung ? `You held out for ${clockText(G.t)}. The Hollow Fir wakes at ${clockText(RUN_TIME)}.` : 'You made it to the Hollow Fir. So close!';
  $('leaves').innerHTML = Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 37 + 9) % 100}%;--d:${(-i * 1.37).toFixed(2)}s;--t:${7 + i % 5}s;--z:${8 + i * 5 % 9}px"></i>`).join('');
  $('sum').innerHTML = [[G.hard ? 'Time, hard' : G.easy ? 'Time, easy' : 'Time', clockText(G.t), rec ? 'New best' : `Best ${clockText(G.hard ? bestHard : G.easy ? bestEasy : best)}`], ['Level', G.lvl, ''], ['Nests destroyed', bits(G.cleared), `of ${map.places.nest.length}`], ].map(([k, v, x]) => `<div${x === 'New best' ? ' class="rec"' : ''}><small>${k}</small><b>${v}</b><small>${x}</small></div>`).join('');
  { const cost = SLOT_COST[slots - SLOTS], was = acorns - G.acorns; $('sum').insertAdjacentHTML('beforeend', `<div class="nutbox"><i class="nut"></i><p><b>+${G.acorns}</b> golden acorns${won ? ` <small>${acornsFor(0, true, G.hard, G.easy)} of them for the win</small>` : ''}</p>${cost ? `<div class="nb"><i style="--a:${Math.min(1, was / cost) * 100}%;--b:${Math.min(1, acorns / cost) * 100}%"></i></div><small>${acorns >= cost ? `Weapon slot ${slots + 1} is ready to unlock` : `${acorns} of ${cost} for weapon slot ${slots + 1}`}</small>` : `<small>${acorns} in total</small>`}</div>`); }
  $('tots').textContent = totText(); $('end').classList.remove('stats'); $('eswap').textContent = 'Show the stats';
  const top = Math.max(...G.players.map(p => p.pts)), duo = G.players.length > 1; $('who').className = G.players.length > 2 ? 'many' : ''; $('who').style.setProperty('--k', G.players.length); $('who').innerHTML = [me, ...G.players.filter(p => p !== me)].map((p, i) => `<div class="hero" style="--c:var(--p${p.i + 1});--n:${i}"><img class="face" src="${portrait(p.id)}" alt=""><div class="nm"><h3>${heroOf(p.id).name}</h3><small>${p === me ? 'You' : 'Partner'}</small>${duo && top && p.pts === top ? '<span class="best">Most points</span>' : ''}</div><div class="num"><span><b>${p.kills}</b> kills</span><span><b>${p.pts}</b> points</span></div><div class="kit"><div class="arm"><b>Weapons</b>${Object.keys(p.w).map(k => `<img src="${icon[k]}" alt="${WEAPONS[k].name}" title="${WEAPONS[k].name}">${p.u[k] ? upChips(k, p.u[k]) : ''}`).join('')}</div>${battle(p)}<ul>${Object.keys(STATS).map(k => `<li class="${st(p, k) ? 'has' : ''}"><img src="${icon[k]}" alt=""><span>${STATS[k][0]}</span><b>${statNow(k, st(p, k), p)}</b></li>`).join('')}</ul></div></div>`).join('');
}
/* leaderboard */
let leadBy = 'all'; Board.name = () => nick;
/* the best five runs in the main menu, and my own best one if it is further down */
function drawTop() {
  if (G) return; const all = Board.list(), l = all.slice(0, 5).map((r, i) => [r, i]), mine = all.findIndex(r => r.mine); if (mine > 4) l.push([all[mine], mine]); $('topl').hidden = !l.length;
  $('topl').innerHTML = `<b class="tt">Best runs<small>See all</small></b>${l.map(([r, i]) => `<span class="tr${r.mine ? ' mine' : ''}${i < 3 ? ` m${i + 1}` : ''}${i > 4 ? ' far' : ''}"><b class="rk">${i + 1}</b>${photo('hero-' + r.h)}<span class="tn">${Board.esc(r.name)}${r.hard ? '<i class="hd">Hard</i>' : r.easy ? '<i class="hd ez">Easy</i>' : ''}</span><b class="pt">${r.p.toLocaleString('en')}</b></span>`).join('')}`;
}
function drawLead() {
  drawTop();
  if ($('lead').hidden) return; const l = Board.list().filter(r => leadBy === 'all' || leadBy === (r.hard ? 'hard' : r.easy ? 'easy' : 'normal')), e = v => Board.esc(v);
  for (const b of $('lt3').children) b.setAttribute('aria-pressed', b.dataset.b === leadBy); $('ln').textContent = Board.note || (Board.db ? 'Scores of everyone who plays on this page.' : 'Scores of this device.');
  $('ll').className = l.length > 2 ? 'podium' : ''; $('ll').innerHTML = l.slice(0, 50).map((r, i) => `<li class="${r.mine ? 'mine' : ''}${i < 3 ? ` m${i + 1}` : ''}" style="--h:${heroOf(r.h).shirt};--hd:${heroOf(r.h).shirt2}"><b class="rk">${i + 1}</b><span class="pf2">${photo('hero-' + r.h)}</span><span class="wh"><b>${e(r.name)}${r.mine ? ' <small class="you">You</small>' : ''}</b><small>${heroOf(r.h).name}${r.m ? r.bot ? ' with computer partner' : ` with ${r.mn ? e(r.mn) + ', ' : ''}${heroOf(r.m).name}${r.n > 2 ? ` and ${r.n - 2} more` : ''}` : ', alone'}</small></span><span class="tg">${r.hard ? '<i class="hd">Hard</i>' : r.easy ? '<i class="hd ez">Easy</i>' : ''}${r.won ? '<i class="wn">Won</i>' : ''}<small>${clockText(r.t)}, ${r.k} kills</small></span><b class="pt">${r.p.toLocaleString('en')}</b></li>`).join('') || '<li class="none">No runs yet. Finish one to get on the list.</li>';
}
if (Own.on()) {
  Own.begin(); addEventListener('pagehide', () => Own.flush(true));
  /* the player code: on the leaderboard and in the settings */
  const boxes = [...document.querySelectorAll('.pcode')], show = (b, on) => { const c = b.querySelector('.pmine'); c.innerHTML = (on ? Own.show().split('-') : Array(4).fill('••••')).map(v => `<i>${v}</i>`).join(''); c.classList.toggle('off', !on); c.setAttribute('aria-label', on ? 'Player code ' + Own.show() : 'Player code, hidden'); b.querySelector('.pshow').textContent = on ? 'Hide' : 'Show'; };
  for (const b of boxes) {
    const q = s => b.querySelector(s), copy = q('.pcopy'); b.hidden = false; show(b, false);
    q('.pshow').onclick = () => show(b, q('.pmine').classList.contains('off'));
    copy.onclick = async () => { try { await navigator.clipboard.writeText(Own.show()); copy.textContent = 'Copied'; } catch (e) { /* no access to the clipboard, for example without https: select it for the player */ show(b, true); getSelection().selectAllChildren(q('.pmine')); copy.textContent = 'Now copy it'; } setTimeout(() => copy.textContent = 'Copy code', 2500); };
    q('.puse').onsubmit = async e => { e.preventDefault(); const i = q('.pin'), bad = await otherPlayer(Own.clean(i.value)); q('.ptell').textContent = bad || `Welcome back${nick ? ', ' + nick : ''}. This device now uses that player.`; q('.ptell').classList.toggle('bad', !!bad); if (bad) return; i.value = ''; for (const x of boxes) show(x, false); $('nick').value = nick; if (!G) { menuHero(); drawMenu(); } muteText(); camText(); Own.again?.(); drawLead(); };
    q('.pin').onkeydown = e => e.stopPropagation();
  }
}
function openLead() { $('lead').hidden = false; $('nick').value = nick; Own.again?.(); drawLead(); $('lx').focus(); }
/* settings in the main menu: the same switches as in the pause screen */
$('setb').onclick = () => { $('opts').hidden = false; muteText(); $('ox').focus(); };
const closeOpts = () => { $('opts').hidden = true; $('setb').focus(); }; $('ox').onclick = closeOpts;
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('opts').hidden) closeOpts(); });
$('lx').onclick = () => { $('lead').hidden = true; if (!$('end').hidden) $('again').focus(); };
$('lt3').onclick = e => { const b = e.target.closest('[data-b]'); if (b) { leadBy = b.dataset.b; drawLead(); } };
for (const b of document.querySelectorAll('.lead')) b.onclick = openLead;
for (const f of document.querySelectorAll('.nickf')) f.onsubmit = e => { e.preventDefault(); nick = Board.nick(f.querySelector('input').value); keep(); $('askn').hidden = true; f.querySelector('button').textContent = 'Saved'; setTimeout(() => f.querySelector('button').textContent = 'Save name', 1500); Board.save(); drawLead(); };
for (const i of document.querySelectorAll('.nickf input')) i.onkeydown = e => e.stopPropagation();
/* golden acorns stay with this player and unlock weapon slots for good */
function reap(won) { won = won || G.stage > 0; addTotals(won); const n = acornsFor(G.t, won, G.hard, G.easy) + 10 * Math.max(0, G.stage + (G.won ? 1 : 0) - 1) /* every boss after the first */; acorns += n; keep(); const L = mates(), m = L.find(p => p.kind === 'net') || L[0]; if (me.pts) Board.add({ at: Date.now(), h: me.id, p: me.pts, k: me.kills, t: G.t, hard: G.hard, easy: G.easy, won, m: m?.id || '', mn: m?.kind === 'net' ? m.nick || '' : '', bot: m?.kind === 'bot', n: G.players.length }); return n; }
/* One log per game and player, only on an own server that collects them (LOG_KEY there) and only if the player allows it. It holds numbers about the game and the speed of the device, no names. */
let logT = 0, logF = [];
const logOn = () => !!window.RUN_LOGS && runLogs, logged = (k, ...v) => { if (G?.log && G.log.ev.length < 700) G.log.ev.push([Math.round(G.t), k, ...v]); }, logPace = f => { if (G?.log && !G.hold && !G.over) logF.push(f); };
/* single slow frames, which the average hides: how many took longer than 50 ms, and the longest */
let slowF = 0, longF = 0; const logFrame = s => { if (!G?.log || G.hold || G.over) return; if (s > .05) slowF++; if (s > longF) longF = s; };
/* a hero goes down: what hit last ([seconds before, what, damage]), how many monsters were close, how far the nearest partner was */
function logDown(p) { p.wasDown = true; p.downAt = G.t; logged('down', p.i, G.foes.filter(f => !f.dead && Math.hypot(f.x - p.x, f.z - p.z) < 8).length, mateFar(p), (p.hits || []).map(([t, by, d]) => [+(G.t - t).toFixed(1), by, Math.round(d)])); }
const mateFar = p => { const l = G.players.filter(q => q !== p && up(q)).map(q => Math.hypot(q.x - p.x, q.z - p.z)); return l.length ? Math.round(Math.min(...l)) : -1; };
function logStep(dt) {
  if (!logOn()) return; const L = G.log ||= { ev: [], line: [], fps: [], at: Date.now() }; for (const p of G.players) { if (!!p.down !== !!p.wasDown) { p.wasDown = !!p.down; logged(p.down ? 'down' : 'up', p.i); } } if (G.boss && !L.boss) { L.boss = 1; logged('boss'); } if (G.lvl !== L.lvl) L.lvl = G.lvl;
  if (G.mode === 'guest') L.gap = Math.max(L.gap || 0, now - (G.heard ?? now)); logT -= dt; if (logT > 0) return; logT = 15; logRow(L);
}
/* one line of the series, every 15 seconds and once at the end */
function logRow(L) {
  const f = logF.splice(0).sort((a, b) => a - b), q = v => v ? Math.round(1 / v) : 0;
  if (L.line.length < 160) L.line.push([Math.round(G.t), G.lvl, G.kills, G.foes.length, ...[0, 1].map(i => G.players[i] ? Math.round(G.players[i].hp / maxHp(G.players[i]) * 100) : -1), Math.round(me.earn), bits(G.cleared), q(f[f.length >> 1]), q(f[f.length - 1]), level, ...[0, 1].flatMap(i => [Math.round(G.players[i]?.dealt || 0), Math.round(G.players[i]?.taken || 0)]), G.boss ? +(G.boss.hp / G.boss.max).toFixed(2) : -1, ...G.players.slice(2).flatMap(p => [Math.round(p.hp / maxHp(p) * 100), Math.round(p.dealt || 0), Math.round(p.taken || 0)]), G.foes.filter(f => !f.dead && Math.hypot(f.x - me.x, f.z - me.z) < 8).length, mateFar(me), slowF, Math.round(longF * 1000), +(L.gap || 0).toFixed(1)]); slowF = longF = L.gap = 0;
}
function sendLog(end) {
  const L = G?.log; if (!L || L.sent || !logOn() || G.t < 15) return; L.sent = 1; for (const p of G.players) if (p.down && !p.wasDown) { p.wasDown = true; logged('down', p.i); } if (L.line[L.line.length - 1]?.[0] !== Math.round(G.t)) logRow(L); let gpu = ''; try { const c = ren.getContext(), x = c.getExtension('WEBGL_debug_renderer_info'); gpu = x ? String(c.getParameter(x.UNMASKED_RENDERER_WEBGL)).slice(0, 90) : ''; } catch (e) {}
  const o = { v: 2, game: G.run, version: (document.body.textContent.match(/Version (\w+)/) || [])[1] || '', mode: G.mode, hard: !!G.hard, easy: !!G.easy, me: me.i, end, t: Math.round(G.t), lvl: G.lvl, kills: G.kills, players: G.players.map(p => ({ hero: p.id, kind: p.kind, slots: p.slots, w: p.w, u: p.u, s: p.s, kills: p.kills, pts: p.pts, dealt: Math.round(p.dealt || 0), taken: Math.round(p.taken || 0), crystals: p.took, by: Object.fromEntries(Object.entries(p.by || {}).map(([k, v]) => [k, v.map(Math.round)])), slain: p.slain || {}, ban: p.ban, drops: p.drops || 0, spent: Math.round(p.spent || 0), earn: Math.round(p.earn), hurtBy: Object.fromEntries(Object.entries(p.hurtBy || {}).map(([k, v]) => [k, v.map(Math.round)])), healBy: Object.fromEntries(Object.entries(p.healBy || {}).map(([k, v]) => [k, Math.round(v)])) })), stage: G.stage, columns: 't,level,kills,foes,hpA%,hpB%,coins,nests,fps,fpsWorst,graphics,dealtA,takenA,dealtB,takenB,boss' + G.players.slice(2).map((_, i) => ['C', 'D'][i]).map(k => `,hp${k}%,dealt${k},taken${k}`).join('') + ',foesNear,partnerFar,slowFrames,longestMs,hostGap', line: L.line, events: L.ev, device: { gpu, cores: navigator.hardwareConcurrency || 0, touch: !!touch, w: vw, h: vh, dpr: +(devicePixelRatio || 1).toFixed(2), ratio: +ratio.toFixed(2), graphics: gfx, level } };
  /* the server takes 64 KB: first the offers go, then the end of the event list */ if (JSON.stringify(o).length > 58000) o.events = o.events.filter(e => e[1] !== 'offer'); if (JSON.stringify(o).length > 58000) o.events = o.events.slice(0, 150); Own.log(o);
}
addEventListener('pagehide', () => { if (G && !G.over) sendLog('closed'); });
function finish(won) { if (G.over) return; G.over = true; G.won = won; sendLog(won ? 'won' : 'lost'); G.acorns = reap(won); deck = shop = null; arrow.visible = false; $('mate').hidden = $('cards').hidden = $('stop').hidden = true; document.exitPointerLock?.(); const rec = G.t > (G.hard ? bestHard : G.easy ? bestEasy : best); if (rec) { if (G.hard) bestHard = Math.round(G.t); else if (G.easy) bestEasy = Math.round(G.t); else best = Math.round(G.t); keep(); } snd(won ? 'win' : 'lose'); endScreen(won, rec); $('hud').hidden = true; $('end').hidden = false; $('again').textContent = Net.room ? 'Back to the lobby' : 'Back to the heroes'; $('askn').hidden = !!nick || !me.pts; /* the button is not focused and sleeps for a moment: a jump or a tap meant for the game must not close this screen */ document.activeElement?.blur?.(); $('again').disabled = true; setTimeout(() => $('again').disabled = false, 1200); G.overAt = performance.now(); replayText(); }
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
/* what the online partner is doing while the game waits: pause, card, shop or nothing */
const mateDoes = m => { return !G || !m || m.kind !== 'net' || G.over ? '' : m.paused ? 'pause' : G.team ? heldBy(m.i) >= 0 ? 'set' : 'card' : m.picking === 2 ? 'shop' : ''; };
const DOES = { set: ['has chosen a card', '', 'Chosen'], pause: ['paused the game', 'The game goes on when they come back.', 'Paused'], card: ['is choosing a card', 'The game goes on after their choice.', 'Choosing'], shop: ['is shopping at the trader', 'The game goes on after their visit.', 'Trader'] }; let mateWas = '';
function mateCard() {
  const M = mates(), many = M.length > 1, left = many && G.team ? M.filter(p => heldBy(p.i) < 0).length : 0, m = many ? M.find(p => mateDoes(p) === 'pause') || M.find(p => mateDoes(p) === 'shop') || M[0] : M[0], bot1 = m?.kind === 'bot' && !!G.team && !!deck, took = G.team && m ? heldBy(m.i) : -1, d = many && G.team && mateDoes(m) !== 'pause' ? left ? 'card' : 'set' : bot1 ? took >= 0 ? 'set' : 'card' : mateDoes(m), mine = !!deck || !$('stop').hidden, big = d === 'pause' && !mine, key = d + big + mine + m?.id + took + left + (many && G.team ? M.map(p => +(heldBy(p.i) >= 0)).join('') : '') + (G.team?.n || 0); $('mate').hidden = !big; if (big) { $('msg').hidden = true; msgT = 0; }
  if (big && d !== 'pause') $('mate').querySelector('.tm i').style.width = m.left * 100 + '%';
  if (key === mateWas) return; mateWas = key; const look = d === 'card' ? 'choosing' : d /* .card is the look of an upgrade card */, name = m ? heroOf(m.id).name : '', net = online();
  if (big) { const b = $('mate'); b.className = look; b.style.setProperty('--c', COL[m.i]); b.querySelector('img').src = portrait(m.id); b.querySelector('b').textContent = `${name} ${DOES[d][0]}`; b.querySelector('span').textContent = DOES[d][1]; snd('mate'); }
  for (const e of document.querySelectorAll('.mstat')) { e.hidden = !(net || bot1) || !mine; e.style.setProperty('--c', COL[m?.i || 0]); e.className = 'mstat ' + (many && G.team && d !== 'pause' ? 'each' : look); e.innerHTML = `<i class="ic"></i>${many && G.team && d !== 'pause' ? M.map(p => { const ok = heldBy(p.i) >= 0; return `<span class="who1${ok ? ' ok' : ''}" style="--c:${COL[p.i]}"><img src="${portrait(p.id)}" alt=""><span><b>${safeText(personName(p))}</b><small>${ok ? '✓ Has chosen' : 'Still choosing'}</small></span></span>`; }).join('') : d === 'set' && G.team ? `${name} chose ${isOwn(G.team.c[took]) ? 'a card of their own' : cardName(asFor(m, G.team.c[took]))}` : bot1 ? `${name} waits for your choice` : d ? `${name} ${DOES[d][0]}${d === 'pause' || d === 'set' ? '' : ' too'}` : shop ? `The game goes on. You are safe here for ${SHIELD} s` : many ? 'The others wait for you' : `${name} is ready and waits for you`}`; }
}
const input = { x: 0, z: 0, jump: -9 }, keys = {}; let yaw = .4, pitch = .36;
/* Choosing a card must not stop a run: the hero keeps going the same way for a moment (in the air until landing), or until the player steers again. */
const COAST = .8; let ran = null, coast = 0;
function step(dt) {
  if (G.moving) return;
  sync(dt); if (!G) return; replayStep(); const guest = G.mode === 'guest', paused = !$('stop').hidden; for (const p of G.players) p.inv = Math.max(0, p.inv - dt);
  if (!guest) { const L = G.players.filter(p => p.kind === 'net'); G.hold = !!(G.team || G.ask || (shop && !L.length) || L.some(p => p.stage !== G.stage || p.paused) || paused); }
  if (paused2()) dt0 += frameMs; // a pause also stops the time at the trader
  if (shop && (me.down || (online() && performance.now() - dt0 > PICK_TIME))) closeDeck();
  draft(); askStep(); if (G.moving || G.over) return; if (!G.hold) bellStep(dt); { const left = !online() ? -1 : shop ? 1 - (performance.now() - dt0) / PICK_TIME : G.team ? G.team.l : -1; $('left').hidden = left < 0; if (left >= 0) $('left').firstChild.style.width = clamp(left, 0, 1) * 100 + '%'; }
  for (const p of G.players) { const s = online() && (p === me ? !!shop : p.picking === 2); p.shield = clamp((p.shield ?? SHIELD) + (s ? -dt : dt * .25), 0, SHIELD); p.safe = s && p.shield > 0; }
  mateCard(); if (G.over) { Fx.step(dt, now); G.players.forEach(p => show(p, dt)); return; }
  if (G.hold) { if (G.team && ran) coast = COAST; G.players.forEach(p => { if (G.team && p === me) { show(p, dt * .02); return; } p.mv = p.mv && p.kind === 'net'; show(p, dt * .3); }); return; }
  let x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + input.x, z = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + input.z; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (paused || shop) x = z = 0; const c = Math.cos(yaw), s = Math.sin(yaw);
  let wx = x * c + z * s, wz = -x * s + z * c; if (l > .05 || paused || shop || me.down) { ran = l > .05 && !me.down ? { x: wx, z: wz } : null; coast = 0; } else if (coast > 0 && ran) { coast = me.air > .12 ? Math.max(coast - dt, .01) : coast - dt; wx = ran.x; wz = ran.z; } else ran = null;
  { me.wall = !me.down && me.air < .12 && me.stuck && wallAt(me, wx, wz) && !ledge(me, wx, wz) ? (me.wall || 0) + dt : 0; if (me.wall > .7 && (G.wallTip || 0) < 2) { G.wallTip = (G.wallTip || 0) + 1; me.wall = -6; say('Jump at the wall and keep running to climb it.'); } }
  if (!me.down) walk(me, wx, wz, dt, now - input.jump < .12 || (keys[' '] && !paused) || (touch && autoHop && ledge(me, wx, wz))); if (touch) steerCam(dt);
  for (const p of G.players) { p.fury = Math.max(0, p.fury - dt); p.swift = Math.max(0, p.swift - dt); if (p.kind === 'bot') bot(p, dt); p.sip = Math.min(LEECH, (p.sip ?? LEECH) + LEECH * dt); if (!guest && up(p) && st(p, 'regen')) heal(p, .1 * st(p, 'regen') * dt, 'regen'); if (up(p) && !carries(p)) fire(p, dt); else { p.orb.forEach(free); p.orb = []; free(p.cloud); p.cloud = null; } show(p, dt); }
  if (!guest) { G.t += dt; director(dt); gemStep(dt); } moveFoes(dt); if (G.over) return; huntCall(); moveShots(dt); blasts(); duoStep(dt); powerStep(dt); nutStep(dt); coop(dt); healMarks(dt); chestMagic(dt); nuts(); placeStep(dt); Fx.step(dt, now);
  for (const b of G.bits) { b.l -= dt; b.v.y -= 20 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 9; if (b.l <= 0) b.end = 1; }
  for (const f of G.fx) { f.l -= dt; const u = 1 - f.l / f.L; if (f.bolt) f.m.scale.x = f.m.scale.z = .06 * (1 - u); else if (f.still) f.m.scale.setScalar(f.r); else if (f.pop) f.m.scale.set(f.r * .5, Math.max(.01, f.r * 2.4 * Math.sin(Math.min(1, u * 1.15) * PI)), f.r * .5); else f.m.scale.setScalar(Math.max(.01, f.r * Math.sqrt(clamp(u, 0, 1)))); if (f.l <= 0) f.end = 1; }
  for (const k of ['shots', 'bits', 'fx']) G[k] = G[k].filter(e => { if (e.end) free(e.m); return !e.end; }); G.foes = G.foes.filter(f => !f.dead); G.gems = G.gems.filter(g => !g.end);
  logStep(dt);
  if (!guest && G.mode === 'solo' && !G.told && map.peaks.some(p => Math.hypot(p.t.x - me.x, p.t.z - me.z) < 7)) { G.told = 1; say('Stand on one of the plates for 3 seconds to open the golden chest.'); }
  if (guest && now - G.heard > 2.5) say('Waiting for the connection to the host');
}

/* ---------- drawing ---------- */
const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
function drawFoes() { const lod = LEVELS[level].lod; [...foeMesh, ...foeFar].forEach(m => m && (m.count = 0)); for (const f of G.foes) { const m = foeFar[f.k] && (f.x - cam.position.x) ** 2 + (f.z - cam.position.z) ** 2 > lod * lod ? foeFar[f.k] : foeMesh[f.k]; if (f.dead || m.count >= m.instanceMatrix.count) continue; const hop = f.d.core ? 0 : f.d.boss ? Math.abs(Math.sin(f.t * 2)) * .3 : Math.abs(Math.sin(f.t * (f.d.fly ? 2.4 : 8))), s = f.sc * f.born * (f.hit > 0 ? 1.16 : 1) * (f.d.core ? 1 + Math.sin(now * 5 + f.id) * .05 : 1); mtx.compose(pv.set(f.x, f.y + (f.d.fly || 0) + hop * .22, f.z), qt.setFromEuler(eu.set(0, f.dir, f.d.fly || f.d.core ? 0 : Math.sin(f.t * 8) * .08)), sv.set(s * (1.04 - hop * .07), s * (.95 + hop * .1), s * (1.04 - hop * .07))); const q = m.geometry.attributes.inst; q.array[m.count * 2] = f.t * (f.d.boss ? 3 : f.d.fly ? 4 : 5 + f.d.sp); q.array[m.count * 2 + 1] = Math.min(1, f.hit * 7); m.setMatrixAt(m.count++, mtx); } for (const m of [...foeMesh, ...foeFar]) if (m) { m.visible = m.count > 0; if (!m.count) continue; const q = m.geometry.attributes.inst; m.instanceMatrix.updateRange.count = m.count * 16; q.updateRange.count = m.count * 2; m.instanceMatrix.needsUpdate = q.needsUpdate = true; } for (const m of [gemMesh, gemEdge, gemGlow, ...dropMesh, ...glowMesh]) m.count = 0; for (const g of G.gems) { if (g.k) { const m = dropMesh[g.k - 1], w = glowMesh[g.k - 1]; if (!m || m.count >= 24) continue; const y = map.ground(g.x, g.z) ?? 0; mtx.compose(pv.set(g.x, y + 1.15 + Math.sin(now * 3 + g.x) * .15, g.z), qt.setFromEuler(eu.set(0, now * 2.2, 0)), sv.set(1.25, 1.25, 1.25)); m.setMatrixAt(m.count++, mtx); const s = 1 + Math.sin(now * 5) * .12; mtx.compose(pv.set(g.x, y + .1, g.z), qt.identity(), sv.set(s, 1, s)); w.setMatrixAt(w.count++, mtx); continue; } const m = gemMesh; if (m.count >= m.instanceMatrix.count) continue; const i = m.count, y = map.ground(g.x, g.z) ?? 0, c = gemCol[gemTier(g.v)]; pv.set(g.x, y + .62 + Math.sin(now * 4 + g.x) * .1, g.z); qt.setFromEuler(eu.set(0, now * 3 + g.x, 0)); m.setMatrixAt(i, mtx.compose(pv, qt, sv.set(.25, .42, .25))); gemEdge.setMatrixAt(i, mtx.compose(pv, qt, sv.set(.31, .5, .31))); pv.y = y + .09; const s = .72 + Math.sin(now * 5 + g.z) * .07; gemGlow.setMatrixAt(i, mtx.compose(pv, qt.identity(), sv.set(s, 1, s))); m.setColorAt(i, c); gemGlow.setColorAt(i, c); m.count = gemEdge.count = gemGlow.count = i + 1; } for (const m of [gemMesh, gemEdge, gemGlow, ...dropMesh, ...glowMesh]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
/* The end screen needs a free view of the hero: look all around, take the lowest angle with a wide enough gap, start in its middle and stay inside it. */
const viewRoom = (yw, pt, far) => { const cp = Math.cos(pt); for (let t = 1; t <= far; t += .4) { const x = me.x + Math.sin(yw) * cp * t, z = me.z + Math.cos(yw) * cp * t, y = me.y + 1.9 + Math.sin(pt) * t, g = map.ground(x, z), b = map.blocked(x, z, .3); if ((g !== null && g > y - .6) || (b && b[2] === 2.2 && y < (g ?? 0) + 5)) return t; } return far; };
function endView() {
  const N = 48, far = (vw < vh ? 11 : 9.2) + .6; let best = null;
  for (const pt of [.22, .4, .6, .85, 1.1, 1.3]) { const ok = Array.from({ length: N }, (_, i) => viewRoom(i / N * 6.2832, pt, far) >= far); if (ok.every(Boolean)) { best = { pt, mid: yaw, half: 0, all: 1 }; break; } let run = 0, r = [0, 0]; for (let i = 0; i < N * 2; i++) { run = ok[i % N] ? run + 1 : 0; if (run > r[0]) r = [run, i]; } const v = { pt, mid: (r[1] - (r[0] - 1) / 2) / N * 6.2832, half: Math.max(0, (r[0] - 1) / 2 - 1.5) / N * 6.2832, n: r[0] }; if (!best || v.n > best.n) best = v; if (r[0] >= 9) break; }
  G.view = { ...best, t: 0 }; yaw = best.mid; pitch = best.pt; me.cd2 = far - .6; for (const f of G.fx) f.m.visible = false; /* rings and spikes of the last fight would stand still in the picture */
}
function follow(dt) { const p = me; if (G.over) { if (!G.view) endView(); if (!calm) { const v = G.view; v.t += dt; if (v.all) yaw += dt * .13; else yaw = v.mid + v.half * Math.sin(v.t * .13 / Math.max(.2, v.half)); } } p.cy = p.cy === undefined ? p.y : p.cy + (p.y - p.cy) * Math.min(1, dt * 9); const hx = p.x, hy = p.cy + 1.9, hz = p.z, cp = Math.cos(pitch), dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp, far = vw < vh ? 11 : 9.2; let D = far; for (let t = 1; t <= far; t += .4) { const g = map.ground(hx + dx * t, hz + dz * t), b = map.blocked(hx + dx * t, hz + dz * t, .3); if ((g !== null && g > hy + dy * t - .35) || (b && b[2] === 2.2 && hy + dy * t < g + 5)) { D = Math.max(1.8, t - .4); break; } } p.cd2 = p.cd2 === undefined ? D : p.cd2 + (D - p.cd2) * Math.min(1, dt * (D < p.cd2 ? 14 : 4)); const k = G.shake = Math.max(0, G.shake - dt); cam.position.set(hx + dx * p.cd2 + (R() - .5) * k * .7, hy + dy * p.cd2 + (R() - .5) * k * .7, hz + dz * p.cd2); cam.lookAt(hx, hy - (G.over ? vw < vh ? 4.2 : 2.4 : 0), hz); }
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
/* a speech bubble over the partner's head with a sign for pause or cards */
function bubble(m) {
  const d = mateDoes(m); if (!d) return; pv.set(m.x, m.y + 2.35, m.z).project(cam); if (pv.z >= 1) return; const x = clamp((pv.x + 1) / 2 * vw, 34, vw - 34), y = clamp((1 - pv.y) / 2 * vh + (calm ? 0 : Math.sin(now * 4) * 3), 40, vh - 40);
  fxc.save(); fxc.translate(x, y); fxc.fillStyle = COL[m.i]; fxc.strokeStyle = '#0b2530'; fxc.lineWidth = 4; fxc.beginPath(); fxc.moveTo(-7, 19); fxc.lineTo(0, 32); fxc.lineTo(7, 19); fxc.arc(0, 0, 22, 1.2, 1.94 + 2 * PI - 2 * PI, false); fxc.closePath(); fxc.stroke(); fxc.fill(); fxc.beginPath(); fxc.arc(0, 0, 22, 0, 7); fxc.fill(); fxc.fillStyle = '#0b2530';
  if (d === 'pause') { fxc.fillRect(-9, -10, 6, 20); fxc.fillRect(3, -10, 6, 20); } else for (const a of [-.42, 0, .42]) { fxc.save(); fxc.translate(0, 9); fxc.rotate(a); fxc.fillStyle = a ? '#0b2530' : '#fff'; fxc.lineWidth = 2; fxc.fillRect(-5, -20, 10, 16); fxc.strokeRect(-5, -20, 10, 16); fxc.restore(); } fxc.restore();
}
function overlay(dt) { fxc.clearRect(0, 0, vw, vh); if (G.over) return; fxc.textAlign = 'center'; mates().forEach(bubble); fxc.font = `900 ${vh < 480 ? Math.round(21 * .7) : 21}px \"Londrina Solid\",Impact,sans-serif`; fxc.lineWidth = 4; fxc.strokeStyle = '#0b2530'; const at = (x, y, z) => { pv.set(x, y, z).project(cam); return pv.z < 1 && [(pv.x + 1) / 2 * vw, (1 - pv.y) / 2 * vh]; }; foeBars(at); painArcs(dt); drawCoins(dt, at); for (const n of G.nums.some(n => n.hit === 2) ? [...G.nums].sort((a, b) => (a.hit === 2) - (b.hit === 2)) : G.nums) { /* critical hits on top */ n.l -= dt; if (n.l <= 0) continue; if (!n.hit) n.y += dt * (n.slow ? .4 : 2); const q = at(n.x, n.y, n.z); if (!q) continue; if (n.hit) { hitNumber(n, q); continue; } fxc.globalAlpha = clamp(n.l * 3, 0, 1); fxc.strokeText(n.t, ...q); fxc.fillStyle = n.c; fxc.fillText(n.t, ...q); } fxc.globalAlpha = 1; for (const [i, h] of G.mode === 'guest' ? G.nestHp || [] : G.foes.filter(f => f.d.core).map(f => [f.nest, f.hp / f.max])) { const o = map.places.nest[i]; if (!o || Math.hypot(o.x - me.x, o.z - me.z) > 32) continue; if (!G.nestTold) { G.nestTold = 1; say('Destroy the nest. Until then it breeds more monsters.'); } const q = at(o.x, o.t.y + 3.1, o.z); if (!q) continue; fxc.fillStyle = '#0b2530'; fxc.fillRect(q[0] - 48, q[1] - 7, 96, 14); fxc.fillStyle = '#ff5a3c'; fxc.fillRect(q[0] - 45, q[1] - 4, 90 * clamp(h, 0, 1), 8); fxc.font = `900 ${vh < 480 ? Math.round(18 * .7) : 18}px \"Londrina Solid\",Impact,sans-serif`; fxc.strokeText(ENEMIES[CORE + o.breed].name, q[0], q[1] - 12); fxc.fillStyle = '#fff'; fxc.fillText(ENEMIES[CORE + o.breed].name, q[0], q[1] - 12); }
  fxc.font = `900 ${vh < 480 ? Math.round(22 * .7) : 22}px \"Londrina Solid\",Impact,sans-serif`; if (arrow.visible) { const n = nextNest(), q = at(arrow.position.x, arrow.position.y + .7, arrow.position.z); if (n && q) { const t = `${ENEMIES[CORE + n.breed].name}, ${Math.round(Math.hypot(n.x - me.x, n.z - me.z))} m`; fxc.strokeText(t, ...q); fxc.fillStyle = '#ffb59c'; fxc.fillText(t, ...q); } } drawGain(dt, at); bellSign(at); nutSigns(); fxc.font = `900 ${vh < 480 ? Math.round(22 * .7) : 22}px "Londrina Solid",Impact,sans-serif`; if (!touch) keyCaps(at); for (const [k, o, i] of marks) { if (k === 'nest' || Math.hypot(o.x - me.x, o.z - me.z) > 20 || (!touch && useAt && canPress() && useAt.k === k && (k === 'shop' ? o === shopNear : useAt.i === i))) continue; const used = (k === 'shrine' ? G.shrines : k === 'chest' ? G.chests : k === 'magnet' ? G.mags : 0) & 1 << i; if (used && k === 'chest' && (o.box.k < 2.6 || Math.hypot(o.x - me.x, o.z - me.z) > 9)) continue; const q = at(o.x, o.t.y + (k === 'chest' ? 2 : k === 'shop' ? 4.2 : 3.9), o.z); if (!q) continue; const t = k === 'chest' ? used ? 'Chest, already opened' : `Chest, ${chestCost(me)} coins` : k === 'shop' ? touch ? 'Trader' : o === shopNear ? '' : 'Trader' : k === 'magnet' ? G.pulls[i] > 0 ? `Suction machine: ${Math.ceil(G.pulls[i])} s left` : used ? 'Suction machine, already used' : `Suction machine, ${lower(me, MAGNET.cost)} coins` : used ? 'Shrine, already used' : G.charge[i] > .05 ? `Shrine ${Math.floor(G.charge[i] / SHRINE_TIME * 100)}%` : `Shrine, stand in the circle for ${SHRINE_TIME} s`; fxc.strokeText(t, ...q); fxc.fillStyle = used && !(k === 'magnet' && G.pulls[i] > 0) ? '#a9b4c0' : (k === 'chest' && purse(me) < chestCost(me)) || (k === 'magnet' && !used && purse(me) < lower(me, MAGNET.cost)) ? '#ffb0a0' : '#fff6d8'; fxc.fillText(t, ...q); } G.nums = G.nums.filter(n => n.l > 0); for (const p of G.players) if (p.down) { const q = at(p.x, p.y + 1.6, p.z); if (!q) continue; fxc.lineWidth = 9; fxc.strokeStyle = '#0b2530'; fxc.beginPath(); fxc.arc(...q, 24, 0, 7); fxc.stroke(); fxc.strokeStyle = '#7dffe0'; fxc.beginPath(); fxc.arc(...q, 24, -PI / 2, -PI / 2 + p.rev / 3 * 2 * PI); fxc.stroke(); const t = p.rev > .05 ? `Reviving ${Math.floor(p.rev / 3 * 100)}%${p.helpers > 1 ? `, ${p.helpers} helping` : ''}` : p === me ? 'Wait for a partner' : 'Needs help'; fxc.lineWidth = 5; fxc.strokeStyle = '#0b2530'; fxc.strokeText(t, q[0], q[1] - 34); fxc.fillStyle = p.rev > .05 ? '#7dffe0' : '#ff9ab0'; fxc.fillText(t, q[0], q[1] - 34); } mates().forEach(mateArrow); drawGot(at, dt); }
let hitT = 0;
/* what a partner needs from me right now: help up, the second plate of a golden chest, or company at a shrine. m: who it is */
function mateNeeds() {
  if (me.down || G.over) return null; const L = mates().sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)), name = m => heroOf(m.id).name, flat = Math.hypot; let m = L.find(m => m.down); if (m) return flat(m.x - me.x, m.z - me.z) > 3 ? { m, k: 'cpr', t: `${name(m)} is down. Revive them` } : null;
  m = called(); if (m) { const near = flat(m.x - me.x, m.z - me.z) < POWER.near + 3, key = touch ? 'tap the button' : 'press E'; return { m, k: 'pow', near, t: near ? `${name(m)} starts the team attack: ${key}!` : `${name(m)} calls you for the team attack: ${key} and run to them` }; }
  if (!map.peaks.some(c => plateOf(c, me))) for (const m of L) if (map.peaks.some((c, i) => !(G.open & 1 << i) && plateOf(c, m) && c.on < 2)) return { m, k: 'chest', t: `${name(m)} waits for you at the golden chest` };
  if (map.places.shrine.some((o, k) => !(G.shrines & 1 << k) && flat(o.x - me.x, o.z - me.z) <= 3.4)) return null;
  for (const m of L) if (map.places.shrine.some((o, k) => !(G.shrines & 1 << k) && G.charge[k] > .4 && flat(o.x - m.x, o.z - m.z) < 3.4)) return { m, k: 'shrine', t: `${name(m)} charges a shrine. Together it is faster` }; return null;
}
let needWas = '', needs = null; function drawNeeds() { needs = mateNeeds(); const b = $('need'), k = needs ? needs.k + needs.m.i : ''; b.hidden = !needs || !!deck; if (needs) { const m = needs.m, t = needs.near ? needs.t : `${needs.t}, ${Math.round(Math.hypot(m.x - me.x, m.z - me.z))} m`; if (b.t !== t) { b.t = t; b.querySelector('span').textContent = t; } if (k !== needWas) { b.className = needs.k; b.querySelector('img').src = portrait(m.id); b.style.setProperty('--c', COL[m.i]); snd('need'); if (needs.k === 'pow') snd('horn'); } } needWas = k; }
/* where the partner is: a sign over the head, or an arrow at the edge of the screen when out of view */
/* a key with an E above everything that can be used: small and pale from afar, large and bouncing where the key works */
function keyCaps(at) {
  if (!canPress()) return; const P = map.places, l = [], add = (o, y, h, id) => { const d = Math.hypot(o.x - me.x, o.z - me.z); if (d < 15) l.push([d, o.x, y + h, o.z, useAt?.k === id || useAt?.k + useAt?.i === id]); };
  P.chest.forEach((c, i) => { if (!(G.chests & 1 << i)) add(c, c.t.y, 2.9, 'chest' + i); }); P.magnet.forEach((c, i) => { if (!((G.mags | G.askMags) & 1 << i)) add(c, c.t.y, 3.5, 'magnet' + i); }); P.shop.forEach(c => add(c, c.t.y, 5.2, c === shopNear ? 'shop' : '')); if (me.act !== 'r') for (const m of mates()) if (m.down) add(m, m.y, 2.6, Math.hypot(m.x - me.x, m.z - me.z) < 2.6 ? 'r' : '');
  let spot = null; for (const [d, x, y, z, on] of l) {
    const q = at(x, y - (on ? .5 : 0), z); if (!q) continue; if (on) { spot = q; continue; } /* the one in reach gets the full prompt */ const s = (on ? 21 + (calm ? 0 : Math.sin(now * 7) * 2.5) : 12) * (vh < 480 ? .75 : 1), py = Math.max(s + 14, q[1] - (on && !calm ? Math.abs(Math.sin(now * 3.5)) * 7 : 0)), box = (dy, c) => { const r = s * .32, X = q[0] - s, Y = py - s + dy, w = s * 2; fxc.beginPath(); fxc.moveTo(X + r, Y); fxc.arcTo(X + w, Y, X + w, Y + w, r); fxc.arcTo(X + w, Y + w, X, Y + w, r); fxc.arcTo(X, Y + w, X, Y, r); fxc.arcTo(X, Y, X + w, Y, r); fxc.closePath(); fxc.fillStyle = c; fxc.fill(); };
    fxc.save(); fxc.globalAlpha = on ? 1 : clamp((15 - d) / 6, 0, .8); const lack = on && useAt.lack; box(s * .3, '#0b2530'); if (on) { fxc.shadowColor = lack ? '#ff8a7a' : '#ffd24a'; fxc.shadowBlur = 22; } box(0, on ? lack ? '#c9d3d6' : '#ffd24a' : '#f2fffc'); fxc.shadowBlur = 0; fxc.fillStyle = '#0b2530'; fxc.textAlign = 'center'; fxc.textBaseline = 'middle'; fxc.font = `900 ${Math.round(s * 1.45)}px "Londrina Solid",Impact,sans-serif`; fxc.fillText('E', q[0], py + s * .06); fxc.restore();
  }
  const b = $('use').style; if (spot) { const w = $('use').offsetWidth / 2 + 8; b.left = clamp(spot[0], w, vw - w) + 'px'; b.top = clamp(spot[1], 165, vh - 90) + 'px'; b.bottom = 'auto'; b.translate = '0 -100%'; } else b.left = b.top = b.bottom = b.translate = '';
}
function mateArrow(m) {
  const call = needs?.m === m; if (m.down && Math.hypot(m.x - me.x, m.z - me.z) < 5) return; const l = Math.hypot(m.x - me.x, m.z - me.z); pv.set(m.x, m.y + 2.5, m.z).project(cam); const back = pv.z >= 1; let x = pv.x * (back ? -1 : 1), y = -pv.y * (back ? -1 : 1); const off = back || Math.abs(x) > .93 || Math.abs(y) > .86, c = COL[m.i], name = `${heroOf(m.id).name}, ${Math.round(l)} m`; fxc.lineWidth = 4; fxc.strokeStyle = '#0b2530'; fxc.font = `900 ${vh < 480 ? Math.round(20 * .7) : 20}px \"Londrina Solid\",Impact,sans-serif`;
  if (!off) { if (mateDoes(m)) return; const px = (x + 1) / 2 * vw, py = Math.max(l > 7 ? 46 : 24, (y + 1) / 2 * vh); fxc.fillStyle = c; fxc.beginPath(); fxc.moveTo(px - 10, py - 12); fxc.lineTo(px + 10, py - 12); fxc.lineTo(px, py + 2); fxc.closePath(); fxc.stroke(); fxc.fill(); if (l > 7) { fxc.strokeText(name, px, py - 18); fxc.fillText(name, px, py - 18); } return; }
  const L = Math.hypot(x, y) || 1, ex = vw / 2 - (vw < 700 ? 40 : vh < 480 ? 160 : 110), ey = vh / 2 - (vh < 480 ? 60 : 130), dx = x / L, dy = y / L, k = Math.min(ex / Math.max(.001, Math.abs(dx)), ey / Math.max(.001, Math.abs(dy))), px = vw / 2 + dx * k, py = Math.max(vh < 480 ? 130 : 200, vh / 2 + dy * k), s = (call ? 1.35 : 1) * (calm ? 1 : 1 + Math.sin(now * (call ? 10 : 5)) * (call ? .16 : .07));
  fxc.save(); fxc.translate(px, py); fxc.rotate(Math.atan2(dy, dx)); fxc.scale(s, s); fxc.fillStyle = c; fxc.lineJoin = 'round'; fxc.lineWidth = 7; fxc.beginPath(); fxc.moveTo(30, 0); fxc.lineTo(-10, -20); fxc.lineTo(-2, 0); fxc.lineTo(-10, 20); fxc.closePath(); fxc.stroke(); fxc.fill(); fxc.restore(); const ty = py + (dy > .5 ? -30 : 42); fxc.lineWidth = 4; const tx = clamp(px, 66, vw - 66); fxc.strokeText(name, tx, ty); fxc.fillStyle = c; fxc.fillText(name, tx, ty);
}
let hudT = 0, mapN = 0; function drawBars(full) { if (full) $('bars').innerHTML = G.players.map((p, i) => `<div class="bar" style="color:${COL[i]}"><span>${heroOf(p.id).name}${p === me ? ', you' : ''}<em hidden></em></span><div><i style="background:${COL[i]}"></i><u></u></div><small></small></div>`).join(''); G.players.forEach((p, i) => { const b = $('bars').children[i]; if (!b) return; const hu = clamp(p.hp / maxHp(p), 0, 1); b.querySelector('i').style.width = hu * 100 + '%'; b.querySelector('u').textContent = p.down ? 'Down' : `${Math.ceil(p.hp)} / ${maxHp(p)}`; b.classList.toggle('low', hu < .35); b.classList.toggle('ouch', p.painT > 0); b.style.opacity = p.down ? .6 : 1; { const e = b.querySelector('em'), d = p === me ? '' : mateDoes(p); e.hidden = !d; if (d) { e.textContent = DOES[d][2]; e.className = 'is-' + d; } } b.querySelector('small').innerHTML = `<span>${p.kills} kills</span> <span>${p.pts.toLocaleString('en')} points</span>`; }); $('coins').textContent = `${purse(me)} coins`; }
/* golden acorns of this run so far, counted live */
let nutsSeen = 0; function nuts() { const boss = G.stage + (G.won ? 1 : 0), n = acornsFor(G.t, boss > 0, G.hard, G.easy) + 10 * Math.max(0, boss - 1); if (G.t < .5) nutsSeen = 0; if (n === nutsSeen) return; const more = n - nutsSeen; nutsSeen = n; const b = $('nuts'); b.querySelector('b').textContent = n; b.classList.remove('pop'); void b.offsetWidth; if (more > 0 && G.t > 1) { b.classList.add('pop'); const why = boss > (G.nutBoss || 0) ? 'boss beaten' : `${Math.floor(G.t / 60)} min survived`; G.nutBoss = boss; G.nums.push({ x: me.x, y: me.y + 3.1, z: me.z, t: `+${more} golden acorn${more > 1 ? 's' : ''}: ${why}`, c: '#ffd24a', l: 2.4, slow: 1 }); for (let i = 0; i < Math.min(more, 8); i++) (G.fly ||= []).push({ nut: 1, x: vw / 2, y: vh * .36, a: i * 2.4, h: more > 1 ? 30 : 0, l: -.5 - i * .09, d: 1.1 }); snd('nut'); } }
/* the own health: large, with what was lost still visible for a moment, and a red screen edge when it gets dangerous */
let ghost = 1; function drawLife(dt) {
  const u = clamp(me.hp / maxHp(me), 0, 1), b = $('life'), low = u < .35 && !me.down; ghost = u > ghost ? u : Math.max(u, ghost - dt * .45); b.querySelector('.ghost').style.width = ghost * 100 + '%'; b.querySelector('.now').style.width = u * 100 + '%'; b.className = me.down ? 'down' : low ? 'low' : u < .6 ? 'mid' : ''; b.classList.toggle('heals', me.glow > 0); const t = me.down ? 'You are down' : `${Math.ceil(me.hp)} / ${maxHp(me)}`; if (b.t !== t) { b.t = t; b.querySelector('b').textContent = t; } b.classList.toggle('ouch', hitT > .4); hitT = Math.max(0, hitT - dt * 1.7);
  $('hurt').style.opacity = Math.max(Math.min(1, hitT * 1.15), low ? (.35 - u) / .35 * .5 + .2 + (calm ? 0 : Math.sin(now * 7) * .12) : 0); if (low && !(now - (me.beatT || 0) < .85)) { me.beatT = now; snd('heart'); }
}
function gear() { $('gear').innerHTML = `<div>${Object.keys(me.w).map(k => `<span class="w"><img src="${icon[k]}" alt="${WEAPONS[k].name}"><b>${WEAPONS[k].name}</b>${me.u[k] ? upChips(k, me.u[k]) : ''}</span>`).join('')}</div><div>${Object.keys(me.s).filter(k => me.s[k]).map(k => `<span class="s"><img src="${icon[k]}" alt="${STATS[k][0]}"><b>${STATS[k][0]}</b> <em>${statValue(k, me.s[k], '+')}</em></span>`).join('')}</div>`; }
let powKey = ''; function drawPower() { const b = $('pow'), two = !!G.players[1], full = G.pow >= 1, L = mates(), m = L.find(q => q.powT > 0), key = [two, G.pow, m?.i, me.powT > 0].join(); if (key === powKey) return; powKey = key; b.hidden = !two; if (!two) return; b.className = full ? 'full' : ''; b.querySelector('i').style.width = G.pow * 100 + '%'; b.querySelector('span').textContent = !full ? 'Team attack' : m ? `${heroOf(m.id).name} is ready!` : me.powT > 0 ? `Waiting for ${L.length > 1 ? 'the others' : heroOf(L[0].id).name}` : 'Team attack ready'; }
function hud(dt) { drawLife(dt); drawUse(); /* the small map turns with the camera, so it is drawn with every frame; on slow devices with every second one */ mapN++; if (frameMs < 28 || mapN % 2) drawMap($('mini'), mapPic, true); if (!$('wide').hidden && mapN % 2 === 0) drawMap($('wide'), largePic()); if (msgT > 0 && (msgT -= dt) <= 0) $('msg').hidden = true; if ((hudT -= dt) > 0) return; hudT = .1; drawBars(); shrineBar(); drawNeeds(); drawStash(); drawPower(); const bs = DROPS.filter(d => d.time && me[d.id] > 0); const du = duoList(); $('boost').hidden = !bs.length && !du.length; $('boost').innerHTML = du.map(({ D, on }) => `<span class="du${on ? '' : ' off'}" style="--d:${D.c}">${D.name}${on ? '' : ': stay closer'}</span>`).join('') + bs.map(d => `<span style="background:${d.c}">${d.name} ${Math.ceil(me[d.id])} s</span>`).join(''); $('xp').firstChild.style.width = clamp(G.xp / need(), 0, 1) * 100 + '%'; $('time').textContent = G.t < G.bossAt ? clockText(G.bossAt - G.t) : 'Boss'; $('lvl').innerHTML = `${G.stage ? `Valley ${G.stage + 1}, level` : 'Level'} ${G.lvl}${G.hard ? ', hard' : G.easy ? ', easy' : ''}${G.players.length > 1 ? `<small>Shared XP ${Math.min(Math.floor(G.xp), Math.ceil(need()))} / ${Math.ceil(need())}</small>` : ''}`; $('boss').hidden = !G.boss; if (G.boss) $('bn').textContent = G.boss.d.name, $('boss').querySelector('i').style.width = clamp(G.boss.hp / G.boss.max, 0, 1) * 100 + '%', $('bhp').textContent = `${Math.max(0, Math.ceil(G.boss.hp)).toLocaleString('en')} / ${Math.round(G.boss.max).toLocaleString('en')}`;
}
/* signs on the maps, all different in shape and colour */
const SIGN = {
  nest: (m, r) => { m.beginPath(); for (let i = 0; i < 16; i++) { const a = i * PI / 8, q = i % 2 ? r * .66 : r * 1.12; m.lineTo(Math.cos(a) * q, Math.sin(a) * q); } m.closePath(); m.fillStyle = '#e8384a'; m.stroke(); m.fill(); m.fillStyle = '#0b2530'; for (const k of [-1, 1]) { m.beginPath(); m.arc(k * r * .28, -r * .08, r * .17, 0, 7); m.fill(); } },
  chest: (m, r) => { m.fillStyle = '#b06a2c'; m.beginPath(); m.rect(-r, -r * .72, r * 2, r * 1.44); m.stroke(); m.fill(); m.fillStyle = '#ffb52e'; m.fillRect(-r, -r * .2, r * 2, r * .3); m.fillRect(-r * .26, -r * .34, r * .52, r * .66); },
  used: (m, r) => { m.strokeStyle = '#d8cbb0a0'; m.lineWidth = r * .32; m.beginPath(); m.moveTo(-r * .5, -r * .5); m.lineTo(r * .5, r * .5); m.moveTo(r * .5, -r * .5); m.lineTo(-r * .5, r * .5); m.stroke(); },
  bell: (m, r) => { m.fillStyle = '#ff6a4a'; m.beginPath(); m.arc(0, r * .75, r * .3, 0, 7); m.stroke(); m.fill(); m.beginPath(); m.moveTo(-r, r * .6); m.quadraticCurveTo(-r * .6, r * .2, -r * .6, -r * .3); m.arc(0, -r * .3, r * .6, Math.PI, 0); m.quadraticCurveTo(r * .6, r * .2, r, r * .6); m.closePath(); m.stroke(); m.fill(); },
  shrine: (m, r) => { m.fillStyle = '#7dffe0'; m.beginPath(); m.moveTo(0, -r * 1.2); m.lineTo(r, 0); m.lineTo(r * .42, 0); m.lineTo(r * .42, r); m.lineTo(-r * .42, r); m.lineTo(-r * .42, 0); m.lineTo(-r, 0); m.closePath(); m.stroke(); m.fill(); },
  magnet: (m, r) => { m.fillStyle = '#c58bff'; m.beginPath(); m.moveTo(-r, -r * .9); m.lineTo(r, -r * .9); m.lineTo(r * .3, r * .15); m.lineTo(r * .3, r); m.lineTo(-r * .3, r); m.lineTo(-r * .3, r * .15); m.closePath(); m.stroke(); m.fill(); },
  shop: (m, r) => { m.fillStyle = '#fff'; m.beginPath(); m.moveTo(0, -r * 1.15); m.lineTo(r * 1.1, -r * .1); m.lineTo(r * .8, -r * .1); m.lineTo(r * .8, r * .9); m.lineTo(-r * .8, r * .9); m.lineTo(-r * .8, -r * .1); m.lineTo(-r * 1.1, -r * .1); m.closePath(); m.stroke(); m.fill(); m.fillStyle = '#1c6b78'; m.fillRect(-r * .25, r * .2, r * .5, r * .7); },
  royal: (m, r) => { m.fillStyle = '#ffe14a'; m.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? r * .52 : r * 1.25; m.lineTo(Math.cos(a) * q, Math.sin(a) * q); } m.closePath(); m.stroke(); m.fill(); },
  nut: (m, r) => { m.fillStyle = '#ffb52e'; m.beginPath(); m.ellipse(0, r * .15, r * .75, r, 0, 0, 7); m.stroke(); m.fill(); m.fillStyle = '#7a4a22'; m.beginPath(); m.ellipse(0, -r * .5, r * .9, r * .5, 0, 0, 7); m.stroke(); m.fill(); },
  foe: (m, r) => { m.fillStyle = '#ff4a2e'; m.beginPath(); m.moveTo(0, r); m.lineTo(r, -r * .8); m.lineTo(-r, -r * .8); m.closePath(); m.stroke(); m.fill(); }
};
const signPic = {}, signImg = k => signPic[k] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 48; const m = c.getContext('2d'); m.translate(24, 24); m.strokeStyle = '#0b2530'; m.lineWidth = 5; m.lineJoin = 'round'; SIGN[k](m, 16); return c.toDataURL(); })();
const MINI_R = 78;
/* near: round map around the hero, up is where the camera looks. Otherwise the whole valley, north up. */
function drawMap(cv, pic, near) {
  const m = cv.getContext('2d'), W = cv.width, c = W / 2, k = near ? c / MINI_R : W / (map.diam * 1.1), ox = near ? me.x : 0, oz = near ? me.z : 0, C = near ? Math.cos(yaw) : 1, S = near ? Math.sin(yaw) : 0, u = near ? W / 220 : W / 460, at = (x, z) => { const a = (x - ox) * k, b = (z - oz) * k; return [a * C - b * S, a * S + b * C]; };
  m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, W, W); m.translate(c, c); m.save(); if (near) { m.beginPath(); m.arc(0, 0, c, 0, 7); m.clip(); m.fillStyle = '#0f3a48'; m.fillRect(-c, -c, W, W); m.rotate(yaw); m.translate(-me.x * k, -me.z * k); } const s = map.diam * 1.1 * k; if (near) { /* only the part around the hero */ const f = pic.width / s, h = c * 1.02, sx = (me.x * k - h + s / 2) * f, sy = (me.z * k - h + s / 2) * f, sw = 2 * h * f, x0 = Math.max(0, sx), y0 = Math.max(0, sy), x1 = Math.min(pic.width, sx + sw), y1 = Math.min(pic.height, sy + sw); if (x1 > x0 && y1 > y0) m.drawImage(pic, x0, y0, x1 - x0, y1 - y0, x0 / f - s / 2, y0 / f - s / 2, (x1 - x0) / f, (y1 - y0) / f); } else m.drawImage(pic, -s / 2, -s / 2, s, s); m.restore();
  const rim = c - 11 * u, sign = (kind, x, z, r, keep) => { let [a, b] = at(x, z); const l = Math.hypot(a, b); if (near && l > rim) { if (!keep) return; a *= rim / l; b *= rim / l; } m.save(); m.translate(a, b); m.strokeStyle = '#0b2530'; m.lineWidth = 2.4 * u; m.lineJoin = 'round'; SIGN[kind](m, r * u); m.restore(); };
  for (const [kind, o, i] of marks) { const bit = 1 << i; if (kind === 'nest') { if (!(G.cleared & bit)) sign('nest', o.x, o.z, 6.5); else sign('used', o.x, o.z, 5); } else if (kind === 'chest') sign(G.chests & bit ? 'used' : 'chest', o.x, o.z, 5.5); else if (kind === 'shrine') sign(G.shrines & bit ? 'used' : 'shrine', o.x, o.z, 7); else if (kind === 'magnet') sign(G.mags & bit && !(G.pulls[i] > 0) ? 'used' : 'magnet', o.x, o.z, 6); else sign('shop', o.x, o.z, 7); }
  if (bellOpen()) sign('bell', bell.x, bell.z, 8);
  map.peaks.forEach((p, i) => sign(G.open & 1 << i ? 'used' : 'royal', p.t.x, p.t.z, 8)); { const n = near && !G.boss && nextNest(); if (n) { const [a, b] = at(n.x, n.z); if (Math.hypot(a, b) > rim) sign('nest', n.x, n.z, 6, true); } }
  for (const g of G.gems) if (g.k) { const [a, b] = at(g.x, g.z); if (near && Math.hypot(a, b) > rim) continue; m.fillStyle = DROPS[g.k - 1].c; m.strokeStyle = '#0b2530'; m.lineWidth = 2 * u; m.beginPath(); m.arc(a, b, 4 * u, 0, 7); m.stroke(); m.fill(); } for (const f of G.foes) if (f.d.elite || f.d.boss) sign('foe', f.x, f.z, f.d.boss ? 10 : 6, f.d.boss);
  if (G.nut) { const q = G.nut, o = map.places.shrine[q.to]; if (q.by < 0) sign('nut', q.x, q.z, 8, true); else sign('nut', o.x, o.z, 9, true); }
  /* what the camera sees, then the heroes as arrows that point where they run */
  { const [a, b] = at(me.x, me.z), v = near ? -PI / 2 : Math.atan2(-Math.cos(yaw), -Math.sin(yaw)), r = near ? c * .8 : 62 * u, g = m.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, '#ffffff70'); g.addColorStop(1, '#ffffff00'); m.fillStyle = g; m.beginPath(); m.moveTo(a, b); m.arc(a, b, r, v - .5, v + .5); m.closePath(); m.fill(); }
  for (const p of [...G.players].reverse()) { let [a, b] = at(p.x, p.z); const l = Math.hypot(a, b), far = near && l > rim; if (far) { a *= rim / l; b *= rim / l; } const face = p === me && !p.mv ? yaw + PI : p.dir /* standing still, my own arrow shows where I look */, dx = Math.sin(face), dz = Math.cos(face), t = far ? Math.atan2(b, a) : Math.atan2(dx * S + dz * C, dx * C - dz * S), r = (p === me ? 11 : 10) * u; m.save(); m.translate(a, b); m.rotate(t); m.beginPath(); m.moveTo(r * 1.25, 0); m.lineTo(-r * .85, -r * .85); m.lineTo(-r * .4, 0); m.lineTo(-r * .85, r * .85); m.closePath(); m.lineJoin = 'round'; m.strokeStyle = p === me ? '#fff' : '#0b2530'; m.lineWidth = 5.5 * u; m.stroke(); if (needs?.m === p && !calm) { const w = now * 1.4 % 1; m.save(); m.globalAlpha = 1 - w; m.beginPath(); m.arc(0, 0, r * (1 + w * 2.2), 0, 7); m.strokeStyle = COL[p.i]; m.lineWidth = 4 * u; m.stroke(); m.restore(); m.beginPath(); m.moveTo(r * 1.25, 0); m.lineTo(-r * .85, -r * .85); m.lineTo(-r * .4, 0); m.lineTo(-r * .85, r * .85); m.closePath(); } m.fillStyle = p.down ? '#ff4a5e' : COL[p.i]; m.strokeStyle = '#0b2530'; m.lineWidth = 2 * u; m.stroke(); m.fill(); m.restore(); if (!near) { m.font = `700 ${11 * u}px Karla,sans-serif`; m.textAlign = 'center'; m.lineWidth = 3.5 * u; m.strokeStyle = '#0b2530'; m.fillStyle = COL[p.i]; const n = p === me ? 'You' : heroOf(p.id).name; m.strokeText(n, a, b - 15 * u); m.fillText(n, a, b - 15 * u); } }
  if (near) { const a = -PI / 2 + yaw, x = Math.cos(a) * (c - 9 * u), y = Math.sin(a) * (c - 9 * u); m.font = `800 ${13 * u}px Karla,sans-serif`; m.textAlign = 'center'; m.textBaseline = 'middle'; m.lineWidth = 4 * u; m.strokeStyle = '#0b2530'; m.fillStyle = '#fff'; m.strokeText('N', x, y); m.fillText('N', x, y); m.textBaseline = 'alphabetic'; }
}

/* ---------- menu ---------- */
const stage = { visible: true, r: null, mates: [] }; function menuHero() { if (stage.r) world.remove(stage.r.root); stage.r = makeHero(hero, 1); stage.r.calm = calm; if (!calm) { stage.r.rest = .7; stage.r.hello = 1; } world.add(stage.r.root); }
/* The other players in the lobby: i their place, 0 is the host. The host hears every guest; a guest hears the host, who sends a list of all guests along. */
function crew() {
  if (!Net.room) return []; const id = o => { const h = o.hero || o.me?.[7]; return HERO_STATS[h] ? h : null; };
  if (Net.role === 'host') return Net.guests().map(({ peer, p }, k) => ({ i: k + 1, peer, hero: id(p), nick: Board.nick(p.nick), lobby: !!p.lobby, ready: mateReady(p), o: p })).filter(q => q.hero);
  const o = Net.other(); if (!o) return []; const l = [{ i: 0, peer: Net.peer, hero: id(o), nick: Board.nick(o.nick), lobby: !!o.lobby, ready: mateReady(o), o }]; if (Array.isArray(o.ls)) o.ls.slice(0, MAX_TEAM - 1).forEach((q, k) => { if (Array.isArray(q) && q[0] !== Net.mine()) l.push({ i: k + 1, peer: q[0], hero: HERO_STATS[q[1]] ? q[1] : null, nick: Board.nick(q[2]), lobby: !!q[3], ready: !!q[4] }); }); return l.filter(q => q.hero);
}
const mySeat = () => { if (Net.role !== 'guest') return 0; const l = Net.other()?.ls, k = Array.isArray(l) ? l.findIndex(q => q?.[0] === Net.mine()) : -1; return k < 0 ? MAX_TEAM - 1 : k + 1; };
/* online, each hero can be taken once. If two pick the same one, whoever joined later gets the next free hero. */
/* lobby: all chosen heroes stand next to each other */
function menuMate() { const L = G ? [] : crew(); if (L.map(q => q.hero).join() === stage.mates.map(q => q.id).join()) { L.forEach((q, k) => { stage.mates[k].q = q; }); return; } const old = stage.mates; stage.mates = L.map(q => { const k = old.findIndex(m => m.id === q.hero); if (k >= 0) return Object.assign(old.splice(k, 1)[0], { q }); const r = makeHero(q.hero, 1); r.calm = calm; if (!calm) { r.rest = .4; r.hello = 1; } world.add(r.root); return { id: q.hero, r, q }; }); for (const m of old) world.remove(m.r.root); }
let taken = '', swapped = '';
function uniqueHero(role) { const L = crew(), seat = mySeat(); if (role === 'guest' && L.some(q => q.i < seat && q.hero === hero)) { swapped = ` ${heroOf(hero).name} was taken, so you are now `; hero = HEROES.find(h => !L.some(q => q.hero === h.id)).id; swapped += heroOf(hero).name + '.'; taken = ''; menuHero(); } const t = L.map(q => q.hero).join(); if (t !== taken) { taken = t; drawMenu(); } }
function drawMenu() {
  drawTop();
  tot = cleanTot(tot); $('mtot').hidden = !tot.n; $('mtot').innerHTML = tot.n ? totTiles() : ''; if (!Net.room) { taken = ''; swapped = ''; } const gone = taken.split(',');
  $('heroes').innerHTML = HEROES.map(h => `<button data-h="${h.id}" style="--h:${h.shirt};--hd:${h.shirt2}" aria-pressed="${h.id === hero}" aria-label="${h.name}, ${h.role}${gone.includes(h.id) ? ', taken' : ''}"${gone.includes(h.id) ? ' disabled' : ''}>${photo('hero-' + h.id)}<b>${gone.includes(h.id) ? 'Taken' : h.name}</b></button>`).join('');
  const h = heroOf(hero), q = HERO_STATS[hero], w = WEAPONS[q.w], [pk, pt] = HERO_PERK[hero], bar = (n, v, lo, hi, t) => `<span class="hb"><em>${n}</em><i><u style="width:${Math.round(18 + (v - lo) / (hi - lo) * 82)}%"></u></i><b>${t}</b></span>`;
  $('about').innerHTML = `<div class="hw"><h2>${h.name} <small>${h.role}</small></h2><p>${HERO_TEXT[hero]}.</p><div class="hbs">${bar('Health', q.hp, 85, 150, q.hp)}${bar('Speed', q.sp, .9, 1.14, Math.round(q.sp * 100) + '%')}${bar('Jump', q.jump ** 2, 121, 182, (q.jump ** 2 / 52).toFixed(1) + ' m')}</div></div><div class="hc rw"><span class="em"><img src="${icon[q.w]}" alt=""></span><p><small>Starting weapon</small><b>${w.name}</b><span>${w.text}</span></p></div><div class="hc r3"><span class="em">${icon[pk] ? `<img src="${icon[pk]}" alt="">` : '<i class="cn"></i>'}</span><p><small>Special strength</small><b>${pt}</b></p></div>`;
  drawSlots(); const guest = Net.role === 'guest'; $('level').hidden = guest; for (const b of $('level').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.l === (hard ? 'hard' : easy ? 'easy' : 'normal')); $('lt').textContent = hard ? 'Stronger, faster monsters and packs that hunt you.' : easy ? 'Half as many monsters, weaker hits. Fewer golden acorns.' : 'A fair fight for a first run.';
}
const slotRow = () => `<span>${Array.from({ length: MAX_WEAPONS }, (_, i) => i >= SLOTS && i < slots ? `<button class="sw" data-s="${i}" aria-pressed="${slotOn(i)}" aria-label="Weapon slot ${i + 1}">${slotOn(i) ? 'On' : 'Off'}</button>` : `<i class="${i < slots ? '' : 'lock'}"></i>`).join('')}</span>`;
function drawSlots() {
  const cost = SLOT_COST[slots - SLOTS]; $('slots').innerHTML = `<b>Weapon slots</b>${slotRow()}${cost ? `<button id="unlock"${acorns < cost ? ' disabled' : ''}>Unlock slot ${slots + 1}: ${acorns} of ${cost} <span class="gd">golden </span>acorns</button>` : slotsOff ? '' : '<small>All unlocked</small>'}`;
  $('pslots').hidden = slots <= SLOTS; $('pslots').innerHTML = `<b>Weapon slots</b>${slotRow()}<small>Off: no new weapon for this slot</small>`;
}
/* the Items page: everything the game can offer, and what this player does not want to be offered */
let itemSays = '', itemTab = 'w';
function drawItems() {
  const cost = BAN_COST[banSlots], rng = k => { const g = STAT_GAIN[k].filter(Boolean), v = n => statValue(k, n); return `${v(g[0][0])} to ${v(g[g.length - 1][1])}`; };
  const card = (k, name, text, more) => { const off = bans.includes(k); return `<button class="it" data-k="${k}" aria-pressed="${!off}"><span class="em"><img src="${icon[k]}" alt=""></span><span class="ix"><b>${name}</b><small>${text}</small><em>${more}</em></span><i class="st">${off ? 'Off' : 'On'}</i></button>`; };
  $('itn').innerHTML = `<i class="nut"></i><span><b>${acorns.toLocaleString('en')}</b> golden acorn${acorns === 1 ? '' : 's'}</span>`;
  $('itl').innerHTML = `<div class="bans"><div class="bl" aria-label="${bans.length} of ${banSlots} places used">${BAN_COST.map((_, i) => bans[i] ? `<button class="bn" data-k="${bans[i]}" title="Switch on again" aria-label="Switch ${(WEAPONS[bans[i]] || { name: STATS[bans[i]]?.[0] }).name} on again"><img src="${icon[bans[i]]}" alt=""><i></i></button>` : `<i class="bn${i < banSlots ? '' : ' lock'}"></i>`).join('')}</div><p role="status">${itemSays || (banSlots ? `${bans.length} of ${banSlots} places used. Tap an item to switch it off or on.` : 'Buy a place, then tap an item you do not want.')}</p>${cost ? `<button class="buyb" id="banbuy"${acorns < cost ? ' disabled' : ''}><i class="nut"></i>${acorns < cost ? `Next place: ${acorns} of ${cost} acorns` : `Buy a place for ${cost} acorns`}</button>` : ''}</div>
<div id="itt" role="tablist">${[['w', 'Weapons', WEAPONS], ['s', 'Upgrades', STATS]].map(([t, name, l]) => { const n = bans.filter(k => Object.hasOwn(l, k)).length; return `<button role="tab" data-t="${t}" aria-selected="${t === itemTab}">${name}${n ? `<small>${n} off</small>` : ''}</button>`; }).join('')}</div>${itemTab === 'w' ? `<div class="itg rw">${Object.entries(WEAPONS).map(([k, w]) => card(k, w.name, w.text, `${w.d} damage${w.more ? `, extra projectile: ${w.more}` : ''}`)).join('')}</div>` : `<div class="itg r1">${Object.keys(STATS).map(k => card(k, STATS[k][0], STAT_HELP[k], `${rng(k)} per card${CAP[k] ? `, at most ${statValue(k, CAP[k])}` : ''}`)).join('')}</div>`}`;
}
const itemsBack = () => { $('items').hidden = true; $('itb').focus(); };
$('itb').onclick = () => { itemSays = ''; drawItems(); $('items').hidden = false; $('itx').focus(); }; $('itx').onclick = itemsBack; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('items').hidden) itemsBack(); });
$('itl').onclick = e => {
  wakeSound(); if (e.target.closest('#banbuy')) { const cost = BAN_COST[banSlots]; if (!cost || acorns < cost) return; acorns -= cost; banSlots++; itemSays = ''; keep(); snd('rare'); drawItems(); drawSlots(); $('banbuy')?.focus(); return; }
  const t = e.target.closest('[data-t]')?.dataset.t; if (t) { itemTab = t; drawItems(); $('itl').scrollTop = 0; $('itl').querySelector(`[data-t="${t}"]`).focus(); return; }
  const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; const at = bans.indexOf(k), name = WEAPONS[k]?.name || STATS[k][0], top = $('itl').scrollTop;
  if (at >= 0) { bans.splice(at, 1); itemSays = `${name} can be offered to you again.`; } else if (bans.length < banSlots) { bans.push(k); itemSays = `${name} is off. Only your partners can still get it.`; } else { itemSays = banSlots ? 'All places are used. Switch something on again first.' : 'You need a place first. Golden acorns buy one.'; drawItems(); $('itl').scrollTop = top; snd('over'); return; }
  keep(); snd('take'); drawItems(); $('itl').scrollTop = top; $('itl').querySelector(`.it[data-k="${k}"]`)?.focus({ preventScroll: true });
};
function flipSlot(e) { const q = e.target.closest('[data-s]'); if (!q) return; const id = e.currentTarget.id, i = +q.dataset.s; slotsOff ^= 1 << i; if (G && me) me.slots = openSlots(); keep(); drawSlots(); $(id).querySelector(`[data-s="${i}"]`)?.focus(); }
$('pslots').onclick = flipSlot; $('slots').addEventListener('click', flipSlot);
$('slots').onclick = e => { const cost = SLOT_COST[slots - SLOTS]; if (!e.target.closest('#unlock') || !cost || acorns < cost) return; acorns -= cost; slots++; keep(); wakeSound(); snd('rare'); drawSlots(); };
$('level').onclick = e => { const l = e.target.closest('[data-l]')?.dataset.l; if (!l) return; if (hard !== (l === 'hard') || easy !== (l === 'easy')) setReady(false); hard = l === 'hard'; easy = l === 'easy'; keep(); drawMenu(); document.querySelector(`[data-l="${l}"]`).focus(); if (Net.room) lobbySend(); };
$('heroes').onclick = e => { const b = e.target.closest('[data-h]'); if (!b || crew().some(q => q.hero === b.dataset.h)) return; swapped = ''; hero = b.dataset.h; setReady(false); keep(); drawMenu(); menuHero(); document.querySelector(`[data-h="${hero}"]`).focus(); if (Net.room) lobbySend(); };
const mateFor = () => ['bear', 'fox', 'otter'].find(i => i !== hero);
$('modes').onclick = e => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; wakeSound(); if (m === 'online') lobby(); else { begin(m, mateFor()); grab(); } };
/* ready: this player pressed the button. rdy also says for which difficulty, so a change by the host asks the guest again. */
let ready = false, hostLvl = 1, mateSet = 0; const lvlOf = o => o.hard === true ? 2 : o.easy === true ? 3 : 1, rdyFor = () => Net.role === 'host' ? lvlOf({ hard, easy }) : hostLvl, mateReady = o => !!o?.lobby && o.rdy === rdyFor(), listOf = l => l.join(', ').replace(/, ([^,]*)$/, ' and $1'), whoIs = q => q.nick || heroOf(q.hero).name;
/* wantPlay: the host pressed Play. It counts only while everybody is ready. Guests have no Play button. */
let wantPlay = false; function setReady(on) { ready = on; wantPlay = false; const b = $('gg'); if (b) { /* the button shows the state like a check box, and the small line says what a press does */ b.innerHTML = `<i aria-hidden="true"></i><span><b>${on ? 'Ready' : 'Not ready'}</b><small>${on ? 'Press to cancel' : 'Press when ready'}</small></span>`; b.className = on ? 'on' : 'go'; } if ($('pl')) drawReady(); }
/* two devices with different versions of the game: say who has to reload. A version before 60 does not send its number. */
const VERSION = (/Version (\w+)/.exec($('ver').textContent) || [])[1] || 'dev';
function versionNote(o) {
  if (!o || !o.lobby) return ''; const his = typeof o.ver === 'string' && /^\w{1,12}$/.test(o.ver) ? o.ver : ''; if (his === VERSION) return ''; const old = !his || +his < +VERSION, mine = +VERSION < +his;
  return `Different game versions: you have ${VERSION}, ${Board.nick(o.nick) || 'your friend'} has ${his || 'an older one'}. ${old ? 'They need to reload the page.' : mine ? 'Reload this page, you come back to this lobby.' : 'Everybody reloads the page.'} Otherwise the match can go wrong.`;
}
const allReady = () => { const L = crew(); return ready && L.length > 0 && L.every(q => q.ready) && new Set([hero, ...L.map(q => q.hero)]).size === L.length + 1; };
/* the state of all players below their heroes, and the Play button of the host, which wakes up once everybody is ready */
function drawReady() {
  const L = crew(), go = allReady(); if (!go) wantPlay = false;
  { const t = L.map(q => q.o ? versionNote(q.o) : '').find(Boolean) || '', w = $('verw'); w.hidden = !t; if (w.textContent !== t) w.textContent = t; }
  const badge = (e, on, text) => { e.className = 'rp' + (on ? ' on' : ''); if (e.textContent !== text) e.textContent = text; };
  badge($('rme'), ready, ready ? 'Ready' : 'Not ready'); [...document.querySelectorAll('.rit')].forEach((b, k) => { const q = L[k], e = b.firstElementChild; b.hidden = !q; if (q) badge(e, q.ready, !q.lobby ? 'In a match' : q.ready ? 'Ready' : 'Not ready'); });
  $('pl').hidden = !L.length || Net.role !== 'host'; /* alone there is nobody to wait for, only a code to give away */ $('cl').hidden = L.length >= MAX_TEAM - 1 || Net.role !== 'host' || !Net.api.direct; const b = $('pl'); b.disabled = !go || wantPlay; b.textContent = wantPlay ? 'Starting…' : 'Play';
}
let lob = null, run = 0, lastRun = 0; /* what a run sends is cleared, so that nothing old reaches the next one */ const CLEAR_RUN = Object.fromEntries('me b heal mags got f g s q ps ros h n k d dr dc pr pw nq nu st vt ak tl bl ag'.split(' ').map(k => [k, null])), lobbySend = () => Net.send({ ...CLEAR_RUN, hero, nick, ver: VERSION, lobby: 1, rdy: ready ? rdyFor() : 0, left: lastRun, ...(Net.role === 'host' ? { to: Net.guests().map(q => q.peer), ls: crew().map(q => [q.peer, q.hero, q.nick, +q.lobby, +q.ready]), go: 0, run, hard, easy } : { run: 0 }) });
async function lobby(back) {
  if (!$('online').hidden) return; /* already open, for example through a link */
  $('modes').hidden = true; const o = $('online'); o.hidden = false; o.innerHTML = '<p>Connecting…</p>'; const slow = setTimeout(() => { if (!Net.api) lobbyOff(); }, 9000); const api = await Net.init(); clearTimeout(slow); if (o.hidden) return; if (!api) return lobbyOff();
  /* a friend's link joins their game, once. Otherwise a game with a code of its own opens at once, and the panel also takes a friend's code. */
  const link = api.direct && /^#join-([A-Z]{4})$/.exec(location.hash)?.[1]; o.innerHTML = '<p id="ls" role="status">Connecting…</p><div class="row" style="margin-top:10px"><button class="dark" id="bk">Back</button></div>'; $('bk').onclick = toMenu;
  if (link) { history.replaceState(null, '', location.pathname + location.search); if (await enter(link, 'guest')) return; }
  else if (back) for (let i = 0; i < 8 && !o.hidden; i++) { /* the old connection can take some seconds to end */ if (await enter(back.code, back.role, back)) return; if (o.hidden) return; $('ls').textContent = 'Going back to your lobby…'; await new Promise(q => setTimeout(q, 1500)); }
  if (!o.hidden) await enter(newCode(), 'host');
}
/* A reload, for example for a new version, leads back to the same lobby. The note is written only when the page closes and lives only in this tab. left: the run this player was in, so that the others know that it is over for them. */
const BACK = 'monster-schlacht-lobby', BACK_TIME = 5 * 60e3;
addEventListener('pagehide', () => { try { if (Net.room && Net.role && Net.code) sessionStorage.setItem(BACK, JSON.stringify({ code: Net.code, role: Net.role, left: G ? G.run : lastRun, ...Net.room.self, at: Date.now() })); else sessionStorage.removeItem(BACK); } catch (e) {} Net.room?.leave?.().catch?.(() => {}); });
addEventListener('pageshow', e => { if (e.persisted && Net.room) location.reload(); }); /* the browser kept the old page, but its connection is closed */
function lobbyBefore() {
  let o = null; try { o = JSON.parse(sessionStorage.getItem(BACK)); sessionStorage.removeItem(BACK); } catch (e) {}
  if (!o || !/^[A-Z]{4}$/.test(o.code) || !/^(host|guest)$/.test(o.role) || !(Math.abs(Date.now() - o.at) < BACK_TIME)) return null; const own = /^[a-f0-9]{16}$/.test(o.id) && /^[a-f0-9]{32}$/.test(o.key);
  return { code: o.code, role: o.role, left: num(o.left, 0, 1e9), ...(own ? { id: o.id, key: o.key } : {}) };
}
const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; return Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); };
/* leave the own, still empty game and go to the friend's */
async function joinCode() {
  const c = $('code').value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) { $('jt').textContent = 'The code has four letters.'; return; } if (c === Net.code) { $('jt').textContent = 'This is your own code. Type the one from your friend.'; return; }
  $('jn').disabled = true; clearInterval(lob); Net.close(); if (!await enter(c, 'guest') && !$('online').hidden && await enter(newCode(), 'host')) $('jt').textContent = 'That did not work. Try the code again.';
}
function lobbyOff() { $('online').innerHTML = '<p>Online play is not available here. On claude.ai, both players must be signed in. You can still play with the computer partner.</p><div class="row" style="margin-top:10px"><button class="go" id="bk">Back</button></div>'; $('bk').onclick = toMenu; }
async function enter(code, role, back) {
  $('ls').textContent = 'Connecting…'; try { await Net.open(code, role, gone, () => { if (G) alone(); }, back); } catch (e) { $('ls').textContent = 'Could not connect. Try again in a moment.'; return false; } if ($('online').hidden) { Net.close(); return false; } /* Back was pressed meanwhile */ run = fresh ? mapSeed : newSeed(); if (role === 'host' && run !== mapSeed) plant(run); lastRun = back?.left || 0; Net.code = code; lobbySend(); drawMenu(); roomPanel(role); return true;
}
function roomPanel(role) {
  const code = Net.code; $('online').hidden = false;
  $('online').innerHTML = `<div class="row"><div class="big">${code}</div><p id="ls" role="status" style="flex:1 1 200px"></p></div><p id="verw" role="alert" hidden></p><div class="row" style="margin-top:10px"><button class="dark" id="bk">Back</button><button class="alt" id="cl" hidden>Copy link for your friends</button><button class="go" id="gg" hidden></button><button class="go" id="pl" disabled hidden>Play</button></div>${role === 'host' ? `<div id="jr"><p>Got a code from a friend instead?</p><div class="row"><input id="code" maxlength="4" placeholder="Code" aria-label="Code from a friend" autocomplete="off"><button class="alt" id="jn">Join</button><p id="jt" role="status"></p></div>${Net.api.direct ? '' : '<p>Your friends must be signed in to claude.ai and have access to this page.</p><claude-share></claude-share>'}</div>` : ''}`; if (role === 'host') { $('jn').onclick = joinCode; $('code').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') joinCode(); }; } setReady(false); mateSet = 0; $('cl').hidden = role !== 'host' || !Net.api.direct; $('cl').onclick = async () => { const u = location.href.split('#')[0] + '#join-' + code; try { await navigator.clipboard.writeText(u); $('cl').textContent = 'Link copied'; } catch (e) { $('cl').textContent = u; } }; $('bk').onclick = toMenu; $('gg').onclick = () => { setReady(!ready); lobbySend(); wakeSound(); }; $('pl').onclick = () => { if (role !== 'host' || !allReady()) return; wantPlay = true; drawReady(); wakeSound(); tryStart(); };
  clearInterval(lob); lob = setInterval(() => {
    if (!Net.room) { clearInterval(lob); return; } if (G) { /* the others went back to the lobby while this run goes on: stay in touch */ if (G.mode === 'bot') { Net.guests(); Net.send({ ...CLEAR_RUN, hero, nick, lobby: 0, busy: 1, go: 0, left: 0, ls: null, hard, easy }); } return; }
    const o = role === 'guest' ? Net.other() : null; if (!Net.room) return; uniqueHero(role); lobbySend(); if (!$('ls')) return;
    if (o?.lobby && num(o.run, 0, 1e9) && o.run !== mapSeed) { $('ls').textContent = 'Growing the same forest…'; plant(num(o.run, 0, 1e9)); return; } if (o?.lobby && hostLvl !== lvlOf(o)) { hostLvl = lvlOf(o); setReady(false); }
    const L = crew(), here = L.filter(q => q.lobby), away = L.filter(q => !q.lobby), set = here.filter(q => q.ready), there = role === 'host' ? here.length > 0 : !!o?.lobby; if (!there && ready) setReady(false); $('gg').hidden = !there; if ($('jr')) $('jr').hidden = L.length > 0;
    if (set.length > mateSet) snd('mate'); mateSet = set.length; drawReady(); const wait = here.filter(q => !q.ready), all = !wait.length && !away.length, text = !there ? '' : !ready ? all ? `${listOf(set.map(whoIs))} ${set.length > 1 ? 'are' : 'is'} ready. Only you are missing.` : 'Choose your hero, then press the button below when you are ready.' : wait.length ? `Waiting for ${listOf(wait.map(whoIs))} to be ready.` : away.length ? `${listOf(away.map(whoIs))} ${away.length > 1 ? 'are' : 'is'} still in the last run.` : role === 'host' ? 'Everybody is ready. Press Play to start.' : 'Everybody is ready. Waiting for the host to press Play.';
    if (role === 'host') { const n = L.length + 1; $('ls').textContent = !L.length ? Net.trouble() || 'Give your friends this code. Up to four can play.' : `${text || `${listOf(away.map(whoIs))} ${away.length > 1 ? 'are' : 'is'} still in the last run and will come back here.`} ${n} of ${MAX_TEAM} players${n < MAX_TEAM ? ', more can join with this code' : ''}.`; tryStart(); return; }
    const seat = o?.go === 1 && Array.isArray(o.to) ? o.to.indexOf(Net.mine()) + 1 : 0, started = o && !o.lobby;
    $('ls').textContent = Net.full() ? 'This game already has four players.' : started && !(seat && o.run !== lastRun) ? 'The others are still in a run. You can join when they come back here.' : o ? `${text || 'Starting…'} Difficulty: ${['', 'normal', 'hard', 'easy'][lvlOf(o)]}.${swapped}` : Net.peer ? 'The host is away for a moment. Waiting for them to come back.' : Net.trouble() || 'Looking for this game.';
    if (seat && o.run !== lastRun) joinRun(o, seat);
  }, 250);
}
/* the run starts when everybody is ready and the host pressed Play */
function tryStart() { if (G || Net.role !== 'host' || !allReady() || !wantPlay) return; begin('host', crew().map(q => ({ id: q.hero, peer: q.peer })), run); grab(); }
/* the host has started a run with this player in it. ros: all heroes in their order, seat: this player's place */
const teamFrom = (o, seat) => { const l = Array.isArray(o.ros) ? o.ros.slice(0, MAX_TEAM).map(id => heroOf(id).id) : []; return seat < l.length ? l : null; };
function joinRun(o, seat) { const T = teamFrom(o, seat); if (T && num(o.run, 0, 1e9)) begin('guest', T, num(o.run, 0, 1e9), o.hard === true, o.easy === true, seat); }
/* another match with the same heroes and difficulty. Online both have to want it; then the host starts it and the guest follows. */
const replayOnline = () => G.mode === 'host' || G.mode === 'guest';
/* who is still at the end of the same run: for the host the guests, for a guest only the host counts */
const replayMates = () => !Net.room ? [] : G.mode === 'host' ? Net.guests().filter(q => !q.p.lobby && q.p.run === G.run).map(q => ({ peer: q.peer, ag: q.p.ag === 1, p: G.players.find(p => p.peer === q.peer) })).filter(q => q.p) : [Net.other()].filter(o => o && !o.lobby && o.run === G.run).map(o => ({ ag: o.ag === 1, p: G.players[0] }));
function replayText() {
  const b = $('replay'), online = replayOnline(), L = online ? replayMates() : [], name = q => personName(q.p), yes = L.filter(q => q.ag); let t = 'Play again', off = performance.now() - G.overAt < 1150; if (G.starting) { t = 'Starting…'; off = true; } else if (online && !L.length) { t = mates().length > 1 ? G.mode === 'guest' ? 'The host is gone' : 'The others are gone' : `${personName(mates()[0])} is gone`; off = true; } else if (online && G.again) { const wait = L.filter(q => !q.ag); t = wait.length === 1 && mates().length === 1 ? `Waiting for ${name(wait[0])}…` : 'Waiting for the others…'; } else if (yes.length) t = `Play again: ${listOf(yes.map(name))} ${yes.length > 1 ? 'are' : 'is'} ready`;
  if (b.textContent !== t) b.textContent = t; if (b.disabled !== off) b.disabled = off;
}
function replay(run, team, seat) {
  const H = G, { mode, hard: tough, easy: soft } = G; team ||= mates().map(p => p.id); G.starting = 1; replayText(); $('load').textContent = 'Growing the forest…'; $('load').hidden = false;
  setTimeout(() => { $('load').hidden = true; if (G !== H) return; lastRun = H.run; begin(mode, team, run || newSeed(), tough, soft, seat); grab(); }, 60); /* first the note, then the work */
}
function replayStep() {
  if (!G?.over || G.starting) return; replayText(); if (!replayOnline() || !G.again) return;
  if (G.mode === 'host') { const L = replayMates(); if (L.length && L.every(q => q.ag)) replay(0, L.map(q => ({ id: q.p.id, peer: q.peer }))); return; }
  const o = Net.room && Net.other(); if (!o || o.go !== 1 || o.lobby || o.run === G.run || !num(o.run, 0, 1e9) || !Array.isArray(o.to)) return; const seat = o.to.indexOf(Net.mine()) + 1, T = seat && teamFrom(o, seat); if (T) replay(num(o.run, 0, 1e9), T, seat);
}
$('replay').onclick = () => { if (!G?.over || G.starting) return; wakeSound(); if (!replayOnline()) { replay(); return; } G.again = G.again ? 0 : 1; snd('tick'); replayStep(); };
function gone() { if (!G) { toMenu(); return; } alone(); }
/* a guest is gone, or went back to the lobby on their own: the computer plays their hero from now on */
function leftRun(p) { if (G.over) return; logged('left', p.i); say(`${personName(p)} left. The computer takes over.`); p.kind = 'bot'; p.paused = false; p.picking = 0; teamKey = ''; if (!online()) G.mode = 'bot'; }
/* the whole connection is lost: the host plays on with the computer, for a guest the run is over */
function alone() { if (G.over) return; if (G.mode === 'host') { for (const p of G.players) if (p.kind === 'net') leftRun(p); } else { finish(false); $('et').textContent = 'Connection lost'; $('es').textContent = 'The host left the game.'; } }

/* ---------- input ---------- */
let grabOnUp = false; addEventListener('keyup', e => { if (e.key === 'Escape' && grabOnUp) { grabOnUp = false; grab(); } });
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT' || !G) return; const k = e.key.toLowerCase(); if (/^([wasd]|arrow(up|down|left|right))$/.test(k)) keys[k] = 1; /* also while cards are open, so the hero runs on right after */ if (shop && k === 'r') { if (!e.repeat) restock(); return; } if (shop && (k === 'escape' || k === 'e')) { if (e.repeat) return; grabOnUp = k === 'escape'; /* a held Escape would free the mouse again at once */ closeDeck(grabOnUp); return; } const nr = /^(?:Digit|Numpad)([1-5])$/.exec(e.code || ''); /* the key's position, so it also works on keyboards that need Shift for digits */ if (deck && (nr || /^[1-5]$/.test(k))) { e.preventDefault(); if (!e.repeat) { const i = (nr ? +nr[1] : +k) - 1; choose(keyed[i]); } return; } if (k === 'tab') { e.preventDefault(); if (!e.repeat && !deck && !G.over && $('stop').hidden) { tabAt = now; wideMap($('wide').hidden); } return; } if (deck || G.over || G.ask || G.moving) return; if (G.stash.length && (nr ? +nr[1] : +k) >= 1 && (nr ? +nr[1] : +k) <= 3) { if (!e.repeat) openStash((nr ? +nr[1] : +k) - 1); return; } if (k === 'e') { if (!e.repeat) useIt(); return; } if (k === 'escape' || k === 'p') { if (!e.repeat && !(k === 'escape' && performance.now() - unlockedAt < 250)) pause(k === 'escape'); return; } if (!$('stop').hidden) return; if (k === ' ' || k.startsWith('arrow')) { e.preventDefault(); if (document.activeElement !== $('c')) $('c').focus({ preventScroll: true }); } keys[k] = 1; if (!locked && !e.repeat) grab(false); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = 0; if (e.key === 'Tab' && now - tabAt > .4) wideMap(false); /* held: the map goes away with the key; a short press leaves it open */ }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; }); addEventListener('contextmenu', e => { if (G) e.preventDefault(); });
$('stall').onclick = e => { if (e.target.closest('#swap')) restock(); };
const C = $('c'), ptr = {}; let locked = false, unlockedAt = 0;
C.onpointerdown = e => { C.focus({ preventScroll: true }); if (!G) { ptr.menu = e.clientX; return; } if (e.pointerType === 'mouse') grab(); try { C.setPointerCapture(e.pointerId); } catch (x) {} ptr[e.pointerId] = { x: e.clientX, y: e.clientY }; };
addEventListener('mousemove', e => { if (locked && G) { yaw -= clamp(e.movementX, -90, 90) * .0028; pitch = clamp(pitch + clamp(e.movementY, -90, 90) * .0024, -.1, 1.25); } });
C.onpointermove = e => { const p = ptr[e.pointerId]; if (!p || locked) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; swipeT = 1.5; yaw -= dx * .0065; pitch = clamp(pitch + dy * .005, -.1, 1.25); };
C.onpointerup = C.onpointercancel = e => { delete ptr[e.pointerId]; };
/* fixed joystick; it keeps its finger even when the thumb slides off it */
{ const s = $('stick'), k = s.firstElementChild; let id = null; const move = e => { const b = s.getBoundingClientRect(), R0 = b.width / 2; let x = (e.clientX - b.left - R0) / (R0 * .72), z = (e.clientY - b.top - R0) / (R0 * .72); const l = Math.hypot(x, z), m = Math.max(1, l); x /= m; z /= m; input.x = l < .16 ? 0 : x; input.z = l < .16 ? 0 : z; k.style.transform = `translate(${x * R0 * .62}px,${z * R0 * .62}px)`; }, end = e => { if (e.pointerId !== id) return; id = null; input.x = input.z = 0; k.style.transform = ''; };
  s.onpointerdown = e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { s.setPointerCapture(id); } catch (x) {} move(e); }; s.onpointermove = e => { if (e.pointerId === id) move(e); }; s.onpointerup = s.onpointercancel = s.onlostpointercapture = end; }
document.body.classList.toggle('touch', touch);
/* in full screen, browsers that allow it leave Escape to the game, so it closes the trader and not the full screen */
document.addEventListener('fullscreenchange', () => { try { document.fullscreenElement ? navigator.keyboard?.lock?.(['Escape'])?.catch?.(() => {}) : navigator.keyboard?.unlock?.(); } catch (e) {} });
/* online, a hidden tab stands still: pause, and tell the partner at once */
document.addEventListener('visibilitychange', () => { if (!document.hidden || !G || !replayOnline() || G.over) return; if (!deck && !G.team && !G.ask && !G.moving && $('stop').hidden) pause(); sendT = 0; sync(0); });
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === C; if (locked && !l) { unlockedAt = performance.now(); if (G && !deck && !G.team && !G.ask && !G.moving && !G.over && $('stop').hidden) pause(); } locked = l; });
$('jump').onpointerdown = e => { e.preventDefault(); input.jump = now; };
const cap = (k, t) => `<span>${k.split(' ').map(x => `<kbd>${x}</kbd>`).join('')}${t}</span>`;
function keysText() { $('keys').innerHTML = touch ? (autoCam ? 'The joystick runs and the camera follows. Swipe to look around.' : 'The joystick runs. Swipe anywhere else to turn the camera.') : cap('W A S D', 'run') + cap('Space', 'jump') + cap('Mouse', 'look') + cap('E', 'trade') + cap('Tab', 'large map') + cap('1 2 3', 'pick a card') + cap('Esc', 'pause'); }
const largePic = () => mapPic, wideMap = on => { $('wide').hidden = !on; if (on) drawMap($('wide'), largePic()); }; let tabAt = 0; $('mini').onclick = () => { if (G) wideMap($('wide').hidden); }; $('wide').onclick = () => wideMap(false);
function drawPause() {
  wideMap(false); drawMap($('big'), largePic());
  const P = map.places, row = (c, t, n, all) => `<li class="${n >= all ? 'full' : ''}"><img src="${signImg(c)}" alt="">${t}<b>${n} / ${all}</b></li>`;
  $('pface').src = portrait(me.id); $('pface').style.setProperty('--c', COL[me.i]); $('pwho').textContent = `${heroOf(me.id).name}, level ${G.lvl}${G.hard ? ', hard' : G.easy ? ', easy' : ''}`; $('pboth').hidden = G.mode !== 'host' && G.mode !== 'guest';
  $('pnum').innerHTML = [[G.t < G.bossAt ? clockText(G.bossAt - G.t) : 'Now', 'until the boss'], [me.kills, 'kills'], [me.pts, 'points'], [purse(me), 'coins']].map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join('');
  drawSlots(); $('legend').innerHTML = row('nest', 'Nests destroyed', bits(G.cleared), P.nest.length) + row('chest', 'Chests opened', bits(G.chests), P.chest.length) + row('shrine', 'Shrines charged', bits(G.shrines), P.shrine.length) + row('magnet', 'Suction machines used', bits(G.mags), P.magnet.length) + row('royal', 'Golden chests opened', bits(G.open), map.peaks.length) + `<li><img src="${signImg('shop')}" alt="">Traders<b>${P.shop.length}</b></li>`;
}
function pause(esc) { if (!G || G.over) return; const s = $('stop'); s.hidden = !s.hidden; if (!s.hidden) { document.exitPointerLock?.(); keysText(); drawPause(); $('resume').focus(); for (const k in keys) keys[k] = 0; } else { C.focus({ preventScroll: true }); if (esc === true) grabOnUp = true; /* Escape is still down and would free the mouse again at once, which opens this menu again */ else grab(); } }
$('pause').onclick = $('resume').onclick = pause; $('quit').onclick = $('again').onclick = leaveRun; const volumes = document.querySelectorAll('[data-v]'); for (const v of volumes) v.oninput = () => { const k = v.dataset.v; loud[k] = v.value / 100; wakeSound(); if (muted) muted = false; muteText(); Sound.set({ [k]: loud[k], off: false }); clearTimeout(loud.t); loud.t = setTimeout(keep, 400); if (k === 'fx') Sound.play('gem'); if (k === 'wep') Sound.play('shotbow'); };
const muteText = () => { for (const v of volumes) v.value = Math.round(loud[v.dataset.v] * 100); Sound.set({ ...loud, off: muted }); $('mute').textContent = $('mute2').textContent = $('mute3').textContent = muted ? 'Sound off' : 'Sound on'; }; $('mute').onclick = $('mute2').onclick = $('mute3').onclick = () => { muted = !muted; keep(); muteText(); if ($('stop').hidden) C.focus({ preventScroll: true }); };

let edgeT = 0; for (const i of document.querySelectorAll('.edge input')) i.oninput = () => { edge = i.value / 100; placeHud(); $('edgep').hidden = false; clearTimeout(edgeT); edgeT = setTimeout(() => { $('edgep').hidden = true; try { localStorage.setItem(EDGE_KEY, edge); } catch (e) {} }, 900); };
const fpsBtns = [...document.querySelectorAll('.fpsb')], fpsText = () => { $('fps').hidden = !showFps; fpsBtns.forEach(b => { b.textContent = `Show FPS: ${showFps ? 'on' : 'off'}`; b.setAttribute('aria-pressed', showFps); }); }; fpsBtns.forEach(b => b.onclick = () => { showFps = !showFps; keep(); fpsText(); });
const gfxBtns = [...document.querySelectorAll('.gfxb')], logBtns = [...document.querySelectorAll('.logb')], gfxText = () => { gfxBtns.forEach(b => b.textContent = `Graphics: ${GFX[gfx]}`); logBtns.forEach(b => { b.hidden = !window.RUN_LOGS; b.textContent = `Send game logs: ${runLogs ? 'on' : 'off'}`; b.setAttribute('aria-pressed', runLogs); }); };
gfxBtns.forEach(b => b.onclick = () => { gfx = (gfx + 1) % GFX.length; if (!gfx) level = 0; keep(); gfxLevel(); gfxText(); }); logBtns.forEach(b => b.onclick = () => { runLogs = !runLogs; keep(); gfxText(); });
let fpsN = 0, fpsT = 0; function countFps(t) { if (!showFps) return; fpsN++; if (t - fpsT < 500) return; if (t - fpsT < 3000) $('fps').textContent = `${Math.round(fpsN * 1000 / (t - fpsT))} FPS`; fpsN = 0; fpsT = t; }
const camBtns = [...document.querySelectorAll('.camera')], camText = () => fpsText() || gfxText() || camBtns.forEach(b => { b.hidden = !touch; b.textContent = `Camera: ${autoCam ? 'follows the hero' : 'swipe to turn'}`; });
camBtns.forEach(b => b.onclick = () => { autoCam = !autoCam; keep(); camText(); if (G && !$('stop').hidden) keysText(); }); camText();

const hopBtns = [...document.querySelectorAll('.hop')], hopText = () => hopBtns.forEach(b => { b.hidden = !touch; b.textContent = `Auto jump: ${autoHop ? 'on' : 'off'}`; });
hopBtns.forEach(b => b.onclick = () => { autoHop = !autoHop; keep(); hopText(); }); hopText();

/* full screen, for touch devices whose browser allows it (iPhones do not) */
const fullBtns = [...document.querySelectorAll('.full')], isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
if (touch && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) fullBtns.forEach(b => {
  b.hidden = false; b.onclick = async () => { const d = document.documentElement; try { await (isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' })); } catch (e) { b.textContent = 'Not possible here'; } };
});
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { fullBtns.forEach(b => b.textContent = isFull() ? 'Exit full screen' : 'Full screen'); fit(); });

/* ---------- loop ---------- */
let last = 0, slowT = 0, frames = 0;
/* the badges stand below the feet, but never behind the panel, over the edge of the screen or over each other */
function placeBadges() {
  const b = $('rdy'), on = !!stage.mates.length && !!$('pl'); if (b.hidden === on) b.hidden = !on; if (!on) return;
  const p = $('pick').getBoundingClientRect(), side = vw - p.right > 210, L = side ? p.right + 6 : 6, floor = side ? vh : p.top, all = [[$('rme'), stage.r], ...[...document.querySelectorAll('.rit')].slice(0, stage.mates.length).map((e, k) => [e.firstElementChild, stage.mates[k].r])], cell = (vw - 6 - L) / all.length;
  all.forEach(([e, r], k) => { const low = stage.tight && k % 2, from = stage.tight ? L + 3 : L + cell * k + (k ? 3 : 0), to = stage.tight ? vw - 6 : L + cell * (k + 1) - 3; pv.copy(r.root.position); pv.y -= .12; pv.project(cam); const w = e.offsetWidth / 2, h = e.offsetHeight; e.style.transform = `translate(${Math.round(clamp((pv.x + 1) / 2 * vw, from + w, Math.max(from + w, to - w)) - w)}px,${Math.round(stage.tight ? Math.min(vh * .72, floor - 2 * h - 14) + (low ? h + 6 : 0) : Math.min((1 - pv.y) / 2 * vh + 8, floor - h - 6))}px)`; });
}
/* names over the heroes in the lobby */
function names() {
  if (!Net.room && !names.on) return; fxc.clearRect(0, 0, vw, vh); names.on = !!Net.room; if (!Net.room || !$('lead').hidden || !$('myst').hidden || !$('opts').hidden) { $('rdy').hidden = true; return; } cam.updateMatrixWorld(); fxc.textAlign = 'center'; fxc.lineJoin = 'round';
  placeBadges(); let nr = 0; const k = [1, 1, 1, .85, .72][stage.mates.length + 1];
  for (const [r, id, who, c] of [[stage.r, hero, nick || 'You', COL[mySeat()]], ...stage.mates.map(m => [m.r, m.id, m.q.nick || 'Your friend', COL[m.q.i]])]) { pv.copy(r.root.position); pv.y += 2.05; pv.project(cam); if (pv.z >= 1) continue; const x = (pv.x + 1) / 2 * vw, y = (1 - pv.y) / 2 * vh - (stage.tight && nr % 2 ? 44 : 0), most = stage.tight ? 104 : 220; nr++; fxc.strokeStyle = '#0b2530'; fxc.lineWidth = 6; fxc.fillStyle = c; fxc.font = `900 ${Math.round(30 * k)}px "Londrina Solid",Impact,sans-serif`; fxc.strokeText(heroOf(id).name, x, y); fxc.fillText(heroOf(id).name, x, y); fxc.font = `700 ${k < 1 ? 13 : 15}px Karla,sans-serif`; fxc.lineWidth = 4; fxc.fillStyle = '#fff'; fxc.strokeText(who, x, y + 18, most); fxc.fillText(who, x, y + 18, most); }
}
function render(dt) {
  let x = 0, y = 0, z = 0; if (G) { drawFoes(); drawPlaces(); drawBell(dt); follow(dt); overlay(dt); hud(dt); x = me.x; y = me.y; z = me.z; } else { const r = stage.r.root, a = matchMedia('(prefers-reduced-motion:reduce)').matches ? .5 : .5 + Math.sin(now * .25) * .25, wide = vw > 900; menuMate(); const M = stage.mates, n = M.length, gap = n ? n > 1 ? Math.min(.72, stage.fit || 1) : .85 : 0, tight = stage.tight = n > 1 && gap < .6, spot = k => { /* little room: every second one stands further back */ const b = tight ? ((k + n) / 2 % 2 ? -.5 : .3) : 0, x = Math.cos(a) * gap * k + Math.sin(a) * b, z = 3 - Math.sin(a) * gap * k + Math.cos(a) * b; return [x, map.ground(x, z) || 0, z]; }; r.position.set(...spot(-n)); y = map.ground(0, 3) || 0; r.rotation.set(0, a + (n ? .16 : 0), 0, 'YXZ'); pose(stage.r, 'idle', dt); M.forEach((m, i) => { const k = 2 * (i + 1) - n; m.r.root.position.set(...spot(k)); m.r.root.rotation.set(0, a - .16 * k / n, 0, 'YXZ'); pose(m.r, 'idle', dt); }); const tall = vw < vh, tan = Math.tan(cam.fov * PI / 360); if (!(stage.n = ((stage.n || 0) + 1) % 20)) { const p = $('pick').getBoundingClientRect(); stage.right = (p.right + vw) / 2 / vw * 2 - 1; } if (tall && !stage.n) { const a = document.querySelector('#menu h1').getBoundingClientRect().bottom + 34, b = $('pick').getBoundingClientRect().top; stage.gap = [a, Math.max(90, b - a)]; } /* upright phones: the hero stands in the free space between title and panel */ const F = tall && stage.gap || [0, vh], d = tall ? clamp(2.1 * vh / (2 * tan * F[1]), 5.5, 15) : (wide ? 5.4 : 7.2) + (n ? 1.1 + (n - 1) * 1.6 : 0), off = wide ? (stage.right ?? .35) * d * tan * cam.aspect : 0; /* wide: in the middle of the space right of the panel */ stage.fit = n > 1 ? Math.max(.3, ((wide ? 1 - (stage.right ?? .35) : 1) * 2 * d * tan * cam.aspect - 1.2) / (2 * n)) : 0; /* half the distance between two heroes that still lets all of them fit */ cam.position.set(Math.sin(a) * d - Math.cos(a) * off, y + 1.7, 3 + Math.cos(a) * d + Math.sin(a) * off); cam.lookAt(-Math.cos(a) * off, y + (wide ? .95 : tall ? .95 - (vh / 2 - F[0] - F[1] / 2) / vh * 2 * d * tan : .1), 3 + Math.sin(a) * off); }
  if (stage.r) stage.r.root.visible = !G; for (const m of stage.mates) m.r.root.visible = !G; if (!G) names(); world.sky.position.copy(cam.position); sun.position.set(x + SUN[0], y + SUN[1], z + SUN[2]); sun.target.position.set(x, y, z); { const m = G && G.players.find(p => p !== me && Math.hypot(p.x - me.x, p.z - me.z) < 32), S = map.seen; S[2].copy(cam.position); if (G) S[0].set(me.x, me.y, me.z); else S[0].copy(stage.r.root.position); if (m) S[1].set(m.x, m.y, m.z); else S[1].copy(S[0]); } map.cull(cam.position.x, cam.position.z, LEVELS[level].view); shadeN++; if (LEVELS[level].every === 1 || shadeN % 2) ren.shadowMap.needsUpdate = true; const w = map.group.userData.water; if (w) w.time.value = now; ren.render(world, cam);
}
function loop(t) { countFps(t); const raw = (t - last) / 1000; last = t; const dt = clamp(raw, 0, .05); frameMs = raw * 1000; if (raw > 1) { /* the page was in the background */ dt0 += frameMs; frameMs = 0; } if (!document.hidden) { if (raw < 1) logFrame(raw); now += dt; if (G) step(dt); render(dt); soundScene(); if (raw < .5) { slowT += raw; if (++frames === 60) { pace(slowT / 60); logPace(slowT / 60); frames = slowT = 0; } } } requestAnimationFrame(loop); }
function start(d) { if (HERO_STATS[d?.hero]) hero = d.hero; window.claude?.hot?.snapshot(() => ({ hero })); setTimeout(async () => { await Promise.race([meetServer().catch(() => {}), new Promise(q => setTimeout(q, 2500))]); try { build(); gfxLevel(); } catch (e) { console.error(e); $('load').textContent = 'This browser cannot show the 3D game.'; return; } menuHero(); drawMenu(); muteText(); camText(); fit(); addEventListener('resize', fit); $('load').hidden = true; $('menu').hidden = false; Board.init(drawLead); const back = lobbyBefore(); if (window.claude?.use && !back) Net.init(); else if (back || /^#join-[A-Z]{4}$/.test(location.hash)) lobby(back); requestAnimationFrame(loop); }, 30); }
self.game = { stage, get G() { return G; }, get me() { return me; }, get deck() { return deck; }, get map() { return map; }, keys, begin, step(n, dt = .033) { for (let i = 0; i < n && G; i++) { now += dt; step(dt); } }, choose, get yaw() { return yaw; }, plant, get seed() { return mapSeed; }, set slots(n) { slots = n; drawSlots(); }, set acorns(n) { acorns = n; }, get info() { return { ...ren.info.memory, scene: world.children.length }; }, get hero() { return hero; }, toMenu, harm, finish, redraw: () => drawDeck(true), icon, addFoe, set yaw(v) { yaw = v; } };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
