// What heroes do while they stand still: normal moves and funny ones, some shared, some for one animal only.
// Every move writes joint angles into P for the time t (seconds) and progress p (0..1). pose() eases towards them.
// S moves the whole hero: hop (up), sink (knees bend), spin (turn), tip (lie back), sit (0..1).
const SIN = Math.sin, wave = (t, f, a = 1) => Math.sin(t * f * 2 * PI) * a, glide = (p, a, b) => { const u = Math.min(1, Math.max(0, (p - a) / (b - a))); return u * u * (3 - 2 * u); }, during = (p, a, b, e = .06) => glide(p, a, a + e) * (1 - glide(p, b - e, b));
// both arms or legs at once; z points away from the body
const both = (P, n, x, y = 0, z = 0) => { P[n + 'L'] = [x, -y, -z]; P[n + 'R'] = [x, y, z]; };

/* small things that appear only during a move */
let zMat, puffGeo, puffMat, wingGeo, wingMat;
function sleepZ() { if (!zMat) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = '900 60px "Londrina Solid",Impact,sans-serif'; x.textAlign = 'center'; x.lineWidth = 8; x.strokeStyle = '#0b2530'; x.strokeText('Z', 32, 54); x.fillStyle = '#fff'; x.fillText('Z', 32, 54); zMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, toneMapped: false }); } return new THREE.Sprite(zMat); }
function puff() { puffGeo ||= new THREE.IcosahedronGeometry(1, 0); puffMat ||= new THREE.MeshLambertMaterial({ color: '#8d8a99', transparent: true, opacity: .85 }); return new THREE.Mesh(puffGeo, puffMat); }
function butterfly() { if (!wingGeo) { wingGeo = new THREE.BufferGeometry(); wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .03, .1, 0, .08, .085, 0, -.01, 0, 0, 0, .085, 0, -.01, .06, 0, -.075], 3)); wingMat = new THREE.MeshBasicMaterial({ color: '#ffd24a', side: THREE.DoubleSide, toneMapped: false }); } const g = new THREE.Group(); for (const k of [1, -1]) { const m = new THREE.Mesh(wingGeo, wingMat); m.scale.x = k; g.add(m); } return g; }
function props(r, name, n, make, put) { const l = (r.props ||= {})[name] ||= Array.from({ length: n }, () => { const m = make(); r.root.add(m); return m; }); l.forEach((m, i) => { m.visible = true; put(m, i); }); }
const snore = (r, t, y, z) => props(r, 'z', 3, sleepZ, (m, i) => { const u = (t * .45 + i / 3) % 1; m.position.set(.2 + u * .25 + SIN(u * 9) * .05, y + u * .7, z); m.scale.setScalar(.08 + .16 * SIN(u * PI)); });

