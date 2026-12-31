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
let clodMat; function clod() { puffGeo ||= new THREE.IcosahedronGeometry(1, 0); clodMat ||= new THREE.MeshLambertMaterial({ color: '#7a4a35' }); return new THREE.Mesh(puffGeo, clodMat); }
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
  misfire: [4.6, (p, t, P, S, r) => { const look = during(p, .04, .56, .1), bang = p > .56 ? 1 - glide(p, .6, .8) : 0; P.armR = [-1.35 * look - .4, 0, -.1]; P.foreR = [-1.0, 0, -.25 * look]; P.armL = [-1.0 * look, 0, -.1]; P.foreL = [-.9, 0, .4 * look]; P.head = [.3 * look - .6 * bang, .3 * look, p > .72 ? wave(t, 2.5, .22) : wave(t, .8, .08)]; P.body = [.15 * look - .5 * bang, 0, 0]; S.hop = bang * SIN(Math.min(1, (p - .56) / .1) * PI) * .3; if (p > .56) props(r, 'puff', 6, puff, (m, i) => { const u = (p - .56) / .44; m.position.set(SIN(i * 2.4) * u * .45, 1.2 + u * (.5 + i % 3 * .2), .42 + Math.cos(i * 2.4) * u * .35); m.scale.setScalar(Math.max(.001, .13 * SIN(Math.min(1, u * 1.1 + .15) * PI))); m.rotation.set(i, t, i); }); }],
  /* ---- Pip ---- */
  croak: [3, (p, t, P, S) => { const b = Math.max(0, wave(t, 1.3)); P.head = [-.25 - b * .15, 0, 0]; P.body = [-.1 - b * .06, 0, 0]; both(P, 'arm', -.15, 0, .5 + b * .12); both(P, 'fore', -1.3); S.sink = .05 * (1 - b); }],
  leap: [3.6, (p, t, P, S) => { const n = p * 2, h = n % 1, u = h > .25 && h < .75 ? SIN((h - .25) / .5 * PI) : 0; S.sink = h < .25 ? .32 * glide(h, 0, .2) : h > .72 ? .3 * (1 - glide(h, .75, 1)) : 0; S.hop = u * .95; both(P, 'arm', -.3 - u * 2.1, 0, .25 + u * .3); both(P, 'leg', u * .35, 0, .16 + u * .2); both(P, 'shin', u * .3); P.head = [-.2 * u, 0, 0]; if (n > 1) S.spin = h > .25 && h < .75 ? glide(h, .25, .75) * 2 * PI : h >= .75 ? 2 * PI : 0; }],
  snap: [4.6, (p, t, P, S, r) => { const got = p > .62, a = t * 3.4; props(r, 'fly', 1, butterfly, m => { m.visible = !got; m.position.set(SIN(a) * .5, 1.35 + SIN(a * 1.6) * .16, .8 + Math.cos(a) * .15); m.rotation.y = a; const f = SIN(t * 24) * .9; m.children[0].rotation.z = f; m.children[1].rotation.z = -f; }); const lunge = during(p, .55, .68, .04); P.head = [got ? wave(t, 3, .1) : -.15, got ? 0 : SIN(a) * .4, 0]; P.body = [.12 + lunge * .5, 0, 0]; S.sink = .16 * (1 - lunge) * (got ? 0 : 1); if (p > .74) { P.armL = [-1.1, 0, .25]; P.foreL = [-1.2 + wave(t, 1.6, .15), 0, .5]; P.head = [-.1, 0, .12]; } }],
  /* ---- Magda ---- */
  wipe: [3, (p, t, P) => { const u = during(p, .1, .8, .12); P.armL = [-2.3 * u, .3 * u, -.45]; P.foreL = [-1.35 * u, 0, wave(t, 1.3, .35) * u]; P.head = [.1 * u, .1, .12 * u]; P.body = [.08, 0, 0]; }],
  flex: [4.2, (p, t, P, S) => { const u = during(p, .06, .92, .12), b = Math.max(0, wave(t, 1.1)); P.armL = [-.3 * u, 0, -1.45 * u]; P.foreL = [-.3, 0, -1.7 * u - b * .3]; P.head = [-.05, -.75 * u, .05]; P.body = [-.12 * u, 0, -.08 * u]; S.sink = .04 * b; }],
  toes: [4, (p, t, P, S) => { /* the hammer lands on a foot */ const hit = p > .3, u = during(p, .32, .9, .06); P.armR = [hit ? -.5 : -1.2 * glide(p, 0, .22), 0, .2]; if (!hit) { P.body = [.1, 0, 0]; P.head = [.3, 0, 0]; return; } S.hop = Math.abs(wave(t, 1.7)) * .2 * u; P.legL = [-1.1 * u, 0, -.1]; P.shinL = [1.7 * u, 0, 0]; P.armL = [-1.1 * u, 0, .1]; P.foreL = [-.8 * u, 0, 0]; P.head = [-.45 * u, wave(t, 2.6, .35) * u, 0]; P.body = [.12, 0, wave(t, 1.7, .1) * u]; }],
  /* ---- Iggy ---- */
  salute: [3.2, (p, t, P) => { const u = during(p, .05, .5, .1), q = during(p, .55, .98, .1); P.armR = [-1.2 * u - .2, 0, .15 - .1 * u]; P.foreR = [-1.75 * u - .3, 0, 0]; P.armL = [.35 * q, 0, -.3 - .5 * q]; P.body = [.65 * q, 0, 0]; P.head = [.25 * q - .08 * u, 0, 0]; }],
  fence: [4, (p, t, P, S) => { const b = Math.max(0, wave(t, 1.25)) ** 2, u = during(p, .04, .94, .1); P.body = [.1 + b * .25, -.55 * u, 0]; P.head = [0, .5 * u, 0]; P.armR = [-.9 - b * .65, 0, .1]; P.foreR = [-1.1 + b * 1.05, 0, 0]; P.armL = [.5 * u, 0, -1.5 * u]; P.foreL = [-.9, 0, -.6]; P.legR = [-.35 - b * .45, 0, .05]; P.legL = [.35 + b * .15, 0, -.08]; P.shinR = [.35 + b * .3, 0, 0]; S.sink = .06 + b * .07; }],
  curl: [4.4, (p, t, P, S) => { /* rolls up into a ball and peeks out */ const u = during(p, .05, .85, .1), peek = during(p, .42, .6, .05); S.sink = .36 * u; P.body = [1.0 * u, 0, wave(t, 6, .03) * u]; P.head = [(.75 - peek * 1.4) * u, peek * wave(t, .9, .5), 0]; both(P, 'arm', -1.3 * u, 0, .1); both(P, 'fore', -1.6 * u); }],
  /* ---- Tilda ---- */
  twitch: [2.8, (p, t, P) => { const k = Math.floor(p * 7), y = [0, .8, -.6, .3, -.9, .7, 0][Math.min(6, k)]; P.head = [k % 2 ? -.15 : .08, y, k % 3 ? .1 : -.1]; P.tail = [wave(t, 4, .12), wave(t, 3, .3), 0]; P.armL = [-.9, 0, .12]; P.foreL = [-1.3, 0, .2]; }],
  nibble: [4.2, (p, t, P, S) => { P.armL = [-1.0, 0, .2]; P.foreL = [-1.65 + wave(t, 7, .06), 0, .5]; P.armR = [-.55, 0, 0]; P.foreR = [-1.0, 0, -.2]; P.head = [.18 + wave(t, 7, .07), p > .5 && p < .62 ? .9 : 0, 0]; S.sink = .1; P.body = [.14, 0, 0]; P.tail = [wave(t, 1.5, .1), 0, 0]; }],
  chasetail: [4, (p, t, P, S) => { const u = during(p, .06, .8, .1); S.spin = -glide(p, .06, .8) * 6 * PI; P.body = [.3 * u, -.5 * u, 0]; P.head = [.05, -1 * u, 0]; P.tail = [0, .7 * u, .3 * u]; P.armL = [-1.1 * u, 0, -.5]; P.legL = [wave(t, 3.4, .55) * u, 0, 0]; P.legR = [-wave(t, 3.4, .55) * u, 0, 0]; if (p > .82) { P.head = [.12, 0, wave(t, 1.7, .32)]; P.body = [0, 0, wave(t, 1.7, .16)]; } }],
  /* ---- Nils ---- */
  shiver: [2.8, (p, t, P, S) => { const b = wave(t, 9), u = during(p, .05, .9, .1); P.body = [.1 * u, b * .05 * u, b * .03 * u]; P.head = [.18 * u, -b * .07 * u, 0]; P.armL = [-.55 * u, 0, .3 * u]; P.foreL = [-1.2 * u, 0, .5 * u]; S.sink = .05 * u; }],
  waddle: [4, (p, t, P, S) => { const b = wave(t, 1.5), u = during(p, .02, .96, .08); P.body = [0, b * .12, b * .24 * u]; P.head = [0, 0, -b * .16 * u]; both(P, 'arm', 0, 0, .7 * u); S.step = b * .7 * u; S.spin = glide(p, .1, .9) * 2 * PI; }],
  slide: [5, (p, t, P, S) => { /* slips on its own ice and stays down for a moment */ const w = during(p, .04, .3, .05), d = during(p, .3, .92, .07); S.tip = d * .96; S.hop = d * .05; S.spin = glide(p, .34, .8) * 4 * PI; both(P, 'arm', -wave(t, 3, 1.2) * w, 0, .3 + .9 * d + .4 * w); P.body = [.25 * w * wave(t, 2.4), 0, 0]; both(P, 'leg', -.5 * d + wave(t, 1.8, .25) * d, 0, .15); P.head = [.35 * d, 0, 0]; }],
  /* ---- Mo ---- */
  squint: [3.2, (p, t, P) => { P.body = [.28, SIN(p * 2 * PI) * .3, 0]; P.head = [-.12, SIN(p * 2 * PI) * .7, .06]; P.armL = [-1.9, .5, -.3]; P.foreL = [-1.35, 0, 0]; }],
  dig: [4.4, (p, t, P, S, r) => { const b = wave(t, 2.6), u = during(p, .05, .82, .1); S.sink = .3 * u; P.body = [.75 * u, 0, b * .05]; P.head = [.05, 0, 0]; P.armL = [(-1.1 + b * .5) * u, 0, .05]; P.foreL = [-.5 + b * .35, 0, 0]; P.armR = [(-1.0 - b * .35) * u, 0, .1]; if (u > .5) props(r, 'clod', 5, clod, (m, i) => { const q = (t * 1.6 + i / 5) % 1, s = i % 2 ? 1 : -1; m.position.set(s * (.15 + q * .5), .08 + 2.6 * q * (1 - q), .5 - q * 1.3); m.scale.setScalar(.07); m.rotation.set(q * 7, i, q * 5); }); if (p > .85) P.head = [-.3, wave(t, 1, .4), 0]; }],
  fuse: [4.8, (p, t, P, S, r) => { /* the fuse is shorter than expected */ const look = during(p, .04, .5, .1), run = during(p, .5, .66, .04), bang = p > .68 ? 1 - glide(p, .72, .85) : 0; P.armR = [-1.25 * look - .3 + run * .8, 0, .1]; P.foreR = [-.95, 0, 0]; P.head = [.25 * look - .5 * bang, wave(t, 3, .5) * run, p > .8 ? wave(t, 2.4, .2) : 0]; P.body = [.15 * look - .35 * bang, 0, 0]; S.step = wave(t, 4) * run; P.armL = [-2.6 * run, 0, -.3]; S.hop = p > .68 ? SIN(Math.min(1, (p - .68) / .1) * PI) * .32 : 0; if (p > .68) props(r, 'puff', 6, puff, (m, i) => { const u = (p - .68) / .32; m.position.set(SIN(i * 2.4) * u * .5, 1 + u * (.6 + i % 3 * .2), .45 + Math.cos(i * 2.4) * u * .35); m.scale.setScalar(Math.max(.001, .14 * SIN(Math.min(1, u * 1.1 + .15) * PI))); m.rotation.set(i, t, i); }); }]
};
/* heads and gear differ in size: per hero and move, how far each arm goes forward or back, outwards, and bends less, so that nothing cuts into the head */
const CLEAR = {
  coon: { lookout: { L: [.25, .75, .6] }, stretch: { L: [.5, 0, 0], R: [.5, 0, .3] }, scratch: { L: [-.3, .75, .3] }, tap: { R: [.5, 0, .3] }, dance: { R: [0, .5, .6] }, sneak: { R: [.5, 0, .3] }, misfire: { R: [.8, 0, .6] } },
  fox: { lookout: { L: [-.6, .75, .3] }, stretch: { L: [0, .75, 0], R: [0, .75, 0] }, scratch: { L: [-.3, .75, .3] }, butterfly: { L: [.25, .75, 0] } },
  bear: { lookout: { L: [.25, .3, .6] }, scratch: { L: [-.3, .75, .3] }, tap: { R: [0, 0, .6] }, dance: { R: [.8, 0, .3] } },
  otter: { lookout: { L: [-.6, .5, .3] }, stretch: { L: [.25, .15, 0], R: [.25, .15, 0] }, scratch: { L: [-.6, .75, 0] }, float: { L: [.25, .3, .3], R: [0, .3, 0] } },
  owl: { lookout: { L: [-.6, .5, .3] }, scratch: { L: [-.6, .75, 0] }, tap: { R: [.25, 0, .3] }, dance: { R: [.25, .3, .3] } },
  hare: { lookout: { L: [.25, .5, .6] }, scratch: { L: [.8, .75, .9] }, tap: { R: [.25, 0, 0] }, dance: { R: [0, 0, .6] }, boxing: { L: [.25, .3, 0], R: [.5, 0, .3] }, binky: { R: [.25, 0, 0] } },
  frog: { lookout: { L: [.8, 0, .3] }, stretch: { L: [0, .3, 0], R: [0, .3, 0] }, scratch: { L: [0, 1, .6] }, tap: { R: [0, 0, .6] }, dance: { R: [0, 0, .6] }, nap: { L: [-.6, 0, 0] }, leap: { R: [0, 0, .3] } },
  badger: { lookout: { L: [0, 0, .9] }, scratch: { L: [0, .5, .6] }, tap: { R: [0, 0, .9] }, dance: { R: [0, 0, .6] }, wipe: { L: [0, .5, .3] } },
  hog: { lookout: { L: [1.1, 0, 0] }, stretch: { L: [0, 0, .3], R: [.25, 0, 0] }, scratch: { L: [1.1, 0, .9] }, salute: { R: [0, 0, .9] }, curl: { L: [0, 0, .6], R: [0, 0, .9] } },
  squirrel: { lookout: { L: [0, .3, .9] }, stretch: { R: [0, .5, 0] }, scratch: { L: [0, 1, .3] }, dance: { R: [0, 0, .9] }, nibble: { L: [.25, 0, 0] }, chasetail: { L: [-.6, 0, 0] } },
  penguin: { lookout: { L: [1.1, 0, 0] }, scratch: { L: [.5, .3, 0] }, tap: { R: [0, 0, .6] }, dance: { R: [0, 0, .6] } },
  mole: { lookout: { L: [0, .5, .6] }, scratch: { L: [0, .75, .3] }, tap: { R: [0, 0, .6] }, dance: { R: [0, 0, .3] }, squint: { L: [0, .3, .6] }, dig: { R: [0, 0, .3] }, fuse: { R: [0, 0, .6] } }
};
const IDLE = { all: [['lookout', 'stretch', 'scratch', 'tap'], ['dance', 'nap']], fox: [['sniff'], ['chase', 'butterfly']], bear: [['backrub'], ['belly', 'sitnap']], otter: [['shake'], ['juggle', 'float']], owl: [['preen'], ['headturn', 'hover']], hare: [['thump'], ['boxing', 'binky']], coon: [['polish'], ['sneak', 'misfire']], frog: [['croak'], ['leap', 'snap']], badger: [['wipe'], ['flex', 'toes']], hog: [['salute'], ['fence', 'curl']], squirrel: [['twitch'], ['nibble', 'chasetail']], penguin: [['shiver'], ['waddle', 'slide']], mole: [['squint'], ['dig', 'fuse']] };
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

/* ---------- jumps: every hero has an own special one, and normal ones in between ----------
   q.t seconds in the air, q.up 1 while rising fast to -1 while falling fast, q.fall 0 to 1 how much of the way down has begun.
   P holds the joint angles as above. q.flip: a turn of the whole body [axis, number of turns, seconds]; it is done once per jump. */
const JUMPS = {
  /* a somersault forwards */
  fox: (q, P) => { q.flip = ['x', 1, .6]; const u = during(q.t, .08, .6, .14); P.body = [.1 + .5 * u, 0, 0]; P.head = [.35 * u, 0, 0]; both(P, 'leg', -.5 - 1.3 * u); both(P, 'shin', .6 + 1.4 * u); both(P, 'arm', -.6 - .5 * u, 0, .5 - .3 * u); both(P, 'fore', -.5 - .9 * u); P.tail = [-.7 + .9 * u, 0, 0]; },
  /* up with a heave, down with a stomp */
  bear: (q, P) => { const f = q.fall; both(P, 'arm', -2.7 + .9 * f, 0, .35 + .55 * f); both(P, 'fore', -.3); both(P, 'leg', -1.25 * (1 - f) - .15, 0, .1 + .35 * f); both(P, 'shin', 1.5 * (1 - f) + .1); P.body = [-.18 + .34 * f, 0, 0]; P.head = [-.2 + .4 * f, 0, 0]; },
  /* a dive with swimming strokes */
  otter: (q, P, S) => { const u = during(q.t, .04, .74, .16), s = wave(q.t, 2.6); S.lean = .95 * u; P.body = [.1, 0, s * .12]; P.head = [-.7 * u, 0, 0]; both(P, 'arm', -2.7, 0, .15 + .75 * (.5 + .5 * s)); both(P, 'fore', -.2); P.legL = [.25 + s * .4, 0, -.05]; P.legR = [.25 - s * .4, 0, .05]; both(P, 'shin', .2); P.tail = [.35 + s * .35, 0, 0]; },
  /* two strong wing beats, then a glide with the wings spread out */
  owl: (q, P, S) => { const beat = Math.max(0, 1 - q.fall * 1.6), w = SIN(q.t * 21), z = 1.5 + w * .85 * beat + (1 - beat) * (.12 + wave(q.t, 1.6, .1)); both(P, 'arm', -.05, 0, z); both(P, 'fore', 0, 0, .12 - w * .4 * beat); S.wings = 1; S.hop = w * -.05 * beat; S.bank = (1 - beat) * wave(q.t, .7, .12); P.body = [.1 + .28 * (1 - beat), 0, 0]; P.head = [-.12 - .25 * (1 - beat), 0, 0]; both(P, 'leg', .35 - .75 * (1 - beat), 0, .08); both(P, 'shin', .5); P.tail = [-.45, 0, 0]; if (w > .9 && !q.beat) S.gust = 1; q.beat = w > .9; },
  /* a long stretch upwards, then the feet kick out to the front */
  hare: (q, P) => { const f = q.fall; both(P, 'arm', -2.9 + 1.7 * f, 0, .25 + .5 * f); both(P, 'fore', -.1 - .5 * f); both(P, 'leg', .55 - 1.75 * f, 0, .06); both(P, 'shin', .15 + .25 * f); P.body = [-.12 + .3 * f, wave(q.t, 1.3, .35), 0]; P.head = [-.3 + .35 * f, wave(q.t, 1.3, -.3), 0]; P.tail = [-.6, 0, 0]; },
  /* rolled up tight, a somersault backwards */
  coon: (q, P) => { q.flip = ['x', -1, .64]; const u = during(q.t, .06, .62, .12); P.body = [.55 * u, 0, 0]; P.head = [.4 * u, 0, 0]; both(P, 'leg', -.3 - 1.65 * u, 0, .1); both(P, 'shin', .5 + 1.5 * u); both(P, 'arm', -.4 - .55 * u, 0, .45 - .25 * u); both(P, 'fore', -.4 - .8 * u); P.tail = [.7 * u - .3, 0, 0]; },
  /* the legs push out long, then all four spread out like a tree frog */
  frog: (q, P, S) => { const f = q.fall; both(P, 'arm', .5 - 1.9 * f, 0, .2 + 1.05 * f); both(P, 'fore', -.1 - .5 * f); both(P, 'leg', .5 - 1.35 * f, 0, .1 + .75 * f); both(P, 'shin', .05 + 1.15 * f); S.lean = .4 * (1 - f); P.body = [.05 + .12 * f, 0, 0]; P.head = [-.45 + .3 * f, 0, 0]; },
  /* a full turn with the hammer swung out */
  badger: (q, P) => { q.flip = ['y', 1, .6]; const u = during(q.t, .05, .66, .12); P.armR = [-1.5 * u - .2, 0, .25 + .9 * u]; P.foreR = [-.15, 0, 0]; P.armL = [-1.1 * u - .2, 0, -.8 * u - .2]; P.foreL = [-.6, 0, 0]; P.legL = [-.8, 0, -.1]; P.shinL = [1.3, 0, 0]; P.legR = [.25, 0, .1]; P.shinR = [.7, 0, 0]; P.body = [.12, 0, -.15 * u]; },
  /* a ball of quills that rolls twice */
  hog: (q, P) => { q.flip = ['x', 2, .7]; const u = during(q.t, .04, .7, .1); P.body = [.85 * u, 0, 0]; P.head = [.65 * u, 0, 0]; both(P, 'leg', -.2 - 1.85 * u); both(P, 'shin', .4 + 1.8 * u); both(P, 'arm', -.3 - .9 * u, 0, .3 - .2 * u); both(P, 'fore', -.4 - 1.2 * u); },
  /* arms and legs wide, the tail is the parachute */
  squirrel: (q, P, S) => { const f = q.fall, s = wave(q.t, 3, .08) * f; both(P, 'arm', -.9 - .4 * f, 0, .5 + .95 * f + s); both(P, 'fore', -.2); both(P, 'leg', -.6 + .75 * f, 0, .1 + .7 * f + s); both(P, 'shin', 1 - .8 * f); S.lean = .6 * f; S.bank = wave(q.t, .9, .14) * f; P.head = [-.55 * f, 0, 0]; P.body = [.05, 0, 0]; P.tail = [-.35 - .55 * f, wave(q.t, 1.5, .2), 0]; },
  /* tries very hard to fly */
  penguin: (q, P, S) => { const w = SIN(q.t * 34), s = wave(q.t, 4.5); both(P, 'arm', -.1, 0, 1.15 + w * .75); both(P, 'fore', 0, 0, w * -.25); S.wings = .5; P.legL = [-.3 + s * .55, 0, -.12]; P.legR = [-.3 - s * .55, 0, .12]; both(P, 'shin', .35); P.body = [-.08 + .2 * q.fall, 0, wave(q.t, 2.2, .1)]; P.head = [-.35 + .5 * q.fall, 0, 0]; if (w > .9 && !q.beat) S.gust = q.t % .3 < .1; q.beat = w > .9; },
  /* a drill: claws up, two quick turns */
  mole: (q, P) => { q.flip = ['y', 2, .7]; const u = during(q.t, .04, .7, .12); both(P, 'arm', -.4 - 2.4 * u, 0, .35 - .25 * u); both(P, 'fore', -.3 + .1 * u); both(P, 'leg', -.5 * (1 - u) + .1 * u, 0, .03); both(P, 'shin', .7 * (1 - u) + .1); P.body = [0, 0, 0]; P.head = [-.35 * u, 0, 0]; }
};
/* the normal jumps, the same four for everybody. m is 1 or -1: which leg goes first. g is the style of the hero:
   arm how far the arms go out, knee how high the knees come, lean how far the body bends forwards, sway how much it rolls, tail how high the tail goes */