const MOVES = {
  /* ---- everyone, normal ---- */
  lookout: [3.4, (p, t, P) => { P.armL = [-2.15, .5, -.35]; P.foreL = [-1.5, 0, 0]; P.head = [-.05, SIN(p * 2 * PI) * .75, 0]; P.body = [.1, SIN(p * 2 * PI) * .3, 0]; }],
  stretch: [3, (p, t, P, S) => { const u = during(p, .05, .85, .2); both(P, 'arm', -2.9 * u, 0, .35); both(P, 'fore', -.25); P.body = [-.24 * u, 0, wave(t, .5, .12) * u]; P.head = [-.35 * u, 0, 0]; S.hop = .03 * u; P.tail = [-.5 * u, 0, 0]; }],
  scratch: [2.6, (p, t, P) => { P.armL = [-2.5, .2, -.25]; P.foreL = [-1.75 + wave(t, 4, .3), 0, 0]; P.head = [.12, .2, .28 + wave(t, 4, .04)]; }],
  tap: [3, (p, t, P) => { both(P, 'arm', -.2, 0, .55); both(P, 'fore', -1.5); P.legR = [-.3, 0, .1]; P.shinR = [.3 - Math.max(0, wave(t, 2.2)) * .4, 0, 0]; P.head = [.05, .35, wave(t, 2.2, .05)]; P.body = [0, 0, .06]; }],
  /* ---- everyone, funny ---- */
  dance: [4.4, (p, t, P, S) => { const b = wave(t, 1), c = Math.abs(wave(t, 1)); P.body = [.05, b * .35, b * .2]; P.head = [0, -b * .3, -b * .25]; P.armL = [-1.7 - b * .9, 0, -.5]; P.armR = [-1.7 + b * .9, 0, .5]; both(P, 'fore', -.9); S.sink = .1 * c; P.tail = [.2, -b * .8, 0]; if (p > .72) S.spin = glide(p, .72, .95) * 2 * PI; }],
  nap: [6, (p, t, P, S, r) => { const d = during(p, .03, .88, .16), jolt = during(p, .88, 1, .03); P.head = [.6 * d + wave(t, .4, .08) * d - .3 * jolt, 0, .2 * d]; P.body = [.18 * d - .15 * jolt, 0, wave(t, .3, .1) * d]; both(P, 'arm', -.05 - 1.2 * jolt, 0, .1 + .9 * jolt); both(P, 'fore', -.1 - .5 * jolt); S.hop = .22 * SIN(jolt * PI / 2) * (p > .88 ? 1 : 0); if (d > .7) snore(r, t, 1.35, .1); }],
  /* ---- Fenn ---- */
  sniff: [3.2, (p, t, P) => { P.head = [-.45 + wave(t, 3.5, .06), SIN(p * 2 * PI) * .6, 0]; P.body = [.16, SIN(p * 2 * PI) * .2, 0]; P.tail = [-.2, wave(t, 1.5, .4), 0]; both(P, 'arm', .35, 0, .25); }],
  chase: [4.4, (p, t, P, S) => { const u = during(p, .08, .8, .1); S.spin = glide(p, .08, .8) * 6 * PI; S.sink = .12 * u; P.body = [.4 * u, .5 * u, 0]; P.head = [.1, 1.05 * u, 0]; P.tail = [.1, -1.0 * u, 0]; P.armL = [-1.2 * u, 0, -.7]; P.armR = [-1.1 * u, 0, .7]; if (u > .5) { P.legL = [wave(t, 3, .6), 0, 0]; P.legR = [-wave(t, 3, .6), 0, 0]; } if (p > .82) { P.head = [.1, 0, wave(t, 1.6, .35)]; P.body = [0, 0, wave(t, 1.6, .2)]; } }],
  butterfly: [5, (p, t, P, S, r) => { const on = p > .4 && p < .8, a = t * 3; props(r, 'fly', 1, butterfly, m => { const far = on ? 0 : p <= .4 ? 1 - glide(p, 0, .4) : glide(p, .8, 1); m.position.set(SIN(a) * .8 * far, 1.36 + far * (.35 + SIN(a * 1.7) * .15), .52 + Math.cos(a) * .4 * far); m.rotation.y = SIN(a) * far; const f = SIN(t * (on ? 5 : 22)) * .9; m.children[0].rotation.z = f; m.children[1].rotation.z = -f; }); const x = on ? 0 : SIN(a) * .5; P.head = [on ? .22 : -.25, x, on ? wave(t, .8, .08) : 0]; if (on) { both(P, 'arm', -.3, 0, .8); both(P, 'fore', -.4); } if (p > .8) { P.head = [-.45, SIN(a) * .4, 0]; P.armL = [-2.6, 0, -.2]; P.foreL = [-.1 + wave(t, 3, .4), 0, 0]; } }],
  /* ---- Bruna ---- */
  backrub: [3.4, (p, t, P, S) => { P.body = [-.12, 0, wave(t, 1.6, .13)]; S.sink = .09 + wave(t, 1.6, .07); P.head = [-.3, 0, -wave(t, 1.6, .15)]; both(P, 'arm', .3, 0, .35); both(P, 'fore', -1.2); }],
  belly: [3.6, (p, t, P) => { const b = wave(t, 2.4); P.armL = [-.75 - Math.max(0, b) * .5, 0, .12]; P.foreL = [-1.15, 0, .5]; P.armR = [-.2, 0, .35]; P.foreR = [-.4, 0, 0]; P.body = [-.18, 0, b * .05]; P.head = [-.15, 0, b * .1]; }],
  sitnap: [7, (p, t, P, S, r) => { const d = during(p, 0, .92, .1); S.sit = d; P.head = [.5 * d + wave(t, .35, .1), 0, .25 * d]; P.body = [.1 * d + wave(t, .35, .05), 0, 0]; both(P, 'arm', -.35, 0, .15); both(P, 'fore', -.6); if (d > .9) snore(r, t, 1.05, .15); }],
  /* ---- Otto ---- */
  shake: [2.6, (p, t, P, S) => { const u = during(p, .15, .8, .1); P.body = [.25 * u, wave(t, 5, .4) * u, 0]; P.head = [.15 * u, -wave(t, 5, .5) * u, 0]; both(P, 'arm', -.1, 0, .2 + .6 * u); S.sink = .07 * u; P.tail = [0, wave(t, 5, .9) * u, 0]; }],
  juggle: [5.4, (p, t, P, S, r) => { P.armL = [-.85 + wave(t, 1.7, .25), 0, -.15]; P.armR = [-.85 - wave(t, 1.7, .25), 0, .15]; both(P, 'fore', -.85); P.head = [-.3, wave(t, .85, .2), 0]; const fall = glide(p, .9, 1); props(r, 'juggle', 3, () => stone(.17), (m, i) => { const u = (t * .85 + i / 3) % 1, h = u * 2 % 1, side = u < .5 ? 1 : -1; m.position.set(side * (.27 - h * .54), .88 + 4 * h * (1 - h) * .85 - fall * .8, .46); m.rotation.set(t * 6 + i, t * 4, i); }); }],
  float: [6, (p, t, P, S) => { const d = during(p, 0, .93, .13); S.tip = d; S.hop = d * .06 + wave(t, .5, .03) * d; S.roll = wave(t, .5, .12) * d; P.armL = [-1.0, 0, .2]; P.foreL = [-1.3 - Math.max(0, wave(t, 2.5)) * .4, 0, .3]; P.armR = [-.75 - Math.max(0, wave(t, 2.5)) * .3, 0, .05]; P.foreR = [-1.25, 0, -.3]; P.head = [.4 * d, 0, 0]; P.legL = [-.35 + wave(t, 1, .2), 0, -.15]; P.legR = [-.35 - wave(t, 1, .2), 0, .15]; P.tail = [.9 * d, 0, 0]; }],
  /* ---- Juno ---- */
  preen: [3.4, (p, t, P) => { P.armL = [-.5, 0, -1.0]; P.foreL = [-.5, 0, 0]; P.head = [.45 + wave(t, 3, .1), -1.1, 0]; P.body = [0, -.15, 0]; }],
  headturn: [4, (p, t, P) => { P.head = [0, glide(p, .1, .7) * 2 * PI, p > .74 ? wave(t, 1.4, .25) : 0]; both(P, 'arm', 0, 0, .12); }],
  hover: [4.2, (p, t, P, S) => { const u = during(p, .12, .7, .16), b = wave(t, 4.5); both(P, 'arm', 0, 0, .2 + (1.1 + b * .7) * u); both(P, 'fore', -.2, 0, b * .3 * u); S.hop = u * (.5 + wave(t, 1, .06)); both(P, 'leg', .1 - wave(t, 2, .3) * u, 0, .08); P.head = [-.15 * u, 0, 0]; if (p > .7) { S.sink = .24 * during(p, .7, .84, .05); P.head = [.1, 0, wave(t, 1.5, .3)]; } }],
  /* ---- Hazel ---- */
  thump: [2.8, (p, t, P) => { P.legR = [-.35, 0, .06]; P.shinR = [.45 - Math.max(0, wave(t, 5)) * .7, 0, 0]; P.head = [-.1, SIN(p * 4 * PI) * .6, 0]; P.body = [-.06, 0, .05]; }],
  boxing: [4.2, (p, t, P, S) => { const b = wave(t, 1.9), l = Math.max(0, b) ** 2, q = Math.max(0, -b) ** 2, up = during(p, .8, 1, .08); P.armL = [-.7 - l * .9, 0, .05]; P.foreL = [-1.9 + l * 1.8, 0, 0]; P.armR = [-.7 - q * .9, 0, -.05]; P.foreR = [-1.9 + q * 1.8, 0, 0]; P.body = [.12, (q - l) * .4, 0]; P.head = [.1, (l - q) * .35, 0]; S.hop = Math.abs(wave(t, 1.9)) * .07; if (up > .1) { both(P, 'arm', -2.9, 0, .3); both(P, 'fore', -.2); P.head = [-.25, 0, 0]; S.hop = .2 * Math.abs(wave(t, 1.5)); } }],
  binky: [3.4, (p, t, P, S) => { const n = p * 3, h = n % 1, u = 4 * h * (1 - h), k = Math.floor(n) % 2 ? -1 : 1; S.hop = u * .5; S.sink = h < .12 || h > .9 ? .12 : 0; P.body = [0, k * .5 * u, k * .3 * u]; P.head = [0, -k * .6 * u, 0]; both(P, 'leg', .7 * u, 0, .12); both(P, 'shin', .6 * u); both(P, 'arm', -.4 - u, 0, .5); }],
  /* ---- Rocco ---- */
  polish: [3.4, (p, t, P) => { /* polishes the cannon */ P.armL = [-.8 + wave(t, 2.5, .12), .3, .45]; P.foreL = [-1.05 + wave(t, 2.5, .25), 0, .5]; P.armR = [-.25, 0, .05]; P.foreR = [-.55, 0, 0]; P.head = [.3, .4 + wave(t, .4, .1), wave(t, 1.2, .06)]; P.body = [.14, 0, 0]; }],
  sneak: [4.8, (p, t, P, S) => { const b = wave(t, .85), u = during(p, 0, 1, .08); S.sink = .15 * u; P.body = [.38, 0, b * .05]; P.head = [-.25, p > .35 && p < .6 ? .95 : p >= .6 ? -.95 : 0, 0]; both(P, 'arm', -1.05, 0, .1); P.foreL = [-1.2 + b * .2, 0, 0]; P.foreR = [-1.2 - b * .2, 0, 0]; S.step = b * u; P.tail = [.3, b * .5, 0]; }],
  misfire: [4.6, (p, t, P, S, r) => { const look = during(p, .04, .56, .1), bang = p > .56 ? 1 - glide(p, .6, .8) : 0; P.armR = [-1.35 * look - .4, 0, -.1]; P.foreR = [-1.0, 0, -.25 * look]; P.armL = [-1.0 * look, 0, -.1]; P.foreL = [-.9, 0, .4 * look]; P.head = [.3 * look - .6 * bang, .3 * look, p > .72 ? wave(t, 2.5, .22) : wave(t, .8, .08)]; P.body = [.15 * look - .5 * bang, 0, 0]; S.hop = bang * SIN(Math.min(1, (p - .56) / .1) * PI) * .3; if (p > .56) props(r, 'puff', 6, puff, (m, i) => { const u = (p - .56) / .44; m.position.set(SIN(i * 2.4) * u * .45, 1.2 + u * (.5 + i % 3 * .2), .42 + Math.cos(i * 2.4) * u * .35); m.scale.setScalar(Math.max(.001, .13 * SIN(Math.min(1, u * 1.1 + .15) * PI))); m.rotation.set(i, t, i); }); }]
};
/* heads and gear differ in size: per hero and move, how far each arm goes forward or back, outwards, and bends less, so that nothing cuts into the head */
const CLEAR = {
  coon: { lookout: { L: [.25, .75, .6] }, stretch: { L: [.5, 0, 0], R: [.5, 0, .3] }, scratch: { L: [-.3, .75, .3] }, tap: { R: [.5, 0, .3] }, dance: { R: [0, .5, .6] }, sneak: { R: [.5, 0, .3] }, misfire: { R: [.8, 0, .6] } },
  fox: { lookout: { L: [-.6, .75, .3] }, stretch: { L: [0, .75, 0], R: [0, .75, 0] }, scratch: { L: [-.3, .75, .3] }, butterfly: { L: [.25, .75, 0] } },
  bear: { lookout: { L: [.25, .3, .6] }, scratch: { L: [-.3, .75, .3] }, tap: { R: [0, 0, .6] }, dance: { R: [.8, 0, .3] } },
  otter: { lookout: { L: [-.6, .5, .3] }, stretch: { L: [.25, .15, 0], R: [.25, .15, 0] }, scratch: { L: [-.6, .75, 0] }, float: { L: [.25, .3, .3], R: [0, .3, 0] } },
  owl: { lookout: { L: [-.6, .5, .3] }, scratch: { L: [-.6, .75, 0] }, tap: { R: [.25, 0, .3] }, dance: { R: [.25, .3, .3] } },
  hare: { lookout: { L: [.25, .5, .6] }, scratch: { L: [.8, .75, .9] }, tap: { R: [.25, 0, 0] }, dance: { R: [0, 0, .6] }, boxing: { L: [.25, .3, 0], R: [.5, 0, .3] }, binky: { R: [.25, 0, 0] } }
};
const IDLE = { all: [['lookout', 'stretch', 'scratch', 'tap'], ['dance', 'nap']], fox: [['sniff'], ['chase', 'butterfly']], bear: [['backrub'], ['belly', 'sitnap']], otter: [['shake'], ['juggle', 'float']], owl: [['preen'], ['headturn', 'hover']], hare: [['thump'], ['boxing', 'binky']], coon: [['polish'], ['sneak', 'misfire']] };
/* the next move: normal and funny take turns by chance, a hero's own moves come more often, never the same twice in a row */
function nextMove(r) { const funny = !r.calm && Math.random() < .5 ? 1 : 0, own = IDLE[r.h.id][funny], l = (Math.random() < .6 ? own : IDLE.all[funny]).filter(k => k !== r.lastMove); return l.length ? l[Math.floor(Math.random() * l.length)] : IDLE.all[funny].find(k => k !== r.lastMove); }
/* start a move now; without a name, one of the hero's own funny moves */
function perform(r, name) { r.move = name || IDLE[r.h.id][1][Math.floor(Math.random() * 2)]; r.moveT = 0; }
function stopMove(r) { r.move = null; r.rest = 2.5 + Math.random() * 3.5; for (const k in r.props) for (const m of r.props[k]) m.visible = false; const q = r.j.head.rotation; q.y -= Math.round(q.y / (2 * PI)) * 2 * PI; }
/* one frame of standing still; returns how the whole hero moves */
function idle(r, dt, P, S) {
  if (r.busy) { if (r.move) stopMove(r); return; }
  if (!r.move) { r.rest = (r.rest ?? 2.5 + Math.random() * 3) - dt; if (r.rest > 0) return; perform(r, r.hello ? null : nextMove(r)); r.hello = 0; }
  const [secs, f] = MOVES[r.move]; r.moveT += dt; if (r.moveT >= secs) { r.lastMove = r.move; stopMove(r); return; }
  for (const k in r.props) for (const m of r.props[k]) m.visible = false; f(r.moveT / secs, r.moveT, P, S, r);
}