const PLAIN = {
  /* a long step through the air */
  stride: (q, P, g, m) => { const f = q.fall, a = m > 0 ? 'L' : 'R', b = m > 0 ? 'R' : 'L'; P['leg' + a] = [-1.25 * g.knee * (1 - f) - .4 * f, 0, 0]; P['shin' + a] = [1.15 * (1 - f) + .25 * f, 0, 0]; P['leg' + b] = [.6 * (1 - f) - .05 * f, 0, 0]; P['shin' + b] = [.75 - .4 * f, 0, 0]; P['arm' + a][0] = .55 - .7 * f; P['arm' + b][0] = -1.05 + .6 * f; P.body[1] = m * .22 * (1 - f); P.head[1] = -m * .16 * (1 - f); },
  /* both knees up */
  tuck: (q, P, g) => { const f = q.fall, u = 1 - f; both(P, 'leg', -1.35 * g.knee * u - .2, 0, .06 + .1 * u); both(P, 'shin', 1.6 * u + .25); P.armL[0] = P.armR[0] = -.95 * u - .1; P.body[0] += .14 * u; },
  /* the heels swing up behind, the chest is out */
  heels: (q, P, g, m) => { const f = q.fall, u = 1 - f; both(P, 'leg', .28 * u - .35 * f, 0, .05); both(P, 'shin', 1.55 * u + .35 * f); P['shin' + (m > 0 ? 'L' : 'R')][0] *= .72; P.armL[0] = P.armR[0] = .45 * u - .35 * f; P.body[0] -= .2 * u; P.head[0] -= .12 * u; },
  /* the legs run on in the air */
  pedal: (q, P, g, m) => { const s = SIN(q.t * 9.5 + .6) * m, k = 1 - .5 * q.fall; for (const [n, d] of [['L', 1], ['R', -1]]) { P['leg' + n] = [(-.35 - s * d * .75 * g.knee) * k, 0, 0]; P['shin' + n] = [.35 + Math.max(0, s * d) * .95 * k, 0, 0]; P['arm' + n][0] = s * d * .65 * k - .2; } P.body[1] = s * .12; }
};
const STYLE = {
  fox: { arm: .45, knee: 1, lean: .16, sway: .05, tail: .35 }, bear: { arm: .75, knee: .7, lean: .04, sway: .1, tail: 0 }, otter: { arm: .6, knee: .85, lean: .2, sway: .16, tail: .3 }, owl: { arm: 1.3, knee: .6, lean: .1, sway: .06, tail: -.3 },
  hare: { arm: .4, knee: 1.1, lean: .02, sway: .04, tail: -.4 }, coon: { arm: .55, knee: .95, lean: .22, sway: .08, tail: .45 }, frog: { arm: .85, knee: 1.15, lean: .12, sway: .06, tail: 0 }, badger: { arm: .55, knee: .75, lean: .18, sway: .07, tail: 0 },
  hog: { arm: .5, knee: .8, lean: -.04, sway: .03, tail: 0 }, squirrel: { arm: .7, knee: 1, lean: .12, sway: .08, tail: -.5 }, penguin: { arm: .95, knee: .6, lean: 0, sway: .2, tail: 0 }, mole: { arm: .65, knee: .7, lean: .14, sway: .12, tail: 0 }
};
/* the wings and the big tail also work in a normal jump */
const GLIDES = { stride: [.1, .24, 0], tuck: [.12, -.1, -1], heels: [.6, .08, .35], pedal: [.25, -.22, -.35] }; /* lean, roll to the side, legs: a different way down after each jump */
const WINGS = {
  owl: (q, P, S) => { const u = Math.max(0, 1 - q.fall * 1.8), w = SIN(q.t * 17); both(P, 'arm', -.05, 0, 1.3 + w * .6 * u); both(P, 'fore', 0, 0, .1 - w * .3 * u); S.wings = .8; const [a, b, c] = GLIDES[q.kind]; S.lean = a * q.fall; S.bank = b * q.side * q.fall; P.head[0] -= a * .7 * q.fall; both(P, 'leg', P.legL[0] * (1 - q.fall) + c * q.fall, 0, .07); if (w > .9 && !q.beat) S.gust = 1; q.beat = w > .9; },
  squirrel: (q, P, S) => { const f = q.fall; for (const [n, d] of [['L', -1], ['R', 1]]) { P['arm' + n][2] += d * .55 * f; P['leg' + n][2] += d * .28 * f; } const [a, b, c] = GLIDES[q.kind]; S.lean = (a + .1) * f; S.bank = b * .8 * q.side * f; P.head[0] -= (a + .1) * .8 * f; P.legL[0] += c * .8 * f; P.legR[0] += c * .8 * f; },
  penguin: (q, P, S) => { const w = SIN(q.t * 24); both(P, 'arm', -.1, 0, .95 + w * .45); both(P, 'fore', 0, 0, w * -.18); S.wings = .35; if (w > .9 && !q.beat) S.gust = q.t % .4 < .1; q.beat = w > .9; }
};
function plain(q, P, S, id) {
  const g = STYLE[id]; P.body = [g.lean, 0, wave(q.t, 1.4, g.sway) * q.side]; P.head = [-g.lean * .8, 0, 0]; both(P, 'arm', -.3, 0, g.arm); P.foreL = [-.45, 0, 0]; P.foreR = [-.6, 0, 0]; P.tail = [g.tail - .5 * q.fall * Math.sign(g.tail), wave(q.t, 1.2, .2), 0];
  PLAIN[q.kind](q, P, g, q.side); WINGS[id]?.(q, P, S);
}
/* about every fourth jump is the special one, never two in a row and never more than six without it. No normal jump comes twice in a row. A step off an edge is never special. */
function pickJump(r, real) {
  const n = r.plainJumps ?? 1; if (real && n > 0 && (n >= 6 || Math.random() < .3)) { r.plainJumps = 0; return 'own'; }
  const l = Object.keys(PLAIN).filter(k => k !== r.lastJump); if (real) r.plainJumps = n + 1; return r.lastJump = l[Math.floor(Math.random() * l.length)];
}
function leap(r, dt) {
  const y = r.root.position.y, q = r.air ||= { t: 0, y, up: 1, fall: 0 }; q.t += dt; const v = clampTo((y - q.y) / Math.max(dt, .001), -14, 14); if (q.t > dt * 1.5) { q.v = q.v === undefined ? v : q.v + (v - q.v) * Math.min(1, dt * 20); q.up = clampTo(q.v / 8, -1, 1); q.fall += (glide(-q.v, -2.5, 3) - q.fall) * Math.min(1, dt * 12); } q.y = y;
  const P = { body: [.12, 0, 0], head: [-.1, 0, 0], legL: [-.9, 0, 0], legR: [.25, 0, 0], shinL: [1.2, 0, 0], shinR: [.9, 0, 0], armL: [-.4, 0, -1.1], armR: [-.4, 0, 1], foreL: [-.4, 0, 0], foreR: [-.5, 0, 0], tail: [-.5, 0, 0] }, S = {};
  if (!q.kind && q.v !== undefined) { q.kind = pickJump(r, q.v > 3); q.side = Math.random() < .5 ? 1 : -1; } if (q.kind === 'own') JUMPS[r.h.id]?.(q, P, S); else if (q.kind) plain(q, P, S, r.h.id); const k = Math.min(1, dt * 26); for (const n in P) { const a = r.j[n]?.rotation; if (a) { a.x += (P[n][0] - a.x) * k; a.y += (P[n][1] - a.y) * k; a.z += (P[n][2] - a.z) * k; } }
  q.S = S; if (S.hop) r.root.position.y += S.hop; if (S.gust) r.gust = 1;
  /* only a real jump turns over, not a step off an edge */
  if (q.flip && !q.done && q.v !== undefined) { q.done = 1; if (q.v > 3 && !r.calm) r.turn = { axis: q.flip[0], to: q.flip[1] * 2 * PI, time: q.flip[2], t: 0 }; }
}
const clampTo = (v, a, b) => Math.min(b, Math.max(a, v));
/* turns and leans of the whole body around its middle. They go on for a moment after the landing, so nothing jumps back. */
function tumble(r, state, dt) {
  const air = state === 'jump', o = r.lean ||= { x: 0, z: 0, w: 0 }, S = air && r.air?.S || {}, k = Math.min(1, dt * (air ? 10 : 18)); if (!air && r.air) { if (r.h.id === 'bear' && r.air.kind === 'own' && r.air.t > .35 && state !== 'climb') r.thump = 1; r.air = null; }
  o.x += ((r.calm ? 0 : S.lean || 0) - o.x) * k; o.z += ((r.calm ? 0 : S.bank || 0) - o.z) * k; o.w += ((S.wings || 0) - o.w) * k; if (o.w > .01 || r.wide) { r.wide = o.w > .01; for (const n of ['armL', 'armR']) r.j[n]?.scale.set(1, 1 + .45 * o.w, 1 + .3 * o.w); }
  let x = o.x, y = 0; const q = r.turn; if (q) { q.t += dt * (air ? 1 : 3); const a = q.to * glide(q.t / q.time, 0, 1); if (q.t >= q.time || state === 'climb') r.turn = null; else if (q.axis === 'x') x += a; else y = a; }
  if (Math.abs(x) + Math.abs(o.z) + Math.abs(y) < .002) return; const m = .8 * r.root.scale.y, w = r.root.rotation.y, c = V(0, m, 0), e = new THREE.Euler(x, w, o.z, 'YXZ'); c.applyEuler(e); r.root.position.x -= c.x; r.root.position.y += m - c.y; r.root.position.z -= c.z; r.root.rotation.set(x, w + y, o.z, 'YXZ');
}
